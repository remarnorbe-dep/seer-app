import {
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  Loader2,
  HeartPulse,
  Palmtree,
  Briefcase,
  Award,
  AlertTriangle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

export function todayManila() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateShort(dateStr) {
  if (!dateStr) return { month: "—", day: "—" };
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { month: "—", day: dateStr };
  return {
    month: d.toLocaleDateString("en-PH", { month: "short" }).toUpperCase(),
    day: String(d.getDate()),
    weekday: d.toLocaleDateString("en-PH", { weekday: "short" }),
  };
}

export function greetingManila() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      hour12: false,
    }).format(new Date())
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const now = new Date(`${todayManila()}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

export function generateLinkCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const AVATAR_TONES = [
  "bg-indigo-100 text-indigo-700 ring-indigo-200/70",
  "bg-sky-100 text-sky-700 ring-sky-200/70",
  "bg-emerald-100 text-emerald-700 ring-emerald-200/70",
  "bg-amber-100 text-amber-800 ring-amber-200/70",
  "bg-rose-100 text-rose-700 ring-rose-200/70",
  "bg-violet-100 text-violet-700 ring-violet-200/70",
  "bg-teal-100 text-teal-700 ring-teal-200/70",
];

export function Avatar({ name = "?", size = "md", className = "" }) {
  const parts = String(name || "?").trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : String(parts[0] || "?").slice(0, 2).toUpperCase();

  let hash = 0;
  for (let i = 0; i < String(name).length; i++) {
    hash = String(name).charCodeAt(i) + ((hash << 5) - hash);
  }
  const tone = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
  const sizes = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-7 h-7 text-[10px]",
    md: "w-9 h-9 text-xs",
    lg: "w-11 h-11 text-sm",
  };

  return (
    <div
      title={name}
      className={`rounded-full font-bold inline-flex items-center justify-center shrink-0 ring-1 ${
        sizes[size] || sizes.md
      } ${tone} ${className}`}
    >
      {initials}
    </div>
  );
}

export function ProgressRing({ pct = 0, size = 44, stroke = 4 }) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = clamped === 100 ? "#10b981" : clamped >= 50 ? "#2563eb" : "#f59e0b";

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-[10px] font-extrabold text-slate-800">{clamped}%</span>
    </div>
  );
}

const BUTTON_VARIANTS = {
  primary: "bg-blue-700 hover:bg-blue-800 text-white shadow-sm",
  success: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm",
  warning: "bg-amber-500 hover:bg-amber-600 text-white shadow-sm",
  danger: "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200",
  dark: "bg-slate-900 hover:bg-slate-800 text-white shadow-sm",
  soft: "bg-slate-100 hover:bg-slate-200 text-slate-700",
  softBlue: "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/60",
  softEmerald: "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60",
};

export function ActionButton({
  loading = false,
  disabled = false,
  loadingText,
  variant = "primary",
  icon: Icon,
  className = "",
  children,
  ...props
}) {
  const isDisabled = disabled || loading;
  return (
    <button
      {...props}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98] ${
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary
      } ${className}`}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : (
        Icon && <Icon className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}

const BADGE_STYLES = {
  // Memo / Submissions
  PENDING: "bg-amber-50 text-amber-700 border-amber-200/80",
  IN_PROGRESS: "bg-blue-50 text-blue-700 border-blue-200/80",
  SUBMITTED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  // COT
  REQUESTED: "bg-amber-50 text-amber-700 border-amber-200/80",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  RESCHEDULED: "bg-orange-50 text-orange-700 border-orange-200/80",
  COMPLETED: "bg-slate-100 text-slate-700 border-slate-200/80",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200/80",
  // Leave
  FILED: "bg-amber-50 text-amber-700 border-amber-200/80",
  ACKNOWLEDGED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  RETURNED: "bg-rose-50 text-rose-700 border-rose-200/80",
  // Repairs
  REPORTED: "bg-amber-50 text-amber-700 border-amber-200/80",
  ONGOING: "bg-blue-50 text-blue-700 border-blue-200/80",
  FIXED: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  // Urgency / Categories
  URGENT: "bg-rose-50 text-rose-700 border-rose-200/80",
  NORMAL: "bg-slate-100 text-slate-600 border-slate-200/80",
  LOW: "bg-sky-50 text-sky-700 border-sky-200/80",
  MEETING: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  EVENT: "bg-violet-50 text-violet-700 border-violet-200/80",
  GENERAL: "bg-slate-100 text-slate-600 border-slate-200/80",
  // Roles
  ADMIN: "bg-blue-50 text-blue-700 border-blue-200/80",
  DEPT_HEAD: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  TEACHER: "bg-slate-100 text-slate-700 border-slate-200/80",
  // Type tags
  TASK: "bg-violet-50 text-violet-700 border-violet-200/80",
  MEMO: "bg-sky-50 text-sky-700 border-sky-200/80",
};

const DOT_STYLES = {
  PENDING: "bg-amber-500",
  REQUESTED: "bg-amber-500",
  FILED: "bg-amber-500",
  REPORTED: "bg-amber-500",
  SUBMITTED: "bg-emerald-500",
  CONFIRMED: "bg-emerald-500",
  ACKNOWLEDGED: "bg-emerald-500",
  FIXED: "bg-emerald-500",
  IN_PROGRESS: "bg-blue-500",
  ONGOING: "bg-blue-500",
  URGENT: "bg-rose-500",
  CANCELLED: "bg-rose-500",
  RETURNED: "bg-rose-500",
  RESCHEDULED: "bg-orange-500",
  TASK: "bg-violet-500",
  MEMO: "bg-sky-500",
};

export function getComplianceStatus(dueDate, done = 0, total = 0) {
  if (total > 0 && done >= total) {
    return {
      key: "COMPLETED",
      label: "DONE",
      cellClass: "bg-emerald-500 text-white shadow-xs",
      barClass: "bg-emerald-500",
      topAccent: "from-emerald-400 to-emerald-600",
      dotClass: "bg-emerald-500",
    };
  }
  const diff = daysUntil(dueDate);
  if (diff !== null && diff < 0) {
    return {
      key: "OVERDUE",
      label: `OVERDUE (${Math.abs(diff)}d)`,
      cellClass: "bg-rose-500 text-white shadow-xs",
      barClass: "bg-rose-500",
      topAccent: "from-rose-400 to-rose-600",
      dotClass: "bg-rose-500",
    };
  }
  if (diff !== null && diff <= 7) {
    return {
      key: "DUE_SOON",
      label: diff === 0 ? "DUE TODAY" : `DUE IN ${diff}d`,
      cellClass: "bg-amber-500 text-white shadow-xs",
      barClass: "bg-amber-500",
      topAccent: "from-amber-400 to-orange-500",
      dotClass: "bg-amber-500",
    };
  }
  if (!dueDate) {
    return {
      key: "UPCOMING",
      label: "FOR INFO",
      cellClass: "bg-sky-500 text-white shadow-xs",
      barClass: "bg-sky-500",
      topAccent: "from-sky-400 to-blue-500",
      dotClass: "bg-sky-500",
    };
  }
  return {
    key: "UPCOMING",
    label: "ON TRACK",
    cellClass: "bg-blue-600 text-white shadow-xs",
    barClass: "bg-blue-600",
    topAccent: "from-blue-500 to-indigo-600",
    dotClass: "bg-blue-600",
  };
}

export function StatusPillBlock({ label, cellClass = "bg-slate-600 text-white", className = "" }) {
  return (
    <span
      className={`inline-flex items-center justify-center px-3 py-1 rounded-lg text-[10.5px] font-extrabold uppercase tracking-wide whitespace-nowrap text-center ${cellClass} ${className}`}
    >
      {label}
    </span>
  );
}

const LEAVE_TYPE_META = {
  SL: {
    label: "Sick Leave",
    short: "SL",
    icon: HeartPulse,
    badgeClass: "bg-rose-500 text-white",
    pillClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  VL: {
    label: "Vacation",
    short: "VL",
    icon: Palmtree,
    badgeClass: "bg-sky-500 text-white",
    pillClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  OB: {
    label: "Official Business",
    short: "OB",
    icon: Briefcase,
    badgeClass: "bg-indigo-600 text-white",
    pillClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  SERVICE_CREDIT: {
    label: "Service Credit",
    short: "SC",
    icon: Award,
    badgeClass: "bg-emerald-600 text-white",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  EMERGENCY: {
    label: "Emergency",
    short: "EL",
    icon: AlertTriangle,
    badgeClass: "bg-amber-500 text-white",
    pillClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

export function getLeaveTypeMeta(type) {
  const key = String(type || "").toUpperCase();
  if (LEAVE_TYPE_META[key]) return LEAVE_TYPE_META[key];
  if (key.includes("SICK")) return LEAVE_TYPE_META.SL;
  if (key.includes("VAC")) return LEAVE_TYPE_META.VL;
  if (key.includes("OFFICIAL") || key === "OB") return LEAVE_TYPE_META.OB;
  if (key.includes("EMERG")) return LEAVE_TYPE_META.EMERGENCY;
  return {
    label: key.replaceAll("_", " ") || "Leave",
    short: key.slice(0, 2) || "LV",
    icon: Briefcase,
    badgeClass: "bg-slate-600 text-white",
    pillClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

export function LeaveAvatar({ name, leaveType, size = "md" }) {
  const meta = getLeaveTypeMeta(leaveType);
  const Icon = meta.icon;
  return (
    <div className="relative inline-flex shrink-0" title={`${name} — ${meta.label}`}>
      <Avatar name={name} size={size} className="ring-2 ring-white" />
      <span
        className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white shadow-xs ${meta.badgeClass}`}
      >
        <Icon className="w-2.5 h-2.5" />
      </span>
    </div>
  );
}

export function Facepile({ items = [], max = 4, size = "xs" }) {
  const shown = items.slice(0, max);
  const extra = Math.max(0, items.length - max);
  const overflowSize = size === "sm" ? "w-7 h-7 text-[10px]" : "w-6 h-6 text-[9.5px]";
  return (
    <div className="flex items-center -space-x-2">
      {shown.map((item, idx) => (
        <Avatar
          key={item.id || idx}
          name={item.name || "T"}
          size={size}
          className="ring-2 ring-white"
        />
      ))}
      {extra > 0 && (
        <span
          className={`${overflowSize} rounded-full bg-slate-200 text-slate-700 font-extrabold inline-flex items-center justify-center ring-2 ring-white shrink-0`}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}

export function StatusBadge({ value, className = "" }) {
  const key = String(value || "").toUpperCase();
  const style = BADGE_STYLES[key] || "bg-slate-100 text-slate-600 border-slate-200";
  const dot = DOT_STYLES[key];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />}
      {key.replaceAll("_", " ")}
    </span>
  );
}

export function DuePill({ dueDate }) {
  const diff = daysUntil(dueDate);
  if (diff === null) return null;
  if (diff < 0) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-extrabold bg-rose-500 text-white shadow-xs whitespace-nowrap">
        {Math.abs(diff)}d overdue
      </span>
    );
  }
  if (diff === 0) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-extrabold bg-orange-500 text-white shadow-xs whitespace-nowrap">
        Due today
      </span>
    );
  }
  if (diff <= 3) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-extrabold bg-amber-500 text-white shadow-xs whitespace-nowrap">
        In {diff}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-bold bg-blue-600 text-white/95 whitespace-nowrap">
      In {diff}d
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center shadow-xs">
      {Icon && (
        <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-bold text-slate-800">{title}</p>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            key="modal-panel"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">{title}</h2>
                {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toast({ toast, onDismiss }) {
  const styles = {
    success: "bg-emerald-600 text-white",
    error: "bg-rose-600 text-white",
    info: "bg-slate-900 text-white",
  };
  const Icon =
    toast?.type === "success" ? CheckCircle2 : toast?.type === "error" ? AlertCircle : Info;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.message}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 460, damping: 32 }}
          className="fixed bottom-5 right-5 z-50 max-w-sm"
        >
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl text-sm font-medium ${
              styles[toast.type] || styles.info
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1">{toast.message}</span>
            <button
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
