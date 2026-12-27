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

    const prompt = `You are analyzing a Philippine public school MPS (Mean Percentage Score) summary sheet or table.
DO NOT look for or return teacher names. Instead, inspect every grade level, section, and subject in the file and identify which ones ALREADY have an MPS score and which ones have NO MPS score yet.

Return ONLY valid JSON with this exact shape:
{
  "submitted": [
    {
      "grade_level": "e.g., Grade 7",
      "section": "e.g., Rizal (or empty string if none)",
      "subject": "e.g., Araling Panlipunan",
      "mps_score": "e.g., 82.5%"
    }
  ],
  "missing": [
    {
      "grade_level": "e.g., Grade 10",
      "section": "e.g., Mabini (or empty string if none)",
      "subject": "e.g., Mathematics",
      "reason": "e.g., Blank / No MPS yet"
    }
  ]
}

Rules:
- Treat any grade level, section, or subject cell/row whose MPS score is blank, empty, "-", "—", "N/A", "TBD", "0", "0%", or "#DIV/0!" as "missing".
- If a matrix table has grade/section as rows and subjects as columns (or vice versa), check EVERY cell intersection.
- Preserve exact section and subject labels shown in the file (e.g., "G10 - Mabini", "AP", "MAPEH").
- Ignore total/average/summary rows and ignore teacher names.`;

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
    const submitted = Array.isArray(parsed.submitted) ? parsed.submitted : [];
    const missing = Array.isArray(parsed.missing) ? parsed.missing : [];

    return res.status(200).json({
      ok: true,
      submitted,
      missing,
      totalEntries: submitted.length + missing.length,
    });
  } catch (err) {
    console.error("parse-mps error:", err);
    return res.status(500).json({ error: err.message || "Failed to analyze MPS file." });
  }
}
