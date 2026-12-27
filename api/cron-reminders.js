import { supabaseAdmin } from "./_lib/supabase.js";
import { sendUtilityTemplate, sendMemoReminderTemplate } from "./_lib/messenger.js";

function todayManila() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function buildSchoolDigestText(schoolId, today) {
  const [leavesRes, cotsRes, memosRes, repairsRes] = await Promise.all([
    supabaseAdmin
      .from("leave_requests")
      .select("leave_type, status, profiles(full_name)")
      .eq("school_id", schoolId)
      .lte("start_date", today)
      .gte("end_date", today),
    supabaseAdmin
      .from("cot_schedules")
      .select("period_time, subject_grade, status, profiles(full_name)")
      .eq("school_id", schoolId)
      .eq("scheduled_date", today)
      .neq("status", "CANCELLED"),
    supabaseAdmin
      .from("memos")
      .select("title, due_date, assigned_department")
      .eq("school_id", schoolId)
      .lt("due_date", today),
    supabaseAdmin
      .from("repair_tickets")
      .select("room, description, urgency, status")
      .eq("school_id", schoolId)
      .eq("urgency", "URGENT")
      .neq("status", "FIXED"),
  ]);

  const leavesToday = leavesRes.data || [];
  const cotsToday = cotsRes.data || [];
  const overdueMemos = memosRes.data || [];
  const urgentRepairs = repairsRes.data || [];

  const leaveLine =
    leavesToday.length > 0
      ? `Leave today (${leavesToday.length}): ${leavesToday
          .map((l) => `${l.profiles?.full_name || "Teacher"} [${l.leave_type}]`)
          .join(", ")}`
      : "Leave today: None (full attendance)";

  const cotLine =
    cotsToday.length > 0
      ? `COT today (${cotsToday.length}): ${cotsToday
          .map((c) => `${c.period_time} ${c.profiles?.full_name || "Teacher"}`)
          .join(", ")}`
      : "COT today: None scheduled";

  const overdueLine =
    overdueMemos.length > 0
      ? `Overdue memos/tasks (${overdueMemos.length}): ${overdueMemos
          .slice(0, 3)
          .map((m) => m.title)
          .join(", ")}`
      : "Overdue memos/tasks: 0";

  const repairLine =
    urgentRepairs.length > 0
      ? `Urgent repairs (${urgentRepairs.length}): ${urgentRepairs
          .slice(0, 3)
          .map((r) => r.room)
          .join(", ")}`
      : "Urgent repairs: 0";

  return `${leaveLine} | ${cotLine} | ${overdueLine} | ${repairLine}`;
}

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const today = todayManila();
  const target = new Date(`${today}T00:00:00Z`);
  target.setUTCDate(target.getUTCDate() + 2);
  const targetDate = target.toISOString().slice(0, 10);

  // 1. Send due-soon memo/task reminders to teachers
  const { data: dueSubs } = await supabaseAdmin
    .from("memo_submissions")
    .select(`
      id, status,
      memos!inner(title, due_date),
      profiles!inner(full_name, messenger_psid, schools(name))
    `)
    .neq("status", "SUBMITTED")
    .lte("memos.due_date", targetDate);

  let remindersSent = 0;
  for (const sub of dueSubs || []) {
    const psid = sub.profiles?.messenger_psid;
    if (!psid) continue;

    await sendMemoReminderTemplate(psid, {
      schoolName: sub.profiles.schools?.name || "School",
      teacherName: sub.profiles.full_name,
      title: sub.memos.title,
      dueDate: sub.memos.due_date,
      status: sub.status,
    });

    await supabaseAdmin
      .from("memo_submissions")
      .update({ last_reminded_at: new Date().toISOString() })
      .eq("id", sub.id);
    remindersSent++;
  }

  // 2. Send 7:30 AM Morning Principal Digest to every linked ADMIN per school
  const { data: admins } = await supabaseAdmin
    .from("profiles")
    .select("school_id, full_name, messenger_psid, schools(name)")
    .eq("role", "ADMIN")
    .eq("approved", true)
    .not("messenger_psid", "is", null);

  let digestsSent = 0;
  const schoolDigestCache = {};

  for (const admin of admins || []) {
    if (!schoolDigestCache[admin.school_id]) {
      schoolDigestCache[admin.school_id] = await buildSchoolDigestText(admin.school_id, today);
    }
    const r = await sendUtilityTemplate(admin.messenger_psid, "school_announcement_v2", [
      admin.schools?.name || "School",
      `Morning Digest (${today})`,
      schoolDigestCache[admin.school_id],
    ]);
    if (r?.message_id) digestsSent++;
  }

  return res.status(200).json({ ok: true, remindersSent, digestsSent });
}
