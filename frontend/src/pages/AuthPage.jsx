import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) await register(email, password, role);
      else await login(email, password);
      navigate("/app", { replace: true });
    } catch (err) {
      setError(err.message || "We couldn't sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-[#f4f6ef] lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-emerald-950 p-12 text-white lg:flex">
        <div className="absolute -right-32 top-24 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -right-12 top-44 h-64 w-64 rounded-full border border-lime-200/20" />
        <BrandMark />
        <div className="relative z-10 max-w-xl pb-10">
          <p className="text-xs font-semibold uppercase tracking-[.24em] text-lime-200">A calmer way to manage money</p>
          <h1 className="mt-6 text-5xl font-semibold leading-[1.08] tracking-tight xl:text-6xl">
            Make your allowance last beyond the first week.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-emerald-100/75">
            Give every naira a place. See what is ready to spend today, and keep the rest of your plan in view.
          </p>
          <div className="mt-10 flex flex-wrap gap-3 text-xs font-medium text-emerald-50/80">
            <span className="rounded-full border border-white/15 px-4 py-2">Daily spending envelopes</span>
            <span className="rounded-full border border-white/15 px-4 py-2">Clear spending history</span>
            <span className="rounded-full border border-white/15 px-4 py-2">Simulated money only</span>
          </div>
        </div>
        <p className="text-xs text-emerald-100/45">Student wellbeing · Ryze Hacks 2026</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-12 lg:hidden"><BrandMark /></div>
          <p className="text-sm font-semibold text-emerald-800">{isRegister ? "GET STARTED" : "WELCOME BACK"}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {isRegister ? "Build a better money habit." : "Your plan is waiting."}
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {isRegister ? "Create your student account. It takes less than a minute." : "Sign in to see what your allowance can do today."}
          </p>

          <form onSubmit={submit} className="mt-9 space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">Email address</label>
              <input id="email" type="email" autoComplete="email" required value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10"
                placeholder="you@example.com" />
            </div>
            {isRegister && <div>
              <label htmlFor="account-role" className="mb-2 block text-sm font-medium text-slate-700">Account type</label>
              <select id="account-role" value={role} onChange={(event) => setRole(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900">
                <option value="student">Student</option>
                <option value="sponsor">Parent / Sponsor</option>
              </select>
            </div>}
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <input id="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={8}
                value={password} onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10"
                placeholder="At least 8 characters" />
            </div>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center rounded-xl bg-emerald-950 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-slate-500">
            {isRegister ? "Already have an account?" : "New to Allowance Autopilot?"}{" "}
            <Link className="font-semibold text-emerald-800 hover:text-emerald-950" to={isRegister ? "/login" : "/register"}>
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <p className="mt-12 text-center text-xs leading-5 text-slate-400">
            This is a hackathon prototype. All wallet balances are simulated.
          </p>
        </div>
      </section>
    </main>
  );
}
