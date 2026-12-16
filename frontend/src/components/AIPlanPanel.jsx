import { useState } from "react";
import { aiApi } from "../api/client";

export default function AIPlanPanel({ currency, onApply, busy, canApply }) {
  const [description, setDescription] = useState("");
  const [suggestion, setSuggestion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generate(event) {
    event.preventDefault();
    setLoading(true); setError(""); setSuggestion(null);
    try {
      const result = await aiApi.plan(description);
      setSuggestion(result);
    } catch (err) {
      setError(err.message || "We couldn't prepare a suggestion. You can still create your own envelope plan.");
    } finally { setLoading(false); }
  }

  return (
    <section className="rounded-3xl border border-emerald-900/10 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime-100 text-lg">✦</div><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">PERSONALISED STARTING POINT</p><h2 className="mt-2 text-lg font-semibold text-slate-950">Get help shaping your plan</h2><p className="mt-1 text-sm leading-6 text-slate-500">Describe what your allowance needs to cover. The assistant suggests envelope shares; you stay in control.</p></div></div>
      <form onSubmit={generate} className="mt-5">
        <label htmlFor="ai-plan-description" className="mb-2 block text-xs font-semibold text-slate-600">What does a normal week or month look like?</label>
        <textarea id="ai-plan-description" required minLength={8} maxLength={700} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="I stay on campus, buy lunch most days, take transport home at weekends, and need to set aside money for data and course materials." className="min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6" />
        {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
        <button disabled={loading || busy || description.trim().length < 8} className="mt-3 rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{loading ? "Preparing suggestion…" : "Suggest an envelope plan"}</button>
      </form>
      {suggestion && <div className="mt-5 rounded-2xl bg-emerald-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-emerald-950">Suggested allocation</p><span className="rounded-full bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">{suggestion.fallback_used ? "Smart default" : "AI suggestion"}</span></div>
        <div className="mt-3 space-y-2">{suggestion.envelopes.map((item) => <div key={item.name} className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-700">{item.name} <span className="text-xs text-slate-400">· {item.release_rule === "daily" ? "daily" : "lump"}</span></span><strong className="tabular-nums text-slate-900">{item.share_percent}%</strong></div>)}</div>
        <p className="mt-3 text-xs leading-5 text-slate-500">{suggestion.fallback_used ? "The AI service is unavailable right now, so this is a ready-to-edit default plan." : "This is a starting point, not a financial instruction. Review the amounts before applying it."}</p>
        {canApply ? <button disabled={busy} onClick={() => onApply(suggestion.envelopes)} className="mt-4 w-full rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Use this plan</button> : <p className="mt-4 text-xs font-semibold text-amber-800">Your plan is locked after the first allowance is added. You can still use this as a guide.</p>}
      </div>}
    </section>
  );
}
