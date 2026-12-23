import type { ScoringKind } from "../../lib/coreApi.js";
import { metricLabel } from "../funds/fundFormat.js";
import { STOCK_METRIC_LABEL } from "../stocks/stockFormat.js";

// The editable part of fund and stock scoring (core-jobs-service
// /v1/scoring-settings) as one form shape, and the rules the API applies.

export interface ScoringForm {
  cutoff: number;
  /** Funds: percent of the score (0-100). Stocks: relative points. */
  weights: Record<string, number>;
  filters: Record<string, number>;
}

export interface FilterMeta {
  key: string;
  label: string;
  unit: string;
  help: string;
  step: number;
}

export const FILTERS: Record<ScoringKind, FilterMeta[]> = {
  fund: [
    {
      key: "min_track_record_years",
      label: "Minimum track record",
      unit: "years",
      help: "Newer funds are filtered out (and tagged New).",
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
      label: "Manager continuity",
      unit: "months",
      help: "Filtered out if no manager from this long ago still runs the fund. 0 turns it off.",
      step: 1,
    },
  ],
  stock: [
    {
      key: "min_years",
      label: "Annual results on file",
      unit: "years",
      help: "Fewer years and the stock is filtered out.",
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
      label: "Negative cash-flow years",
      unit: "of last 5",
      help: "More than this and the stock is filtered out (not for lenders).",
      step: 1,
    },
  ],
};

export function toForm(
  kind: ScoringKind,
  s: Record<string, unknown>,
): ScoringForm {
  if (kind === "fund") {
    const eq = ((s.profiles as Record<string, unknown> | undefined)?.equity ??
      {}) as Partial<ScoringForm>;
    const w: Record<string, number> = {};
    for (const [k, v] of Object.entries(eq.weights ?? {}))
      w[k] = Math.round(v * 1000) / 10;
    return { cutoff: eq.cutoff ?? 0, weights: w, filters: { ...eq.filters } };
  }
  const st = s as Partial<ScoringForm>;
  return {
    cutoff: st.cutoff ?? 0,
    weights: { ...st.weights },
    filters: { ...st.filters },
  };
}

export function fromForm(
  kind: ScoringKind,
  f: ScoringForm,
): Record<string, unknown> {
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

export const sameForm = (a: ScoringForm | null, b: ScoringForm | null) =>
  JSON.stringify(a) === JSON.stringify(b);

export function metricName(kind: ScoringKind, id: string): string {
  return kind === "fund"
    ? metricLabel(id)
    : ((STOCK_METRIC_LABEL as Record<string, string>)[id] ?? id);
}

export function weightTotal(f: ScoringForm): number {
  return Object.values(f.weights).reduce((a, b) => a + b, 0);
}

/** The first rule the form breaks, as the API would reject it, or null. */
export function formProblem(
  kind: ScoringKind,
  f: ScoringForm,
  workbook: boolean,
): string | null {
  const total = weightTotal(f);
  if (!(f.cutoff > 0 && f.cutoff <= 100))
    return "The cutoff must be between 0 and 100.";
  if (workbook && total > 100.0001)
    return `Weights add to ${total.toFixed(1)}%; lower one to stay at or under 100%.`;
  if (total <= 0) return "At least one weight must be above zero.";
  if (kind === "stock" && Object.values(f.weights).some((w) => w <= 0))
    return "Every stock metric needs a weight above zero.";
  if (Object.values(f.filters).some((v) => v < 0 || Number.isNaN(v)))
    return "Filters cannot be negative.";
  return null;
}

/** What differs between two settings, in words ("Sharpe ratio 25 → 20"). */
export function describeChange(
  kind: ScoringKind,
  now: ScoringForm,
  before: ScoringForm,
): string[] {
  const out: string[] = [];
  const unit = kind === "fund" ? "%" : "";
  for (const [k, v] of Object.entries(now.weights))
    if (v !== (before.weights[k] ?? 0))
      out.push(
        `${metricName(kind, k)} ${before.weights[k] ?? 0}${unit} → ${v}${unit}`,
      );
  if (now.cutoff !== before.cutoff)
    out.push(`cutoff ${before.cutoff} → ${now.cutoff}`);
  for (const m of FILTERS[kind])
    if (now.filters[m.key] !== before.filters[m.key])
      out.push(
        `${m.label.toLowerCase()} ${before.filters[m.key]} → ${now.filters[m.key]}`,
      );
  return out;
}

/** History hands a version to a rankings page through this key. */
export const handoffKey = (kind: ScoringKind) => `core.scoringDraft.${kind}`;
