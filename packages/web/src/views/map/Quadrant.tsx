import { useCallback, useMemo, useState } from "react";
import type { FundMap, FundMapFund } from "../../lib/coreApi.js";
import { ALL, categoryMedians, median, plotted, shortFund, statusStyle, STATUS_LABEL } from "./mapShared.js";

// The quadrant: every scored fund in the category placed by its own score
// (across: track record) and the score of what it holds today (up). The
// cross sits in the middle: across splits at the shortlist cutoff, up at
// the category median, and each half of an axis is scaled to its own range
// so all four quadrants get the same space. Bubble size is AUM; colour is
// the fund's status. Funds without a fund score are left out.
//
// On the all-categories map, fund scores and holdings scores only compare
// within a category, so each fund is placed relative to its own category:
// across, its fund score minus its category's cutoff; up, its holdings
// score minus its category's median. The cross is zero on both.

const W = 760;
const H = 520;
const M = { l: 56, r: 24, t: 28, b: 52 };
const CX = (M.l + W - M.r) / 2;
const CY = (M.t + H - M.b) / 2;

/** Two linear halves meeting at mid, mapped to [a0, centre] and [centre, a1]. */
function split(lo: number, mid: number, hi: number, a0: number, centre: number, a1: number) {
  return (v: number) => (v <= mid ? centre + ((v - mid) / Math.max(1e-9, mid - lo)) * (centre - a0) : centre + ((v - mid) / Math.max(1e-9, hi - mid)) * (a1 - centre));
}

/** About n round ticks strictly inside (a, b]. */
function ticks(a: number, b: number, n: number): number[] {
  const raw = (b - a) / n;
  const step = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50].find((s) => s >= raw) ?? 50;
  const out: number[] = [];
  for (let t = Math.ceil(a / step) * step; t <= b + 1e-9; t += step) if (t > a) out.push(Number(t.toFixed(2)));
  return out;
}

export function Quadrant({ map, selected, onSelect, onClear }: { map: FundMap; selected: string | null; onSelect: (code: string) => void; onClear: () => void }) {
  const [hover, setHover] = useState<FundMapFund | null>(null);
  const all = map.category.key === ALL;
  const funds = useMemo(() => plotted(map), [map]);
  const medians = useMemo(() => categoryMedians(funds), [funds]);
  const cutoff = all ? 0 : map.category.cutoff;
  // The value each fund is placed by, across and up.
  const xv = useCallback((f: FundMapFund) => (all ? f.score! - (f.cutoff ?? 0) : f.score!), [all]);
  const yv = useCallback((f: FundMapFund) => (all ? f.holdings_score! - (medians.get(f.category ?? "") ?? 0) : f.holdings_score!), [all, medians]);

  const { x, y, yMid, xTicks, yTicks, r } = useMemo(() => {
    const xs = funds.map(xv);
    const hs = funds.map(yv);
    const mid = all ? 0 : median(hs);
    // Pad each end so edge bubbles stay inside; each half needs some width.
    const xLo = Math.max(all ? -100 : 0, Math.min(cutoff - 5, Math.min(...xs) - 4));
    const xHi = Math.min(all ? 100 : 100, Math.max(cutoff + 5, Math.max(...xs) + 3));
    const yLo = Math.min(mid - 1, Math.min(...hs) - 1);
    const yHi = Math.max(mid + 1, Math.max(...hs) + 1);
    const maxAum = Math.max(1, ...funds.map((f) => f.aum_cr ?? 0));
    return {
      x: split(xLo, cutoff, xHi, M.l, CX, W - M.r),
      y: split(yLo, mid, yHi, H - M.b, CY, M.t),
      yMid: mid,
      xTicks: [...ticks(xLo - 1e-9, cutoff, 3), ...ticks(cutoff, xHi, 3)].filter((t) => t !== cutoff),
      yTicks: [...ticks(yLo, mid, 3), ...ticks(mid, yHi, 3)].filter((t) => Math.abs(t - mid) > 0.4),
      r: (f: FundMapFund) => (all ? 3.5 : 5) + Math.sqrt((f.aum_cr ?? 0) / maxAum) * (all ? 13 : 17),
    };
  }, [funds, cutoff, all, xv, yv]);
  const fmt = (t: number) => (all && t > 0 ? `+${t}` : `${t}`);

  const pos = (f: FundMapFund) => ({ cx: x(xv(f)), cy: y(yv(f)) });
  // Draw small bubbles last so they stay clickable.
  const order = [...funds].sort((a, b) => (b.aum_cr ?? 0) - (a.aum_cr ?? 0));
  // Across every category there are too many to name: only the selected one.
  const labelled = new Set(funds.filter((f) => (!all && f.status === "shortlist") || f.scheme_code === selected).map((f) => f.scheme_code));

  // Labels: to the right of the bubble, or the left near the edge, nudged
  // down until they no longer overlap one already placed.
  const labels = useMemo(() => {
    const placed: Array<{ id: string; text: string; x: number; y: number; anchor: "start" | "end"; x0: number; x1: number }> = [];
    const todo = funds.filter((f) => labelled.has(f.scheme_code)).sort((a, b) => pos(a).cy - pos(b).cy);
    for (const f of todo) {
      const { cx, cy } = pos(f);
      const text = shortFund(f, f.category_name ?? map.category.name);
      const w = text.length * 6.2;
      const right = cx + r(f) + 4 + w < W - M.r;
      const lx = right ? cx + r(f) + 4 : cx - r(f) - 4;
      const x0 = right ? lx : lx - w;
      let ly = cy + 4;
      while (placed.some((p) => Math.abs(p.y - ly) < 12 && p.x0 < x0 + w && x0 < p.x1)) ly += 12;
      placed.push({ id: f.scheme_code, text, x: lx, y: ly, anchor: right ? "start" : "end", x0, x1: x0 + w });
    }
    return placed;
    // pos and r depend only on the inputs listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funds, selected, x, y, r]);

  const corner = "fill-muted text-[11px] font-semibold uppercase tracking-[0.06em]";
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label={`${map.category.name} funds by fund score and holdings score`}>
        {/* a click on empty space clears the selection */}
        <rect width={W} height={H} fill="transparent" onClick={onClear} />
        {/* quadrant tints: top right is where both rankings agree */}
        <rect x={CX} y={M.t} width={W - M.r - CX} height={CY - M.t} fill="#E9FAEE" className="pointer-events-none" />
        <rect x={M.l} y={CY} width={CX - M.l} height={H - M.b - CY} fill="#F7F7F7" className="pointer-events-none" />
        <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="#ECECEC" className="pointer-events-none" />
        <text x={W - M.r - 10} y={M.t + 18} textAnchor="end" className={corner}>
          Proven · owns quality
        </text>
        <text x={W - M.r - 10} y={H - M.b - 12} textAnchor="end" className={corner}>
          Proven · weaker holdings
        </text>
        <text x={M.l + 10} y={M.t + 18} className={corner}>
          Owns quality · weaker record
        </text>
        <text x={M.l + 10} y={H - M.b - 12} className={corner}>
          Neither
        </text>

        {xTicks.filter((t) => Math.abs(x(t) - CX) > 24).map((t) => (
          <g key={`x${t}`}>
            <line x1={x(t)} x2={x(t)} y1={M.t} y2={H - M.b} stroke="#F2F2F2" />
            <text x={x(t)} y={H - M.b + 18} textAnchor="middle" className="fill-muted text-[11px]">
              {fmt(t)}
            </text>
          </g>
        ))}
        {yTicks.filter((t) => Math.abs(y(t) - CY) > 14).map((t) => (
          <g key={`y${t}`}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="#F2F2F2" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
              {fmt(t)}
            </text>
          </g>
        ))}
        {/* the cross */}
        <line x1={CX} x2={CX} y1={M.t} y2={H - M.b} stroke="#0A0A0A" strokeOpacity={0.55} />
        <line x1={M.l} x2={W - M.r} y1={CY} y2={CY} stroke="#0A0A0A" strokeOpacity={0.55} />
        <text x={CX} y={H - M.b + 18} textAnchor="middle" className="fill-ink text-[11px] font-semibold">
          {all ? 0 : cutoff}
        </text>
        <text x={M.l - 8} y={CY + 4} textAnchor="end" className="fill-ink text-[11px] font-semibold">
          {all ? 0 : yMid.toFixed(1)}
        </text>
        <text x={CX + 6} y={H - M.b - 30} className="fill-ink-2 text-[10px]" paintOrder="stroke" stroke="#FFFFFF" strokeWidth={3}>
          {all ? "each category's cutoff" : "shortlist cutoff"}
        </text>
        <text x={M.l + 10} y={CY - 6} className="fill-ink-2 text-[10px]" paintOrder="stroke" stroke="#FFFFFF" strokeWidth={3}>
          {all ? "each category's median" : "category median"}
        </text>
        <text x={CX} y={H - 10} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
          {all ? "Fund score vs its category's cutoff → track record" : "Fund score → track record within the category"}
        </text>
        <text transform={`translate(14 ${CY}) rotate(-90)`} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
          {all ? "Holdings score vs its category's median → quality" : "Holdings score → quality of what it owns"}
        </text>

        {order.map((f) => {
          const { cx, cy } = pos(f);
          const st = statusStyle(f.status);
          const sel = f.scheme_code === selected;
          return (
            <g
              key={f.scheme_code}
              className="cursor-pointer"
              onMouseEnter={() => setHover(f)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect(f.scheme_code)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={r(f)}
                fill={st.fill}
                fillOpacity={0.85}
                stroke={sel ? "#0A0A0A" : st.stroke}
                strokeWidth={sel ? 2.5 : 1.2}
                strokeDasharray={f.coverage < 85 ? "3 2" : st.dash}
              />
            </g>
          );
        })}
        {labels.map((l) => (
          <text key={`l-${l.id}`} x={l.x} y={l.y} textAnchor={l.anchor} className="pointer-events-none fill-ink text-[11px] font-semibold" paintOrder="stroke" stroke="#FFFFFF" strokeWidth={3}>
            {l.text}
          </text>
        ))}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 w-60 rounded-lg border border-line bg-paper p-3 text-[12px] shadow-lg"
          style={{ left: `${(pos(hover).cx / W) * 100}%`, top: `${(pos(hover).cy / H) * 100}%`, transform: "translate(12px, -50%)" }}
        >
          <p className="font-semibold text-ink">{hover.name}</p>
          {hover.category_name && <p className="text-muted">{hover.category_name}</p>}
          <p className="mt-1 text-ink-2">
            Fund score <b>{hover.score == null ? "–" : hover.score.toFixed(1)}</b> · Holdings <b>{hover.holdings_score?.toFixed(1)}</b>
          </p>
          <p className="text-muted">
            {STATUS_LABEL[hover.status]} · {hover.shortlist_share.toFixed(0)}% in shortlisted stocks · {hover.coverage.toFixed(0)}% of equity scored
          </p>
        </div>
      )}
    </div>
  );
}
