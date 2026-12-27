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

  try {
    const { text, file_base64, mime_type } = req.body || {};
    if (!text && !file_base64) {
      return res.status(400).json({ error: "Provide schedule text or a file upload." });
    }

    const prompt = `You are parsing a Philippine public school teacher's class schedule (any format: table, Excel CSV, PDF, or photo/screenshot of a timetable).
Extract EVERY class period and any explicit vacant/prep/free period into a JSON object with this exact shape:
{
  "entries": [
    {
      "day_of_week": "MON" | "TUE" | "WED" | "THU" | "FRI" | "DAILY",
      "period_time": "7:30-8:30",
      "subject_grade": "Grade 10 AP - Rizal",
      "room": "Room 204",
      "is_vacant": false
    }
  ]
}
Rules:
- Use "DAILY" if the schedule applies Monday to Friday without separate day columns.
- Normalize times cleanly like "7:30-8:30" or "1:00-2:00".
- Mark "is_vacant": true only for explicit vacant/free/prep/consultation periods.
- If a cell spans multiple days (e.g., M-W-F), create one entry per day.
- Return ONLY valid JSON.`;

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
      text: text ? `${prompt}\n\nSchedule content:\n${text}` : prompt,
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text);
    return res.status(200).json({ ok: true, entries: parsed.entries || [] });
  } catch (err) {
    console.error("parse-schedule error:", err);
    return res.status(500).json({ error: err.message || "Failed to parse schedule." });
  }
}
