import { useState } from "react";
import { Upload, Sparkles, Trash2, CheckCircle2, Clock } from "lucide-react";
import { Modal, ActionButton } from "./ui";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "DAILY"];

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

export default function ScheduleModal({
  open,
  teacher,
  existingEntries = [],
  accessToken,
  onClose,
  onSaveEntries,
}) {
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState(existingEntries);

  function resetAndClose() {
    if (parsing || saving) return;
    setError("");
    setFile(null);
    setRawText("");
    onClose();
  }

  async function handleParse() {
    if (!file && !rawText.trim()) {
      setError("Upload a schedule file (PDF, image, CSV, TXT) or paste schedule text first.");
      return;
    }
    setError("");
    setParsing(true);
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

      const res = await fetch("/api/parse-schedule", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not parse schedule.");
      setEntries(data.entries || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setParsing(false);
    }
  }

  function updateEntry(idx, patch) {
    setEntries((prev) => prev.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
  }

  function removeEntry(idx) {
    setEntries((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      await onSaveEntries(teacher.id, entries);
      resetAndClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={`Teaching Schedule — ${teacher?.full_name || ""}`}
      subtitle="Upload any schedule format (image, PDF, CSV, or pasted text). AI converts it into structured periods for COT matching and free-period substitute suggestions."
      onClose={resetAndClose}
    >
      <div className="space-y-4 text-sm">
        {/* Upload Zone */}
        <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/40 rounded-2xl p-4 cursor-pointer transition text-center">
          <Upload className="w-5 h-5 text-blue-600" />
          <span className="text-xs font-bold text-slate-800">
            {file ? file.name : "Choose Schedule File (Image, PDF, CSV, TXT)"}
          </span>
          <span className="text-[11px] text-slate-500">
            Take a clear photo or export from Excel as CSV/PDF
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
            Or paste schedule text
          </label>
          <textarea
            rows={3}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
            placeholder="e.g., Mon-Fri 7:30-8:30 G10 AP Rm 204 | 8:30-9:30 Vacant | 9:45-10:45 G9 AP Rm 201..."
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        <ActionButton
          type="button"
          variant="dark"
          icon={Sparkles}
          loading={parsing}
          loadingText="AI parsing schedule..."
          onClick={handleParse}
          className="w-full py-2.5 rounded-xl text-xs"
        >
          Parse Schedule with AI
        </ActionButton>

        {error && (
          <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        {/* Parsed Preview */}
        {entries.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Parsed Schedule ({entries.length} period{entries.length === 1 ? "" : "s"})
              </p>
              <button
                type="button"
                onClick={() =>
                  setEntries((prev) => [
                    ...prev,
                    {
                      day_of_week: "DAILY",
                      period_time: "7:30-8:30",
                      subject_grade: "",
                      room: "",
                      is_vacant: false,
                    },
                  ])
                }
                className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
              >
                + Add row
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2 pr-0.5">
              {entries.map((entry, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl border text-xs grid grid-cols-12 gap-1.5 items-center ${
                    entry.is_vacant
                      ? "bg-emerald-50/60 border-emerald-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <select
                    value={entry.day_of_week || "DAILY"}
                    onChange={(e) => updateEntry(idx, { day_of_week: e.target.value })}
                    className="col-span-3 border border-slate-200 rounded-lg px-1.5 py-1 bg-white text-[11px] font-semibold"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    value={entry.period_time || ""}
                    onChange={(e) => updateEntry(idx, { period_time: e.target.value })}
                    placeholder="7:30-8:30"
                    className="col-span-3 border border-slate-200 rounded-lg px-1.5 py-1 bg-white text-[11px]"
                  />
                  <input
                    value={entry.subject_grade || ""}
                    onChange={(e) => updateEntry(idx, { subject_grade: e.target.value })}
                    placeholder={entry.is_vacant ? "Vacant / Free" : "Subject & Grade"}
                    className="col-span-4 border border-slate-200 rounded-lg px-1.5 py-1 bg-white text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => removeEntry(idx)}
                    className="col-span-2 flex justify-end text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove row"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="col-span-7 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    <input
                      value={entry.room || ""}
                      onChange={(e) => updateEntry(idx, { room: e.target.value })}
                      placeholder="Room (e.g., Rm 204)"
                      className="w-full border border-slate-200 rounded-lg px-1.5 py-0.5 bg-white text-[11px]"
                    />
                  </div>
                  <label className="col-span-5 flex items-center justify-end gap-1 text-[10px] font-semibold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(entry.is_vacant)}
                      onChange={(e) => updateEntry(idx, { is_vacant: e.target.checked })}
                    />
                    Free / Vacant
                  </label>
                </div>
              ))}
            </div>

            <ActionButton
              type="button"
              variant="success"
              loading={saving}
              loadingText="Saving schedule..."
              onClick={handleSave}
              className="w-full py-2.5 rounded-xl text-sm"
            >
              Save Schedule to Database
            </ActionButton>
          </div>
        )}
      </div>
    </Modal>
  );
}
