import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { supabase } from "./lib/supabase";
import {
  Bell,
  ClipboardList,
  ListChecks,
  Calendar,
  CalendarDays,
  UserX,
  Wrench,
  Megaphone,
  Users,
  LogOut,
  Plus,
  Copy,
  Check,
  AlertTriangle,
  Pin,
  Send,
  RefreshCw,
  MessageCircle,
  CheckCircle2,
  Clock,
  MapPin,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Pencil,
  Trash2,
  Ban,
  ShieldCheck,
  Upload,
  Sparkles,
  FileSpreadsheet,
} from "lucide-react";
import AuthView from "./components/AuthView";
import TodayView from "./components/TodayView";
import CalendarView from "./components/CalendarView";
import ComplianceHub from "./components/ComplianceHub";
import TeacherMultiSelect from "./components/TeacherMultiSelect";
import ScheduleModal from "./components/ScheduleModal";
import MpsModal from "./components/MpsModal";
import MasterScheduleTab from "./components/MasterScheduleTab";
import { getClassPeriodTimes, findScheduleMatch } from "./utils/bellSchedule";
import {
  StatusBadge,
  DuePill,
  EmptyState,
  Modal,
  Toast,
  Avatar,
  ProgressRing,
  ActionButton,
  formatDate,
  formatDateShort,
  todayManila,
  generateLinkCode,
} from "./components/ui";

const DEFAULT_PERIODS = [
  "7:30-8:30",
  "8:30-9:30",
  "9:45-10:45",
  "10:45-11:45",
  "1:00-2:00",
  "2:00-3:00",
];
const DEFAULT_LEAVE_TYPES = ["SL", "VL", "OB", "SERVICE_CREDIT", "EMERGENCY"];

const MEMO_TEMPLATES = [
  {
    id: "deadline",
    label: "Compliance Item",
    requiresDeadline: true,
    dateLabel: "Due Date",
    titlePlaceholder: "e.g., Monthly SF2 Report",
    descriptionTemplate: "",
  },
  {
    id: "info",
    label: "For Info Only",
    requiresDeadline: false,
    dateLabel: "Due Date",
    titlePlaceholder: "e.g., Dissemination of DepEd Advisory",
    descriptionTemplate:
      "For information and guidance of all concerned.\nKey Details:\nReference / Link:",
  },
  {
    id: "meeting",
    label: "Meeting / Assembly",
    requiresDeadline: true,
    dateLabel: "Meeting Date",
    titlePlaceholder: "e.g., Monthly Faculty Meeting",
    descriptionTemplate:
      "Date & Time:\nVenue / Online Link:\nAgenda:\nRequired Attendees:\nMaterials to Bring:",
  },
  {
    id: "training",
    label: "Training / INSET",
    requiresDeadline: true,
    dateLabel: "Event Date",
    titlePlaceholder: "e.g., School-Based INSET / LAC Session",
    descriptionTemplate:
      "Topic / Title:\nSchedule & Time:\nVenue:\nParticipants:\nExpected Output:",
  },
  {
    id: "urgent",
    label: "Urgent Notice",
    requiresDeadline: false,
    dateLabel: "Target Date",
    titlePlaceholder: "e.g., Urgent Advisory / Class Suspension",
    descriptionTemplate:
      "Action Needed:\nEffective Date / Time:\nContact Person:",
  },
  {
    id: "submission",
    label: "Document / Report",
    requiresDeadline: true,
    dateLabel: "Submission Due",
    titlePlaceholder: "e.g., Q2 MPS / IPCRF Submission",
    descriptionTemplate:
      "Required Document / Form:\nFormat (Hard Copy / Soft Copy):\nSubmit To:\nSubmission Link:",
  },
];

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState({});
  const [tab, setTab] = useState("today");
  const [facultySubTab, setFacultySubTab] = useState("roster");
  const [toast, setToast] = useState(null);

  const [memos, setMemos] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [cots, setCots] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [scheduleTeacher, setScheduleTeacher] = useState(null);
  const [mpsOpen, setMpsOpen] = useState(false);

  // Modals & expanded checklists
  const [modal, setModal] = useState(null); // memo | task | announcement | cot | leave | repair | event | sub
  const [expandedMemoId, setExpandedMemoId] = useState(null);
  const [editing, setEditing] = useState(null); // { type, id }
  const [confirmDelete, setConfirmDelete] = useState(null); // { label, table, id }

  // Forms
  const [memoForm, setMemoForm] = useState({
    template_id: "deadline",
    has_deadline: true,
    title: "",
    reference_no: "",
    description: "",
    due_date: todayManila(),
    assign_mode: "ALL",
    assigned_department: "",
    teacher_ids: [],
    notify_messenger: true,
  });
  const [taskForm, setTaskForm] = useState({
    linked_memo_id: "",
    title: "",
    reference_no: "",
    description: "",
    due_date: todayManila(),
    teacher_ids: [],
    notify_messenger: true,
  });
  const [annForm, setAnnForm] = useState({
    title: "",
    body: "",
    category: "GENERAL",
    pinned: false,
    broadcast: false,
  });
  const [cotForm, setCotForm] = useState({
    quarter: "Q3 SY 2026-2027",
    scheduled_date: todayManila(),
    period_time: DEFAULT_PERIODS[0],
    subject_grade: "",
    room: "",
  });
  const [leaveForm, setLeaveForm] = useState({
    leave_type: "SL",
    start_date: todayManila(),
    end_date: todayManila(),
    coverage_note: "",
    reason: "",
  });
  const [repairForm, setRepairForm] = useState({
    room: "",
    description: "",
    urgency: "NORMAL",
    photo_url: "",
  });
  const [eventForm, setEventForm] = useState({
    title: "",
    category: "ACTIVITY",
    event_date: todayManila(),
    event_time: "",
    location: "",
    notes: "",
  });
  const [subForm, setSubForm] = useState({
    leave_id: "",
    absent_teacher_id: "",
    absent_name: "",
    sub_date: todayManila(),
    period_time: DEFAULT_PERIODS[0],
    subject_grade: "",
    room: "",
    substitute_teacher_id: "",
    instructions: "",
    notify_messenger: true,
  });

  const isAdmin = profile?.role === "ADMIN";
  const today = todayManila();
  const configuredPeriods = getClassPeriodTimes(profile?.schools?.settings);
  const schoolPeriods = configuredPeriods.length > 0 ? configuredPeriods : DEFAULT_PERIODS;
  const schoolLeaveTypes = profile?.schools?.settings?.leave_types || DEFAULT_LEAVE_TYPES;
  const approvedMembers = members.filter((m) => m.approved);

  const regularMemos = memos.filter((m) => m.assigned_department !== "TASK");
  const assignedTasks = memos.filter((m) => m.assigned_department === "TASK");

  function notify(type, message) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  }

  async function withBusy(key, fn) {
    if (busy[key]) return;
    setBusy((prev) => ({ ...prev, [key]: true }));
    try {
      await fn();
    } finally {
      setBusy((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function closeModal() {
    setModal(null);
    setEditing(null);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      return;
    }
    loadData();
  }, [session]);

  async function loadData() {
    setLoading(true);
    try {
      const { data: prof, error: profErr } = await supabase
        .from("profiles")
        .select("*, schools(id, name, join_code, division, district, active_sy, settings)")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profErr) throw profErr;
      setProfile(prof);
      if (!prof || !prof.approved) return;

      const [m, s, a, c, l, r, mem, evRes, subRes, schedRes] = await Promise.all([
        supabase.from("memos").select("*").order("due_date"),
        supabase.from("memo_submissions").select("*, profiles(full_name, department, messenger_psid)"),
        supabase
          .from("announcements")
          .select("*, profiles(full_name)")
          .order("pinned", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase.from("cot_schedules").select("*, profiles(full_name, department)").order("scheduled_date"),
        supabase
          .from("leave_requests")
          .select("*, profiles(full_name, department)")
          .order("start_date", { ascending: false }),
        supabase.from("repair_tickets").select("*, profiles(full_name)").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").order("approved", { ascending: true }).order("full_name"),
        supabase.from("school_events").select("*").order("event_date"),
        supabase
          .from("class_substitutions")
          .select("*, absent:absent_teacher_id(full_name), substitute:substitute_teacher_id(full_name, messenger_psid)")
          .order("sub_date"),
        supabase.from("teacher_schedules").select("*").order("period_time"),
      ]);

      setMemos(m.data || []);
      setSubmissions(s.data || []);
      setAnnouncements(a.data || []);
      setCots(c.data || []);
      setLeaves(l.data || []);
      setRepairs(r.data || []);
      setMembers(mem.data || []);
      // Gracefully ignore missing optional tables before SQL migration is run
      setEvents(evRes.error ? [] : evRes.data || []);
      setSubstitutions(subRes.error ? [] : subRes.data || []);
      setSchedules(schedRes.error ? [] : schedRes.data || []);
    } catch (err) {
      notify("error", err.message || "Failed to load school data.");
    } finally {
      setLoading(false);
    }
  }

  async function sendMessengerAlert(body) {
    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        console.warn("Messenger notify skipped/failed:", data);
        return { ok: false, data };
      }
      return { ok: data.ok !== false, data };
    } catch (err) {
      console.warn("Messenger notify error:", err);
      return { ok: false, data: null };
    }
  }

  async function handleSendDigest() {
    await withBusy("sendDigest", async () => {
      const res = await sendMessengerAlert({ action: "send_digest" });
      if (res.ok) {
        notify("success", "Morning Principal Digest sent to your Messenger!");
      } else {
        notify(
          "error",
          res.data?.error || "Could not send digest. Link your Messenger account in Faculty first."
        );
      }
    });
  }

  function copyMemoForGC(memo) {
    const subs = submissions.filter((s) => s.memo_id === memo.id);
    const pendingNames = subs
      .filter((s) => s.status !== "SUBMITTED")
      .map((s) => s.profiles?.full_name)
      .filter(Boolean);

    const isTask = memo.assigned_department === "TASK";
    const namesBlock =
      subs.length === 0
        ? ""
        : pendingNames.length > 0
        ? `\n\nPending:\n${pendingNames.map((n) => `• ${n}`).join("\n")}`
        : "\n\nEveryone has submitted. Thank you!";

    const text = `[SEER] ${isTask ? "ASSIGNED TASK" : "MEMO REMINDER"}: ${memo.title}${
      memo.reference_no ? ` (${memo.reference_no})` : ""
    }\nDue Date: ${memo.due_date ? formatDate(memo.due_date) : "None (For Info)"}${namesBlock}`;
    navigator.clipboard.writeText(text);
    notify("success", "Copied reminder for Messenger GC!");
  }

  function applyMemoTemplate(tpl) {
    const knownBoilerplates = new Set(MEMO_TEMPLATES.map((t) => t.descriptionTemplate));
    setMemoForm((prev) => {
      const keepDesc = prev.description.trim() && !knownBoilerplates.has(prev.description);
      return {
        ...prev,
        template_id: tpl.id,
        has_deadline: tpl.requiresDeadline,
        due_date: tpl.requiresDeadline ? prev.due_date || todayManila() : "",
        description: keepDesc ? prev.description : tpl.descriptionTemplate,
      };
    });
  }

  // ===== OPEN EDIT MODALS =====
  function openEditMemo(m) {
    setEditing({ type: m.assigned_department === "TASK" ? "task" : "memo", id: m.id });
    if (m.assigned_department === "TASK") {
      setTaskForm({
        linked_memo_id: "",
        title: m.title || "",
        reference_no: m.reference_no || "",
        description: m.description || "",
        due_date: m.due_date || todayManila(),
        teacher_ids: [],
        notify_messenger: false,
      });
      setModal("task");
    } else {
      setMemoForm({
        template_id: m.due_date ? "deadline" : "info",
        has_deadline: Boolean(m.due_date),
        title: m.title || "",
        reference_no: m.reference_no || "",
        description: m.description || "",
        due_date: m.due_date || "",
        assign_mode: "ALL",
        assigned_department: m.assigned_department || "",
        teacher_ids: [],
        notify_messenger: false,
      });
      setModal("memo");
    }
  }

  function openEditAnnouncement(a) {
    setEditing({ type: "announcement", id: a.id });
    setAnnForm({
      title: a.title || "",
      body: a.body || "",
      category: a.category || "GENERAL",
      pinned: Boolean(a.pinned),
      broadcast: false,
    });
    setModal("announcement");
  }

  function openEditCot(c) {
    setEditing({ type: "cot", id: c.id });
    setCotForm({
      quarter: c.quarter || "Q3 SY 2026-2027",
      scheduled_date: c.scheduled_date || todayManila(),
      period_time: c.period_time || schoolPeriods[0],
      subject_grade: c.subject_grade || "",
      room: c.room || "",
    });
    setModal("cot");
  }

  function openEditLeave(l) {
    setEditing({ type: "leave", id: l.id });
    setLeaveForm({
      leave_type: l.leave_type || "SL",
      start_date: l.start_date || todayManila(),
      end_date: l.end_date || todayManila(),
      coverage_note: l.coverage_note || "",
      reason: l.reason || "",
    });
    setModal("leave");
  }

  function openEditRepair(r) {
    setEditing({ type: "repair", id: r.id });
    setRepairForm({
      room: r.room || "",
      description: r.description || "",
      urgency: r.urgency || "NORMAL",
      photo_url: r.photo_url || "",
    });
    setModal("repair");
  }

  function openAddEventModal(date) {
    setEditing(null);
    setEventForm({
      title: "",
      category: "ACTIVITY",
      event_date: date || todayManila(),
      event_time: "",
      location: "",
      notes: "",
    });
    setModal("event");
  }

  function openPlanCoverageModal(leave) {
    setSubForm({
      leave_id: leave.id,
      absent_teacher_id: leave.teacher_id,
      absent_name: leave.profiles?.full_name || "Teacher",
      sub_date: leave.start_date || todayManila(),
      period_time: schoolPeriods[0],
      subject_grade: "",
      room: "",
      substitute_teacher_id: "",
      instructions: leave.coverage_note || "",
      notify_messenger: true,
    });
    setModal("sub");
  }

  function openAssignTaskFromMemo(memo) {
    setEditing(null);
    setTaskForm({
      linked_memo_id: memo.id,
      title: "",
      reference_no: memo.reference_no || memo.title,
      description: "",
      due_date: memo.due_date || todayManila(),
      teacher_ids: [],
      notify_messenger: true,
    });
    setModal("task");
  }

  // ===== DELETE CONFIRMATION HANDLER =====
  async function executeDelete() {
    if (!confirmDelete) return;
    await withBusy("confirmDelete", async () => {
      const { table, id, label } = confirmDelete;
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) {
        notify("error", error.message);
        return;
      }
      setConfirmDelete(null);
      notify("success", `Deleted ${label}.`);
      await loadData();
    });
  }

  // ===== FORM SUBMISSIONS =====

  async function handleCreateOrEditMemo(e) {
    e.preventDefault();
    const isEdit = editing?.type === "memo";
    if (!isEdit && memoForm.assign_mode === "TEACHERS" && memoForm.teacher_ids.length === 0) {
      return notify("error", "Please select at least one teacher.");
    }

    await withBusy("createMemo", async () => {
      try {
        if (isEdit) {
          const { error } = await supabase
            .from("memos")
            .update({
              title: memoForm.title.trim(),
              reference_no: memoForm.reference_no.trim() || null,
              description: memoForm.description.trim() || null,
              due_date: memoForm.has_deadline && memoForm.due_date ? memoForm.due_date : null,
            })
            .eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "Memo updated!");
          await loadData();
          return;
        }

        const deptValue =
          memoForm.assign_mode === "ALL"
            ? "ALL"
            : memoForm.assign_mode === "DEPARTMENT"
            ? memoForm.assigned_department.trim() || "ALL"
            : "SELECTED";

        const dueDateValue = memoForm.has_deadline && memoForm.due_date ? memoForm.due_date : null;

        const { data: created, error } = await supabase
          .from("memos")
          .insert({
            school_id: profile.school_id,
            created_by: profile.id,
            title: memoForm.title.trim(),
            reference_no: memoForm.reference_no.trim() || null,
            description: memoForm.description.trim() || null,
            due_date: dueDateValue,
            assigned_department: deptValue,
          })
          .select()
          .single();

        if (error) throw error;

        let targets = [];
        if (memoForm.assign_mode === "TEACHERS") {
          const idSet = new Set(memoForm.teacher_ids);
          targets = approvedMembers.filter((m) => idSet.has(m.id));
        } else if (memoForm.assign_mode === "DEPARTMENT" && memoForm.assigned_department.trim()) {
          const d = memoForm.assigned_department.trim().toLowerCase();
          targets = approvedMembers.filter((m) => (m.department || "").toLowerCase() === d);
        } else {
          targets = approvedMembers;
        }

        if (targets.length > 0) {
          await supabase.from("memo_submissions").insert(
            targets.map((t) => ({
              school_id: profile.school_id,
              memo_id: created.id,
              teacher_id: t.id,
              status: "PENDING",
            }))
          );
        }

        let messengerMsg = "";
        if (memoForm.notify_messenger && isAdmin && targets.length > 0) {
          const res = await sendMessengerAlert({
            action: "broadcast_memo",
            title: memoForm.title.trim(),
            reference_no: memoForm.reference_no.trim() || undefined,
            due_date: dueDateValue || "For Info (No deadline)",
            assigned_department: deptValue === "ALL" ? "ALL" : deptValue,
            teacher_ids: targets.map((t) => t.id),
          });
          if (res.ok) {
            messengerMsg = ` Sent to ${res.data?.sent || 0} linked Messenger account(s).`;
          }
        }

        setMemoForm({
          template_id: "deadline",
          has_deadline: true,
          title: "",
          reference_no: "",
          description: "",
          due_date: todayManila(),
          assign_mode: "ALL",
          assigned_department: "",
          teacher_ids: [],
          notify_messenger: true,
        });
        closeModal();
        notify("success", `Memo created for ${targets.length} teacher(s).${messengerMsg}`);
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleAssignOrEditTask(e) {
    e.preventDefault();
    const isEdit = editing?.type === "task";
    if (!isEdit && taskForm.teacher_ids.length === 0) {
      return notify("error", "Please select at least one teacher using the checkboxes.");
    }

    await withBusy("createTask", async () => {
      try {
        const refLabel = taskForm.reference_no.trim() || null;

        if (isEdit) {
          const { error } = await supabase
            .from("memos")
            .update({
              title: taskForm.title.trim(),
              reference_no: refLabel,
              description: taskForm.description.trim() || null,
              due_date: taskForm.due_date,
            })
            .eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "Task updated!");
          await loadData();
          return;
        }

        const { data: created, error } = await supabase
          .from("memos")
          .insert({
            school_id: profile.school_id,
            created_by: profile.id,
            title: taskForm.title.trim(),
            reference_no: refLabel,
            description: taskForm.description.trim() || null,
            due_date: taskForm.due_date,
            assigned_department: "TASK",
          })
          .select()
          .single();

        if (error) throw error;

        const idSet = new Set(taskForm.teacher_ids);
        const targets = approvedMembers.filter((m) => idSet.has(m.id));

        if (targets.length > 0) {
          await supabase.from("memo_submissions").insert(
            targets.map((t) => ({
              school_id: profile.school_id,
              memo_id: created.id,
              teacher_id: t.id,
              status: "PENDING",
            }))
          );
        }

        let messengerMsg = "";
        if (taskForm.notify_messenger && isAdmin && targets.length > 0) {
          const res = await sendMessengerAlert({
            action: "broadcast_memo",
            title: `TASK: ${taskForm.title.trim()}`,
            reference_no: refLabel || undefined,
            due_date: taskForm.due_date,
            teacher_ids: targets.map((t) => t.id),
          });
          if (res.ok) {
            messengerMsg = ` Notified ${res.data?.sent || 0} linked teacher(s) on Messenger.`;
          }
        }

        setTaskForm({
          linked_memo_id: "",
          title: "",
          reference_no: "",
          description: "",
          due_date: todayManila(),
          teacher_ids: [],
          notify_messenger: true,
        });
        closeModal();
        setTab("tasks");
        notify("success", `Task assigned to ${targets.length} teacher(s)!${messengerMsg}`);
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleCreateOrEditAnnouncement(e) {
    e.preventDefault();
    const isEdit = editing?.type === "announcement";
    await withBusy("createAnnouncement", async () => {
      try {
        if (isEdit) {
          const { error } = await supabase
            .from("announcements")
            .update({
              title: annForm.title.trim(),
              body: annForm.body.trim(),
              category: annForm.category,
              pinned: annForm.pinned,
            })
            .eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "Notice updated!");
          await loadData();
          return;
        }

        const { error } = await supabase.from("announcements").insert({
          school_id: profile.school_id,
          created_by: profile.id,
          title: annForm.title.trim(),
          body: annForm.body.trim(),
          category: annForm.category,
          pinned: annForm.pinned,
        });
        if (error) throw error;

        let broadcastMsg = "";
        if (annForm.broadcast && isAdmin) {
          const res = await sendMessengerAlert({
            action: "broadcast_announcement",
            title: annForm.title.trim(),
            body: annForm.body.trim(),
          });
          if (res.ok) {
            broadcastMsg = ` Sent to ${res.data?.sent || 0} linked Messenger account(s).`;
          }
        }

        setAnnForm({ title: "", body: "", category: "GENERAL", pinned: false, broadcast: false });
        closeModal();
        notify("success", `Notice posted!${broadcastMsg}`);
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleCreateOrEditCot(e) {
    e.preventDefault();
    const isEdit = editing?.type === "cot";
    await withBusy("createCot", async () => {
      try {
        const payload = {
          quarter: cotForm.quarter.trim(),
          scheduled_date: cotForm.scheduled_date,
          period_time: cotForm.period_time,
          subject_grade: cotForm.subject_grade.trim(),
          room: cotForm.room.trim() || null,
        };
        if (isEdit) {
          const { error } = await supabase.from("cot_schedules").update(payload).eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "COT schedule updated!");
          await loadData();
          return;
        }
        const { error } = await supabase.from("cot_schedules").insert({
          ...payload,
          school_id: profile.school_id,
          teacher_id: profile.id,
          status: "REQUESTED",
        });
        if (error) throw error;
        setCotForm({
          quarter: "Q3 SY 2026-2027",
          scheduled_date: todayManila(),
          period_time: schoolPeriods[0],
          subject_grade: "",
          room: "",
        });
        closeModal();
        notify("success", "COT schedule request submitted!");
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleCreateOrEditLeave(e) {
    e.preventDefault();
    const isEdit = editing?.type === "leave";
    await withBusy("createLeave", async () => {
      try {
        const endDate =
          leaveForm.end_date >= leaveForm.start_date ? leaveForm.end_date : leaveForm.start_date;
        const payload = {
          leave_type: leaveForm.leave_type,
          start_date: leaveForm.start_date,
          end_date: endDate,
          coverage_note: leaveForm.coverage_note.trim() || null,
          reason: leaveForm.reason.trim() || null,
        };
        if (isEdit) {
          const { error } = await supabase.from("leave_requests").update(payload).eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "Leave filing updated!");
          await loadData();
          return;
        }
        const { error } = await supabase.from("leave_requests").insert({
          ...payload,
          school_id: profile.school_id,
          teacher_id: profile.id,
          status: "FILED",
        });
        if (error) throw error;
        setLeaveForm({
          leave_type: schoolLeaveTypes[0] || "SL",
          start_date: todayManila(),
          end_date: todayManila(),
          coverage_note: "",
          reason: "",
        });
        closeModal();
        notify("success", "Leave request filed!");
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleCreateOrEditRepair(e) {
    e.preventDefault();
    const isEdit = editing?.type === "repair";
    await withBusy("createRepair", async () => {
      try {
        const payload = {
          room: repairForm.room.trim(),
          description: repairForm.description.trim(),
          urgency: repairForm.urgency,
          photo_url: repairForm.photo_url.trim() || null,
        };
        if (isEdit) {
          const { error } = await supabase.from("repair_tickets").update(payload).eq("id", editing.id);
          if (error) throw error;
          closeModal();
          notify("success", "Repair ticket updated!");
          await loadData();
          return;
        }
        const { error } = await supabase.from("repair_tickets").insert({
          ...payload,
          school_id: profile.school_id,
          reported_by: profile.id,
          status: "REPORTED",
        });
        if (error) throw error;
        setRepairForm({ room: "", description: "", urgency: "NORMAL", photo_url: "" });
        closeModal();
        notify("success", "Repair ticket logged!");
        await loadData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  }

  async function handleCreateEvent(e) {
    e.preventDefault();
    await withBusy("createEvent", async () => {
      const { error } = await supabase.from("school_events").insert({
        school_id: profile.school_id,
        created_by: profile.id,
        title: eventForm.title.trim(),
        category: eventForm.category,
        event_date: eventForm.event_date,
        event_time: eventForm.event_time.trim() || null,
        location: eventForm.location.trim() || null,
        notes: eventForm.notes.trim() || null,
      });
      if (error) {
        notify("error", error.message);
        return;
      }
      closeModal();
      notify("success", "Event added to School Calendar!");
      await loadData();
    });
  }

  async function handleDeleteEvent(eventId) {
    await withBusy(`del_ev_${eventId}`, async () => {
      const { error } = await supabase.from("school_events").delete().eq("id", eventId);
      if (error) return notify("error", error.message);
      notify("success", "Event removed.");
      await loadData();
    });
  }

  async function handleAssignSubstitution(e) {
    e.preventDefault();
    if (!subForm.substitute_teacher_id) {
      return notify("error", "Please pick a substitute teacher.");
    }
    await withBusy("createSub", async () => {
      const { error } = await supabase.from("class_substitutions").insert({
        school_id: profile.school_id,
        leave_id: subForm.leave_id,
        absent_teacher_id: subForm.absent_teacher_id,
        substitute_teacher_id: subForm.substitute_teacher_id,
        sub_date: subForm.sub_date,
        period_time: subForm.period_time,
        subject_grade: subForm.subject_grade.trim(),
        room: subForm.room.trim() || null,
        instructions: subForm.instructions.trim() || null,
      });
      if (error) {
        notify("error", error.message);
        return;
      }

      let msg = "";
      if (subForm.notify_messenger) {
        const res = await sendMessengerAlert({
          action: "notify_substitution",
          teacher_id: subForm.substitute_teacher_id,
          absent_name: subForm.absent_name,
          sub_date: subForm.sub_date,
          period_time: subForm.period_time,
          subject_grade: subForm.subject_grade.trim(),
          room: subForm.room.trim() || undefined,
          instructions: subForm.instructions.trim() || undefined,
        });
        if (res.ok) msg = " Substitute notified on Messenger!";
        else if (res.data?.skipped) msg = " (Substitute isn't linked to Messenger yet.)";
      }

      closeModal();
      notify("success", `Class coverage saved!${msg}`);
      await loadData();
    });
  }

  async function handleResendSubstitutionAlert(sub) {
    await withBusy(`resub_${sub.id}`, async () => {
      const res = await sendMessengerAlert({
        action: "notify_substitution",
        teacher_id: sub.substitute_teacher_id,
        absent_name: sub.absent?.full_name || "co-teacher",
        sub_date: sub.sub_date,
        period_time: sub.period_time,
        subject_grade: sub.subject_grade,
        room: sub.room || undefined,
        instructions: sub.instructions || undefined,
      });
      if (res.ok) notify("success", `Sent Messenger alert to ${sub.substitute?.full_name}!`);
      else notify("info", "Substitute teacher isn't linked to Messenger yet.");
    });
  }

  async function handleSaveSchedule(teacherId, entries) {
    const { error: delErr } = await supabase
      .from("teacher_schedules")
      .delete()
      .eq("teacher_id", teacherId);
    if (delErr) throw delErr;

    if (entries.length > 0) {
      const { error: insErr } = await supabase.from("teacher_schedules").insert(
        entries.map((e) => ({
          school_id: profile.school_id,
          teacher_id: teacherId,
          day_of_week: (e.day_of_week || "DAILY").toUpperCase(),
          period_time: (e.period_time || "").trim(),
          subject_grade: (e.subject_grade || "").trim(),
          room: (e.room || "").trim() || null,
          is_vacant: Boolean(e.is_vacant),
        }))
      );
      if (insErr) throw insErr;
    }
    notify("success", `Saved ${entries.length} schedule period(s)!`);
    await loadData();
  }

  function handleCreateMemoFromMps({ title, due_date, description }) {
    setMpsOpen(false);
    setEditing(null);
    setMemoForm({
      template_id: "submission",
      has_deadline: Boolean(due_date),
      title,
      reference_no: "",
      description,
      due_date: due_date || todayManila(),
      assign_mode: "ALL",
      assigned_department: "",
      teacher_ids: [],
      notify_messenger: true,
    });
    setModal("memo");
  }

  function handleCreateTaskFromMps({ title, due_date, description }) {
    setMpsOpen(false);
    setEditing(null);
    setTaskForm({
      linked_memo_id: "",
      title,
      reference_no: "",
      description,
      due_date: due_date || todayManila(),
      teacher_ids: [],
      notify_messenger: true,
    });
    setModal("task");
  }

  async function handleSaveSchoolSettings(nextSettings) {
    const { error } = await supabase
      .from("schools")
      .update({ settings: nextSettings })
      .eq("id", profile.school_id);
    if (error) {
      notify("error", error.message);
      throw error;
    }
    setProfile((prev) =>
      prev
        ? { ...prev, schools: { ...(prev.schools || {}), settings: nextSettings } }
        : prev
    );
    notify("success", "School schedule settings saved!");
    await loadData();
  }

  function getSubstituteAvailability(teacherId, dateStr, periodTime) {
    const tRows = schedules.filter((s) => s.teacher_id === teacherId);
    if (tRows.length === 0) return { rank: 1, tag: "" };
    const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const d = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
    const dayCode = dayNames[d.getDay()];
    const match = findScheduleMatch(tRows, dayCode, periodTime);
    if (!match || match.is_vacant) {
      return { rank: 0, tag: " • FREE / VACANT" };
    }
    return { rank: 2, tag: ` • Teaching: ${match.subject_grade || "Class"}` };
  }

  // ===== STATUS ACTIONS =====

  async function updateCotStatus(cot, status) {
    await withBusy(`cot_${cot.id}_${status}`, async () => {
      const { error } = await supabase.from("cot_schedules").update({ status }).eq("id", cot.id);
      if (error) return notify("error", error.message);

      if (isAdmin) {
        const { ok } = await sendMessengerAlert({
          teacher_id: cot.teacher_id,
          template_name: "cot_schedule_update_v2",
          params: [
            profile.schools?.name || "School",
            cot.profiles?.full_name || "Teacher",
            cot.scheduled_date,
            cot.period_time,
            status,
          ],
        });
        notify(
          "success",
          ok ? `COT marked ${status} & teacher notified on Messenger.` : `COT marked ${status}.`
        );
      }
      await loadData();
    });
  }

  async function updateLeaveStatus(leave, status) {
    await withBusy(`leave_${leave.id}_${status}`, async () => {
      const { error } = await supabase.from("leave_requests").update({ status }).eq("id", leave.id);
      if (error) return notify("error", error.message);

      if (isAdmin) {
        const { ok } = await sendMessengerAlert({
          teacher_id: leave.teacher_id,
          template_name: "leave_status_update_v2",
          params: [
            profile.schools?.name || "School",
            leave.profiles?.full_name || "Teacher",
            leave.leave_type,
            leave.start_date,
            leave.end_date,
            status,
          ],
        });
        notify(
          "success",
          ok
            ? `Leave marked ${status} & teacher notified on Messenger.`
            : `Leave marked ${status}.`
        );
      }
      await loadData();
    });
  }

  async function updateSubmissionStatus(sub, status) {
    await withBusy(`sub_${sub.id}`, async () => {
      const { error } = await supabase
        .from("memo_submissions")
        .update({
          status,
          submitted_at: status === "SUBMITTED" ? new Date().toISOString() : null,
        })
        .eq("id", sub.id);
      if (error) return notify("error", error.message);
      notify("success", `Marked ${status}.`);
      await loadData();
    });
  }

  async function remindPendingSubmission(memo, sub) {
    await withBusy(`remind_${sub.id}`, async () => {
      const displayTitle = memo.reference_no
        ? `${memo.title} (${memo.reference_no})`
        : memo.title;
      const { ok } = await sendMessengerAlert({
        teacher_id: sub.teacher_id,
        template_name: "memo_deadline_reminder_v2",
        params: [
          profile.schools?.name || "School",
          sub.profiles?.full_name || "Teacher",
          displayTitle,
          memo.due_date,
          sub.status,
        ],
      });
      if (ok) {
        await supabase
          .from("memo_submissions")
          .update({ last_reminded_at: new Date().toISOString() })
          .eq("id", sub.id);
        notify("success", `Reminder sent to ${sub.profiles?.full_name}.`);
        await loadData();
      } else {
        notify("info", "Teacher isn't linked to Messenger yet (or template send failed).");
      }
    });
  }

  async function togglePinAnnouncement(a) {
    await withBusy(`pin_${a.id}`, async () => {
      const { error } = await supabase
        .from("announcements")
        .update({ pinned: !a.pinned })
        .eq("id", a.id);
      if (error) return notify("error", error.message);
      notify("success", a.pinned ? "Notice unpinned." : "Notice pinned to Today dashboard!");
      await loadData();
    });
  }

  async function updateRepairStatus(repair, status) {
    await withBusy(`repair_${repair.id}_${status}`, async () => {
      const { error } = await supabase.from("repair_tickets").update({ status }).eq("id", repair.id);
      if (error) return notify("error", error.message);
      notify("success", `Repair ticket moved to ${status}.`);
      await loadData();
    });
  }

  async function updateMember(busyKey, memberId, patch, msg) {
    await withBusy(busyKey, async () => {
      const { error } = await supabase.from("profiles").update(patch).eq("id", memberId);
      if (error) return notify("error", error.message);
      notify("success", msg);
      await loadData();
    });
  }

  // ===== SHARED CARD RENDERER FOR MEMOS & ASSIGNED TASKS =====
  function renderComplianceCards(items, isTaskMode = false) {
    if (items.length === 0) {
      return (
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
                onClick={() => {
                  setEditing(null);
                  setModal(isTaskMode ? "task" : "memo");
                }}
                icon={Plus}
                className="px-4 py-2 rounded-xl text-xs"
              >
                {isTaskMode ? "Assign First Task" : "Create First Memo"}
              </ActionButton>
            )
          }
        />
      );
    }

    return (
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((m) => {
          const subs = submissions.filter((s) => s.memo_id === m.id);
          const done = subs.filter((s) => s.status === "SUBMITTED").length;
          const pendingSubs = subs.filter((s) => s.status !== "SUBMITTED");
          const pct = subs.length > 0 ? Math.round((done / subs.length) * 100) : 0;
          const mySub = subs.find((s) => s.teacher_id === profile?.id);
          const isExpanded = expandedMemoId === m.id;

          return (
            <div
              key={m.id}
              className={`bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:shadow-md transition overflow-hidden flex flex-col border-t-4 ${
                isTaskMode ? "border-t-violet-500" : "border-t-blue-600"
              }`}
            >
              <div className="p-4 sm:p-5 space-y-3 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <StatusBadge value={isTaskMode ? "TASK" : "MEMO"} />
                      <DuePill dueDate={m.due_date} />
                      {!isTaskMode && m.assigned_department && m.assigned_department !== "ALL" && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {m.assigned_department === "SELECTED"
                            ? "Selected Teachers"
                            : m.assigned_department}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                      {m.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {m.reference_no ? (
                        <>
                          Ref: <span className="font-semibold text-slate-700">{m.reference_no}</span>{" "}
                          •{" "}
                        </>
                      ) : null}
                      {m.due_date ? (
                        <>
                          Due <span className="font-semibold text-slate-700">{formatDate(m.due_date)}</span>
                        </>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                          For Info • No deadline
                        </span>
                      )}
                    </p>
                  </div>
                  <ProgressRing pct={pct} size={50} stroke={4.5} />
                </div>

                {m.description && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2 leading-relaxed">
                    {m.description}
                  </p>
                )}

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    {subs.length === 0 ? (
                      <span className="text-xs text-slate-400">No teachers assigned</span>
                    ) : pendingSubs.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                        <CheckCircle2 className="w-4 h-4" /> All {subs.length} completed!
                      </span>
                    ) : (
                      <>
                        <div className="flex -space-x-2">
                          {pendingSubs.slice(0, 5).map((s) => (
                            <Avatar
                              key={s.id}
                              name={s.profiles?.full_name || "T"}
                              size="xs"
                              className="ring-2 ring-white"
                            />
                          ))}
                          {pendingSubs.length > 5 && (
                            <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-[9px] font-bold inline-flex items-center justify-center ring-2 ring-white">
                              +{pendingSubs.length - 5}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          {done}/{subs.length} done • {pendingSubs.length} pending
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isAdmin && subs.length > 0 && (
                    <button
                      onClick={() => setExpandedMemoId(isExpanded ? null : m.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 px-2 py-1.5 rounded-lg transition cursor-pointer"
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
                      onClick={() => updateSubmissionStatus(mySub, "SUBMITTED")}
                      className="px-3 py-1.5 rounded-lg text-xs"
                    >
                      Mark Done
                    </ActionButton>
                  )}
                  {!isAdmin && mySub?.status === "SUBMITTED" && <StatusBadge value="SUBMITTED" />}
                </div>

                <div className="flex items-center gap-1">
                  {isAdmin && !isTaskMode && (
                    <button
                      onClick={() => openAssignTaskFromMemo(m)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200/70 px-2 py-1.5 rounded-lg transition cursor-pointer"
                      title="Assign specific task linked to this memo"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Task
                    </button>
                  )}
                  <button
                    onClick={() => copyMemoForGC(m)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 px-2 py-1.5 rounded-lg transition cursor-pointer"
                    title="Copy reminder for GC"
                  >
                    <Copy className="w-3 h-3" /> GC
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        onClick={() => openEditMemo(m)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          setConfirmDelete({ table: "memos", id: m.id, label: `"${m.title}"` })
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isAdmin && isExpanded && (
                <div className="border-t border-slate-200 bg-white p-4 space-y-2 animate-fade-in">
                  {subs.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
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
                              onClick={() => updateSubmissionStatus(sub, "SUBMITTED")}
                              className="px-2.5 py-1 rounded-lg text-[11px]"
                            >
                              Done
                            </ActionButton>
                            {sub.profiles?.messenger_psid && (
                              <ActionButton
                                variant="softBlue"
                                icon={Send}
                                loading={Boolean(busy[`remind_${sub.id}`])}
                                onClick={() => remindPendingSubmission(m, sub)}
                                title="Send Messenger reminder"
                                className="px-2 py-1 rounded-lg text-[11px]"
                              >
                                Nudge
                              </ActionButton>
                            )}
                          </>
                        ) : (
                          <StatusBadge value="SUBMITTED" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // ===== RENDER GUARDS =====

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] text-sm font-medium text-slate-500">
        Loading SEER...
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <AuthView onNotify={notify} />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  if (profile && !profile.approved) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-4">
        <div className="max-w-sm w-full bg-white rounded-3xl border border-slate-200 p-7 text-center space-y-3 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Waiting for Approval</h1>
          <p className="text-sm text-slate-600">
            Your account for <strong>{profile.schools?.name}</strong> is pending School Head
            approval.
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            className="text-sm font-semibold text-blue-700 hover:underline pt-2 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const cotSlotCounts = cots.reduce((acc, c) => {
    if (c.status === "CANCELLED") return acc;
    const key = `${c.scheduled_date}|${c.period_time}`;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const onLeaveToday = leaves.filter((l) => l.start_date <= today && l.end_date >= today);
  const pendingMembers = members.filter((m) => !m.approved);

  const tabs = [
    { id: "today", label: "Today", icon: Bell },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "memos", label: "Memos", icon: ClipboardList, badge: regularMemos.length },
    { id: "tasks", label: "Tasks", icon: ListChecks, badge: assignedTasks.length },
    { id: "announcements", label: "Notices", icon: Megaphone },
    {
      id: "cot",
      label: "COT",
      icon: Calendar,
      badge: cots.filter((c) => c.status === "REQUESTED").length,
    },
    { id: "leave", label: "Leave", icon: UserX, badge: onLeaveToday.length },
    {
      id: "repairs",
      label: "Repairs",
      icon: Wrench,
      badge: repairs.filter((r) => r.status !== "FIXED").length,
    },
    {
      id: "members",
      label: isAdmin ? "Faculty" : "My Link",
      icon: Users,
      badge: isAdmin ? pendingMembers.length : 0,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-slate-900 pb-20">
      {/* Header */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icon-192.png"
              alt="SEER"
              className="w-10 h-10 rounded-2xl object-cover shrink-0 shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-blue-700 tracking-tight text-sm sm:text-base">
                  SEER
                </span>
                <span className="text-slate-300">|</span>
                <h1 className="font-bold text-slate-900 truncate text-sm sm:text-base">
                  {profile?.schools?.name || "School Hub"}
                </h1>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {profile?.full_name} • {profile?.role}
                {profile?.schools?.active_sy ? ` • SY ${profile.schools.active_sy}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh data"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              title="Sign Out"
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pill Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 pb-2.5 flex gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`relative flex items-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="main-nav-pill"
                    transition={{ type: "spring", stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-blue-700 shadow-sm"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{label}</span>
                {badge > 0 && (
                  <span
                    className={`relative z-10 ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none ${
                      active ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-700"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {tab === "today" && (
          <TodayView
            profile={profile}
            isAdmin={isAdmin}
            memos={memos}
            submissions={submissions}
            cots={cots}
            leaves={leaves}
            repairs={repairs}
            announcements={announcements}
            busy={busy}
            onSendDigest={handleSendDigest}
            onNavigate={setTab}
            onOpenModal={(type) => {
              setEditing(null);
              setModal(type);
            }}
            onCopyMemoGC={copyMemoForGC}
            onUpdateLeaveStatus={updateLeaveStatus}
            onUpdateCotStatus={updateCotStatus}
            onUpdateRepairStatus={updateRepairStatus}
          />
        )}

        {/* CALENDAR TAB */}
        {tab === "calendar" && (
          <CalendarView
            isAdmin={isAdmin}
            memos={memos}
            cots={cots}
            leaves={leaves}
            events={events}
            substitutions={substitutions}
            busy={busy}
            onAddEvent={openAddEventModal}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {/* MEMOS TAB */}
        {tab === "memos" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Memos &amp; Compliance</h2>
                <p className="text-xs text-slate-500">
                  Target everyone, a department, or specific teachers mentioned in a memo.
                </p>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2 flex-wrap">
                  <ActionButton
                    variant="soft"
                    icon={FileSpreadsheet}
                    onClick={() => setMpsOpen(true)}
                    className="px-3.5 py-2 rounded-xl text-xs text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                  >
                    Check MPS (AI)
                  </ActionButton>
                  <ActionButton
                    variant="softBlue"
                    icon={ListChecks}
                    onClick={() => {
                      setEditing(null);
                      setModal("task");
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs"
                  >
                    Assign Task
                  </ActionButton>
                  <ActionButton
                    icon={Plus}
                    onClick={() => {
                      setEditing(null);
                      setModal("memo");
                    }}
                    className="px-4 py-2 rounded-xl text-xs"
                  >
                    Create Memo
                  </ActionButton>
                </div>
              )}
            </div>
            <ComplianceHub
              items={regularMemos}
              submissions={submissions}
              profile={profile}
              isAdmin={isAdmin}
              isTaskMode={false}
              busy={busy}
              expandedMemoId={expandedMemoId}
              setExpandedMemoId={setExpandedMemoId}
              onCreateNew={() => {
                setEditing(null);
                setModal("memo");
              }}
              onAssignTaskFromMemo={openAssignTaskFromMemo}
              onCopyMemoGC={copyMemoForGC}
              onEditMemo={openEditMemo}
              onDeleteMemo={(m) =>
                setConfirmDelete({ table: "memos", id: m.id, label: `"${m.title}"` })
              }
              onUpdateSubmissionStatus={updateSubmissionStatus}
              onRemindPendingSubmission={remindPendingSubmission}
              calendarProps={{
                isAdmin,
                memos,
                cots,
                leaves,
                events,
                substitutions,
                busy,
                onAddEvent: openAddEventModal,
                onDeleteEvent: handleDeleteEvent,
              }}
            />
          </div>
        )}

        {/* ASSIGNED TASKS TAB */}
        {tab === "tasks" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Assigned Teacher Tasks</h2>
                <p className="text-xs text-slate-500">
                  Direct task assignments with checkboxes, optional memo references, and instant
                  Messenger alerts.
                </p>
              </div>
              {isAdmin && (
                <ActionButton
                  icon={ListChecks}
                  onClick={() => {
                    setEditing(null);
                    setTaskForm({
                      linked_memo_id: "",
                      title: "",
                      reference_no: "",
                      description: "",
                      due_date: todayManila(),
                      teacher_ids: [],
                      notify_messenger: true,
                    });
                    setModal("task");
                  }}
                  className="px-4 py-2 rounded-xl text-xs bg-violet-700 hover:bg-violet-800"
                >
                  Assign Task to Teacher
                </ActionButton>
              )}
            </div>
            <ComplianceHub
              items={assignedTasks}
              submissions={submissions}
              profile={profile}
              isAdmin={isAdmin}
              isTaskMode={true}
              busy={busy}
              expandedMemoId={expandedMemoId}
              setExpandedMemoId={setExpandedMemoId}
              onCreateNew={() => {
                setEditing(null);
                setModal("task");
              }}
              onAssignTaskFromMemo={openAssignTaskFromMemo}
              onCopyMemoGC={copyMemoForGC}
              onEditMemo={openEditMemo}
              onDeleteMemo={(m) =>
                setConfirmDelete({ table: "memos", id: m.id, label: `"${m.title}"` })
              }
              onUpdateSubmissionStatus={updateSubmissionStatus}
              onRemindPendingSubmission={remindPendingSubmission}
              calendarProps={{
                isAdmin,
                memos,
                cots,
                leaves,
                events,
                substitutions,
                busy,
                onAddEvent: openAddEventModal,
                onDeleteEvent: handleDeleteEvent,
              }}
            />
          </div>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {tab === "announcements" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">School Notices</h2>
                <p className="text-xs text-slate-500">
                  Post official updates and optionally broadcast them straight to Messenger.
                </p>
              </div>
              {isAdmin && (
                <ActionButton
                  icon={Plus}
                  onClick={() => {
                    setEditing(null);
                    setModal("announcement");
                  }}
                  className="px-4 py-2 rounded-xl text-xs"
                >
                  Post Notice
                </ActionButton>
              )}
            </div>

            {announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No notices yet"
                description="Share faculty meetings, events, and urgent advisories here."
              />
            ) : (
              <div className="grid md:grid-cols-2 gap-3.5">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-2.5 shadow-xs hover:shadow-md transition ${
                      a.pinned
                        ? "border-blue-200 border-l-4 border-l-blue-600"
                        : "border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {a.pinned && <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        <h3 className="font-bold text-slate-900 text-sm truncate">{a.title}</h3>
                      </div>
                      <StatusBadge value={a.category} />
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                      {a.body}
                    </p>
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Avatar name={a.profiles?.full_name || "SH"} size="xs" />
                        <span className="truncate">
                          {a.profiles?.full_name || "School Head"} •{" "}
                          {new Date(a.created_at).toLocaleDateString("en-PH", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `[SEER] ${a.category}: ${a.title}\n\n${a.body}`
                            );
                            notify("success", "Copied notice for Messenger GC!");
                          }}
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 font-semibold px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              disabled={Boolean(busy[`pin_${a.id}`])}
                              onClick={() => togglePinAnnouncement(a)}
                              title={a.pinned ? "Unpin" : "Pin to Today"}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                a.pinned
                                  ? "text-blue-700 bg-blue-50"
                                  : "text-slate-500 hover:text-blue-700 hover:bg-blue-50"
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openEditAnnouncement(a)}
                              title="Edit"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  table: "announcements",
                                  id: a.id,
                                  label: `notice "${a.title}"`,
                                })
                              }
                              title="Delete"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COT SCHEDULE TAB */}
        {tab === "cot" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">COT Schedule</h2>
                <p className="text-xs text-slate-500">
                  Observation slots with automatic overlap flags &amp; instant Messenger alerts.
                </p>
              </div>
              <ActionButton
                icon={Plus}
                onClick={() => {
                  setEditing(null);
                  setModal("cot");
                }}
                className="px-4 py-2 rounded-xl text-xs"
              >
                Request COT Slot
              </ActionButton>
            </div>

            {cots.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No COT schedules yet"
                description="Teachers can request a slot here or by messaging SEER Bot."
              />
            ) : (
              <div className="grid md:grid-cols-2 gap-3.5">
                {cots.map((c) => {
                  const d = formatDateShort(c.scheduled_date);
                  const conflict =
                    c.status !== "CANCELLED" &&
                    cotSlotCounts[`${c.scheduled_date}|${c.period_time}`] > 1;
                  const canModify = isAdmin || c.teacher_id === profile?.id;

                  return (
                    <div
                      key={c.id}
                      className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition flex flex-col gap-3 border-l-4 ${
                        conflict
                          ? "border-amber-300 border-l-amber-500 bg-amber-50/20"
                          : c.status === "CONFIRMED"
                          ? "border-slate-200/80 border-l-emerald-500"
                          : c.status === "CANCELLED"
                          ? "border-slate-200/80 border-l-rose-400 opacity-75"
                          : c.status === "REQUESTED"
                          ? "border-slate-200/80 border-l-amber-400"
                          : "border-slate-200/80 border-l-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-13 h-13 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[10px] font-extrabold text-blue-700 leading-none">
                            {d.month}
                          </span>
                          <span className="text-xl font-extrabold text-slate-900 leading-tight">
                            {d.day}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {c.profiles?.full_name || "Teacher"}
                            </p>
                            <StatusBadge value={c.status} className="ml-auto" />
                          </div>
                          <p className="text-xs font-medium text-slate-700">{c.subject_grade}</p>
                          <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {c.period_time}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {c.room || "Room TBD"}
                            </span>
                            <span>{c.quarter}</span>
                          </div>
                          {conflict && (
                            <p className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3 h-3" /> Time slot overlap detected
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                        <div className="flex items-center gap-1">
                          {canModify && (
                            <>
                              <button
                                onClick={() => openEditCot(c)}
                                title="Edit COT"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {c.status !== "CANCELLED" && c.status !== "COMPLETED" && (
                                <ActionButton
                                  variant="soft"
                                  icon={Ban}
                                  loading={Boolean(busy[`cot_${c.id}_CANCELLED`])}
                                  onClick={() => updateCotStatus(c, "CANCELLED")}
                                  title="Cancel COT"
                                  className="px-2 py-1 rounded-lg text-[11px] text-rose-700 hover:bg-rose-50"
                                >
                                  Cancel
                                </ActionButton>
                              )}
                              <button
                                onClick={() =>
                                  setConfirmDelete({
                                    table: "cot_schedules",
                                    id: c.id,
                                    label: `COT for ${c.profiles?.full_name || "Teacher"} (${c.scheduled_date})`,
                                  })
                                }
                                title="Delete COT"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isAdmin && c.status === "REQUESTED" && (
                            <>
                              <ActionButton
                                variant="success"
                                loading={Boolean(busy[`cot_${c.id}_CONFIRMED`])}
                                disabled={Boolean(busy[`cot_${c.id}_RESCHEDULED`])}
                                loadingText="Confirming..."
                                onClick={() => updateCotStatus(c, "CONFIRMED")}
                                className="px-3 py-1.5 rounded-xl text-xs"
                              >
                                Confirm
                              </ActionButton>
                              <ActionButton
                                variant="warning"
                                loading={Boolean(busy[`cot_${c.id}_RESCHEDULED`])}
                                disabled={Boolean(busy[`cot_${c.id}_CONFIRMED`])}
                                loadingText="Updating..."
                                onClick={() => updateCotStatus(c, "RESCHEDULED")}
                                className="px-3 py-1.5 rounded-xl text-xs"
                              >
                                Reschedule
                              </ActionButton>
                            </>
                          )}
                          {isAdmin && c.status === "CONFIRMED" && (
                            <ActionButton
                              variant="dark"
                              loading={Boolean(busy[`cot_${c.id}_COMPLETED`])}
                              loadingText="Saving..."
                              onClick={() => updateCotStatus(c, "COMPLETED")}
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Mark Done
                            </ActionButton>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LEAVE BOARD & CLASS COVERAGE TAB */}
        {tab === "leave" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Leave Board &amp; Class Coverage
                </h2>
                <p className="text-xs text-slate-500">
                  Assign substitute teachers per period and alert them automatically on Messenger.
                </p>
              </div>
              <ActionButton
                icon={Plus}
                onClick={() => {
                  setEditing(null);
                  setModal("leave");
                }}
                className="px-4 py-2 rounded-xl text-xs"
              >
                File Leave
              </ActionButton>
            </div>

            {onLeaveToday.length > 0 && (
              <div className="bg-gradient-to-r from-rose-50 to-orange-50 border border-rose-200 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-rose-800 uppercase tracking-wider">
                  On Leave Today • {formatDate(today)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {onLeaveToday.map((l) => (
                    <div
                      key={l.id}
                      className="bg-white border border-rose-200/80 rounded-xl px-3 py-2 flex items-center gap-2 shadow-xs"
                    >
                      <Avatar name={l.profiles?.full_name || "T"} size="sm" />
                      <div className="text-xs">
                        <p className="font-bold text-slate-900">
                          {l.profiles?.full_name}{" "}
                          <span className="text-rose-700 font-semibold">({l.leave_type})</span>
                        </p>
                        {l.coverage_note && (
                          <p className="text-[11px] text-slate-500">{l.coverage_note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leaves.length === 0 ? (
              <EmptyState
                icon={UserX}
                title="No leave filings yet"
                description="Teachers can file leave here or by texting SEER Bot in Messenger."
              />
            ) : (
              <div className="grid md:grid-cols-2 gap-3.5">
                {leaves.map((l) => {
                  const isToday = l.start_date <= today && l.end_date >= today;
                  const canModify = isAdmin || l.teacher_id === profile?.id;
                  const leaveSubs = substitutions.filter((s) => s.leave_id === l.id);

                  return (
                    <div
                      key={l.id}
                      className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition space-y-3 border-l-4 ${
                        isToday
                          ? "border-rose-200 border-l-rose-500"
                          : l.status === "ACKNOWLEDGED"
                          ? "border-slate-200/80 border-l-emerald-500"
                          : "border-slate-200/80 border-l-amber-400"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Avatar name={l.profiles?.full_name || "T"} size="md" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {l.profiles?.full_name || "Teacher"}
                            </p>
                            {isToday && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                                TODAY
                              </span>
                            )}
                            <StatusBadge value={l.status} className="ml-auto" />
                          </div>
                          <p className="text-xs font-semibold text-slate-700">
                            {l.leave_type} • {formatDate(l.start_date)}
                            {l.end_date !== l.start_date ? ` → ${formatDate(l.end_date)}` : ""}
                          </p>
                          {(l.coverage_note || l.reason) && (
                            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl px-2.5 py-1.5">
                              {l.coverage_note || l.reason}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Assigned Class Substitutions */}
                      {leaveSubs.length > 0 && (
                        <div className="bg-teal-50/70 border border-teal-200/70 rounded-xl p-2.5 space-y-1.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Assigned Coverage ({leaveSubs.length})
                          </p>
                          {leaveSubs.map((s) => (
                            <div
                              key={s.id}
                              className="bg-white rounded-lg px-2.5 py-1.5 border border-teal-100 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-slate-800 truncate">
                                  {s.substitute?.full_name || "Substitute"} • {s.period_time}
                                </p>
                                <p className="text-slate-500 truncate">
                                  {s.subject_grade}
                                  {s.room ? ` (${s.room})` : ""}
                                  {s.instructions ? ` — ${s.instructions}` : ""}
                                </p>
                              </div>
                              {isAdmin && (
                                <div className="flex items-center gap-1 shrink-0">
                                  {s.substitute?.messenger_psid && (
                                    <ActionButton
                                      variant="softBlue"
                                      icon={Send}
                                      loading={Boolean(busy[`resub_${s.id}`])}
                                      onClick={() => handleResendSubstitutionAlert(s)}
                                      title="Resend Messenger alert"
                                      className="p-1 rounded-md"
                                    />
                                  )}
                                  <button
                                    onClick={() =>
                                      setConfirmDelete({
                                        table: "class_substitutions",
                                        id: s.id,
                                        label: `coverage (${s.period_time})`,
                                      })
                                    }
                                    className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Remove coverage"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                        <div className="flex items-center gap-1">
                          {isAdmin && (
                            <button
                              onClick={() => openPlanCoverageModal(l)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 px-2.5 py-1 rounded-lg cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" /> Plan Coverage
                            </button>
                          )}
                          {canModify && (
                            <>
                              <button
                                onClick={() => openEditLeave(l)}
                                title="Edit leave"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  setConfirmDelete({
                                    table: "leave_requests",
                                    id: l.id,
                                    label: `leave filing (${l.start_date})`,
                                  })
                                }
                                title="Delete leave"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>

                        {isAdmin && l.status === "FILED" && (
                          <div className="flex items-center gap-1.5">
                            <ActionButton
                              variant="primary"
                              loading={Boolean(busy[`leave_${l.id}_ACKNOWLEDGED`])}
                              disabled={Boolean(busy[`leave_${l.id}_RETURNED`])}
                              loadingText="Acknowledging..."
                              onClick={() => updateLeaveStatus(l, "ACKNOWLEDGED")}
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Acknowledge
                            </ActionButton>
                            <ActionButton
                              variant="danger"
                              loading={Boolean(busy[`leave_${l.id}_RETURNED`])}
                              disabled={Boolean(busy[`leave_${l.id}_ACKNOWLEDGED`])}
                              loadingText="Returning..."
                              onClick={() => updateLeaveStatus(l, "RETURNED")}
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Return
                            </ActionButton>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* REPAIRS TAB */}
        {tab === "repairs" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Facility &amp; Repairs</h2>
                <p className="text-xs text-slate-500">
                  Track repair tickets reported here or with a photo via SEER Bot.
                </p>
              </div>
              <ActionButton
                icon={Plus}
                onClick={() => {
                  setEditing(null);
                  setModal("repair");
                }}
                className="px-4 py-2 rounded-xl text-xs"
              >
                Report Repair
              </ActionButton>
            </div>

            {repairs.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title="No repair tickets"
                description="Send a photo + room number to SEER Bot or file a ticket right here."
              />
            ) : (
              <div className="grid md:grid-cols-2 gap-3.5">
                {repairs.map((r) => (
                  <div
                    key={r.id}
                    className={`bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3 border-l-4 ${
                      r.status === "FIXED"
                        ? "border-slate-200/80 border-l-emerald-500"
                        : r.urgency === "URGENT"
                        ? "border-rose-200 border-l-rose-500"
                        : "border-slate-200/80 border-l-blue-500"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                          <MapPin className="w-3 h-3 text-slate-500" /> {r.room}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge value={r.urgency} />
                          <StatusBadge value={r.status} />
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-slate-800">{r.description}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={r.profiles?.full_name || "T"} size="xs" />
                          Reported by {r.profiles?.full_name || "Teacher"}
                        </span>
                        {r.photo_url && (
                          <a
                            href={r.photo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                          >
                            Photo <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1">
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEditRepair(r)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  table: "repair_tickets",
                                  id: r.id,
                                  label: `repair ticket (${r.room})`,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      {isAdmin && r.status !== "FIXED" && (
                        <div className="flex items-center gap-1.5">
                          {r.status === "REPORTED" && (
                            <ActionButton
                              variant="primary"
                              loading={Boolean(busy[`repair_${r.id}_ONGOING`])}
                              disabled={Boolean(busy[`repair_${r.id}_FIXED`])}
                              loadingText="Starting..."
                              onClick={() => updateRepairStatus(r, "ONGOING")}
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Start
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="success"
                            loading={Boolean(busy[`repair_${r.id}_FIXED`])}
                            disabled={Boolean(busy[`repair_${r.id}_ONGOING`])}
                            loadingText="Saving..."
                            onClick={() => updateRepairStatus(r, "FIXED")}
                            className="px-3 py-1.5 rounded-xl text-xs"
                          >
                            Mark Fixed
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MEMBERS / JOIN CODE / LINK CODE TAB */}
        {tab === "members" && (
          <div className="space-y-5 animate-fade-in">
            {/* Faculty Sub-Tab Switcher */}
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setFacultySubTab("roster")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  facultySubTab === "roster"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Faculty Roster
              </button>
              <button
                type="button"
                onClick={() => setFacultySubTab("schedule")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  facultySubTab === "schedule"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Master Schedule
              </button>
            </div>

            {facultySubTab === "schedule" && (
              <MasterScheduleTab
                members={approvedMembers}
                schedules={schedules}
                schoolSettings={profile?.schools?.settings || {}}
                isAdmin={isAdmin}
                onSaveSchoolSettings={handleSaveSchoolSettings}
                onEditTeacherSchedule={(teacher) => setScheduleTeacher(teacher)}
              />
            )}

            {facultySubTab === "roster" && (
              <>
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Your Messenger Bot Connection</h3>
                  {profile?.messenger_psid ? (
                    <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                      Connected to SEER Bot — try texting{" "}
                      <code className="bg-emerald-50 px-1 rounded">my tasks</code>,{" "}
                      <code className="bg-emerald-50 px-1 rounded">my cot</code>,{" "}
                      <code className="bg-emerald-50 px-1 rounded">my leave</code>, or{" "}
                      <code className="bg-emerald-50 px-1 rounded">my cover</code>.
                    </p>
                  ) : (
                    <p className="text-xs text-slate-600 mt-0.5">
                      Message <strong>SEER Bot</strong> in Messenger with{" "}
                      <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono font-semibold text-blue-700">
                        LINKCODE {profile?.messenger_link_code || "------"}
                      </code>
                    </p>
                  )}
                </div>
              </div>
              {!profile?.messenger_psid && (
                <div className="flex items-center gap-2 shrink-0">
                  {profile?.messenger_link_code ? (
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(`LINKCODE ${profile.messenger_link_code}`);
                        notify("success", "Copied LINKCODE command!");
                      }}
                      className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy LINKCODE
                    </button>
                  ) : (
                    <ActionButton
                      variant="dark"
                      loading={Boolean(busy.myLinkCode)}
                      loadingText="Generating..."
                      onClick={() =>
                        updateMember(
                          "myLinkCode",
                          profile.id,
                          { messenger_link_code: generateLinkCode() },
                          "Link Code generated!"
                        )
                      }
                      className="px-3.5 py-2 rounded-xl text-xs"
                    >
                      Generate Code
                    </ActionButton>
                  )}
                </div>
              )}
            </div>

            {/* Own Teaching Schedule Upload Card */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">My Teaching Schedule</h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {schedules.filter((s) => s.teacher_id === profile?.id).length} period(s) saved.
                    Upload your class program (image, PDF, or CSV) so AI can auto-fill your COT
                    slots and help find free periods for substitutes.
                  </p>
                </div>
              </div>
              <ActionButton
                variant="softBlue"
                icon={Upload}
                onClick={() => setScheduleTeacher(profile)}
                className="px-3.5 py-2 rounded-xl text-xs shrink-0"
              >
                Upload / Edit Schedule
              </ActionButton>
            </div>

            {isAdmin && (
              <>
                <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 rounded-3xl p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                      School Join Code
                    </p>
                    <p className="text-3xl font-extrabold font-mono tracking-wider mt-1">
                      {profile?.schools?.join_code}
                    </p>
                    <p className="text-xs text-blue-100/90 mt-1">
                      Share this code so teachers can join {profile?.schools?.name} from sign-up.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(profile?.schools?.join_code || "");
                      notify("success", "School Join Code copied!");
                    }}
                    className="inline-flex items-center gap-1.5 bg-white text-indigo-800 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm shrink-0 hover:bg-blue-50 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" /> Copy Join Code
                  </button>
                </div>

                {pendingMembers.length > 0 && (
                  <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-amber-900">
                      Pending Member Approvals ({pendingMembers.length})
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {pendingMembers.map((m) => (
                        <div
                          key={m.id}
                          className="bg-white border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar name={m.full_name} size="md" />
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-slate-900 truncate">
                                {m.full_name}
                              </p>
                              <p className="text-xs text-slate-500">{m.department || "General"}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <ActionButton
                              variant="success"
                              disabled={Boolean(busy[`disapprove_${m.id}`])}
                              loading={Boolean(busy[`approve_${m.id}`])}
                              loadingText="Approving..."
                              onClick={() =>
                                withBusy(`approve_${m.id}`, async () => {
                                  const { error } = await supabase
                                    .from("profiles")
                                    .update({
                                      approved: true,
                                      messenger_link_code: m.messenger_psid
                                        ? null
                                        : m.messenger_link_code || generateLinkCode(),
                                    })
                                    .eq("id", m.id);
                                  if (error) return notify("error", error.message);
                                  if (m.messenger_psid) {
                                    await sendMessengerAlert({
                                      action: "notify_approved",
                                      teacher_id: m.id,
                                    });
                                  }
                                  notify(
                                    "success",
                                    m.messenger_psid
                                      ? `${m.full_name} approved & notified on Messenger!`
                                      : `${m.full_name} approved!`
                                  );
                                  await loadData();
                                })
                              }
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Approve
                            </ActionButton>
                            <ActionButton
                              variant="danger"
                              disabled={Boolean(busy[`approve_${m.id}`])}
                              loading={Boolean(busy[`disapprove_${m.id}`])}
                              loadingText="Removing..."
                              onClick={() =>
                                withBusy(`disapprove_${m.id}`, async () => {
                                  const res = await sendMessengerAlert({
                                    action: "disapprove_member",
                                    teacher_id: m.id,
                                  });
                                  if (!res?.ok) {
                                    return notify(
                                      "error",
                                      res?.data?.error || "Failed to disapprove member."
                                    );
                                  }
                                  notify(
                                    "success",
                                    res?.data?.notified
                                      ? `${m.full_name} disapproved & notified on Messenger.`
                                      : `${m.full_name} disapproved & removed.`
                                  );
                                  await loadData();
                                })
                              }
                              className="px-3 py-1.5 rounded-xl text-xs"
                            >
                              Disapprove
                            </ActionButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 px-1">
                    Faculty Directory ({members.length})
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <Avatar name={m.full_name} size="md" />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-slate-900 truncate">
                              {m.full_name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {m.department || "General Faculty"}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              <StatusBadge value={m.role} />
                              {m.messenger_psid ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3" /> Bot Linked
                                </span>
                              ) : m.messenger_link_code ? (
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(
                                      `LINKCODE ${m.messenger_link_code}`
                                    );
                                    notify("success", `Copied LINKCODE ${m.messenger_link_code}`);
                                  }}
                                  className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full hover:bg-blue-100 cursor-pointer"
                                >
                                  {m.messenger_link_code}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setScheduleTeacher(m)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 px-2 py-1 rounded-lg cursor-pointer"
                              title="Upload or view teacher schedule"
                            >
                              <Upload className="w-3 h-3" /> Schedule (
                              {schedules.filter((s) => s.teacher_id === m.id).length})
                            </button>
                            {!m.messenger_psid && (
                              <ActionButton
                                variant="soft"
                                loading={Boolean(busy[`code_${m.id}`])}
                                loadingText="..."
                                onClick={() =>
                                  updateMember(
                                    `code_${m.id}`,
                                    m.id,
                                    { messenger_link_code: generateLinkCode() },
                                    `Generated link code for ${m.full_name}`
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg text-[11px]"
                              >
                                New Code
                              </ActionButton>
                            )}
                          </div>
                          {m.id !== profile.id && (
                            <select
                              disabled={Boolean(busy[`role_${m.id}`])}
                              value={m.role}
                              onChange={(e) =>
                                updateMember(
                                  `role_${m.id}`,
                                  m.id,
                                  { role: e.target.value },
                                  `Updated ${m.full_name} to ${e.target.value}`
                                )
                              }
                              className="border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold bg-slate-50 text-slate-700 disabled:opacity-50"
                            >
                              <option value="TEACHER">TEACHER</option>
                              <option value="DEPT_HEAD">DEPT_HEAD</option>
                              <option value="ADMIN">ADMIN</option>
                            </select>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
              </>
            )}
          </div>
        )}
      </main>

      {/* ===== MODALS ===== */}

      {/* Confirm Delete Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        title="Confirm Delete"
        subtitle="This action permanently removes the record from SEER."
        onClose={() => !busy.confirmDelete && setConfirmDelete(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Are you sure you want to delete{" "}
            <strong className="text-slate-900">{confirmDelete?.label}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button
              disabled={Boolean(busy.confirmDelete)}
              onClick={() => setConfirmDelete(null)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <ActionButton
              variant="danger"
              loading={Boolean(busy.confirmDelete)}
              loadingText="Deleting..."
              onClick={executeDelete}
              className="px-4 py-2 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white border-0"
            >
              Yes, Delete
            </ActionButton>
          </div>
        </div>
      </Modal>

      {/* Create / Edit Memo Modal */}
      <Modal
        open={modal === "memo"}
        title={editing?.type === "memo" ? "Edit Memo" : "Create Memo / Compliance Item"}
        subtitle={
          editing?.type === "memo"
            ? "Update memo details and deadline."
            : "Pick a template (with or without a deadline) and assign to everyone, a department, or specific teachers."
        }
        onClose={() => !busy.createMemo && closeModal()}
      >
        <form onSubmit={handleCreateOrEditMemo} className="space-y-3.5 text-sm">
          {editing?.type !== "memo" && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Memo Template
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MEMO_TEMPLATES.map((tpl) => {
                  const active = memoForm.template_id === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyMemoTemplate(tpl)}
                      className={`text-left px-2.5 py-2 rounded-xl border text-[11px] leading-tight transition cursor-pointer ${
                        active
                          ? "bg-blue-50 border-blue-500 text-blue-900 font-bold shadow-xs"
                          : "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-slate-50 font-semibold"
                      }`}
                    >
                      <span className="block truncate">{tpl.label}</span>
                      <span className="block text-[9.5px] font-medium text-slate-500 mt-0.5 truncate">
                        {tpl.requiresDeadline ? "With deadline" : "No deadline"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              placeholder={
                MEMO_TEMPLATES.find((t) => t.id === memoForm.template_id)?.titlePlaceholder ||
                "e.g., Monthly SF2 Report"
              }
              value={memoForm.title}
              onChange={(e) => setMemoForm({ ...memoForm, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference No. (optional)
              </label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="DM No. 124"
                value={memoForm.reference_no}
                onChange={(e) => setMemoForm({ ...memoForm, reference_no: e.target.value })}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  {MEMO_TEMPLATES.find((t) => t.id === memoForm.template_id)?.dateLabel ||
                    "Due Date"}
                </label>
                <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(memoForm.has_deadline)}
                    onChange={(e) =>
                      setMemoForm({
                        ...memoForm,
                        has_deadline: e.target.checked,
                        due_date: e.target.checked ? memoForm.due_date || todayManila() : "",
                      })
                    }
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Required
                </label>
              </div>
              {memoForm.has_deadline ? (
                <input
                  type="date"
                  required
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                  value={memoForm.due_date}
                  onChange={(e) => setMemoForm({ ...memoForm, due_date: e.target.value })}
                />
              ) : (
                <div className="w-full border border-dashed border-slate-300 bg-slate-50 rounded-xl px-3 py-2 text-xs text-slate-500 font-medium">
                  No deadline (For Info)
                </div>
              )}
            </div>
          </div>

          {editing?.type !== "memo" && (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">Assign Memo To</label>
                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {[
                    { id: "ALL", label: "All Teachers" },
                    { id: "DEPARTMENT", label: "Department" },
                    { id: "TEACHERS", label: "Specific" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMemoForm({ ...memoForm, assign_mode: opt.id })}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        memoForm.assign_mode === opt.id
                          ? "bg-white text-blue-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {memoForm.assign_mode === "DEPARTMENT" && (
                <input
                  required
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs"
                  placeholder="Department name (e.g., Araling Panlipunan)"
                  value={memoForm.assigned_department}
                  onChange={(e) =>
                    setMemoForm({ ...memoForm, assigned_department: e.target.value })
                  }
                />
              )}

              {memoForm.assign_mode === "TEACHERS" && (
                <TeacherMultiSelect
                  teachers={approvedMembers}
                  selectedIds={memoForm.teacher_ids}
                  onChange={(ids) => setMemoForm({ ...memoForm, teacher_ids: ids })}
                  label="Teachers Mentioned in Memo"
                />
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Details / Instructions
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="Submission link, format notes, etc."
              value={memoForm.description}
              onChange={(e) => setMemoForm({ ...memoForm, description: e.target.value })}
            />
          </div>

          {editing?.type !== "memo" && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-blue-50/70 border border-blue-100 px-3 py-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={memoForm.notify_messenger}
                onChange={(e) => setMemoForm({ ...memoForm, notify_messenger: e.target.checked })}
                className="rounded border-slate-300 text-blue-700"
              />
              <span>Notify assigned teachers on Messenger immediately</span>
            </label>
          )}

          <ActionButton
            type="submit"
            loading={Boolean(busy.createMemo)}
            loadingText={editing?.type === "memo" ? "Updating..." : "Saving & notifying..."}
            className="w-full py-2.5 rounded-xl text-sm"
          >
            {editing?.type === "memo" ? "Update Memo" : "Save Memo"}
          </ActionButton>
        </form>
      </Modal>

      {/* Assign / Edit Task Modal */}
      <Modal
        open={modal === "task"}
        title={editing?.type === "task" ? "Edit Assigned Task" : "Assign Task to Teacher"}
        subtitle={
          editing?.type === "task"
            ? "Update task details and deadline."
            : "Check specific teachers, link an optional memo, and alert them on Messenger."
        }
        onClose={() => !busy.createTask && closeModal()}
      >
        <form onSubmit={handleAssignOrEditTask} className="space-y-3.5 text-sm">
          {editing?.type !== "task" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link to Memo (optional)
              </label>
              <select
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-xs"
                value={taskForm.linked_memo_id}
                onChange={(e) => {
                  const picked = regularMemos.find((m) => m.id === e.target.value);
                  setTaskForm({
                    ...taskForm,
                    linked_memo_id: e.target.value,
                    reference_no: picked
                      ? picked.reference_no || picked.title
                      : taskForm.reference_no,
                    due_date: picked ? picked.due_date : taskForm.due_date,
                  });
                }}
              >
                <option value="">— No linked memo (standalone task) —</option>
                {regularMemos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                    {m.reference_no ? ` (${m.reference_no})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Prepare Grade 10 MPS summary"
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reference (optional)
              </label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="DM No. 124 / Memo"
                value={taskForm.reference_no}
                onChange={(e) => setTaskForm({ ...taskForm, reference_no: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={taskForm.due_date}
                onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
              />
            </div>
          </div>

          {editing?.type !== "task" && (
            <TeacherMultiSelect
              teachers={approvedMembers}
              selectedIds={taskForm.teacher_ids}
              onChange={(ids) => setTaskForm({ ...taskForm, teacher_ids: ids })}
              label="Assign To (Check Teachers)"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Instructions / Notes (optional)
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="Specific deliverables, link, or notes..."
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            />
          </div>

          {editing?.type !== "task" && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-violet-50 border border-violet-100 px-3 py-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={taskForm.notify_messenger}
                onChange={(e) => setTaskForm({ ...taskForm, notify_messenger: e.target.checked })}
                className="rounded border-slate-300 text-violet-700"
              />
              <span>Notify checked teachers on Messenger immediately</span>
            </label>
          )}

          <ActionButton
            type="submit"
            loading={Boolean(busy.createTask)}
            loadingText={editing?.type === "task" ? "Updating..." : "Assigning & notifying..."}
            className="w-full py-2.5 rounded-xl text-sm bg-violet-700 hover:bg-violet-800"
          >
            {editing?.type === "task" ? "Update Task" : "Assign Task & Notify"}
          </ActionButton>
        </form>
      </Modal>

      {/* Add Calendar Event Modal */}
      <Modal
        open={modal === "event"}
        title="Add School Calendar Event"
        subtitle="Exams, faculty meetings, school activities, or local holidays."
        onClose={() => !busy.createEvent && closeModal()}
      >
        <form onSubmit={handleCreateEvent} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Event Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Q3 Periodical Exam"
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={eventForm.event_date}
                onChange={(e) => setEventForm({ ...eventForm, event_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                value={eventForm.category}
                onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
              >
                <option value="ACTIVITY">School Activity</option>
                <option value="EXAM">Exam</option>
                <option value="MEETING">Meeting</option>
                <option value="HOLIDAY">Local Holiday</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Time (optional)
              </label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., 1:00 PM"
                value={eventForm.event_time}
                onChange={(e) => setEventForm({ ...eventForm, event_time: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Location (optional)
              </label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., Covered Court"
                value={eventForm.location}
                onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              value={eventForm.notes}
              onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
            />
          </div>
          <ActionButton
            type="submit"
            loading={Boolean(busy.createEvent)}
            loadingText="Saving..."
            className="w-full py-2.5 rounded-xl text-sm"
          >
            Add to Calendar
          </ActionButton>
        </form>
      </Modal>

      {/* Plan Class Substitution / Coverage Modal */}
      <Modal
        open={modal === "sub"}
        title={`Plan Coverage for ${subForm.absent_name}`}
        subtitle="Pick a substitute teacher for an affected period and alert them on Messenger."
        onClose={() => !busy.createSub && closeModal()}
      >
        <form onSubmit={handleAssignSubstitution} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={subForm.sub_date}
                onChange={(e) => setSubForm({ ...subForm, sub_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Period</label>
              <select
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                value={subForm.period_time}
                onChange={(e) => setSubForm({ ...subForm, period_time: e.target.value })}
              >
                {schoolPeriods.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Class / Subject
              </label>
              <input
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., Grade 10 AP"
                value={subForm.subject_grade}
                onChange={(e) => setSubForm({ ...subForm, subject_grade: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room</label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., Room 204"
                value={subForm.room}
                onChange={(e) => setSubForm({ ...subForm, room: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Substitute Teacher
            </label>
            <select
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-xs"
              value={subForm.substitute_teacher_id}
              onChange={(e) => setSubForm({ ...subForm, substitute_teacher_id: e.target.value })}
            >
              <option value="">— Select teacher (free periods sorted first) —</option>
              {approvedMembers
                .filter((m) => m.id !== subForm.absent_teacher_id)
                .map((m) => ({
                  member: m,
                  avail: getSubstituteAvailability(m.id, subForm.sub_date, subForm.period_time),
                }))
                .sort((a, b) => a.avail.rank - b.avail.rank || a.member.full_name.localeCompare(b.member.full_name))
                .map(({ member: m, avail }) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} {m.department ? `(${m.department})` : ""}
                    {avail.tag}
                    {m.messenger_psid ? " • Bot" : ""}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lesson Instructions / Seatwork Note
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Answer Activity 3 on page 42; collect outputs at end of period."
              value={subForm.instructions}
              onChange={(e) => setSubForm({ ...subForm, instructions: e.target.value })}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 bg-teal-50 border border-teal-100 px-3 py-2.5 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={subForm.notify_messenger}
              onChange={(e) => setSubForm({ ...subForm, notify_messenger: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>Send immediate Messenger alert with room, time &amp; instructions</span>
          </label>

          <ActionButton
            type="submit"
            loading={Boolean(busy.createSub)}
            loadingText="Assigning & notifying..."
            className="w-full py-2.5 rounded-xl text-sm bg-teal-700 hover:bg-teal-800"
          >
            Assign Coverage
          </ActionButton>
        </form>
      </Modal>

      {/* Post / Edit Announcement Modal */}
      <Modal
        open={modal === "announcement"}
        title={editing?.type === "announcement" ? "Edit School Notice" : "Post School Notice"}
        subtitle="Pin important notices or broadcast to Messenger-linked teachers."
        onClose={() => !busy.createAnnouncement && closeModal()}
      >
        <form onSubmit={handleCreateOrEditAnnouncement} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Faculty Meeting on Friday"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
              value={annForm.category}
              onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
            >
              <option value="GENERAL">GENERAL</option>
              <option value="URGENT">URGENT</option>
              <option value="MEETING">MEETING</option>
              <option value="EVENT">EVENT</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
            <textarea
              required
              rows={4}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="Write your notice details..."
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={annForm.pinned}
              onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
            />
            Pin to the Today dashboard
          </label>
          {editing?.type !== "announcement" && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-blue-50/70 border border-blue-100 px-3 py-2.5 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={annForm.broadcast}
                onChange={(e) => setAnnForm({ ...annForm, broadcast: e.target.checked })}
              />
              Also broadcast via Messenger to linked teachers
            </label>
          )}
          <ActionButton
            type="submit"
            loading={Boolean(busy.createAnnouncement)}
            loadingText="Saving..."
            className="w-full py-2.5 rounded-xl text-sm"
          >
            {editing?.type === "announcement" ? "Update Notice" : "Post Notice"}
          </ActionButton>
        </form>
      </Modal>

      {/* Request / Edit COT Modal */}
      <Modal
        open={modal === "cot"}
        title={editing?.type === "cot" ? "Edit COT Schedule" : "Request COT Observation Slot"}
        subtitle="Your school head will confirm or suggest another schedule."
        onClose={() => !busy.createCot && closeModal()}
      >
        <form onSubmit={handleCreateOrEditCot} className="space-y-3.5 text-sm">
          {(() => {
            const myClasses = schedules.filter(
              (s) => s.teacher_id === profile?.id && !s.is_vacant
            );
            if (myClasses.length === 0) return null;
            return (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-indigo-700 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Quick-pick from your saved schedule
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {myClasses.map((cl, i) => (
                    <button
                      key={cl.id || i}
                      type="button"
                      onClick={() =>
                        setCotForm((prev) => ({
                          ...prev,
                          period_time: cl.period_time || prev.period_time,
                          subject_grade: cl.subject_grade || prev.subject_grade,
                          room: cl.room || prev.room,
                        }))
                      }
                      className="text-[10px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-2 py-1 rounded-lg cursor-pointer"
                    >
                      {cl.day_of_week} {cl.period_time} • {cl.subject_grade}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={cotForm.scheduled_date}
                onChange={(e) => setCotForm({ ...cotForm, scheduled_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Period</label>
              <select
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                value={cotForm.period_time}
                onChange={(e) => setCotForm({ ...cotForm, period_time: e.target.value })}
              >
                {schoolPeriods.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subject &amp; Grade Level
            </label>
            <input
              required
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Grade 10 Araling Panlipunan"
              value={cotForm.subject_grade}
              onChange={(e) => setCotForm({ ...cotForm, subject_grade: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room</label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., Room 204"
                value={cotForm.room}
                onChange={(e) => setCotForm({ ...cotForm, room: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quarter</label>
              <input
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={cotForm.quarter}
                onChange={(e) => setCotForm({ ...cotForm, quarter: e.target.value })}
              />
            </div>
          </div>
          <ActionButton
            type="submit"
            loading={Boolean(busy.createCot)}
            loadingText="Saving..."
            className="w-full py-2.5 rounded-xl text-sm"
          >
            {editing?.type === "cot" ? "Update COT" : "Submit COT Request"}
          </ActionButton>
        </form>
      </Modal>

      {/* File / Edit Leave Modal */}
      <Modal
        open={modal === "leave"}
        title={editing?.type === "leave" ? "Edit Leave Filing" : "File Leave Request"}
        subtitle="Leave details stay inside SEER and are not included in Messenger alerts."
        onClose={() => !busy.createLeave && closeModal()}
      >
        <form onSubmit={handleCreateOrEditLeave} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Leave Type</label>
            <select
              className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
              value={leaveForm.leave_type}
              onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
            >
              {schoolLeaveTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Class Coverage Note
            </label>
            <input
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Activities left with co-teacher / adviser"
              value={leaveForm.coverage_note}
              onChange={(e) => setLeaveForm({ ...leaveForm, coverage_note: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason (private to you &amp; School Head)
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="Optional note"
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
            />
          </div>
          <ActionButton
            type="submit"
            loading={Boolean(busy.createLeave)}
            loadingText="Saving..."
            className="w-full py-2.5 rounded-xl text-sm"
          >
            {editing?.type === "leave" ? "Update Leave" : "Submit Leave Filing"}
          </ActionButton>
        </form>
      </Modal>

      {/* Report / Edit Repair Modal */}
      <Modal
        open={modal === "repair"}
        title={editing?.type === "repair" ? "Edit Repair Ticket" : "Report Facility Repair"}
        subtitle="Log a broken classroom item or equipment issue."
        onClose={() => !busy.createRepair && closeModal()}
      >
        <form onSubmit={handleCreateOrEditRepair} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room / Area</label>
              <input
                required
                className="w-full border border-slate-300 rounded-xl px-3 py-2"
                placeholder="e.g., Room 204"
                value={repairForm.room}
                onChange={(e) => setRepairForm({ ...repairForm, room: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Urgency</label>
              <select
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                value={repairForm.urgency}
                onChange={(e) => setRepairForm({ ...repairForm, urgency: e.target.value })}
              >
                <option value="LOW">LOW</option>
                <option value="NORMAL">NORMAL</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={3}
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="e.g., Wall fan not spinning"
              value={repairForm.description}
              onChange={(e) => setRepairForm({ ...repairForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Photo URL (optional)
            </label>
            <input
              className="w-full border border-slate-300 rounded-xl px-3 py-2"
              placeholder="https://..."
              value={repairForm.photo_url}
              onChange={(e) => setRepairForm({ ...repairForm, photo_url: e.target.value })}
            />
          </div>
          <ActionButton
            type="submit"
            loading={Boolean(busy.createRepair)}
            loadingText="Saving..."
            className="w-full py-2.5 rounded-xl text-sm"
          >
            {editing?.type === "repair" ? "Update Ticket" : "Submit Ticket"}
          </ActionButton>
        </form>
      </Modal>

      <ScheduleModal
        key={scheduleTeacher?.id || "none"}
        open={Boolean(scheduleTeacher)}
        teacher={scheduleTeacher}
        existingEntries={schedules.filter((s) => s.teacher_id === scheduleTeacher?.id)}
        accessToken={session?.access_token}
        onClose={() => setScheduleTeacher(null)}
        onSaveEntries={handleSaveSchedule}
      />

      <MpsModal
        open={mpsOpen}
        accessToken={session?.access_token}
        onClose={() => setMpsOpen(false)}
        onCreateMemoFromMps={handleCreateMemoFromMps}
        onCreateTaskFromMps={handleCreateTaskFromMps}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
