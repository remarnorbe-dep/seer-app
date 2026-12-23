import { supabaseAdmin } from "./_lib/supabase.js";
import { sendUtilityTemplate } from "./_lib/messenger.js";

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
    .select("school_id, role, schools(name)")
    .eq("id", user.id)
    .single();

  if (!admin || admin.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin only" });
  }

  const {
    action,
    teacher_id,
    template_name,
    params,
    title,
    body,
    due_date,
    assigned_department,
  } = req.body || {};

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

  // Broadcast a newly created memo to Messenger-linked teachers in the target department (or ALL)
  if (action === "broadcast_memo") {
    const { data: members } = await supabaseAdmin
      .from("profiles")
      .select("full_name, department, messenger_psid")
      .eq("school_id", admin.school_id)
      .eq("approved", true)
      .not("messenger_psid", "is", null);

    const dept = (assigned_department || "ALL").trim().toLowerCase();
    const targets = (members || []).filter(
      (m) => dept === "all" || (m.department || "").trim().toLowerCase() === dept
    );

    let sent = 0;
    let failed = 0;
    for (const m of targets) {
      const r = await sendUtilityTemplate(m.messenger_psid, "memo_deadline_reminder_v2", [
        admin.schools?.name || "School",
        m.full_name || "Teacher",
        title || "New Memo",
        due_date || "TBD",
        "PENDING",
      ]);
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

  const result = await sendUtilityTemplate(teacher.messenger_psid, template_name, params);
  return res.status(200).json({ ok: !result?.error, result });
}
