import {
  Calendar,
  ClipboardList,
  UserX,
  Wrench,
  Megaphone,
  Copy,
  Pin,
  ArrowRight,
  Plus,
  ListChecks,
  CheckCircle2,
  MapPin,
  Clock,
  Sparkles,
  Send,
} from "lucide-react";
import {
  StatusBadge,
  DuePill,
  Avatar,
  ProgressRing,
  ActionButton,
  formatDate,
  formatDateShort,
  greetingManila,
  todayManila,
} from "./ui";

export default function TodayView({
  profile,
  isAdmin,
  memos,
  submissions,
  cots,
  leaves,
  repairs,
  announcements,
  busy = {},
  onSendDigest,
  onNavigate,
  onOpenModal,
  onCopyMemoGC,
}) {
  const today = todayManila();
  const firstName = (profile?.full_name || "there").split(/\s+/)[0];

  const onLeaveToday = leaves.filter((l) => l.start_date <= today && l.end_date >= today);
  const upcomingLeaves = leaves
    .filter((l) => l.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 5);

  const upcomingCots = cots
    .filter((c) => c.scheduled_date >= today && c.status !== "CANCELLED")
    .sort((a, b) =>
      `${a.scheduled_date} ${a.period_time}`.localeCompare(`${b.scheduled_date} ${b.period_time}`)
    )
    .slice(0, 5);

  const pendingCotCount = cots.filter((c) => c.status === "REQUESTED").length;
  const openRepairCount = repairs.filter((r) => r.status !== "FIXED").length;
  const urgentRepairCount = repairs.filter(
    (r) => r.urgency === "URGENT" && r.status !== "FIXED"
  ).length;
  const pinnedAnnouncements = announcements.filter((a) => a.pinned).slice(0, 2);

  const assignedTasks = memos.filter((m) => m.assigned_department === "TASK");
  const regularMemos = memos.filter((m) => m.assigned_department !== "TASK");

  function getMemoStats(memoId) {
    const rows = submissions.filter((s) => s.memo_id === memoId);
    const done = rows.filter((s) => s.status === "SUBMITTED").length;
    const pendingRows = rows.filter((s) => s.status !== "SUBMITTED");
    const total = rows.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct, pendingRows };
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Pulse Banner with Quick Actions */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-slate-900 p-5 sm:p-6 text-white shadow-md">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-14 w-44 h-44 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-white/15 backdrop-blur-sm px-2.5 py-1 rounded-full text-blue-100">
              <Sparkles className="w-3 h-3" />
              {formatDate(today)} • Manila Time
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {greetingManila()}, {firstName}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-xl">
              {onLeaveToday.length > 0
                ? `${onLeaveToday.length} teacher(s) on leave today`
                : "Full attendance today"}
              {" • "}
              {pendingCotCount > 0
                ? `${pendingCotCount} COT request(s) awaiting confirmation`
                : "No pending COT requests"}
              {" • "}
              {openRepairCount > 0 ? `${openRepairCount} open repair(s)` : "All facilities clear"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <>
                <button
                  onClick={() => onOpenModal("task")}
                  className="inline-flex items-center gap-1.5 bg-white text-indigo-800 hover:bg-blue-50 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <ListChecks className="w-3.5 h-3.5" /> Assign Task
                </button>
                <button
                  onClick={() => onOpenModal("memo")}
                  className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 px-3.5 py-2 rounded-xl text-xs font-semibold backdrop-blur-sm transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> New Memo
                </button>
                <button
                  onClick={() => onOpenModal("announcement")}
                  className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 px-3.5 py-2 rounded-xl text-xs font-semibold backdrop-blur-sm transition cursor-pointer"
                >
                  <Megaphone className="w-3.5 h-3.5" /> Notice
                </button>
                <ActionButton
                  variant="soft"
                  icon={Send}
                  loading={Boolean(busy.sendDigest)}
                  loadingText="Sending..."
                  onClick={onSendDigest}
                  className="bg-emerald-500/90 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs border border-white/20"
                >
                  Send Digest
                </ActionButton>
              </>
            )}
            {!isAdmin && (
              <>
                <button
                  onClick={() => onOpenModal("cot")}
                  className="inline-flex items-center gap-1.5 bg-white text-indigo-800 hover:bg-blue-50 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" /> Request COT
                </button>
                <button
                  onClick={() => onOpenModal("leave")}
                  className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 px-3.5 py-2 rounded-xl text-xs font-semibold backdrop-blur-sm transition cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" /> File Leave
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* KPI Pulse Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "On Leave Today",
            value: onLeaveToday.length,
            sub: `${upcomingLeaves.length} active or upcoming`,
            icon: UserX,
            bar: "from-rose-500 to-pink-500",
            iconBg: "bg-rose-50 text-rose-600",
            tab: "leave",
          },
          {
            label: "COT Requests",
            value: pendingCotCount,
            sub: `${upcomingCots.length} upcoming slots`,
            icon: Calendar,
            bar: "from-amber-400 to-orange-500",
            iconBg: "bg-amber-50 text-amber-600",
            tab: "cot",
          },
          {
            label: "Memos & Tasks",
            value: memos.length,
            sub: `${regularMemos.length} memos • ${assignedTasks.length} tasks`,
            icon: ClipboardList,
            bar: "from-blue-600 to-indigo-600",
            iconBg: "bg-blue-50 text-blue-700",
            tab: "memos",
          },
          {
            label: "Open Repairs",
            value: openRepairCount,
            sub: `${urgentRepairCount} marked urgent`,
            icon: Wrench,
            bar: "from-emerald-500 to-teal-500",
            iconBg: "bg-emerald-50 text-emerald-700",
            tab: "repairs",
          },
        ].map(({ label, value, sub, icon: Icon, bar, iconBg, tab }, idx) => (
          <button
            key={label}
            onClick={() => onNavigate(tab)}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="animate-kpi-enter relative overflow-hidden text-left bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all group cursor-pointer"
          >
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${bar}`} />
            <div className="flex items-start justify-between gap-2 pt-1">
              <div className={`p-2.5 rounded-xl ${iconBg}`}>
                <Icon className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900 mt-3 tabular-nums">{value}</p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">{label}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>
          </button>
        ))}
      </div>

      {/* Pinned Announcements Strip */}
      {pinnedAnnouncements.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {pinnedAnnouncements.map((a) => (
            <div
              key={a.id}
              onClick={() => onNavigate("announcements")}
              className="bg-white border border-slate-200/80 border-l-4 border-l-blue-600 rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <p className="text-sm font-bold text-slate-900 truncate">{a.title}</p>
                <StatusBadge value={a.category} className="ml-auto" />
              </div>
              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Visual Agenda Grid: Upcoming COTs & Leave Board */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Upcoming COT Observations */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Upcoming COT Observations</h3>
                <p className="text-[11px] text-slate-500">Classroom schedule snapshot</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate("cot")}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {upcomingCots.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No upcoming COT observations scheduled.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingCots.map((c) => {
                const d = formatDateShort(c.scheduled_date);
                return (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/70 hover:bg-blue-50/40 border border-slate-100 hover:border-blue-200/70 transition"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-col items-center justify-center shrink-0">
                      <span className="text-[9px] font-extrabold text-blue-700 leading-none">
                        {d.month}
                      </span>
                      <span className="text-lg font-extrabold text-slate-900 leading-tight">
                        {d.day}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {c.profiles?.full_name || "Teacher"}
                        </p>
                        <StatusBadge value={c.status} className="ml-auto" />
                      </div>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">{c.subject_grade}</p>
                      <div className="flex items-center gap-3 mt-1 text-[10px] font-medium text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {c.period_time}
                        </span>
                        {c.room && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {c.room}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active & Upcoming Leave */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                <UserX className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Today &amp; Upcoming Leave</h3>
                <p className="text-[11px] text-slate-500">Faculty attendance board</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate("leave")}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {upcomingLeaves.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Everyone is in — no active or upcoming leave filings.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingLeaves.map((l) => {
                const isToday = l.start_date <= today && l.end_date >= today;
                return (
                  <div
                    key={l.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition ${
                      isToday
                        ? "bg-rose-50/50 border-rose-200/80"
                        : "bg-slate-50/70 hover:bg-slate-50 border-slate-100"
                    }`}
                  >
                    <Avatar name={l.profiles?.full_name || "T"} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {l.profiles?.full_name || "Teacher"}
                        </p>
                        {isToday && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                            TODAY
                          </span>
                        )}
                        <StatusBadge value={l.status} className="ml-auto" />
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        <span className="font-semibold">{l.leave_type}</span> •{" "}
                        {formatDate(l.start_date)}
                        {l.end_date !== l.start_date ? ` → ${formatDate(l.end_date)}` : ""}
                      </p>
                      {l.coverage_note && (
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">
                          Coverage: {l.coverage_note}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Active Memos & Assigned Tasks Visual Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">Active Memos &amp; Assigned Tasks</h3>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              onClick={() => onNavigate("tasks")}
              className="text-violet-700 hover:underline cursor-pointer"
            >
              Tasks ({assignedTasks.length})
            </button>
            <button
              onClick={() => onNavigate("memos")}
              className="text-blue-700 hover:underline cursor-pointer"
            >
              Memos ({regularMemos.length})
            </button>
          </div>
        </div>

        {memos.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
            No active memos or assigned tasks yet.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {memos.slice(0, 6).map((m) => {
              const isTask = m.assigned_department === "TASK";
              const stats = getMemoStats(m.id);
              const pendingAvatars = stats.pendingRows.slice(0, 4);
              const extraPending = Math.max(0, stats.pendingRows.length - 4);

              return (
                <div
                  key={m.id}
                  className={`bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3 border-t-4 ${
                    isTask ? "border-t-violet-500" : "border-t-blue-600"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusBadge value={isTask ? "TASK" : "MEMO"} />
                        <DuePill dueDate={m.due_date} />
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2 pt-0.5">
                        {m.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {m.reference_no ? `${m.reference_no} • ` : ""}Due {formatDate(m.due_date)}
                      </p>
                    </div>
                    <ProgressRing pct={stats.pct} size={46} stroke={4.5} />
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                    {stats.total > 0 && stats.pendingRows.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" /> All submitted
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {pendingAvatars.map((s) => (
                            <Avatar
                              key={s.id}
                              name={s.profiles?.full_name || "T"}
                              size="xs"
                              className="ring-2 ring-white"
                            />
                          ))}
                          {extraPending > 0 && (
                            <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-[9px] font-bold inline-flex items-center justify-center ring-2 ring-white">
                              +{extraPending}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          {stats.done}/{stats.total} done
                        </span>
                      </div>
                    )}

                    <button
                      onClick={() => onCopyMemoGC(m)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> GC
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
