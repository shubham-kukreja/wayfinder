import { useState } from "react";
import type { FundMapFund, FundMapStock, FundScoreStatus } from "../../lib/coreApi.js";
import { scoreColor, shortStock } from "./mapShared.js";

// One fund's holdings as a single ring. Each stock is a slice as wide as its
// weight in the fund and coloured by its stock score. Slices run clockwise
// from the top: shortlisted stocks first, then those below the cutoff, then
// filtered out or not scored, each group best first; past the largest 24,
// a group's smaller holdings share one paler slice. A thin outer band
// marks how much of the fund sits in each group. The centre shows the
// holdings score, or the stock under the pointer.

const W = 400; // room either side for the group labels
const H = 320;
const CX = W / 2;
const C = H / 2; // vertical centre
const R0 = 96; // ring inner radius
const R1 = 128; // ring outer radius
const BAND = 136; // group band radius
const OWN_SLICES = 24; // the largest holdings get their own slice; the rest of each group is one

const GROUPS: Array<{ statuses: FundScoreStatus[]; label: string; color: string }> = [
  { statuses: ["shortlist"], label: "Shortlist", color: "#0A0A0A" },
  { statuses: ["below_cutoff"], label: "Below cutoff", color: "#9A9A9A" },
  { statuses: ["filtered_out", "incomplete"], label: "Other", color: "#D4D4D4" },
];

function polar(r: number, a: number) {
  return { x: CX + r * Math.cos(a), y: C + r * Math.sin(a) };
}

/** A ring slice between radii r0 and r1 from angle a0 to a1 (radians, 0 = 3 o'clock). */
function slice(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p0 = polar(r1, a0);
  const p1 = polar(r1, a1);
  const p2 = polar(r0, a1);
  const p3 = polar(r0, a0);
  return `M${p0.x},${p0.y} A${r1},${r1} 0 ${large} 1 ${p1.x},${p1.y} L${p2.x},${p2.y} A${r0},${r0} 0 ${large} 0 ${p3.x},${p3.y} Z`;
}

function arc(r: number, a0: number, a1: number): string {
  const p0 = polar(r, a0);
  const p1 = polar(r, a1);
  return `M${p0.x},${p0.y} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p1.x},${p1.y}`;
}

export function SolarSystem({
  fund,
  stocks,
  selected,
  onSelectStock,
}: {
  fund: FundMapFund;
  stocks: Map<string, FundMapStock>;
  selected: string | null;
  onSelectStock: (isin: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);

  const rows = fund.holdings.map((h) => ({ h, s: stocks.get(h.isin) })).filter((x): x is { h: (typeof fund.holdings)[number]; s: FundMapStock } => !!x.s);
  const total = rows.reduce((t, r) => t + r.h.weight, 0) || 1;
  const start = -Math.PI / 2;
  let at = start;
  const own = new Set([...rows].sort((a, b) => b.h.weight - a.h.weight).slice(0, OWN_SLICES).map((r) => r.h.isin));
  const slices: Array<{ id: string; s?: FundMapStock; n?: number; score: number | null; w: number; a0: number; a1: number }> = [];
  const bands: Array<{ label: string; color: string; share: number; a0: number; a1: number }> = [];
  for (const g of GROUPS) {
    const list = rows.filter((r) => g.statuses.includes(r.s.status)).sort((a, b) => (b.s.score ?? -1) - (a.s.score ?? -1) || b.h.weight - a.h.weight);
    if (list.length === 0) continue;
    const g0 = at;
    for (const { h, s } of list.filter((r) => own.has(r.h.isin))) {
      const span = (h.weight / total) * 2 * Math.PI;
      slices.push({ id: s.isin, s, score: s.score, w: h.weight, a0: at, a1: at + span });
      at += span;
    }
    const rest = list.filter((r) => !own.has(r.h.isin));
    if (rest.length) {
      const w = rest.reduce((t, r) => t + r.h.weight, 0);
      const scored = rest.filter((r) => r.s.score != null);
      const sw = scored.reduce((t, r) => t + r.h.weight, 0);
      const score = sw > 0 ? scored.reduce((t, r) => t + r.h.weight * r.s.score!, 0) / sw : null;
      const span = (w / total) * 2 * Math.PI;
      slices.push({ id: `rest-${g.label}`, n: rest.length, score, w, a0: at, a1: at + span });
      at += span;
    }
    bands.push({ label: g.label, color: g.color, share: ((at - g0) / (2 * Math.PI)) * 100, a0: g0, a1: at });
  }

  const focus = slices.find((x) => x.id === (hover ?? selected));
  const gap = 0.004; // radians between slices

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={`Holdings of ${fund.name} by weight and stock score`}>
      {/* group bands, labelled at their middle when wide enough */}
      {bands.map((b) => {
        const mid = (b.a0 + b.a1) / 2;
        const lp = polar(BAND + 12, mid);
        return (
          <g key={b.label}>
            <path d={arc(BAND, b.a0 + 0.01, b.a1 - 0.01)} fill="none" stroke={b.color} strokeWidth={3} strokeLinecap="round" />
            {b.share >= 6 && (
              <text
                x={lp.x}
                y={lp.y}
                textAnchor={Math.abs(Math.cos(mid)) < 0.3 ? "middle" : Math.cos(mid) > 0 ? "start" : "end"}
                dominantBaseline="middle"
                className="fill-ink-2 text-[10px] font-semibold"
              >
                {b.label} {Math.round(b.share)}%
              </text>
            )}
          </g>
        );
      })}

      {slices.map((x) => {
        const on = focus?.id === x.id;
        const dim = focus && !on;
        return (
          <path
            key={x.id}
            d={slice(on ? R0 - 3 : R0, on ? R1 + 5 : R1, x.a0 + gap, Math.max(x.a0 + gap * 1.5, x.a1 - gap))}
            fill={scoreColor(x.score)}
            fillOpacity={x.n ? 0.55 : 1}
            stroke={on ? "#0A0A0A" : "none"}
            strokeWidth={1.25}
            opacity={dim ? 0.45 : 1}
            className="cursor-pointer transition-opacity duration-100"
            onMouseEnter={() => setHover(x.id)}
            onMouseLeave={() => setHover(null)}
            onClick={() => x.s && onSelectStock(x.s.isin)}
          />
        );
      })}

      {/* centre: the fund, or the stock under the pointer */}
      {focus ? (
        <g className="pointer-events-none">
          <text x={CX} y={C - 22} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
            {focus.s ? (shortStock(focus.s).length > 22 ? `${shortStock(focus.s).slice(0, 21)}…` : shortStock(focus.s)) : `${focus.n} smaller holdings`}
          </text>
          <text x={CX} y={C + 10} textAnchor="middle" className="fill-ink text-[28px] font-semibold">
            {focus.score == null ? "–" : Math.round(focus.score)}
          </text>
          <text x={CX} y={C + 28} textAnchor="middle" className="fill-muted text-[10px]">
            {focus.s ? "stock score" : "average score"} · {focus.w.toFixed(1)}% of fund
          </text>
        </g>
      ) : (
        <g className="pointer-events-none">
          <text x={CX} y={C + 8} textAnchor="middle" className="fill-ink text-[34px] font-semibold">
            {fund.holdings_score == null ? "–" : Math.round(fund.holdings_score)}
          </text>
          <text x={CX} y={C + 26} textAnchor="middle" className="fill-muted text-[10px] uppercase tracking-[0.08em]">
            holdings score
          </text>
        </g>
      )}
    </svg>
  );
}
