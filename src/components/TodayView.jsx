import {
  Calendar,
  ClipboardList,
  UserX,
  Wrench,
  Megaphone,
  Copy,
  Pin,
  ArrowRight,
} from "lucide-react";
import { StatusBadge, DuePill, formatDate, todayManila } from "./ui";

export default function TodayView({
  memos,
  submissions,
  cots,
  leaves,
  repairs,
  announcements,
  onNavigate,
  onCopyMemoGC,
}) {
  const today = todayManila();

  const onLeaveToday = leaves.filter((l) => l.start_date <= today && l.end_date >= today);
  const upcomingLeaves = leaves
    .filter((l) => l.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 6);

  const upcomingCots = cots
    .filter((c) => c.scheduled_date >= today && c.status !== "CANCELLED")
    .sort((a, b) => `${a.scheduled_date} ${a.period_time}`.localeCompare(`${b.scheduled_date} ${b.period_time}`))
    .slice(0, 6);

  const pendingCotCount = cots.filter((c) => c.status === "REQUESTED").length;
  const openRepairCount = repairs.filter((r) => r.status !== "FIXED").length;
  const pinnedAnnouncements = announcements.filter((a) => a.pinned).slice(0, 2);

  function getMemoProgress(memoId) {
    const rows = submissions.filter((s) => s.memo_id === memoId);
    const done = rows.filter((s) => s.status === "SUBMITTED").length;
    const total = rows.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }

  return (
    <div className="space-y-5">
      {/* KPI Pulse Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "On Leave Today",
            value: onLeaveToday.length,
            sub: `${upcomingLeaves.length} active/upcoming`,
            icon: UserX,
            accent: "bg-rose-50 text-rose-600",
            tab: "leave",
          },
          {
            label: "COT Requests",
            value: pendingCotCount,
            sub: `${upcomingCots.length} upcoming slots`,
            icon: Calendar,
            accent: "bg-amber-50 text-amber-600",
            tab: "cot",
          },
          {
            label: "Active Memos",
            value: memos.length,
            sub: "Track submissions",
            icon: ClipboardList,
            accent: "bg-blue-50 text-blue-700",
            tab: "memos",
          },
          {
            label: "Open Repairs",
            value: openRepairCount,
            sub: `${repairs.filter((r) => r.urgency === "URGENT" && r.status !== "FIXED").length} urgent`,
            icon: Wrench,
            accent: "bg-emerald-50 text-emerald-700",
            tab: "repairs",
          },
        ].map(({ label, value, sub, icon: Icon, accent, tab }) => (
          <button
            key={label}
            onClick={() => onNavigate(tab)}
            className="text-left bg-white p-4 rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-sm transition group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className={`p-2 rounded-xl ${accent}`}>
                <Icon className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-3">{value}</p>
            <p className="text-xs font-semibold text-slate-700">{label}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>
          </button>
        ))}
      </div>

      {/* Pinned Announcements Strip */}
      {pinnedAnnouncements.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-800 font-bold text-xs uppercase tracking-wide">
              <Megaphone className="w-4 h-4" />
              Pinned School Notices
            </div>
            <button
              onClick={() => onNavigate("announcements")}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              View all
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {pinnedAnnouncements.map((a) => (
              <div key={a.id} className="bg-white border border-blue-100 rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Pin className="w-3 h-3 text-blue-600 shrink-0" />
                  <p className="text-sm font-semibold text-slate-900 truncate">{a.title}</p>
                  <StatusBadge value={a.category} className="ml-auto" />
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{a.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Two-column Visual Tables: Upcoming COTs & Leave Board */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Upcoming COT Schedule Table */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-700" />
              <h2 className="text-sm font-bold text-slate-900">Upcoming COT Schedule</h2>
            </div>
            <button
              onClick={() => onNavigate("cot")}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage
            </button>
          </div>
          {upcomingCots.length === 0 ? (
            <p className="p-5 text-xs text-slate-500 text-center">No upcoming COT observations scheduled.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date &amp; Time</th>
                    <th className="px-4 py-2.5 font-semibold">Teacher / Class</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingCots.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">{formatDate(c.scheduled_date)}</p>
                        <p className="text-[11px] text-slate-500">{c.period_time}</p>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-800">{c.profiles?.full_name || "Teacher"}</p>
                        <p className="text-[11px] text-slate-500">
                          {c.subject_grade}
                          {c.room ? ` • ${c.room}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <StatusBadge value={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Active & Upcoming Leave Table */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserX className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-bold text-slate-900">Today &amp; Upcoming Leave</h2>
            </div>
            <button
              onClick={() => onNavigate("leave")}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage
            </button>
          </div>
          {upcomingLeaves.length === 0 ? (
            <p className="p-5 text-xs text-slate-500 text-center">No active or upcoming leave filings.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Teacher</th>
                    <th className="px-4 py-2.5 font-semibold">Dates</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingLeaves.map((l) => {
                    const isToday = l.start_date <= today && l.end_date >= today;
                    return (
                      <tr key={l.id} className={isToday ? "bg-rose-50/40" : "hover:bg-slate-50/70"}>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-slate-800">{l.profiles?.full_name || "Teacher"}</p>
                            {isToday && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                                TODAY
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {l.leave_type}
                            {l.coverage_note ? ` • ${l.coverage_note}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                          {formatDate(l.start_date)}
                          {l.end_date !== l.start_date ? ` → ${formatDate(l.end_date)}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <StatusBadge value={l.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Active Memos Progress Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-bold text-slate-900">Active Memos &amp; Compliance</h2>
          </div>
          <button
            onClick={() => onNavigate("memos")}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            View all
          </button>
        </div>
        {memos.length === 0 ? (
          <p className="p-5 text-xs text-slate-500 text-center">No active memos yet. Create one in the Memos tab.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Memo / Report</th>
                  <th className="px-4 py-2.5 font-semibold">Due Date</th>
                  <th className="px-4 py-2.5 font-semibold">Progress</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memos.slice(0, 6).map((m) => {
                  const prog = getMemoProgress(m.id);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-800">{m.title}</p>
                        {m.reference_no && (
                          <p className="text-[11px] text-slate-500">{m.reference_no}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-700">{formatDate(m.due_date)}</span>
                          <DuePill dueDate={m.due_date} />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                          <span>
                            {prog.done} / {prog.total} submitted
                          </span>
                          <span className="font-semibold">{prog.pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              prog.pct === 100 ? "bg-emerald-500" : "bg-blue-600"
                            }`}
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => onCopyMemoGC(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                        >
                          <Copy className="w-3 h-3" />
                          Copy GC
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
