import type { FundProfile } from "../../lib/coreApi.js";
import { AREA_LABEL, type Rating } from "../../lib/fundResearch.js";
import { formatDate, formatMetric, metricLabel } from "./fundFormat.js";

// How the final score is reached: quantitative and qualitative as two equal
// columns built from the same rows (name and weight, what it rests on, a bar
// and the score), then the blend across the foot.

const pct = (w: number) => `${Math.round(w * 100)}%`;

interface Row {
  label: string;
  weight: number | null; // share of its column; null when left out
  note: string;
  score: number | null;
}

export interface Blend {
  quant: number;
  qual: number;
  final: number;
  quantWeight: number;
  ratings: Rating[];
  /** When the research ran. */
  asOf: string;
}

export function ScoreBuildUp({ score, profile }: { score: Blend; profile: FundProfile }) {
  const QUANT_WEIGHT = score.quantWeight;
  const QUAL_WEIGHT = 1 - QUANT_WEIGHT;
  const metrics = profile.category.metrics.filter((m) => m.weight > 0);
  const total = metrics.reduce((s, m) => s + m.weight, 0);
  const quant: Row[] = metrics.map((m) => {
    const p = profile.score.percentiles[m.id] ?? null;
    const value = formatMetric(m.id, profile.score.metrics[m.id]);
    return {
      label: metricLabel(m.id),
      weight: m.weight / total,
      // A percentile is the share of the category the fund beats; a lower expense is better.
      note: p == null ? value : `${value}, ${m.id === "expense_ratio" ? "cheaper" : "better"} than ${Math.round(p)}% of ${profile.category.name} funds`,
      score: p,
    };
  });
  const rated = score.ratings.filter((r) => r.score != null).length;
  const qual: Row[] = score.ratings.map((r) => ({ label: AREA_LABEL[r.area], weight: r.score == null ? null : 1 / rated, note: r.reason, score: r.score }));
  const cutoff = profile.category.cutoff;
  const falls = score.quant >= cutoff && score.final < cutoff;

  return (
    <section className="mt-6 overflow-hidden rounded-xl border border-line bg-paper" aria-label="How the score is built">
      <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        <Column title="Quantitative" weight={QUANT_WEIGHT} value={score.quant} note="Computed from fund data, ranked within the category" rows={quant} />
        <Column
          title="Qualitative"
          weight={QUAL_WEIGHT}
          value={score.qual}
          note={`AI agent research from news, notices and fund pages, run ${formatDate(score.asOf)}`}
          rows={qual}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-line bg-paper-2 px-5 py-4">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[14px] tabular-nums text-ink-2">
          <span>
            {pct(QUANT_WEIGHT)} × <strong className="text-ink">{score.quant.toFixed(1)}</strong> quantitative
          </span>
          <span aria-hidden="true">+</span>
          <span>
            {pct(QUAL_WEIGHT)} × <strong className="text-ink">{score.qual.toFixed(1)}</strong> qualitative
          </span>
        </p>
        <p className="flex items-baseline gap-3">
          <span className={`text-[13px] ${falls ? "font-semibold text-danger-500" : "text-muted"}`}>
            {falls ? `Below the ${cutoff} cutoff once research is counted` : score.final >= cutoff ? `Above the ${cutoff} cutoff` : `Below the ${cutoff} cutoff`}
          </span>
          <span className="text-[13px] text-muted">Final score</span>
          <span className="text-[32px] font-semibold leading-none tabular-nums text-ink">{score.final.toFixed(1)}</span>
        </p>
      </div>
      <p className="border-t border-line px-5 py-2.5 text-[12px] text-muted">
        Qualitative ratings are the research agent's judgment and the {pct(QUANT_WEIGHT)}/{pct(QUAL_WEIGHT)} weighting is provisional. Fund Rankings still
        ranks on the quantitative score.
      </p>
    </section>
  );
}

const tone = (v: number) => (v >= 60 ? "bg-brand-500" : v >= 45 ? "bg-ink-2/40" : "bg-danger-500");

function Column({ title, weight, value, note, rows }: { title: string; weight: number; value: number; note: string; rows: Row[] }) {
  return (
    <div className="flex min-w-0 flex-col">
      <div className="px-5 pb-3 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-ink">
            {title} <span className="font-normal text-muted">· {pct(weight)} of final</span>
          </h2>
          <span className="text-[24px] font-semibold leading-none tabular-nums text-ink">{value.toFixed(1)}</span>
        </div>
        <p className="mt-1 text-[12px] text-muted">{note}</p>
      </div>
      {/* Rows share the column's height, so both sides end level. */}
      <ul className="flex flex-1 flex-col divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <li key={r.label} className="grid min-h-[68px] flex-1 grid-cols-[minmax(0,1fr)_112px_32px] items-center gap-x-4 px-5 py-2.5">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink">
                {r.label}
                <span className="ml-1.5 font-normal text-muted">{r.weight == null ? "not rated" : pct(r.weight)}</span>
              </p>
              <p className="mt-0.5 text-[12px] leading-snug text-muted">{r.note}</p>
            </div>
            <span className="h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
              <span className={`block h-full rounded-full ${r.score == null ? "" : tone(r.score)}`} style={{ width: `${r.score ?? 0}%` }} />
            </span>
            <span className="text-right text-[14px] font-semibold tabular-nums text-ink">{r.score == null ? "–" : Math.round(r.score)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
