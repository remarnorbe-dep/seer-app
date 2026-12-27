import crypto from "node:crypto";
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

async function replyMyTasks(psid, teacherId) {
  const { data: pending } = await supabaseAdmin
    .from("memo_submissions")
    .select("id, status, memos!inner(title, reference_no, due_date, assigned_department)")
    .eq("teacher_id", teacherId)
    .neq("status", "SUBMITTED")
    .limit(8);

  if (!pending?.length) {
    await sendText(psid, "You're all caught up! No pending memos or tasks.");
    return;
  }

  const lines = pending.map((item, idx) => {
    const tag = item.memos.assigned_department === "TASK" ? "[TASK]" : "[MEMO]";
    return `${idx + 1}. ${tag} ${item.memos.title} (Due: ${item.memos.due_date})`;
  });

  const quickReplies = pending.slice(0, 4).map((item, idx) => ({
    title: `Done #${idx + 1}`,
    payload: `MARK_DONE:${item.id}`,
  }));

  await sendQuickReplies(
    psid,
    `Your pending tasks & memos:\n${lines.join("\n")}\n\nTap a button below to mark an item done:`,
    quickReplies
  );
}

async function replyMyCot(psid, teacherId) {
  const today = todayManila();
  const { data: rows } = await supabaseAdmin
    .from("cot_schedules")
    .select("scheduled_date, period_time, subject_grade, room, status")
    .eq("teacher_id", teacherId)
    .gte("scheduled_date", today)
    .neq("status", "CANCELLED")
    .order("scheduled_date")
    .limit(6);

  if (!rows?.length) {
    await sendText(psid, "You have no upcoming COT observations scheduled.");
    return;
  }

  const list = rows.map(
    (c) =>
      `• ${c.scheduled_date} (${c.period_time}) — ${c.subject_grade}${c.room ? `, ${c.room}` : ""} [${c.status}]`
  );
  await sendText(psid, `Your upcoming COT schedule:\n${list.join("\n")}`);
}

async function replyMyLeave(psid, teacherId) {
  const { data: rows } = await supabaseAdmin
    .from("leave_requests")
    .select("leave_type, start_date, end_date, status")
    .eq("teacher_id", teacherId)
    .order("start_date", { ascending: false })
    .limit(5);

  if (!rows?.length) {
    await sendText(psid, "You have no leave requests on record.");
    return;
  }

  const list = rows.map((l) => {
    const dates = l.end_date !== l.start_date ? `${l.start_date} to ${l.end_date}` : l.start_date;
    return `• ${l.leave_type}: ${dates} [${l.status}]`;
  });
  await sendText(psid, `Your recent leave filings:\n${list.join("\n")}`);
}

async function replyMySubs(psid, teacherId) {
  const today = todayManila();
  const { data: rows, error } = await supabaseAdmin
    .from("class_substitutions")
    .select("sub_date, period_time, subject_grade, room, instructions, absent:absent_teacher_id(full_name)")
    .eq("substitute_teacher_id", teacherId)
    .gte("sub_date", today)
    .order("sub_date")
    .limit(6);

  if (error || !rows?.length) {
    await sendText(psid, "No upcoming class substitutions assigned to you.");
    return;
  }

  const list = rows.map(
    (s) =>
      `• ${s.sub_date} (${s.period_time}) — ${s.subject_grade}${s.room ? `, ${s.room}` : ""}\n  Covering for: ${s.absent?.full_name || "Co-teacher"}${s.instructions ? `\n  Note: ${s.instructions}` : ""}`
  );
  await sendText(psid, `Your assigned class coverage:\n${list.join("\n")}`);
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
    const lowerText = rawText.toLowerCase();
    const imageAttachment = message?.attachments?.find((a) => a.type === "image");
    const photoUrl = imageAttachment?.payload?.url || null;

    if (!psid) return res.status(200).send("NO_PSID");

    // 1-tap complete for a task/memo from `my tasks`
    if (quickReplyPayload?.startsWith("MARK_DONE:")) {
      const subId = quickReplyPayload.replace("MARK_DONE:", "");
      const { data: updated } = await supabaseAdmin
        .from("memo_submissions")
        .update({ status: "SUBMITTED", submitted_at: new Date().toISOString() })
        .eq("id", subId)
        .select("memos(title)")
        .maybeSingle();

      if (updated?.memos?.title) {
        await sendText(psid, `Marked "${updated.memos.title}" as SUBMITTED. Thank you!`);
      } else {
        await sendText(psid, "Task updated! Type \"my tasks\" to view your remaining items.");
      }
      return res.status(200).send("EVENT_RECEIVED");
    }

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
      // 1. Existing PWA user linking Messenger with LINKCODE
      if (rawText.toUpperCase().startsWith("LINKCODE ")) {
        const code = rawText.split(/\s+/)[1]?.toUpperCase();
        const { data: profileByCode } = await supabaseAdmin
          .from("profiles")
          .select("id, full_name")
          .eq("messenger_link_code", code)
          .single();

        if (!profileByCode) {
          await sendText(
            psid,
            "Code not found. Copy your Link Code from the SEER app and send: LINKCODE YOURCODE"
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        await supabaseAdmin
          .from("profiles")
          .update({ messenger_psid: psid, messenger_link_code: null })
          .eq("id", profileByCode.id);

        await sendQuickReplies(
          psid,
          `Connected to SEER! Welcome, ${profileByCode.full_name}.\n\nTry texting:\n• my tasks\n• my cot\n• my leave\n• my cover`,
          [
            { title: "My Tasks", payload: "CHECK_TASKS" },
            { title: "My COT", payload: "CHECK_COT" },
            { title: "My Leave", payload: "CHECK_LEAVE" },
          ]
        );
        return res.status(200).send("EVENT_RECEIVED");
      }

      // 2. Messenger-first registration: JOIN <SCHOOL_CODE> | <Full Name> | <Department>
      if (/^JOIN\s+/i.test(rawText)) {
        const afterJoin = rawText.replace(/^JOIN\s+/i, "").trim();
        const parts = afterJoin.split("|").map((s) => s.trim());
        const joinCode = parts[0]?.toUpperCase();
        const fullName = parts[1] || "";
        const department = parts[2] || "General";

        if (!joinCode) {
          await sendText(
            psid,
            "Please include your School Join Code:\nJOIN SCHOOLCODE | Full Name | Department"
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        const { data: school } = await supabaseAdmin
          .from("schools")
          .select("id, name, settings")
          .ilike("join_code", joinCode)
          .maybeSingle();

        if (!school) {
          await sendText(
            psid,
            `No school found with code "${joinCode}". Please double-check the Join Code from your School Head and try again.`
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        // If they only sent JOIN CODE, reply with the exact 1-line format for their school
        if (!fullName) {
          await sendText(
            psid,
            `Found ${school.name}!\n\nTo complete registration, reply with:\nJOIN ${joinCode} | Your Full Name | Your Department\n\nExample:\nJOIN ${joinCode} | Maria Santos | English`
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        // Create a shadow Auth user so existing FK constraints & RLS work without schema changes
        const shadowEmail = `messenger.${psid}@seer.local`;
        const { data: createdAuth, error: authErr } = await supabaseAdmin.auth.admin.createUser({
          email: shadowEmail,
          password: crypto.randomBytes(24).toString("hex"),
          email_confirm: true,
        });

        if (authErr || !createdAuth?.user?.id) {
          console.error("JOIN createUser error:", authErr);
          await sendText(
            psid,
            "Sorry, could not complete registration right now. Please try again in a moment."
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        const requiresApproval = school.settings?.require_member_approval !== false;
        const { error: profErr } = await supabaseAdmin.from("profiles").insert({
          id: createdAuth.user.id,
          school_id: school.id,
          full_name: fullName,
          department,
          role: "TEACHER",
          approved: !requiresApproval,
          messenger_psid: psid,
          messenger_link_code: null,
        });

        if (profErr) {
          console.error("JOIN profile insert error:", profErr);
          await sendText(
            psid,
            "Sorry, registration could not be saved. Please try again or contact your School Head."
          );
          return res.status(200).send("EVENT_RECEIVED");
        }

        if (requiresApproval) {
          await sendText(
            psid,
            `Registration Sent!\n\nSchool: ${school.name}\nName: ${fullName}\nDepartment: ${department}\n\nYour Messenger is now linked. You'll receive a message here as soon as your School Head approves your account.`
          );
        } else {
          await sendQuickReplies(
            psid,
            `Welcome to ${school.name}, ${fullName}!\nYour Messenger is connected to SEER.\n\nTry texting:\n• my tasks\n• my cot\n• my leave\n• my cover`,
            [
              { title: "My Tasks", payload: "CHECK_TASKS" },
              { title: "My COT", payload: "CHECK_COT" },
              { title: "My Leave", payload: "CHECK_LEAVE" },
            ]
          );
        }
        return res.status(200).send("EVENT_RECEIVED");
      }

      await sendText(
        psid,
        "Welcome to SEER: Smart Eskwela Event & Reminder!\n\n• New teacher? Register right here:\nJOIN SCHOOLCODE | Full Name | Department\n\n• Already registered in the SEER app?\nLINKCODE YOURCODE"
      );
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (!teacher.approved) {
      await sendText(psid, "Your SEER account is still waiting for School Head approval.");
      return res.status(200).send("EVENT_RECEIVED");
    }

    // Direct self-service status commands (instant, zero Gemini cost)
    if (
      postbackPayload === "CHECK_DEADLINES" ||
      quickReplyPayload === "CHECK_TASKS" ||
      ["deadlines", "my tasks", "tasks", "my memos", "my deadlines"].includes(lowerText)
    ) {
      await replyMyTasks(psid, teacher.id);
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (quickReplyPayload === "CHECK_COT" || ["my cot", "cot", "cot schedule"].includes(lowerText)) {
      await replyMyCot(psid, teacher.id);
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (quickReplyPayload === "CHECK_LEAVE" || ["my leave", "leave", "my leaves"].includes(lowerText)) {
      await replyMyLeave(psid, teacher.id);
      return res.status(200).send("EVENT_RECEIVED");
    }

    if (["my cover", "my subs", "my coverage", "coverage"].includes(lowerText)) {
      await replyMySubs(psid, teacher.id);
      return res.status(200).send("EVENT_RECEIVED");
    }

    // Fall back to Gemini AI natural-language parsing
    const parsed = await parseTeacherMessage(rawText || "Photo report", todayManila(), Boolean(photoUrl));

    if (parsed.intent === "check_deadlines") {
      await replyMyTasks(psid, teacher.id);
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
      "SEER can help with:\n• \"my tasks\" — view & mark tasks done\n• \"my cot\" — check COT schedule\n• \"my leave\" — check leave filings\n• \"my cover\" — view class substitutions\n• \"Filing sick leave tomorrow\"\n• Send a photo + \"Room 204 broken fan\"",
      [
        { title: "My Tasks", payload: "CHECK_TASKS" },
        { title: "My COT", payload: "CHECK_COT" },
        { title: "My Leave", payload: "CHECK_LEAVE" },
      ]
    );
    return res.status(200).send("EVENT_RECEIVED");
  } catch (err) {
    console.error("Webhook error:", err);
    return res.status(200).send("ERROR_HANDLED");
  }
}
