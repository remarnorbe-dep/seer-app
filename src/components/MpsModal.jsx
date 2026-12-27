import { useState } from "react";
import { Upload, Sparkles, CheckCircle2, AlertCircle, Send } from "lucide-react";
import { Modal, ActionButton, Avatar, todayManila } from "./ui";

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MpsModal({
  open,
  accessToken,
  onClose,
  onNotifyMissing,
}) {
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState(null);
  const [dueDate, setDueDate] = useState(todayManila());
  const [label, setLabel] = useState("MPS Submission");
  const [analyzing, setAnalyzing] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function resetAndClose() {
    if (analyzing || nudging) return;
    setError("");
    onClose();
  }

  async function handleAnalyze() {
    if (!file && !rawText.trim()) {
      setError("Upload an MPS file (PDF, image, CSV, TXT) or paste the MPS table first.");
      return;
    }
    setError("");
    setAnalyzing(true);
    try {
      const payload = {};
      if (rawText.trim()) payload.text = rawText.trim();
      if (file) {
        if (file.type === "text/csv" || file.type === "text/plain" || file.name.endsWith(".csv") || file.name.endsWith(".txt")) {
          payload.text = (payload.text ? payload.text + "\n" : "") + (await file.text());
        } else {
          payload.file_base64 = await fileToBase64(file);
          payload.mime_type = file.type || "image/png";
        }
      }

      const res = await fetch("/api/parse-mps", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not analyze MPS file.");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleNudgeAll() {
    if (!result?.missing?.length) return;
    setNudging(true);
    setError("");
    try {
      await onNotifyMissing(result.missing, label.trim() || "MPS Submission", dueDate);
      resetAndClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setNudging(false);
    }
  }

  return (
    <Modal
      open={open}
      title="MPS Submission Checker (AI)"
      subtitle="Upload an MPS summary sheet (PDF, screenshot, CSV, or pasted table). AI matches it against your faculty list and nudges everyone who hasn't submitted yet."
      onClose={resetAndClose}
    >
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Report Title</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Term 3 MPS Report"
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
            />
          </div>
        </div>

        <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 hover:border-indigo-500 bg-slate-50 hover:bg-indigo-50/40 rounded-2xl p-4 cursor-pointer transition text-center">
          <Upload className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold text-slate-800">
            {file ? file.name : "Upload MPS File (CSV, PDF, Screenshot)"}
          </span>
          <span className="text-[11px] text-slate-500">
            Export Excel sheets to CSV or PDF before uploading
          </span>
          <input
            type="file"
            accept="image/*,.pdf,.csv,.txt"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Or paste MPS table / text
          </label>
          <textarea
            rows={3}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
            placeholder="Paste rows copied directly from Excel or Google Sheets..."
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        <ActionButton
          type="button"
          variant="dark"
          icon={Sparkles}
          loading={analyzing}
          loadingText="Analyzing MPS file..."
          onClick={handleAnalyze}
          className="w-full py-2.5 rounded-xl text-xs"
        >
          Check Missing Submissions
        </ActionButton>

        {error && (
          <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        {result && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-extrabold text-emerald-700">
                  {result.submitted?.length || 0}
                </p>
                <p className="text-[11px] font-bold text-emerald-800">Submitted</p>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-extrabold text-rose-700">
                  {result.missing?.length || 0}
                </p>
                <p className="text-[11px] font-bold text-rose-800">Not Yet Submitted</p>
              </div>
            </div>

            {result.missing?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Missing Teachers
                </p>
                <div className="max-h-36 overflow-y-auto space-y-1.5">
                  {result.missing.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between bg-rose-50/70 border border-rose-200/70 rounded-xl px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={m.full_name} size="xs" />
                        <span className="font-semibold text-slate-800 truncate">{m.full_name}</span>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500">
                        {m.messenger_psid ? "Bot Linked" : "No Bot"}
                      </span>
                    </div>
                  ))}
                </div>
                <ActionButton
                  type="button"
                  variant="primary"
                  icon={Send}
                  loading={nudging}
                  loadingText="Sending reminders..."
                  onClick={handleNudgeAll}
                  className="w-full py-2.5 rounded-xl text-xs"
                >
                  Nudge Missing Teachers on Messenger
                </ActionButton>
              </div>
            )}

            {result.missing?.length === 0 && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Every approved teacher has submitted!
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
