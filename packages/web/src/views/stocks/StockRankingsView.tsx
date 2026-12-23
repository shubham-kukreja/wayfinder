import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { InfoPopover } from "../../components/ui/InfoPopover.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import { CoreApiError, stockScoresApi, type StockMetricId, type StockScore, type StockScoreOverview, type StockScoreRanking } from "../../lib/coreApi.js";
import { formatDate } from "../funds/fundFormat.js";
import { RankedList, RankingControls, ScoreBar, type RankedItem } from "../rankings/RankedList.js";
import { DataTable, LayoutToggle, StatusDot, passingRanks, useLayout, type DataColumn } from "../rankings/DataTable.js";
import { STOCK_METRIC_LABEL, formatCr, formatMultiple, metricMeaning, metricValue } from "./stockFormat.js";
import { useScoringDraft } from "../scoring/useScoringDraft.js";
import { DraftBanner, EditWeightsButton } from "../scoring/DraftBanner.js";
import { ScoringEditor } from "../scoring/ScoringEditor.js";

// Stock Rankings: every stock the scored funds hold, scored on the stock
// scoring PRD's six data metrics as percentiles within its DalalOS peer
// group (core-jobs-service docs/stock-data.md). Laid out like Fund
// Rankings: a sector picker, then a ranked list; a row opens to show the
// six measures behind its score.

type Show = "all" | "shortlist" | "held";

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function StockRankingsView() {
  const [overview, setOverview] = useState<StockScoreOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [stored, setStored] = useState<StockScoreRanking | null>(null);
  const [rankingError, setRankingError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useLayout("stocks");
  const sectorKey = params.get("s") ?? "all";
  const draft = useScoringDraft("stock", sectorKey);
  const savedCount = draft.savedCount;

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
    stockScoresApi
      .overview(ac.signal)
      .then(setOverview)
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setOverviewError(e instanceof CoreApiError && e.status === 404 ? "No stock scoring run yet. Run stockscore.score in core." : errorText(e));
      });
    return () => ac.abort();
  }, [onAuthError, savedCount]);

  useEffect(() => {
    if (!overview) return;
    const ac = new AbortController();
    setLoading(true);
    setRankingError(null);
    stockScoresApi
      .sector(sectorKey, ac.signal)
      .then((r) => {
        setStored(r);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setRankingError(errorText(e));
        setLoading(false);
      });
    return () => ac.abort();
  }, [overview, sectorKey, onAuthError, savedCount]);

  // A draft of the scoring settings, shown in place of the stored ranking.
  const ranking = useMemo((): StockScoreRanking | null => {
    if (!stored || !draft.form || !draft.preview || draft.previewGroup !== sectorKey) return stored;
    const f = draft.form;
    const model = {
      cutoff: f.cutoff,
      metrics: stored.model.metrics.map((m) => ({ ...m, weight: f.weights[m.id] ?? m.weight })),
      filters: { ...stored.model.filters, ...f.filters },
    };
    return { ...stored, model, stocks: draft.preview.scores as unknown as StockScore[] };
  }, [stored, draft.form, draft.preview, draft.previewGroup, sectorKey]);
  const prevRank = useMemo(() => {
    if (ranking === stored || !stored) return null;
    return new Map(stored.stocks.map((s) => [s.isin, s.rank]));
  }, [ranking, stored]);

  const selectSector = (key: string) => {
    setParams(key === "all" ? {} : { s: key }, { replace: true });
    setQuery("");
  };

  const stocks = ranking?.stocks ?? [];
  const model = ranking?.model ?? overview?.model;
  const run = ranking?.run ?? overview?.run;
  const shortlisted = stocks.filter((s) => s.status === "shortlist").length;
  const scored = stocks.filter((s) => s.composite != null).length;
  const sectorName = ranking?.sector.name ?? "All sectors";
  const views: ReadonlyArray<{ id: Show; label: string }> = [
    { id: "all", label: "All" },
    { id: "shortlist", label: `Shortlist ${shortlisted}` },
    { id: "held", label: "In 10+ funds" },
  ];
  const options = [
    { key: "all", name: "All sectors", count: overview?.sectors.reduce((t, s) => t + s.stocks, 0) },
    ...(overview?.sectors ?? []).map((s) => ({ key: s.key, name: s.name, count: s.stocks })),
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks.filter(
        (s: StockScore) =>
          (show !== "shortlist" || s.status === "shortlist") &&
          (show !== "held" || s.facts.held_by >= 10) &&
          (!q || `${s.name} ${s.nse_symbol} ${s.industry} ${s.peer_group}`.toLowerCase().includes(q)),
    );
  }, [stocks, show, query]);
  const columns = useMemo(() => stockColumns(stocks), [stocks]);

  const items: RankedItem[] = useMemo(
    () =>
      visible.map((s) => ({
        id: s.isin,
        name: shortName(s.name),
        line: stockLine(s),
        score: s.composite,
        status: s.status,
        note: s.status === "filtered_out" ? s.filters.filter((f) => !f.ok).map((f) => f.detail).join("; ") : undefined,
        detail: <StockDetail s={s} />,
      })),
    [visible],
  );

  return (
    <div className={`mx-auto w-full min-w-0 px-4 py-8 sm:px-8 ${layout === "table" ? "max-w-[1600px]" : "max-w-[960px]"}`}>
      <header className="mb-6">
        <h1 className="font-display text-[28px] leading-tight text-ink">Stock Rankings</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-muted">
          <span>
            {ranking ? (
              <>
                <span className="font-semibold text-ink">{shortlisted}</span> of {scored} stocks held by our funds make the shortlist
              </>
            ) : (
              "Every stock held by the scored equity funds, scored against its industry peers"
            )}
            {run && <> · {formatDate(run.as_of)}</>}
          </span>
          {model && (
            <InfoPopover label="How stock scores work" title="How the score is built" align="left">
              <p className="text-[13px] text-ink-2">Each stock is compared with its industry peers on six measures from company filings:</p>
              <ul className="mt-2 space-y-1 text-[13px] text-ink">
                {model.metrics.map((m) => (
                  <li key={m.id} className="flex justify-between gap-6">
                    <span>
                      {STOCK_METRIC_LABEL[m.id]} <span className="text-muted">· {metricMeaning(m.id)}</span>
                    </span>
                    <span className="tabular-nums text-muted">{Math.round((m.weight / model.metrics.reduce((t, x) => t + x.weight, 0)) * 100)}%</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] text-ink-2">
                Shortlist: {model.cutoff}+ and every check passed: {model.filters.min_years}+ years of results, market cap ₹
                {model.filters.min_market_cap_cr.toLocaleString("en-IN")} cr+, promoter pledge under {model.filters.max_pledge_pct}%, and
                positive operating cash flow in most years. Source: DalalOS.
              </p>
            </InfoPopover>
          )}
        </div>
      </header>

      <DraftBanner draft={draft} groupNoun="sectors" />
      <ScoringEditor draft={draft} />
      {overview && (
        <RankingControls
          options={options}
          value={sectorKey}
          onChange={selectSector}
          views={views}
          view={show}
          onView={setShow}
          query={query}
          onQuery={setQuery}
          searchLabel="Search name, symbol or industry"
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

      {ranking && model && layout === "table" && (
        <div className={`mt-6 ${loading ? "opacity-60 transition-opacity" : ""}`}>
          <DataTable
            rows={visible}
            rowKey={(s) => s.isin}
            nameLabel={`${visible.length} stocks`}
            name={(s) => (
              <span className="block max-w-[260px]">
                <span className="flex items-center text-[13px] text-ink" title={`${s.name} · ${s.isin}`}>
                  <span className="truncate">{shortName(s.name)}</span>
                  <RankMove prev={prevRank?.get(s.isin)} now={s.rank} />
                </span>
                <span className="block truncate text-[11px] text-muted">
                  {s.nse_symbol || s.isin}
                  {s.peer_group && ` · ${s.peer_group}`}
                </span>
              </span>
            )}
            columns={columns}
            defaultSort="rank"
          />
        </div>
      )}
      {ranking && model && layout === "list" && (
        <div className={`mt-6 ${loading ? "opacity-60 transition-opacity" : ""}`}>
          <RankedList items={items} cutoff={model.cutoff} empty={`No stocks match in ${sectorName}.`} />
        </div>
      )}
    </div>
  );
}

const METRICS: StockMetricId[] = ["quality", "growth", "margin", "balance_sheet", "cash_conversion", "valuation"];

function shortName(n: string): string {
  return n.replace(/\s+(Limited|Ltd\.?)$/i, "");
}

/** Peer group, how widely funds hold it, and any weak spot against peers. */
function stockLine(s: StockScore): string {
  const weak = METRICS.filter((m) => s.percentiles[m] != null && s.percentiles[m]! <= 25).map((m) => STOCK_METRIC_LABEL[m].toLowerCase());
  const parts = [s.peer_group || s.industry || s.sector_name, `in ${s.facts.held_by} ${s.facts.held_by === 1 ? "fund" : "funds"}`];
  if (weak.length) parts.push(`weak ${weak.join(", ")}`);
  return parts.join(" · ");
}

function StockDetail({ s }: { s: StockScore }) {
  const facts = [
    s.nse_symbol && `NSE ${s.nse_symbol}`,
    s.facts.market_cap_cr != null && `Market cap ₹${formatCr(s.facts.market_cap_cr)} cr`,
    s.facts.pe != null && s.facts.pe > 0 && `P/E ${formatMultiple(s.facts.pe)}`,
    s.facts.pb != null && `P/B ${formatMultiple(s.facts.pb)}`,
    `Held by ${s.facts.held_by} funds (₹${formatCr(s.facts.held_value_cr)} cr)`,
    s.peer_rank != null && `#${s.peer_rank} of ${s.peer_count} in ${s.peer_group}`,
  ].filter(Boolean);
  return (
    <div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
        {METRICS.map((m) => {
          const p = s.percentiles[m];
          return (
            <div key={m} title={metricMeaning(m, s.company_type)}>
              <dt className="flex items-baseline justify-between text-[13px]">
                <span className="text-ink">{STOCK_METRIC_LABEL[m]}</span>
                <span className="text-muted">{s.metrics[m] == null ? "no data" : metricValue(m, s)}</span>
              </dt>
              <dd className="mt-1.5 flex items-center gap-3">
                <span className="flex-1">
                  <ScoreBar score={p ?? null} cutoff={METRIC_BAR_CUTOFF} />
                </span>
                <span className="w-7 text-right text-[13px] tabular-nums text-ink-2">{p == null ? "–" : Math.round(p)}</span>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 text-[12px] text-muted">{facts.join(" · ")}</p>
    </div>
  );
}

// Metric bars are percentiles: the top half is drawn as strong.
const METRIC_BAR_CUTOFF = 50;

const STATUS_ORDER = { shortlist: 0, below_cutoff: 1, filtered_out: 2, incomplete: 3 } as const;

/** Raw figure for a metric, in the column's short form (the cell title says what it is). */
function rawFigure(m: StockMetricId, s: StockScore): string {
  const v = s.metrics[m];
  if (v == null) return "–";
  switch (m) {
    case "quality":
      return `${v.toFixed(1)}%`;
    case "growth":
      return v.toFixed(v % 1 ? 1 : 0);
    case "margin":
      return v.toFixed(1);
    case "balance_sheet":
      return s.company_type === "general" ? v.toFixed(2) : `${v.toFixed(1)}%`;
    case "cash_conversion":
      return s.company_type === "general" ? `${v.toFixed(2)}x` : `${v.toFixed(1)}%`;
    case "valuation":
      return `${v.toFixed(2)}x`;
  }
}

const RAW_LABEL: Record<StockMetricId, string> = {
  quality: "ROCE/ROE",
  growth: "Growth /10",
  margin: "Margin fall",
  balance_sheet: "D/E · Eq/Assets",
  cash_conversion: "OCF/PAT · NPA",
  valuation: "vs 5Y median",
};

/** Every data point the stock scoring run has, as table columns. */
function stockColumns(stocks: StockScore[]): DataColumn<StockScore>[] {
  const ranks = passingRanks(stocks, (s) => s.status, (s) => s.composite, (s) => s.isin);
  return [
    { key: "rank", group: "Rank", label: "#", title: "Rank among stocks that pass every check", value: (s) => ranks.get(s.isin), ascending: true, kind: "number" },
    {
      key: "status",
      group: "Rank",
      label: "Status",
      value: (s) => STATUS_ORDER[s.status],
      ascending: true,
      render: (s) => <StatusDot status={s.status} title={s.filters.filter((f) => !f.ok).map((f) => f.detail).join("; ") || undefined} />,
      kind: "text",
    },
    {
      key: "peer",
      group: "Rank",
      label: "In peers",
      title: "Rank within the peer group",
      value: (s) => s.peer_rank,
      render: (s) => (s.peer_rank == null ? "–" : `${s.peer_rank}/${s.peer_count}`),
      ascending: true,
    },
    {
      key: "overall",
      group: "Score vs peers",
      label: "Overall",
      title: "Weighted percentile within the peer group",
      value: (s) => s.composite,
      render: (s) => (s.composite == null ? "–" : Math.round(s.composite)),
      kind: "score",
      cellTitle: (s) => (s.missing.length && s.composite != null ? `Scored on ${6 - s.missing.length} of 6 (no ${s.missing.join(", ")})` : undefined),
    },
    ...METRICS.map(
      (m): DataColumn<StockScore> => ({
        key: `p_${m}`,
        group: "Score vs peers",
        label: STOCK_METRIC_LABEL[m],
        title: `Percentile in the peer group (100 = best): ${metricMeaning(m)}`,
        value: (s) => s.percentiles[m],
        render: (s) => (s.percentiles[m] == null ? "–" : Math.round(s.percentiles[m]!)),
        kind: "percentile",
        cellTitle: (s) => `${metricMeaning(m, s.company_type)}: ${metricValue(m, s)}`,
      }),
    ),
    ...METRICS.map(
      (m): DataColumn<StockScore> => ({
        key: `r_${m}`,
        group: "Figures",
        label: RAW_LABEL[m],
        title: metricMeaning(m),
        value: (s) => s.metrics[m],
        render: (s) => rawFigure(m, s),
        ascending: m === "margin" || m === "valuation",
        cellTitle: (s) => `${metricMeaning(m, s.company_type)}: ${metricValue(m, s)}`,
      }),
    ),
    { key: "mcap", group: "Stock", label: "Mkt cap ₹ cr", value: (s) => s.facts.market_cap_cr, render: (s) => formatCr(s.facts.market_cap_cr) },
    { key: "pe", group: "Stock", label: "P/E", value: (s) => s.facts.pe, render: (s) => formatMultiple(s.facts.pe), ascending: true },
    { key: "pb", group: "Stock", label: "P/B", value: (s) => s.facts.pb, render: (s) => formatMultiple(s.facts.pb), ascending: true },
    {
      key: "pledge",
      group: "Stock",
      label: "Pledge",
      title: "Promoter shares pledged, % of promoter holding",
      value: (s) => s.facts.pledge_pct,
      render: (s) => (s.facts.pledge_pct == null ? "–" : `${s.facts.pledge_pct.toFixed(1)}%`),
      ascending: true,
    },
    { key: "years", group: "Stock", label: "Years", title: "Annual statements on file", value: (s) => s.facts.years },
    { key: "held_by", group: "In funds", label: "Funds", title: "Scored funds holding it in their latest disclosure", value: (s) => s.facts.held_by },
    { key: "held", group: "In funds", label: "₹ cr held", value: (s) => s.facts.held_value_cr, render: (s) => formatCr(s.facts.held_value_cr) },
  ];
}

function RankMove({ prev, now }: { prev: number | null | undefined; now: number | null }) {
  if (prev == null || now == null || prev === now) return null;
  const up = prev > now;
  return (
    <span className={`ml-2 shrink-0 text-[11px] font-semibold tabular-nums ${up ? "text-brand-800" : "text-danger-500"}`} title={`Was #${prev} in its sector`}>
      {up ? "↑" : "↓"}
      {Math.abs(prev - now)}
    </span>
  );
}
