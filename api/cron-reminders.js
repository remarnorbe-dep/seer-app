import { supabaseAdmin } from "./_lib/supabase.js";
import { sendUtilityTemplate } from "./_lib/messenger.js";

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const target = new Date();
  target.setDate(target.getDate() + 2);
  const targetDate = target.toISOString().slice(0, 10);

  const { data: dueSubs } = await supabaseAdmin
    .from("memo_submissions")
    .select(`
      id, status,
      memos!inner(title, due_date),
      profiles!inner(full_name, messenger_psid, schools(name))
    `)
    .neq("status", "SUBMITTED")
    .lte("memos.due_date", targetDate);

  let sent = 0;
  for (const sub of dueSubs || []) {
    const psid = sub.profiles?.messenger_psid;
    if (!psid) continue;

    await sendUtilityTemplate(psid, "memo_deadline_reminder_v2", [
      sub.profiles.schools?.name || "School",
      sub.profiles.full_name,
      sub.memos.title,
      sub.memos.due_date,
      sub.status,
    ]);

    await supabaseAdmin
      .from("memo_submissions")
      .update({ last_reminded_at: new Date().toISOString() })
      .eq("id", sub.id);
    sent++;
  }

  return res.status(200).json({ ok: true, sent });
}
