import { supabaseAdmin } from "./_lib/supabase.js";
import { sendText, sendUtilityTemplate, sendMemoReminderTemplate } from "./_lib/messenger.js";
import { buildSchoolDigestText } from "./cron-reminders.js";

function todayManila() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.sendStatus(405);

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  if (!user) return res.status(401).json({ error: "Invalid token" });

  const { data: admin } = await supabaseAdmin
    .from("profiles")
    .select("school_id, role, messenger_psid, schools(name)")
    .eq("id", user.id)
    .single();

  if (!admin || admin.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin only" });
  }

  const {
    action,
    teacher_id,
    teacher_ids,
    template_name,
    params,
    title,
    body,
    due_date,
    assigned_department,
    reference_no,
    sub_date,
    period_time,
    room,
    subject_grade,
    absent_name,
    instructions,
  } = req.body || {};

  // Notify a newly approved teacher (tries direct text first, falls back to Utility Template)
  if (action === "notify_approved") {
    const { data: approvedTeacher } = await supabaseAdmin
      .from("profiles")
      .select("full_name, messenger_psid, school_id")
      .eq("id", teacher_id)
      .single();

    if (!approvedTeacher || approvedTeacher.school_id !== admin.school_id || !approvedTeacher.messenger_psid) {
      return res.status(200).json({ ok: false, skipped: true });
    }

    const welcomeText = `Account Approved!\n\nWelcome to ${admin.schools?.name || "your school"}, ${approvedTeacher.full_name}. Your Messenger is now active on SEER.\n\nTry texting:\n• my tasks\n• my cot\n• my leave\n• my cover`;
    const direct = await sendText(approvedTeacher.messenger_psid, welcomeText);
    if (direct?.message_id) {
      return res.status(200).json({ ok: true, result: direct });
    }

    const tpl = await sendUtilityTemplate(approvedTeacher.messenger_psid, "school_announcement_v2", [
      admin.schools?.name || "School",
      "SEER Account Approved",
      `Welcome, ${approvedTeacher.full_name}! Your account is now active. Reply "my tasks", "my cot", "my leave", or "my cover" anytime.`,
    ]);
    return res.status(200).json({ ok: Boolean(tpl?.message_id), result: tpl });
  }

  // Disapprove and remove a pending member join request (admin-only, same school)
  if (action === "disapprove_member") {
    if (!teacher_id || teacher_id === user.id) {
      return res.status(400).json({ error: "Invalid member ID" });
    }

    const { data: pending, error: fetchErr } = await supabaseAdmin
      .from("profiles")
      .select("id, school_id, full_name, approved, messenger_psid")
      .eq("id", teacher_id)
      .single();

    if (fetchErr || !pending || pending.school_id !== admin.school_id) {
      return res.status(404).json({ error: "Pending member not found" });
    }

    if (pending.approved) {
      return res.status(400).json({ error: "Member is already approved" });
    }

    let notified = false;
    if (pending.messenger_psid) {
      try {
        const declineText = `Your request to join ${admin.schools?.name || "the school"} was not approved. Please contact your School Head if you believe this is a mistake.`;
        const direct = await sendText(pending.messenger_psid, declineText);
        notified = Boolean(direct?.message_id);
      } catch (err) {
        console.warn("Messenger decline notice failed:", err?.message || err);
      }
    }

    const { error: deleteProfileErr } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", pending.id)
      .eq("school_id", admin.school_id)
      .eq("approved", false);

    if (deleteProfileErr) {
      return res.status(500).json({ error: deleteProfileErr.message });
    }

    const { error: deleteAuthErr } = await supabaseAdmin.auth.admin.deleteUser(pending.id);
    if (deleteAuthErr) {
      console.warn("Auth user cleanup failed for disapproved member:", deleteAuthErr.message);
    }

    return res.status(200).json({ ok: true, notified });
  }

  // Manual trigger: Send Morning Principal Digest to the current School Head immediately
  if (action === "send_digest") {
    if (!admin.messenger_psid) {
      return res.status(404).json({ error: "Link your Messenger account first in the Faculty tab." });
    }
    const today = todayManila();
    const digestText = await buildSchoolDigestText(admin.school_id, today);
    const r = await sendUtilityTemplate(admin.messenger_psid, "school_announcement_v2", [
      admin.schools?.name || "School",
      `Morning Digest (${today})`,
      digestText,
    ]);
    return res.status(200).json({ ok: Boolean(r?.message_id), result: r });
  }

  // Notify a substitute teacher about class coverage assignment
  if (action === "notify_substitution") {
    const { data: subTeacher } = await supabaseAdmin
      .from("profiles")
      .select("full_name, messenger_psid, school_id")
      .eq("id", teacher_id)
      .single();

    if (!subTeacher || subTeacher.school_id !== admin.school_id || !subTeacher.messenger_psid) {
      return res.status(200).json({ ok: false, skipped: true });
    }

    const details = `Covering for ${absent_name || "co-teacher"} on ${sub_date} (${period_time}) — ${subject_grade}${room ? `, ${room}` : ""}. Instructions: ${instructions || "Check with office/department head."}`;
    const r = await sendUtilityTemplate(subTeacher.messenger_psid, "school_announcement_v2", [
      admin.schools?.name || "School",
      `Class Coverage Assignment (${sub_date})`,
      details,
    ]);
    return res.status(200).json({ ok: Boolean(r?.message_id), result: r });
  }

  // Broadcast an announcement to all Messenger-linked, approved teachers in the admin's school
  if (action === "broadcast_announcement") {
    const { data: members } = await supabaseAdmin
      .from("profiles")
      .select("messenger_psid")
      .eq("school_id", admin.school_id)
      .eq("approved", true)
      .not("messenger_psid", "is", null);

    let sent = 0;
    let failed = 0;
    for (const m of members || []) {
      const r = await sendUtilityTemplate(m.messenger_psid, "school_announcement_v2", [
        admin.schools?.name || "School",
        title || "Announcement",
        body || "",
      ]);
      if (r?.message_id) sent++;
      else failed++;
    }
    return res.status(200).json({ ok: true, sent, failed });
  }

  // Broadcast a newly created memo OR assigned task to selected teachers, department, or ALL
  if (action === "broadcast_memo") {
    const { data: members } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, department, messenger_psid")
      .eq("school_id", admin.school_id)
      .eq("approved", true)
      .not("messenger_psid", "is", null);

    let targets = members || [];
    if (Array.isArray(teacher_ids) && teacher_ids.length > 0) {
      const idSet = new Set(teacher_ids);
      targets = targets.filter((m) => idSet.has(m.id));
    } else {
      const dept = (assigned_department || "ALL").trim().toLowerCase();
      targets = targets.filter(
        (m) => dept === "all" || (m.department || "").trim().toLowerCase() === dept
      );
    }

    const displayTitle = reference_no
      ? `${title || "New Memo"} (${reference_no})`
      : title || "New Memo";

    let sent = 0;
    let failed = 0;
    for (const m of targets) {
      const r = await sendMemoReminderTemplate(m.messenger_psid, {
        schoolName: admin.schools?.name || "School",
        teacherName: m.full_name || "Teacher",
        title: displayTitle,
        dueDate: due_date || "TBD",
        status: "PENDING",
      });
      if (r?.message_id) sent++;
      else failed++;
    }
    return res.status(200).json({ ok: true, sent, failed });
  }

  // Send single-teacher Utility Template notification
  const { data: teacher } = await supabaseAdmin
    .from("profiles")
    .select("messenger_psid, school_id")
    .eq("id", teacher_id)
    .single();

  if (!teacher || teacher.school_id !== admin.school_id || !teacher.messenger_psid) {
    return res.status(404).json({ error: "Teacher not linked to Messenger" });
  }

  const result =
    template_name === "memo_deadline_reminder_v2" && Array.isArray(params)
      ? await sendMemoReminderTemplate(teacher.messenger_psid, {
          schoolName: params[0] || admin.schools?.name || "School",
          teacherName: params[1] || "Teacher",
          title: params[2] || "Reminder",
          dueDate: params[3] || "TBD",
          status: params[4] || "PENDING",
        })
      : await sendUtilityTemplate(teacher.messenger_psid, template_name, params);
  return res.status(200).json({ ok: !result?.error, result });
}
