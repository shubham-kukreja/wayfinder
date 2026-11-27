import type { FundProfile } from "../../lib/coreApi.js";
import { QUAL_WEIGHT, QUANT_WEIGHT, type FinalScore } from "../../lib/fundScore.js";
import { formatDate, metricLabel } from "./fundFormat.js";

// How the final score is reached: quantitative and qualitative side by side,
// each with what goes into it, then the blend.

const pct = (w: number) => `${Math.round(w * 100)}%`;

export function ScoreBuildUp({ score, profile }: { score: FinalScore; profile: FundProfile }) {
  const metrics = profile.category.metrics.filter((m) => m.weight > 0);
  const total = metrics.reduce((s, m) => s + m.weight, 0);
  const cutoff = profile.category.cutoff;
  const falls = score.quant >= cutoff && score.final < cutoff;
  return (
    <section className="mt-6 rounded-xl border border-line bg-paper" aria-label="How the score is built">
      <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-[1fr_1.4fr_220px] lg:divide-x lg:divide-y-0">
        <div className="px-5 py-4">
          <Head title="Quantitative" weight={QUANT_WEIGHT} value={score.quant} note="Computed from fund data, ranked within the category" />
          <ul className="mt-3 space-y-2">
            {metrics.map((m) => (
              <Bar
                key={m.id}
                label={`${metricLabel(m.id)} (${Math.round((m.weight / total) * 100)}%)`}
                value={profile.score.percentiles[m.id] ?? null}
              />
            ))}
          </ul>
        </div>
        <div className="px-5 py-4">
          <Head title="Qualitative" weight={QUAL_WEIGHT} value={score.qual} note={`AI agent research from news, notices and fund pages, run ${formatDate(score.asOf)}`} />
          <ul className="mt-3 space-y-2">
            {score.ratings.map((r) => (
              <Bar key={r.area} label={r.area} value={r.score} reason={r.reason} />
            ))}
          </ul>
        </div>
        <div className="flex flex-col justify-center bg-paper-2 px-5 py-4">
          <p className="text-[13px] text-muted">Final score</p>
          <p className="mt-1 text-[36px] font-semibold leading-none tabular-nums text-ink">{score.final.toFixed(1)}</p>
          <p className="mt-2 text-[12px] tabular-nums text-muted">
            {pct(QUANT_WEIGHT)} × {score.quant.toFixed(1)} + {pct(QUAL_WEIGHT)} × {score.qual.toFixed(1)}
          </p>
          <p className={`mt-2 text-[12px] ${falls ? "font-semibold text-danger-500" : "text-muted"}`}>
            {falls ? `Below the ${cutoff} cutoff once research is counted` : score.final >= cutoff ? `Above the ${cutoff} cutoff` : `Below the ${cutoff} cutoff`}
          </p>
        </div>
      </div>
      <p className="border-t border-line px-5 py-2.5 text-[12px] text-muted">
        Qualitative ratings are the research agent's judgment and the {pct(QUANT_WEIGHT)}/{pct(QUAL_WEIGHT)} weighting is provisional. Fund Rankings still
        ranks on the quantitative score.
      </p>
    </section>
  );
}

function Head({ title, weight, value, note }: { title: string; weight: number; value: number; note: string }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink">
          {title} <span className="font-normal text-muted">· {pct(weight)}</span>
        </h2>
        <span className="text-[20px] font-semibold tabular-nums text-ink">{value.toFixed(1)}</span>
      </div>
      <p className="mt-0.5 text-[12px] text-muted">{note}</p>
    </>
  );
}

function Bar({ label, value, reason }: { label: string; value: number | null; reason?: string }) {
  const color = value == null ? "" : value >= 60 ? "bg-brand-500" : value >= 45 ? "bg-ink-2/40" : "bg-danger-500";
  return (
    <li>
      <div className="grid grid-cols-[minmax(0,1fr)_96px_28px] items-center gap-3 text-[13px]">
        <span className="truncate text-ink-2">{label}</span>
        <span className="h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
          <span className={`block h-full rounded-full ${color}`} style={{ width: `${value ?? 0}%` }} />
        </span>
        <span className="text-right tabular-nums text-ink">{value == null ? "–" : Math.round(value)}</span>
      </div>
      {reason && <p className="text-[12px] leading-snug text-muted">{reason}</p>}
    </li>
  );
}
