import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function parseTeacherMessage(text, todayIso, hasPhoto = false) {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: `Today is ${todayIso} (Asia/Manila).
A school teacher sent this Messenger message${hasPhoto ? " WITH A PHOTO ATTACHMENT" : ""} to the SEER bot:
"${text}"

Classify the teacher's intent and extract structured details.
Valid intents:
- file_leave: requesting sick/vacation/OB/service credit/emergency leave
- request_cot: requesting a classroom observation (COT) schedule
- report_repair: reporting a broken facility/equipment item (especially with a photo or room number)
- check_deadlines: asking what memos/reports are due
- mark_memo_done: saying they finished/submitted a specific memo
- unknown: anything else or casual chat`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: {
            type: Type.STRING,
            enum: [
              "file_leave",
              "request_cot",
              "report_repair",
              "check_deadlines",
              "mark_memo_done",
              "unknown",
            ],
          },
          summary: { type: Type.STRING },
          leave_type: { type: Type.STRING },
          start_date: { type: Type.STRING },
          end_date: { type: Type.STRING },
          coverage_note: { type: Type.STRING },
          scheduled_date: { type: Type.STRING },
          period_time: { type: Type.STRING },
          subject_grade: { type: Type.STRING },
          room: { type: Type.STRING },
          description: { type: Type.STRING },
          urgency: { type: Type.STRING },
          memo_keyword: { type: Type.STRING },
        },
        required: ["intent", "summary"],
      },
    },
  });

  return JSON.parse(response.text);
}
