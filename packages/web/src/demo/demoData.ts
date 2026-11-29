// Everything the investor demo shows that the app does not compute. Numbers
// agree with the Overview page's Today's view (lib/overviewData.ts): the
// published model v13 of 27 Nov 2026 is 55.9 / 34.6 / 9.6 against a policy
// mix of 55 / 35 / 10.

import { FRESHNESS, STANCE } from "../lib/overviewData.js";

export const MODEL = {
  version: "v13",
  next: "v14",
  published: FRESHNESS.published,
  research: FRESHNESS.research.replace(/ \d{4}$/, ""),
  signals: 5,
};

/** Policy mix + today's tilt = the client's mix, per asset class. */
export const MIX = STANCE.map((s) => ({
  id: s.id,
  name: s.name === "Precious metals" ? "Metals" : s.name,
  neutral: s.neutral,
  weight: s.weight,
  tilt: Math.round((s.weight - s.neutral) * 10) / 10,
}));

/** One reason per asset-class tilt, as Today's view gives it. */
export const TILT_REASONS: Record<string, string> = {
  "l1.equity": "growth beat expectations, valuations 83/100",
  "l1.debt": "strong flows, held back by the tightening rate path",
  "l1.metals": "valuations 5/100 after a long run-up",
};

// ---- Scene 2: the client summary ----------------------------------------------

export interface SummaryPart {
  text: string;
  /** Underlined; hovering shows where the statement came from. */
  source?: { label: string; detail: string };
  /** Marked as if with a highlighter pen. */
  highlight?: boolean;
}

export interface ClientSummaryData {
  need: string;
  /** The monthly draw from the portfolio, ₹. */
  monthlyIncome: number;
  parts: SummaryPart[];
  meetings: number;
  documents: number;
  updated: string;
  income: { label: string; value: string };
  events: Array<
    | { kind: "meeting"; title: string; when: string; action: string; toast: string }
    | { kind: "date"; month: string; day: string; title: string; when: string; action: string; toast: string }
    | { kind: "alert"; title: string; detail: string; action: string; to: string }
  >;
  tasks: {
    overdue: string[];
    soon: Array<{ text: string; to?: string }>;
    done: string[];
  };
}

export const SUMMARY: Record<string, ClientSummaryData> = {
  "kabir-sethi": {
    need: "income need",
    monthlyIncome: 80_000,
    parts: [
      { text: "Kabir Sethi is an " },
      { text: "endowed retiree", source: { label: "Risk profile · A3b-ii", detail: "Retired, with wealth well beyond his needs; draws a steady income and can ride out a long drawdown." } },
      { text: " in Delhi who draws a " },
      { text: "steady monthly income", source: { label: "Financial plan · Mar 2026", detail: "₹80,000 a month from the portfolio, paid on the 1st, reviewed each year." } },
      { text: " from his portfolio. A " },
      { text: "₹25L fixed deposit matured on 25 Nov", highlight: true, source: { label: "Advisor note · 25 Nov", detail: "“HDFC Bank FD of ₹25L matured today and is sitting in savings. Wants it invested per model.”" } },
      { text: " and is sitting idle in his savings account; he wants it put to work per model. Planning centres on keeping that income reliable, holding " },
      { text: "concentration in check", source: { label: "Holdings · 29 Nov", detail: "No single fund above 17% of the portfolio; mid cap is split across three funds." } },
      { text: " and passing wealth on to his family." },
    ],
    meetings: 9,
    documents: 6,
    updated: "Updated 2d ago",
    income: { label: "Income need", value: "₹9.6L/year" },
    events: [
      { kind: "meeting", title: "Q4 portfolio review", when: "In 4d", action: "Prep", toast: "Meeting prep ready" },
      { kind: "date", month: "JAN", day: "14", title: "Kabir's birthday", when: "46d", action: "Draft email", toast: "Email drafted" },
      { kind: "alert", title: "Fund manager change", detail: "Invesco India Mid Cap", action: "Review", to: "/funds/120403" },
    ],
    tasks: {
      overdue: ["Confirm December income withdrawal", "Send FD interest certificate to his CA"],
      soon: [
        { text: "Invest ₹25L from the matured FD per model", to: "/clients/kabir-sethi/invest" },
        { text: "Review Invesco Mid Cap after manager change", to: "/funds/120403" },
        { text: "Update nominee details" },
      ],
      done: ["Annual risk profile review", "Tax harvesting for FY26", "Rebalanced to model in May"],
    },
  },
};

export const NOTES: Record<string, Array<{ date: string; text: string }>> = {
  "kabir-sethi": [{ date: "2026-11-25", text: "HDFC Bank FD of ₹25L matured today and is sitting in savings. Wants it invested per model." }],
};

// ---- Scene 5: why each sleeve is tilted ----------------------------------------

export interface SleeveWhy {
  reason: string;
  signal: string;
  score: number;
  source?: { label: string; url: string };
}

export const SLEEVE_WHY: Record<string, SleeveWhy> = {
  "debt.liquid": {
    reason: "Holding dry powder while rates stay tight.",
    signal: "Debt flows",
    score: 83,
    source: { label: "RBI policy, repo 5.50%", url: "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx" },
  },
  "debt.gilt": { reason: "Duration risk while the rate path is still rising.", signal: "Macro", score: 25 },
  "debt.corporate": { reason: "Carry and tight credit spreads, kept at neutral.", signal: "Carry", score: 100 },
  "metals.silver": { reason: "Industrial demand outweighs a stretched valuation.", signal: "Fundamentals", score: 75 },
  "metals.gold": { reason: "Valuation stretched after a long run-up.", signal: "Valuation", score: 5 },
  "equity.large": { reason: "Earnings growth ahead of expectations at fair valuations.", signal: "Valuation", score: 84 },
  "equity.mid": { reason: "Valuations still reasonable against large caps.", signal: "Valuation", score: 85 },
  "equity.small": { reason: "Relative value is thin after the run.", signal: "Relative value", score: 37 },
  "equity.intl": { reason: "Margin cycle is turning down abroad.", signal: "Margin cycle", score: 12 },
};

/** Sub-scores where the video needs exact figures; others come from Fund Rankings. */
export const SUBSCORES: Record<string, { ret: number; risk: number; cost: number; consistency: number; score: number }> = {
  "118632": { ret: 100, risk: 91, cost: 88, consistency: 86, score: 96 },
  "118269": { ret: 95, risk: 94, cost: 97, consistency: 86, score: 95 },
};

// ---- Scene 6: why this portfolio -----------------------------------------------

export const SOURCES = {
  today: { label: "Today's view", to: "/overview" },
  rankings: { label: "Fund Rankings", to: "/funds" },
  rbi: { label: "RBI policy", href: "https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx" },
};

// ---- Scenes 7-9: findings, the v14 diff and its impact ------------------------

/** Findings that change an input when approved (IT and pharma results). */
export const SEED_CHANGED = [65, 66];

export const V14 = {
  label: "Nov earnings review",
  reason: "Q2 results beat across IT and pharma",
  totals: { changes: 5, scores: 2, vetoes: 0, params: "Same" },
  moves: [
    { id: "l1.equity", name: "Equity", before: 55.9, after: 56.5 },
    { id: "l1.debt", name: "Debt", before: 34.6, after: 34.2 },
    { id: "l1.metals", name: "Metals", before: 9.6, after: 9.4 },
  ],
};

/**
 * How far each client sits from v14 once it is published, and the trades to
 * bring them back. The rebalance page builds its rows from this: `sell` is
 * overweight and `buy` underweight by `drift` (less a small `noise` moved
 * between two other sleeves, so the total off-model is exactly `drift`).
 */
export interface DriftScenario {
  clientId: string;
  drift: number; // fraction of the portfolio
  trades: number;
  sell: { sleeve: string; n: number };
  buy: { sleeve: string; n: number };
  noise: { up: string; down: string; size: number };
}

export const DRIFT: DriftScenario[] = [
  { clientId: "kabir-sethi", drift: 0.014, trades: 4, sell: { sleeve: "debt.liquid", n: 2 }, buy: { sleeve: "equity.large", n: 2 }, noise: { up: "metals.gold", down: "equity.mid", size: 0.001 } },
  { clientId: "zoya-merchant", drift: 0.018, trades: 5, sell: { sleeve: "debt.liquid", n: 2 }, buy: { sleeve: "equity.large", n: 3 }, noise: { up: "metals.gold", down: "equity.mid", size: 0.001 } },
  { clientId: "hrishikesh-patwardhan", drift: 0.016, trades: 5, sell: { sleeve: "metals.gold", n: 2 }, buy: { sleeve: "equity.large", n: 3 }, noise: { up: "debt.liquid", down: "equity.small", size: 0.001 } },
  { clientId: "ritika-bhattacharjee", drift: 0.013, trades: 4, sell: { sleeve: "debt.liquid", n: 1 }, buy: { sleeve: "equity.large", n: 3 }, noise: { up: "debt.corporate", down: "equity.mid", size: 0.001 } },
  { clientId: "arjun-venkataraman", drift: 0.011, trades: 3, sell: { sleeve: "metals.gold", n: 2 }, buy: { sleeve: "equity.large", n: 1 }, noise: { up: "debt.gilt", down: "equity.small", size: 0.0005 } },
];

export const driftFor = (clientId: string | undefined) => DRIFT.find((d) => d.clientId === clientId) ?? null;

export const END_LINE = "Research-grade portfolios, for every client.";
