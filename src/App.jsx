import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import {
  Bell,
  ClipboardList,
  Calendar,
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
} from "lucide-react";
import AuthView from "./components/AuthView";
import TodayView from "./components/TodayView";
import {
  StatusBadge,
  DuePill,
  EmptyState,
  Modal,
  Toast,
  formatDate,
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

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("today");
  const [toast, setToast] = useState(null);

  const [memos, setMemos] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [cots, setCots] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [members, setMembers] = useState([]);

  // Modals
  const [modal, setModal] = useState(null); // memo | announcement | cot | leave | repair
  const [selectedMemo, setSelectedMemo] = useState(null);

  // Forms
  const [memoForm, setMemoForm] = useState({
    title: "",
    reference_no: "",
    description: "",
    due_date: todayManila(),
    assigned_department: "ALL",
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

  const isAdmin = profile?.role === "ADMIN";
  const today = todayManila();
  const schoolPeriods = profile?.schools?.settings?.cot_periods || DEFAULT_PERIODS;
  const schoolLeaveTypes = profile?.schools?.settings?.leave_types || DEFAULT_LEAVE_TYPES;

  function notify(type, message) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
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

      const [m, s, a, c, l, r, mem] = await Promise.all([
        supabase.from("memos").select("*").order("due_date"),
        supabase.from("memo_submissions").select("*, profiles(full_name, department, messenger_psid)"),
        supabase.from("announcements").select("*, profiles(full_name)").order("pinned", { ascending: false }).order("created_at", { ascending: false }),
        supabase.from("cot_schedules").select("*, profiles(full_name, department)").order("scheduled_date"),
        supabase.from("leave_requests").select("*, profiles(full_name, department)").order("start_date", { ascending: false }),
        supabase.from("repair_tickets").select("*, profiles(full_name)").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").order("approved", { ascending: true }).order("full_name"),
      ]);

      setMemos(m.data || []);
      setSubmissions(s.data || []);
      setAnnouncements(a.data || []);
      setCots(c.data || []);
      setLeaves(l.data || []);
      setRepairs(r.data || []);
      setMembers(mem.data || []);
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
        return false;
      }
      return data.ok !== false;
    } catch (err) {
      console.warn("Messenger notify error:", err);
      return false;
    }
  }

  function copyMemoForGC(memo) {
    const subs = submissions.filter((s) => s.memo_id === memo.id);
    const pendingNames = subs
      .filter((s) => s.status !== "SUBMITTED")
      .map((s) => s.profiles?.full_name)
      .filter(Boolean);

    const namesBlock =
      subs.length === 0
        ? ""
        : pendingNames.length > 0
        ? `\n\nPending:\n${pendingNames.map((n) => `• ${n}`).join("\n")}`
        : "\n\nEveryone has submitted. Thank you!";

    const text = `[SEER] REMINDER: ${memo.title}${
      memo.reference_no ? ` (${memo.reference_no})` : ""
    }\nDue Date: ${formatDate(memo.due_date)}${namesBlock}`;
    navigator.clipboard.writeText(text);
    notify("success", "Copied memo reminder for Messenger GC!");
  }

  // ===== FORM SUBMISSIONS =====

  async function handleCreateMemo(e) {
    e.preventDefault();
    try {
      const { data: created, error } = await supabase
        .from("memos")
        .insert({
          school_id: profile.school_id,
          created_by: profile.id,
          title: memoForm.title.trim(),
          reference_no: memoForm.reference_no.trim() || null,
          description: memoForm.description.trim() || null,
          due_date: memoForm.due_date,
          assigned_department: memoForm.assigned_department || "ALL",
        })
        .select()
        .single();

      if (error) throw error;

      // Auto-create submission tracking rows for approved teachers
      const targets = members.filter(
        (m) =>
          m.approved &&
          (memoForm.assigned_department === "ALL" ||
            (m.department || "").toLowerCase() === memoForm.assigned_department.toLowerCase())
      );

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
      if (memoForm.notify_messenger && isAdmin) {
        const res = await fetch("/api/notify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            action: "broadcast_memo",
            title: memoForm.title.trim(),
            due_date: memoForm.due_date,
            assigned_department: memoForm.assigned_department || "ALL",
          }),
        });
        const data = await res.json();
        if (res.ok) {
          messengerMsg = ` Sent to ${data.sent || 0} linked Messenger account(s).`;
        }
      }

      setMemoForm({
        title: "",
        reference_no: "",
        description: "",
        due_date: todayManila(),
        assigned_department: "ALL",
        notify_messenger: true,
      });
      setModal(null);
      notify("success", `Memo created with ${targets.length} teacher tracking rows.${messengerMsg}`);
      loadData();
    } catch (err) {
      notify("error", err.message);
    }
  }

  async function handleCreateAnnouncement(e) {
    e.preventDefault();
    try {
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
        const res = await fetch("/api/notify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            action: "broadcast_announcement",
            title: annForm.title.trim(),
            body: annForm.body.trim(),
          }),
        });
        const data = await res.json();
        if (res.ok) {
          broadcastMsg = ` Sent to ${data.sent || 0} linked Messenger account(s).`;
        }
      }

      setAnnForm({ title: "", body: "", category: "GENERAL", pinned: false, broadcast: false });
      setModal(null);
      notify("success", `Announcement posted!${broadcastMsg}`);
      loadData();
    } catch (err) {
      notify("error", err.message);
    }
  }

  async function handleCreateCot(e) {
    e.preventDefault();
    try {
      const { error } = await supabase.from("cot_schedules").insert({
        school_id: profile.school_id,
        teacher_id: profile.id,
        quarter: cotForm.quarter.trim(),
        scheduled_date: cotForm.scheduled_date,
        period_time: cotForm.period_time,
        subject_grade: cotForm.subject_grade.trim(),
        room: cotForm.room.trim() || null,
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
      setModal(null);
      notify("success", "COT schedule request submitted!");
      loadData();
    } catch (err) {
      notify("error", err.message);
    }
  }

  async function handleCreateLeave(e) {
    e.preventDefault();
    try {
      const endDate = leaveForm.end_date >= leaveForm.start_date ? leaveForm.end_date : leaveForm.start_date;
      const { error } = await supabase.from("leave_requests").insert({
        school_id: profile.school_id,
        teacher_id: profile.id,
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.start_date,
        end_date: endDate,
        coverage_note: leaveForm.coverage_note.trim() || null,
        reason: leaveForm.reason.trim() || null,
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
      setModal(null);
      notify("success", "Leave request filed!");
      loadData();
    } catch (err) {
      notify("error", err.message);
    }
  }

  async function handleCreateRepair(e) {
    e.preventDefault();
    try {
      const { error } = await supabase.from("repair_tickets").insert({
        school_id: profile.school_id,
        reported_by: profile.id,
        room: repairForm.room.trim(),
        description: repairForm.description.trim(),
        urgency: repairForm.urgency,
        photo_url: repairForm.photo_url.trim() || null,
        status: "REPORTED",
      });
      if (error) throw error;
      setRepairForm({ room: "", description: "", urgency: "NORMAL", photo_url: "" });
      setModal(null);
      notify("success", "Repair ticket logged!");
      loadData();
    } catch (err) {
      notify("error", err.message);
    }
  }

  // ===== STATUS ACTIONS =====

  async function updateCotStatus(cot, status) {
    const { error } = await supabase.from("cot_schedules").update({ status }).eq("id", cot.id);
    if (error) return notify("error", error.message);

    if (isAdmin) {
      const ok = await sendMessengerAlert({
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
    loadData();
  }

  async function updateLeaveStatus(leave, status) {
    const { error } = await supabase.from("leave_requests").update({ status }).eq("id", leave.id);
    if (error) return notify("error", error.message);

    if (isAdmin) {
      const ok = await sendMessengerAlert({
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
        ok ? `Leave marked ${status} & teacher notified on Messenger.` : `Leave marked ${status}.`
      );
    }
    loadData();
  }

  async function updateSubmissionStatus(sub, status) {
    const { error } = await supabase
      .from("memo_submissions")
      .update({
        status,
        submitted_at: status === "SUBMITTED" ? new Date().toISOString() : null,
      })
      .eq("id", sub.id);
    if (error) return notify("error", error.message);
    notify("success", `Submission marked ${status}.`);
    loadData();
  }

  async function remindPendingSubmission(memo, sub) {
    const ok = await sendMessengerAlert({
      teacher_id: sub.teacher_id,
      template_name: "memo_deadline_reminder_v2",
      params: [
        profile.schools?.name || "School",
        sub.profiles?.full_name || "Teacher",
        memo.title,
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
      loadData();
    } else {
      notify("info", "Teacher isn't linked to Messenger yet (or template send failed).");
    }
  }

  async function updateRepairStatus(repair, status) {
    const { error } = await supabase.from("repair_tickets").update({ status }).eq("id", repair.id);
    if (error) return notify("error", error.message);
    notify("success", `Repair ticket moved to ${status}.`);
    loadData();
  }

  async function updateMember(memberId, patch, msg) {
    const { error } = await supabase.from("profiles").update(patch).eq("id", memberId);
    if (error) return notify("error", error.message);
    notify("success", msg);
    loadData();
  }

  // ===== RENDER GUARDS =====

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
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
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Waiting for Approval</h1>
          <p className="text-sm text-slate-600">
            Your account for <strong>{profile.schools?.name}</strong> is pending School Head approval.
          </p>
          <button
            onClick={() => supabase.auth.signOut()}
            className="text-sm font-semibold text-blue-700 hover:underline pt-2"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Conflict detector for COT slots (same date + same period_time)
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
    { id: "memos", label: "Memos", icon: ClipboardList, badge: memos.length },
    { id: "announcements", label: "Announcements", icon: Megaphone },
    {
      id: "cot",
      label: "COT Schedule",
      icon: Calendar,
      badge: cots.filter((c) => c.status === "REQUESTED").length,
    },
    {
      id: "leave",
      label: "Leave Board",
      icon: UserX,
      badge: onLeaveToday.length,
    },
    {
      id: "repairs",
      label: "Repairs",
      icon: Wrench,
      badge: repairs.filter((r) => r.status !== "FIXED").length,
    },
    {
      id: "members",
      label: isAdmin ? "Members" : "My Link",
      icon: Users,
      badge: isAdmin ? pendingMembers.length : 0,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-700 text-white font-extrabold flex items-center justify-center text-sm shrink-0 shadow-sm">
              S
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-blue-700 tracking-tight">SEER</span>
                <span className="text-slate-300">|</span>
                <h1 className="font-bold text-slate-900 truncate">
                  {profile?.schools?.name || "School Hub"}
                </h1>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {profile?.full_name} • {profile?.role}
                {profile?.schools?.active_sy ? ` • SY ${profile.schools.active_sy}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadData}
              title="Refresh"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto no-scrollbar">
          {tabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 py-2.5 px-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition ${
                tab === id
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {badge > 0 && (
                <span
                  className={`ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    tab === id ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {tab === "today" && (
          <TodayView
            memos={memos}
            submissions={submissions}
            cots={cots}
            leaves={leaves}
            repairs={repairs}
            announcements={announcements}
            onNavigate={setTab}
            onCopyMemoGC={copyMemoForGC}
          />
        )}

        {/* MEMOS TAB */}
        {tab === "memos" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Memos &amp; Compliance Tracker</h2>
                <p className="text-xs text-slate-500">
                  Track division/school deadlines, teacher submissions, and send Messenger reminders.
                </p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => setModal("memo")}
                  className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
                >
                  <Plus className="w-4 h-4" /> Create Memo
                </button>
              )}
            </div>

            {memos.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No memos yet"
                description={
                  isAdmin
                    ? "Create your first memo to start tracking teacher submissions automatically."
                    : "Your school head hasn't posted any memos yet."
                }
                action={
                  isAdmin && (
                    <button
                      onClick={() => setModal("memo")}
                      className="text-sm font-semibold text-blue-700 hover:underline"
                    >
                      + Create your first memo
                    </button>
                  )
                }
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Memo / Report</th>
                        <th className="px-4 py-3 font-semibold">Department</th>
                        <th className="px-4 py-3 font-semibold">Due Date</th>
                        <th className="px-4 py-3 font-semibold">Submissions</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {memos.map((m) => {
                        const subs = submissions.filter((s) => s.memo_id === m.id);
                        const done = subs.filter((s) => s.status === "SUBMITTED").length;
                        const pct = subs.length > 0 ? Math.round((done / subs.length) * 100) : 0;
                        const mySub = subs.find((s) => s.teacher_id === profile?.id);

                        return (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">{m.title}</p>
                              {m.reference_no && (
                                <p className="text-[11px] text-slate-500">{m.reference_no}</p>
                              )}
                              {m.description && (
                                <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs line-clamp-1">
                                  {m.description}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-600">{m.assigned_department || "ALL"}</td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex flex-col gap-1">
                                <span className="font-medium text-slate-800">{formatDate(m.due_date)}</span>
                                <DuePill dueDate={m.due_date} />
                              </div>
                            </td>
                            <td className="px-4 py-3 min-w-[150px]">
                              <div className="flex items-center justify-between text-[11px] mb-1">
                                <span className="text-slate-600">
                                  {done} / {subs.length}
                                </span>
                                <span className="font-bold text-slate-800">{pct}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct === 100 ? "bg-emerald-500" : "bg-blue-600"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              {isAdmin && subs.length > 0 && (
                                <button
                                  onClick={() =>
                                    setSelectedMemo(selectedMemo?.id === m.id ? null : m)
                                  }
                                  className="text-[11px] font-semibold text-blue-700 hover:underline mt-1"
                                >
                                  {selectedMemo?.id === m.id ? "Hide checklist" : "View checklist"}
                                </button>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                              {!isAdmin && mySub && mySub.status !== "SUBMITTED" && (
                                <button
                                  onClick={() => updateSubmissionStatus(mySub, "SUBMITTED")}
                                  className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                                >
                                  <Check className="w-3.5 h-3.5" /> Mark Done
                                </button>
                              )}
                              {!isAdmin && mySub?.status === "SUBMITTED" && (
                                <StatusBadge value="SUBMITTED" />
                              )}
                              <button
                                onClick={() => copyMemoForGC(m)}
                                className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg font-medium"
                              >
                                <Copy className="w-3.5 h-3.5" /> Copy GC
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Expanded Submission Checklist for Admin */}
                {isAdmin && selectedMemo && (
                  <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-2">
                    <p className="text-xs font-bold text-slate-700">
                      Checklist: {selectedMemo.title}
                    </p>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {submissions
                        .filter((s) => s.memo_id === selectedMemo.id)
                        .map((sub) => (
                          <div
                            key={sub.id}
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 truncate">
                                {sub.profiles?.full_name || "Teacher"}
                              </p>
                              <StatusBadge value={sub.status} className="mt-0.5" />
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {sub.status !== "SUBMITTED" ? (
                                <>
                                  <button
                                    onClick={() => updateSubmissionStatus(sub, "SUBMITTED")}
                                    className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold"
                                  >
                                    Done
                                  </button>
                                  {sub.profiles?.messenger_psid && (
                                    <button
                                      onClick={() => remindPendingSubmission(selectedMemo, sub)}
                                      title="Send Messenger reminder"
                                      className="p-1.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100"
                                    >
                                      <Send className="w-3 h-3" />
                                    </button>
                                  )}
                                </>
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ANNOUNCEMENTS TAB */}
        {tab === "announcements" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">School Announcements</h2>
                <p className="text-xs text-slate-500">
                  Post official updates and optionally broadcast them straight to Messenger.
                </p>
              </div>
              {isAdmin && (
                <button
                  onClick={() => setModal("announcement")}
                  className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
                >
                  <Plus className="w-4 h-4" /> Post Announcement
                </button>
              )}
            </div>

            {announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                description="Share faculty meetings, events, and urgent advisories here."
              />
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className={`bg-white rounded-2xl border p-4 space-y-2 ${
                      a.pinned ? "border-blue-300 ring-1 ring-blue-100" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {a.pinned && <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        <h3 className="font-bold text-slate-900 text-sm truncate">{a.title}</h3>
                      </div>
                      <StatusBadge value={a.category} />
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line">{a.body}</p>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {a.profiles?.full_name || "School Head"} •{" "}
                        {new Date(a.created_at).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `[SEER] ${a.category}: ${a.title}\n\n${a.body}`
                          );
                          notify("success", "Copied announcement for Messenger GC!");
                        }}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 font-semibold"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* COT SCHEDULE TAB */}
        {tab === "cot" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">COT Schedule</h2>
                <p className="text-xs text-slate-500">
                  Two-way Classroom Observation scheduling with automatic conflict flags &amp; Messenger updates.
                </p>
              </div>
              <button
                onClick={() => setModal("cot")}
                className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" /> Request COT Slot
              </button>
            </div>

            {cots.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No COT schedules yet"
                description="Teachers can request a slot here or by messaging SEER Bot."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Date &amp; Period</th>
                        <th className="px-4 py-3 font-semibold">Teacher</th>
                        <th className="px-4 py-3 font-semibold">Class &amp; Room</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cots.map((c) => {
                        const conflict =
                          c.status !== "CANCELLED" &&
                          cotSlotCounts[`${c.scheduled_date}|${c.period_time}`] > 1;
                        return (
                          <tr
                            key={c.id}
                            className={conflict ? "bg-amber-50/40" : "hover:bg-slate-50/70"}
                          >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="font-bold text-slate-900">{formatDate(c.scheduled_date)}</p>
                              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                                <span>{c.period_time}</span>
                                {conflict && (
                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                    <AlertTriangle className="w-3 h-3" /> Overlap
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-800">
                                {c.profiles?.full_name || "Teacher"}
                              </p>
                              <p className="text-[11px] text-slate-500">{c.quarter}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800">{c.subject_grade}</p>
                              <p className="text-[11px] text-slate-500">{c.room || "Room TBD"}</p>
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge value={c.status} />
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              {isAdmin && c.status === "REQUESTED" && (
                                <>
                                  <button
                                    onClick={() => updateCotStatus(c, "CONFIRMED")}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    onClick={() => updateCotStatus(c, "RESCHEDULED")}
                                    className="bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                                  >
                                    Reschedule
                                  </button>
                                </>
                              )}
                              {isAdmin && c.status === "CONFIRMED" && (
                                <button
                                  onClick={() => updateCotStatus(c, "COMPLETED")}
                                  className="bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                                >
                                  Mark Done
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LEAVE BOARD TAB */}
        {tab === "leave" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Leave Filing &amp; Daily Board</h2>
                <p className="text-xs text-slate-500">
                  See who is on leave today and review new filings submitted via PWA or Messenger.
                </p>
              </div>
              <button
                onClick={() => setModal("leave")}
                className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" /> File Leave
              </button>
            </div>

            {onLeaveToday.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-bold text-rose-800 uppercase tracking-wide">
                  On Leave Today ({formatDate(today)})
                </p>
                <div className="flex flex-wrap gap-2">
                  {onLeaveToday.map((l) => (
                    <div
                      key={l.id}
                      className="bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-slate-900">{l.profiles?.full_name}</span>
                      <span className="text-rose-700 font-semibold ml-1.5">({l.leave_type})</span>
                      {l.coverage_note && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{l.coverage_note}</p>
                      )}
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
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Teacher</th>
                        <th className="px-4 py-3 font-semibold">Type</th>
                        <th className="px-4 py-3 font-semibold">Dates</th>
                        <th className="px-4 py-3 font-semibold">Coverage / Note</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {leaves.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {l.profiles?.full_name || "Teacher"}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-700">{l.leave_type}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {formatDate(l.start_date)}
                            {l.end_date !== l.start_date ? ` → ${formatDate(l.end_date)}` : ""}
                          </td>
                          <td className="px-4 py-3 text-slate-600 max-w-xs">
                            {l.coverage_note || l.reason || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge value={l.status} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                            {isAdmin && l.status === "FILED" && (
                              <>
                                <button
                                  onClick={() => updateLeaveStatus(l, "ACKNOWLEDGED")}
                                  className="bg-blue-700 hover:bg-blue-800 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                                >
                                  Acknowledge
                                </button>
                                <button
                                  onClick={() => updateLeaveStatus(l, "RETURNED")}
                                  className="bg-slate-100 hover:bg-rose-50 text-rose-700 px-2.5 py-1.5 rounded-lg font-semibold"
                                >
                                  Return
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* REPAIRS TAB */}
        {tab === "repairs" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Facility &amp; Asset Repairs</h2>
                <p className="text-xs text-slate-500">
                  Track repair tickets reported here or with a photo via SEER Bot.
                </p>
              </div>
              <button
                onClick={() => setModal("repair")}
                className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4" /> Report Repair
              </button>
            </div>

            {repairs.length === 0 ? (
              <EmptyState
                icon={Wrench}
                title="No repair tickets"
                description="Send a photo + room number to SEER Bot or file a ticket right here."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Room</th>
                        <th className="px-4 py-3 font-semibold">Issue</th>
                        <th className="px-4 py-3 font-semibold">Urgency</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {repairs.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                            {r.room}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-800 font-medium">{r.description}</p>
                            <p className="text-[11px] text-slate-500">
                              Reported by {r.profiles?.full_name || "Teacher"}
                              {r.photo_url && (
                                <>
                                  {" • "}
                                  <a
                                    href={r.photo_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-blue-700 underline"
                                  >
                                    View photo
                                  </a>
                                </>
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge value={r.urgency} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge value={r.status} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                            {isAdmin && r.status === "REPORTED" && (
                              <button
                                onClick={() => updateRepairStatus(r, "ONGOING")}
                                className="bg-blue-700 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                              >
                                Start
                              </button>
                            )}
                            {isAdmin && r.status !== "FIXED" && (
                              <button
                                onClick={() => updateRepairStatus(r, "FIXED")}
                                className="bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg font-semibold"
                              >
                                Mark Fixed
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MEMBERS / JOIN CODE / LINK CODE TAB */}
        {tab === "members" && (
          <div className="space-y-5">
            {/* Personal Messenger Link Card (All Users) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Your Messenger Bot Connection</h3>
                  {profile?.messenger_psid ? (
                    <p className="text-xs text-emerald-700 font-medium mt-0.5">
                      Connected to SEER Bot — you can file leaves, request COTs, and receive alerts.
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
                      className="inline-flex items-center gap-1.5 bg-blue-700 text-white px-3.5 py-2 rounded-xl text-xs font-semibold"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy LINKCODE
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        updateMember(
                          profile.id,
                          { messenger_link_code: generateLinkCode() },
                          "Link Code generated!"
                        )
                      }
                      className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-3.5 py-2 rounded-xl text-xs font-semibold"
                    >
                      Generate Code
                    </button>
                  )}
                </div>
              )}
            </div>

            {isAdmin && (
              <>
                {/* School Join Code Card */}
                <div className="bg-gradient-to-r from-blue-700 to-indigo-700 rounded-2xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                      School Join Code
                    </p>
                    <p className="text-2xl font-extrabold font-mono tracking-wider mt-1">
                      {profile?.schools?.join_code}
                    </p>
                    <p className="text-xs text-blue-100 mt-1">
                      Share this code so teachers can join {profile?.schools?.name} from the sign-up screen.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(profile?.schools?.join_code || "");
                      notify("success", "School Join Code copied!");
                    }}
                    className="inline-flex items-center gap-1.5 bg-white text-blue-800 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm shrink-0 hover:bg-blue-50"
                  >
                    <Copy className="w-4 h-4" /> Copy Join Code
                  </button>
                </div>

                {/* Pending Approvals */}
                {pendingMembers.length > 0 && (
                  <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-amber-900">
                      Pending Member Approvals ({pendingMembers.length})
                    </h3>
                    <div className="space-y-2">
                      {pendingMembers.map((m) => (
                        <div
                          key={m.id}
                          className="bg-white border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-bold text-sm text-slate-900">{m.full_name}</p>
                            <p className="text-xs text-slate-500">{m.department || "General"}</p>
                          </div>
                          <button
                            onClick={() =>
                              updateMember(
                                m.id,
                                {
                                  approved: true,
                                  messenger_link_code: m.messenger_link_code || generateLinkCode(),
                                },
                                `${m.full_name} approved!`
                              )
                            }
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
                          >
                            Approve
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Full Faculty Roster */}
                <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-900">
                      Faculty Roster ({members.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Name</th>
                          <th className="px-4 py-3 font-semibold">Department</th>
                          <th className="px-4 py-3 font-semibold">Role</th>
                          <th className="px-4 py-3 font-semibold">Messenger Bot</th>
                          <th className="px-4 py-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {members.map((m) => (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {m.full_name}
                              {!m.approved && (
                                <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  PENDING
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-600">{m.department || "—"}</td>
                            <td className="px-4 py-3">
                              <StatusBadge value={m.role} />
                            </td>
                            <td className="px-4 py-3">
                              {m.messenger_psid ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Linked
                                </span>
                              ) : m.messenger_link_code ? (
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(`LINKCODE ${m.messenger_link_code}`);
                                    notify("success", `Copied LINKCODE ${m.messenger_link_code}`);
                                  }}
                                  className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded hover:bg-blue-100"
                                >
                                  {m.messenger_link_code}
                                </button>
                              ) : (
                                <span className="text-slate-400">Not linked</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              {!m.messenger_psid && (
                                <button
                                  onClick={() =>
                                    updateMember(
                                      m.id,
                                      { messenger_link_code: generateLinkCode() },
                                      `Generated link code for ${m.full_name}`
                                    )
                                  }
                                  className="text-slate-600 hover:text-blue-700 bg-slate-100 px-2.5 py-1 rounded-lg font-semibold"
                                >
                                  New Code
                                </button>
                              )}
                              {m.id !== profile.id && (
                                <select
                                  value={m.role}
                                  onChange={(e) =>
                                    updateMember(
                                      m.id,
                                      { role: e.target.value },
                                      `Updated ${m.full_name} to ${e.target.value}`
                                    )
                                  }
                                  className="border border-slate-300 rounded-lg px-2 py-1 text-[11px] bg-white"
                                >
                                  <option value="TEACHER">TEACHER</option>
                                  <option value="DEPT_HEAD">DEPT_HEAD</option>
                                  <option value="ADMIN">ADMIN</option>
                                </select>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>

      {/* ===== MODALS ===== */}

      {/* Create Memo Modal */}
      <Modal
        open={modal === "memo"}
        title="Create Memo / Compliance Item"
        subtitle="Automatically creates tracking rows for every approved teacher."
        onClose={() => setModal(null)}
      >
        <form onSubmit={handleCreateMemo} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., Monthly SF2 Report"
              value={memoForm.title}
              onChange={(e) => setMemoForm({ ...memoForm, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Reference No. (optional)
              </label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="DM No. 124"
                value={memoForm.reference_no}
                onChange={(e) => setMemoForm({ ...memoForm, reference_no: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Due Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={memoForm.due_date}
                onChange={(e) => setMemoForm({ ...memoForm, due_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="ALL (or e.g., Araling Panlipunan)"
              value={memoForm.assigned_department}
              onChange={(e) => setMemoForm({ ...memoForm, assigned_department: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Details / Instructions
            </label>
            <textarea
              rows={3}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Submission link, format notes, etc."
              value={memoForm.description}
              onChange={(e) => setMemoForm({ ...memoForm, description: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={memoForm.notify_messenger}
              onChange={(e) => setMemoForm({ ...memoForm, notify_messenger: e.target.checked })}
            />
            Notify assigned teachers on Messenger immediately (<code>memo_deadline_reminder_v2</code>)
          </label>
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-xl font-semibold">
            Save Memo
          </button>
        </form>
      </Modal>

      {/* Post Announcement Modal */}
      <Modal
        open={modal === "announcement"}
        title="Post Announcement"
        subtitle="Pin important notices or broadcast to Messenger-linked teachers."
        onClose={() => setModal(null)}
      >
        <form onSubmit={handleCreateAnnouncement} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
            <input
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., Faculty Meeting on Friday"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Message</label>
            <textarea
              required
              rows={4}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Write your announcement details..."
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={annForm.pinned}
              onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
            />
            Pin to the Today dashboard
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={annForm.broadcast}
              onChange={(e) => setAnnForm({ ...annForm, broadcast: e.target.checked })}
            />
            Also send via Messenger (`school_announcement_v2`) to linked teachers
          </label>
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-xl font-semibold">
            Post Announcement
          </button>
        </form>
      </Modal>

      {/* Request COT Modal */}
      <Modal
        open={modal === "cot"}
        title="Request COT Observation Slot"
        subtitle="Your school head will confirm or suggest another schedule."
        onClose={() => setModal(null)}
      >
        <form onSubmit={handleCreateCot} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={cotForm.scheduled_date}
                onChange={(e) => setCotForm({ ...cotForm, scheduled_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Period</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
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
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Subject &amp; Grade Level
            </label>
            <input
              required
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., Grade 10 Araling Panlipunan"
              value={cotForm.subject_grade}
              onChange={(e) => setCotForm({ ...cotForm, subject_grade: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Room</label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="e.g., Room 204"
                value={cotForm.room}
                onChange={(e) => setCotForm({ ...cotForm, room: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Quarter</label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={cotForm.quarter}
                onChange={(e) => setCotForm({ ...cotForm, quarter: e.target.value })}
              />
            </div>
          </div>
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-xl font-semibold">
            Submit COT Request
          </button>
        </form>
      </Modal>

      {/* File Leave Modal */}
      <Modal
        open={modal === "leave"}
        title="File Leave Request"
        subtitle="Leave details stay inside SEER and are not included in Messenger alerts."
        onClose={() => setModal(null)}
      >
        <form onSubmit={handleCreateLeave} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Leave Type</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Class Coverage Note
            </label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., Activities left with co-teacher / adviser"
              value={leaveForm.coverage_note}
              onChange={(e) => setLeaveForm({ ...leaveForm, coverage_note: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Reason (private to you &amp; School Head)
            </label>
            <textarea
              rows={2}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Optional note"
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
            />
          </div>
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-xl font-semibold">
            Submit Leave Filing
          </button>
        </form>
      </Modal>

      {/* Report Repair Modal */}
      <Modal
        open={modal === "repair"}
        title="Report Facility Repair"
        subtitle="Log a broken classroom item or equipment issue."
        onClose={() => setModal(null)}
      >
        <form onSubmit={handleCreateRepair} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Room / Area</label>
              <input
                required
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="e.g., Room 204"
                value={repairForm.room}
                onChange={(e) => setRepairForm({ ...repairForm, room: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Urgency</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
            <textarea
              required
              rows={3}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., Wall fan not spinning"
              value={repairForm.description}
              onChange={(e) => setRepairForm({ ...repairForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Photo URL (optional)
            </label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="https://..."
              value={repairForm.photo_url}
              onChange={(e) => setRepairForm({ ...repairForm, photo_url: e.target.value })}
            />
          </div>
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-xl font-semibold">
            Submit Ticket
          </button>
        </form>
      </Modal>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
