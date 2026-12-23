import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button.js";
import { Slider } from "../../components/ui/Slider.js";
import {
  FILTERS,
  describeChange,
  formProblem,
  metricName,
  sameForm,
  weightTotal,
  type ScoringForm,
} from "./scoringForm.js";
import type { ScoringDraft } from "./useScoringDraft.js";

// The "Edit weights" drawer on a rankings page: weights, shortlist cutoff
// and hard filters. Apply shows the rankings under the edited settings
// (nothing is saved); the page's banner then offers Save or Discard.

export function ScoringEditor({ draft }: { draft: ScoringDraft }) {
  const { kind, current, defaults, workbook, view } = draft;
  const start = draft.form ?? current;
  const [form, setForm] = useState<ScoringForm | null>(start);
  useEffect(() => {
    if (draft.editorOpen) setForm(draft.form ?? current);
  }, [draft.editorOpen, draft.form, current]);
  useEffect(() => {
    if (!draft.editorOpen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && draft.closeEditor();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft]);

  if (!draft.editorOpen || !form || !current || !view) return null;
  const metrics =
    kind === "fund" ? (view.metrics.equity ?? []) : (view.metrics.stock ?? []);
  const total = weightTotal(form);
  const problem = formProblem(kind, form, workbook);
  const changes = describeChange(kind, form, current);
  const set = (f: (p: ScoringForm) => ScoringForm) =>
    setForm((p) => (p ? f(p) : p));
  // Scored metrics first, then the ones shown at 0 in their own group.
  const scored = metrics.filter(
    (id) => (current.weights[id] ?? 0) > 0 || (form.weights[id] ?? 0) > 0,
  );
  const unscored = metrics.filter((id) => !scored.includes(id));

  const row = (id: string) => {
    const w = form.weights[id] ?? 0;
    const was = current.weights[id] ?? 0;
    return (
      <li key={id} className="py-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] text-ink">{metricName(kind, id)}</span>
          <span className="flex items-center gap-2">
            {w !== was && (
              <span className="text-[11px] text-muted">was {was}</span>
            )}
            <NumberBox
              value={w}
              step={workbook ? 0.5 : 1}
              suffix={workbook ? "%" : ""}
              label={`${metricName(kind, id)} weight`}
              onChange={(v) =>
                set((f) => ({ ...f, weights: { ...f.weights, [id]: v } }))
              }
            />
          </span>
        </div>
        <Slider
          className="mt-1.5 w-full"
          min={0}
          max={workbook ? 100 : 50}
          step={workbook ? 0.5 : 1}
          value={w}
          aria-label={`${metricName(kind, id)} weight`}
          onChange={(e) =>
            set((f) => ({
              ...f,
              weights: { ...f.weights, [id]: Number(e.target.value) },
            }))
          }
        />
      </li>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Edit weights"
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-ink/20"
        onClick={draft.closeEditor}
      />
      <div className="relative flex h-full w-full max-w-[440px] flex-col bg-paper shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 className="text-[17px] font-semibold text-ink">
              Edit {kind === "fund" ? "fund" : "stock"} weights
            </h2>
            <p className="mt-0.5 text-[12px] text-muted">
              Apply to see the rankings with these settings. Nothing is saved
              until you save.
            </p>
          </div>
          <button
            type="button"
            onClick={draft.closeEditor}
            className="text-[20px] leading-none text-muted hover:text-ink"
            aria-label="Close"
          >
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          <section>
            <div className="flex items-baseline justify-between">
              <h3 className="text-[12px] font-semibold uppercase tracking-eyebrow text-muted">
                Weights
              </h3>
              <span
                className={`text-[12px] tabular-nums ${problem?.startsWith("Weights") ? "font-semibold text-danger-500" : "text-muted"}`}
              >
                {workbook
                  ? `Total ${total.toFixed(1)}% of 100%`
                  : `Total ${total}`}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-muted">
              {workbook
                ? "Share of the score, as in the workbook. The total is the highest possible score."
                : "Relative weights; each metric counts in proportion."}
            </p>
            <ul className="mt-1 divide-y divide-line">{scored.map(row)}</ul>
            {unscored.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-[12px] text-muted hover:text-ink">
                  Shown but not scored ({unscored.length})
                </summary>
                <ul className="divide-y divide-line">{unscored.map(row)}</ul>
              </details>
            )}
          </section>

          <section className="mt-6">
            <h3 className="text-[12px] font-semibold uppercase tracking-eyebrow text-muted">
              Shortlist and filters
            </h3>
            <ul className="mt-1 divide-y divide-line">
              <Field
                label="Shortlist cutoff"
                help={
                  workbook
                    ? `Out of 100; the highest possible score is ${total.toFixed(1)}.`
                    : "Out of 100."
                }
                value={form.cutoff}
                was={current.cutoff}
                unit="score"
                step={1}
                onChange={(v) => set((f) => ({ ...f, cutoff: v }))}
              />
              {FILTERS[kind].map((m) => (
                <Field
                  key={m.key}
                  label={m.label}
                  help={m.help}
                  value={form.filters[m.key] ?? 0}
                  was={current.filters[m.key]}
                  unit={m.unit}
                  step={m.step}
                  onChange={(v) =>
                    set((f) => ({
                      ...f,
                      filters: { ...f.filters, [m.key]: v },
                    }))
                  }
                />
              ))}
            </ul>
          </section>
        </div>

        <footer className="border-t border-line px-6 py-4">
          {problem ? (
            <p className="mb-3 text-[12px] text-danger-500">{problem}</p>
          ) : changes.length > 0 ? (
            <p className="mb-3 text-[12px] text-ink-2">{changes.join(" · ")}</p>
          ) : (
            <p className="mb-3 text-[12px] text-muted">
              Change a weight, the cutoff or a filter to apply.
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="dark"
              disabled={!!problem || (changes.length === 0 && !draft.form)}
              onClick={() => draft.apply(form)}
            >
              Apply
            </Button>
            <Button size="sm" variant="ghost" onClick={draft.closeEditor}>
              Cancel
            </Button>
            <span className="ml-auto flex gap-3 text-[12px]">
              <button
                type="button"
                className="text-muted hover:text-ink disabled:opacity-40"
                disabled={sameForm(form, defaults)}
                onClick={() => defaults && setForm(defaults)}
              >
                Reset to defaults
              </button>
              <Link
                to="/rankings/history"
                className="text-muted hover:text-ink"
              >
                History
              </Link>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

function NumberBox({
  value,
  step,
  suffix,
  label,
  onChange,
}: {
  value: number;
  step: number;
  suffix?: string;
  label: string;
  onChange: (v: number) => void;
}) {
  return (
    <span className="flex items-center gap-1">
      <input
        type="number"
        min={0}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        aria-label={label}
        onChange={(e) =>
          onChange(e.target.value === "" ? 0 : Number(e.target.value))
        }
        className="h-8 w-20 rounded-md border border-line bg-paper px-2 text-right text-[13px] tabular-nums text-ink"
      />
      {suffix !== undefined && (
        <span className="w-3 text-[12px] text-muted">{suffix}</span>
      )}
    </span>
  );
}

function Field({
  label,
  help,
  value,
  was,
  unit,
  step,
  onChange,
}: {
  label: string;
  help: string;
  value: number;
  was?: number;
  unit: string;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-ink">
          {label}
          {was != null && was !== value && (
            <span className="ml-1.5 text-[11px] text-muted">was {was}</span>
          )}
        </span>
        <span className="block text-[11px] text-muted">{help}</span>
      </span>
      <NumberBox value={value} step={step} label={label} onChange={onChange} />
      <span className="w-14 shrink-0 text-[11px] text-muted">{unit}</span>
    </li>
  );
}
