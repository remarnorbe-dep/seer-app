import { X, CheckCircle2, AlertCircle, Info } from "lucide-react";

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

const BADGE_STYLES = {
  // Memo / Submissions
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  IN_PROGRESS: "bg-blue-50 text-blue-700 border-blue-200",
  SUBMITTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  // COT
  REQUESTED: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RESCHEDULED: "bg-orange-50 text-orange-700 border-orange-200",
  COMPLETED: "bg-slate-100 text-slate-700 border-slate-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  // Leave
  FILED: "bg-amber-50 text-amber-700 border-amber-200",
  ACKNOWLEDGED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RETURNED: "bg-rose-50 text-rose-700 border-rose-200",
  // Repairs
  REPORTED: "bg-amber-50 text-amber-700 border-amber-200",
  ONGOING: "bg-blue-50 text-blue-700 border-blue-200",
  FIXED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  // Urgency / Categories
  URGENT: "bg-rose-50 text-rose-700 border-rose-200",
  NORMAL: "bg-slate-100 text-slate-600 border-slate-200",
  LOW: "bg-sky-50 text-sky-700 border-sky-200",
  MEETING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  EVENT: "bg-violet-50 text-violet-700 border-violet-200",
  GENERAL: "bg-slate-100 text-slate-600 border-slate-200",
  // Roles
  ADMIN: "bg-blue-50 text-blue-700 border-blue-200",
  DEPT_HEAD: "bg-indigo-50 text-indigo-700 border-indigo-200",
  TEACHER: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ value, className = "" }) {
  const key = String(value || "").toUpperCase();
  const style = BADGE_STYLES[key] || "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {key.replaceAll("_", " ")}
    </span>
  );
}

export function DuePill({ dueDate }) {
  const diff = daysUntil(dueDate);
  if (diff === null) return null;
  if (diff < 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
        {Math.abs(diff)}d overdue
      </span>
    );
  }
  if (diff === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 whitespace-nowrap">
        Due today
      </span>
    );
  }
  if (diff <= 3) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
        In {diff}d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 whitespace-nowrap">
      In {diff}d
    </span>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center">
      {Icon && (
        <div className="mx-auto w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, subtitle, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const styles = {
    success: "bg-emerald-600 text-white",
    error: "bg-rose-600 text-white",
    info: "bg-slate-900 text-white",
  };
  const Icon =
    toast.type === "success" ? CheckCircle2 : toast.type === "error" ? AlertCircle : Info;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm animate-fade-in">
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${
          styles[toast.type] || styles.info
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1">{toast.message}</span>
        <button onClick={onDismiss} className="opacity-75 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
