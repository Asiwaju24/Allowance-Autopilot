import { useEffect, useState } from "react";
import { sponsorApi } from "../api/client";

export default function SponsorAccessPanel() {
  const [invitations, setInvitations] = useState([]);
  const [links, setLinks] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const [pending, accepted] = await Promise.all([sponsorApi.invitations(), sponsorApi.links()]);
      setInvitations(pending);
      setLinks(accepted);
    } catch (err) {
      setError(err.message || "Sponsor access information could not be loaded.");
    }
  }

  useEffect(() => { load(); }, []);

  async function accept(code) {
    setBusy(true); setError(""); setNotice("");
    try {
      await sponsorApi.accept(code);
      setNotice("Sponsor invitation accepted. You can manage access below.");
      await load();
    } catch (err) { setError(err.message || "The invitation could not be accepted."); }
    finally { setBusy(false); }
  }

  async function update(link, patch) {
    setBusy(true); setError(""); setNotice("");
    const next = { can_view: patch.can_view ?? link.can_view, can_set_rules: patch.can_set_rules ?? link.can_set_rules };
    if (next.can_set_rules) next.can_view = true;
    try {
      await sponsorApi.updatePermissions(link.id, next);
      setNotice("Your sponsor permissions have been updated.");
      await load();
    } catch (err) { setError(err.message || "Permissions could not be updated."); }
    finally { setBusy(false); }
  }

  async function revoke(link) {
    if (!window.confirm(link.status === "pending" ? `Decline ${link.sponsor_email}'s invitation?` : `Revoke ${link.sponsor_email}'s access to your wallet?`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await sponsorApi.revoke(link.id);
      setNotice(link.status === "pending" ? "Sponsor invitation declined." : "Sponsor access has been revoked.");
      await load();
    } catch (err) { setError(err.message || "Access could not be revoked."); }
    finally { setBusy(false); }
  }

  if (!invitations.length && !links.length && !error) return null;

  return (
    <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-[.18em] text-emerald-800">YOUR CHOSEN SUPPORT CIRCLE</p>
      <h2 className="mt-2 text-lg font-semibold text-slate-950">Sponsor access</h2>
      <p className="mt-1 text-sm text-slate-500">You decide who can view your wallet and whether they can change release rules.</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {invitations.map((invite) => <div key={invite.id} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4"><div><p className="text-sm font-semibold text-amber-950">{invite.sponsor_email} invited you to share your wallet</p><p className="mt-1 text-xs text-amber-800">{invite.can_view ? "Wallet viewing" : "No wallet viewing"}{invite.can_set_rules ? " · Release rule management" : ""} requested</p></div><div className="flex gap-2"><button disabled={busy} onClick={() => accept(invite.invite_code)} className="rounded-xl bg-emerald-950 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Accept</button><button disabled={busy} onClick={() => revoke(invite)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600">Decline</button></div></div>)}
      {links.map((link) => <div key={link.id} className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 p-4"><div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{link.sponsor_email}</p><p className="mt-1 text-xs text-slate-500">Connected sponsor</p></div><div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={link.can_view} disabled={busy} onChange={(e) => update(link, { can_view: e.target.checked, can_set_rules: e.target.checked ? link.can_set_rules : false })} />Can view</label><label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={link.can_set_rules} disabled={busy || !link.can_view} onChange={(e) => update(link, { can_set_rules: e.target.checked })} />Can manage rules</label><button disabled={busy} onClick={() => revoke(link)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Revoke</button></div></div>)}
    </section>
  );
}
