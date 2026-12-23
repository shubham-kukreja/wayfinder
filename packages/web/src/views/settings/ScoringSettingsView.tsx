import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button.js";
import { Slider } from "../../components/ui/Slider.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import {
  CoreApiError,
  coreAuth,
  scoringSettingsApi,
  type FundScoreStatus,
  type ScoringKind,
  type ScoringPreview,
  type ScoringPreviewItem,
  type ScoringSettingsVersion,
  type ScoringSettingsView as View,
} from "../../lib/coreApi.js";
import { metricLabel, formatDate } from "../funds/fundFormat.js";
import { STOCK_METRIC_LABEL } from "../stocks/stockFormat.js";

// Scoring Settings: the weights, shortlist cutoff and hard filters behind
// Fund Rankings and Stock Rankings (core-jobs-service /v1/scoring-settings).
// Everyone can read them; admins change them in three steps: edit, preview
// what moves, then save, which stores a new version and re-scores. Every
// version is kept, and restoring one loads it into the form to preview.

interface Form {
  cutoff: number;
  /** Funds: percent of the score (0-100). Stocks: relative points. */
  weights: Record<string, number>;
  filters: Record<string, number>;
}

interface FilterMeta {
  key: string;
  label: string;
  unit: string;
  help: string;
  step: number;
}

const FILTERS: Record<ScoringKind, FilterMeta[]> = {
  fund: [
    {
      key: "min_track_record_years",
      label: "Minimum track record",
      unit: "years",
      help: "Funds launched more recently are filtered out (and tagged New).",
      step: 0.5,
    },
    {
      key: "min_aum_cr",
      label: "Minimum fund size",
      unit: "₹ cr",
      help: "Assets under management.",
      step: 500,
    },
    {
      key: "manager_change_months",
      label: "Manager continuity window",
      unit: "months",
      help: "Filtered out if no manager from this long ago still runs the fund. 0 turns the check off.",
      step: 1,
    },
  ],
  stock: [
    {
      key: "min_years",
      label: "Annual statements on file",
      unit: "years",
      help: "Fewer years of results and the stock is filtered out.",
      step: 1,
    },
    {
      key: "min_market_cap_cr",
      label: "Minimum market cap",
      unit: "₹ cr",
      help: "Smaller companies are filtered out.",
      step: 500,
    },
    {
      key: "max_pledge_pct",
      label: "Maximum promoter pledge",
      unit: "%",
      help: "Share of promoter holding pledged.",
      step: 1,
    },
    {
      key: "max_negative_ocf_years",
      label: "Years of negative operating cash flow",
      unit: "of last 5",
      help: "More than this and the stock is filtered out (not applied to lenders).",
      step: 1,
    },
  ],
};

const STATUS_LABEL: Record<FundScoreStatus, string> = {
  shortlist: "Shortlist",
  below_cutoff: "Below cutoff",
  filtered_out: "Filtered out",
  incomplete: "Not scored",
};

function toForm(kind: ScoringKind, s: Record<string, unknown>): Form {
  if (kind === "fund") {
    const eq = ((s.profiles as Record<string, unknown> | undefined)?.equity ??
      {}) as {
      cutoff: number;
      weights: Record<string, number>;
      filters: Record<string, number>;
    };
    const w: Record<string, number> = {};
    for (const [k, v] of Object.entries(eq.weights ?? {}))
      w[k] = Math.round(v * 1000) / 10;
    return { cutoff: eq.cutoff, weights: w, filters: { ...eq.filters } };
  }
  const st = s as {
    cutoff: number;
    weights: Record<string, number>;
    filters: Record<string, number>;
  };
  return {
    cutoff: st.cutoff,
    weights: { ...st.weights },
    filters: { ...st.filters },
  };
}

function fromForm(kind: ScoringKind, f: Form): Record<string, unknown> {
  if (kind === "fund") {
    const w: Record<string, number> = {};
    for (const [k, v] of Object.entries(f.weights))
      w[k] = Math.round(v * 10) / 1000;
    return {
      profiles: {
        equity: { cutoff: f.cutoff, weights: w, filters: f.filters },
      },
    };
  }
  return { cutoff: f.cutoff, weights: f.weights, filters: f.filters };
}

const same = (a: Form | null, b: Form | null) =>
  JSON.stringify(a) === JSON.stringify(b);

function label(kind: ScoringKind, id: string): string {
  return kind === "fund"
    ? metricLabel(id)
    : ((STOCK_METRIC_LABEL as Record<string, string>)[id] ?? id);
}

export function ScoringSettingsView() {
  const [params, setParams] = useSearchParams();
  const kind: ScoringKind = params.get("kind") === "stock" ? "stock" : "fund";
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [preview, setPreview] = useState<ScoringPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState<
    "idle" | "saving" | "scoring" | "done" | "failed"
  >("idle");
  const [loadedFrom, setLoadedFrom] = useState<string | null>(null);

  useEffect(() => {
    coreAuth
      .me()
      .then((u) => setIsAdmin(u.role === "admin"))
      .catch(() => {});
  }, []);

  const load = useCallback(
    (signal?: AbortSignal) => {
      setError(null);
      scoringSettingsApi
        .get(kind, signal)
        .then((v) => {
          setView(v);
          setForm(toForm(kind, v.settings));
          setPreview(null);
          setLoadedFrom(null);
        })
        .catch((e: unknown) => {
          if (signal?.aborted) return;
          if (e instanceof CoreApiError && e.status === 401) resetCoreSession();
          else
            setError(
              e instanceof Error ? e.message : "Failed to load settings",
            );
        });
    },
    [kind],
  );
  useEffect(() => {
    setView(null);
    setForm(null);
    setSaving("idle");
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load]);

  const current = useMemo(
    () => (view ? toForm(kind, view.settings) : null),
    [view, kind],
  );
  const defaults = useMemo(
    () => (view ? toForm(kind, view.defaults) : null),
    [view, kind],
  );
  const dirty = form != null && !same(form, current);
  const metrics = view
    ? kind === "fund"
      ? (view.metrics.equity ?? [])
      : (view.metrics.stock ?? [])
    : [];
  const total = form
    ? Object.values(form.weights).reduce((a, b) => a + b, 0)
    : 0;
  const workbook = view?.composite === "workbook";

  const problem = useMemo(() => {
    if (!form) return null;
    if (!(form.cutoff > 0 && form.cutoff <= 100))
      return "The cutoff must be between 0 and 100.";
    if (workbook && total > 100.0001)
      return `Weights add to ${total.toFixed(1)}%; at most 100%.`;
    if (total <= 0) return "At least one weight must be above zero.";
    if (kind === "stock" && Object.values(form.weights).some((w) => w <= 0))
      return "Every stock metric needs a weight above zero.";
    if (Object.values(form.filters).some((v) => v < 0 || Number.isNaN(v)))
      return "Filters cannot be negative.";
    return null;
  }, [form, workbook, total, kind]);

  // Any edit makes an earlier preview stale.
  const edit = (f: (prev: Form) => Form) => {
    setForm((p) => (p ? f(p) : p));
    setPreview(null);
    if (saving === "done" || saving === "failed") setSaving("idle");
  };

  const runPreview = async () => {
    if (!form) return;
    setPreviewing(true);
    setError(null);
    try {
      setPreview(await scoringSettingsApi.preview(kind, fromForm(kind, form)));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setPreviewing(false);
    }
  };

  const save = async () => {
    if (!form) return;
    setSaving("saving");
    setError(null);
    try {
      const res = await scoringSettingsApi.save(
        kind,
        fromForm(kind, form),
        note.trim(),
      );
      setSaving("scoring");
      for (let i = 0; i < 150; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const run = await scoringSettingsApi.job(res.job_run_id);
        if (run.status === "succeeded") {
          setSaving("done");
          setNote("");
          load();
          return;
        }
        if (["failed", "cancelled", "skipped"].includes(run.status)) {
          setSaving("failed");
          setError(
            `Saved, but the re-score ${run.status}${run.error?.message ? `: ${run.error.message}` : ""}.`,
          );
          load();
          return;
        }
      }
      setSaving("done");
      load();
    } catch (e) {
      setSaving("idle");
      setError(e instanceof Error ? e.message : "Save failed");
    }
  };

  const restore = (v: ScoringSettingsVersion) => {
    setForm(toForm(kind, v.settings));
    setPreview(null);
    setLoadedFrom(`version ${v.id}`);
    setNote(`Restore version ${v.id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const rankingsPath = kind === "fund" ? "/funds" : "/stocks";
  const busy = saving === "saving" || saving === "scoring";
  const canEdit = isAdmin && !busy;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1100px] px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="font-display text-[28px] leading-tight text-ink">
          Scoring Settings
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          The weights, shortlist cutoff and filters behind the rankings. Saving
          re-scores everything.
        </p>
      </header>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div
          className="flex h-10 items-center rounded-lg bg-paper-2 p-1"
          role="tablist"
          aria-label="Ranking"
        >
          {(["fund", "stock"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setParams(k === "fund" ? {} : { kind: k })}
              className={`h-8 rounded-md px-4 text-[13px] font-semibold transition-colors duration-100 ease-in ${kind === k ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {k === "fund" ? "Fund scoring" : "Stock scoring"}
            </button>
          ))}
        </div>
        {view && (
          <span className="text-[13px] text-muted">
            {view.version ? (
              <>
                In force: version {view.version.id}, saved{" "}
                {formatDate(view.version.created_at)}
                {view.version.created_by
                  ? ` by ${view.version.created_by}`
                  : ""}
              </>
            ) : (
              "In force: the defaults (no saved changes yet)"
            )}
          </span>
        )}
      </div>

      {!isAdmin && view && (
        <p className="mb-5 rounded-lg bg-paper-2 px-4 py-3 text-[13px] text-ink-2">
          Only admins can change scoring settings. You can see what is in force
          and its history.
        </p>
      )}
      {error && (
        <p className="mb-5 rounded-lg bg-danger-50 px-4 py-3 text-[13px] text-danger-500">
          {error}
        </p>
      )}
      {!view && !error && <p className="text-sm text-muted">Loading…</p>}

      {view && form && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {preview && <PreviewPanel preview={preview} kind={kind} />}
            <section className="rounded-xl border border-line bg-paper">
              <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">
                    Weights
                  </h2>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {workbook
                      ? "Share of the score. As in the workbook, they need not reach 100%: the highest possible score is their total."
                      : "Relative weights: each metric's share is its weight over the total."}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[13px] tabular-nums ${problem?.startsWith("Weights") ? "font-semibold text-danger-500" : "text-ink-2"}`}
                >
                  {workbook ? `Total ${total.toFixed(1)}%` : `Total ${total}`}
                </span>
              </div>
              <ul className="divide-y divide-line">
                {metrics.map((id) => {
                  const w = form.weights[id] ?? 0;
                  const prev = current?.weights[id] ?? 0;
                  const share = workbook
                    ? null
                    : total > 0
                      ? (w / total) * 100
                      : 0;
                  return (
                    <li key={id} className="flex items-center gap-4 px-5 py-3">
                      <span className="w-48 shrink-0 text-[13px] text-ink">
                        {label(kind, id)}
                        {w !== prev && (
                          <span className="ml-1.5 text-[11px] text-muted">
                            was {prev}
                          </span>
                        )}
                      </span>
                      <Slider
                        className="min-w-0 flex-1"
                        min={0}
                        max={workbook ? 100 : 50}
                        step={workbook ? 0.5 : 1}
                        value={w}
                        disabled={!canEdit}
                        aria-label={`${label(kind, id)} weight`}
                        onChange={(e) =>
                          edit((f) => ({
                            ...f,
                            weights: {
                              ...f.weights,
                              [id]: Number(e.target.value),
                            },
                          }))
                        }
                      />
                      <NumberBox
                        value={w}
                        step={workbook ? 0.5 : 1}
                        suffix={workbook ? "%" : ""}
                        disabled={!canEdit}
                        label={`${label(kind, id)} weight`}
                        onChange={(v) =>
                          edit((f) => ({
                            ...f,
                            weights: { ...f.weights, [id]: v },
                          }))
                        }
                      />
                      {share != null && (
                        <span className="w-12 shrink-0 text-right text-[12px] tabular-nums text-muted">
                          {share.toFixed(0)}%
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="rounded-xl border border-line bg-paper">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-[15px] font-semibold text-ink">
                  Shortlist and filters
                </h2>
                <p className="mt-0.5 text-[12px] text-muted">
                  A {kind} is shortlisted when it scores at or above the cutoff
                  and passes every filter.
                </p>
              </div>
              <ul className="divide-y divide-line">
                <FieldRow
                  label="Shortlist cutoff"
                  help={
                    workbook
                      ? `Score out of 100; the highest possible is ${total.toFixed(1)}.`
                      : "Score out of 100."
                  }
                  value={form.cutoff}
                  prev={current?.cutoff}
                  unit="score"
                  step={1}
                  disabled={!canEdit}
                  onChange={(v) => edit((f) => ({ ...f, cutoff: v }))}
                />
                {FILTERS[kind].map((m) => (
                  <FieldRow
                    key={m.key}
                    label={m.label}
                    help={m.help}
                    value={form.filters[m.key] ?? 0}
                    prev={current?.filters[m.key]}
                    unit={m.unit}
                    step={m.step}
                    disabled={!canEdit}
                    onChange={(v) =>
                      edit((f) => ({
                        ...f,
                        filters: { ...f.filters, [m.key]: v },
                      }))
                    }
                  />
                ))}
              </ul>
            </section>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <section className="rounded-xl border border-line bg-paper p-5">
              <h2 className="text-[15px] font-semibold text-ink">
                Apply changes
              </h2>
              {loadedFrom && (
                <p className="mt-1 text-[12px] text-muted">
                  Loaded {loadedFrom} into the form.
                </p>
              )}
              {problem && (
                <p className="mt-2 text-[13px] text-danger-500">{problem}</p>
              )}
              <ol className="mt-3 space-y-3 text-[13px] text-ink-2">
                <li>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full justify-center"
                    disabled={!canEdit || !dirty || !!problem || previewing}
                    onClick={runPreview}
                  >
                    {previewing ? "Previewing…" : "1. Preview what changes"}
                  </Button>
                </li>
                <li>
                  <input
                    type="text"
                    value={note}
                    maxLength={500}
                    disabled={!canEdit || !preview}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Why (optional), e.g. lower AUM floor"
                    className="h-9 w-full rounded-md border border-line bg-paper px-3 text-[13px] text-ink placeholder:text-muted disabled:opacity-50"
                  />
                </li>
                <li>
                  <Button
                    size="sm"
                    variant="dark"
                    className="w-full justify-center"
                    disabled={!canEdit || !dirty || !preview || !!problem}
                    onClick={save}
                  >
                    {saving === "saving"
                      ? "Saving…"
                      : saving === "scoring"
                        ? "Re-scoring…"
                        : "2. Save and re-score"}
                  </Button>
                </li>
              </ol>
              {saving === "done" && (
                <p className="mt-3 text-[13px] text-brand-800">
                  Saved and re-scored.{" "}
                  <Link to={rankingsPath} className="font-semibold underline">
                    See the rankings
                  </Link>
                </p>
              )}
              <div className="mt-4 flex gap-3 border-t border-line pt-3 text-[12px]">
                <button
                  type="button"
                  className="text-muted hover:text-ink disabled:opacity-40"
                  disabled={!canEdit || !dirty}
                  onClick={() =>
                    current &&
                    (setForm(current), setPreview(null), setLoadedFrom(null))
                  }
                >
                  Discard changes
                </button>
                <button
                  type="button"
                  className="text-muted hover:text-ink disabled:opacity-40"
                  disabled={!canEdit || same(form, defaults)}
                  onClick={() =>
                    defaults &&
                    (setForm(defaults),
                    setPreview(null),
                    setLoadedFrom("the defaults"))
                  }
                >
                  Reset to defaults
                </button>
              </div>
            </section>

            <History
              view={view}
              kind={kind}
              canRestore={canEdit}
              onRestore={restore}
            />
          </aside>
        </div>
      )}
    </div>
  );
}

function NumberBox({
  value,
  step,
  suffix,
  disabled,
  label: aria,
  onChange,
}: {
  value: number;
  step: number;
  suffix?: string;
  disabled?: boolean;
  label: string;
  onChange: (v: number) => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <input
        type="number"
        min={0}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        disabled={disabled}
        aria-label={aria}
        onChange={(e) =>
          onChange(e.target.value === "" ? 0 : Number(e.target.value))
        }
        className="h-8 w-20 rounded-md border border-line bg-paper px-2 text-right text-[13px] tabular-nums text-ink disabled:opacity-60"
      />
      {suffix && <span className="w-3 text-[12px] text-muted">{suffix}</span>}
    </span>
  );
}

function FieldRow({
  label: name,
  help,
  value,
  prev,
  unit,
  step,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  value: number;
  prev?: number;
  unit: string;
  step: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <li className="flex items-center gap-4 px-5 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-ink">
          {name}
          {prev != null && prev !== value && (
            <span className="ml-1.5 text-[11px] text-muted">was {prev}</span>
          )}
        </span>
        <span className="block text-[12px] text-muted">{help}</span>
      </span>
      <NumberBox
        value={value}
        step={step}
        disabled={disabled}
        label={name}
        onChange={onChange}
      />
      <span className="w-16 shrink-0 text-[12px] text-muted">{unit}</span>
    </li>
  );
}

function History({
  view,
  kind,
  canRestore,
  onRestore,
}: {
  view: View;
  kind: ScoringKind;
  canRestore: boolean;
  onRestore: (v: ScoringSettingsVersion) => void;
}) {
  return (
    <section className="rounded-xl border border-line bg-paper">
      <h2 className="border-b border-line px-5 py-4 text-[15px] font-semibold text-ink">
        History
      </h2>
      {view.history.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-muted">
          No changes saved yet; the defaults from the scoring config are in
          force.
        </p>
      ) : (
        <ul className="max-h-[420px] divide-y divide-line overflow-auto">
          {view.history.map((v, i) => {
            const older = view.history[i + 1];
            const changes = describe(
              kind,
              v.settings,
              older ? older.settings : view.defaults,
            );
            return (
              <li key={v.id} className="px-5 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold text-ink">
                    Version {v.id}
                    {i === 0 && (
                      <span className="ml-2 rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-semibold uppercase tracking-eyebrow text-brand-800">
                        In force
                      </span>
                    )}
                  </span>
                  {i > 0 && canRestore && (
                    <button
                      type="button"
                      className="text-[12px] font-semibold text-ink-2 hover:text-ink"
                      onClick={() => onRestore(v)}
                    >
                      Restore
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-[12px] text-muted">
                  {formatDate(v.created_at)}
                  {v.created_by ? ` · ${v.created_by}` : ""}
                </p>
                {v.note && (
                  <p className="mt-1 text-[12px] text-ink-2">“{v.note}”</p>
                )}
                {changes.length > 0 && (
                  <p className="mt-1 text-[12px] text-muted">
                    {changes.join(" · ")}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** What changed from one version to the next, in words. */
function describe(
  kind: ScoringKind,
  now: Record<string, unknown>,
  before: Record<string, unknown>,
): string[] {
  const a = toForm(kind, now);
  const b = toForm(kind, before);
  const out: string[] = [];
  if (a.cutoff !== b.cutoff) out.push(`cutoff ${b.cutoff} → ${a.cutoff}`);
  for (const [k, v] of Object.entries(a.weights))
    if (v !== b.weights[k])
      out.push(`${label(kind, k)} ${b.weights[k] ?? 0} → ${v}`);
  for (const m of FILTERS[kind])
    if (a.filters[m.key] !== b.filters[m.key])
      out.push(
        `${m.label.toLowerCase()} ${b.filters[m.key]} → ${a.filters[m.key]}`,
      );
  return out;
}

function PreviewPanel({
  preview,
  kind,
}: {
  preview: ScoringPreview;
  kind: ScoringKind;
}) {
  const statuses: FundScoreStatus[] = [
    "shortlist",
    "below_cutoff",
    "filtered_out",
    "incomplete",
  ];
  const noun = kind === "fund" ? "funds" : "stocks";
  const shown = statuses.filter(
    (s) => (preview.before[s] ?? 0) + (preview.after[s] ?? 0) > 0,
  );
  return (
    <section className="rounded-xl border border-line bg-paper">
      <div className="border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-semibold text-ink">Preview</h2>
        <p className="mt-0.5 text-[12px] text-muted">
          On today's data, nothing saved yet. {preview.changed} of{" "}
          {preview.total} {noun} change score, rank or status.
        </p>
      </div>
      <div
        className={`grid grid-cols-2 gap-px border-b border-line bg-line ${shown.length >= 4 ? "sm:grid-cols-4" : shown.length === 3 ? "sm:grid-cols-3" : ""}`}
      >
        {shown.map((s) => {
          const b = preview.before[s] ?? 0;
          const a = preview.after[s] ?? 0;
          return (
            <div key={s} className="bg-paper px-5 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
                {STATUS_LABEL[s]}
              </div>
              <div className="mt-1 text-[20px] font-semibold tabular-nums text-ink">
                {a}
                {a !== b && (
                  <span
                    className={`ml-2 text-[13px] ${a > b ? "text-brand-800" : "text-danger-500"}`}
                  >
                    {a > b ? `+${a - b}` : a - b}
                  </span>
                )}
              </div>
              <div className="text-[12px] text-muted">was {b}</div>
            </div>
          );
        })}
      </div>
      <div className="grid gap-6 p-5 xl:grid-cols-2">
        <div>
          <h3 className="text-[13px] font-semibold text-ink">
            Shortlist changes
          </h3>
          {preview.groups.every(
            (g) => g.joined.length + g.left.length === 0,
          ) ? (
            <p className="mt-2 text-[13px] text-muted">
              The shortlist stays the same.
            </p>
          ) : (
            <ul className="mt-2 space-y-3">
              {preview.groups
                .filter((g) => g.joined.length + g.left.length > 0)
                .map((g) => (
                  <li key={g.key}>
                    <div className="text-[12px] font-semibold text-ink-2">
                      {g.name}{" "}
                      <span className="font-normal text-muted">
                        · shortlist {g.before} → {g.after}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[13px]">
                      {g.joined.map((i) => (
                        <ItemLine key={i.id} item={i} sign="+" />
                      ))}
                      {g.left.map((i) => (
                        <ItemLine key={i.id} item={i} sign="−" />
                      ))}
                    </ul>
                  </li>
                ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-[13px] font-semibold text-ink">
            Biggest rank moves
          </h3>
          {preview.movers.length === 0 ? (
            <p className="mt-2 text-[13px] text-muted">No ranks change.</p>
          ) : (
            <table className="mt-2 w-full text-[13px] tabular-nums">
              <tbody>
                {preview.movers.slice(0, 12).map((m) => {
                  const up = (m.prev_rank ?? 0) - (m.rank ?? 0);
                  return (
                    <tr
                      key={m.id}
                      className="border-b border-line last:border-b-0"
                    >
                      <td
                        className="max-w-0 py-1.5 pr-3"
                        title={`${m.name} · ${m.group_name}`}
                      >
                        <span className="block truncate text-ink">
                          {m.name}
                        </span>
                        <span className="block truncate text-[11px] text-muted">
                          {m.group_name}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-1.5 text-right text-muted">
                        #{m.prev_rank} →{" "}
                        <span className="text-ink">#{m.rank}</span>
                      </td>
                      <td
                        className={`w-12 py-1.5 text-right font-semibold ${up > 0 ? "text-brand-800" : "text-danger-500"}`}
                      >
                        {up > 0 ? `↑${up}` : `↓${-up}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}

function ItemLine({
  item,
  sign,
}: {
  item: ScoringPreviewItem;
  sign: "+" | "−";
}) {
  const fmt = (v: number | null) => (v == null ? "–" : v.toFixed(1));
  return (
    <li className="flex items-baseline gap-2">
      <span
        className={`w-3 font-semibold ${sign === "+" ? "text-brand-800" : "text-danger-500"}`}
      >
        {sign}
      </span>
      <span className="min-w-0 flex-1 truncate text-ink" title={item.name}>
        {item.name}
      </span>
      <span className="shrink-0 tabular-nums text-muted">
        {fmt(item.prev_score)} → {fmt(item.score)}
      </span>
    </li>
  );
}
