import { useState } from "react";
import { Search, CheckCircle2, MessageCircle } from "lucide-react";
import { Avatar } from "./ui";

export default function TeacherMultiSelect({
  teachers = [],
  selectedIds = [],
  onChange,
  label = "Select Teachers",
}) {
  const [query, setQuery] = useState("");

  const filtered = teachers.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (t.full_name || "").toLowerCase().includes(q) ||
      (t.department || "").toLowerCase().includes(q)
    );
  });

  const selectedSet = new Set(selectedIds);

  function toggle(id) {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(Array.from(next));
  }

  function selectAllFiltered() {
    const next = new Set(selectedSet);
    filtered.forEach((t) => next.add(t.id));
    onChange(Array.from(next));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">
          {label}
          <span className="ml-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-full">
            {selectedIds.length} selected
          </span>
        </label>
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <button
            type="button"
            onClick={selectAllFiltered}
            className="text-blue-700 hover:underline cursor-pointer"
          >
            Select all
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or department..."
          className="w-full border border-slate-200 bg-slate-50 focus:bg-white rounded-xl pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition"
        />
      </div>

      <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
        {filtered.length === 0 ? (
          <p className="p-3 text-xs text-slate-400 text-center">No matching teachers found.</p>
        ) : (
          filtered.map((t) => {
            const checked = selectedSet.has(t.id);
            return (
              <label
                key={t.id}
                className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition select-none ${
                  checked ? "bg-blue-50/70" : "hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(t.id)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-500 w-3.5 h-3.5 shrink-0"
                />
                <Avatar name={t.full_name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">{t.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {t.department || "General Faculty"}
                  </p>
                </div>
                {t.messenger_psid ? (
                  <span
                    title="Linked to Messenger Bot"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded-full shrink-0"
                  >
                    <MessageCircle className="w-2.5 h-2.5" /> Linked
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 shrink-0">No bot</span>
                )}
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}
