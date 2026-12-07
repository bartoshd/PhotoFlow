export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-lg bg-zinc-200/80" />
          <div className="h-4 w-72 rounded bg-zinc-200/60" />
        </div>
        <div className="h-9 w-36 rounded-lg bg-zinc-200/80" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-xl border bg-card p-5 space-y-3"
          >
            <div className="h-4 w-28 rounded bg-zinc-200/70" />
            <div className="h-7 w-24 rounded bg-zinc-200" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-64 rounded-xl border bg-card p-5" />
        <div className="h-64 rounded-xl border bg-card p-5" />
      </div>
    </div>
  );
}
