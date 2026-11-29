import { useSyncExternalStore } from "react";
import type { Allocation } from "@wayfinder/engine";
import { basketById, basketLabel, setBaskets, type Basket } from "./baskets.js";
import { coreFetch, type FundScore } from "./coreApi.js";

// Clients and their orders live in core-jobs-service (/v1/clients,
// /v1/orders). They are loaded once into this module (loadBook, behind
// BookGate), so pages read them synchronously. A client's plan is derived
// live from the model allocation and Fund Rankings.

export interface Client {
  id: string;
  name: string;
  /** Total net worth, ₹. */
  netWorth: number;
  /** The suggested amount for the next investment, ₹. */
  investable: number;
  /** Basket (client archetype) id, lib/baskets.ts. */
  basket: string;
  basketName: string;
  since: string;
  city: string;
  /** When a goal-funding client needs the money (ISO date), else null. */
  goalDate: string | null;
}

/** Every client, once loadBook has run. */
export let CLIENTS: Client[] = [];

export const clientById = (id: string | undefined) => CLIENTS.find((c) => c.id === id) ?? null;

/** A fund the plan can buy. */
export interface FundChoice {
  schemeCode: string;
  schemeName: string;
  amc?: string;
  status?: FundScore["status"];
  rank?: number | null;
  rankedOf?: number | null;
  composite?: number | null;
  /** Where the pick came from. */
  source: "ranking" | "default" | "search";
}

// Which Fund Rankings category serves each sleeve, and (for categories that
// mix sleeves, like Precious Metals) a name test. Debt sleeves have no
// ranking yet and fall back to the sleeve's default fund.
const SLEEVE_CATEGORY: Record<string, { category: string; match?: RegExp }> = {
  "equity.large": { category: "large_cap" },
  "equity.mid": { category: "mid_cap" },
  "equity.small": { category: "small_cap" },
  "equity.intl": { category: "global_fof" },
  "metals.gold": { category: "precious_metals", match: /gold/i },
  "metals.silver": { category: "precious_metals", match: /silver/i },
  "sector.banking": { category: "thematic_banking" },
  "sector.it": { category: "thematic_technology" },
  "sector.pharma": { category: "thematic_healthcare" },
  "sector.fmcg": { category: "thematic_consumption" },
  "sector.capgoods": { category: "thematic_infrastructure" },
  "sector.auto": { category: "thematic_other", match: /auto|transport|mobility/i },
  "sector.energy": { category: "thematic_other", match: /energy|power|psu|commodit/i },
  "sector.metals": { category: "thematic_other", match: /metal|commodit/i },
};

export const sleeveCategory = (sleeve: string) => SLEEVE_CATEGORY[sleeve] ?? null;

const STATUS_ORDER: Record<FundScore["status"], number> = { shortlist: 0, below_cutoff: 1, filtered_out: 2, incomplete: 3 };

/** A sleeve's ranked candidates, best first: shortlist by rank, then the rest. */
export function candidatesFor(sleeve: string, funds: FundScore[]): FundChoice[] {
  const m = SLEEVE_CATEGORY[sleeve];
  return funds
    .filter((f) => !m?.match || m.match.test(f.name))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name))
    .map((f) => ({
      schemeCode: f.scheme_code,
      schemeName: f.name,
      amc: f.amc,
      status: f.status,
      rank: f.rank,
      rankedOf: f.ranked_of,
      composite: f.composite,
      source: "ranking" as const,
    }));
}

export interface PlanLine {
  sleeve: string;
  label: string;
  weight: number; // 0-1 of the portfolio
  amount: number; // ₹, rounded to ₹100
  color: string;
}

/**
 * Splits the investable amount over the allocation's sleeves, in the model's
 * order, rounded to ₹100 with the remainder on the largest line so the total
 * is exact.
 */
export function planLines(allocation: Allocation, investable: number, color: (id: string) => string): PlanLine[] {
  const rows = allocation.rollup.filter((r) => r.portfolioWeight > 0.0005);
  const total = rows.reduce((s, r) => s + r.portfolioWeight, 0) || 1;
  const lines = rows.map((r) => {
    const weight = r.portfolioWeight / total;
    return { sleeve: r.id, label: r.label, weight, amount: Math.round((weight * investable) / 100) * 100, color: color(r.id) };
  });
  const diff = investable - lines.reduce((s, l) => s + l.amount, 0);
  const largest = lines.reduce<PlanLine | null>((m, l) => (!m || l.amount > m.amount ? l : m), null);
  if (largest) largest.amount += diff;
  return lines;
}

// ---- orders and holdings --------------------------------------------------------

export interface OrderLine {
  sleeve: string;
  label: string;
  schemeCode: string;
  schemeName: string;
  amount: number;
}

export interface Order {
  id: string;
  date: string; // ISO date
  amount: number;
  lines: OrderLine[];
  /** A past investment from the client records (not placed here). */
  seed?: boolean;
  /** invest: new money; rebalance: sells and buys that net to zero. */
  kind?: "invest" | "rebalance" | "harvest";
}

interface WireClient {
  id: string;
  name: string;
  city: string;
  net_worth: number;
  investable: number;
  basket: string;
  since: string;
  goal_date: string | null;
}

interface WireBasket extends Omit<Basket, "id" | "riskCapacity" | "profile"> {
  key: string;
  risk_capacity: string;
  risk_profile: string | null;
}

interface WireOrder {
  id: string;
  client: string;
  date: string;
  kind: NonNullable<Order["kind"]>;
  amount: number;
  source: "records" | "app";
  lines: Array<{ sleeve: string; label: string; scheme_code: string; scheme_name: string; amount: number }>;
}

const toOrder = (o: WireOrder): Order => ({
  id: o.id,
  date: o.date,
  kind: o.kind,
  amount: o.amount,
  seed: o.source === "records",
  lines: o.lines.map((l) => ({ sleeve: l.sleeve, label: l.label, schemeCode: l.scheme_code, schemeName: l.scheme_name, amount: l.amount })),
});

async function fetchOrders(client?: string): Promise<WireOrder[]> {
  const out: WireOrder[] = [];
  let cursor: string | null = null;
  do {
    const q = new URLSearchParams({ limit: "500" });
    if (client) q.set("client", client);
    if (cursor) q.set("cursor", cursor);
    const res: { data: WireOrder[]; next_cursor: string | null } = await coreFetch(`/v1/orders?${q}`);
    out.push(...res.data);
    cursor = res.next_cursor;
  } while (cursor);
  return out;
}

/** Orders by client id, newest first. */
let orders = new Map<string, Order[]>();
let version = 0;
let loaded = false;
const listeners = new Set<() => void>();

function changed() {
  version += 1;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Changes whenever the loaded book does. */
export const useBookVersion = () => useSyncExternalStore(subscribe, () => version);

export const bookLoaded = () => loaded;

let loading: Promise<void> | null = null;

// Counts saved changes, so a load that began before one is not applied over it.
let writes = 0;

async function fetchBook(): Promise<void> {
  const before = writes;
  const [baskets, clients, all] = await Promise.all([
    coreFetch<{ data: WireBasket[] }>("/v1/baskets"),
    coreFetch<{ data: WireClient[] }>("/v1/clients"),
    fetchOrders(),
  ]);
  if (writes !== before) return fetchBook();
  setBaskets(
    baskets.data.map(({ key, risk_capacity, risk_profile, ...b }) => ({ ...b, id: key, riskCapacity: risk_capacity, profile: risk_profile })),
  );
  CLIENTS = clients.data.map((c) => {
    const b = basketById(c.basket);
    return {
      id: c.id,
      name: c.name,
      city: c.city,
      netWorth: c.net_worth,
      investable: c.investable,
      basket: c.basket,
      basketName: b ? basketLabel(b) : c.basket,
      since: c.since,
      goalDate: c.goal_date,
    };
  });
  const by = new Map<string, Order[]>();
  for (const o of all) by.set(o.client, [...(by.get(o.client) ?? []), toOrder(o)]);
  orders = by;
  loaded = true;
  changed();
}

/** Loads (or refreshes) baskets, clients and orders from core. */
export function loadBook(): Promise<void> {
  loading ??= fetchBook().finally(() => {
    loading = null;
  });
  return loading;
}

const NONE: Order[] = [];

export const loadOrders = (clientId: string): Order[] => orders.get(clientId) ?? NONE;

async function reloadOrders(clientId: string): Promise<void> {
  writes += 1;
  const next = (await fetchOrders(clientId)).map(toOrder);
  orders = new Map(orders).set(clientId, next);
  changed();
}

const ordersPath = (clientId: string) => `/v1/clients/${encodeURIComponent(clientId)}/orders`;

/** Records an order in core, dated today. Lines of ₹0 are left out. */
export async function placeOrder(clientId: string, order: { kind: NonNullable<Order["kind"]>; lines: OrderLine[] }): Promise<void> {
  const lines = order.lines
    .map((l) => ({
      sleeve: l.sleeve,
      label: l.label,
      scheme_code: l.schemeCode,
      scheme_name: l.schemeName,
      amount: Math.round(l.amount),
    }))
    .filter((l) => l.amount !== 0);
  await coreFetch(ordersPath(clientId), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ kind: order.kind, lines }),
  });
  // The order is recorded; a failed refresh must not read as a failed order.
  await reloadOrders(clientId).catch(() => undefined);
}

/** Withdraws the orders the signed-in user recorded for a client. */
export async function resetOrders(clientId: string): Promise<void> {
  await coreFetch(ordersPath(clientId), { method: "DELETE" });
  await reloadOrders(clientId);
}

export interface Holding {
  schemeCode: string;
  schemeName: string;
  sleeve: string;
  label: string;
  invested: number;
}

/** Invested amount per fund across all orders, largest first. */
export function holdingsOf(orders: Order[]): Holding[] {
  const by = new Map<string, Holding>();
  for (const o of orders) {
    for (const l of o.lines) {
      const h = by.get(l.schemeCode) ?? { schemeCode: l.schemeCode, schemeName: l.schemeName, sleeve: l.sleeve, label: l.label, invested: 0 };
      h.invested += l.amount;
      by.set(l.schemeCode, h);
    }
  }
  return [...by.values()].sort((a, b) => b.invested - a.invested);
}

/** The asset class a sleeve belongs to (sector sleeves sit in equity). */
export function assetClassOf(sleeve: string): "equity" | "debt" | "metals" {
  if (sleeve.startsWith("debt.")) return "debt";
  if (sleeve.startsWith("metals.")) return "metals";
  return "equity";
}
