import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { InfoPopover } from "../../components/ui/InfoPopover.js";
import { CoreApiError, fundScoresApi, type FundScore, type FundScoreOverview, type FundScoreRanking } from "../../lib/coreApi.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import { RankedList, RankingControls, type RankedItem } from "../rankings/RankedList.js";
import { DataTable, LayoutToggle, StatusDot, passingRanks, useLayout, type DataColumn } from "../rankings/DataTable.js";
import { formatAum, formatDate, formatPct, isNewFund, metricLabel, missingText, tidyName } from "./fundFormat.js";
import { NewFundTag } from "./NewFundTag.js";
import { useScoringDraft } from "../scoring/useScoringDraft.js";
import { DraftBanner, EditWeightsButton } from "../scoring/DraftBanner.js";
import { ScoringEditor } from "../scoring/ScoringEditor.js";
import type { ScoringForm } from "../scoring/scoringForm.js";

// Fund Rankings: every Direct Growth plan ranked within its category by the
// fund-scoring model (core-jobs-service docs/fund-scoring.md). A category
// picker, then a ranked list (views/rankings/RankedList), or a table of
// every data point (views/rankings/DataTable); each fund opens its page.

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

/** The stored ranking with a draft's proposed scores and settings laid over it. */
function overlayFunds(r: FundScoreRanking, scores: Array<Record<string, unknown>>, form: ScoringForm): FundScoreRanking {
  const by = new Map(scores.map((s) => [s.scheme_code as string, s as Partial<FundScore>]));
  const funds = r.funds
    .map((f) => ({ ...f, ...(by.get(f.scheme_code) ?? {}) }))
    .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name));
  const metrics = r.category.metrics.map((m) => ({ ...m, weight: (form.weights[m.id] ?? m.weight * 100) / 100 }));
  return { ...r, funds, category: { ...r.category, cutoff: form.cutoff, metrics, filters: { ...r.category.filters, ...form.filters } } };
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function FundRankingsView() {
  const [overview, setOverview] = useState<FundScoreOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [stored, setStored] = useState<FundScoreRanking | null>(null);
  const [rankingError, setRankingError] = useState<string | null>(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState<Set<string>>(loadSaved);
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useLayout("funds");
  const navigate = useNavigate();
  const categoryKey = params.get("c") ?? overview?.categories[0]?.key ?? null;
  const draft = useScoringDraft("fund", categoryKey);
  const savedCount = draft.savedCount;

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
  }, [onAuthError, savedCount]);

  useEffect(() => {
    if (!categoryKey) return;
    const ac = new AbortController();
    setLoadingRanking(true);
    setRankingError(null);
    fundScoresApi
      .category(categoryKey, ac.signal)
      .then((r) => {
        setStored(r);
        setLoadingRanking(false);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setRankingError(errorText(e));
        setLoadingRanking(false);
      });
    return () => ac.abort();
  }, [categoryKey, onAuthError, savedCount]);

  // A draft of the scoring settings, shown in place of the stored ranking.
  const ranking = useMemo(() => {
    if (!stored || !draft.form || !draft.preview || draft.previewGroup !== stored.category.key) return stored;
    return overlayFunds(stored, draft.preview.scores, draft.form);
  }, [stored, draft.form, draft.preview, draft.previewGroup]);
  const prevRank = useMemo(() => {
    if (ranking === stored || !stored) return null;
    return new Map(stored.funds.map((f) => [f.scheme_code, f.rank]));
  }, [ranking, stored]);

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
  const shortlisted = funds.filter((f) => f.status === "shortlist").length;
  const scored = funds.filter((f) => f.composite != null).length;
  const savedHere = funds.filter((f) => saved.has(f.scheme_code)).length;
  const views: ReadonlyArray<{ id: Show; label: string }> = [
    { id: "all", label: "All" },
    { id: "shortlist", label: `Shortlist ${shortlisted}` },
    { id: "saved", label: `Saved ${savedHere}` },
  ];

  const visible = useMemo(
    () => funds.filter((f) => (show !== "shortlist" || f.status === "shortlist") && (!filter || filter(f))),
    [funds, show, filter],
  );
  const columns = useMemo(() => fundColumns(funds, weights), [funds, weights]);

  const items: RankedItem[] = useMemo(
    () =>
      visible
        .map((f) => {
          const failed = f.filters.filter((x) => !x.ok).map((x) => x.detail);
          const parts = weights
            .filter((m) => f.percentiles[m.id] != null)
            .map((m) => `${SHORT_LABEL(m.id)} ${Math.round(f.percentiles[m.id]!)}`);
          if (f.facts.aum_cr != null) parts.push(formatAum(f.facts.aum_cr));
          return {
            id: f.scheme_code,
            name: tidyName(f.name),
            line: [moveText(prevRank, f), missingText(f), ...parts].filter(Boolean).join(" · "),
            score: f.composite,
            status: f.status,
            tag: isNewFund(f) ? "New" : undefined,
            tagTitle: isNewFund(f) ? `New fund: ${f.filters.find((x) => x.name === "track_record")?.detail ?? ""}` : undefined,
            note: f.status === "filtered_out" && failed.length ? failed.join("; ") : undefined,
            to: `/funds/${f.scheme_code}`,
          };
        }),
    [visible, weights, prevRank],
  );

  return (
    <div className={`mx-auto w-full min-w-0 px-4 py-8 sm:px-8 ${layout === "table" ? "max-w-[1600px]" : "max-w-[960px]"}`}>
      <header className="mb-6">
        <h1 className="font-display text-[28px] leading-tight text-ink">Fund Rankings</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-muted">
          <span>
            {ranking ? (
              <>
                <span className="font-semibold text-ink">{shortlisted}</span> of {scored} {ranking.category.name} funds make the shortlist
              </>
            ) : (
              "Direct Growth plans ranked within their category"
            )}
            {run && <> · scored {formatDate(run.as_of)}</>}
          </span>
          {ranking && (
            <InfoPopover label="How fund scores work" title="How the score is built" align="left">
              <p className="text-[13px] text-ink-2">Each fund is compared with its category. The score is a weighted average of where it ranks on:</p>
              <ul className="mt-2 space-y-1 text-[13px] text-ink">
                {weights.map((m) => (
                  <li key={m.id} className="flex justify-between gap-6">
                    <span>{metricLabel(m.id)}</span>
                    <span className="tabular-nums text-muted">{Math.round(m.share * 100)}%</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] text-ink-2">
                Shortlist: {ranking.category.cutoff}+ and every check passed (track record, fund size, manager continuity).
              </p>
            </InfoPopover>
          )}
        </div>
      </header>

      <DraftBanner draft={draft} groupNoun="categories" />
      <ScoringEditor draft={draft} />
      {overview && (
        <RankingControls
          options={overview.categories.map((c) => ({ key: c.key, name: c.name, count: c.funds }))}
          value={categoryKey ?? ""}
          onChange={selectCategory}
          views={views}
          view={show}
          onView={setShow}
          query={query}
          onQuery={setQuery}
          searchLabel="Search funds"
          extra={
            <>
              <EditWeightsButton draft={draft} />
              <LayoutToggle value={layout} onChange={setLayout} />
            </>
          }
        />
      )}
      {!overview && !overviewError && <p className="text-sm text-muted">Loading…</p>}
      {overviewError && <p className="py-6 text-sm text-danger-500">{overviewError}</p>}
      {rankingError && <p className="py-6 text-sm text-danger-500">Failed to load ranking: {rankingError}</p>}

      {ranking && layout === "table" && (
        <div className={`mt-6 ${loadingRanking ? "opacity-60 transition-opacity" : ""}`}>
          <DataTable
            rows={visible}
            rowKey={(f) => f.scheme_code}
            nameLabel={`${visible.length} funds`}
            name={(f) => (
              <span className="flex max-w-[320px] items-center text-[13px] text-ink" title={missingText(f) ? `${f.name}\n${missingText(f)}` : f.name}>
                {saved.has(f.scheme_code) && <span className="mr-1.5 text-muted" aria-label="Saved">★</span>}
                <span className="truncate">{tidyName(f.name)}</span>
                <NewFundTag f={f} />
                <RankMove prev={prevRank?.get(f.scheme_code)} now={f.rank} />
              </span>
            )}
            columns={columns}
            defaultSort="rank"
            onRowClick={(f) => navigate(`/funds/${f.scheme_code}`)}
          />
        </div>
      )}
      {ranking && layout === "list" && (
        <div className={`mt-6 ${loadingRanking ? "opacity-60 transition-opacity" : ""}`}>
          <RankedList
            items={items}
            cutoff={ranking.category.cutoff}
            saved={saved}
            onToggleSaved={toggleSaved}
            empty={show === "saved" ? "No saved funds in this category. Hover a fund and tap the bookmark to save it." : "No funds match."}
          />
        </div>
      )}
    </div>
  );
}

/** "↑2 (was #5)" when a draft moved the fund, for the list's muted line. */
function moveText(prev: Map<string, number | null> | null, f: FundScore): string | undefined {
  if (!prev) return undefined;
  const p = prev.get(f.scheme_code);
  if (p == null || f.rank == null || p === f.rank) return undefined;
  return `${p > f.rank ? "↑" : "↓"}${Math.abs(p - f.rank)} (was #${p})`;
}

function RankMove({ prev, now }: { prev: number | null | undefined; now: number | null }) {
  if (prev == null || now == null || prev === now) return null;
  const up = prev > now;
  return (
    <span className={`ml-2 shrink-0 text-[11px] font-semibold tabular-nums ${up ? "text-brand-800" : "text-danger-500"}`} title={`Was #${prev}`}>
      {up ? "↑" : "↓"}
      {Math.abs(prev - now)}
    </span>
  );
}

function SHORT_LABEL(id: string): string {
  if (id.startsWith("rolling")) return "Return";
  if (id.startsWith("sharpe")) return "Risk";
  if (id.startsWith("expense")) return "Cost";
  if (id.startsWith("consistency")) return "Consistency";
  if (id.startsWith("downside")) return "Downside";
  return metricLabel(id);
}

const PERIODS = ["1y", "3y", "5y", "10y"] as const;
const STATUS_ORDER = { shortlist: 0, below_cutoff: 1, filtered_out: 2, incomplete: 3 } as const;

/** Every data point the fund scoring run has, as table columns. */
function fundColumns(funds: FundScore[], weights: Array<{ id: string; share: number }>): DataColumn<FundScore>[] {
  const ranks = passingRanks(funds, (f) => f.status, (f) => f.composite, (f) => f.scheme_code);
  return [
    { key: "rank", group: "Rank", label: "#", title: "Rank among funds that pass every check", value: (f) => ranks.get(f.scheme_code), ascending: true, kind: "number" },
    {
      key: "status",
      group: "Rank",
      label: "Status",
      value: (f) => STATUS_ORDER[f.status],
      ascending: true,
      render: (f) => <StatusDot status={f.status} title={f.filters.filter((x) => !x.ok).map((x) => x.detail).join("; ") || undefined} />,
      kind: "text",
    },
    { key: "overall", group: "Scores", label: "Overall", title: "Weighted percentile within the category", value: (f) => f.composite, render: (f) => (f.composite == null ? "–" : Math.round(f.composite)), kind: "score" },
    ...weights.map(
      (m): DataColumn<FundScore> => ({
        key: `p_${m.id}`,
        group: "Scores",
        label: SHORT_LABEL(m.id),
        title: `${metricLabel(m.id)}: percentile in the category (100 = best), ${Math.round(m.share * 100)}% of the score`,
        value: (f) => f.percentiles[m.id],
        render: (f) =>
          f.percentiles[m.id] == null ? (
            "–"
          ) : (
            <>
              {Math.round(f.percentiles[m.id]!)}
              {f.fallbacks[m.id] != null && <sup className="ml-0.5 text-[9px] font-semibold text-muted">{f.fallbacks[m.id]}Y</sup>}
            </>
          ),
        cellTitle: (f) =>
          f.fallbacks[m.id] != null ? `Too little history for this metric: ranked on the ${f.fallbacks[m.id]}-year figure instead` : undefined,
        kind: "percentile",
      }),
    ),
    ...PERIODS.map(
      (p): DataColumn<FundScore> => ({
        key: `rr_${p}`,
        group: "Rolling return",
        label: p.toUpperCase(),
        title: `Average monthly trailing ${p.toUpperCase()} return over the last 36 months`,
        // A fund scored on a shorter fallback holds that figure under the
        // 10y id; it has no 10y return to show.
        value: (f) => (f.fallbacks[`rolling_return_${p}`] != null ? null : f.metrics[`rolling_return_${p}`]),
        render: (f) => formatPct(f.fallbacks[`rolling_return_${p}`] != null ? null : f.metrics[`rolling_return_${p}`]),
      }),
    ),
    ...PERIODS.map(
      (p): DataColumn<FundScore> => ({
        key: `tr_${p}`,
        group: "Trailing return",
        label: p.toUpperCase(),
        title: `Latest trailing ${p.toUpperCase()} return (CAGR, Direct)`,
        value: (f) => f.facts.returns[p],
        render: (f) => formatPct(f.facts.returns[p]),
      }),
    ),
    { key: "aum", group: "Fund", label: "AUM ₹ cr", value: (f) => f.facts.aum_cr, render: (f) => formatAum(f.facts.aum_cr).replace(/^₹| cr$/g, "") },
    {
      key: "ter",
      group: "Fund",
      label: "Expense",
      title: "Direct plan expense ratio",
      value: (f) => f.facts.ter_direct,
      render: (f) => (f.facts.ter_direct == null ? "–" : `${f.facts.ter_direct.toFixed(2)}%`),
      ascending: true,
    },
  ];
}
