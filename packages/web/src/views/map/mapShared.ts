import type { FundMap, FundMapFund, FundMapStock, FundScoreStatus } from "../../lib/coreApi.js";
import { tidyName } from "../funds/fundFormat.js";

// Shared colour and naming rules for the Ranking Map.

/** A 0-100 score as the app's five green bands (the same steps as heatClass). */
export function scoreColor(s: number | null | undefined): string {
  if (s == null) return "#DADADA";
  if (s >= 70) return "#2BAB48";
  if (s >= 58) return "#4BD26A";
  if (s >= 43) return "#8DE2A0";
  if (s >= 30) return "#C6F1D0";
  return "#EBFAEE";
}

/** Fill and stroke for a fund's status. */
export function statusStyle(st: FundScoreStatus): { fill: string; stroke: string; dash?: string } {
  switch (st) {
    case "shortlist":
      return { fill: "#2BAB48", stroke: "#008832" };
    case "below_cutoff":
      return { fill: "#CFCFCF", stroke: "#9A9A9A" };
    case "filtered_out":
      return { fill: "#FFFFFF", stroke: "#DC3F3F" };
    default:
      return { fill: "#FFFFFF", stroke: "#9A9A9A", dash: "2 2" };
  }
}

/** "Nippon India Large Cap Fund - Direct Plan" → "Nippon India". */
export function shortFund(f: FundMapFund, categoryName: string): string {
  const cat = categoryName.replace(/\s*fund$/i, "").toLowerCase();
  let n = tidyName(f.name).replace(/\s*\(.*$/, "");
  const i = n.toLowerCase().indexOf(cat);
  if (i > 0) n = n.slice(0, i);
  return n.replace(/\s*(-\s*)?(fund|direct).*$/i, "").replace(/[\s-]+$/, "").trim() || tidyName(f.name);
}

export function shortStock(s: FundMapStock): string {
  return s.name.replace(/\s+(Limited|Ltd\.?)$/i, "");
}

export function stockIndex(map: FundMap): Map<string, FundMapStock> {
  return new Map(map.stocks.map((s) => [s.isin, s]));
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export const ALL = "all";

/** Plotted funds: a fund score and a holdings score. */
export function plotted(map: FundMap): FundMapFund[] {
  return map.funds.filter((f) => f.score != null && f.holdings_score != null);
}

/** Each category's median holdings score over its plotted funds. */
export function categoryMedians(funds: FundMapFund[]): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const f of funds) {
    const k = f.category ?? "";
    by.set(k, [...(by.get(k) ?? []), f.holdings_score!]);
  }
  return new Map([...by].map(([k, v]) => [k, median(v)]));
}

/**
 * Where a fund sits relative to the cross. In one category: its fund score
 * against the cutoff and its holdings score against the category median. On
 * the all-categories map the same, each against its own category, so the
 * corners mean the same thing everywhere.
 */
export function quadrantOf(f: FundMapFund, cutoff: number, mid: number): { right: boolean; up: boolean } {
  return { right: f.score! >= (f.cutoff ?? cutoff), up: f.holdings_score! >= mid };
}

export const STATUS_LABEL: Record<FundScoreStatus, string> = {
  shortlist: "Shortlist",
  below_cutoff: "Below cutoff",
  filtered_out: "Filtered out",
  incomplete: "Not scored",
};
