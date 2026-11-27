import { useEffect, useState } from "react";

// A short, square-edged progress moment: a bar fills while a line names the
// step. Used when the page opens and when an engine module is opened.

export function Working({ steps, ms, onDone, className = "" }: { steps: string[]; ms: number; onDone: () => void; className?: string }) {
  const [step, setStep] = useState(0);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const total = reduced ? 400 : ms;

  useEffect(() => {
    const per = total / steps.length;
    const timers = steps.slice(1).map((_, i) => setTimeout(() => setStep(i + 1), per * (i + 1)));
    const done = setTimeout(onDone, total);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, []);

  return (
    <div className={`flex items-center justify-center ${className}`} role="status" aria-live="polite">
      <div className="w-full max-w-sm px-8">
        <div className="h-1.5 w-full bg-paper-2">
          <div className={`h-full origin-left bg-brand-500 ${reduced ? "" : "animate-fill-x"}`} style={{ animationDuration: `${total}ms`, animationTimingFunction: "linear" }} />
        </div>
        <p key={step} className={`mt-4 text-center text-[14px] text-ink ${reduced ? "" : "animate-rise-in"}`}>
          {steps[step]}
        </p>
      </div>
    </div>
  );
}
