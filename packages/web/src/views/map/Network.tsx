import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { FundMap } from "../../lib/coreApi.js";
import { scoreColor, shortFund, shortStock, statusStyle, stockIndex } from "./mapShared.js";

// The network: the category's funds (squares) and their largest holdings
// (dots, coloured by stock score) as one graph. A small force layout pulls
// each stock toward the funds that own it, so funds with similar portfolios
// sit together and widely held stocks sit in the middle.
//
// It is meant to be explored: scroll to zoom toward the cursor, drag the
// background to pan, double-click a node to zoom to it, click an edge to see
// that holding. Names appear as you zoom in; nodes keep their screen size.

const W = 760;
const H = 520;
const MIN_K = 0.6;
const MAX_K = 8;

interface Node {
  id: string;
  kind: "fund" | "stock";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}
interface Link {
  a: number;
  b: number;
  w: number;
}
interface View {
  k: number;
  tx: number;
  ty: number;
}

/** Deterministic 0-1 from a string, so the layout is the same on every load. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

function layout(map: FundMap, top: number) {
  const funds = map.funds.filter((f) => f.holdings.length > 0);
  const nodes: Node[] = [];
  const index = new Map<string, number>();
  const maxAum = Math.max(1, ...funds.map((f) => f.aum_cr ?? 0));
  funds.forEach((f, i) => {
    const a = (2 * Math.PI * i) / funds.length;
    index.set(f.scheme_code, nodes.length);
    nodes.push({ id: f.scheme_code, kind: "fund", x: W / 2 + 230 * Math.cos(a), y: H / 2 + 200 * Math.sin(a), vx: 0, vy: 0, r: 6 + Math.sqrt((f.aum_cr ?? 0) / maxAum) * 10 });
  });
  const links: Link[] = [];
  const held = new Map<string, number>();
  for (const f of funds) {
    for (const h of f.holdings.slice(0, top)) {
      if (!index.has(h.isin)) {
        index.set(h.isin, nodes.length);
        nodes.push({ id: h.isin, kind: "stock", x: W / 2 + (hash(h.isin) - 0.5) * 200, y: H / 2 + (hash(h.isin + "y") - 0.5) * 200, vx: 0, vy: 0, r: 0 });
      }
      links.push({ a: index.get(f.scheme_code)!, b: index.get(h.isin)!, w: h.weight });
      held.set(h.isin, (held.get(h.isin) ?? 0) + h.weight);
    }
  }
  for (const n of nodes) if (n.kind === "stock") n.r = 2.5 + Math.sqrt(held.get(n.id) ?? 0) * 1.1;

  // Repulsion between all nodes, springs along links, a pull to the centre.
  const ticks = nodes.length > 600 ? 200 : 320;
  for (let tick = 0; tick < ticks; tick++) {
    const alpha = 1 - tick / ticks;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const p = nodes[i]!;
        const q = nodes[j]!;
        let dx = q.x - p.x;
        let dy = q.y - p.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) {
          dx = 1;
          dy = 0;
          d2 = 1;
        }
        const min = p.r + q.r + 3;
        const f = ((p.kind === "fund" && q.kind === "fund" ? 2400 : 520) / d2) * alpha + (d2 < min * min ? 0.4 : 0);
        const d = Math.sqrt(d2);
        p.vx -= (dx / d) * f;
        p.vy -= (dy / d) * f;
        q.vx += (dx / d) * f;
        q.vy += (dy / d) * f;
      }
    }
    for (const l of links) {
      const p = nodes[l.a]!;
      const q = nodes[l.b]!;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = 0.012 * (0.5 + Math.min(l.w, 10) / 10) * alpha;
      const f = (d - 60) * k;
      p.vx += (dx / d) * f * 0.3; // funds move less than stocks
      p.vy += (dy / d) * f * 0.3;
      q.vx -= (dx / d) * f;
      q.vy -= (dy / d) * f;
    }
    for (const n of nodes) {
      n.vx += (W / 2 - n.x) * 0.004 * alpha;
      n.vy += (H / 2 - n.y) * 0.005 * alpha;
      n.x = Math.min(W - 20, Math.max(20, n.x + n.vx));
      n.y = Math.min(H - 20, Math.max(20, n.y + n.vy));
      n.vx *= 0.55;
      n.vy *= 0.55;
    }
  }
  return { nodes, links };
}

const FIT: View = { k: 1, tx: 0, ty: 0 };

export function Network({
  map,
  selectedFund,
  selectedStock,
  onSelectFund,
  onSelectStock,
  onClear,
}: {
  map: FundMap;
  selectedFund: string | null;
  selectedStock: string | null;
  onSelectFund: (code: string) => void;
  onSelectStock: (isin: string) => void;
  onClear: () => void;
}) {
  const [top, setTop] = useState(12);
  const { nodes, links } = useMemo(() => layout(map, top), [map, top]);
  const stocks = useMemo(() => stockIndex(map), [map]);
  const funds = useMemo(() => new Map(map.funds.map((f) => [f.scheme_code, f])), [map]);
  const [hover, setHover] = useState<string | null>(null);
  const [edge, setEdge] = useState<number | null>(null);
  const [view, setView] = useState<View>(FIT);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null);

  useEffect(() => {
    setView(FIT);
    setEdge(null);
  }, [map, top]);

  /** Client coordinates to the SVG's own (viewBox) units. */
  const toSvg = useCallback((cx: number, cy: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  }, []);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      const f = k / v.k;
      return { k, tx: px - (px - v.tx) * f, ty: py - (py - v.ty) * f };
    });
  }, []);

  // Wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toSvg(e.clientX, e.clientY);
      // Trackpads send many small deltas, mouse wheels a few large ones: cap each step.
      const step = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
      zoomAt(p.x, p.y, Math.min(1.2, Math.max(1 / 1.2, step)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [toSvg, zoomAt]);

  const onPointerDown = (e: ReactPointerEvent<SVGRectElement>) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toSvg(e.clientX, e.clientY);
    drag.current = { x: p.x, y: p.y, tx: view.tx, ty: view.ty, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGRectElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toSvg(e.clientX, e.clientY);
    if (Math.abs(p.x - d.x) + Math.abs(p.y - d.y) > 3) d.moved = true;
    setView((v) => ({ ...v, tx: d.tx + p.x - d.x, ty: d.ty + p.y - d.y }));
  };
  const onPointerUp = () => {
    if (drag.current && !drag.current.moved) {
      // A plain click on empty space: back to nothing selected.
      setEdge(null);
      onClear();
    }
    drag.current = null;
  };

  const focusOn = (n: Node) => {
    const k = Math.max(view.k, 2.6);
    setView({ k, tx: W / 2 - n.x * k, ty: H / 2 - n.y * k });
  };

  const sel = edge != null ? links[edge] : undefined;
  const focus = hover ?? (sel ? null : (selectedStock ?? selectedFund));
  const lit = useMemo(() => {
    if (sel) return new Set([nodes[sel.a]!.id, nodes[sel.b]!.id]);
    if (!focus) return null;
    const s = new Set<string>([focus]);
    for (const l of links) {
      if (nodes[l.a]!.id === focus) s.add(nodes[l.b]!.id);
      if (nodes[l.b]!.id === focus) s.add(nodes[l.a]!.id);
    }
    return s;
  }, [focus, sel, links, nodes]);

  const { k } = view;
  const nodeScale = 1 / Math.sqrt(k); // nodes grow slower than the zoom
  const screen = (x: number, y: number) => ({ left: `${((x * k + view.tx) / W) * 100}%`, top: `${((y * k + view.ty) / H) * 100}%` });
  const hoverNode = hover ? nodes.find((n) => n.id === hover) : null;
  const showStockNames = k >= 2.2;
  const owners = (isin: string) => links.filter((l) => nodes[l.b]!.id === isin).length;

  return (
    <div className="relative overflow-hidden rounded-lg">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-none select-none" role="img" aria-label={`${map.category.name} funds and their largest holdings`}>
        <rect
          width={W}
          height={H}
          fill="#FFFFFF"
          className={drag.current ? "cursor-grabbing" : "cursor-grab"}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        <g transform={`translate(${view.tx} ${view.ty}) scale(${k})`}>
          {links.map((l, i) => {
            const p = nodes[l.a]!;
            const q = nodes[l.b]!;
            const isSel = i === edge;
            const on = isSel || (!sel && (!lit || (lit.has(p.id) && lit.has(q.id) && (p.id === focus || q.id === focus))));
            return (
              <g key={i} className="cursor-pointer" onClick={() => setEdge(i)}>
                <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="transparent" strokeWidth={10 / k} />
                <line
                  x1={p.x}
                  y1={p.y}
                  x2={q.x}
                  y2={q.y}
                  stroke={isSel ? "#008832" : "#0A0A0A"}
                  strokeOpacity={isSel ? 1 : lit ? (on ? 0.45 : 0.03) : 0.09}
                  strokeWidth={(isSel ? 2.5 : 0.4 + l.w * 0.12) / Math.sqrt(k)}
                  className="pointer-events-none"
                />
              </g>
            );
          })}
          {nodes
            .filter((n) => n.kind === "stock")
            .map((n) => {
              const s = stocks.get(n.id)!;
              const dim = lit && !lit.has(n.id);
              const r = n.r * nodeScale;
              return (
                <g key={n.id} opacity={dim ? 0.2 : 1}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={r}
                    fill={scoreColor(s.score)}
                    stroke={n.id === selectedStock ? "#0A0A0A" : "#00000040"}
                    strokeWidth={(n.id === selectedStock ? 2 : 0.6) / k}
                    className="cursor-pointer"
                    onMouseEnter={() => setHover(n.id)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => {
                      setEdge(null);
                      onSelectStock(n.id);
                    }}
                    onDoubleClick={() => focusOn(n)}
                  />
                  {(showStockNames || n.id === selectedStock) && !dim && (
                    <text
                      x={n.x}
                      y={n.y + r + 10 / k}
                      textAnchor="middle"
                      fontSize={10 / k}
                      className="pointer-events-none fill-ink-2"
                      paintOrder="stroke"
                      stroke="#FFFFFF"
                      strokeWidth={3 / k}
                    >
                      {s.nse_symbol || shortStock(s)}
                    </text>
                  )}
                </g>
              );
            })}
          {nodes
            .filter((n) => n.kind === "fund")
            .map((n) => {
              const f = funds.get(n.id)!;
              const st = statusStyle(f.status);
              const dim = lit && !lit.has(n.id);
              const isSel = n.id === selectedFund;
              const r = n.r * nodeScale;
              return (
                <g
                  key={n.id}
                  opacity={dim ? 0.25 : 1}
                  className="cursor-pointer"
                  onMouseEnter={() => setHover(n.id)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => {
                    setEdge(null);
                    onSelectFund(n.id);
                  }}
                  onDoubleClick={() => focusOn(n)}
                >
                  <rect x={n.x - r} y={n.y - r} width={r * 2} height={r * 2} rx={3 / k} fill={st.fill} stroke={isSel ? "#0A0A0A" : st.stroke} strokeWidth={(isSel ? 2.5 : 1.4) / k} strokeDasharray={st.dash} />
                  {(isSel || f.status === "shortlist" || k >= 1.5) && !dim && (
                    <text
                      x={n.x}
                      y={n.y - r - 4 / k}
                      textAnchor="middle"
                      fontSize={10.5 / k}
                      className="pointer-events-none fill-ink font-semibold"
                      paintOrder="stroke"
                      stroke="#FFFFFF"
                      strokeWidth={3 / k}
                    >
                      {shortFund(f, map.category.name)}
                    </text>
                  )}
                </g>
              );
            })}
        </g>
      </svg>

      {/* controls */}
      <div className="absolute left-2 top-2 flex items-center gap-2">
        <div className="flex h-8 items-center rounded-md border border-line bg-paper/90 p-0.5 text-[12px] backdrop-blur" role="tablist" aria-label="Holdings per fund">
          <span className="px-2 text-muted">Top holdings</span>
          {[5, 12, 25].map((n) => (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={top === n}
              onClick={() => setTop(n)}
              className={`h-6 rounded px-2 font-semibold tabular-nums ${top === n ? "bg-ink text-paper" : "text-ink-2 hover:text-ink"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-md border border-line bg-paper/90 text-[15px] font-semibold text-ink-2 backdrop-blur">
        <button type="button" aria-label="Zoom in" onClick={() => zoomAt(W / 2, H / 2, 1.5)} className="h-8 w-8 hover:bg-paper-2 hover:text-ink">
          +
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoomAt(W / 2, H / 2, 1 / 1.5)} className="h-8 w-8 border-t border-line hover:bg-paper-2 hover:text-ink">
          −
        </button>
        <button type="button" aria-label="Fit" title="Fit" onClick={() => setView(FIT)} className="h-8 w-8 border-t border-line text-[11px] hover:bg-paper-2 hover:text-ink">
          Fit
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-2 left-2 text-[11px] text-muted">
        Scroll to zoom · drag to pan · double-click a node to zoom in · click an edge for the holding · {Math.round(k * 100)}%
      </p>

      {/* the clicked edge: one fund's holding in one stock */}
      {sel &&
        (() => {
          const f = funds.get(nodes[sel.a]!.id)!;
          const s = stocks.get(nodes[sel.b]!.id)!;
          const mx = (nodes[sel.a]!.x + nodes[sel.b]!.x) / 2;
          const my = (nodes[sel.a]!.y + nodes[sel.b]!.y) / 2;
          const pos = screen(mx, my);
          const rank = f.holdings.findIndex((h) => h.isin === s.isin) + 1;
          return (
            <div className="absolute z-20 w-64 -translate-x-1/2 translate-y-3 rounded-lg border border-line bg-paper p-3 text-[12px] shadow-lg" style={pos}>
              <p className="text-[11px] font-semibold uppercase tracking-eyebrow text-muted">Holding</p>
              <p className="mt-1 text-[13px] text-ink">
                <b>{shortFund(f, map.category.name)}</b> holds <b>{sel.w.toFixed(2)}%</b> in <b>{shortStock(s)}</b>
              </p>
              <p className="mt-1 text-ink-2">
                Its #{rank} holding · stock score <b>{s.score == null ? "–" : Math.round(s.score)}</b> · fund score <b>{f.score == null ? "–" : Math.round(f.score)}</b>
              </p>
              <p className="text-muted">
                Top holding of {owners(s.isin)} {owners(s.isin) === 1 ? "fund" : "funds"} in this view
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => onSelectFund(f.scheme_code)} className="h-7 flex-1 rounded-md border border-line font-semibold text-ink hover:border-ink">
                  Fund
                </button>
                <button type="button" onClick={() => onSelectStock(s.isin)} className="h-7 flex-1 rounded-md border border-line font-semibold text-ink hover:border-ink">
                  Stock
                </button>
                <button type="button" aria-label="Close" onClick={() => setEdge(null)} className="h-7 w-7 rounded-md text-muted hover:text-ink">
                  ×
                </button>
              </div>
            </div>
          );
        })()}

      {hoverNode && !sel && (
        <div
          className="pointer-events-none absolute z-10 w-56 rounded-lg border border-line bg-paper p-2.5 text-[12px] shadow-lg"
          style={{ ...screen(hoverNode.x, hoverNode.y), transform: hoverNode.x * k + view.tx > W / 2 ? "translate(calc(-100% - 12px), -50%)" : "translate(12px, -50%)" }}
        >
          {hoverNode.kind === "fund"
            ? (() => {
                const f = funds.get(hoverNode.id)!;
                return (
                  <>
                    <p className="font-semibold text-ink">{f.name}</p>
                    <p className="text-ink-2">
                      Fund <b>{f.score == null ? "–" : Math.round(f.score)}</b> · Holdings <b>{f.holdings_score == null ? "–" : Math.round(f.holdings_score)}</b>
                    </p>
                  </>
                );
              })()
            : (() => {
                const s = stocks.get(hoverNode.id)!;
                const n = owners(s.isin);
                return (
                  <>
                    <p className="font-semibold text-ink">{shortStock(s)}</p>
                    <p className="text-ink-2">
                      Score <b>{s.score == null ? "–" : Math.round(s.score)}</b> · top holding of {n} {n === 1 ? "fund" : "funds"}
                    </p>
                    <p className="truncate text-muted">{s.peer_group}</p>
                  </>
                );
              })()}
        </div>
      )}
    </div>
  );
}
