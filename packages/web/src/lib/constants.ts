// The left nav's sections, shared by the sidebar and the mobile strip:
// Clients (the people you serve), Intelligence (what the model and fund
// research say), Verification (testing it), Governance (publishing it), and Notes.
export interface NavRoute {
  path: string;
  label: string;
}

export const NAV_GROUPS: ReadonlyArray<{ id: string; label: string; routes: readonly NavRoute[] }> = [
  {
    id: "clients",
    label: "Clients",
    routes: [
      { path: "/clients", label: "Dashboard" },
      { path: "/baskets", label: "Baskets" },
    ],
  },
  {
    id: "intelligence",
    label: "Intelligence",
    routes: [
      { path: "/overview", label: "Overview" },
      { path: "/allocation", label: "Allocation" },
      { path: "/funds", label: "Fund Rankings" },
      { path: "/stocks", label: "Stock Rankings" },
      { path: "/rankings/map", label: "Ranking Map" },
      { path: "/rankings/settings", label: "Scoring Settings" },
      { path: "/model/signals", label: "Signals" },
      { path: "/model/datapoints", label: "Data Points" },
      { path: "/model/overrides", label: "Overrides" },
    ],
  },
  {
    id: "verification",
    label: "Verification",
    routes: [
      { path: "/backtest/new", label: "New Backtest" },
      { path: "/backtest/runs", label: "Backtest Runs" },
    ],
  },
  {
    id: "governance",
    label: "Governance",
    routes: [
      { path: "/reviews/decide", label: "Compare & Publish" },
      { path: "/reviews/history", label: "History" },
      { path: "/reviews/cadence", label: "Cadence" },
    ],
  },
];

// Notes is one page, so it is a section that is itself the link.
export const NOTES_ROUTE: NavRoute = { path: "/notes", label: "Notes" };

// Reference material, pinned to the very bottom of the sidebar.
export const METHODOLOGY_ROUTE: NavRoute = { path: "/methodology", label: "Methodology" };


// Dev-only fixture switcher. The live server only serves the healthy
// snapshot so far (GET /api/snapshot — see routes/snapshot.ts), so the
// mock fixtures remain how the other four required states (§12.4) are
// reached and demoed until the server can produce them itself.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001";
export const CURRENT_SNAPSHOT_URL = `${API_BASE_URL}/api/snapshot`;
export const DRAFT_SNAPSHOT_URL = `${API_BASE_URL}/api/snapshot/draft`;
export const PUBLISHED_SNAPSHOT_URL = `${API_BASE_URL}/api/snapshot/published`;

export const FIXTURES: Array<{ id: string; label: string; url: string }> = [
  { id: "live", label: "Live draft", url: CURRENT_SNAPSHOT_URL },
  { id: "published", label: "Published", url: PUBLISHED_SNAPSHOT_URL },
  { id: "healthy", label: "Healthy (mock)", url: "/snapshot.json" },
  { id: "degraded", label: "Degraded (mock)", url: "/snapshot-degraded.json" },
  { id: "cold-start", label: "Cold start (mock)", url: "/snapshot-cold-start.json" },
  { id: "extreme", label: "Extreme (mock)", url: "/snapshot-extreme.json" },
  { id: "empty-sleeve", label: "Empty sleeve (mock)", url: "/snapshot-empty-sleeve.json" },
];
