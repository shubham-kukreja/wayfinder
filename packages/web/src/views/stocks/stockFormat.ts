import type { StockCompanyType, StockMetricId, StockScore } from "../../lib/coreApi.js";

// Labels and plain-English readings for the stock scoring model
// (core-jobs-service configs/seed/stock_scoring.yaml, stock scoring PRD §6).

export const STOCK_METRIC_LABEL: Record<StockMetricId, string> = {
  quality: "Quality",
  growth: "Growth",
  margin: "Margin",
  balance_sheet: "Balance sheet",
  cash_conversion: "Cash",
  valuation: "Valuation",
};

const lender = (t: StockCompanyType) => t === "bank" || t === "nbfc";
const financial = (t: StockCompanyType) => lender(t) || t === "insurer";

/** What a metric measures for this kind of company (column header tooltip uses the general reading). */
export function metricMeaning(id: StockMetricId, t: StockCompanyType = "general"): string {
  switch (id) {
    case "quality":
      return financial(t) ? "5-year average ROE" : "5-year average ROCE";
    case "growth":
      return t === "bank"
        ? "Years net interest income grew + years profit grew, last 5 (out of 10)"
        : t === "insurer"
          ? "Years premium grew + years profit grew, last 5 (out of 10)"
          : "Years revenue grew + years profit grew, last 5 (out of 10)";
    case "margin":
      return lender(t) ? "Biggest fall in net interest margin, last 5 years (lower is better)" : "Biggest fall in operating margin, last 5 years (lower is better)";
    case "balance_sheet":
      return lender(t) ? "Equity ÷ assets (higher is better)" : t === "insurer" ? "Solvency ratio (higher is better)" : "Debt ÷ equity (lower is better)";
    case "cash_conversion":
      return lender(t) ? "Gross NPA (lower is better)" : t === "insurer" ? "Conservation ratio (higher is better)" : "5-year operating cash flow ÷ profit";
    case "valuation":
      return financial(t) ? "P/B ÷ its own 5-year median (lower = cheaper)" : "P/E ÷ its own 5-year median (lower = cheaper)";
  }
}

/** The raw value as a short reading, e.g. "ROCE 24.1%". */
export function metricValue(id: StockMetricId, s: StockScore): string {
  const v = s.metrics[id];
  if (v == null) return "no data";
  const t = s.company_type;
  switch (id) {
    case "quality":
      return `${financial(t) ? "ROE" : "ROCE"} ${v.toFixed(1)}%`;
    case "growth":
      return `${v.toFixed(v % 1 ? 1 : 0)} of 10`;
    case "margin":
      return v === 0 ? "never fell" : `fell ${v.toFixed(1)} pts`;
    case "balance_sheet":
      return lender(t) ? `equity ${v.toFixed(1)}% of assets` : t === "insurer" ? `solvency ${v.toFixed(0)}%` : `D/E ${v.toFixed(2)}`;
    case "cash_conversion":
      return lender(t) ? `GNPA ${v.toFixed(2)}%` : t === "insurer" ? `conservation ${v.toFixed(0)}%` : `OCF/PAT ${v.toFixed(2)}x`;
    case "valuation":
      return `${financial(t) ? "P/B" : "P/E"} ${v.toFixed(2)}x its median`;
  }
}

export const FILTER_LABEL: Record<string, string> = {
  history: "Financial history",
  market_cap: "Market cap",
  pledge: "Promoter pledge",
  operating_cash_flow: "Operating cash flow",
};

export function formatCr(v: number | null | undefined): string {
  if (v == null) return "–";
  if (v >= 100000) return `${(v / 100000).toFixed(v >= 1000000 ? 1 : 2)}L`;
  return Math.round(v).toLocaleString("en-IN");
}

export function formatMultiple(v: number | null | undefined): string {
  return v == null || v <= 0 ? "–" : v >= 100 ? v.toFixed(0) : v.toFixed(1);
}

export function statusTitle(s: StockScore): string {
  switch (s.status) {
    case "shortlist":
      return "Passes every filter and scores at or above the cutoff";
    case "below_cutoff":
      return "Passes the filters but scores below the cutoff";
    case "filtered_out":
      return `Fails: ${s.filters
        .filter((f) => !f.ok)
        .map((f) => f.detail)
        .join("; ")}`;
    default:
      return s.missing.includes("not_covered") ? "Not covered by DalalOS" : `Not scored: too few metrics (no ${s.missing.join(", ")})`;
  }
}
