import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { Calendar, ClipboardList, UserX, Wrench, Bell, LogOut, Copy } from "lucide-react";

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState("today");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [memos, setMemos] = useState([]);
  const [cots, setCots] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [repairs, setRepairs] = useState([]);

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    loadData();
  }, [session]);

  async function loadData() {
    const { data: prof } = await supabase
      .from("profiles")
      .select("*, schools(name, join_code)")
      .eq("id", session.user.id)
      .single();
    setProfile(prof);

    const [m, c, l, r] = await Promise.all([
      supabase.from("memos").select("*").order("due_date"),
      supabase.from("cot_schedules").select("*, profiles(full_name)").order("scheduled_date"),
      supabase.from("leave_requests").select("*, profiles(full_name)").order("start_date", { ascending: false }),
      supabase.from("repair_tickets").select("*, profiles(full_name)").order("created_at", { ascending: false }),
    ]);

    setMemos(m.data || []);
    setCots(c.data || []);
    setLeaves(l.data || []);
    setRepairs(r.data || []);
  }

  async function handleLogin(e) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
  }

  async function updateCotStatus(cot, status) {
    await supabase.from("cot_schedules").update({ status }).eq("id", cot.id);
    if (profile?.role === "ADMIN") {
      await fetch("/api/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          teacher_id: cot.teacher_id,
          template_name: "cot_schedule_update_v2",
          params: [
            profile.schools?.name || "School",
            cot.profiles?.full_name || "Teacher",
            cot.scheduled_date,
            cot.period_time,
            status,
          ],
        }),
      });
    }
    loadData();
  }

  async function updateLeaveStatus(leave, status) {
    await supabase.from("leave_requests").update({ status }).eq("id", leave.id);
    if (profile?.role === "ADMIN") {
      await fetch("/api/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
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
        }),
      });
    }
    loadData();
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-2xl shadow space-y-4">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-blue-700">SEER</h1>
            <p className="text-sm font-semibold text-slate-800">Smart Eskwela Event &amp; Reminder</p>
            <p className="text-xs text-slate-500">School ops, memos, COT schedules &amp; leave tracking—all in sync.</p>
          </div>
          <input
            className="w-full border rounded-lg p-2.5"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="w-full border rounded-lg p-2.5"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 rounded-lg font-medium">
            Sign In
          </button>
        </form>
      </div>
    );
  }

  const onLeaveToday = leaves.filter((l) => l.start_date <= today && l.end_date >= today);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-blue-700">SEER</span>
            <span className="text-slate-300">|</span>
            <h1 className="font-semibold">{profile?.schools?.name || "School Hub"}</h1>
          </div>
          <p className="text-xs text-slate-500">
            {profile?.full_name} • {profile?.role}
          </p>
        </div>
        <button onClick={() => supabase.auth.signOut()} className="text-slate-500 hover:text-slate-900">
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      <nav className="bg-white border-b px-4 flex gap-2 overflow-x-auto">
        {[
          { id: "today", label: "Today", icon: Bell },
          { id: "memos", label: "Memos", icon: ClipboardList },
          { id: "cot", label: "COT Schedule", icon: Calendar },
          { id: "leave", label: "Leave Board", icon: UserX },
          { id: "repairs", label: "Repairs", icon: Wrench },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 py-3 px-3 text-sm font-medium border-b-2 ${
              tab === id ? "border-blue-700 text-blue-700" : "border-transparent text-slate-500"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </nav>

      <main className="max-w-4xl mx-auto p-4 space-y-4">
        {tab === "today" && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border">
              <p className="text-xs text-slate-500">On Leave Today</p>
              <p className="text-2xl font-bold">{onLeaveToday.length}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border">
              <p className="text-xs text-slate-500">COT Requests</p>
              <p className="text-2xl font-bold">{cots.filter((c) => c.status === "REQUESTED").length}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border">
              <p className="text-xs text-slate-500">Active Memos</p>
              <p className="text-2xl font-bold">{memos.length}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border">
              <p className="text-xs text-slate-500">Open Repairs</p>
              <p className="text-2xl font-bold">{repairs.filter((r) => r.status !== "FIXED").length}</p>
            </div>
          </div>
        )}

        {tab === "memos" &&
          memos.map((m) => (
            <div key={m.id} className="bg-white p-4 rounded-xl border flex items-center justify-between">
              <div>
                <p className="font-semibold">{m.title}</p>
                <p className="text-xs text-slate-500">Due: {m.due_date}</p>
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(`[SEER] REMINDER: ${m.title}\nDue: ${m.due_date}`)}
                className="flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg"
              >
                <Copy className="w-3.5 h-3.5" /> Copy for GC
              </button>
            </div>
          ))}

        {tab === "cot" &&
          cots.map((c) => (
            <div
              key={c.id}
              className="bg-white p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="font-semibold">
                  {c.profiles?.full_name} — {c.subject_grade}
                </p>
                <p className="text-xs text-slate-500">
                  {c.scheduled_date} • {c.period_time} • {c.room || "Room TBD"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded bg-slate-100 font-medium">{c.status}</span>
                {profile?.role === "ADMIN" && c.status === "REQUESTED" && (
                  <>
                    <button
                      onClick={() => updateCotStatus(c, "CONFIRMED")}
                      className="text-xs bg-green-600 text-white px-3 py-1 rounded"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => updateCotStatus(c, "RESCHEDULED")}
                      className="text-xs bg-amber-500 text-white px-3 py-1 rounded"
                    >
                      Reschedule
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

        {tab === "leave" &&
          leaves.map((l) => (
            <div
              key={l.id}
              className="bg-white p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="font-semibold">
                  {l.profiles?.full_name} ({l.leave_type})
                </p>
                <p className="text-xs text-slate-500">
                  {l.start_date} to {l.end_date} • {l.coverage_note || "No coverage note"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-1 rounded bg-slate-100 font-medium">{l.status}</span>
                {profile?.role === "ADMIN" && l.status === "FILED" && (
                  <button
                    onClick={() => updateLeaveStatus(l, "ACKNOWLEDGED")}
                    className="text-xs bg-blue-700 text-white px-3 py-1 rounded"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}

        {tab === "repairs" &&
          repairs.map((r) => (
            <div key={r.id} className="bg-white p-4 rounded-xl border flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {r.room}: {r.description}
                </p>
                <p className="text-xs text-slate-500">
                  Reported by {r.profiles?.full_name || "Teacher"} • {r.status}
                </p>
              </div>
              {r.photo_url && (
                <a href={r.photo_url} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline">
                  View photo
                </a>
              )}
            </div>
          ))}
      </main>
    </div>
  );
}
