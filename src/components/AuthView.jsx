import { useState } from "react";
import { supabase } from "../lib/supabase";
import { School, UserPlus, LogIn } from "lucide-react";

export default function AuthView({ onNotify }) {
  const [mode, setMode] = useState("login"); // login | join | register
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }

      // Sign up with Supabase Auth first
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpErr) throw signUpErr;

      const accessToken = signUpData.session?.access_token;
      if (!accessToken) {
        onNotify(
          "info",
          "Account created! Check your email to confirm, then sign in to finish setup."
        );
        setMode("login");
        return;
      }

      // Create school or join school via serverless API
      const res = await fetch("/api/onboard", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(
          mode === "register"
            ? {
                mode: "register_school",
                full_name: fullName,
                department,
                school_name: schoolName,
                school_code: schoolCode,
                division,
                district,
              }
            : {
                mode: "join_school",
                full_name: fullName,
                department,
                join_code: joinCode,
              }
        ),
      });

      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Onboarding failed");

      onNotify(
        "success",
        mode === "register"
          ? `School registered! Join Code: ${payload.school.join_code}`
          : payload.approved
          ? `Joined ${payload.school_name}!`
          : `Joined ${payload.school_name}. Waiting for School Head approval.`
      );
      window.location.reload();
    } catch (err) {
      onNotify("error", err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden">
        <div className="bg-blue-700 px-6 py-6 text-center text-white">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white/15 border border-white/25 mb-3 font-extrabold text-lg tracking-wider">
            S
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">SEER</h1>
          <p className="text-sm font-medium text-blue-100 mt-0.5">
            Smart Eskwela Event &amp; Reminder
          </p>
          <p className="text-xs text-blue-200 mt-1">
            School ops, memos, COT schedules &amp; leave tracking—all in sync.
          </p>
        </div>

        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
          {[
            { id: "login", label: "Sign In", icon: LogIn },
            { id: "join", label: "Join School", icon: UserPlus },
            { id: "register", label: "New School", icon: School },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition ${
                mode === id
                  ? "border-blue-700 text-blue-700 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          {mode !== "login" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., Maria Santos"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., Araling Panlipunan / English"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
            </>
          )}

          {mode === "join" && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                School Join Code
              </label>
              <input
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase tracking-wider font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                placeholder="e.g., PGINHS-2026"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                required
              />
            </div>
          )}

          {mode === "register" && (
            <div className="space-y-3 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">School Name</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., Pagbilao Grande Island NHS"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    School ID (optional)
                  </label>
                  <input
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="e.g., 301001"
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">District</label>
                  <input
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="e.g., Pagbilao"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Division</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g., Division of Quezon"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              type="email"
              placeholder="you@deped.gov.ph"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            disabled={loading}
            className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold text-sm transition shadow-sm"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Sign In"
              : mode === "join"
              ? "Join School"
              : "Register School & Create Admin"}
          </button>
        </form>
      </div>
    </div>
  );
}
