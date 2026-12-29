import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ListChecks,
  LayoutGrid,
  List,
  CalendarDays,
  Plus,
  Copy,
  Pencil,
  Trash2,
  UserPlus,
  Check,
  CheckCircle2,
  Send,
  ChevronUp,
} from "lucide-react";
import CalendarView from "./CalendarView";
import {
  StatusBadge,
  StatusPillBlock,
  EmptyState,
  Avatar,
  Facepile,
  ActionButton,
  formatDate,
  daysUntil,
  getComplianceStatus,
} from "./ui";

const GROUP_DEFS = [
  {
    id: "OVERDUE",
    label: "OVERDUE",
    headerBg: "bg-rose-50/90 border-rose-200/90 text-rose-800",
    dot: "bg-rose-500",
    countBg: "bg-rose-500 text-white",
    accentBorder: "border-l-rose-500",
  },
  {
    id: "DUE_THIS_WEEK",
    label: "DUE THIS WEEK",
    headerBg: "bg-amber-50/90 border-amber-200/90 text-amber-900",
    dot: "bg-amber-500",
    countBg: "bg-amber-500 text-white",
    accentBorder: "border-l-amber-500",
  },
  {
    id: "UPCOMING",
    label: "UPCOMING & FOR INFO",
    headerBg: "bg-blue-50/80 border-blue-200/80 text-blue-900",
    dot: "bg-blue-600",
    countBg: "bg-blue-600 text-white",
    accentBorder: "border-l-blue-600",
  },
  {
    id: "COMPLETED",
    label: "COMPLETED",
    headerBg: "bg-emerald-50/90 border-emerald-200/90 text-emerald-900",
    dot: "bg-emerald-500",
    countBg: "bg-emerald-500 text-white",
    accentBorder: "border-l-emerald-500",
  },
];

function classifyGroup(item, done, total) {
  if (total > 0 && done >= total) return "COMPLETED";
  const diff = daysUntil(item.due_date);
  if (diff !== null && diff < 0) return "OVERDUE";
  if (diff !== null && diff <= 7) return "DUE_THIS_WEEK";
  return "UPCOMING";
}

export default function ComplianceHub({
  items = [],
  submissions = [],
  profile,
  isAdmin,
  isTaskMode = false,
  busy = {},
  expandedMemoId,
  setExpandedMemoId,
  onCreateNew,
  onAssignTaskFromMemo,
  onCopyMemoGC,
  onEditMemo,
  onDeleteMemo,
  onUpdateSubmissionStatus,
  onRemindPendingSubmission,
  calendarProps,
}) {
  const layoutId = isTaskMode ? "tasks-view-switcher" : "memos-view-switcher";
  const [viewMode, setViewMode] = useState("list"); // list | board | calendar
  const [collapsed, setCollapsed] = useState({
    OVERDUE: false,
    DUE_THIS_WEEK: false,
    UPCOMING: false,
    COMPLETED: true,
  });

  const enriched = useMemo(() => {
    return items.map((m) => {
      const subs = submissions.filter((s) => s.memo_id === m.id);
      const done = subs.filter((s) => s.status === "SUBMITTED").length;
      const pendingSubs = subs.filter((s) => s.status !== "SUBMITTED");
      const total = subs.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      const mySub = subs.find((s) => s.teacher_id === profile?.id);
      const statusMeta = getComplianceStatus(m.due_date, done, total);
      const groupId = classifyGroup(m, done, total);
      return {
        memo: m,
        subs,
        done,
        pendingSubs,
        total,
        pct,
        mySub,
        statusMeta,
        groupId,
      };
    });
  }, [items, submissions, profile?.id]);

  const grouped = useMemo(() => {
    const map = {
      OVERDUE: [],
      DUE_THIS_WEEK: [],
      UPCOMING: [],
      COMPLETED: [],
    };
    enriched.forEach((entry) => {
      map[entry.groupId].push(entry);
    });
    return map;
  }, [enriched]);

  function toggleGroup(id) {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function renderExpandedChecklist(entry) {
    const { memo: m, subs } = entry;
    if (!isAdmin || expandedMemoId !== m.id || subs.length === 0) return null;

    return (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.2 }}
        className="overflow-hidden border-t border-slate-200 bg-slate-50/70"
      >
        <div className="p-3.5 sm:p-4 grid sm:grid-cols-2 gap-2">
          {subs.map((sub) => (
            <div
              key={sub.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/70 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={sub.profiles?.full_name || "T"} size="sm" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">
                    {sub.profiles?.full_name || "Teacher"}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {sub.profiles?.department || "Faculty"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {sub.status !== "SUBMITTED" ? (
                  <>
                    <ActionButton
                      variant="softEmerald"
                      loading={Boolean(busy[`sub_${sub.id}`])}
                      loadingText="..."
                      onClick={() => onUpdateSubmissionStatus(sub, "SUBMITTED")}
                      className="px-2.5 py-1 rounded-lg text-[11px]"
                    >
                      Done
                    </ActionButton>
                    {sub.profiles?.messenger_psid && (
                      <ActionButton
                        variant="softBlue"
                        icon={Send}
                        loading={Boolean(busy[`remind_${sub.id}`])}
                        onClick={() => onRemindPendingSubmission(m, sub)}
                        title="Send Messenger reminder"
                        className="px-2 py-1 rounded-lg text-[11px]"
                      >
                        Nudge
                      </ActionButton>
                    )}
                  </>
                ) : (
                  <StatusPillBlock
                    label="DONE"
                    cellClass="bg-emerald-500 text-white px-2 py-0.5 text-[9.5px]"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    );
  }

  function renderBoardCard(entry) {
    const { memo: m, subs, done, pendingSubs, total, pct, mySub, statusMeta } = entry;
    const isExpanded = expandedMemoId === m.id;
    const facepileSource = pendingSubs.length > 0 ? pendingSubs : subs;

    return (
      <motion.div
        layout
        key={m.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:shadow-md transition overflow-hidden flex flex-col"
      >
        {/* Subtle tinted top accent bar (Basecamp Card Home) */}
        <div className={`h-1.5 w-full bg-gradient-to-r ${statusMeta.topAccent}`} />

        <div className="p-4 sm:p-5 space-y-3.5 flex-1">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <StatusBadge value={isTaskMode ? "TASK" : "MEMO"} />
              {!isTaskMode && m.assigned_department && m.assigned_department !== "ALL" && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {m.assigned_department === "SELECTED"
                    ? "Selected"
                    : m.assigned_department}
                </span>
              )}
            </div>
            {/* Solid high-contrast monday.com Status Pill Block */}
            <StatusPillBlock label={statusMeta.label} cellClass={statusMeta.cellClass} />
          </div>

          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2">
              {m.title}
            </h3>
            <p className="text-xs text-slate-500">
              {m.reference_no ? (
                <>
                  Ref: <span className="font-semibold text-slate-700">{m.reference_no}</span> •{" "}
                </>
              ) : null}
              {m.due_date ? (
                <>
                  Due <span className="font-semibold text-slate-700">{formatDate(m.due_date)}</span>
                </>
              ) : (
                "For Info • No deadline"
              )}
            </p>
          </div>

          {m.description && (
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2 leading-relaxed line-clamp-2">
              {m.description}
            </p>
          )}

          {/* Basecamp Facepile + Thin Progress Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-700">
                {total === 0
                  ? "No teachers assigned"
                  : `${done}/${total} ${isTaskMode ? "completed" : "teachers submitted"}`}
              </span>
              <span className="font-extrabold text-slate-900 tabular-nums">{pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className={`h-full rounded-full ${statusMeta.barClass}`}
              />
            </div>

            {total > 0 && (
              <div className="flex items-center justify-between pt-0.5">
                {pendingSubs.length === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Everyone submitted!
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
                    <span className="text-[11px] text-slate-500 font-medium">
                      {pendingSubs.length} pending
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isAdmin && subs.length > 0 && (
              <button
                onClick={() => setExpandedMemoId(isExpanded ? null : m.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 px-2 py-1 rounded-lg transition cursor-pointer"
              >
                {isExpanded ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" /> List ({subs.length})
                  </>
                )}
              </button>
            )}
            {!isAdmin && mySub && mySub.status !== "SUBMITTED" && (
              <ActionButton
                variant="success"
                icon={Check}
                loading={Boolean(busy[`sub_${mySub.id}`])}
                loadingText="Saving..."
                onClick={() => onUpdateSubmissionStatus(mySub, "SUBMITTED")}
                className="px-3 py-1.5 rounded-lg text-xs"
              >
                Mark Done
              </ActionButton>
            )}
            {!isAdmin && mySub?.status === "SUBMITTED" && (
              <StatusPillBlock
                label="DONE"
                cellClass="bg-emerald-500 text-white px-2.5 py-0.5 text-[10px]"
              />
            )}
          </div>

          <div className="flex items-center gap-1">
            {isAdmin && !isTaskMode && (
              <button
                onClick={() => onAssignTaskFromMemo(m)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200/70 px-2 py-1 rounded-lg transition cursor-pointer"
                title="Assign specific task linked to this memo"
              >
                <UserPlus className="w-3 h-3" /> Task
              </button>
            )}
            <button
              onClick={() => onCopyMemoGC(m)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 px-2 py-1 rounded-lg transition cursor-pointer"
              title="Copy reminder for GC"
            >
              <Copy className="w-3 h-3" /> GC
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => onEditMemo(m)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                  title="Edit"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteMemo(m)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        <AnimatePresence>{renderExpandedChecklist(entry)}</AnimatePresence>
      </motion.div>
    );
  }

  function renderListRow(entry, accentBorder) {
    const { memo: m, subs, done, pendingSubs, total, pct, mySub, statusMeta } = entry;
    const isExpanded = expandedMemoId === m.id;
    const facepileSource = pendingSubs.length > 0 ? pendingSubs : subs;

    return (
      <div key={m.id} className="border-t border-slate-100 first:border-t-0">
        <div
          className={`grid grid-cols-1 lg:grid-cols-[minmax(0,2.2fr)_140px_130px_170px_auto] gap-3 items-center px-4 py-3 hover:bg-slate-50/90 transition border-l-4 ${accentBorder}`}
        >
          {/* Item Title & Meta */}
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <StatusBadge value={isTaskMode ? "TASK" : "MEMO"} className="text-[10px] py-0" />
              {!isTaskMode && m.assigned_department && m.assigned_department !== "ALL" && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                  {m.assigned_department === "SELECTED" ? "Selected" : m.assigned_department}
                </span>
              )}
              {m.reference_no && (
                <span className="text-[10px] font-medium text-slate-400">{m.reference_no}</span>
              )}
            </div>
            <p className="text-sm font-bold text-slate-900 truncate">{m.title}</p>
          </div>

          {/* Full-Color Status Cell (monday.com) */}
          <div className="flex items-center">
            <StatusPillBlock
              label={statusMeta.label}
              cellClass={statusMeta.cellClass}
              className="w-full lg:w-[132px] py-1.5"
            />
          </div>

          {/* Due Date */}
          <div className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            <span className="lg:hidden text-slate-400 font-medium mr-1">Due:</span>
            {m.due_date ? formatDate(m.due_date) : "For Info"}
          </div>

          {/* Progress Bar + Facepile */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              {total > 0 ? (
                <Facepile
                  items={facepileSource.map((s) => ({
                    id: s.id,
                    name: s.profiles?.full_name || "T",
                  }))}
                  max={3}
                  size="xs"
                />
              ) : (
                <span className="text-[10px] text-slate-400">Unassigned</span>
              )}
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                {total > 0 ? `${done}/${total}` : "—"}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className={`h-full rounded-full transition-all duration-300 ${statusMeta.barClass}`}
              />
            </div>
          </div>

          {/* Row Actions */}
          <div className="flex items-center justify-end gap-1 flex-wrap">
            {isAdmin && subs.length > 0 && (
              <button
                onClick={() => setExpandedMemoId(isExpanded ? null : m.id)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 px-2 py-1.5 rounded-lg transition cursor-pointer"
                title="Show teacher checklist"
              >
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                <span className="lg:hidden">List</span>
              </button>
            )}
            {!isAdmin && mySub && mySub.status !== "SUBMITTED" && (
              <ActionButton
                variant="success"
                icon={Check}
                loading={Boolean(busy[`sub_${mySub.id}`])}
                loadingText="..."
                onClick={() => onUpdateSubmissionStatus(mySub, "SUBMITTED")}
                className="px-2.5 py-1 rounded-lg text-[11px]"
              >
                Done
              </ActionButton>
            )}
            {isAdmin && !isTaskMode && (
              <button
                onClick={() => onAssignTaskFromMemo(m)}
                className="p-1.5 rounded-lg text-violet-700 hover:bg-violet-50 transition cursor-pointer"
                title="Assign task linked to this memo"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => onCopyMemoGC(m)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
              title="Copy reminder for GC"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => onEditMemo(m)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                  title="Edit"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteMemo(m)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
        <AnimatePresence>{renderExpandedChecklist(entry)}</AnimatePresence>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* View Switcher Pill Toggle (ClickUp & monday.com) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-2xl border border-slate-200/80">
          {[
            { id: "list", label: "List", icon: List },
            { id: "board", label: "Board", icon: LayoutGrid },
            { id: "calendar", label: "Calendar", icon: CalendarDays },
          ].map(({ id, label, icon: Icon }) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active ? "text-blue-700" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={layoutId}
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                    className="absolute inset-0 bg-white rounded-xl shadow-xs"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Group Count Chips */}
        {viewMode !== "calendar" && items.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
            {grouped.OVERDUE.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500 text-white shadow-xs">
                {grouped.OVERDUE.length} Overdue
              </span>
            )}
            {grouped.DUE_THIS_WEEK.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500 text-white shadow-xs">
                {grouped.DUE_THIS_WEEK.length} Due This Week
              </span>
            )}
            {grouped.COMPLETED.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-white shadow-xs">
                {grouped.COMPLETED.length} Done
              </span>
            )}
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {viewMode === "calendar" ? (
          <motion.div
            key="calendar-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            <CalendarView {...calendarProps} />
          </motion.div>
        ) : items.length === 0 ? (
          <motion.div
            key="empty-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <EmptyState
              icon={isTaskMode ? ListChecks : ClipboardList}
              title={isTaskMode ? "No assigned tasks yet" : "No memos yet"}
              description={
                isTaskMode
                  ? isAdmin
                    ? "Assign a specific task to one or more teachers and notify them immediately on Messenger."
                    : "You don't have any assigned tasks right now."
                  : isAdmin
                  ? "Create your first memo to track teacher submissions automatically."
                  : "Your school head hasn't posted any memos yet."
              }
              action={
                isAdmin && (
                  <ActionButton
                    onClick={onCreateNew}
                    icon={Plus}
                    className="px-4 py-2 rounded-xl text-xs"
                  >
                    {isTaskMode ? "Assign First Task" : "Create First Memo"}
                  </ActionButton>
                )
              }
            />
          </motion.div>
        ) : viewMode === "list" ? (
          <motion.div
            key="list-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-3.5"
          >
            {GROUP_DEFS.map((group) => {
              const groupItems = grouped[group.id];
              if (groupItems.length === 0) return null;
              const isCollapsed = collapsed[group.id];

              return (
                <section
                  key={group.id}
                  className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 border-b cursor-pointer transition hover:brightness-98 ${group.headerBg}`}
                  >
                    <div className="flex items-center gap-2">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0" />
                      )}
                      <span className={`w-2 h-2 rounded-full ${group.dot}`} />
                      <span className="text-xs font-extrabold tracking-wider uppercase">
                        {group.label}
                      </span>
                      <span
                        className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full leading-none ${group.countBg}`}
                      >
                        {groupItems.length}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold opacity-75">
                      {isCollapsed ? "Show" : "Hide"}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        {/* Desktop Table Column Labels */}
                        <div className="hidden lg:grid grid-cols-[minmax(0,2.2fr)_140px_130px_170px_auto] gap-3 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70 border-b border-slate-100">
                          <span>Item</span>
                          <span>Status</span>
                          <span>Due Date</span>
                          <span>Progress</span>
                          <span className="text-right pr-2">Actions</span>
                        </div>
                        {groupItems.map((entry) => renderListRow(entry, group.accentBorder))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="board-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            {GROUP_DEFS.map((group) => {
              const groupItems = grouped[group.id];
              if (groupItems.length === 0) return null;
              const isCollapsed = collapsed[group.id];

              return (
                <section key={group.id} className="space-y-3">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className={`w-full flex items-center justify-between gap-2 px-4 py-2 rounded-xl border cursor-pointer transition ${group.headerBg}`}
                  >
                    <div className="flex items-center gap-2">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0" />
                      )}
                      <span className={`w-2 h-2 rounded-full ${group.dot}`} />
                      <span className="text-xs font-extrabold tracking-wider uppercase">
                        {group.label}
                      </span>
                      <span
                        className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full leading-none ${group.countBg}`}
                      >
                        {groupItems.length}
                      </span>
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="grid md:grid-cols-2 gap-4 overflow-hidden"
                      >
                        {groupItems.map((entry) => renderBoardCard(entry))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
