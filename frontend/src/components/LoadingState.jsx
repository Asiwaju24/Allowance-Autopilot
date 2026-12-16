export default function LoadingState({ label = "Loading your wallet…" }) {
  return (
    <div className="flex min-h-[220px] items-center justify-center gap-3 text-sm text-slate-500" role="status" aria-live="polite">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-900/20 border-t-emerald-800" />
      {label}
    </div>
  );
}
