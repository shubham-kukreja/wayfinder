import type { HoldingValue } from "./aum.js";
import type { OrderLine } from "./clients.js";
import type { PlannedLine } from "../hooks/useInvestmentPlan.js";

// Rebalancing a client back to the model: each sleeve's value against the
// model weight × the client's total. Sleeves more than BAND off get trades:
// sells pro rata across the funds held in an overweight sleeve, buys into
// the biggest fund already held in an underweight one (else its top-ranked
// fund). Sells and buys net to zero, so no new money is needed.

export const BAND = 0.01; // of the portfolio
const MIN_TRADE = 10_000; // smaller fund-level sells fold into the sleeve's other funds
const round100 = (v: number) => Math.round(v / 100) * 100;

export interface Trade extends OrderLine {
  /** Sell is negative. */
  amount: number;
}

export interface Row {
  sleeve: string;
  label: string;
  color: string;
  now: number;
  nowShare: number;
  model: number;
  drift: number; // share − model
  trades: Trade[];
}

export function rebalance(
  lines: PlannedLine[],
  holdings: HoldingValue[],
  colorOf: (sleeve: string) => string,
): { rows: Row[]; trades: Trade[] } {
  const total = holdings.reduce((s, h) => s + h.value, 0);
  if (total <= 0) return { rows: [], trades: [] };
  // Sleeves the client holds that their model portfolio does not: sold.
  const outside = holdings.filter((h) => h.value > 0.5 && !lines.some((l) => l.sleeve === h.sleeve));
  const extra: PlannedLine[] = [...new Map(outside.map((h) => [h.sleeve, h])).values()].map((h) => ({
    sleeve: h.sleeve,
    label: h.label,
    weight: 0,
    amount: 0,
    color: colorOf(h.sleeve),
    funds: [],
    options: [],
    fallback: null,
  }));
  const base = [...lines, ...extra].map((l) => {
    const held = holdings.filter(
      (h) => h.sleeve === l.sleeve && h.value > 0.5,
    );
    const now = held.reduce((s, h) => s + h.value, 0);
    const model = l.weight;
    return { line: l, held, now, model, gap: model * total - now };
  });
  // Only sleeves outside the band trade; scale so sells equal buys.
  const out = base.filter((b) => Math.abs(b.gap) / total >= BAND);
  const sells = out.filter((b) => b.gap < 0).reduce((s, b) => s - b.gap, 0);
  const buys = out.filter((b) => b.gap > 0).reduce((s, b) => s + b.gap, 0);
  const scale = sells > 0 && buys > 0 ? Math.min(sells, buys) : 0;
  const rows: Row[] = base.map((b) => {
    const trades: Trade[] = [];
    if (scale > 0 && out.includes(b)) {
      const amt =
        b.gap < 0 ? -(-b.gap / sells) * scale : (b.gap / buys) * scale;
      if (amt < 0) {
        // Pro rata across the funds held, dropping sells under MIN_TRADE and
        // spreading them over the rest.
        let from = b.held.filter(
          (h) => (-amt * h.value) / b.now >= MIN_TRADE,
        );
        if (from.length === 0)
          from = b.held
            .slice()
            .sort((x, y) => y.value - x.value)
            .slice(0, 1);
        const base = from.reduce((s, h) => s + h.value, 0);
        for (const h of from) {
          const v = round100((amt * h.value) / base);
          if (v !== 0)
            trades.push({
              sleeve: b.line.sleeve,
              label: b.line.label,
              schemeCode: h.schemeCode,
              schemeName: h.schemeName,
              amount: v,
            });
        }
      } else {
        const into = b.held.slice().sort((x, y) => y.value - x.value)[0];
        const fund = into
          ? { schemeCode: into.schemeCode, schemeName: into.schemeName }
          : b.line.funds[0]?.fund;
        if (fund)
          trades.push({
            sleeve: b.line.sleeve,
            label: b.line.label,
            schemeCode: fund.schemeCode,
            schemeName: fund.schemeName,
            amount: round100(amt),
          });
      }
    }
    return {
      sleeve: b.line.sleeve,
      label: b.line.label,
      color: b.line.color,
      now: b.now,
      nowShare: b.now / total,
      model: b.model,
      drift: b.now / total - b.model,
      trades,
    };
  });
  // Rounding can leave the two sides a few hundred rupees apart; the largest
  // buy absorbs it so the order nets to zero.
  const all = rows.flatMap((r) => r.trades);
  const net = all.reduce((s, t) => s + t.amount, 0);
  const buy = all
    .filter((t) => t.amount > 0)
    .sort((a, b) => b.amount - a.amount)[0];
  if (buy && net !== 0) buy.amount -= net;
  return { rows, trades: all };
}

/** The share of a portfolio in the wrong sleeves. */
export const offModel = (rows: Row[]) => rows.reduce((s, r) => s + Math.abs(r.drift), 0) / 2;
