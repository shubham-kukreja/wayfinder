import { useEffect, useState } from "react";
import type { Finding } from "../../lib/overviewData.js";

// Research findings awaiting a decision, in a panel over the page. Each shows
// the agent's reasoning, a quoted source and the reading it would replace.

export type Decision = "approved" | "rejected";

export function ReviewPanel({
  findings,
  decisions,
  onDecide,
  onClose,
}: {
  findings: Finding[];
  decisions: Record<number, Decision>;
  onDecide: (id: number, d: Decision) => void;
  onClose: () => void;
}) {
  const left = findings.filter((f) => !decisions[f.id]).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/30" tabIndex={-1} />
      <aside role="dialog" aria-modal="true" aria-labelledby="review-title" className="relative flex h-full w-full max-w-[560px] flex-col bg-paper shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 id="review-title" className="text-[18px] font-semibold text-ink">
              Research findings to review
            </h2>
            <p className="mt-1 text-[13px] text-muted">{left === 0 ? "All reviewed" : `${left} of ${findings.length} awaiting a decision`}</p>
          </div>
          <button type="button" onClick={onClose} autoFocus className="rounded-sm px-2 py-1 text-[13px] text-muted hover:bg-paper-2 hover:text-ink">
            Close
          </button>
        </header>
        <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          {findings.map((f) => (
            <FindingCard key={f.id} finding={f} decision={decisions[f.id] ?? null} onDecide={(d) => onDecide(f.id, d)} />
          ))}
        </ul>
      </aside>
    </div>
  );
}

function FindingCard({ finding: f, decision, onDecide }: { finding: Finding; decision: Decision | null; onDecide: (d: Decision) => void }) {
  const [saving, setSaving] = useState<Decision | null>(null);
  const changed = f.previous != null && f.previous !== f.proposed;

  function decide(d: Decision) {
    setSaving(d);
    setTimeout(() => {
      setSaving(null);
      onDecide(d);
    }, 700);
  }

  return (
    <li className={`rounded-xl border border-line p-4 transition-opacity duration-200 ${decision ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[14px] font-semibold text-ink">{f.label}</h3>
        <p className="text-[12px] text-muted">
          {f.confidence ? `${f.confidence} confidence · ` : ""}
          {f.sources} source{f.sources === 1 ? "" : "s"}
        </p>
      </div>
      <p className="mt-1 text-[13px] text-ink-2">
        <span className="font-semibold text-ink">{f.proposed}</span>
        {f.previous == null ? " · new reading" : changed ? ` · was ${f.previous}` : " · unchanged"}
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{f.reasoning}</p>
      <blockquote className="mt-3 border-l-2 border-line pl-3 text-[13px] italic text-ink-2">“{f.quote}”</blockquote>
      <a href={f.url} target="_blank" rel="noreferrer" className="mt-1 inline-block pl-3 text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
        {f.source} ↗
      </a>
      <div className="mt-3 flex items-center gap-2">
        {decision ? (
          <span className={`rounded px-2 py-1 text-[12px] font-semibold ${decision === "approved" ? "bg-brand-50 text-brand-800" : "bg-danger-50 text-danger-500"}`}>
            {decision === "approved" ? "Approved" : "Rejected"}
          </span>
        ) : saving ? (
          <span className="flex items-center gap-3 text-[12px] text-muted" role="status">
            <span className="relative h-1 w-20 overflow-hidden bg-paper-2">
              <span className="absolute inset-y-0 w-1/4 bg-ink motion-safe:animate-indeterminate-sweep" />
            </span>
            {saving === "approved" ? "Updating the signal" : "Recording the rejection"}
          </span>
        ) : (
          <>
            <button type="button" onClick={() => decide("approved")} className="h-8 rounded-md bg-ink px-3 text-[13px] font-semibold text-paper hover:bg-ink-2">
              Approve
            </button>
            <button type="button" onClick={() => decide("rejected")} className="h-8 rounded-md border border-line px-3 text-[13px] font-semibold text-ink hover:border-ink">
              Reject
            </button>
          </>
        )}
      </div>
    </li>
  );
}
