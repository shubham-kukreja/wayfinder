import { useEffect, useState } from "react";
import { coreAuth, coreFetch } from "./coreApi.js";

// Research on funds, from core (docs/fund-research.md there): a weekly job
// writes a report on each of the top funds; an analyst approves it, and only
// then does it count toward the fund's final score.

export type Tone = "good" | "bad" | "neutral";

export interface Rating {
  area: "management" | "portfolio" | "valuation" | "governance";
  /** 0-100, or null when the sources were too thin to judge. */
  score: number | null;
  reason: string;
}

export interface Insight {
  tone: Tone;
  topic: string;
  title: string;
  body: string;
  url: string;
  /** The words in the source the point rests on. */
  quote: string;
}

export interface Report {
  summary: string;
  why: string;
  role: string;
  /** Basket keys this fund suits. */
  suited_to: string[];
  exit_criteria: string[];
  watch: string[];
  ratings: Rating[];
  insights: Insight[];
}

export interface FundResearch {
  id: number;
  scheme_code: string;
  scheme_name: string;
  status: "running" | "proposed" | "approved" | "rejected" | "superseded" | "unchanged" | "failed";
  report: Report | null;
  created_at: string;
}

export interface FinalScore {
  final: number;
  quant: number;
  /** Null without approved research: the final score is then the quantitative one. */
  qual: number | null;
  quant_weight: number;
}

export const AREA_LABEL: Record<Rating["area"], string> = {
  management: "Management",
  portfolio: "Portfolio",
  valuation: "Valuation",
  governance: "Governance and news",
};

export const decideResearch = (id: number, approve: boolean, note: string) =>
  coreFetch<FundResearch>(`/v1/fund-research/${id}/${approve ? "approve" : "reject"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  });

const list = (status: "approved" | "proposed") =>
  coreFetch<{ data: FundResearch[] }>(`/v1/fund-research?status=${status}&limit=200`).then((r) => new Set(r.data.map((a) => a.scheme_code)));

/** The funds with approved research, and those with a report awaiting review. */
export function useResearchedFunds(): { approved: Set<string>; pending: Set<string> } {
  const [state, setState] = useState({ approved: new Set<string>(), pending: new Set<string>() });
  useEffect(() => {
    let live = true;
    // Only badges: the table works without them.
    Promise.all([list("approved"), list("proposed")])
      .then(([approved, pending]) => live && setState({ approved, pending }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/** Whether the signed-in user may approve or reject research. */
export function useCanReview(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    let live = true;
    coreAuth
      .me()
      .then((u) => live && setCan(u.role === "analyst" || u.role === "admin"))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return can;
}
