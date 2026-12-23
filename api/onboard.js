import { supabaseAdmin } from "./_lib/supabase.js";

function generateCode(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function makeJoinCode(schoolName) {
  const prefix = (schoolName || "SCH")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6) || "SCHOOL";
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${generateCode(2)}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.sendStatus(405);

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  const token = authHeader.replace("Bearer ", "");
  const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
  if (userErr || !user) {
    return res.status(401).json({ error: "Invalid session token" });
  }

  const { mode, full_name, department, join_code, school_name, school_code, division, district } = req.body || {};

  if (!full_name?.trim()) {
    return res.status(400).json({ error: "Full name is required." });
  }

  // Check if profile already exists
  const { data: existingProfile } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existingProfile) {
    return res.status(409).json({ error: "Profile already exists for this account." });
  }

  const linkCode = generateCode(6);

  if (mode === "register_school") {
    if (!school_name?.trim()) {
      return res.status(400).json({ error: "School name is required." });
    }

    const newJoinCode = makeJoinCode(school_name);
    const { data: school, error: schoolErr } = await supabaseAdmin
      .from("schools")
      .insert({
        name: school_name.trim(),
        school_code: school_code?.trim() || null,
        join_code: newJoinCode,
        division: division?.trim() || null,
        district: district?.trim() || null,
      })
      .select()
      .single();

    if (schoolErr) {
      return res.status(400).json({ error: schoolErr.message });
    }

    const { error: profErr } = await supabaseAdmin.from("profiles").insert({
      id: user.id,
      school_id: school.id,
      full_name: full_name.trim(),
      department: department?.trim() || "Administration",
      role: "ADMIN",
      approved: true,
      messenger_link_code: linkCode,
    });

    if (profErr) {
      return res.status(400).json({ error: profErr.message });
    }

    return res.status(200).json({ ok: true, school, role: "ADMIN", approved: true, messenger_link_code: linkCode });
  }

  if (mode === "join_school") {
    if (!join_code?.trim()) {
      return res.status(400).json({ error: "School Join Code is required." });
    }

    const { data: school } = await supabaseAdmin
      .from("schools")
      .select("id, name, settings")
      .ilike("join_code", join_code.trim())
      .maybeSingle();

    if (!school) {
      return res.status(404).json({ error: "No school found with that Join Code." });
    }

    const requiresApproval = school.settings?.require_member_approval !== false;

    const { error: profErr } = await supabaseAdmin.from("profiles").insert({
      id: user.id,
      school_id: school.id,
      full_name: full_name.trim(),
      department: department?.trim() || "General",
      role: "TEACHER",
      approved: !requiresApproval,
      messenger_link_code: linkCode,
    });

    if (profErr) {
      return res.status(400).json({ error: profErr.message });
    }

    return res.status(200).json({
      ok: true,
      school_name: school.name,
      role: "TEACHER",
      approved: !requiresApproval,
      messenger_link_code: linkCode,
    });
  }

  return res.status(400).json({ error: "Invalid onboarding mode." });
}
