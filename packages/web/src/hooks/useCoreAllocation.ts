import { useEffect, useState } from "react";
import type { Allocation } from "@wayfinder/engine";
import { loadModelAllocation, loadPortfolioAllocation, toAllocation, type ModelPortfolio, type PortfolioAllocation } from "../lib/portfolioApi.js";

/**
 * Which allocation to read: a client's model portfolio, a model portfolio by
 * key, or (neither) the CORE allocation that Allocation shows.
 */
export type AllocationSource = { client?: string; portfolio?: string };

interface Loaded {
  data: PortfolioAllocation;
  portfolio: ModelPortfolio | null;
}

// One request per source, shared by everything on a page. A client's is read
// again on each page (their goal date may have changed); the others are kept
// for the page load.
const cached = new Map<string, Promise<Loaded>>();

function load({ client, portfolio }: AllocationSource): Promise<Loaded> {
  const path = client
    ? `/v1/clients/${encodeURIComponent(client)}/allocation`
    : portfolio
      ? `/v1/model-portfolios/${encodeURIComponent(portfolio)}/allocation`
      : "";
  let p = cached.get(path);
  if (!p) {
    p = path ? loadModelAllocation(path) : loadPortfolioAllocation().then((r) => ({ data: r.data, portfolio: null }));
    cached.set(path, p);
    const forget = () => cached.delete(path);
    p.then(() => client && setTimeout(forget, 5_000), forget);
  }
  return p;
}

export interface CoreAllocation {
  data: PortfolioAllocation | null;
  allocation: Allocation | null;
  /** The model portfolio shown; null for the CORE allocation. */
  portfolio: ModelPortfolio | null;
  loading: boolean;
  error: string | null;
}

const LOADING: CoreAllocation = { data: null, allocation: null, portfolio: null, loading: true, error: null };

// Core's allocation, as published (else, for the CORE allocation, the draft).
export function useCoreAllocation(source: AllocationSource = {}): CoreAllocation {
  const key = `${source.client ?? ""}|${source.portfolio ?? ""}`;
  const [state, setState] = useState<CoreAllocation & { key: string }>({ ...LOADING, key });
  useEffect(() => {
    let live = true;
    load(source)
      .then(
        ({ data, portfolio }) => live && setState({ key, data, portfolio, allocation: toAllocation(data), loading: false, error: null }),
      )
      .catch((err: unknown) => live && setState({ ...LOADING, key, loading: false, error: err instanceof Error ? err.message : String(err) }));
    return () => {
      live = false;
    };
  }, [key]);
  // A change of source must not show the previous one's weights.
  return state.key === key ? state : LOADING;
}
