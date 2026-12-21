import type { StockMetricId } from "../../lib/coreApi.js";
import { STOCK_METRIC_LABEL } from "../stocks/stockFormat.js";
import { scoreColor } from "./mapShared.js";

// A stock's fingerprint: six equal wedges, one per measure. Each fills from
// the centre out to the stock's percentile against its peers, over a faint
// wedge for the full range. A full shape is strong everywhere; a lopsided
// one shows the trade-off. A measure with no data stays an empty outline.

const METRICS: StockMetricId[] = ["quality", "growth", "margin", "balance_sheet", "cash_conversion", "valuation"];
const W = 340; // wide enough for the side labels
const H = 268;
const CX = W / 2;
const CY = H / 2;
const R0 = 14; // hole
const R = 90; // 100th percentile
const GAP = 0.05; // radians either side of each wedge

function polar(r: number, a: number) {
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

function wedge(r0: number, r1: number, a0: number, a1: number): string {
  const p0 = polar(r1, a0);
  const p1 = polar(r1, a1);
  const p2 = polar(r0, a1);
  const p3 = polar(r0, a0);
  return `M${p0.x},${p0.y} A${r1},${r1} 0 0 1 ${p1.x},${p1.y} L${p2.x},${p2.y} A${r0},${r0} 0 0 0 ${p3.x},${p3.y} Z`;
}

export function Fingerprint({ percentiles }: { percentiles: Partial<Record<StockMetricId, number>> }) {
  const step = (2 * Math.PI) / METRICS.length;
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Percentile against peers on six measures">
        {METRICS.map((m, i) => {
          const mid = -Math.PI / 2 + i * step;
          const a0 = mid - step / 2 + GAP;
          const a1 = mid + step / 2 - GAP;
          const p = percentiles[m];
          const r1 = p == null ? R0 : R0 + ((R - R0) * Math.max(3, p)) / 100;
          const label = polar(R + 16, mid);
          const anchor = Math.abs(Math.cos(mid)) < 0.2 ? "middle" : Math.cos(mid) > 0 ? "start" : "end";
          return (
            <g key={m}>
              <path d={wedge(R0, R, a0, a1)} fill={p == null ? "none" : "#F3F3F3"} stroke={p == null ? "#D0D0D0" : "none"} strokeDasharray="3 3" />
              {p != null && <path d={wedge(R0, r1, a0, a1)} fill={scoreColor(p)} />}
              <text x={label.x} y={label.y - 6} textAnchor={anchor} dominantBaseline="middle" className="fill-ink-2 text-[11px]">
                {STOCK_METRIC_LABEL[m].replace("Balance sheet", "Balance")}
              </text>
              <text x={label.x} y={label.y + 8} textAnchor={anchor} dominantBaseline="middle" className={`text-[12px] font-semibold tabular-nums ${p == null ? "fill-muted" : "fill-ink"}`}>
                {p == null ? "no data" : Math.round(p)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-center text-[11px] text-muted">Percentile against industry peers</figcaption>
    </figure>
  );
}
