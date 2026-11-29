import { coreFetch, fundScoresApi } from "./coreApi.js";
import { loadPortfolioAllocation, type PortfolioAllocation } from "./portfolioApi.js";
import type { Finding } from "./overviewData.js";

// The parts of Overview that core computes: the published allocation and its
// driver scores, how fresh the data is, the rules and reviews around the
// model, the top-ranked funds, and the research findings awaiting a decision.

export interface Stance {
  id: string;
  name: string;
  /** Percent of the portfolio. */
  weight: number;
  neutral: number;
  reason: string;
}

export interface SleeveScore {
  name: string;
  score: number;
  weight: number;
  neutral: number;
  strongest: string;
  weakest: string;
}

export interface Feed {
  name: string;
  series: number;
  /** Newest observation, ISO date. */
  latest: string | null;
  stale: number;
  missing: number;
}

export interface TopFund {
  code: string;
  name: string;
  category: string;
  score: number;
}

export interface Overview {
  /** ISO date the shown allocation was published (its as-of date if not). */
  published: string;
  isDraft: boolean;
  stance: Stance[];
  sleeves: SleeveScore[];
  feeds: Feed[];
  dataTo: string | null;
  scoredOn: string;
  totals: { tracked: number; fresh: number; stale: number; missing: number };
  fundsScored: number;
  vetoes: { armed: number; firing: number };
  overrides: number;
  /** Days to the next review; negative once overdue, null before any entry. */
  nextReviewDays: number | null;
  topFunds: TopFund[];
}

const CLASS_NAMES: Record<string, string> = { "l1.equity": "Equity", "l1.debt": "Debt", "l1.metals": "Precious metals" };

const SLEEVE_NAMES: Record<string, string> = {
  "equity.large": "Large cap",
  "equity.mid": "Mid cap",
  "equity.small": "Small cap",
  "equity.intl": "International",
  "debt.liquid": "Liquid debt",
  "debt.corporate": "Corporate bonds",
  "debt.gilt": "Gilts",
  "metals.gold": "Gold",
  "metals.silver": "Silver",
};

const DRIVER_NAMES: Record<string, string> = {
  valuation: "Valuation",
  momentum: "Momentum",
  flows: "Flows",
  macro: "Macro",
  fundamentals: "Fundamentals",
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

const TOP_CATEGORIES = ["large_cap", "flexi_cap", "mid_cap", "small_cap"];

/** A bucket's drivers that have data, highest first (missing ones score 50 by rule). */
function drivers(p: PortfolioAllocation, node: string): Array<[string, number]> {
  const missing = new Set(p.warnings.filter((w) => w.code === "missing_score" && w.node === node).map((w) => String(w.series).split("::")[1]));
  return Object.entries(p.drivers[node] ?? {})
    .filter(([k]) => k !== "composite" && !missing.has(k))
    .sort((a, b) => b[1] - a[1]);
}

const driver = (d: [string, number] | undefined) => (d ? `${DRIVER_NAMES[d[0]] ?? d[0]} ${Math.round(d[1])}` : "");

function stanceOf(p: PortfolioAllocation): Stance[] {
  const order = Object.keys(CLASS_NAMES);
  return [...p.asset_classes]
    .sort((a, b) => order.indexOf(a.node) - order.indexOf(b.node))
    .map((a) => {
      const d = drivers(p, a.node);
      const [hi, lo] = [d[0], d.length > 1 ? d[d.length - 1] : undefined];
      const reason = !hi ? "No driver data" : `Strongest: ${driver(hi)} of 100${lo ? ` · weakest: ${driver(lo)}` : ""}`;
      return { id: a.node, name: CLASS_NAMES[a.node] ?? a.node, weight: a.weight * 100, neutral: a.compare * 100, reason };
    });
}

function sleevesOf(p: PortfolioAllocation): SleeveScore[] {
  return p.sleeves
    .filter((s) => SLEEVE_NAMES[s.node])
    .map((s) => {
      const d = drivers(p, s.node);
      const composite = p.drivers[s.node]?.composite ?? p.steps[s.node]?.composite;
      return {
        name: SLEEVE_NAMES[s.node]!,
        score: Math.round(typeof composite === "number" ? composite : 50),
        weight: s.weight * 100,
        neutral: s.neutral * 100,
        strongest: driver(d[0]) || "—",
        weakest: driver(d[d.length - 1]) || "—",
      };
    })
    .sort((a, b) => b.score - a.score);
}

interface RegistryRow {
  layer: string;
  group: string;
  freshness: "fresh" | "stale" | "missing";
  observed_at: string | null;
}

const GROUP_NAMES: Record<string, string> = {
  equity: "Equity",
  debt: "Debt",
  metals: "Precious metals",
  veto: "Veto triggers",
  governance: "Model parameters",
};

function feedsOf(rows: RegistryRow[]): Feed[] {
  return Object.entries(GROUP_NAMES).flatMap(([group, name]) => {
    const mine = rows.filter((r) => r.group === group);
    if (mine.length === 0) return [];
    const latest = mine.reduce<string | null>((m, r) => (r.observed_at && (!m || r.observed_at > m) ? r.observed_at : m), null);
    return [{ name, series: mine.length, latest, stale: mine.filter((r) => r.freshness === "stale").length, missing: mine.filter((r) => r.freshness === "missing").length }];
  });
}

export async function loadOverview(): Promise<Overview> {
  const [alloc, registry, draft, cadence, funds, ...rankings] = await Promise.all([
    loadPortfolioAllocation(),
    coreFetch<{ rows: RegistryRow[]; totals: { tracked: number; by_freshness: Record<string, number> } }>("/v1/registry"),
    coreFetch<{ overrides: unknown[] }>("/v1/draft"),
    coreFetch<{ data: Array<{ last_entry: string | null; days_remaining: number }> }>("/v1/cadence"),
    fundScoresApi.overview(),
    ...TOP_CATEGORIES.map((c) => fundScoresApi.category(c)),
  ]);
  const p = alloc.data;
  const due = cadence.data.filter((c) => c.last_entry).map((c) => c.days_remaining);
  return {
    published: (p.version.published_at ?? p.version.as_of).slice(0, 10),
    isDraft: alloc.fallbackUsed,
    stance: stanceOf(p),
    sleeves: sleevesOf(p),
    feeds: feedsOf(registry.rows),
    // Parameters carry no observations, so they do not move this date.
    dataTo: feedsOf(registry.rows.filter((r) => r.group !== "governance")).reduce<string | null>((m, f) => (f.latest && (!m || f.latest > m) ? f.latest : m), null),
    scoredOn: funds.run.as_of,
    totals: {
      tracked: registry.totals.tracked,
      fresh: registry.totals.by_freshness.fresh ?? 0,
      stale: registry.totals.by_freshness.stale ?? 0,
      missing: registry.totals.by_freshness.missing ?? 0,
    },
    fundsScored: funds.categories.reduce((s, c) => s + c.funds, 0),
    vetoes: { armed: registry.rows.filter((r) => r.layer === "veto").length, firing: p.vetoes.length },
    overrides: draft.overrides.length,
    nextReviewDays: due.length ? Math.min(...due) : null,
    topFunds: rankings.flatMap((r) => {
      const f = r.funds.find((x) => x.rank === 1);
      return f && f.composite != null ? [{ code: f.scheme_code, name: f.name, category: r.category.name, score: f.composite }] : [];
    }),
  };
}

// ---- research findings (GET /v1/research/proposals) ------------------------

interface Proposal {
  id: number;
  series: string;
  value_num?: number;
  value_cat?: string;
  previous?: number | string | boolean;
  confidence?: "low" | "medium" | "high";
  reasoning?: string;
  evidence: Array<{ url: string; title?: string; quote: string }>;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const reading = (v: number | string | boolean) => (typeof v === "string" ? capitalise(v.replace(/_/g, " ")) : String(v));

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export async function loadFindings(): Promise<Finding[]> {
  const res = await coreFetch<{ data: Proposal[] }>("/v1/research/proposals?status=proposed&limit=200");
  return Promise.all(
    res.data.map(async (p) => {
      // The series name is the finding's title; its key serves if that fails.
      const name = await coreFetch<{ name: string }>(`/v1/series/${p.series}`).then(
        (s) => s.name,
        () => p.series,
      );
      const first = p.evidence[0];
      return {
        id: p.id,
        label: name,
        proposed: reading(p.value_cat ?? p.value_num ?? "—"),
        previous: p.previous == null ? null : reading(p.previous),
        confidence: p.confidence ? (capitalise(p.confidence) as Finding["confidence"]) : null,
        reasoning: p.reasoning ?? "",
        quote: first?.quote ?? "",
        source: first ? host(first.url) : "",
        // Evidence comes from fetched pages: link only to web addresses.
        url: first && /^https?:\/\//i.test(first.url) ? first.url : "",
        sources: p.evidence.length,
      };
    }),
  );
}

/** Approving writes the value as an analyst datapoint; a rejection says why. */
export async function decideFinding(id: number, decision: "approved" | "rejected", note: string): Promise<void> {
  await coreFetch(`/v1/research/proposals/${id}/${decision === "approved" ? "approve" : "reject"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note ? { note } : {}),
  });
}
