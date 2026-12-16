import { useEffect, useMemo, useState } from "react";
import BrandMark from "../components/BrandMark";
import LoadingState from "../components/LoadingState";
import SponsorAccessPanel from "../components/SponsorAccessPanel";
import AIPlanPanel from "../components/AIPlanPanel";
import TransactionHistoryPanel from "../components/TransactionHistoryPanel";
import { useAuth } from "../context/AuthContext";
import { aiApi, walletApi } from "../api/client";

const starterPlan = [
  { name: "Feeding", share_percent: 40, release_rule: "daily" },
  { name: "Transport", share_percent: 25, release_rule: "daily" },
  { name: "Data & Airtime", share_percent: 15, release_rule: "lump" },
  { name: "Books", share_percent: 10, release_rule: "lump" },
  { name: "Miscellaneous", share_percent: 10, release_rule: "daily" },
];

function currencyDigits(currency) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
}

function formatMoney(minorUnits, currency) {
  const digits = currencyDigits(currency);
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(minorUnits / (10 ** digits));
}

function toMinorUnits(value, currency) {
  const digits = currencyDigits(currency);
  const [wholePart, fractionPart = ""] = String(value).trim().split(".");
  if (!/^\d+$/.test(wholePart || "")) return 0;
  const fraction = (fractionPart + "0".repeat(digits)).slice(0, digits);
  return (Number(wholePart) * (10 ** digits)) + Number(fraction || 0);
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[.2em] text-emerald-800">{eyebrow}</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
      {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
    </div>
  );
}

function WalletSetup({ onCreated, busy, setBusy, setError }) {
  const [period, setPeriod] = useState("monthly");
  const [currency, setCurrency] = useState("NGN");
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await walletApi.create({ period, currency }); await onCreated(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-100 text-xl">◷</div>
      <h2 className="mt-6 text-xl font-semibold text-slate-950">First, set your allowance rhythm.</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">Choose how often you usually receive money. You can start with a weekly or monthly plan.</p>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-slate-700">Funding period</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {["weekly", "monthly"].map((item) => (
              <label key={item} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${period === item ? "border-emerald-800 bg-emerald-50" : "border-slate-200 hover:border-slate-300"}`}>
                <input type="radio" name="period" value={item} checked={period === item} onChange={() => setPeriod(item)} />
                <span><span className="block text-sm font-semibold capitalize text-slate-900">{item}</span><span className="mt-1 block text-xs text-slate-500">{item === "weekly" ? "Plan for the next 7 days" : "Plan for a monthly allowance"}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="currency" className="mb-2 block text-sm font-semibold text-slate-700">Wallet currency</label>
          <select id="currency" value={currency} onChange={(event) => setCurrency(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <option value="NGN">NGN · Nigerian Naira</option>
            <option value="USD">USD · US Dollar</option>
            <option value="GBP">GBP · Pound Sterling</option>
            <option value="EUR">EUR · Euro</option>
          </select>
        </div>
        <button disabled={busy} className="w-full rounded-xl bg-emerald-950 px-5 py-3.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">{busy ? "Creating wallet…" : "Create my wallet"}</button>
      </form>
    </div>
  );
}

function EnvelopeSetup({ onSaved, busy, setBusy, setError }) {
  const [plan, setPlan] = useState(starterPlan);
  const total = useMemo(() => plan.reduce((sum, item) => sum + Number(item.share_percent || 0), 0), [plan]);
  function update(index, key, value) {
    setPlan((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: key === "share_percent" ? value : value } : item));
  }
  async function submit(event) {
    event.preventDefault();
    if (total !== 100) return;
    setBusy(true);
    setError("");
    try { await walletApi.saveEnvelopes(plan.map((item) => ({ ...item, share_percent: Number(item.share_percent) }))); await onSaved(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-emerald-800">YOUR MONEY, WITH A PLAN</p><h2 className="mt-2 text-xl font-semibold text-slate-950">Give every envelope a share.</h2><p className="mt-2 text-sm text-slate-500">Set the percentage for each area. Together, they must add up to 100%.</p></div>
        <div className={`rounded-2xl px-4 py-3 text-right ${total === 100 ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-800"}`}><p className="text-2xl font-semibold tabular-nums">{total}%</p><p className="text-[10px] font-bold uppercase tracking-wider">Allocated</p></div>
      </div>
      <form onSubmit={submit} className="mt-7">
        <div className="space-y-3">
          {plan.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-[1fr_110px_140px] sm:items-end">
              <div><label htmlFor={`envelope-name-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">Envelope name</label><input id={`envelope-name-${index}`} value={item.name} onChange={(event) => update(index, "name", event.target.value)} required maxLength={60} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm" /></div>
              <div><label htmlFor={`envelope-share-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">Share (%)</label><input id={`envelope-share-${index}`} type="number" min="0" max="100" step="1" value={item.share_percent} onChange={(event) => update(index, "share_percent", event.target.value)} required className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm tabular-nums" /></div>
              <div><label htmlFor={`envelope-rule-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">Release style</label><select id={`envelope-rule-${index}`} value={item.release_rule} onChange={(event) => update(index, "release_rule", event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="daily">Daily release</option><option value="lump">All at once</option></select></div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">Daily amounts roll over when you do not spend them.</p>
          <button disabled={busy || total !== 100} className="rounded-xl bg-emerald-950 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-40">{busy ? "Saving plan…" : "Save envelope plan"}</button>
        </div>
      </form>
    </div>
  );
}

function EnvelopeCard({ envelope, currency, onSpend }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div><p className="font-semibold text-slate-900">{envelope.name}</p><p className="mt-1 text-xs text-slate-500">{envelope.release_rule === "daily" ? "Daily release" : "Lump sum"}</p></div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{envelope.share_percent}%</span>
      </div>
      <p className="mt-6 text-2xl font-semibold tracking-tight text-slate-950">{formatMoney(envelope.available_today, currency)}</p>
      <p className="mt-1 text-xs text-slate-500">Available to spend</p>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs"><span className="text-slate-500">Still to be released</span><span className="font-semibold text-slate-700">{formatMoney(envelope.balance, currency)}</span></div>
      <button onClick={() => onSpend(envelope)} className="mt-4 w-full rounded-xl border border-emerald-900/20 px-4 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50">Record a spend</button>
    </article>
  );
}

function SpendDialog({ envelope, currency, onClose, onSubmit, busy }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [override, setOverride] = useState(false);
  const amountMinor = toMinorUnits(amount, currency);
  const overLimit = amountMinor > envelope.available_today;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="spend-title" className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">NEW TRANSACTION</p><h2 id="spend-title" className="mt-2 text-xl font-semibold text-slate-950">Spend from {envelope.name}</h2></div><button onClick={onClose} aria-label="Close spend dialog" className="rounded-full p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
        <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Available now: <strong>{formatMoney(envelope.available_today, currency)}</strong></p>
        <form onSubmit={(event) => { event.preventDefault(); onSubmit({ amount: amountMinor, note, override }); }} className="mt-5 space-y-4">
          <div><label htmlFor="spend-amount" className="mb-2 block text-sm font-semibold text-slate-700">Amount ({currency})</label><input id="spend-amount" type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-lg font-semibold" placeholder="0.00" /></div>
          <div><label htmlFor="spend-note" className="mb-2 block text-sm font-semibold text-slate-700">What was it for?</label><input id="spend-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={180} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm" placeholder="e.g. Lunch" /></div>
          {overLimit && <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><input type="checkbox" checked={override} onChange={(event) => setOverride(event.target.checked)} className="mt-1" /><span><strong>Allow this spend anyway</strong><span className="mt-1 block text-xs leading-5">This goes above today's available amount. The transaction will be marked as an override.</span></span></label>}
          <button disabled={busy || amountMinor <= 0 || (overLimit && !override)} className="w-full rounded-xl bg-emerald-950 px-5 py-3.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-40">{busy ? "Saving spend…" : "Save transaction"}</button>
        </form>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [income, setIncome] = useState("");
  const [incomeNote, setIncomeNote] = useState("Allowance");
  const [spendingEnvelope, setSpendingEnvelope] = useState(null);
  const [forecastGuidance, setForecastGuidance] = useState(null);
  const [guidanceBusy, setGuidanceBusy] = useState(false);

  async function refresh() {
    setError("");
    try {
      const data = await walletApi.dashboard();
      setDashboard(data);
      const forecastData = await walletApi.forecast();
      setForecast(forecastData);
      return true;
    } catch (err) {
      if (err.status === 404 && err.code === "wallet_not_found") {
        setDashboard(null);
        setForecast(null);
      } else setError(err.message || "We couldn't load your wallet.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function withBusy(action, successMessage) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      const refreshed = await refresh();
      if (!refreshed) return false;
      if (successMessage) setNotice(successMessage);
      return true;
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const currency = dashboard?.currency_code || "NGN";
  const setupStage = !dashboard ? "wallet" : dashboard.envelopes.length === 0 ? "envelopes" : "dashboard";

  async function addIncome(event) {
    event.preventDefault();
    const amount = toMinorUnits(income, currency);
    if (amount <= 0) return;
    const saved = await withBusy(() => walletApi.addIncome({ amount, note: incomeNote }), "Allowance allocated across your envelopes.");
    if (saved) setIncome("");
  }

  async function saveSpend(payload) {
    const saved = await withBusy(() => walletApi.spend(spendingEnvelope.id, payload), "Your transaction has been recorded.");
    if (saved) setSpendingEnvelope(null);
  }

  if (loading) return <div className="min-h-screen bg-[#f4f6ef] px-5 py-12"><LoadingState /></div>;

  return (
    <div className="min-h-screen bg-[#f4f6ef]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#f4f6ef]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-7">
          <BrandMark />
          <div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-xs font-semibold text-slate-800">{user?.email}</p><p className="text-[10px] uppercase tracking-wider text-slate-400">Student account</p></div><button onClick={logout} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Sign out</button></div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 sm:py-10">
        {error && <div role="alert" className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error">✕</button></div>}
        {notice && <div role="status" className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</div>}
        <SponsorAccessPanel />

        {setupStage === "wallet" && (
          <><div className="mb-8"><PageHeading eyebrow="LET'S GET YOU STARTED" title="A little structure goes a long way." description="Create your wallet to begin organising your simulated allowance." /></div><WalletSetup onCreated={refresh} busy={busy} setBusy={setBusy} setError={setError} /></>
        )}
        {setupStage === "envelopes" && (
          <><div className="mb-8"><PageHeading eyebrow="STEP 2 OF 2" title="Set up your spending plan." description="Choose where your allowance should go. You can change the percentages before you add your first allowance." /></div><EnvelopeSetup onSaved={refresh} busy={busy} setBusy={setBusy} setError={setError} /></>
        )}
        {setupStage === "dashboard" && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-5">
              <PageHeading eyebrow="YOUR MONEY, IN VIEW" title="Good to see you." description="A clear picture of what is ready to spend and what is still on its way." />
              <button disabled={busy} onClick={() => withBusy(() => walletApi.advanceDay(), "Your simulated day has moved forward. Today's release is ready.")} className="rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-900 disabled:opacity-50">↗ Simulate next day</button>
            </div>

            {!dashboard.plan_locked && <div className="mt-8"><AIPlanPanel currency={currency} busy={busy} canApply onApply={(envelopes) => withBusy(() => walletApi.saveEnvelopes(envelopes), "Your suggested envelope plan has been saved.")} /></div>}

            <section className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
              <div className="overflow-hidden rounded-3xl bg-emerald-950 p-6 text-white shadow-lg shadow-emerald-950/10 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-lime-200">YOUR CURRENT PLAN</p><p className="mt-3 text-2xl font-semibold capitalize">{dashboard.period} allowance</p></div><span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-emerald-100">Simulated wallet</span></div>
                <div className="mt-8 grid gap-6 sm:grid-cols-2"><div><p className="text-xs text-emerald-100/65">Simulated today</p><p className="mt-1 text-xl font-semibold">{new Date(`${dashboard.simulated_today}T12:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}</p></div><div><p className="text-xs text-emerald-100/65">Days left in this period</p><p className="mt-1 text-3xl font-semibold tabular-nums">{dashboard.days_remaining}<span className="ml-2 text-sm font-normal text-emerald-100/60">days</span></p></div></div>
                <div className="mt-8 border-t border-white/10 pt-4 text-xs text-emerald-100/65">Your unspent daily allowance rolls over. Nothing disappears just because you had a quiet day.</div>
              </div>

              <form onSubmit={addIncome} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">ADD SIMULATED MONEY</p>
                <h2 className="mt-2 text-lg font-semibold text-slate-950">Add an allowance</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">The amount will be split using your saved envelope percentages.</p>
                <label htmlFor="income-amount" className="mb-2 mt-5 block text-xs font-semibold text-slate-600">Amount ({currency})</label>
                <input id="income-amount" type="number" min="0.01" step="0.01" required value={income} onChange={(event) => setIncome(event.target.value)} placeholder="e.g. 25000.00" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-lg font-semibold" />
                <label htmlFor="income-note" className="mb-2 mt-4 block text-xs font-semibold text-slate-600">Note</label>
                <input id="income-note" value={incomeNote} onChange={(event) => setIncomeNote(event.target.value)} maxLength={180} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <button disabled={busy || toMinorUnits(income, currency) <= 0} className="mt-5 w-full rounded-xl bg-lime-300 px-4 py-3 text-sm font-bold text-emerald-950 hover:bg-lime-200 disabled:opacity-50">{busy ? "Allocating…" : "Allocate allowance"}</button>
              </form>
            </section>

            <section className="mt-10">
              <div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR ENVELOPES</p><h2 className="mt-1 text-xl font-semibold text-slate-950">Where your money lives</h2></div><p className="text-xs text-slate-500">{dashboard.envelopes.length} envelopes</p></div>
              {dashboard.envelopes.every((item) => item.balance === 0 && item.available_today === 0) && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Your plan is ready. Add a simulated allowance to see your envelopes come to life.</p>}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{dashboard.envelopes.map((envelope) => <EnvelopeCard key={envelope.id} envelope={envelope} currency={currency} onSpend={setSpendingEnvelope} />)}</div>
            </section>

            <section className="mt-10 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">LOOKING AHEAD</p><h2 className="mt-2 text-lg font-semibold text-slate-950">Your spending forecast</h2>
                {forecast?.first_to_run_out ? <div className="mt-5 rounded-2xl bg-amber-50 p-4"><p className="text-xs text-amber-800">Based on your spending so far, keep an eye on</p><p className="mt-1 text-xl font-semibold text-amber-950">{forecast.first_to_run_out.name}</p><p className="mt-2 text-sm text-amber-900">At this pace, it may run low in about {forecast.first_to_run_out.estimated_days_until_empty} days.</p></div> : <p className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">Your forecast will become more useful as you record a few transactions. For now, your plan is ready to guide you.</p>}
                {forecastGuidance && <div className="mt-4 rounded-2xl bg-emerald-50 p-4"><p className="text-sm leading-6 text-emerald-950">{forecastGuidance.message}</p><p className="mt-2 text-xs leading-5 text-emerald-800">{forecastGuidance.suggestion}</p><p className="mt-2 text-[10px] uppercase tracking-wider text-emerald-700">{forecastGuidance.fallback_used ? "Guidance fallback" : "AI wording"} · Numbers remain calculated by the app</p></div>}
                <button disabled={guidanceBusy} onClick={async () => { setGuidanceBusy(true); try { setForecastGuidance(await aiApi.forecastWording()); } catch (err) { setError(err.message || "Guidance is temporarily unavailable."); } finally { setGuidanceBusy(false); } }} className="mt-4 rounded-xl border border-emerald-900/20 px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50">{guidanceBusy ? "Preparing guidance…" : "Get a calm AI nudge"}</button>
                <p className="mt-3 text-[11px] leading-5 text-slate-400">The forecast numbers are deterministic arithmetic. AI only helps explain them.</p>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR ACTIVITY</p><h2 className="mt-2 text-lg font-semibold text-slate-950">Recent transactions</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">Latest 10</span></div>
                {dashboard.recent_transactions.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.recent_transactions.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.note || item.type.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-slate-400">{item.envelope_name} · {item.simulated_date}</p></div><div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums text-slate-900">{formatMoney(item.amount, currency)}</p><p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">{item.type.replaceAll("_", " ")}</p></div></div>)}</div> : <p className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">No activity yet. Add your first allowance to get started.</p>}
              </div>
            </section>
            <TransactionHistoryPanel currency={currency} envelopes={dashboard.envelopes} />
          </>
        )}
      </main>
      {spendingEnvelope && <SpendDialog envelope={spendingEnvelope} currency={currency} onClose={() => setSpendingEnvelope(null)} onSubmit={saveSpend} busy={busy} />}
    </div>
  );
}
