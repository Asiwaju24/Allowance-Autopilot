import { useEffect, useState } from "react";
import { walletApi } from "../api/client";

const labels = {
  income_allocation: "Allowance allocation",
  release: "Daily release",
  spend: "Spend",
  override_spend: "Override spend",
};

export default function TransactionHistoryPanel({ currency, envelopes }) {
  const [expanded, setExpanded] = useState(false);
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!expanded || items.length) return;
    let active = true;
    setLoading(true);
    walletApi.transactions()
      .then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.message || "Transaction history could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expanded, items.length]);

  const visible = filter === "all" ? items : items.filter((item) => String(item.envelope) === filter);

  return (
    <section className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">FULL LEDGER</p><h2 className="mt-2 text-lg font-semibold text-slate-950">Transaction history</h2><p className="mt-1 text-xs text-slate-500">Every allocation, release and spend recorded against your envelopes.</p></div>
        <button onClick={() => setExpanded((value) => !value)} className="rounded-xl border border-emerald-900/20 px-4 py-2.5 text-xs font-semibold text-emerald-900">{expanded ? "Hide history" : "View full history"}</button>
      </div>
      {expanded && <>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><label htmlFor="ledger-filter" className="text-xs font-semibold text-slate-600">Filter by envelope</label><select id="ledger-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><option value="all">All envelopes</option>{envelopes.map((item) => <option key={item.id} value={String(item.id)}>{item.name}</option>)}</select></div>
        {loading && <p className="mt-5 text-sm text-slate-500">Loading transaction history…</p>}
        {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {!loading && !error && <div className="mt-4 divide-y divide-slate-100">{visible.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{item.note || labels[item.type] || item.type}</p><p className="mt-1 text-xs text-slate-400">{item.envelope_name} · {item.simulated_date}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums text-slate-900">{new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(item.amount / (10 ** new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits))}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-slate-400">{labels[item.type] || item.type}</p></div></div>)}{!visible.length && <p className="py-6 text-sm text-slate-500">No transactions match this filter.</p>}</div>}
      </>}
    </section>
  );
}
