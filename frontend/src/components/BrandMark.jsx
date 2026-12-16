export default function BrandMark({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-950 text-lg font-bold text-lime-200 shadow-sm">
        A
      </div>
      {!compact && (
        <div>
          <p className="text-sm font-bold tracking-tight text-slate-950">Allowance Autopilot</p>
          <p className="text-[11px] font-medium tracking-wide text-slate-500">MAKE YOUR MONEY LAST</p>
        </div>
      )}
    </div>
  );
}
