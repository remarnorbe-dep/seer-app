import { motion } from "motion/react";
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
  ShieldCheck,
} from "lucide-react";
import {
  StatusBadge,
  StatusPillBlock,
  Avatar,
  LeaveAvatar,
  Facepile,
  ActionButton,
  formatDate,
  formatDateShort,
  greetingManila,
  todayManila,
  getComplianceStatus,
  getLeaveTypeMeta,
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
  onUpdateLeaveStatus,
  onUpdateCotStatus,
  onUpdateRepairStatus,
}) {
  const today = todayManila();
  const firstName = (profile?.full_name || "there").split(/\s+/)[0];

  const onLeaveToday = leaves
    .filter((l) => l.start_date <= today && l.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const upcomingLeavesOnly = leaves
    .filter((l) => l.start_date > today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 6);

  const upcomingCots = cots
    .filter((c) => c.scheduled_date >= today && c.status !== "CANCELLED")
    .sort((a, b) =>
      `${a.scheduled_date} ${a.period_time}`.localeCompare(`${b.scheduled_date} ${b.period_time}`)
    )
    .slice(0, 5);

  const pendingLeaves = leaves.filter((l) => l.status === "FILED");
  const pendingCots = cots.filter((c) => c.status === "REQUESTED");
  const newRepairs = repairs.filter((r) => r.status === "REPORTED");
  const totalNeedsAction = pendingLeaves.length + pendingCots.length + newRepairs.length;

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
    return { rows, done, total, pct, pendingRows };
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
              {pendingCots.length > 0
                ? `${pendingCots.length} COT request(s) awaiting confirmation`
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

      {/* #6 Human-Approval Action Feed ("Needs Your Action" — Taito.ai) */}
      {isAdmin && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`rounded-2xl border shadow-xs overflow-hidden ${
            totalNeedsAction > 0
              ? "bg-white border-amber-200/90"
              : "bg-emerald-50/70 border-emerald-200/80"
          }`}
        >
          <div
            className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-2 border-b ${
              totalNeedsAction > 0
                ? "bg-gradient-to-r from-amber-50 via-orange-50/60 to-white border-amber-200/70"
                : "border-emerald-200/60"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`p-1.5 rounded-xl ${
                  totalNeedsAction > 0
                    ? "bg-amber-500 text-white"
                    : "bg-emerald-500 text-white"
                }`}
              >
                {totalNeedsAction > 0 ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">Needs Your Action</h3>
                  {totalNeedsAction > 0 && (
                    <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white leading-none">
                      {totalNeedsAction}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">
                  {totalNeedsAction > 0
                    ? "Only items awaiting your approval or review appear here."
                    : "All caught up — no pending leaves, COT requests, or new repairs."}
                </p>
              </div>
            </div>
            {totalNeedsAction > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 text-[10.5px] font-bold">
                {pendingLeaves.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white">
                    {pendingLeaves.length} Leave
                  </span>
                )}
                {pendingCots.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500 text-white">
                    {pendingCots.length} COT
                  </span>
                )}
                {newRepairs.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white">
                    {newRepairs.length} Repair
                  </span>
                )}
              </div>
            )}
          </div>

          {totalNeedsAction > 0 && (
            <div className="divide-y divide-slate-100">
              {pendingLeaves.slice(0, 4).map((l) => {
                const meta = getLeaveTypeMeta(l.leave_type);
                return (
                  <div
                    key={`act-leave-${l.id}`}
                    className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-rose-50/30 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <LeaveAvatar name={l.profiles?.full_name || "T"} leaveType={l.leave_type} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <StatusPillBlock
                            label="LEAVE"
                            cellClass="bg-rose-500 text-white px-2 py-0.5 text-[9.5px]"
                          />
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {l.profiles?.full_name || "Teacher"}
                          </p>
                          <span className="text-[11px] text-slate-500 font-medium">
                            • {meta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {formatDate(l.start_date)}
                          {l.end_date !== l.start_date ? ` → ${formatDate(l.end_date)}` : ""}
                          {l.coverage_note ? ` • Coverage: ${l.coverage_note}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 sm:ml-auto">
                      <ActionButton
                        variant="success"
                        loading={Boolean(busy[`leave_${l.id}_ACKNOWLEDGED`])}
                        disabled={Boolean(busy[`leave_${l.id}_RETURNED`])}
                        loadingText="..."
                        onClick={() => onUpdateLeaveStatus(l, "ACKNOWLEDGED")}
                        className="px-3 py-1.5 rounded-xl text-xs"
                      >
                        Acknowledge
                      </ActionButton>
                      <ActionButton
                        variant="danger"
                        loading={Boolean(busy[`leave_${l.id}_RETURNED`])}
                        disabled={Boolean(busy[`leave_${l.id}_ACKNOWLEDGED`])}
                        loadingText="..."
                        onClick={() => onUpdateLeaveStatus(l, "RETURNED")}
                        className="px-3 py-1.5 rounded-xl text-xs"
                      >
                        Return
                      </ActionButton>
                    </div>
                  </div>
                );
              })}

              {pendingCots.slice(0, 4).map((c) => (
                <div
                  key={`act-cot-${c.id}`}
                  className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-amber-50/30 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={c.profiles?.full_name || "T"} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusPillBlock
                          label="COT"
                          cellClass="bg-amber-500 text-white px-2 py-0.5 text-[9.5px]"
                        />
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {c.profiles?.full_name || "Teacher"}
                        </p>
                        <span className="text-[11px] text-slate-500 font-medium truncate">
                          • {c.subject_grade}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {formatDate(c.scheduled_date)} • {c.period_time}
                        {c.room ? ` • ${c.room}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 sm:ml-auto">
                    <ActionButton
                      variant="success"
                      loading={Boolean(busy[`cot_${c.id}_CONFIRMED`])}
                      disabled={Boolean(busy[`cot_${c.id}_RESCHEDULED`])}
                      loadingText="..."
                      onClick={() => onUpdateCotStatus(c, "CONFIRMED")}
                      className="px-3 py-1.5 rounded-xl text-xs"
                    >
                      Confirm
                    </ActionButton>
                    <ActionButton
                      variant="warning"
                      loading={Boolean(busy[`cot_${c.id}_RESCHEDULED`])}
                      disabled={Boolean(busy[`cot_${c.id}_CONFIRMED`])}
                      loadingText="..."
                      onClick={() => onUpdateCotStatus(c, "RESCHEDULED")}
                      className="px-3 py-1.5 rounded-xl text-xs"
                    >
                      Reschedule
                    </ActionButton>
                  </div>
                </div>
              ))}

              {newRepairs.slice(0, 4).map((r) => (
                <div
                  key={`act-repair-${r.id}`}
                  className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/30 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        r.urgency === "URGENT"
                          ? "bg-rose-100 text-rose-600"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <StatusPillBlock
                          label={r.urgency === "URGENT" ? "URGENT REPAIR" : "REPAIR"}
                          cellClass={
                            r.urgency === "URGENT"
                              ? "bg-rose-500 text-white px-2 py-0.5 text-[9.5px]"
                              : "bg-blue-600 text-white px-2 py-0.5 text-[9.5px]"
                          }
                        />
                        <p className="text-xs font-bold text-slate-900 truncate">{r.room}</p>
                      </div>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {r.description} • Reported by {r.profiles?.full_name || "Teacher"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 sm:ml-auto">
                    <ActionButton
                      variant="primary"
                      loading={Boolean(busy[`repair_${r.id}_ONGOING`])}
                      disabled={Boolean(busy[`repair_${r.id}_FIXED`])}
                      loadingText="..."
                      onClick={() => onUpdateRepairStatus(r, "ONGOING")}
                      className="px-3 py-1.5 rounded-xl text-xs"
                    >
                      Start
                    </ActionButton>
                    <ActionButton
                      variant="success"
                      loading={Boolean(busy[`repair_${r.id}_FIXED`])}
                      disabled={Boolean(busy[`repair_${r.id}_ONGOING`])}
                      loadingText="..."
                      onClick={() => onUpdateRepairStatus(r, "FIXED")}
                      className="px-3 py-1.5 rounded-xl text-xs"
                    >
                      Mark Fixed
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>
      )}

      {/* KPI Pulse Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "On Leave Today",
            value: onLeaveToday.length,
            sub: `${upcomingLeavesOnly.length} upcoming`,
            icon: UserX,
            bar: "from-rose-500 to-pink-500",
            iconBg: "bg-rose-50 text-rose-600",
            tab: "leave",
          },
          {
            label: "COT Requests",
            value: pendingCots.length,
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
            <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${bar}`} />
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

      {/* Visual Agenda Grid: #3 BambooHR "Who's Out" Avatar Strip & Upcoming COTs */}
      <div className="grid lg:grid-cols-[360px_minmax(0,1fr)] gap-5">
        {/* #3 "Who's Out Today" Avatar Strip (BambooHR) */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                <UserX className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Who&apos;s Out</h3>
                <p className="text-[11px] text-slate-500">Today &amp; upcoming leave</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate("leave")}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {/* TODAY Group */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                Today ({onLeaveToday.length})
              </span>
              <span className="text-[10px] font-medium text-slate-400">
                {formatDateShort(today).month} {formatDateShort(today).day}
              </span>
            </div>

            {onLeaveToday.length === 0 ? (
              <div className="py-3 px-3 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-xs font-semibold text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Full faculty attendance today!
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {onLeaveToday.map((l) => {
                  const meta = getLeaveTypeMeta(l.leave_type);
                  return (
                    <div
                      key={l.id}
                      onClick={() => onNavigate("leave")}
                      className="flex items-center gap-2.5 bg-rose-50/60 border border-rose-200/80 rounded-xl px-2.5 py-2 cursor-pointer hover:bg-rose-50 transition w-full"
                    >
                      <LeaveAvatar
                        name={l.profiles?.full_name || "T"}
                        leaveType={l.leave_type}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {l.profiles?.full_name || "Teacher"}
                        </p>
                        <p className="text-[10.5px] text-slate-600 truncate">
                          {meta.label}
                          {l.end_date !== l.start_date ? ` • Until ${formatDate(l.end_date)}` : ""}
                        </p>
                      </div>
                      <StatusPillBlock
                        label={l.status === "ACKNOWLEDGED" ? "ACK" : "FILED"}
                        cellClass={
                          l.status === "ACKNOWLEDGED"
                            ? "bg-emerald-500 text-white px-2 py-0.5 text-[9.5px]"
                            : "bg-amber-500 text-white px-2 py-0.5 text-[9.5px]"
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* UPCOMING Group */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
              Upcoming ({upcomingLeavesOnly.length})
            </span>

            {upcomingLeavesOnly.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No upcoming leave filings.</p>
            ) : (
              <div className="space-y-2">
                {upcomingLeavesOnly.map((l) => {
                  const meta = getLeaveTypeMeta(l.leave_type);
                  return (
                    <div
                      key={l.id}
                      onClick={() => onNavigate("leave")}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50/80 hover:bg-slate-100/80 border border-slate-100 transition cursor-pointer"
                    >
                      <LeaveAvatar
                        name={l.profiles?.full_name || "T"}
                        leaveType={l.leave_type}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {l.profiles?.full_name || "Teacher"}
                        </p>
                        <p className="text-[10.5px] text-slate-500 truncate">
                          {meta.label} • {formatDate(l.start_date)}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${meta.pillClass}`}
                      >
                        {meta.short}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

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
            <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No upcoming COT observations scheduled.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {upcomingCots.map((c) => {
                const d = formatDateShort(c.scheduled_date);
                const statusCell =
                  c.status === "CONFIRMED"
                    ? "bg-emerald-500 text-white"
                    : c.status === "REQUESTED"
                    ? "bg-amber-500 text-white"
                    : "bg-slate-600 text-white";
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
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {c.profiles?.full_name || "Teacher"}
                        </p>
                        <StatusPillBlock
                          label={c.status}
                          cellClass={`${statusCell} px-2 py-0.5 text-[9px] ml-auto`}
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 truncate">{c.subject_grade}</p>
                      <div className="flex items-center gap-3 text-[10px] font-medium text-slate-500">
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
      </div>

      {/* #4 Active Memos & Assigned Tasks — Basecamp Card Home + Facepile Progress Bars */}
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
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {memos.slice(0, 6).map((m) => {
              const isTask = m.assigned_department === "TASK";
              const stats = getMemoStats(m.id);
              const statusMeta = getComplianceStatus(m.due_date, stats.done, stats.total);
              const facepileSource = stats.pendingRows.length > 0 ? stats.pendingRows : stats.rows;

              return (
                <motion.div
                  key={m.id}
                  whileHover={{ y: -2 }}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
                >
                  {/* Subtle tinted top accent bar */}
                  <div className={`h-1.5 w-full bg-gradient-to-r ${statusMeta.topAccent}`} />

                  <div className="p-4 flex-1 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <StatusBadge value={isTask ? "TASK" : "MEMO"} />
                      <StatusPillBlock
                        label={statusMeta.label}
                        cellClass={`${statusMeta.cellClass} px-2.5 py-0.5 text-[10px]`}
                      />
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {m.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {m.reference_no ? `${m.reference_no} • ` : ""}
                        {m.due_date ? `Due ${formatDate(m.due_date)}` : "For Info • No deadline"}
                      </p>
                    </div>

                    {/* Thin Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-600">
                          {stats.total > 0
                            ? `${stats.done}/${stats.total} teachers submitted`
                            : "No teachers assigned"}
                        </span>
                        <span className="font-extrabold text-slate-900 tabular-nums">
                          {stats.pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${stats.pct}%` }}
                          className={`h-full rounded-full transition-all duration-500 ${statusMeta.barClass}`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                    {stats.total > 0 && stats.pendingRows.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" /> All submitted
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Facepile
                          items={facepileSource.map((s) => ({
                            id: s.id,
                            name: s.profiles?.full_name || "T",
                          }))}
                          max={4}
                          size="xs"
                        />
                        {stats.pendingRows.length > 0 && (
                          <span className="text-[10.5px] text-slate-500 font-medium">
                            {stats.pendingRows.length} left
                          </span>
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => onCopyMemoGC(m)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> GC
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
