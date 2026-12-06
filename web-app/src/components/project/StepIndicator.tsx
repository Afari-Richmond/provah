const steps = ["Basics", "Problem & solution", "Tech & team", "Docs & links", "Review"];

export function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex w-full items-center">
      {steps.map((label, i) => {
        const index = i + 1;
        const state =
          index < current ? "done" : index === current ? "active" : "upcoming";
        return (
          <div key={label} className={`flex items-center ${index < steps.length ? "flex-1" : ""}`}>
            <div className="flex flex-shrink-0 flex-col items-center gap-2">
              <div
                className={`pv-border flex h-9 w-9 items-center justify-center rounded-full font-(family-name:--font-space-mono) text-xs font-bold ${
                  state === "upcoming"
                    ? "bg-white text-black/30"
                    : "bg-[var(--color-primary)] text-white"
                }`}
              >
                {state === "done" ? "✓" : index}
              </div>
              <span
                className={`hidden w-20 text-center font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] sm:block ${
                  state === "upcoming" ? "text-black/30" : "text-[var(--color-ink)]"
                }`}
              >
                {label}
              </span>
            </div>
            {index < steps.length && (
              <div
                className={`mb-6 h-[3px] min-w-6 flex-1 ${
                  index < current ? "bg-[var(--color-primary)]" : "bg-black/10"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
