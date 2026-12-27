import { useMemo, useState } from "react";
import {
  Clock,
  SlidersHorizontal,
  Search,
  Download,
  Pencil,
  Plus,
  Trash2,
  Coffee,
  Check,
  X,
  Users,
  CalendarDays,
} from "lucide-react";
import { Avatar, Modal, ActionButton } from "./ui";
import {
  DEFAULT_BELL_CONFIG,
  SCHEDULE_DAYS,
  findScheduleMatch,
  generateBellSchedule,
  getBellSchedule,
  getTodayWeekdayCode,
  inferGradeLevels,
} from "../utils/bellSchedule";

const GRADE_LEVEL_PRESETS = [
  "Kinder",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
];

function csvEscape(val) {
  const s = String(val ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function MasterScheduleTab({
  members = [],
  schedules = [],
  schoolSettings = {},
  isAdmin = false,
  onSaveSchoolSettings,
  onEditTeacherSchedule,
}) {
  const bellSlots = useMemo(() => getBellSchedule(schoolSettings), [schoolSettings]);
  const classSlots = useMemo(
    () => bellSlots.filter((s) => s.type !== "BREAK"),
    [bellSlots]
  );
  const teacherGradeMap = useMemo(
    () => schoolSettings?.teacher_grade_levels || {},
    [schoolSettings]
  );

  const [selectedDay, setSelectedDay] = useState(() => getTodayWeekdayCode());
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");

  // Inline grade level editing (Admin)
  const [editingGradeId, setEditingGradeId] = useState(null);
  const [gradeDraft, setGradeDraft] = useState("");
  const [savingGrade, setSavingGrade] = useState(false);

  // Bell Schedule Config Modal (Admin)
  const [configOpen, setConfigOpen] = useState(false);
  const [configForm, setConfigForm] = useState(() => ({
    ...DEFAULT_BELL_CONFIG,
    ...(schoolSettings?.bell_config || {}),
  }));
  const [slotsDraft, setSlotsDraft] = useState(bellSlots);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configError, setConfigError] = useState("");

  function openConfigModal() {
    setConfigForm({
      ...DEFAULT_BELL_CONFIG,
      ...(schoolSettings?.bell_config || {}),
    });
    setSlotsDraft(bellSlots.map((s) => ({ ...s })));
    setConfigError("");
    setConfigOpen(true);
  }

  function handleGenerateSlots() {
    const generated = generateBellSchedule(configForm);
    setSlotsDraft(generated);
    setConfigError("");
  }

  function updateSlot(idx, patch) {
    setSlotsDraft((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  function removeSlot(idx) {
    setSlotsDraft((prev) => prev.filter((_, i) => i !== idx));
  }

  function addSlot() {
    setSlotsDraft((prev) => [
      ...prev,
      {
        id: `slot_${Date.now()}`,
        label: `Period ${prev.filter((s) => s.type !== "BREAK").length + 1}`,
        time: "",
        type: "CLASS",
      },
    ]);
  }

  async function handleSaveConfig() {
    const cleaned = slotsDraft
      .map((s, idx) => ({
        id: s.id || `slot_${idx}`,
        label: String(s.label || "").trim() || `Slot ${idx + 1}`,
        time: String(s.time || "").trim(),
        type: s.type === "BREAK" ? "BREAK" : "CLASS",
      }))
      .filter((s) => s.time);

    if (cleaned.length === 0) {
      setConfigError("Add at least one period with a time range (e.g., 7:30-8:30).");
      return;
    }

    const classTimes = cleaned.filter((s) => s.type !== "BREAK").map((s) => s.time);
    if (classTimes.length === 0) {
      setConfigError("Keep at least one teaching period (type: Class).");
      return;
    }

    setSavingConfig(true);
    setConfigError("");
    try {
      await onSaveSchoolSettings({
        ...(schoolSettings || {}),
        bell_config: configForm,
        bell_schedule: cleaned,
        cot_periods: classTimes,
      });
      setConfigOpen(false);
    } catch (err) {
      setConfigError(err?.message || "Could not save time schedule.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function saveTeacherGradeLevel(teacherId) {
    setSavingGrade(true);
    try {
      const nextMap = { ...(teacherGradeMap || {}) };
      const val = gradeDraft.trim();
      if (val) nextMap[teacherId] = val;
      else delete nextMap[teacherId];

      await onSaveSchoolSettings({
        ...(schoolSettings || {}),
        teacher_grade_levels: nextMap,
      });
      setEditingGradeId(null);
      setGradeDraft("");
    } finally {
      setSavingGrade(false);
    }
  }

  // Enrich each teacher with their schedule rows & resolved grade level dept
  const enrichedRows = useMemo(() => {
    return members.map((m) => {
      const tRows = schedules.filter((s) => s.teacher_id === m.id);
      const explicitGrade = teacherGradeMap[m.id] || "";
      const inferredGrades = inferGradeLevels(tRows);
      const gradeDisplay = explicitGrade || inferredGrades.join(", ") || "";
      const subjectDept = m.department || "General";
      return {
        member: m,
        tRows,
        hasSchedule: tRows.length > 0,
        explicitGrade,
        gradeDisplay,
        gradeTags: explicitGrade
          ? [explicitGrade]
          : inferredGrades,
        subjectDept,
      };
    });
  }, [members, schedules, teacherGradeMap]);

  const gradeOptions = useMemo(() => {
    const set = new Set();
    for (const r of enrichedRows) {
      for (const g of r.gradeTags) set.add(g);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [enrichedRows]);

  const deptOptions = useMemo(() => {
    const set = new Set();
    for (const r of enrichedRows) set.add(r.subjectDept);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows
      .filter((r) => {
        if (gradeFilter !== "ALL" && !r.gradeTags.includes(gradeFilter)) return false;
        if (deptFilter !== "ALL" && r.subjectDept !== deptFilter) return false;
        if (!q) return true;
        if (r.member.full_name?.toLowerCase().includes(q)) return true;
        if (r.subjectDept.toLowerCase().includes(q)) return true;
        if (r.gradeDisplay.toLowerCase().includes(q)) return true;
        return r.tRows.some(
          (s) =>
            s.subject_grade?.toLowerCase().includes(q) ||
            s.room?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.member.full_name || "").localeCompare(b.member.full_name || ""));
  }, [enrichedRows, search, gradeFilter, deptFilter]);

  const freeCountsBySlot = useMemo(() => {
    const counts = {};
    for (const slot of bellSlots) {
      if (slot.type === "BREAK") continue;
      let free = 0;
      let busy = 0;
      for (const r of filteredRows) {
        if (!r.hasSchedule) continue;
        const match = findScheduleMatch(r.tRows, selectedDay, slot.time);
        if (!match || match.is_vacant) free++;
        else busy++;
      }
      counts[slot.id] = { free, busy };
    }
    return counts;
  }, [bellSlots, filteredRows, selectedDay]);

  const withScheduleCount = enrichedRows.filter((r) => r.hasSchedule).length;

  function handleExportCsv() {
    const headers = [
      "Teacher",
      "Grade Level Department",
      "Subject Department",
      ...bellSlots.map((s) => `${s.label} (${s.time})`),
    ];
    const rows = filteredRows.map((r) => {
      const cells = bellSlots.map((slot) => {
        if (slot.type === "BREAK") return slot.label;
        if (!r.hasSchedule) return "Not Set";
        const match = findScheduleMatch(r.tRows, selectedDay, slot.time);
        if (!match || match.is_vacant) return "FREE";
        return `${match.subject_grade || "Class"}${match.room ? ` (${match.room})` : ""}`;
      });
      return [r.member.full_name, r.gradeDisplay || "—", r.subjectDept, ...cells];
    });
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SEER-Master-Schedule-${selectedDay}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Top Summary & Controls */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-600" />
              Master Teachers Schedule
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Lookup table for Leave &amp; Coverage, substitute suggestions, and COT scheduling.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <ActionButton
                type="button"
                variant="softBlue"
                icon={SlidersHorizontal}
                onClick={openConfigModal}
                className="px-3 py-2 rounded-xl text-xs"
              >
                Configure Time Schedule
              </ActionButton>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Summary pills */}
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            <Users className="w-3.5 h-3.5" />
            {enrichedRows.length} Teacher{enrichedRows.length === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            {withScheduleCount} with Schedule Saved
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
            <Clock className="w-3.5 h-3.5" />
            {classSlots.length} Teaching Period{classSlots.length === 1 ? "" : "s"}
            {bellSlots.some((s) => s.type === "BREAK") ? " + Breaks" : ""}
          </span>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1">
            {[...SCHEDULE_DAYS, "ALL"].map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  selectedDay === day
                    ? "bg-indigo-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 flex-1 lg:justify-end">
            <div className="relative flex-1 sm:max-w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teacher, subject, room..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:border-indigo-400 outline-none"
              />
            </div>

            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 font-medium"
            >
              <option value="ALL">All Grade Levels</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 font-medium"
            >
              <option value="ALL">All Subject Depts.</option>
              {deptOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Master Schedule Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="sticky left-0 z-20 bg-slate-50 px-4 py-3 text-[11px] font-extrabold uppercase tracking-wide text-slate-600 border-r border-slate-200 min-w-[200px]">
                  Teacher
                </th>
                <th className="px-3 py-3 text-[11px] font-extrabold uppercase tracking-wide text-slate-600 border-r border-slate-100 min-w-[125px]">
                  Grade Level Dept.
                </th>
                <th className="px-3 py-3 text-[11px] font-extrabold uppercase tracking-wide text-slate-600 border-r border-slate-200 min-w-[130px]">
                  Subject Dept.
                </th>
                {bellSlots.map((slot) => (
                  <th
                    key={slot.id}
                    className={`px-2.5 py-2.5 text-center border-r border-slate-100 last:border-r-0 ${
                      slot.type === "BREAK"
                        ? "bg-amber-50/80 text-amber-800 min-w-[86px]"
                        : "min-w-[130px]"
                    }`}
                  >
                    <p className="text-[11px] font-extrabold text-slate-800 flex items-center justify-center gap-1 whitespace-nowrap">
                      {slot.type === "BREAK" && <Coffee className="w-3 h-3 text-amber-600" />}
                      {slot.label}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 mt-0.5 whitespace-nowrap">
                      {slot.time}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={3 + bellSlots.length}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No teachers match your current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const m = row.member;
                  const isEditingGrade = editingGradeId === m.id;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Sticky Teacher Cell */}
                      <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar name={m.full_name} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {m.full_name}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {row.hasSchedule
                                  ? `${row.tRows.length} period${row.tRows.length === 1 ? "" : "s"}`
                                  : "No schedule yet"}
                              </p>
                            </div>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onEditTeacherSchedule(m)}
                              title={`Edit ${m.full_name}'s schedule`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Grade Level Dept Cell */}
                      <td className="px-3 py-2.5 border-r border-slate-100 text-xs">
                        {isEditingGrade ? (
                          <div className="flex items-center gap-1">
                            <input
                              list="seer-grade-levels"
                              value={gradeDraft}
                              onChange={(e) => setGradeDraft(e.target.value)}
                              placeholder="e.g., Grade 10"
                              className="w-24 text-[11px] border border-indigo-300 rounded-md px-1.5 py-1 bg-white outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              disabled={savingGrade}
                              onClick={() => saveTeacherGradeLevel(m.id)}
                              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGradeId(null);
                                setGradeDraft("");
                              }}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-1 group">
                            <span
                              className={`text-[11px] font-semibold ${
                                row.gradeDisplay ? "text-slate-800" : "text-slate-400"
                              }`}
                            >
                              {row.gradeDisplay || "—"}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGradeId(m.id);
                                  setGradeDraft(row.explicitGrade || row.gradeDisplay || "");
                                }}
                                title="Set grade level department"
                                className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer transition"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Subject Dept Cell */}
                      <td className="px-3 py-2.5 border-r border-slate-200">
                        <span className="inline-block text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
                          {row.subjectDept}
                        </span>
                      </td>

                      {/* Dynamic Bell Schedule Period Cells */}
                      {bellSlots.map((slot) => {
                        if (slot.type === "BREAK") {
                          return (
                            <td
                              key={slot.id}
                              className="px-2 py-2.5 text-center bg-amber-50/40 border-r border-slate-100 last:border-r-0"
                            >
                              <span className="text-[10px] font-semibold text-amber-700/70">
                                {slot.label}
                              </span>
                            </td>
                          );
                        }

                        if (!row.hasSchedule) {
                          return (
                            <td
                              key={slot.id}
                              onClick={isAdmin ? () => onEditTeacherSchedule(m) : undefined}
                              className={`px-2 py-2.5 text-center border-r border-slate-100 last:border-r-0 ${
                                isAdmin ? "cursor-pointer hover:bg-indigo-50/40" : ""
                              }`}
                            >
                              <span className="text-[10px] text-slate-300 font-medium">—</span>
                            </td>
                          );
                        }

                        const match = findScheduleMatch(row.tRows, selectedDay, slot.time);
                        if (!match || match.is_vacant) {
                          return (
                            <td
                              key={slot.id}
                              onClick={isAdmin ? () => onEditTeacherSchedule(m) : undefined}
                              className={`px-2 py-2.5 text-center border-r border-slate-100 last:border-r-0 ${
                                isAdmin ? "cursor-pointer hover:bg-emerald-50/80" : ""
                              }`}
                            >
                              <span className="inline-block text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                FREE
                              </span>
                            </td>
                          );
                        }

                        return (
                          <td
                            key={slot.id}
                            onClick={isAdmin ? () => onEditTeacherSchedule(m) : undefined}
                            className={`px-2 py-2 border-r border-slate-100 last:border-r-0 align-top ${
                              isAdmin ? "cursor-pointer hover:bg-indigo-50/50" : ""
                            }`}
                          >
                            <div className="bg-indigo-50/70 border border-indigo-100 rounded-lg px-2 py-1 text-left">
                              <p className="text-[11px] font-bold text-indigo-950 leading-tight line-clamp-2">
                                {match.subject_grade || "Class"}
                              </p>
                              {match.room && (
                                <p className="text-[9.5px] font-medium text-indigo-700/80 mt-0.5 truncate">
                                  {match.room}
                                </p>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200">
                  <td
                    colSpan={3}
                    className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 text-[11px] font-extrabold text-slate-700 border-r border-slate-200"
                  >
                    Available / Free Teachers ({selectedDay})
                  </td>
                  {bellSlots.map((slot) => {
                    if (slot.type === "BREAK") {
                      return (
                        <td
                          key={slot.id}
                          className="px-2 py-2.5 text-center bg-amber-50/60 border-r border-slate-100 last:border-r-0 text-[10px] font-semibold text-amber-700"
                        >
                          Break
                        </td>
                      );
                    }
                    const stat = freeCountsBySlot[slot.id] || { free: 0, busy: 0 };
                    return (
                      <td
                        key={slot.id}
                        className="px-2 py-2.5 text-center border-r border-slate-100 last:border-r-0"
                      >
                        <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                          {stat.free} free
                        </span>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <datalist id="seer-grade-levels">
        {GRADE_LEVEL_PRESETS.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>

      {/* Configure Time Schedule Modal (Admin Only) */}
      <Modal
        open={configOpen}
        title="Configure School Time Schedule"
        subtitle="Set your school's first period start, class duration, recess, and lunch breaks. Updates both the Master Schedule table and COT / Coverage period options."
        onClose={() => !savingConfig && setConfigOpen(false)}
      >
        <div className="space-y-4 text-xs">
          {/* Quick Auto-Generator */}
          <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3.5 space-y-3">
            <p className="font-bold text-indigo-950 text-xs">Quick Schedule Generator</p>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  1st Period Start
                </label>
                <input
                  type="time"
                  value={configForm.startTime}
                  onChange={(e) => setConfigForm({ ...configForm, startTime: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  # of Periods
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={configForm.periodCount}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, periodCount: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Class (mins)
                </label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  step={5}
                  value={configForm.periodMinutes}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, periodMinutes: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                />
              </div>
            </div>

            {/* Recess row */}
            <div className="grid grid-cols-12 gap-2 items-center">
              <label className="col-span-4 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(configForm.hasRecess)}
                  onChange={(e) => setConfigForm({ ...configForm, hasRecess: e.target.checked })}
                />
                Recess
              </label>
              <div className="col-span-4 flex items-center gap-1">
                <span className="text-[10px] text-slate-500">After P</span>
                <input
                  type="number"
                  min={1}
                  max={13}
                  disabled={!configForm.hasRecess}
                  value={configForm.recessAfter}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, recessAfter: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-1.5 py-1 bg-white disabled:opacity-50"
                />
              </div>
              <div className="col-span-4 flex items-center gap-1">
                <input
                  type="number"
                  min={5}
                  max={90}
                  step={5}
                  disabled={!configForm.hasRecess}
                  value={configForm.recessMinutes}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, recessMinutes: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-1.5 py-1 bg-white disabled:opacity-50"
                />
                <span className="text-[10px] text-slate-500">m</span>
              </div>
            </div>

            {/* Lunch row */}
            <div className="grid grid-cols-12 gap-2 items-center">
              <label className="col-span-4 flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(configForm.hasLunch)}
                  onChange={(e) => setConfigForm({ ...configForm, hasLunch: e.target.checked })}
                />
                Lunch
              </label>
              <div className="col-span-4 flex items-center gap-1">
                <span className="text-[10px] text-slate-500">After P</span>
                <input
                  type="number"
                  min={1}
                  max={13}
                  disabled={!configForm.hasLunch}
                  value={configForm.lunchAfter}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, lunchAfter: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-1.5 py-1 bg-white disabled:opacity-50"
                />
              </div>
              <div className="col-span-4 flex items-center gap-1">
                <input
                  type="number"
                  min={15}
                  max={150}
                  step={5}
                  disabled={!configForm.hasLunch}
                  value={configForm.lunchMinutes}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, lunchMinutes: Number(e.target.value) })
                  }
                  className="w-full border border-slate-200 rounded-lg px-1.5 py-1 bg-white disabled:opacity-50"
                />
                <span className="text-[10px] text-slate-500">m</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateSlots}
              className="w-full py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer transition"
            >
              Generate Slots
            </button>
          </div>

          {/* Editable Slot List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-800">
                Fine-Tune Columns ({slotsDraft.length})
              </p>
              <button
                type="button"
                onClick={addSlot}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Slot
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
              {slotsDraft.map((slot, idx) => (
                <div
                  key={slot.id || idx}
                  className={`grid grid-cols-12 gap-1.5 items-center p-2 rounded-xl border ${
                    slot.type === "BREAK"
                      ? "bg-amber-50/70 border-amber-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <input
                    value={slot.label}
                    onChange={(e) => updateSlot(idx, { label: e.target.value })}
                    placeholder="1st Period"
                    className="col-span-4 border border-slate-200 rounded-lg px-2 py-1 bg-white text-[11px] font-semibold"
                  />
                  <input
                    value={slot.time}
                    onChange={(e) => updateSlot(idx, { time: e.target.value })}
                    placeholder="7:30-8:30"
                    className="col-span-4 border border-slate-200 rounded-lg px-2 py-1 bg-white text-[11px]"
                  />
                  <select
                    value={slot.type}
                    onChange={(e) => updateSlot(idx, { type: e.target.value })}
                    className="col-span-3 border border-slate-200 rounded-lg px-1 py-1 bg-white text-[10px] font-semibold"
                  >
                    <option value="CLASS">Class</option>
                    <option value="BREAK">Break</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeSlot(idx)}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove slot"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {configError && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
              {configError}
            </p>
          )}

          <ActionButton
            type="button"
            variant="success"
            loading={savingConfig}
            loadingText="Saving schedule..."
            onClick={handleSaveConfig}
            className="w-full py-2.5 rounded-xl text-sm"
          >
            Save Time Schedule
          </ActionButton>
        </div>
      </Modal>
    </div>
  );
}
