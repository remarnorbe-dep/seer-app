import { useState } from "react";
import { Upload, Sparkles, CheckCircle2, AlertCircle, ClipboardList, ListChecks } from "lucide-react";
import { Modal, ActionButton, todayManila } from "./ui";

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

function formatItemLabel(item) {
  const grade = (item.grade_level || "").trim();
  const section = (item.section || "").trim();
  const subject = (item.subject || "").trim();
  const group = [grade, section].filter(Boolean).join(" - ");
  if (group && subject) return `${group} (${subject})`;
  return group || subject || "Unspecified class/subject";
}

export default function MpsModal({
  open,
  accessToken,
  onClose,
  onCreateMemoFromMps,
  onCreateTaskFromMps,
}) {
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState(null);
  const [dueDate, setDueDate] = useState(todayManila());
  const [label, setLabel] = useState("MPS Submission");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function resetAndClose() {
    if (analyzing) return;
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
        if (
          file.type === "text/csv" ||
          file.type === "text/plain" ||
          file.name.endsWith(".csv") ||
          file.name.endsWith(".txt")
        ) {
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

  function buildDescription() {
    const lines = (result?.missing || []).map((item) => `• ${formatItemLabel(item)}`);
    return `The following grade levels, sections, and subjects have no MPS submitted yet:\n${lines.join(
      "\n"
    )}\n\nPlease submit your MPS on or before the due date.`;
  }

  function handleSendToMemo() {
    if (!result?.missing?.length) return;
    onCreateMemoFromMps({
      title: label.trim() || "Missing MPS Submission",
      due_date: dueDate,
      description: buildDescription(),
    });
    setError("");
  }

  function handleSendToTask() {
    if (!result?.missing?.length) return;
    onCreateTaskFromMps({
      title: label.trim() || "Submit Missing MPS",
      due_date: dueDate,
      description: buildDescription(),
    });
    setError("");
  }

  return (
    <Modal
      open={open}
      title="MPS Checker (AI)"
      subtitle="Upload an MPS sheet (PDF, screenshot, CSV, or pasted table). AI finds grade levels, sections, and subjects with no MPS yet so you can turn the list into a memo or assigned task."
      onClose={resetAndClose}
    >
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Report Title</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Term 3 MPS Submission"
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
          loadingText="Checking sections & subjects..."
          onClick={handleAnalyze}
          className="w-full py-2.5 rounded-xl text-xs"
        >
          Find Sections &amp; Subjects Without MPS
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
                <p className="text-[11px] font-bold text-emerald-800">With MPS</p>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-extrabold text-rose-700">
                  {result.missing?.length || 0}
                </p>
                <p className="text-[11px] font-bold text-rose-800">No MPS Yet</p>
              </div>
            </div>

            {result.missing?.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Missing Grade / Section / Subject
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {result.missing.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 bg-rose-50/70 border border-rose-200/70 rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800">
                        {formatItemLabel(item)}
                      </span>
                      <span className="text-[10px] font-bold text-rose-700 shrink-0">
                        {item.reason || "No MPS yet"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <ActionButton
                    type="button"
                    variant="primary"
                    icon={ClipboardList}
                    onClick={handleSendToMemo}
                    className="w-full py-2.5 rounded-xl text-xs"
                  >
                    Create Memo
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="softBlue"
                    icon={ListChecks}
                    onClick={handleSendToTask}
                    className="w-full py-2.5 rounded-xl text-xs"
                  >
                    Assign as Task
                  </ActionButton>
                </div>
                <p className="text-[11px] text-slate-500 text-center">
                  Opens the standard Memo or Task form pre-filled with this list so you can pick
                  All, Department, or Specific teachers.
                </p>
              </div>
            )}

            {result.missing?.length === 0 && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Every grade, section, and subject in this file
                has an MPS score!
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
