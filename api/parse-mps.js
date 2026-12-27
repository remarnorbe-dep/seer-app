import { GoogleGenAI } from "@google/genai";
import { supabaseAdmin } from "./_lib/supabase.js";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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
    .select("school_id, role")
    .eq("id", user.id)
    .single();

  if (!admin || admin.role !== "ADMIN") {
    return res.status(403).json({ error: "Admin only" });
  }

  try {
    const { text, file_base64, mime_type } = req.body || {};
    if (!text && !file_base64) {
      return res.status(400).json({ error: "Provide MPS file or pasted text." });
    }

    const { data: faculty } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, department, messenger_psid")
      .eq("school_id", admin.school_id)
      .eq("approved", true);

    const rosterText = (faculty || [])
      .map((f) => `- id: ${f.id} | name: ${f.full_name} | dept: ${f.department || "General"}`)
      .join("\n");

    const prompt = `You are analyzing a Philippine public school MPS (Mean Percentage Score) submission sheet/file.
Match every submitted entry in the file against the official faculty roster below (handle slight name variations, initials, middle names, or surname-first order).

Official Faculty Roster:
${rosterText}

Return ONLY valid JSON with this exact shape:
{
  "submitted": [
    {
      "teacher_id": "exact uuid from roster or null if unmatched",
      "teacher_name": "name found in file",
      "subject_grade": "e.g., Grade 10 AP",
      "mps_score": "e.g., 82.5% or null"
    }
  ],
  "missing_teacher_ids": ["exact uuid from roster for every approved teacher NOT found in the MPS submissions"]
}

Rules:
- Every teacher in the Official Faculty Roster must either appear in "submitted" (via teacher_id) OR in "missing_teacher_ids".
- If a file only has a teacher's name with blank/missing/0 score, treat that teacher as missing (not submitted).`;

    const contents = [];
    if (file_base64 && mime_type) {
      contents.push({
        inlineData: {
          data: file_base64,
          mimeType: mime_type,
        },
      });
    }
    contents.push({
      text: text ? `${prompt}\n\nMPS Content:\n${text}` : prompt,
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text);
    const missingSet = new Set(parsed.missing_teacher_ids || []);
    const submittedIds = new Set(
      (parsed.submitted || []).map((s) => s.teacher_id).filter(Boolean)
    );

    const missing = (faculty || []).filter(
      (f) => missingSet.has(f.id) || !submittedIds.has(f.id)
    );

    return res.status(200).json({
      ok: true,
      submitted: parsed.submitted || [],
      missing,
      totalFaculty: (faculty || []).length,
    });
  } catch (err) {
    console.error("parse-mps error:", err);
    return res.status(500).json({ error: err.message || "Failed to analyze MPS file." });
  }
}
