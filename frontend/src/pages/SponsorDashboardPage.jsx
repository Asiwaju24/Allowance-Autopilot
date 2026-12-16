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
    <div className="min-h-screen bg-[#f4f6ef]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#f4f6ef]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-7">
          <BrandMark />
          <div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-xs font-semibold text-slate-800">{user?.email}</p><p className="text-[10px] uppercase tracking-wider text-slate-400">Parent / Sponsor</p></div><button onClick={logout} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">Sign out</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 sm:py-10">
        <p className="text-[11px] font-bold uppercase tracking-[.2em] text-emerald-800">SUPPORT WITH PERMISSION</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Sponsor workspace</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Invite a student, view the wallet they choose to share, and manage release rules only when they grant that permission.</p>
        {error && <p role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
        {notice && <p role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}
        <section className="mt-8 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
          <form onSubmit={invite} className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">NEW CONNECTION</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-950">Invite a student</h2>
            <label htmlFor="student-email" className="mb-2 mt-5 block text-sm font-semibold text-slate-700">Student's account email</label>
            <input id="student-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm" />
            <label className="mt-4 flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={canView} onChange={(e) => { setCanView(e.target.checked); if (!e.target.checked) setCanSetRules(false); }} className="mt-1" /><span><strong>View wallet</strong><span className="mt-1 block text-xs text-slate-500">See envelope balances and activity.</span></span></label>
            <label className="mt-3 flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={canSetRules} disabled={!canView} onChange={(e) => setCanSetRules(e.target.checked)} className="mt-1" /><span><strong>Manage release rules</strong><span className="mt-1 block text-xs text-slate-500">Change an envelope between daily release and lump release.</span></span></label>
            <button disabled={busy} className="mt-6 w-full rounded-xl bg-emerald-950 px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Sending…" : "Create invitation"}</button>
            <p className="mt-3 text-xs leading-5 text-slate-400">The student must accept the invitation. They can change your permissions or revoke access at any time.</p>
          </form>

          <section className="space-y-4">
            <div className="flex items-end justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">CONNECTED STUDENTS</p><h2 className="mt-2 text-xl font-semibold text-slate-950">Shared wallets</h2></div><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500">{links.length} links</span></div>
            {pending.length > 0 && <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Awaiting student response</p>
              {pending.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4"><div><p className="text-sm font-semibold text-amber-950">{invite.student_email}</p><p className="mt-1 text-xs text-amber-800">Invitation sent · Waiting for acceptance</p></div><button disabled={busy} onClick={() => revoke(invite)} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900">Cancel invitation</button></div>)}
            </div>}
            {links.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-8 text-center"><p className="font-semibold text-slate-800">No shared wallets yet</p><p className="mt-2 text-sm text-slate-500">Create an invitation. The student will see it in their account and decide whether to accept.</p></div>}
            {links.map((link) => (
              <article key={link.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-950">{link.student_email}</h3><p className="mt-1 text-xs text-slate-500">Access granted by student · {link.can_set_rules ? "Can manage rules" : "View only"}</p></div><button onClick={() => revoke(link)} disabled={busy} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Remove access</button></div>
                {!link.wallet && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">This student has accepted your invitation but has not created a wallet yet.</p>}
                {link.wallet && <>
                  <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs text-emerald-800">Funding period</p><p className="mt-1 font-semibold capitalize text-emerald-950">{link.wallet.period}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Simulated date</p><p className="mt-1 font-semibold text-slate-900">{link.wallet.simulated_today}</p></div></div>
                  <div className="mt-5 space-y-3">{link.wallet.envelopes.map((envelope) => <div key={envelope.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div><p className="text-sm font-semibold text-slate-900">{envelope.name}</p><p className="mt-1 text-xs text-slate-500">Available {formatMoney(envelope.available_today, link.wallet.currency_code)} · Unreleased {formatMoney(envelope.balance, link.wallet.currency_code)}</p></div>{link.can_set_rules && <select aria-label={`Release rule for ${envelope.name}`} disabled={busy} value={drafts[link.wallet.id]?.[envelope.id] || envelope.release_rule} onChange={(e) => setDrafts((old) => ({ ...old, [link.wallet.id]: { ...old[link.wallet.id], [envelope.id]: e.target.value } }))} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><option value="daily">Daily release</option><option value="lump">Lump sum</option></select>}</div>)}</div>
                  {link.can_set_rules && <button disabled={busy} onClick={() => saveRules(link)} className="mt-4 rounded-xl bg-emerald-950 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save release rules</button>}
                  <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs font-semibold text-slate-600">Recent activity</p>{link.wallet.recent_transactions.slice(0, 5).map((tx) => <div key={tx.id} className="flex justify-between gap-3 py-2 text-xs"><span className="text-slate-500">{tx.envelope_name} · {tx.note || tx.type}</span><span className="font-semibold text-slate-800">{formatMoney(tx.amount, link.wallet.currency_code)}</span></div>)}</div>
                </>}
              </article>
            ))}
          </section>
        </section>
      </main>
    </div>
  );
}
