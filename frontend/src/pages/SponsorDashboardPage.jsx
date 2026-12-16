import { useEffect, useState } from "react";
import BrandMark from "../components/BrandMark";
import LoadingState from "../components/LoadingState";
import { useAuth } from "../context/AuthContext";
import { sponsorApi } from "../api/client";
import { formatMoney } from "../utils/money";

export default function SponsorDashboardPage() {
  const { user, logout } = useAuth();
  const [links, setLinks] = useState([]);
  const [pending, setPending] = useState([]);
  const [email, setEmail] = useState("");
  const [canView, setCanView] = useState(true);
  const [canSetRules, setCanSetRules] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [drafts, setDrafts] = useState({});

  async function load() {
    setError("");
    try {
      const [data, invitations] = await Promise.all([sponsorApi.wallets(), sponsorApi.sentInvitations()]);
      setLinks(data);
      setPending(invitations);
      setDrafts((old) => {
        const next = { ...old };
        data.forEach((link) => {
          if (link.wallet && !next[link.wallet.id]) {
            next[link.wallet.id] = Object.fromEntries(link.wallet.envelopes.map((e) => [e.id, e.release_rule]));
          }
        });
        return next;
      });
    } catch (err) {
      setError(err.message || "We couldn't load linked student wallets.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function invite(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await sponsorApi.invite({ student_email: email, can_view: canView, can_set_rules: canSetRules });
      setEmail("");
      setNotice("Invitation created. The student must accept it before you can access their wallet.");
      await load();
    } catch (err) { setError(err.message || "We couldn't create the invitation."); }
    finally { setBusy(false); }
  }

  async function saveRules(link) {
    const walletId = link.wallet.id;
    const envelopes = link.wallet.envelopes.map((item) => ({
      envelope_id: item.id,
      release_rule: drafts[walletId]?.[item.id] || item.release_rule,
    }));
    setBusy(true); setError(""); setNotice("");
    try {
      await sponsorApi.updateRules(walletId, envelopes);
      setNotice("Wallet release rules updated.");
      await load();
    } catch (err) { setError(err.message || "We couldn't update the wallet rules."); }
    finally { setBusy(false); }
  }

  async function revoke(link) {
    const prompt = link.status === "pending" ? `Cancel the invitation sent to ${link.student_email}?` : `Remove access to ${link.student_email}'s wallet?`;
    if (!window.confirm(prompt)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await sponsorApi.revoke(link.id);
      setNotice(link.status === "pending" ? "Invitation cancelled." : "Sponsor access has been removed.");
      await load();
    } catch (err) { setError(err.message || "We couldn't remove access."); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="min-h-screen bg-[#f4f6ef] px-5 py-12"><LoadingState label="Loading sponsor workspace…" /></div>;

  return (
    <div className="min-h-screen bg-[#f5f7f1] pb-8 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-[#f5f7f1]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-7">
          <BrandMark />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block"><p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">{user?.email}</p><p className="text-[10px] font-medium uppercase tracking-[.16em] text-slate-400">Sponsor account</p></div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-200" aria-hidden="true">{(user?.email || "S").slice(0, 1).toUpperCase()}</div>
            <button onClick={logout} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900">Sign out</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-7 sm:pt-9">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-800">SUPPORT WITH PERMISSION</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl">Sponsor workspace</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Stay connected to the students who choose to share their allowance plan with you.</p>
        </div>

        {error && <div role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</div>}

        <section className="mt-6 grid grid-cols-2 gap-3 sm:max-w-xl sm:gap-4">
          <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-5"><p className="text-xs font-medium text-slate-500">Shared wallets</p><p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{links.filter((item) => item.status === "accepted").length}</p><p className="mt-1 text-[11px] text-slate-400">Student connections</p></article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-5"><p className="text-xs font-medium text-slate-500">Awaiting response</p><p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{pending.length}</p><p className="mt-1 text-[11px] text-slate-400">Open invitations</p></article>
        </section>

        <section className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(280px,.72fr)_minmax(0,1.28fr)]">
          <form onSubmit={invite} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">NEW CONNECTION</p><h2 className="mt-1.5 text-lg font-semibold text-slate-950">Invite a student</h2><p className="mt-1 text-xs leading-5 text-slate-500">They stay in control and must accept before you can view their wallet.</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime-100 text-lg text-emerald-950" aria-hidden="true">＋</span></div>
            <label htmlFor="student-email" className="mb-2 mt-5 block text-xs font-semibold text-slate-600">Student's account email</label>
            <input id="student-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm outline-none transition focus:border-emerald-700 focus:bg-white" />
            <div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-700">Choose access permissions</p>
              <label className="flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={canView} onChange={(e) => { setCanView(e.target.checked); if (!e.target.checked) setCanSetRules(false); }} className="mt-1 h-4 w-4 accent-emerald-900" /><span><strong className="text-sm">View wallet</strong><span className="mt-0.5 block text-xs leading-5 text-slate-500">See envelope balances and recent activity.</span></span></label>
              <label className="flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={canSetRules} disabled={!canView} onChange={(e) => setCanSetRules(e.target.checked)} className="mt-1 h-4 w-4 accent-emerald-900" /><span><strong className="text-sm">Manage release rules</strong><span className="mt-0.5 block text-xs leading-5 text-slate-500">Switch an envelope between daily release and lump release.</span></span></label>
            </div>
            <button disabled={busy} className="mt-5 min-h-12 w-full rounded-xl bg-emerald-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50">{busy ? "Sending invitation…" : "Send invitation"}</button>
            <p className="mt-3 text-[11px] leading-5 text-slate-400">Access can be changed or removed by the student at any time.</p>
          </form>

          <section className="min-w-0 space-y-4">
            <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR CONNECTIONS</p><h2 className="mt-1.5 text-xl font-semibold text-slate-950">Student wallets</h2></div><span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-500 shadow-sm">{links.length} total</span></div>

            {pending.length > 0 && <div className="space-y-2"><p className="px-1 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Awaiting student response</p>{pending.map((invite) => <article key={invite.id} className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="break-all text-sm font-semibold text-amber-950">{invite.student_email}</p><p className="mt-1 text-xs leading-5 text-amber-800">Invitation sent · Waiting for acceptance</p></div><button disabled={busy} onClick={() => revoke(invite)} className="min-h-10 rounded-xl border border-amber-300 px-4 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 sm:shrink-0">Cancel invite</button></article>)}</div>}

            {links.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-xl" aria-hidden="true">⌂</span><p className="mt-4 font-semibold text-slate-900">No shared wallets yet</p><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Send an invitation to a student. They will decide whether to share their wallet with you.</p></div>}

            {links.map((link) => (
              <article key={link.id} className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                  <div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-sm font-bold text-emerald-900" aria-hidden="true">{(link.student_email || "S").slice(0, 1).toUpperCase()}</span><div className="min-w-0"><h3 className="break-all text-sm font-semibold text-slate-950">{link.student_email}</h3><p className="mt-1 text-xs text-slate-500">Student-approved connection · {link.can_set_rules ? "Can manage rules" : "View only"}</p></div></div>
                  <button onClick={() => revoke(link)} disabled={busy} className="min-h-10 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 sm:shrink-0">Remove access</button>
                </div>
                {!link.wallet && <p className="m-4 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">This student accepted your invitation but has not created a wallet yet.</p>}
                {link.wallet && <>
                  <div className="grid grid-cols-2 gap-3 p-4 sm:p-5"><div className="rounded-2xl bg-emerald-50 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800">Funding period</p><p className="mt-1.5 text-lg font-semibold capitalize text-emerald-950">{link.wallet.period}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Simulated date</p><p className="mt-1.5 text-sm font-semibold text-slate-900">{link.wallet.simulated_today}</p></div></div>
                  <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
                    <div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold text-slate-900">Envelope overview</h4><span className="text-[11px] text-slate-400">{link.wallet.envelopes.length} categories</span></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {link.wallet.envelopes.map((envelope) => <div key={envelope.id} className="rounded-2xl border border-slate-100 bg-[#fbfcf9] p-4">
                        <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-slate-900">{envelope.name}</p><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">{envelope.release_rule === "daily" ? "Daily" : "Lump sum"}</span></div>
                        <p className="mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Student planned budget</p><p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">{formatMoney(envelope.planned_amount || 0, link.wallet.currency_code)}</p><div className="mt-3 rounded-xl bg-emerald-50 p-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800">Available today</p><p className="mt-1 text-lg font-semibold tabular-nums text-emerald-950">{formatMoney(envelope.available_today, link.wallet.currency_code)}</p></div>
                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]"><span className="text-slate-500">Unreleased</span><span className="font-semibold text-slate-700">{formatMoney(envelope.balance, link.wallet.currency_code)}</span></div>
                        {link.can_set_rules && <label className="mt-3 block text-[10px] font-semibold text-slate-500">Release rule<select aria-label={`Release rule for ${envelope.name}`} disabled={busy} value={drafts[link.wallet.id]?.[envelope.id] || envelope.release_rule} onChange={(e) => setDrafts((old) => ({ ...old, [link.wallet.id]: { ...old[link.wallet.id], [envelope.id]: e.target.value } }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800"><option value="daily">Daily release</option><option value="lump">Lump sum</option></select></label>}
                      </div>)}
                    </div>
                    {link.can_set_rules && <button disabled={busy} onClick={() => saveRules(link)} className="min-h-11 w-full rounded-xl bg-emerald-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:opacity-50 sm:w-auto">Save release rules</button>}
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-5"><div className="flex items-center justify-between gap-3"><h4 className="text-xs font-semibold text-slate-700">Recent activity</h4><span className="text-[10px] text-slate-400">Latest 5</span></div>{link.wallet.recent_transactions.slice(0, 5).length ? <div className="mt-2 divide-y divide-slate-200/70">{link.wallet.recent_transactions.slice(0, 5).map((tx) => <div key={tx.id} className="flex items-center justify-between gap-3 py-2"><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-700">{tx.note || tx.type.replaceAll("_", " ")}</p><p className="mt-0.5 text-[10px] text-slate-400">{tx.envelope_name} · {tx.simulated_date}</p></div><span className="shrink-0 text-xs font-semibold tabular-nums text-slate-800">{formatMoney(tx.amount, link.wallet.currency_code)}</span></div>)}</div> : <p className="mt-2 text-xs text-slate-500">No transactions to show yet.</p>}</div>
                </>}
              </article>
            ))}
          </section>
        </section>
      </main>
    </div>
  );
}
