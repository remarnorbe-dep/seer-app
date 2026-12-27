const GRAPH_VERSION = "v27.0";

function getMessagesUrl() {
  return `https://graph.facebook.com/${GRAPH_VERSION}/${process.env.META_PAGE_ID}/messages?access_token=${process.env.META_PAGE_ACCESS_TOKEN}`;
}

async function postToMeta(body, label) {
  const res = await fetch(getMessagesUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || data?.error) {
    console.error(`[Messenger:${label}] Meta API error:`, res.status, JSON.stringify(data));
  }
  return data;
}

export async function sendText(psid, text) {
  return postToMeta(
    {
      recipient: { id: psid },
      messaging_type: "RESPONSE",
      message: { text },
    },
    "sendText"
  );
}

export async function sendQuickReplies(psid, text, replies) {
  return postToMeta(
    {
      recipient: { id: psid },
      messaging_type: "RESPONSE",
      message: {
        text,
        quick_replies: replies.map((r) => ({
          content_type: "text",
          title: r.title.slice(0, 20),
          payload: r.payload,
        })),
      },
    },
    "sendQuickReplies"
  );
}

export async function sendUtilityTemplate(psid, templateName, params = []) {
  return postToMeta(
    {
      recipient: { id: psid },
      messaging_type: "UTILITY",
      message: {
        template: {
          name: templateName,
          language: { code: "en_US" },
          components: [
            {
              type: "body",
              parameters: params.map((value) => ({
                type: "text",
                text: String(value),
              })),
            },
          ],
        },
      },
    },
    `template:${templateName}`
  );
}

/**
 * Sends the official-document memo reminder format (memo_deadline_reminder_v3).
 * Falls back cleanly to memo_deadline_reminder_v2 if v3 is not yet approved on Meta.
 */
export async function sendMemoReminderTemplate(
  psid,
  { schoolName, teacherName, title, dueDate, status }
) {
  const v3 = await sendUtilityTemplate(psid, "memo_deadline_reminder_v3", [
    title,
    dueDate,
    status,
    schoolName,
  ]);
  if (v3?.message_id) return v3;

  return sendUtilityTemplate(psid, "memo_deadline_reminder_v2", [
    schoolName,
    teacherName,
    title,
    dueDate,
    status,
  ]);
}

