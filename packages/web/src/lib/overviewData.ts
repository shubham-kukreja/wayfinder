// The Overview page's content. Static, for showing how the pieces fit: there
// is no pipeline behind this page, and decisions made on it are not saved.
//
// Taken from core on 27 Nov 2026: the published allocation and its driver
// scores, data freshness, fund scores, and the research findings (with their
// quotes and sources). Illustrative, with nothing behind it yet: the regime
// label and confidence, theme momentum, and the scenarios.

export const FRESHNESS = { research: "31 Oct 2026", prices: "26 Nov 2026", published: "27 Nov 2026" };

/** Asset classes against neutral, with the reason the model gives for each tilt. */
export const STANCE = [
  { id: "l1.equity", name: "Equity", weight: 55.9, neutral: 55, reason: "Valuations score 83 of 100; momentum is weak at 4" },
  { id: "l1.debt", name: "Debt", weight: 34.6, neutral: 35, reason: "Strong flows (83), held back by the tightening rate path" },
  { id: "l1.metals", name: "Precious metals", weight: 9.6, neutral: 10, reason: "Valuation scores 5 of 100 after a long run-up" },
];

export const CHANGES = [
  { text: "RBI raised the repo rate to 5.50%; markets price 50bp more", tone: "bad" as const },
  { text: "Bank credit growth hit 19.5%, a two-year high", tone: "neutral" as const },
  { text: "GDP grew 7.8% in Q1 FY27, beating the 7.3% expected", tone: "good" as const },
  { text: "IT and pharma results read as beats, up from mixed", tone: "good" as const, pending: true },
];

export const FEEDS = [
  { name: "Fund NAVs", source: "MF APIs", date: "26 Nov" },
  { name: "Markets and indices", source: "NSE, Yahoo", date: "31 Oct" },
  { name: "Fund flows", source: "AMFI", date: "31 Oct" },
  { name: "Fundamentals and estimates", source: "FactSet", date: "31 Oct" },
  { name: "Macro and rates", source: "MOSPI, OECD, RBI, US Treasury", date: "31 Oct" },
];

export const JUDGEMENT = [
  { label: "Policy-neutral mix", value: "55 / 35 / 10", to: "/methodology" },
  { label: "Veto rules armed", value: "20, none firing", to: "/methodology" },
  { label: "Manual overrides", value: "None", to: "/model/overrides" },
  { label: "Last published", value: "27 Nov 2026", to: "/reviews/history" },
  { label: "Next review", value: "In 91 days", to: "/reviews/cadence" },
];

export interface Finding {
  id: number;
  label: string;
  proposed: string;
  previous: string | null;
  confidence: "High" | "Medium" | "Low" | null;
  reasoning: string;
  quote: string;
  source: string;
  url: string;
  sources: number;
}

/** Research findings awaiting a person's decision. */
export const PENDING: Finding[] = [
  {
    id: 70,
    label: "Metals results",
    proposed: "Beats",
    previous: "Beats",
    confidence: "High",
    reasoning: "Three brokerage reviews identify metals as a primary driver of the aggregate earnings beat, with JSW Steel and SAIL among the top upgrades and no misses reported.",
    quote: "Energy, metals, lending financials and power companies were the main contributors to the aggregate earnings beat",
    source: "ETBFSI",
    url: "https://bfsi.economictimes.indiatimes.com/articles/only-47-of-companies-beat-earnings-estimates-in-q2fy27-despite-strong-profit-growth-report/136151823",
    sources: 5,
  },
  {
    id: 65,
    label: "IT results",
    proposed: "Beats",
    previous: "Mixed",
    confidence: "Medium",
    reasoning: "Of 15 IT services companies, 60% beat revenue and 53% beat margin expectations, against 27% and 40% that missed. TCS beat on revenue and profit.",
    quote: "60 per cent of the firms beat on revenue and 53 per cent beat on EBIT margin expectations",
    source: "ETHRWorld",
    url: "https://hr.economictimes.indiatimes.com/news/industry/it-q2-results-beat-low-expectations-but-demand-recovery-pushed-to-fy28-report/135624467",
    sources: 2,
  },
  {
    id: 66,
    label: "Pharma results",
    proposed: "Beats",
    previous: "Mixed",
    confidence: "Medium",
    reasoning: "Jefferies counted six beats, three in line and two misses across eleven covered companies; margins surprised positively.",
    quote: "six beats, three in-line, & two misses",
    source: "Financial Express",
    url: "https://www.financialexpress.com/market/6-pharma-companies-outperform-2-miss-estimates-which-stocks-does-jefferies-favour-4391741/",
    sources: 2,
  },
  {
    id: 64,
    label: "Banking results",
    proposed: "Beats",
    previous: "Beats",
    confidence: "Medium",
    reasoning: "Banks drove Nifty earnings upgrades in the September quarter, and coverage banks' credit growth beat expectations by 2%.",
    quote: "This growth was fueled by BFSI, Metals and Oil & Gas.",
    source: "Motilal Oswal, via Investment Guru",
    url: "https://investmentguruindia.com/newsdetail/india-strategy-interim-review-2qfy27-strong-broad-based-earnings-growth-by-motilal-oswal-financial-services-ltd104846",
    sources: 4,
  },
  {
    id: 69,
    label: "Energy results",
    proposed: "Beats",
    previous: "Beats",
    confidence: "Medium",
    reasoning: "Energy led the aggregate profit beat of 12.6% and most of the FY27 earnings upgrades.",
    quote: "Energy, metals, lending financials and power led the aggregate PAT beat of 12.6 per cent",
    source: "Business Today",
    url: "https://www.businesstoday.in/markets/trending-stocks/story/shriram-finance-nestle-tata-steel-itc-hdfc-securities-portfolio-rejigs-key-risks-post-q2-earnings-569335-2026-11-25",
    sources: 3,
  },
  {
    id: 67,
    label: "Capital goods results",
    proposed: "Mixed",
    previous: "Mixed",
    confidence: "Low",
    reasoning: "Industrials had nine upgrades against ten downgrades; profits grew 28% but input costs squeezed margins.",
    quote: "Industrials recorded nine positive revisions against 10 negative revisions",
    source: "The Economic Times",
    url: "https://economictimes.indiatimes.com/markets/stocks/news/india-incs-earnings-upgrades-outnumber-downgrades-what-jefferies-sees-ahead-for-investors/articleshow/135949789.cms",
    sources: 3,
  },
  {
    id: 68,
    label: "FMCG results",
    proposed: "Mixed",
    previous: "Mixed",
    confidence: "Low",
    reasoning: "No sector-wide tally was found. HUL beat on sales and met on profit; reviews describe strong revenue offset by input-cost pressure.",
    quote: "The profit was in-line with Bloomberg analysts' estimates",
    source: "Business Standard",
    url: "https://www.business-standard.com/companies/quarterly-results/hul-q2-fy27-net-profit-sales-volume-growth-home-care-126102800363_1.html",
    sources: 4,
  },
  {
    id: 63,
    label: "Large-cap EBITDA margin",
    proposed: "20.5%",
    previous: null,
    confidence: null,
    reasoning: "Nifty 50 excluding financials, from NSE's corporate performance review for Q1 FY27.",
    quote: "Nifty 50 ex-Financials 20.5",
    source: "NSE",
    url: "https://nsearchives.nseindia.com/web/mediaattachment/2026-09/Q1FY27_Corporate_Earnings_Review_v1.0_20260911_20260916121318.pdf",
    sources: 1,
  },
];

export type EngineId = "regime" | "outlook" | "holdings" | "narrative" | "scoring" | "scenario";

export const ENGINES: Array<{ id: EngineId; name: string; reading: string; steps: string[] }> = [
  { id: "regime", name: "Regime Detection", reading: "Strong growth, tightening rates", steps: ["Reading macro series", "Classifying the regime"] },
  { id: "outlook", name: "Asset Outlook", reading: "Liquid debt and mid caps lead", steps: ["Scoring each sleeve", "Ranking against the drivers"] },
  { id: "holdings", name: "Holdings Intelligence", reading: "3 funds under watch", steps: ["Reading fund portfolios", "Flagging concentration and changes"] },
  { id: "narrative", name: "Narrative Tracking", reading: "5 live themes", steps: ["Reading news and filings", "Grouping into themes"] },
  { id: "scoring", name: "Agentic Scoring", reading: "8 sectors scored", steps: ["Research agents gathering evidence", "Scoring each sector"] },
  { id: "scenario", name: "Scenario Modelling", reading: "3 scenarios run", steps: ["Shocking the inputs", "Re-running the allocation"] },
];

export const REGIME = {
  label: "Strong growth, tightening rates",
  confidence: 72,
  summary: "Growth is running ahead of expectations while the market prices further rate rises.",
  readings: [
    { name: "GDP growth, Q1 FY27", value: "7.8%", note: "against 7.3% expected" },
    { name: "Bank credit growth", value: "19.5%", note: "two-year high" },
    { name: "Policy repo rate", value: "5.50%", note: "50bp+ more priced in" },
    { name: "Government bond supply", value: "Heavy", note: "rises in the second half" },
    { name: "Corporate credit cycle", value: "Quiet", note: "upgrades far outnumber downgrades" },
    { name: "Credit fund stress", value: "None", note: "no October episode" },
  ],
};

const DRIVER: Record<string, string> = {
  valuation: "Valuation",
  relvalue: "Relative value",
  eps_growth_diff: "Earnings growth gap",
  revisions: "Earnings revisions",
  margin_cycle: "Margin cycle",
  carry: "Carry",
  credit_spread: "Credit spread",
  liquidity: "Liquidity",
  rate_cycle: "Rate cycle",
  ratio: "Gold-silver ratio",
  real_rates: "Real rates",
  industrial: "Industrial demand",
};

const sleeve = (name: string, score: number, weight: number, neutral: number, drivers: Record<string, number>) => {
  const sorted = Object.entries(drivers).sort((a, b) => b[1] - a[1]);
  const [hi, lo] = [sorted[0]!, sorted[sorted.length - 1]!];
  return { name, score, weight, neutral, strongest: `${DRIVER[hi[0]]} ${hi[1]}`, weakest: `${DRIVER[lo[0]]} ${lo[1]}` };
};

/** Sleeve scores from the published run, highest first. */
export const SLEEVES = [
  sleeve("Liquid debt", 80, 14.3, 14.0, { carry: 100, credit_spread: 50, liquidity: 90, rate_cycle: 80 }),
  sleeve("Corporate bonds", 75, 12.2, 12.2, { carry: 100, credit_spread: 100, liquidity: 65, rate_cycle: 35 }),
  sleeve("Mid cap", 62, 11.5, 11.0, { relvalue: 59, valuation: 85 }),
  sleeve("Large cap", 61, 25.7, 24.8, { eps_growth_diff: 50, relvalue: 52, valuation: 84 }),
  sleeve("Gilts", 59, 8.0, 8.8, { carry: 97, credit_spread: 50, liquidity: 75, rate_cycle: 20 }),
  sleeve("Silver", 56, 2.5, 2.5, { ratio: 69, real_rates: 45 }),
  sleeve("International", 50, 10.7, 11.0, { eps_growth_diff: 55, margin_cycle: 12, revisions: 74 }),
  sleeve("Small cap", 49, 8.0, 8.2, { relvalue: 37, valuation: 56 }),
  sleeve("Gold", 39, 7.0, 7.5, { industrial: 50, ratio: 31, real_rates: 40 }),
];

export const THEMES = [
  { name: "Rate-hike repricing", momentum: "Rising", touches: "Debt, banks", note: "Short rates trade well above the repo rate" },
  { name: "Credit boom, funding gap", momentum: "Rising", touches: "Banks", note: "Loans growing faster than deposits" },
  { name: "Demand turning up", momentum: "Steady", touches: "Pharma, FMCG, IT", note: "Early recovery in volumes and revenue" },
  { name: "Capex pace slowing", momentum: "Fading", touches: "Capital goods", note: "New project announcements losing speed" },
  { name: "Trade and tariff risk", momentum: "Steady", touches: "Pharma, metals, IT", note: "Tariffs, carbon rules and visa limits" },
] as const;

/** Latest results reading per sector; confidence is that of the results finding. */
export const SECTORS = [
  { sector: "Banking", results: "Beats", cycle: "Late", overhang: true, confidence: "Medium" },
  { sector: "Metals", results: "Beats", cycle: "Mid", overhang: true, confidence: "High" },
  { sector: "Energy", results: "Beats", cycle: "Late", overhang: true, confidence: "Medium" },
  { sector: "IT", results: "Beats", cycle: "Turning up", overhang: true, confidence: "Medium" },
  { sector: "Pharma", results: "Beats", cycle: "Turning up", overhang: true, confidence: "Medium" },
  { sector: "FMCG", results: "Mixed", cycle: "Turning up", overhang: true, confidence: "Low" },
  { sector: "Auto", results: "Mixed", cycle: "Mid", overhang: true, confidence: "Medium" },
  { sector: "Capital goods", results: "Mixed", cycle: "Mid", overhang: false, confidence: "Low" },
] as const;

export const WATCHED_FUNDS = [
  { code: "120403", name: "Invesco India Mid Cap", flag: "Manager change", note: "Top ten stocks hold 49% of the fund", score: 80.4 },
  { code: "140228", name: "Edelweiss Mid Cap", flag: "Manager change", note: "Two of four managers joined in 2026", score: 83.9 },
  { code: "120843", name: "Quant Flexi Cap", flag: "Regulatory flag", note: "About 23% in one business group", score: 74.2 },
];

/** Changes in percentage points to equity, debt and metals; each set sums to zero. */
export const SCENARIOS = [
  { name: "RBI raises rates another 50bp", moves: [-1.5, 1.0, 0.5], note: "Short-duration debt gains; rate-sensitive equity is trimmed" },
  { name: "Oil price spikes", moves: [-2.0, 0.5, 1.5], note: "Metals take more as a hedge against inflation" },
  { name: "Earnings upgrades broaden", moves: [2.0, -1.5, -0.5], note: "Equity is added across large and mid caps" },
];

export const WORKFLOW = [
  { step: "Classify", value: "Strong growth, tightening", to: "/model/signals", done: true },
  { step: "Identify themes", value: "5 live themes", to: "/notes", done: true },
  { step: "Score", value: "85 signals scored", to: "/model/signals", done: true },
  { step: "Allocate", value: "Published 27 Nov", to: "/allocation", done: true },
  { step: "Validate", value: "2 backtests, review in 91 days", to: "/backtest/runs", done: true },
];

/** The top-ranked fund in the largest categories, from the latest fund scoring. */
export const TOP_FUNDS = [
  { code: "118632", name: "Nippon India Large Cap", category: "Large cap", score: 95.7 },
  { code: "122639", name: "Parag Parikh Flexi Cap", category: "Flexi cap", score: 94.9 },
  { code: "120403", name: "Invesco India Mid Cap", category: "Mid cap", score: 91.9 },
  { code: "118778", name: "Nippon India Small Cap", category: "Small cap", score: 89.2 },
];
