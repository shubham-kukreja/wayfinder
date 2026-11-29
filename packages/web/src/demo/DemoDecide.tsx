import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { segmentColor } from "../components/AllocationBar.js";
import { PENDING } from "../lib/overviewData.js";
import { MODEL, SEED_CHANGED, V14 } from "./demoData.js";
import { demo, useDemoState } from "./demoStore.js";
import { showToast } from "./ui.js";

/** The findings that change an input: those approved on Overview, else IT and pharma. */
export function useChangedFindings() {
  const { decisions } = useDemoState();
  const approved = PENDING.filter((f) => decisions[f.id] === "approved" && f.previous != null && f.previous !== f.proposed);
  return approved.length > 0 ? approved : PENDING.filter((f) => SEED_CHANGED.includes(f.id));
}

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-eyebrow text-muted">{label}</p>
      <p className={`mt-1.5 font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${warn ? "text-warn-600" : "text-ink"}`}>{value}</p>
    </div>
  );
}

/** Old → new: the fill grows from the old weight (dashed tick) to the new one. */
function MoveRow({ id, name, before, after, go }: { id: string; name: string; before: number; after: number; go: boolean }) {
  const delta = after - before;
  const shown = go ? after : before;
  return (
    <div className="border-b border-line py-3 last:border-0">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-2.5">
          <span className="h-3.5 w-3.5 shrink-0" style={{ backgroundColor: segmentColor(id) }} />
          <span className="text-[15px] text-ink">{name}</span>
        </span>
        <span className="flex items-baseline gap-3">
          <span className="text-[13px] tabular-nums text-muted">
            {before.toFixed(1)}% → {after.toFixed(1)}%
          </span>
          <span className={`w-16 text-right text-[15px] font-semibold tabular-nums ${delta >= 0 ? "text-brand-800" : "text-danger-500"}`}>
            {delta >= 0 ? "+" : "−"}
            {Math.abs(delta).toFixed(1)}pp
          </span>
        </span>
      </div>
      {/* The axis runs 0-60%, so a few tenths of a point still show. */}
      <div className="relative mt-2 h-2 bg-paper-2">
        <div
          className="h-full transition-[width] duration-700 ease-out"
          style={{ width: `${(shown / 60) * 100}%`, backgroundColor: segmentColor(id) }}
        />
        <span className="absolute -top-1 h-4 border-l-2 border-dashed border-ink" style={{ left: `${(before / 60) * 100}%` }} title={`Was ${before.toFixed(1)}%`} />
      </div>
    </div>
  );
}

/** Compare & Publish in demo mode: the v13 → v14 diff the approved findings make. */
export function DemoDecide() {
  const navigate = useNavigate();
  const { published } = useDemoState();
  const changed = useChangedFindings();
  const [go, setGo] = useState(false);
  const [label, setLabel] = useState(V14.label);
  const [reason, setReason] = useState(V14.reason);
  const [publishing, setPublishing] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGo(true), 350);
    return () => window.clearTimeout(t);
  }, []);

  if (published)
    return (
      <div className="mt-6 rounded-lg border border-line bg-paper p-5">
        <p className="text-[13px] text-muted">
          Model {MODEL.next} is published and the draft matches it; there is nothing new to publish.{" "}
          <Link to="/reviews/impact" className="font-semibold text-ink underline decoration-line underline-offset-4">
            Publish impact →
          </Link>
        </p>
      </div>
    );

  function publish() {
    setPublishing(true);
    window.setTimeout(() => {
      demo.publish();
      navigate("/reviews/impact");
    }, 1400);
  }

  const field = "mt-1 h-9 w-full rounded-sm border border-line bg-paper px-3 text-[13px] text-ink placeholder:text-muted focus:border-ink focus:outline-none";
  return (
    <div className="mt-6">
      <p className="text-[13px] text-muted">Current draft vs. the last published version ({MODEL.version})</p>
      <div className="mt-6 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Total changes" value={V14.totals.changes} warn />
        <Stat label="Scores" value={V14.totals.scores} />
        <Stat label="Vetoes" value={V14.totals.vetoes} />
        <Stat label="Parameters" value={V14.totals.params} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="rounded-lg border border-line bg-paper p-5">
          <h2 className="text-lg font-semibold text-ink">Allocation moves</h2>
          <p className="mt-0.5 text-[13px] text-muted">{V14.moves.length} asset classes moved</p>
          <div className="mt-4">
            {V14.moves.map((m) => (
              <MoveRow key={m.id} {...m} go={go} />
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-paper p-5">
          <h2 className="text-lg font-semibold text-ink">Changed inputs</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {changed.length} score{changed.length === 1 ? "" : "s"}, 0 vetoes, from approved research findings
          </p>
          <div className="mt-4">
            {changed.map((f) => (
              <Link
                key={f.id}
                to="/overview?review=1"
                className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0 hover:bg-paper-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] text-ink">{f.label}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-muted">
                    {f.source} · {f.confidence} confidence
                  </span>
                </span>
                <span className="flex shrink-0 items-baseline gap-2 text-[13px] tabular-nums">
                  <span className="text-muted">{f.previous}</span>
                  <span className="text-muted">→</span>
                  <span className="font-semibold text-brand-800">{f.proposed}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-line bg-paper p-5">
        <h2 className="text-lg font-semibold text-ink">Commit this state</h2>
        <p className="mt-0.5 max-w-xl text-[13px] text-muted">
          Saving freezes a checkpoint and leaves the Allocation page untouched. Publishing makes this the allocation of record.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-eyebrow text-muted">Label</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-eyebrow text-muted">Reason</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={field} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[13px] text-warn-600">
            Publishing freezes {changed.length} changed input{changed.length === 1 ? "" : "s"} as model {MODEL.next} and updates the Allocation page.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => showToast("Review saved")}
              disabled={publishing}
              className="inline-flex h-9 items-center rounded-sm border border-line px-3.5 text-[13px] font-semibold text-ink transition-colors duration-100 ease-in hover:bg-paper-2 disabled:pointer-events-none disabled:opacity-40"
            >
              Save review
            </button>
            <button
              type="button"
              onClick={publish}
              disabled={publishing}
              className="inline-flex h-9 items-center rounded-sm bg-ink px-4 text-[13px] font-semibold text-paper transition duration-100 ease-in hover:brightness-[1.15] disabled:pointer-events-none disabled:opacity-60"
            >
              {publishing ? "Publishing…" : "Publish version"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
