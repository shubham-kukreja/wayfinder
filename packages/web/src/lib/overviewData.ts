// The Overview page's content. Static, for showing how the pieces fit: there
// is no pipeline behind this page.
//
// Taken from core on 27 Nov 2026: data counts, the published allocation, fund
// screen counts, and the sector and macro research findings.
// Illustrative, with nothing behind it yet: the regime label and its
// confidence, theme momentum, and the scenarios.

export const AS_OF = "26 Nov 2026";

export const STANCE = [
  { name: "Equity", weight: 55.9, neutral: 55, score: 49, color: "#5667FF" },
  { name: "Debt", weight: 34.6, neutral: 35, score: 42, color: "#3E9E52" },
  { name: "Precious metals", weight: 9.6, neutral: 10, score: 35, color: "#D8682F" },
];

export interface InputPillar {
  title: string;
  items: Array<{ label: string; value: string }>;
  to: string;
  link: string;
}

export const INPUTS: InputPillar[] = [
  {
    title: "Quantitative intelligence",
    items: [
      { label: "Macro and markets", value: "417 data series" },
      { label: "Financial fundamentals", value: "14 external feeds" },
      { label: "Fund analytics and flows", value: "1,197 funds screened" },
    ],
    to: "/model/datapoints",
    link: "Data points",
  },
  {
    title: "Qualitative intelligence",
    items: [
      { label: "Earnings and filings", value: "8 sectors read" },
      { label: "Management narratives", value: "5 themes tracked" },
      { label: "News and emerging themes", value: "70 research findings" },
    ],
    to: "/notes",
    link: "Research notes",
  },
  {
    title: "Expert investment judgement",
    items: [
      { label: "Veteran investment playbooks", value: "7 client archetypes" },
      { label: "Research methodologies", value: "5-step method" },
      { label: "Decision and risk frameworks", value: "20 veto rules" },
    ],
    to: "/methodology",
    link: "Methodology",
  },
];

export type EngineId = "regime" | "outlook" | "holdings" | "narrative" | "scoring" | "scenario";

export const ENGINES: Array<{ id: EngineId; name: string; line: string; steps: string[] }> = [
  { id: "regime", name: "Regime Detection", line: "Strong growth, tightening rates", steps: ["Reading macro series", "Classifying the regime"] },
  { id: "outlook", name: "Asset Outlook", line: "Slight tilt to equity", steps: ["Scoring asset classes", "Setting tilts against neutral"] },
  { id: "holdings", name: "Holdings Intelligence", line: "3 funds under watch", steps: ["Reading fund portfolios", "Flagging concentration and changes"] },
  { id: "narrative", name: "Narrative Tracking", line: "5 live themes", steps: ["Reading news and filings", "Grouping into themes"] },
  { id: "scoring", name: "Agentic Scoring", line: "8 sectors scored", steps: ["Research agents gathering evidence", "Scoring each sector"] },
  { id: "scenario", name: "Scenario Modelling", line: "3 scenarios", steps: ["Shocking the inputs", "Re-running the allocation"] },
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

export interface Theme {
  name: string;
  momentum: "Rising" | "Steady" | "Fading";
  touches: string;
  note: string;
}

export const THEMES: Theme[] = [
  { name: "Rate-hike repricing", momentum: "Rising", touches: "Debt, banks", note: "Short rates trade well above the repo rate" },
  { name: "Credit boom, funding gap", momentum: "Rising", touches: "Banks", note: "Loans growing faster than deposits" },
  { name: "Demand turning up", momentum: "Steady", touches: "Pharma, FMCG, IT", note: "Early recovery in volumes and revenue" },
  { name: "Capex pace slowing", momentum: "Fading", touches: "Capital goods", note: "New project announcements losing speed" },
  { name: "Trade and tariff risk", momentum: "Steady", touches: "Pharma, metals, IT", note: "Tariffs, carbon rules and visa limits" },
];

export interface SectorScore {
  sector: string;
  results: "Beats" | "Mixed";
  cycle: "Turning up" | "Mid" | "Late";
  overhang: boolean;
  confidence: "High" | "Medium" | "Low";
}

// Confidence is that of the results finding.
export const SECTORS: SectorScore[] = [
  { sector: "Banking", results: "Beats", cycle: "Late", overhang: true, confidence: "Medium" },
  { sector: "Metals", results: "Beats", cycle: "Mid", overhang: true, confidence: "Medium" },
  { sector: "Energy", results: "Beats", cycle: "Late", overhang: true, confidence: "Medium" },
  { sector: "Pharma", results: "Mixed", cycle: "Turning up", overhang: true, confidence: "Low" },
  { sector: "FMCG", results: "Mixed", cycle: "Turning up", overhang: true, confidence: "Medium" },
  { sector: "IT", results: "Mixed", cycle: "Turning up", overhang: true, confidence: "Low" },
  { sector: "Auto", results: "Mixed", cycle: "Mid", overhang: true, confidence: "Medium" },
  { sector: "Capital goods", results: "Mixed", cycle: "Mid", overhang: false, confidence: "Low" },
];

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
  { step: "Classify", value: "Strong growth, tightening" },
  { step: "Identify themes", value: "5 live themes" },
  { step: "Score", value: "85 signals scored" },
  { step: "Allocate", value: "56 / 35 / 10" },
  { step: "Validate", value: "Published 27 Nov" },
];
