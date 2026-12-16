import { useEffect, useMemo, useState } from "react";
import BrandMark from "../components/BrandMark";
import LoadingState from "../components/LoadingState";
import SponsorAccessPanel from "../components/SponsorAccessPanel";
import TransactionHistoryPanel from "../components/TransactionHistoryPanel";
import { useAuth } from "../context/AuthContext";
import { aiApi, walletApi } from "../api/client";
import { formatMoney, toMinorUnits } from "../utils/money";

function minorToInput(value, currency) {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
  return (Number(value || 0) / (10 ** digits)).toFixed(digits);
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

function EnvelopeSetup({ onSaved, busy, setBusy, setError, currency = "NGN", initialPlan = [], onCancel }) {
  const [plan, setPlan] = useState(() => initialPlan.length
    ? initialPlan.map((item) => ({ id: item.id, has_transactions: item.has_transactions, name: item.name, amount: minorToInput(item.planned_amount, currency), release_rule: item.release_rule }))
    : [{ name: "", amount: "", release_rule: "daily" }]);
  const total = useMemo(() => plan.reduce((sum, item) => sum + toMinorUnits(item.amount, currency), 0), [plan, currency]);
  const valid = plan.length > 0 && plan.every((item) => item.name.trim() && toMinorUnits(item.amount, currency) > 0)
    && new Set(plan.map((item) => item.name.trim().toLowerCase())).size === plan.length;

  function update(index, key, value) {
    setPlan((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  }

  function addCategory(name = "") {
    setPlan((current) => {
      if (name && current.some((item) => item.name.trim().toLowerCase() === name.toLowerCase())) return current;
      return [...current, { name, amount: "", release_rule: "daily" }];
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      await walletApi.saveEnvelopes(plan.map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        name: item.name.trim(),
        planned_amount: toMinorUnits(item.amount, currency),
        release_rule: item.release_rule,
      })));
      await onSaved();
    } catch (err) {
      setError(err.message || "Your plan could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-emerald-900/10 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">{initialPlan.length ? "YOUR BUDGET · EDIT ANYTIME" : "BUILD YOUR OWN BUDGET"}</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">{initialPlan.length ? "Adjust your spending plan" : "What do you spend money on?"}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Add the things you actually spend on and enter what each one costs for your {initialPlan.length ? "current" : "chosen"} allowance period. These are your estimates — you decide the amounts.</p>
        </div>
        <div className="min-w-[132px] rounded-2xl bg-emerald-50 px-4 py-3 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Your plan total</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-950">{formatMoney(total, currency)}</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-6">
        <div className="space-y-3">
          {plan.map((item, index) => (
            <div key={item.id || `new-${index}`} className="rounded-2xl border border-slate-200 bg-[#fbfcf9] p-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(130px,.7fr)_minmax(135px,.65fr)_auto] sm:items-end">
                <div className="min-w-0">
                  <label htmlFor={`budget-name-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">What is this expense for?</label>
                  <input id={`budget-name-${index}`} value={item.name} onChange={(event) => update(index, "name", event.target.value)} required maxLength={60} placeholder="e.g. Feeding" className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-emerald-700" />
                </div>
                <div>
                  <label htmlFor={`budget-amount-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">How much per period?</label>
                  <input id={`budget-amount-${index}`} type="number" min="0.01" step="0.01" value={item.amount} onChange={(event) => update(index, "amount", event.target.value)} required placeholder="0.00" className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm tabular-nums outline-none focus:border-emerald-700" />
                </div>
                <div>
                  <label htmlFor={`budget-release-${index}`} className="mb-2 block text-xs font-semibold text-slate-600">How should it be released?</label>
                  <select id={`budget-release-${index}`} value={item.release_rule} onChange={(event) => update(index, "release_rule", event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-700"><option value="daily">A little each day</option><option value="lump">All at once</option></select>
                </div>
                <button type="button" onClick={() => setPlan((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={plan.length === 1 || item.has_transactions} aria-label={`Remove ${item.name || "expense"}`} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-30">Remove</button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => addCategory()} className="min-h-10 rounded-xl border border-dashed border-emerald-800/40 px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50">＋ Add another expense</button>
          <span className="text-[11px] text-slate-400">Examples:</span>
          {["Feeding", "Transport", "Data", "Books", "Accommodation", "Miscellaneous"].map((name) => (
            <button key={name} type="button" onClick={() => addCategory(name)} className="min-h-8 rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-medium text-slate-600 hover:bg-slate-200">{name}</button>
          ))}
        </div>

        <div className="mt-6 rounded-2xl bg-[#f3f6ef] p-4">
          <p className="text-xs font-semibold text-slate-800">How your plan works</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">Your category amounts set the proportions for each allowance. If the money you receive is different from your plan total, we scale the allocations fairly. Unspent daily releases roll over.</p>
          {initialPlan.length > 0 && <p className="mt-2 text-xs leading-5 text-slate-600">Changes update your plan for the next allowance you add. Money already released or allocated stays in its current category, so your transaction history remains accurate.</p>}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {onCancel && <button type="button" onClick={onCancel} className="min-h-11 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600">Cancel</button>}
          <button disabled={busy || !valid} className="min-h-11 rounded-xl bg-emerald-950 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-40">{busy ? "Saving your plan…" : initialPlan.length ? "Save my updated plan" : "Save my spending plan"}</button>
        </div>
        {!valid && <p className="mt-3 text-xs text-amber-700">Give every expense a name and a positive amount. Each category name must be unique.</p>}
      </form>
    </div>
  );
}

function EnvelopeCard({ envelope, currency, onSpend }) {
  const share = Math.min(100, Math.max(0, Number(envelope.share_percent) || 0));
  return (
    <article className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="h-1.5 bg-slate-100"><div className="h-full rounded-r-full bg-emerald-700" style={{ width: `${share}%` }} /></div>
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-950">{envelope.name}</p><p className="mt-1 text-[11px] text-slate-500">{envelope.release_rule === "daily" ? "Released a little each day" : "Available as a lump sum"}</p></div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-900">Budget {formatMoney(envelope.planned_amount || 0, currency)}</span>
        </div>
        <div className="mt-5 rounded-2xl bg-[#f6f8f3] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[.13em] text-slate-500">Ready to spend</p>
          <p className="mt-1.5 break-words text-[clamp(1.35rem,5vw,1.8rem)] font-semibold leading-tight tracking-tight text-slate-950">{formatMoney(envelope.available_today, currency)}</p>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 px-1 text-xs"><span className="text-slate-500">Still to be released</span><span className="font-semibold tabular-nums text-slate-800">{formatMoney(envelope.balance, currency)}</span></div>
        <button onClick={() => onSpend(envelope)} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-900/15 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-950 transition hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-emerald-800"><span aria-hidden="true">＋</span>Record a spend</button>
      </div>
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
  const [editingPlan, setEditingPlan] = useState(false);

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
    <div className="min-h-screen bg-[#f5f7f1] pb-24 text-slate-900 sm:pb-8">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-[#f5f7f1]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-7">
          <BrandMark />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">{user?.email}</p>
              <p className="text-[10px] font-medium uppercase tracking-[.16em] text-slate-400">Student wallet</p>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-200" aria-hidden="true">
              {(user?.email || "S").slice(0, 1).toUpperCase()}
            </div>
            <button onClick={logout} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900">Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-7 sm:pt-9">
        {error && <div role="alert" className="mb-5 flex items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error" className="shrink-0 font-semibold">✕</button></div>}
        {notice && <div role="status" className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</div>}

        {setupStage === "wallet" && (
          <section className="mx-auto max-w-2xl pt-5">
            <div className="mb-6"><PageHeading eyebrow="YOUR MONEY, WITH A PLAN" title="Make your allowance go further." description="Start with a simple wallet. You can organise your allowance into spending areas in the next step." /></div>
            <WalletSetup onCreated={refresh} busy={busy} setBusy={setBusy} setError={setError} />
          </section>
        )}
        {setupStage === "envelopes" && (
          <section className="mx-auto max-w-3xl pt-5">
            <div className="mb-6"><PageHeading eyebrow="STEP 2 · YOUR SPENDING PLAN" title="Give every naira a place." description="Add the expenses that matter to you and enter how much each one costs for your chosen allowance period." /></div>
            <EnvelopeSetup onSaved={refresh} busy={busy} setBusy={setBusy} setError={setError} currency={dashboard?.currency_code || "NGN"} />
          </section>
        )}

        {setupStage === "dashboard" && (
          <>
            <section id="overview" className="scroll-mt-24">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[.2em] text-emerald-800">YOUR STUDENT WALLET</p>
                  <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl">Hey{user?.email ? `, ${user.email.split("@")[0]}` : ""}.</h1>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Here’s your money plan at a glance. Take it one day at a time.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy} onClick={() => withBusy(() => walletApi.advanceDay(), "Your simulated day has moved forward. Today's release is ready.")} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:opacity-50 sm:flex-none">
                    <span aria-hidden="true">↗</span>{busy ? "Updating…" : "Simulate next day"}
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-7 sm:grid-cols-3 sm:gap-4">
                <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 text-emerald-800">◷</span>Allowance rhythm</div>
                  <p className="mt-4 text-xl font-semibold capitalize tracking-tight text-slate-950">{dashboard.period}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Funding period</p>
                </article>
                <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-100 text-emerald-900">⌁</span>Time remaining</div>
                  <p className="mt-4 text-xl font-semibold tracking-tight text-slate-950">{dashboard.days_remaining} <span className="text-sm font-medium text-slate-500">days</span></p>
                  <p className="mt-1 text-[11px] text-slate-500">In this allowance period</p>
                </article>
                <article className="col-span-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:col-span-1 sm:rounded-3xl sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><span className="grid h-7 w-7 place-items-center rounded-lg bg-sky-50 text-sky-800">▦</span>Simulated date</div>
                  <p className="mt-4 text-lg font-semibold tracking-tight text-slate-950">{new Date(`${dashboard.simulated_today}T12:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Demo timeline · not real time</p>
                </article>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/80 px-4 py-3.5">
                <span className="mt-0.5 text-lg" aria-hidden="true">🌱</span>
                <p className="text-xs leading-5 text-emerald-950">Unused daily allowance rolls over. You do not lose it just because you spend less today.</p>
              </div>
            </section>

            {editingPlan && (
              <section className="mt-7 scroll-mt-24" aria-label="Edit spending plan">
                <EnvelopeSetup
                  initialPlan={dashboard.envelopes}
                  currency={currency}
                  busy={busy}
                  setBusy={setBusy}
                  setError={setError}
                  onCancel={() => setEditingPlan(false)}
                  onSaved={async () => { await refresh(); setEditingPlan(false); setNotice("Your updated budget will guide the next allowance you add."); }}
                />
              </section>
            )}

            <section id="plan" className="mt-7 scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">THE BUDGET YOU SET</p>
                  <h2 className="mt-1.5 text-lg font-semibold text-slate-950">Your spending plan</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-500">These are the amounts you chose for each category in this {dashboard.period} plan.</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Planned total</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{formatMoney(dashboard.planned_total ?? dashboard.envelopes.reduce((sum, item) => sum + (item.planned_amount || 0), 0), currency)}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {dashboard.envelopes.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f6f8f3] px-3.5 py-3">
                    <span className="min-w-0 truncate text-xs font-semibold text-slate-700">{item.name}</span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-950">{formatMoney(item.planned_amount || 0, currency)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-xl text-xs leading-5 text-slate-500">Prices change. You can update any category amount or add a new expense. Categories with transaction history stay in your ledger, but you can rename them or change their planned amount.</p>
                <button onClick={() => setEditingPlan((value) => !value)} className="min-h-11 shrink-0 rounded-xl border border-emerald-900/20 px-4 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50">{editingPlan ? "Close plan editor" : "Edit my plan"}</button>
              </div>
            </section>

            <section className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
              <form onSubmit={addIncome} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">QUICK ACTION</p><h2 className="mt-1.5 text-lg font-semibold text-slate-950">Add allowance</h2><p className="mt-1 text-xs leading-5 text-slate-500">Add simulated money and we’ll split it across your envelopes.</p></div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime-100 text-lg text-emerald-950" aria-hidden="true">＋</span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div><label htmlFor="income-amount" className="mb-2 block text-xs font-semibold text-slate-600">Amount ({currency})</label><input id="income-amount" type="number" min="0.01" step="0.01" required value={income} onChange={(event) => setIncome(event.target.value)} placeholder="e.g. 25000.00" className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-base font-semibold outline-none transition focus:border-emerald-700 focus:bg-white" /></div>
                  <div><label htmlFor="income-note" className="mb-2 block text-xs font-semibold text-slate-600">What is it?</label><input id="income-note" value={incomeNote} onChange={(event) => setIncomeNote(event.target.value)} maxLength={180} className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm outline-none transition focus:border-emerald-700 focus:bg-white" /></div>
                  <button disabled={busy || toMinorUnits(income, currency) <= 0} className="min-h-12 rounded-xl bg-emerald-950 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-40 sm:whitespace-nowrap">{busy ? "Allocating…" : "Allocate money"}</button>
                </div>
              </form>

              <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR BUDGET, YOUR CALL</p><h2 className="mt-1.5 text-lg font-semibold text-slate-950">Prices gone up?</h2><p className="mt-1 text-xs leading-5 text-slate-500">Change the amount you plan to spend on feeding, transport, data or any other category whenever your costs change.</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime-100 text-lg" aria-hidden="true">↗</span></div>
                <button onClick={() => setEditingPlan(true)} className="mt-4 min-h-11 rounded-xl bg-emerald-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-900">Update my budget</button>
              </div>
            </section>

            <section id="envelopes" className="mt-9 scroll-mt-24">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR SPENDING CATEGORIES</p><h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">Your envelopes</h2><p className="mt-1 text-xs text-slate-500">Tap a card to record a spend.</p></div>
                <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 shadow-sm">{dashboard.envelopes.length} total</span>
              </div>
              {dashboard.envelopes.every((item) => item.balance === 0 && item.available_today === 0) && <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">Your plan is ready. Add your first simulated allowance to see your envelope cards fill up.</div>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                {dashboard.envelopes.map((envelope) => <EnvelopeCard key={envelope.id} envelope={envelope} currency={currency} onSpend={setSpendingEnvelope} />)}
              </div>
            </section>

            <section className="mt-8 grid gap-4 lg:grid-cols-2">
              <article className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">LOOKING AHEAD</p><h2 className="mt-1.5 text-lg font-semibold text-slate-950">Spending forecast</h2></div><span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-800" aria-hidden="true">⌁</span></div>
                {forecast?.first_to_run_out ? <div className="mt-4 rounded-2xl bg-amber-50 p-4"><p className="text-xs text-amber-800">Worth keeping an eye on</p><p className="mt-1 text-xl font-semibold text-amber-950">{forecast.first_to_run_out.name}</p><p className="mt-2 text-sm leading-6 text-amber-900">At your current pace, it may run low in about {forecast.first_to_run_out.estimated_days_until_empty} days.</p></div> : <p className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">Your forecast will become more useful after a few spends. Your plan is ready to guide you in the meantime.</p>}
                {forecastGuidance && <div className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-sm leading-6 text-emerald-950">{forecastGuidance.message}</p><p className="mt-2 text-xs leading-5 text-emerald-800">{forecastGuidance.suggestion}</p><p className="mt-2 text-[10px] uppercase tracking-wider text-emerald-700">{forecastGuidance.fallback_used ? "Guidance fallback" : "AI wording"} · Forecast numbers stay app-calculated</p></div>}
                <button disabled={guidanceBusy} onClick={async () => { setGuidanceBusy(true); try { setForecastGuidance(await aiApi.forecastWording()); } catch (err) { setError(err.message || "Guidance is temporarily unavailable."); } finally { setGuidanceBusy(false); } }} className="mt-4 min-h-11 rounded-xl border border-emerald-900/20 px-4 py-2.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-50">{guidanceBusy ? "Preparing guidance…" : "Get a calm AI nudge"}</button>
                <p className="mt-3 text-[11px] leading-5 text-slate-400">AI only helps explain the forecast. It never moves money.</p>
              </article>

              <article id="activity" className="scroll-mt-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">RECENT ACTIVITY</p><h2 className="mt-1.5 text-lg font-semibold text-slate-950">Latest transactions</h2></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-semibold text-slate-500">Latest 10</span></div>
                {dashboard.recent_transactions.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.recent_transactions.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{item.note || item.type.replaceAll("_", " ")}</p><p className="mt-1 truncate text-[11px] text-slate-400">{item.envelope_name} · {item.simulated_date}</p></div><div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums text-slate-900">{formatMoney(item.amount, currency)}</p><p className="mt-1 text-[9px] font-medium uppercase tracking-wider text-slate-400">{item.type.replaceAll("_", " ")}</p></div></div>)}</div> : <div className="mt-4 rounded-2xl bg-slate-50 p-4"><p className="text-sm font-semibold text-slate-800">No activity yet</p><p className="mt-1 text-xs leading-5 text-slate-500">Your allowance allocations and spends will show here.</p></div>}
              </article>
            </section>

            <div className="mt-4"><SponsorAccessPanel /></div>
            <div className="mt-4"><TransactionHistoryPanel currency={currency} envelopes={dashboard.envelopes} /></div>
          </>
        )}
      </main>

      {spendingEnvelope && <SpendDialog envelope={spendingEnvelope} currency={currency} onClose={() => setSpendingEnvelope(null)} onSubmit={saveSpend} busy={busy} />}

      {setupStage === "dashboard" && (
        <nav aria-label="Dashboard sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 shadow-[0_-8px_30px_rgba(15,23,42,.06)] backdrop-blur-xl sm:hidden">
          <div className="mx-auto grid max-w-md grid-cols-3 gap-1">
            <a href="#overview" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold text-emerald-950"><span className="text-base" aria-hidden="true">⌂</span>Overview</a>
            <a href="#envelopes" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold text-slate-500"><span className="text-base" aria-hidden="true">▦</span>Envelopes</a>
            <a href="#activity" className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold text-slate-500"><span className="text-base" aria-hidden="true">↗</span>Activity</a>
          </div>
        </nav>
      )}
    </div>
  );
}
