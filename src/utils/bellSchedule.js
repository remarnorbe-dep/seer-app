// Configurable school bell schedule utilities (multi-tenant via schools.settings)

export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI"];
export const SCHEDULE_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "DAILY"];

export const DEFAULT_BELL_CONFIG = {
  startTime: "07:30",
  periodCount: 6,
  periodMinutes: 60,
  hasRecess: true,
  recessAfter: 2,
  recessMinutes: 15,
  recessLabel: "Recess",
  hasLunch: true,
  lunchAfter: 4,
  lunchMinutes: 75,
  lunchLabel: "Lunch",
};

export const DEFAULT_BELL_SCHEDULE = [
  { id: "p1", label: "1st Period", time: "7:30-8:30", type: "CLASS" },
  { id: "p2", label: "2nd Period", time: "8:30-9:30", type: "CLASS" },
  { id: "b_recess", label: "Recess", time: "9:30-9:45", type: "BREAK" },
  { id: "p3", label: "3rd Period", time: "9:45-10:45", type: "CLASS" },
  { id: "p4", label: "4th Period", time: "10:45-11:45", type: "CLASS" },
  { id: "b_lunch", label: "Lunch", time: "11:45-1:00", type: "BREAK" },
  { id: "p5", label: "5th Period", time: "1:00-2:00", type: "CLASS" },
  { id: "p6", label: "6th Period", time: "2:00-3:00", type: "CLASS" },
];

export function ordinalLabel(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th Period`;
  switch (n % 10) {
    case 1:
      return `${n}st Period`;
    case 2:
      return `${n}nd Period`;
    case 3:
      return `${n}rd Period`;
    default:
      return `${n}th Period`;
  }
}

export function formatMinutes12(totalMin) {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")}`;
}

export function generateBellSchedule(config = {}) {
  const cfg = { ...DEFAULT_BELL_CONFIG, ...config };
  const [sh, sm] = String(cfg.startTime || "07:30")
    .split(":")
    .map((v) => parseInt(v, 10));
  let cur = (Number.isFinite(sh) ? sh : 7) * 60 + (Number.isFinite(sm) ? sm : 30);

  const count = Math.max(1, Math.min(14, Number(cfg.periodCount) || 6));
  const pMin = Math.max(15, Math.min(180, Number(cfg.periodMinutes) || 60));
  const recessAfter = Number(cfg.recessAfter) || 2;
  const recessMin = Math.max(5, Math.min(90, Number(cfg.recessMinutes) || 15));
  const lunchAfter = Number(cfg.lunchAfter) || 4;
  const lunchMin = Math.max(15, Math.min(150, Number(cfg.lunchMinutes) || 60));

  const slots = [];
  for (let i = 1; i <= count; i++) {
    const start = cur;
    const end = cur + pMin;
    slots.push({
      id: `p${i}`,
      label: ordinalLabel(i),
      time: `${formatMinutes12(start)}-${formatMinutes12(end)}`,
      type: "CLASS",
    });
    cur = end;

    if (cfg.hasRecess && i === recessAfter && i < count) {
      const bEnd = cur + recessMin;
      slots.push({
        id: `b_recess_${i}`,
        label: (cfg.recessLabel || "Recess").trim(),
        time: `${formatMinutes12(cur)}-${formatMinutes12(bEnd)}`,
        type: "BREAK",
      });
      cur = bEnd;
    }

    if (cfg.hasLunch && i === lunchAfter && i < count) {
      const lEnd = cur + lunchMin;
      slots.push({
        id: `b_lunch_${i}`,
        label: (cfg.lunchLabel || "Lunch").trim(),
        time: `${formatMinutes12(cur)}-${formatMinutes12(lEnd)}`,
        type: "BREAK",
      });
      cur = lEnd;
    }
  }
  return slots;
}

export function getBellSchedule(settings) {
  if (Array.isArray(settings?.bell_schedule) && settings.bell_schedule.length > 0) {
    return settings.bell_schedule.map((s, idx) => ({
      id: s.id || `slot_${idx}`,
      label: s.label || ordinalLabel(idx + 1),
      time: (s.time || "").trim(),
      type: s.type === "BREAK" ? "BREAK" : "CLASS",
    }));
  }
  if (Array.isArray(settings?.cot_periods) && settings.cot_periods.length > 0) {
    return settings.cot_periods.map((time, idx) => ({
      id: `p${idx + 1}`,
      label: ordinalLabel(idx + 1),
      time: String(time || "").trim(),
      type: "CLASS",
    }));
  }
  return DEFAULT_BELL_SCHEDULE;
}

export function getClassPeriodTimes(settings) {
  const slots = getBellSchedule(settings).filter((s) => s.type !== "BREAK" && s.time);
  return slots.map((s) => s.time);
}

// Parse a single clock token like "7:30", "07:30", "1:00 PM", "13:15" into minutes since midnight.
// Uses a Philippine school-day heuristic when AM/PM is omitted (hours 1-5 -> PM).
function parseSingleTime(token) {
  const raw = String(token || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const m = raw.match(/^(\d{1,2}):(\d{2})(AM|PM)?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = m[3];
  if (min > 59 || h > 23) return null;
  if (mer === "AM") {
    if (h === 12) h = 0;
  } else if (mer === "PM") {
    if (h < 12) h += 12;
  } else if (h >= 1 && h <= 5) {
    h += 12;
  }
  return h * 60 + min;
}

export function parseRangeToMinutes(rangeStr) {
  const parts = String(rangeStr || "")
    .replace(/[–—]/g, "-")
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const start = parseSingleTime(parts[0]);
  const end = parseSingleTime(parts[1]);
  if (start === null || end === null || end <= start) return null;
  return [start, end];
}

export function timesMatch(rangeA, rangeB) {
  const a = String(rangeA || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[–—]/g, "-");
  const b = String(rangeB || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[–—]/g, "-");
  if (!a || !b) return false;
  if (a === b) return true;

  const ra = parseRangeToMinutes(rangeA);
  const rb = parseRangeToMinutes(rangeB);
  if (!ra || !rb) return false;
  // Exact match or meaningful overlap (>= 50% of the shorter slot)
  const overlap = Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]);
  if (overlap <= 0) return false;
  const shorter = Math.min(ra[1] - ra[0], rb[1] - rb[0]);
  return overlap >= shorter * 0.5;
}

export function findScheduleMatch(teacherRows, dayCode, slotTime) {
  if (!Array.isArray(teacherRows) || teacherRows.length === 0) return null;
  const d = String(dayCode || "").toUpperCase();
  const matchingDay = teacherRows.filter((s) => {
    const sd = String(s.day_of_week || "").toUpperCase();
    if (d === "ALL") return true;
    if (d === "DAILY") return sd === "DAILY";
    return sd === d || sd === "DAILY";
  });
  return matchingDay.find((s) => timesMatch(s.period_time, slotTime)) || null;
}

export function getTodayWeekdayCode() {
  const names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const code = names[new Date().getDay()];
  return WEEKDAYS.includes(code) ? code : "MON";
}

export function inferGradeLevels(teacherRows) {
  const found = new Set();
  for (const row of teacherRows || []) {
    const txt = String(row.subject_grade || "");
    const m = txt.match(/\b(?:grade|gr\.?|g)\s*(1[0-2]|[1-9])\b/i);
    if (m) found.add(`Grade ${m[1]}`);
    if (/\bkinder(garten)?\b/i.test(txt)) found.add("Kinder");
  }
  return Array.from(found).sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ""), 10);
    const nb = parseInt(b.replace(/\D/g, ""), 10);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return a.localeCompare(b);
  });
}
