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

  const { teacher_id, template_name, params } = req.body;
  const { data: teacher } = await supabaseAdmin
    .from("profiles")
    .select("messenger_psid, school_id")
    .eq("id", teacher_id)
    .single();

  if (!teacher || teacher.school_id !== admin.school_id || !teacher.messenger_psid) {
    return res.status(404).json({ error: "Teacher not linked to Messenger" });
  }

  const result = await sendUtilityTemplate(teacher.messenger_psid, template_name, params);
  return res.status(200).json({ ok: true, result });
}
