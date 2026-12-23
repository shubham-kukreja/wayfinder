import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CoreApiError,
  coreAuth,
  scoringSettingsApi,
  type ScoringKind,
  type ScoringSettingsVersion,
  type ScoringSettingsView,
} from "../../lib/coreApi.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import { formatDate } from "../funds/fundFormat.js";
import { describeChange, handoffKey, toForm } from "./scoringForm.js";

// Scoring History: every saved change to fund and stock scoring weights, in
// one list, newest first. Weights are edited on the rankings pages; Restore
// opens that page with an old version applied, to preview before saving.

type Filter = "all" | ScoringKind;

const KIND_LABEL: Record<ScoringKind, string> = {
  fund: "Funds",
  stock: "Stocks",
};

export function ScoringHistoryView() {
  const [views, setViews] = useState<
    Partial<Record<ScoringKind, ScoringSettingsView>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const navigate = useNavigate();

  useEffect(() => {
    const ac = new AbortController();
    coreAuth
      .me(ac.signal)
      .then((u) => setIsAdmin(u.role === "admin"))
      .catch(() => {});
    Promise.all([
      scoringSettingsApi.get("fund", ac.signal),
      scoringSettingsApi.get("stock", ac.signal),
    ])
      .then(([fund, stock]) => setViews({ fund, stock }))
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        if (e instanceof CoreApiError && e.status === 401) resetCoreSession();
        else
          setError(e instanceof Error ? e.message : "Failed to load history");
      });
    return () => ac.abort();
  }, []);

  // Each version with what it changed from the one before it (or the defaults).
  const rows = useMemo(() => {
    const out: Array<{
      v: ScoringSettingsVersion;
      changes: string[];
      inForce: boolean;
    }> = [];
    for (const kind of ["fund", "stock"] as const) {
      const view = views[kind];
      if (!view) continue;
      view.history.forEach((v, i) => {
        const older = view.history[i + 1]?.settings ?? view.defaults;
        out.push({
          v,
          changes: describeChange(
            kind,
            toForm(kind, v.settings),
            toForm(kind, older),
          ),
          inForce: i === 0,
        });
      });
    }
    return out
      .sort((a, b) => b.v.created_at.localeCompare(a.v.created_at))
      .filter((r) => filter === "all" || r.v.kind === filter);
  }, [views, filter]);

  const restore = (v: ScoringSettingsVersion) => {
    try {
      sessionStorage.setItem(
        handoffKey(v.kind),
        JSON.stringify({
          settings: v.settings,
          note: `Restore ${KIND_LABEL[v.kind].toLowerCase()} version ${v.id}`,
        }),
      );
    } catch {
      // Blocked storage: the rankings page opens without the draft.
    }
    navigate(v.kind === "fund" ? "/funds" : "/stocks");
  };

  const loaded = views.fund && views.stock;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[900px] px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="font-display text-[28px] leading-tight text-ink">
          Scoring History
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Every saved change to the weights, cutoff and filters behind{" "}
          <Link
            to="/funds"
            className="text-ink underline decoration-line underline-offset-2"
          >
            Fund Rankings
          </Link>{" "}
          and{" "}
          <Link
            to="/stocks"
            className="text-ink underline decoration-line underline-offset-2"
          >
            Stock Rankings
          </Link>
          . Change them with Edit weights on either page.
        </p>
      </header>

      <div
        className="mb-5 flex h-10 w-fit items-center rounded-lg bg-paper-2 p-1"
        role="tablist"
        aria-label="Show"
      >
        {(["all", "fund", "stock"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={filter === k}
            onClick={() => setFilter(k)}
            className={`h-8 rounded-md px-3 text-[13px] font-semibold transition-colors duration-100 ease-in ${filter === k ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink"}`}
          >
            {k === "all" ? "All" : KIND_LABEL[k]}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-5 rounded-lg bg-danger-50 px-4 py-3 text-[13px] text-danger-500">
          {error}
        </p>
      )}
      {!loaded && !error && <p className="text-sm text-muted">Loading…</p>}

      {loaded && (
        <ol className="divide-y divide-line rounded-xl border border-line bg-paper">
          {rows.length === 0 && (
            <li className="px-5 py-10 text-center text-[13px] text-muted">
              No changes saved yet: the defaults from the scoring config are in
              force.
            </li>
          )}
          {rows.map(({ v, changes, inForce }) => (
            <li key={`${v.kind}-${v.id}`} className="flex gap-4 px-5 py-4">
              <span
                className={`mt-0.5 h-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${v.kind === "fund" ? "bg-lilac text-ink" : "bg-paper-2 text-ink-2"}`}
              >
                {KIND_LABEL[v.kind]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[14px] font-semibold text-ink">
                    Version {v.id}
                  </span>
                  {inForce && (
                    <span className="rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-semibold uppercase tracking-eyebrow text-brand-800">
                      In force
                    </span>
                  )}
                  <span className="text-[12px] text-muted">
                    {formatDate(v.created_at)}
                    {v.created_by ? ` · ${v.created_by}` : ""}
                  </span>
                </div>
                {v.note && (
                  <p className="mt-1 text-[13px] text-ink-2">“{v.note}”</p>
                )}
                <p className="mt-1 text-[13px] text-muted">
                  {changes.length
                    ? changes.join(" · ")
                    : "No change from the version before."}
                </p>
              </div>
              {isAdmin && !inForce && (
                <button
                  type="button"
                  onClick={() => restore(v)}
                  className="h-fit shrink-0 text-[13px] font-semibold text-ink-2 hover:text-ink"
                  title="Open the rankings with this version applied, to preview before saving"
                >
                  Restore
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
