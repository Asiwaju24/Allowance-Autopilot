export default function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-16">
      <section aria-labelledby="welcome-title" className="w-full">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
          Student wellbeing
        </p>
        <h1 id="welcome-title" className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          Your allowance, with a plan.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
          Allowance Autopilot is getting ready. Soon, you’ll be able to split
          your allowance into everyday envelopes and see what’s available
          throughout the week or month.
        </p>
        <p className="mt-8 text-sm text-slate-500">Foundation build · Simulated money only</p>
      </section>
    </main>
  );
}
