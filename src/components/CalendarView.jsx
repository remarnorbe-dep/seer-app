import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  AlertTriangle,
  Trash2,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
} from "lucide-react";
import { ActionButton, formatDate, todayManila } from "./ui";

// Official DepEd Three-Term School Calendar SY 2026–2027 (DepEd Order No. 009, s. 2026)
// Runs Monday, June 8, 2026 – Thursday, April 8, 2027 (201 class days)
const DEPED_SY_2026_2027 = [
  // Pre-opening
  { date: "2026-05-04", title: "Oplan Balik Eskwela & Enrollment Starts", type: "DEPED", subtitle: "DO 009, s. 2026 (May 4–29)" },
  { date: "2026-05-29", title: "End of Enrollment Period", type: "DEPED", subtitle: "DO 009, s. 2026" },
  { date: "2026-06-01", title: "Brigada Eskwela Starts", type: "DEPED", subtitle: "National Schools Maintenance Week (June 1–5)" },
  { date: "2026-06-05", title: "Brigada Eskwela Ends", type: "DEPED", subtitle: "National Schools Maintenance Week" },
  // Term 1 (June 8 – September 15, 2026 | 69 class days)
  { date: "2026-06-08", title: "Opening of SY 2026–2027 (Start of Term 1)", type: "DEPED", subtitle: "Opening Block June 8–11 • BOSY & Health Assessment" },
  { date: "2026-06-15", title: "Term 1 Regular Classes Start", type: "DEPED", subtitle: "Term 1 Instructional Block (June 15–Sept 1)" },
  { date: "2026-07-06", title: "Term 1: 1st Summative Test", type: "EXAM", subtitle: "Teacher-made summative test (DO 009, s. 2026)" },
  { date: "2026-07-10", title: "End of BOSY Assessments Window", type: "DEPED", subtitle: "CRLA, RMA, Phil-IRI" },
  { date: "2026-07-28", title: "Term 1: 2nd Summative Test", type: "EXAM", subtitle: "Teacher-made summative test (DO 009, s. 2026)" },
  { date: "2026-08-28", title: "Term 1 Examination (Day 1)", type: "EXAM", subtitle: "DO 009, s. 2026" },
  { date: "2026-09-01", title: "Term 1 Examination (Day 2)", type: "EXAM", subtitle: "End of Term 1 Instructional Block" },
  { date: "2026-09-02", title: "Term 1 End-of-Term Block Starts", type: "DEPED", subtitle: "Grades, forms, report cards & INSET (Sept 2–15)" },
  { date: "2026-09-09", title: "Term 1 Report Card Distribution / PTC", type: "MEETING", subtitle: "DO 009, s. 2026" },
  { date: "2026-09-15", title: "End of Term 1", type: "DEPED", subtitle: "69 class days completed" },
  // Term 2 (September 16 – December 18, 2026 | 65 class days)
  { date: "2026-09-16", title: "Start of Term 2", type: "DEPED", subtitle: "Instructional Block (Sept 16–Dec 4)" },
  { date: "2026-09-21", title: "MOSY Assessments Window Starts", type: "DEPED", subtitle: "CRLA, RMA, Phil-IRI (Sept 21–25)" },
  { date: "2026-10-05", title: "World Teachers' Day", type: "HOLIDAY", subtitle: "Culmination of National Teachers' Month" },
  { date: "2026-12-03", title: "Term 2 Examination (Day 1)", type: "EXAM", subtitle: "DO 009, s. 2026" },
  { date: "2026-12-04", title: "Term 2 Examination (Day 2)", type: "EXAM", subtitle: "End of Term 2 Instructional Block" },
  { date: "2026-12-07", title: "Term 2 End-of-Term Block Starts", type: "DEPED", subtitle: "Grades, school forms, PTC & INSET (Dec 7–18)" },
  { date: "2026-12-18", title: "End of Term 2", type: "DEPED", subtitle: "65 class days completed" },
  { date: "2026-12-19", title: "Year-End / Christmas Break Starts", type: "DEPED", subtitle: "Wellness break (Dec 19–31, 2026 • No homework)" },
  // Term 3 (January 4 – April 8, 2027 | 67 class days)
  { date: "2027-01-04", title: "Resumption of Classes (Start of Term 3)", type: "DEPED", subtitle: "Instructional Block (Jan 4–Mar 23)" },
  { date: "2027-01-25", title: "Term 3: 1st Summative Test", type: "EXAM", subtitle: "Teacher-made summative test (DO 009, s. 2026)" },
  { date: "2027-01-30", title: "Early Registration Starts (SY 2027–2028)", type: "DEPED", subtitle: "Incoming Kinder, Grades 1, 7 & 11 (Jan 30–Feb 26)" },
  { date: "2027-02-16", title: "Term 3: 2nd Summative Test", type: "EXAM", subtitle: "Teacher-made summative test (DO 009, s. 2026)" },
  { date: "2027-02-26", title: "Early Registration Ends (SY 2027–2028)", type: "DEPED", subtitle: "DO 009, s. 2026" },
  { date: "2027-03-15", title: "Term 3 Exams — Graduating (Day 1)", type: "EXAM", subtitle: "Moving-up & graduating learners (DO 009, s. 2026)" },
  { date: "2027-03-16", title: "Term 3 Exams — Graduating (Day 2)", type: "EXAM", subtitle: "Moving-up & graduating learners" },
  { date: "2027-03-22", title: "Term 3 Exams — Other Levels (Day 1)", type: "EXAM", subtitle: "DO 009, s. 2026" },
  { date: "2027-03-23", title: "Term 3 Exams — Other Levels (Day 2)", type: "EXAM", subtitle: "End of Term 3 Instructional Block" },
  { date: "2027-03-24", title: "Term 3 End-of-Term Block Starts", type: "DEPED", subtitle: "Deliberation, forms & EOSY prep (Mar 24–Apr 8)" },
  { date: "2027-04-02", title: "In-Service Training (INSET)", type: "MEETING", subtitle: "Term 3 End-of-Term Block (Apr 2 & 5)" },
  { date: "2027-04-05", title: "In-Service Training (INSET)", type: "MEETING", subtitle: "Term 3 End-of-Term Block" },
  { date: "2027-04-06", title: "EOSY Rites (Day 1)", type: "DEPED", subtitle: "Moving-Up & Graduation Ceremonies (Apr 6–7)" },
  { date: "2027-04-07", title: "EOSY Rites (Day 2)", type: "DEPED", subtitle: "Moving-Up & Graduation Ceremonies" },
  { date: "2027-04-08", title: "End of SY 2026–2027 & Final PTC", type: "DEPED", subtitle: "Last day of classes • 201 class days • Report cards" },
  { date: "2027-04-09", title: "30-Day Teachers' EOSY Break Starts", type: "DEPED", subtitle: "April 9 – May 9, 2027" },
];

// Official Philippine Regular & Special Non-Working Holidays (2026–2027)
const PH_HOLIDAYS = [
  { date: "2026-01-01", title: "New Year's Day" },
  { date: "2026-04-02", title: "Maundy Thursday" },
  { date: "2026-04-03", title: "Good Friday" },
  { date: "2026-04-04", title: "Black Saturday" },
  { date: "2026-04-09", title: "Araw ng Kagitingan" },
  { date: "2026-05-01", title: "Labor Day" },
  { date: "2026-06-12", title: "Independence Day" },
  { date: "2026-08-21", title: "Ninoy Aquino Day" },
  { date: "2026-08-31", title: "National Heroes Day" },
  { date: "2026-11-01", title: "All Saints' Day" },
  { date: "2026-11-02", title: "All Souls' Day" },
  { date: "2026-11-30", title: "Bonifacio Day" },
  { date: "2026-12-08", title: "Immaculate Conception" },
  { date: "2026-12-25", title: "Christmas Day" },
  { date: "2026-12-30", title: "Rizal Day" },
  { date: "2026-12-31", title: "Last Day of the Year" },
  { date: "2027-01-01", title: "New Year's Day" },
  { date: "2027-02-06", title: "Chinese New Year" },
  { date: "2027-02-25", title: "EDSA Anniversary (Special Working Day)" },
  { date: "2027-03-25", title: "Maundy Thursday" },
  { date: "2027-03-26", title: "Good Friday" },
  { date: "2027-03-27", title: "Black Saturday" },
  { date: "2027-04-09", title: "Araw ng Kagitingan" },
  { date: "2027-05-01", title: "Labor Day" },
  { date: "2027-06-12", title: "Independence Day" },
  { date: "2027-08-21", title: "Ninoy Aquino Day" },
  { date: "2027-08-30", title: "National Heroes Day" },
  { date: "2027-11-01", title: "All Saints' Day" },
  { date: "2027-11-30", title: "Bonifacio Day" },
  { date: "2027-12-08", title: "Immaculate Conception" },
  { date: "2027-12-25", title: "Christmas Day" },
  { date: "2027-12-30", title: "Rizal Day" },
];

const TYPE_META = {
  DEPED: { label: "DepEd", pill: "bg-indigo-100 text-indigo-800 border-indigo-200", dot: "bg-indigo-600" },
  HOLIDAY: { label: "Holiday", pill: "bg-rose-100 text-rose-700 border-rose-200", dot: "bg-rose-500" },
  MEMO: { label: "Memo / Task", pill: "bg-blue-100 text-blue-700 border-blue-200", dot: "bg-blue-600" },
  TASK: { label: "Task", pill: "bg-violet-100 text-violet-700 border-violet-200", dot: "bg-violet-600" },
  COT: { label: "COT", pill: "bg-amber-100 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  LEAVE: { label: "Leave", pill: "bg-pink-100 text-pink-700 border-pink-200", dot: "bg-pink-500" },
  EXAM: { label: "Exam", pill: "bg-purple-100 text-purple-800 border-purple-200", dot: "bg-purple-600" },
  MEETING: { label: "Meeting", pill: "bg-sky-100 text-sky-700 border-sky-200", dot: "bg-sky-500" },
  ACTIVITY: { label: "Activity", pill: "bg-emerald-100 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  SUB: { label: "Coverage", pill: "bg-teal-100 text-teal-700 border-teal-200", dot: "bg-teal-500" },
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toIsoDate(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function CalendarView({
  isAdmin,
  memos,
  cots,
  leaves,
  events,
  substitutions,
  busy,
  onAddEvent,
  onDeleteEvent,
}) {
  const today = todayManila();
  const [initY, initM] = today.split("-").map(Number);
  const [viewYear, setViewYear] = useState(initY);
  const [viewMonth, setViewMonth] = useState(initM - 1);
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterType, setFilterType] = useState("ALL");

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-PH", {
    month: "long",
    year: "numeric",
  });

  const dayMap = useMemo(() => {
    const map = {};
    function push(date, item) {
      if (!date) return;
      if (!map[date]) map[date] = [];
      map[date].push(item);
    }

    DEPED_SY_2026_2027.forEach((d, i) =>
      push(d.date, {
        id: `deped_${d.date}_${i}`,
        type: d.type,
        title: d.title,
        subtitle: d.subtitle,
      })
    );

    PH_HOLIDAYS.forEach((h) =>
      push(h.date, {
        id: `hol_${h.date}`,
        type: "HOLIDAY",
        title: h.title,
        subtitle: "Philippine Official Holiday",
      })
    );

    (memos || []).forEach((m) =>
      push(m.due_date, {
        id: `memo_${m.id}`,
        type: m.assigned_department === "TASK" ? "TASK" : "MEMO",
        title: m.title,
        subtitle: m.reference_no ? `Due • ${m.reference_no}` : "Submission deadline",
      })
    );

    (cots || [])
      .filter((c) => c.status !== "CANCELLED")
      .forEach((c) =>
        push(c.scheduled_date, {
          id: `cot_${c.id}`,
          type: "COT",
          title: `COT: ${c.profiles?.full_name || "Teacher"}`,
          subtitle: `${c.period_time} • ${c.subject_grade}${c.room ? ` (${c.room})` : ""}`,
          period: c.period_time,
        })
      );

    (leaves || []).forEach((l) => {
      const start = new Date(`${l.start_date}T00:00:00`);
      const end = new Date(`${l.end_date}T00:00:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;
      const cur = new Date(start);
      let guard = 0;
      while (cur <= end && guard < 31) {
        const iso = toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate());
        push(iso, {
          id: `leave_${l.id}_${iso}`,
          type: "LEAVE",
          title: `Leave: ${l.profiles?.full_name || "Teacher"}`,
          subtitle: `${l.leave_type} (${l.status})`,
        });
        cur.setDate(cur.getDate() + 1);
        guard++;
      }
    });

    (events || []).forEach((ev) =>
      push(ev.event_date, {
        id: `ev_${ev.id}`,
        rawId: ev.id,
        custom: true,
        type: ev.category || "ACTIVITY",
        title: ev.title,
        subtitle: ev.notes || ev.category || "School event",
        time: ev.event_time,
        location: ev.location,
      })
    );

    (substitutions || []).forEach((s) =>
      push(s.sub_date, {
        id: `sub_${s.id}`,
        type: "SUB",
        title: `Cover: ${s.substitute?.full_name || "Substitute"}`,
        subtitle: `${s.period_time} • ${s.subject_grade} (for ${s.absent?.full_name || "Teacher"})`,
      })
    );

    return map;
  }, [memos, cots, leaves, events, substitutions]);

  function filterItems(items = []) {
    if (filterType === "ALL") return items;
    if (filterType === "MEMO") return items.filter((i) => i.type === "MEMO" || i.type === "TASK");
    return items.filter((i) => i.type === filterType);
  }

  function hasClash(items = []) {
    const cotPeriods = items.filter((i) => i.type === "COT").map((i) => i.period).filter(Boolean);
    const hasCotOverlap = new Set(cotPeriods).size < cotPeriods.length;
    const hasHolidayClash =
      items.some((i) => i.type === "HOLIDAY") &&
      items.some((i) => ["COT", "EXAM", "MEETING", "ACTIVITY"].includes(i.type));
    const leaveCount = items.filter((i) => i.type === "LEAVE").length;
    return hasCotOverlap || hasHolidayClash || leaveCount >= 2;
  }

  const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1);
      setViewMonth(11);
    } else setViewMonth(viewMonth - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear(viewYear + 1);
      setViewMonth(0);
    } else setViewMonth(viewMonth + 1);
  }

  const selectedItems = filterItems(dayMap[selectedDate] || []);
  const selectedHasClash = hasClash(dayMap[selectedDate] || []);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">School Calendar of Events</h2>
          <p className="text-xs text-slate-500">
            Includes official <strong>DepEd Order No. 009, s. 2026</strong> three-term calendar
            (June 8, 2026 – April 8, 2027 • 201 class days).
          </p>
        </div>
        {isAdmin && (
          <ActionButton
            icon={Plus}
            onClick={() => onAddEvent(selectedDate)}
            className="px-4 py-2 rounded-xl text-xs"
          >
            Add Event
          </ActionButton>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: "ALL", label: "All" },
          { id: "DEPED", label: "DepEd SY 26-27" },
          { id: "EXAM", label: "Exams" },
          { id: "MEMO", label: "Memos & Tasks" },
          { id: "COT", label: "COT" },
          { id: "LEAVE", label: "Leave" },
          { id: "MEETING", label: "Meetings / INSET" },
          { id: "ACTIVITY", label: "Activities" },
          { id: "HOLIDAY", label: "Holidays" },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterType(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              filterType === f.id
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        {/* Monthly Grid */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <button
              onClick={prevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">{monthLabel}</h3>
              <button
                onClick={() => {
                  setViewYear(initY);
                  setViewMonth(initM - 1);
                  setSelectedDate(today);
                }}
                className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md hover:bg-blue-100 cursor-pointer"
              >
                Today
              </button>
            </div>
            <button
              onClick={nextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 py-2">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {cells.map((day, idx) => {
              if (!day) {
                return <div key={`empty_${idx}`} className="min-h-[78px] sm:min-h-[92px] bg-slate-50/40" />;
              }
              const iso = toIsoDate(viewYear, viewMonth, day);
              const rawItems = dayMap[iso] || [];
              const items = filterItems(rawItems);
              const clash = hasClash(rawItems);
              const isToday = iso === today;
              const isSelected = iso === selectedDate;

              return (
                <button
                  key={iso}
                  onClick={() => setSelectedDate(iso)}
                  className={`min-h-[78px] sm:min-h-[92px] p-1.5 text-left flex flex-col gap-1 transition cursor-pointer ${
                    isSelected
                      ? "bg-blue-50/70 ring-2 ring-inset ring-blue-500"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-[11px] font-bold w-6 h-6 rounded-full inline-flex items-center justify-center ${
                        isToday
                          ? "bg-blue-700 text-white"
                          : isSelected
                          ? "text-blue-700"
                          : "text-slate-700"
                      }`}
                    >
                      {day}
                    </span>
                    {clash && (
                      <AlertTriangle
                        title="Scheduling clash detected"
                        className="w-3.5 h-3.5 text-amber-500 shrink-0"
                      />
                    )}
                  </div>

                  <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden">
                    {items.slice(0, 2).map((item) => {
                      const meta = TYPE_META[item.type] || TYPE_META.ACTIVITY;
                      return (
                        <span
                          key={item.id}
                          className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border truncate ${meta.pill}`}
                        >
                          {item.title}
                        </span>
                      );
                    })}
                    {items.length > 2 && (
                      <span className="text-[9px] font-bold text-slate-500 pl-1">
                        +{items.length - 2} more
                      </span>
                    )}
                  </div>

                  <div className="flex sm:hidden flex-wrap gap-1 pt-0.5">
                    {items.slice(0, 4).map((item) => {
                      const meta = TYPE_META[item.type] || TYPE_META.ACTIVITY;
                      return <span key={item.id} className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />;
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda Panel */}
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{formatDate(selectedDate)}</h3>
                <p className="text-[11px] text-slate-500">{selectedItems.length} item(s)</p>
              </div>
            </div>
            {isAdmin && (
              <button
                onClick={() => onAddEvent(selectedDate)}
                className="text-xs font-bold text-blue-700 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg cursor-pointer"
              >
                + Event
              </button>
            )}
          </div>

          {selectedHasClash && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Schedule clash flagged:</strong> multiple leaves, overlapping COT slots,
                or an activity scheduled on a holiday.
              </span>
            </div>
          )}

          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              Nothing scheduled for this date.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
              {selectedItems.map((item) => {
                const meta = TYPE_META[item.type] || TYPE_META.ACTIVITY;
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.pill}`}
                      >
                        {meta.label}
                      </span>
                      {isAdmin && item.custom && (
                        <ActionButton
                          variant="danger"
                          icon={Trash2}
                          loading={Boolean(busy[`del_ev_${item.rawId}`])}
                          onClick={() => onDeleteEvent(item.rawId)}
                          className="p-1 rounded-lg text-[10px]"
                          title="Delete event"
                        />
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-600">{item.subtitle}</p>
                    {(item.time || item.location) && (
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 pt-0.5">
                        {item.time && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {item.time}
                          </span>
                        )}
                        {item.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {item.location}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
