import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { TabRow } from "../../components/ui/TabRow.js";
import { CoreApiError, fundScoresApi, type FundScore, type FundScoreOverview, type FundScoreRanking } from "../../lib/coreApi.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import { RankingTable } from "./RankingTable.js";
import { formatDate, tidyName } from "./fundFormat.js";

// Fund Rankings: every Direct Growth plan ranked within its category by the
// fund-scoring model (core-jobs-service docs/fund-scoring.md): category tabs,
// then one row per fund with rank and status, percentile scores, and rolling
// and trailing returns. Styled like the rest of the app: underlined tabs,
// square bordered sections, the Model drivers heat bands and status pills.

type Show = "all" | "shortlist" | "saved";

const SAVED_KEY = "core.funds.saved";

function loadSaved(): Set<string> {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function storeSaved(s: Set<string>) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify([...s]));
  } catch {
    // Private mode or blocked storage: bookmarks last for this visit only.
  }
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function FundRankingsView() {
  const [overview, setOverview] = useState<FundScoreOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [ranking, setRanking] = useState<FundScoreRanking | null>(null);
  const [rankingError, setRankingError] = useState<string | null>(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState<Set<string>>(loadSaved);
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  // Rendered inside CoreSessionGate; a 401 here means the session expired.
  const onAuthError = useCallback((e: unknown) => {
    if (e instanceof CoreApiError && e.status === 401) {
      resetCoreSession();
      window.location.reload();
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    setOverviewError(null);
    fundScoresApi
      .overview(ac.signal)
      .then(setOverview)
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setOverviewError(
          e instanceof CoreApiError && e.status === 404 ? "No fund scoring run yet. Run fundscore.refresh in core." : errorText(e),
        );
      });
    return () => ac.abort();
  }, [onAuthError]);

  const categoryKey = params.get("c") ?? overview?.categories[0]?.key ?? null;

  useEffect(() => {
    if (!categoryKey) return;
    const ac = new AbortController();
    setLoadingRanking(true);
    setRankingError(null);
    fundScoresApi
      .category(categoryKey, ac.signal)
      .then((r) => {
        setRanking(r);
        setLoadingRanking(false);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setRankingError(errorText(e));
        setLoadingRanking(false);
      });
    return () => ac.abort();
  }, [categoryKey, onAuthError]);

  const toggleSaved = useCallback((code: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      storeSaved(next);
      return next;
    });
  }, []);

  const selectCategory = (key: string) => {
    setParams({ c: key }, { replace: true });
    setQuery("");
  };

  const filter = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (show !== "saved" && !q) return undefined;
    return (f: FundScore) => (show !== "saved" || saved.has(f.scheme_code)) && (!q || `${f.name} ${f.amc}`.toLowerCase().includes(q));
  }, [query, show, saved]);

  const weights = useMemo(() => {
    const scored = ranking?.category.metrics.filter((m) => m.weight > 0) ?? [];
    const total = scored.reduce((s, m) => s + m.weight, 0);
    return scored.map((m) => ({ ...m, share: total > 0 ? m.weight / total : 0 }));
  }, [ranking]);

  const run = ranking?.run ?? overview?.run;
  const funds = ranking?.funds ?? [];
  const counts = overview?.categories.find((c) => c.key === categoryKey);
  const shortlisted = funds.filter((f) => f.status === "shortlist").length;

  const top = funds.find((f) => f.rank === 1) ?? null;
  const savedHere = funds.filter((f) => saved.has(f.scheme_code)).length;
  const scored = funds.filter((f) => f.composite != null).length;
  const showOptions: ReadonlyArray<{ id: Show; label: string }> = [
    { id: "all", label: `All ${funds.length}` },
    { id: "shortlist", label: `Shortlist ${shortlisted}` },
    { id: "saved", label: `Saved ${savedHere}` },
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="font-display text-[28px] leading-tight text-ink">Fund Rankings</h1>
        <p className="mt-1 text-[14px] text-muted">
          Direct Growth plans ranked within their category{run && <>, scored {formatDate(run.as_of)}</>}. Open any fund for its scores and insights.
        </p>
      </header>

      {ranking && (
        <section aria-label="Category summary" className="mb-6 grid grid-cols-1 divide-y divide-line rounded-xl border border-line bg-paper md:grid-cols-[1fr_1.3fr_1.4fr] md:divide-x md:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-[12px] text-muted">Shortlisted in {ranking.category.name}</p>
            <p className="mt-1 text-[28px] font-semibold leading-none tabular-nums text-ink">
              {shortlisted}
              <span className="ml-1.5 text-[14px] font-normal text-muted">of {scored} scored</span>
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-muted">Top ranked</p>
            {top ? (
              <Link to={`/funds/${top.scheme_code}`} className="group mt-1 flex items-baseline justify-between gap-3">
                <span className="truncate text-[15px] font-semibold text-ink underline decoration-line underline-offset-4 group-hover:decoration-ink">{tidyName(top.name)}</span>
                <span className="shrink-0 text-[20px] font-semibold tabular-nums text-ink">{top.composite?.toFixed(1)}</span>
              </Link>
            ) : (
              <p className="mt-1 text-[15px] text-muted">No fund scored</p>
            )}
          </div>
          <div className="px-5 py-4">
            <p className="text-[12px] text-muted">How the score is built · shortlist at {ranking.category.cutoff}+</p>
            <div className="mt-2 flex h-2 w-full gap-px" aria-hidden="true">
              {weights.map((m, i) => (
                <span key={m.id} className={["bg-ink", "bg-ink-2/60", "bg-ink-2/30"][i] ?? "bg-line"} style={{ width: `${m.share * 100}%` }} />
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
              {weights.map((m) => (
                <span key={m.id}>
                  {m.id.startsWith("rolling") ? "10Y rolling return" : m.id.startsWith("sharpe") ? "Sharpe ratio" : "Expense ratio"}{" "}
                  <span className="tabular-nums text-muted">{Math.round(m.share * 100)}%</span>
                </span>
              ))}
            </p>
          </div>
        </section>
      )}

      <section className="border border-line bg-paper">
        {/* Category tabs, the app's underlined tab row (components/ui/TabRow) */}
        <nav className="flex gap-[22px] overflow-x-auto border-b border-line px-5 pt-4 text-[13px] font-semibold" aria-label="Fund categories">
          {overview?.categories.map((c) => {
            const active = c.key === categoryKey;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => selectCategory(c.key)}
                aria-current={active ? "page" : undefined}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 transition-colors duration-100 ease-in ${
                  active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {c.name}
              </button>
            );
          })}
          {!overview && !overviewError && <div className="pb-2.5 text-xs font-normal text-muted">Loading categories…</div>}
        </nav>

        {ranking && (
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 pt-3">
            <TabRow options={showOptions} value={show} onChange={setShow} className="border-b-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${ranking.category.name} funds`}
              aria-label="Search funds in this category"
              className="mb-2 h-8 w-full rounded-md border border-line bg-paper px-3 text-[13px] text-ink outline-none placeholder:text-muted focus:border-ink sm:w-64"
            />
          </div>
        )}

        {overviewError && <p className="px-5 py-6 text-sm text-danger-500">{overviewError}</p>}
        {rankingError && <p className="px-5 py-6 text-sm text-danger-500">Failed to load ranking: {rankingError}</p>}

        {ranking && (
          <div className={loadingRanking ? "opacity-60 transition-opacity" : ""}>
            <RankingTable
              ranking={ranking}
              saved={saved}
              onToggleSaved={toggleSaved}
              shortlistOnly={show === "shortlist"}
              filter={filter}
              onSelect={(f: FundScore) => navigate(`/funds/${f.scheme_code}`)}
              selectedCode={null}
            />
          </div>
        )}
        {!ranking && loadingRanking && <div className="px-5 py-10 text-sm text-muted">Loading ranking…</div>}

        {counts && (
          <footer className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-3 text-xs text-muted">
            <span>
              <span className="font-semibold text-ink">{counts.by_status.shortlist ?? 0}</span> shortlisted
            </span>
            <span>{counts.by_status.below_cutoff ?? 0} below cutoff</span>
            <span>{counts.by_status.filtered_out ?? 0} filtered out</span>
            <span>{counts.by_status.incomplete ?? 0} not scored (under 10 years of history, or data missing)</span>
          </footer>
        )}
      </section>

    </div>
  );
}
