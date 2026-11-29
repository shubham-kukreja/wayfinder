import type { HoldingValue } from "../lib/aum.js";
import type { OrderLine } from "../lib/clients.js";
import type { PlannedLine } from "../hooks/useInvestmentPlan.js";
import type { DriftScenario } from "./demoData.js";

// After v14 is published (demo), a client's rebalance rows come from their
// scenario rather than from their holdings: the model weights are real, the
// drift is set so the page agrees with the Publish impact table (total off
// model, number of trades), and the trades use the funds the client holds.

const round100 = (v: number) => Math.round(v / 100) * 100;

export interface SynthRow {
  sleeve: string;
  label: string;
  color: string;
  now: number;
  nowShare: number;
  model: number;
  drift: number;
  trades: OrderLine[];
}

export function synthRows(lines: PlannedLine[], holdings: HoldingValue[], s: DriftScenario): SynthRow[] {
  const total = holdings.reduce((sum, h) => sum + h.value, 0);
  if (total <= 0) return [];
  const main = s.drift - s.noise.size;
  const driftOf: Record<string, number> = {
    [s.sell.sleeve]: main,
    [s.buy.sleeve]: -main,
    [s.noise.up]: s.noise.size,
    [s.noise.down]: -s.noise.size,
  };
  const amount = main * total;

  return lines.map((l) => {
    const drift = driftOf[l.sleeve] ?? 0;
    const held = holdings.filter((h) => h.sleeve === l.sleeve && h.value > 0.5).sort((a, b) => b.value - a.value);
    const trades: OrderLine[] = [];
    const base = { sleeve: l.sleeve, label: l.label };

    if (l.sleeve === s.sell.sleeve) {
      // Sells across the largest funds held, pro rata to their value.
      const from = held.slice(0, s.sell.n);
      const sum = from.reduce((x, h) => x + h.value, 0);
      for (const h of from) trades.push({ ...base, schemeCode: h.schemeCode, schemeName: h.schemeName, amount: -round100((amount * h.value) / sum) });
    } else if (l.sleeve === s.buy.sleeve) {
      // Buys into the funds held, then the sleeve's top-ranked funds not held.
      const into: Array<{ schemeCode: string; schemeName: string; weight: number }> = held
        .slice(0, s.buy.n)
        .map((h) => ({ schemeCode: h.schemeCode, schemeName: h.schemeName, weight: h.value }));
      const avg = into.length ? into.reduce((x, f) => x + f.weight, 0) / into.length : 1;
      const heldCodes = new Set(held.map((h) => h.schemeCode));
      for (const o of l.options) {
        if (into.length >= s.buy.n) break;
        if (!heldCodes.has(o.schemeCode) && (o.status === "shortlist" || o.status === "below_cutoff")) into.push({ schemeCode: o.schemeCode, schemeName: o.schemeName, weight: avg });
      }
      const sum = into.reduce((x, f) => x + f.weight, 0);
      for (const f of into) trades.push({ ...base, schemeCode: f.schemeCode, schemeName: f.schemeName, amount: round100((amount * f.weight) / sum) });
    }

    const nowShare = l.weight + drift;
    return { sleeve: l.sleeve, label: l.label, color: l.color, now: nowShare * total, nowShare, model: l.weight, drift, trades };
  });
}
