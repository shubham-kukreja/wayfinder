// Client for the core-jobs-service API (`/v1`), the backend CORE is moving to
// (core-jobs-service docs/plan.md, "Dashboard support"). It is separate from
// apiFetch, which talks to the legacy wayfinder server with a bearer token.
//
// Auth is core's cookie session: POST /v1/auth/login sets an HttpOnly
// `core_session` cookie and a readable `core_csrf` cookie that unsafe
// requests echo in X-CSRF-Token. Both cookies are SameSite=Strict, so the API
// must be same-origin: in development Vite proxies /v1 to the local API
// (vite.config.ts); in production the host must proxy /v1 the same way.

import type { FinalScore, FundResearch } from "./fundResearch.js";

const CORE_BASE = import.meta.env.VITE_CORE_API_BASE_URL ?? "";

export class CoreApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function csrfToken(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)core_csrf=([^;]+)/);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

export async function coreFetch<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const csrf = csrfToken();
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }
  const res = await fetch(`${CORE_BASE}${path}`, { ...init, headers, credentials: "same-origin", signal });
  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new CoreApiError(res.status, err?.code ?? "error", err?.message ?? `Request failed (${res.status})`);
  }
  return body as T;
}

/**
 * A series or node key for a /v1 path. CORE keys use only [a-z0-9_.:-],
 * which are path-safe; the "::" separator must stay literal (the API does
 * not decode %3A in path segments). Anything else is encoded.
 */
export function pathKey(key: string): string {
  return key.replace(/[^A-Za-z0-9_.:\-]/g, (c) => encodeURIComponent(c));
}

export interface CoreUser {
  email: string;
  name?: string;
  role: string;
}

export const coreAuth = {
  me: (signal?: AbortSignal) => coreFetch<{ user: CoreUser }>("/v1/me", {}, signal).then((r) => r.user),
  login: (email: string, password: string) =>
    coreFetch<{ user: CoreUser }>("/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).then((r) => r.user),
  logout: () => coreFetch<void>("/v1/auth/logout", { method: "POST" }),
};

// ---- Fund scores (GET /v1/fund-scores, /v1/fund-scores/{category}) ----

export type FundScoreStatus = "shortlist" | "below_cutoff" | "filtered_out" | "incomplete";

export interface FundScoreRun {
  id: number;
  as_of: string;
  config_sha: string;
  summary: Record<string, unknown>;
  created_at: string;
}

export interface FundCategoryCount {
  key: string;
  name: string;
  funds: number;
  by_status: Partial<Record<FundScoreStatus, number>>;
}

export interface FundScoreOverview {
  run: FundScoreRun;
  categories: FundCategoryCount[];
}

export interface FundMetricDef {
  id: string;
  metric: string;
  weight: number;
  period?: string;
  months?: number;
  min_points?: number;
  years?: number;
  fallback_years?: number;
}

export interface FundFilterResult {
  name: "track_record" | "aum" | "manager_change";
  ok: boolean;
  detail: string;
}

export interface FundScore {
  scheme_code: string;
  name: string;
  amc: string;
  category: string;
  status: FundScoreStatus;
  composite: number | null;
  rank: number | null;
  ranked_of: number | null;
  metrics: Record<string, number>;
  percentiles: Record<string, number>;
  filters: FundFilterResult[];
  missing: string[];
  fallbacks: Record<string, number>;
  facts: {
    aum_cr: number | null;
    ter_direct: number | null;
    launch_date: string | null;
    returns_as_of: string | null;
    returns: Record<string, number>;
  };
}

export interface FundScoreRanking {
  run: FundScoreRun;
  category: {
    key: string;
    name: string;
    profile: string;
    cutoff: number;
    metrics: FundMetricDef[];
    filters: { min_track_record_years: number; min_aum_cr: number; manager_change_months: number };
  };
  funds: FundScore[];
}

// ---- Search (GET /v1/search) ----

export interface SearchHit {
  kind: "series" | "node" | "parameter" | "note";
  key: string;
  title: string;
  snippet?: string;
}

export const searchApi = {
  search: (q: string, signal?: AbortSignal) =>
    coreFetch<{ data: SearchHit[] }>(`/v1/search?q=${encodeURIComponent(q)}&limit=12`, {}, signal).then((r) => r.data),
};

/** GET /v1/funds/{code}: a scored fund's full profile. */
export interface FundProfile {
  /** The approved research that counts, and a report awaiting review. */
  research: FundResearch | null;
  pending_research: FundResearch | null;
  final_score: FinalScore | null;
  run: FundScoreRun;
  category: FundScoreRanking["category"];
  score: FundScore;
  details: {
    benchmark: string;
    exit_load_pct: number | null;
    ter_regular: number | null;
    aum_date: string | null;
    risk: Array<{
      years: number;
      benchmark?: string;
      sharpe?: number;
      sortino?: number;
      alpha?: number;
      std_dev?: number;
      downside_capture?: number;
      upside_capture?: number;
      max_drawdown?: number;
    }>;
    monthly: Array<{ month: string; report_date: string; returns: Record<string, { direct?: number; regular?: number; benchmark?: number }> }>;
    managers: Array<{ name: string; start?: string; end?: string }>;
  };
}

export const fundScoresApi = {
  profile: (code: string, signal?: AbortSignal) => coreFetch<FundProfile>(`/v1/funds/${encodeURIComponent(code)}`, {}, signal),
  overview: (signal?: AbortSignal) => coreFetch<FundScoreOverview>("/v1/fund-scores", {}, signal),
  category: (key: string, signal?: AbortSignal) =>
    coreFetch<FundScoreRanking>(`/v1/fund-scores/${encodeURIComponent(key)}`, {}, signal),
};

// ---- Stock scores (GET /v1/stock-scores; core-jobs-service docs/stock-data.md) ----

export type StockMetricId = "quality" | "growth" | "margin" | "balance_sheet" | "cash_conversion" | "valuation";
export type StockCompanyType = "general" | "bank" | "nbfc" | "insurer" | "";

export interface StockSectorCount {
  key: string;
  name: string;
  stocks: number;
  by_status: Partial<Record<FundScoreStatus, number>>;
}

export interface StockScoreModel {
  cutoff: number;
  metrics: Array<{ id: StockMetricId; weight: number }>;
  filters: { min_years: number; min_market_cap_cr: number; max_pledge_pct: number; max_negative_ocf_years: number };
}

export interface StockScore {
  isin: string;
  name: string;
  nse_symbol: string;
  sector: string;
  sector_name: string;
  industry: string;
  company_type: StockCompanyType;
  peer_group: string;
  status: FundScoreStatus;
  composite: number | null;
  /** 1 = best in the sector. */
  rank: number | null;
  ranked_of: number | null;
  peer_rank: number | null;
  peer_count: number;
  metrics: Partial<Record<StockMetricId, number>>;
  percentiles: Partial<Record<StockMetricId, number>>;
  filters: Array<{ name: "history" | "market_cap" | "pledge" | "operating_cash_flow"; ok: boolean; detail: string }>;
  missing: string[];
  facts: {
    market_cap_cr: number | null;
    pe: number | null;
    pb: number | null;
    close: number | null;
    price_date?: string;
    pledge_pct: number | null;
    latest_fy?: string;
    years: number;
    valuation_months: number;
    held_by: number;
    held_value_cr: number;
  };
}

export interface StockScoreOverview {
  run: FundScoreRun;
  model: StockScoreModel;
  sectors: StockSectorCount[];
}

export interface StockScoreRanking {
  run: FundScoreRun;
  model: StockScoreModel;
  sector: StockSectorCount;
  stocks: StockScore[];
}

export const stockScoresApi = {
  overview: (signal?: AbortSignal) => coreFetch<StockScoreOverview>("/v1/stock-scores", {}, signal),
  sector: (key: string, signal?: AbortSignal) =>
    coreFetch<StockScoreRanking>(`/v1/stock-scores/${encodeURIComponent(key)}`, {}, signal),
};

// ---- Ranking map (GET /v1/fund-map/{category}) ----

export interface FundMapFund {
  scheme_code: string;
  name: string;
  amc: string;
  status: FundScoreStatus;
  score: number | null;
  rank: number | null;
  aum_cr: number | null;
  month_end?: string;
  /** Weighted average stock score of the scored equity holdings. */
  holdings_score: number | null;
  /** % of equity weight in stocks with a score. */
  coverage: number;
  /** % of equity weight in shortlisted stocks. */
  shortlist_share: number;
  equity_weight: number;
  holdings: Array<{ isin: string; weight: number }>;
  /** Only on the all-categories map, which has no holdings. */
  category?: string;
  category_name?: string;
  cutoff?: number;
}

export interface FundMapStock {
  isin: string;
  name: string;
  nse_symbol: string;
  sector: string;
  peer_group: string;
  company_type: StockCompanyType;
  status: FundScoreStatus;
  score: number | null;
  percentiles: Partial<Record<StockMetricId, number>>;
  market_cap_cr: number | null;
}

export interface FundMap {
  category: FundScoreRanking["category"];
  fund_run: FundScoreRun;
  stock_run: FundScoreRun;
  stock_cutoff: number;
  funds: FundMapFund[];
  stocks: FundMapStock[];
}

export const fundMapApi = {
  category: (key: string, signal?: AbortSignal) => coreFetch<FundMap>(`/v1/fund-map/${encodeURIComponent(key)}`, {}, signal),
};

// ---- Scoring settings (GET/POST /v1/scoring-settings/{kind}) ----

export type ScoringKind = "fund" | "stock";

export interface ScoringSettingsVersion {
  id: number;
  kind: ScoringKind;
  settings: Record<string, unknown>;
  note: string;
  created_by: string;
  created_at: string;
}

export interface ScoringSettingsView {
  kind: ScoringKind;
  settings: Record<string, unknown>;
  defaults: Record<string, unknown>;
  metrics: Record<string, string[]>;
  composite: "workbook" | "weighted_mean";
  version: ScoringSettingsVersion | null;
  history: ScoringSettingsVersion[];
}

export interface ScoringPreviewItem {
  id: string;
  name: string;
  group: string;
  group_name: string;
  status: FundScoreStatus;
  score: number | null;
  rank: number | null;
  prev_status: FundScoreStatus | "";
  prev_score: number | null;
  prev_rank: number | null;
}

export interface ScoringPreview {
  before: Partial<Record<FundScoreStatus, number>>;
  after: Partial<Record<FundScoreStatus, number>>;
  groups: Array<{ key: string; name: string; before: number; after: number; joined: ScoringPreviewItem[]; left: ScoringPreviewItem[]; rank_changes: number }>;
  movers: ScoringPreviewItem[];
  changed: number;
  total: number;
  /** Funds: score fields to lay over the category's stored rows. Stocks: full stock scores. */
  scores: Array<Record<string, unknown>>;
}

export const scoringSettingsApi = {
  get: (kind: ScoringKind, signal?: AbortSignal) => coreFetch<ScoringSettingsView>(`/v1/scoring-settings/${kind}`, {}, signal),
  preview: (kind: ScoringKind, settings: Record<string, unknown>, group?: string) =>
    coreFetch<ScoringPreview>(`/v1/scoring-settings/${kind}/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(group ? { settings, group } : { settings }),
    }),
  save: (kind: ScoringKind, settings: Record<string, unknown>, note: string) =>
    coreFetch<{ version: ScoringSettingsVersion; job_run_id: string }>(`/v1/scoring-settings/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings, note }),
    }),
  // GET /v1/jobs/{id} returns the run itself (only the 202 from POST wraps it in job_run).
  job: (id: string) => coreFetch<{ id: string; status: string; error?: { message?: string } | null }>(`/v1/jobs/${encodeURIComponent(id)}`),
};
