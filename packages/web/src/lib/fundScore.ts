// The final score on a fund page: the quantitative score from core's fund
// scoring, blended with a qualitative score from AI agent research.
//
// The qualitative ratings were made in a one-off AI research run on
// 27 Nov 2026, from the sources shown under Insights; they are judgments,
// not measurements, and nothing recomputes them. The 70/30 weighting is a
// provisional choice. Fund Rankings still ranks on the quantitative score.

export const QUANT_WEIGHT = 0.7;
export const QUAL_WEIGHT = 1 - QUANT_WEIGHT;

export interface Rating {
  area: "Management" | "Portfolio" | "Valuation" | "Governance and news";
  /** 0-100, or null when the research found too little to judge. */
  score: number | null;
  reason: string;
}

export interface Qualitative {
  ratings: Rating[];
  asOf: string;
}

export const QUALITATIVE: Record<string, Qualitative> = {
  "120403": {
    asOf: "2026-11-27",
    ratings: [
      { area: "Management", score: 45, reason: "One listed manager since the head of equities left in January" },
      { area: "Portfolio", score: 50, reason: "Concentrated: 43 stocks, top ten at 49%" },
      { area: "Valuation", score: 40, reason: "Forward P/E of 37.7 leaves little room for disappointment" },
      { area: "Governance and news", score: 80, reason: "No regulatory issue found" },
    ],
  },
  "140228": {
    asOf: "2026-11-27",
    ratings: [
      { area: "Management", score: 45, reason: "Two of four managers arrived in 2026, and another change is reported" },
      { area: "Portfolio", score: 80, reason: "Widely spread: 103 stocks, top ten at 24%" },
      { area: "Valuation", score: null, reason: "No valuation figure found for the fund" },
      { area: "Governance and news", score: 75, reason: "No regulatory issue found; assets slipped two months" },
    ],
  },
  "120843": {
    asOf: "2026-11-27",
    ratings: [
      { area: "Management", score: 60, reason: "Large team, several of them recent" },
      { area: "Portfolio", score: 35, reason: "About 23% in one business group and 37% in five stocks" },
      { area: "Valuation", score: null, reason: "No valuation figure found for the fund" },
      { area: "Governance and news", score: 25, reason: "SEBI front-running inquiry in 2024, outflows, status unconfirmed" },
    ],
  },
};

export interface FinalScore {
  quant: number;
  qual: number;
  final: number;
  ratings: Rating[];
  asOf: string;
}

/** Null when the fund has no quantitative score or no qualitative research. */
export function finalScore(schemeCode: string, quant: number | null): FinalScore | null {
  const q = QUALITATIVE[schemeCode];
  const rated = q?.ratings.filter((r): r is Rating & { score: number } => r.score != null) ?? [];
  if (!q || quant == null || rated.length === 0) return null;
  // Areas weigh equally; one with too little to judge is left out.
  const qual = rated.reduce((s, r) => s + r.score, 0) / rated.length;
  return { quant, qual, final: QUANT_WEIGHT * quant + QUAL_WEIGHT * qual, ratings: q.ratings, asOf: q.asOf };
}
