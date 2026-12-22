import { supabaseAdmin } from "./_lib/supabase.js";
import { sendText, sendQuickReplies } from "./_lib/messenger.js";
import { parseTeacherMessage } from "./_lib/gemini.js";

function todayManila() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === process.env.META_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }

  if (req.method !== "POST") return res.sendStatus(405);

  try {
    const entry = req.body.entry?.[0];
    const event = entry?.messaging?.[0];
    if (!event) return res.status(200).send("NO_EVENT");

    const psid = event.sender?.id;
    const message = event.message;
    const postbackPayload = event.postback?.payload;
    const quickReplyPayload = message?.quick_reply?.payload;
    const rawText = (message?.text || "").trim();
    const imageAttachment = message?.attachments?.find((a) => a.type === "image");
    const photoUrl = imageAttachment?.payload?.url || null;

    if (!psid) return res.status(200).send("NO_PSID");

    if (quickReplyPayload === "CANCEL_ACTION") {
      await supabaseAdmin.from("bot_pending_actions").delete().eq("psid", psid);
      await sendText(psid, "Cancelled. Nothing was saved.");
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (quickReplyPayload === "CONFIRM_ACTION") {
      const { data: pending } = await supabaseAdmin
        .from("bot_pending_actions")
        .select("*")
        .eq("psid", psid)
        .single();

      if (!pending) {
        await sendText(psid, "No pending action found (it may have expired). Please send your request again.");
        return res.status(200).send("EVENT_RECEIVED");
      }

      const p = pending.payload;
      let reply = "Saved!";

      if (pending.intent === "file_leave") {
        await supabaseAdmin.from("leave_requests").insert({
          school_id: pending.school_id,
          teacher_id: pending.teacher_id,
          leave_type: p.leave_type || "SL",
          start_date: p.start_date || todayManila(),
          end_date: p.end_date || p.start_date || todayManila(),
          reason: p.summary,
          coverage_note: p.coverage_note || null,
          status: "FILED",
        });
        reply = `Leave filed (${p.leave_type || "SL"}: ${p.start_date || todayManila()} to ${p.end_date || p.start_date || todayManila()}). Your school head has been updated.`;
      } else if (pending.intent === "request_cot") {
        await supabaseAdmin.from("cot_schedules").insert({
          school_id: pending.school_id,
          teacher_id: pending.teacher_id,
          scheduled_date: p.scheduled_date || todayManila(),
          period_time: p.period_time || "TBD",
          subject_grade: p.subject_grade || "TBD",
          room: p.room || null,
          status: "REQUESTED",
        });
        reply = `COT request sent for ${p.scheduled_date} (${p.period_time || "TBD"}). You'll get an update once your school head confirms.`;
      } else if (pending.intent === "report_repair") {
        await supabaseAdmin.from("repair_tickets").insert({
          school_id: pending.school_id,
          reported_by: pending.teacher_id,
          room: p.room || "Unspecified",
          description: p.description || p.summary,
          photo_url: p.photo_url || null,
          urgency: p.urgency || "NORMAL",
          status: "REPORTED",
        });
        reply = `Repair ticket logged for ${p.room || "campus"}. Thank you for reporting!`;
      } else if (pending.intent === "mark_memo_done") {
        await supabaseAdmin
          .from("memo_submissions")
          .update({ status: "SUBMITTED", submitted_at: new Date().toISOString() })
          .eq("id", p.submission_id);
        reply = `Marked "${p.memo_title}" as SUBMITTED.`;
      }

      await supabaseAdmin.from("bot_pending_actions").delete().eq("psid", psid);
      await sendText(psid, reply);
      return res.status(200).send("EVENT_RECEIVED");
    }

    const { data: teacher } = await supabaseAdmin
      .from("profiles")
      .select("id, school_id, full_name, approved, schools(name)")
      .eq("messenger_psid", psid)
      .single();

    if (!teacher) {
      if (rawText.toUpperCase().startsWith("LINKCODE ")) {
        const code = rawText.split(/\s+/)[1]?.toUpperCase();
        const { data: profileByCode } = await supabaseAdmin
          .from("profiles")
          .select("id, full_name")
          .eq("messenger_link_code", code)
          .single();

        if (!profileByCode) {
          await sendText(psid, "Code not found. Copy your Link Code from the SEER app and send: LINKCODE YOURCODE");
          return res.status(200).send("EVENT_RECEIVED");
        }

        await supabaseAdmin
          .from("profiles")
          .update({ messenger_psid: psid, messenger_link_code: null })
          .eq("id", profileByCode.id);

        await sendText(
          psid,
          `Connected to SEER! Welcome, ${profileByCode.full_name}. You can now report repairs, file leave, book COT slots, or type "deadlines".`
        );
        return res.status(200).send("EVENT_RECEIVED");
      }

      await sendText(
        psid,
        "Hi! Welcome to SEER: Smart Eskwela Event & Reminder.\nTo link your account, open the SEER app, copy your Link Code, and reply:\nLINKCODE YOURCODE"
      );
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (!teacher.approved) {
      await sendText(psid, "Your SEER account is still waiting for School Head approval.");
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (postbackPayload === "CHECK_DEADLINES" || rawText.toLowerCase() === "deadlines") {
      const { data: pending } = await supabaseAdmin
        .from("memo_submissions")
        .select("status, memos(title, due_date)")
        .eq("teacher_id", teacher.id)
        .neq("status", "SUBMITTED");

      if (!pending?.length) {
        await sendText(psid, "You're all caught up! No pending memos.");
      } else {
        const list = pending
          .map((item) => `• ${item.memos.title} (Due: ${item.memos.due_date})`)
          .join("\n");
        await sendText(psid, `Your pending submissions:\n${list}`);
      }
      return res.status(200).send("EVENT_RECEIVED");
    }

    const parsed = await parseTeacherMessage(rawText || "Photo report", todayManila(), Boolean(photoUrl));

    if (parsed.intent === "check_deadlines") {
      const { data: pending } = await supabaseAdmin
        .from("memo_submissions")
        .select("status, memos(title, due_date)")
        .eq("teacher_id", teacher.id)
        .neq("status", "SUBMITTED");

      const reply = pending?.length
        ? "Pending memos:\n" + pending.map((i) => `• ${i.memos.title} (Due: ${i.memos.due_date})`).join("\n")
        : "You're all caught up! No pending memos.";
      await sendText(psid, reply);
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (parsed.intent === "file_leave") {
      const start = parsed.start_date || todayManila();
      const end = parsed.end_date || start;
      await supabaseAdmin.from("bot_pending_actions").upsert({
        psid,
        teacher_id: teacher.id,
        school_id: teacher.school_id,
        intent: "file_leave",
        payload: { ...parsed, start_date: start, end_date: end },
      });
      await sendQuickReplies(
        psid,
        `Confirm Leave Filing?\nType: ${parsed.leave_type || "SL"}\nDates: ${start} to ${end}\nNote: ${parsed.summary}`,
        [
          { title: "Confirm", payload: "CONFIRM_ACTION" },
          { title: "Cancel", payload: "CANCEL_ACTION" },
        ]
      );
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (parsed.intent === "request_cot") {
      await supabaseAdmin.from("bot_pending_actions").upsert({
        psid,
        teacher_id: teacher.id,
        school_id: teacher.school_id,
        intent: "request_cot",
        payload: parsed,
      });
      await sendQuickReplies(
        psid,
        `Confirm COT Request?\nDate: ${parsed.scheduled_date || "TBD"}\nPeriod: ${parsed.period_time || "TBD"}\nClass: ${parsed.subject_grade || "TBD"} (${parsed.room || "Room TBD"})`,
        [
          { title: "Confirm", payload: "CONFIRM_ACTION" },
          { title: "Cancel", payload: "CANCEL_ACTION" },
        ]
      );
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (parsed.intent === "report_repair") {
      await supabaseAdmin.from("bot_pending_actions").upsert({
        psid,
        teacher_id: teacher.id,
        school_id: teacher.school_id,
        intent: "report_repair",
        payload: { ...parsed, photo_url: photoUrl },
      });
      await sendQuickReplies(
        psid,
        `Log Repair Ticket?\nRoom: ${parsed.room || "Unspecified"}\nIssue: ${parsed.description || parsed.summary}${photoUrl ? "\nPhoto attached ✓" : ""}`,
        [
          { title: "Confirm", payload: "CONFIRM_ACTION" },
          { title: "Cancel", payload: "CANCEL_ACTION" },
        ]
      );
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (parsed.intent === "mark_memo_done" && parsed.memo_keyword) {
      const { data: subs } = await supabaseAdmin
        .from("memo_submissions")
        .select("id, memos!inner(title)")
        .eq("teacher_id", teacher.id)
        .neq("status", "SUBMITTED")
        .ilike("memos.title", `%${parsed.memo_keyword}%`)
        .limit(1);

      if (subs?.[0]) {
        await supabaseAdmin.from("bot_pending_actions").upsert({
          psid,
          teacher_id: teacher.id,
          school_id: teacher.school_id,
          intent: "mark_memo_done",
          payload: { submission_id: subs[0].id, memo_title: subs[0].memos.title },
        });
        await sendQuickReplies(
          psid,
          `Mark "${subs[0].memos.title}" as SUBMITTED?`,
          [
            { title: "Confirm", payload: "CONFIRM_ACTION" },
            { title: "Cancel", payload: "CANCEL_ACTION" },
          ]
        );
        return res.status(200).send("EVENT_RECEIVED");
      }
    }

    await sendQuickReplies(
      psid,
      "SEER can help with:\n• \"Filing sick leave tomorrow\"\n• \"Request COT Jan 15 8:30-9:30 G10 AP Rm 204\"\n• Send a photo + \"Room 204 broken fan\"\n• Type \"deadlines\" to check pending memos",
      [{ title: "My Deadlines", payload: "CHECK_DEADLINES" }]
    );
    return res.status(200).send("EVENT_RECEIVED");
  } catch (err) {
    console.error("Webhook error:", err);
    return res.status(200).send("ERROR_HANDLED");
  }
}
