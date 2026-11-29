import type { Allocation } from "@wayfinder/engine";

// A sleeve's node holds weights within its asset class (`neutral`, `final`
// and `vsNeutralFinal` are shares of the group). Anything shown beside a
// portfolio weight must compare at portfolio level instead: these do that.

const GROUPS = ["equity", "debt", "metals"] as const;

/**
 * The policy-neutral share of the whole portfolio for an asset class
 * ("l1.equity") or a sleeve ("equity.large"): the class's neutral weight times
 * the sleeve's neutral share of it. Null for sector sleeves, which have none.
 */
export function portfolioNeutral(allocation: Allocation, id: string): number | null {
  const cls = allocation.groups.l1.nodes[id];
  if (cls) return cls.neutral;
  for (const group of GROUPS) {
    const node = allocation.groups[group].nodes[id];
    const parent = allocation.groups.l1.nodes[`l1.${group}`];
    if (node && parent) return parent.neutral * node.neutral;
  }
  return null;
}

/** A sleeve's portfolio weight less its neutral one; null without a neutral. */
export function sleeveVsNeutral(allocation: Allocation, id: string): number | null {
  const neutral = portfolioNeutral(allocation, id);
  const row = allocation.rollup.find((r) => r.id === id);
  return neutral === null || !row ? null : row.portfolioWeight - neutral;
}
