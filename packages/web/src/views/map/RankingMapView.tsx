import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { InfoPopover } from "../../components/ui/InfoPopover.js";
import { resetCoreSession } from "../../components/CoreSessionGate.js";
import { CoreApiError, fundMapApi, fundScoresApi, type FundMap, type FundMapFund, type FundMapStock, type FundScoreOverview } from "../../lib/coreApi.js";
import { formatAum, formatDate, tidyName } from "../funds/fundFormat.js";
import { Fingerprint } from "./Fingerprint.js";
import { Network } from "./Network.js";
import { Quadrant } from "./Quadrant.js";
import { SolarSystem } from "./SolarSystem.js";
import { ALL, STATUS_LABEL, categoryMedians, median, plotted, quadrantOf, scoreColor, shortFund, shortStock, stockIndex } from "./mapShared.js";

// Ranking Map: the fund ranking and the stock ranking on one screen. The
// quadrant places each fund by its own score and by the score of what it
// holds; picking a fund opens its holdings as a solar system, and picking
// a stock shows its fingerprint and which funds here own it. The network
// view shows the same funds and their largest holdings as one graph.

type View = "quadrant" | "network";

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function RankingMapView() {
  const [overview, setOverview] = useState<FundScoreOverview | null>(null);
  const [map, setMap] = useState<FundMap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>("quadrant");
  const [fundCode, setFundCode] = useState<string | null>(null);
  const [stockIsin, setStockIsin] = useState<string | null>(null);
  // On the all-categories map, the picked fund's own category (for its holdings).
  const [detail, setDetail] = useState<FundMap | null>(null);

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
    fundScoresApi
      .overview(ac.signal)
      .then(setOverview)
      .catch((e: unknown) => !ac.signal.aborted && !onAuthError(e) && setError(errorText(e)));
    return () => ac.abort();
  }, [onAuthError]);

  const categoryKey = params.get("c") ?? overview?.categories[0]?.key ?? null;
  const isAll = categoryKey === ALL;

  useEffect(() => {
    if (!categoryKey) return;
    const ac = new AbortController();
    setLoading(true);
    setError(null);
    fundMapApi
      .category(categoryKey, ac.signal)
      .then((m) => {
        setMap(m);
        setLoading(false);
        // Start with nothing selected: the whole category in view.
        setFundCode(null);
        setStockIsin(null);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted || onAuthError(e)) return;
        setError(e instanceof CoreApiError && e.status === 404 ? "Needs a fund scoring run and a stock scoring run in core." : errorText(e));
        setLoading(false);
      });
    return () => ac.abort();
  }, [categoryKey, onAuthError]);

  const clear = useCallback(() => {
    setFundCode(null);
    setStockIsin(null);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && clear();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clear]);

  // All categories: load the picked fund's category for its holdings and stocks.
  const pickedCategory = isAll ? (map?.funds.find((f) => f.scheme_code === fundCode)?.category ?? null) : null;
  useEffect(() => {
    if (!pickedCategory) return;
    if (detail?.category.key === pickedCategory) return;
    const ac = new AbortController();
    fundMapApi
      .category(pickedCategory, ac.signal)
      .then(setDetail)
      .catch((e: unknown) => !ac.signal.aborted && !onAuthError(e) && setError(errorText(e)));
    return () => ac.abort();
  }, [pickedCategory, detail, onAuthError]);

  const panelMap = isAll ? (detail?.category.key === pickedCategory ? detail : null) : map;
  const stocks = useMemo(() => (panelMap ? stockIndex(panelMap) : new Map<string, FundMapStock>()), [panelMap]);
  const fund = panelMap?.funds.find((f) => f.scheme_code === fundCode) ?? null;
  const stock = stockIsin ? (stocks.get(stockIsin) ?? null) : null;
  const shownView: View = isAll ? "quadrant" : view;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1500px] px-4 py-8 sm:px-8">
      <header className="mb-5">
        <h1 className="font-display text-[28px] leading-tight text-ink">Ranking Map</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-muted">
          <span>
            Each fund placed by its own track record and by the quality of the stocks it holds today
            {map && (
              <>
                {" "}
                · funds scored {formatDate(map.fund_run.as_of)}, stocks {formatDate(map.stock_run.as_of)}
              </>
            )}
          </span>
          <InfoPopover label="How to read the map" title="How to read the map" align="left">
            <ul className="space-y-1.5 text-[13px] text-ink-2">
              <li>
                <b className="text-ink">Across:</b> the fund score, its rank in the category on returns, risk and cost.
              </li>
              <li>
                <b className="text-ink">Up:</b> the holdings score, the weighted average score of the stocks it owns (each stock scored against its industry peers).
              </li>
              <li>
                <b className="text-ink">Bubble:</b> size is AUM; green is shortlisted, grey below the cutoff, red outline filtered out. A dashed edge means under 85% of its equity could be scored.
              </li>
              <li>
                <b className="text-ink">The cross:</b> the shortlist cutoff across and the category median up. Each side of the cross is stretched to fit its funds, so distances
                compare within a side, not across it. Funds too young for a fund score are left out.
              </li>
              <li>
                <b className="text-ink">All categories:</b> scores only compare within a category, so each fund is placed against its own category: across, its fund
                score minus that category&apos;s cutoff; up, its holdings score minus that category&apos;s median.
              </li>
              <li>Pick a fund to see its holdings; pick a stock to see its six measures.</li>
            </ul>
          </InfoPopover>
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="relative">
          <span className="sr-only">Category</span>
          <select
            value={categoryKey ?? ""}
            onChange={(e) => setParams({ c: e.target.value }, { replace: true })}
            className="h-10 cursor-pointer appearance-none rounded-lg border border-line bg-paper pl-3.5 pr-9 text-[14px] font-semibold text-ink outline-none hover:border-ink-2 focus:border-ink"
          >
            <option value={ALL}>All categories</option>
            {overview?.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.name}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </label>
        {!isAll && (
        <div className="flex h-10 items-center rounded-lg bg-paper-2 p-1" role="tablist" aria-label="View">
          {(
            [
              ["quadrant", "Quadrant"],
              ["network", "Network"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={`h-8 rounded-md px-3 text-[13px] font-semibold transition-colors duration-100 ease-in ${view === id ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
        )}
        <Legend />
      </div>

      {error && <p className="py-6 text-sm text-danger-500">{error}</p>}
      {!map && !error && <p className="py-16 text-center text-sm text-muted">Loading…</p>}

      {map && (
        <div className={`grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px] ${loading ? "opacity-60 transition-opacity" : ""}`}>
          <section className="rounded-xl border border-line bg-paper p-3 sm:p-4">
            {shownView === "quadrant" ? (
              <Quadrant
                map={map}
                selected={fundCode}
                onClear={clear}
                onSelect={(c) => {
                  setFundCode(c);
                  setStockIsin(null);
                }}
              />
            ) : (
              <Network
                map={map}
                selectedFund={fundCode}
                selectedStock={stockIsin}
                onClear={clear}
                onSelectFund={(c) => {
                  setFundCode(c);
                  setStockIsin(null);
                }}
                onSelectStock={setStockIsin}
              />
            )}
          </section>
          <aside className="relative rounded-xl border border-line bg-paper p-5">
            {(fund || stock || (isAll && fundCode)) && (
              <button type="button" onClick={clear} className="absolute right-4 top-4 text-[12px] font-semibold text-muted hover:text-ink" title="Clear selection (Esc)">
                Clear ×
              </button>
            )}
            {stock && panelMap ? (
              <StockPanel stock={stock} map={panelMap} onBack={fund ? () => setStockIsin(null) : undefined} backLabel={fund ? tidyName(fund.name) : ""} onFund={setFundCode} />
            ) : fund ? (
              <FundPanel fund={fund} stocks={stocks} selected={stockIsin} onSelectStock={setStockIsin} />
            ) : isAll && fundCode ? (
              <p className="py-10 text-center text-sm text-muted">Loading holdings…</p>
            ) : isAll ? (
              <AllPanel map={map} onFund={setFundCode} />
            ) : (
              <CategoryPanel map={map} stocks={stocks} onFund={setFundCode} onStock={setStockIsin} />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function Legend() {
  return (
    <div className="ml-auto flex items-center gap-2 text-[12px] text-muted" aria-label="Stock score colours">
      <span>Stock score</span>
      {[15, 35, 50, 62, 80].map((s) => (
        <span key={s} className="h-3 w-5 rounded-sm border border-black/10" style={{ background: scoreColor(s) }} />
      ))}
      <span>high</span>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-eyebrow text-muted">{label}</p>
      <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-ink">{value}</p>
      {note && <p className="text-[11px] text-muted">{note}</p>}
    </div>
  );
}

function FundPanel({
  fund,
  stocks,
  selected,
  onSelectStock,
}: {
  fund: FundMapFund;
  stocks: Map<string, FundMapStock>;
  selected: string | null;
  onSelectStock: (isin: string) => void;
}) {
  const top = fund.holdings.slice(0, 6);
  return (
    <div>
      <p className="text-[12px] text-muted">
        {STATUS_LABEL[fund.status]}
        {fund.rank != null && ` · #${fund.rank} in category`}
        {fund.aum_cr != null && ` · ${formatAum(fund.aum_cr)}`}
      </p>
      <Link to={`/funds/${fund.scheme_code}`} className="mt-0.5 block text-[16px] font-semibold leading-snug text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
        {tidyName(fund.name)}
      </Link>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label="Fund" value={fund.score == null ? "–" : Math.round(fund.score).toString()} note="track record" />
        <Stat label="Holdings" value={fund.holdings_score == null ? "–" : Math.round(fund.holdings_score).toString()} note={`${fund.coverage.toFixed(0)}% scored`} />
        <Stat label="Shortlisted" value={`${fund.shortlist_share.toFixed(0)}%`} note="of equity" />
      </div>
      <div className="mt-3">
        <SolarSystem fund={fund} stocks={stocks} selected={selected} onSelectStock={onSelectStock} />
      </div>
      <p className="mb-1.5 mt-1 text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
        Largest holdings{fund.month_end && ` · ${formatDate(fund.month_end)}`}
      </p>
      <ul>
        {top.map((h) => {
          const s = stocks.get(h.isin);
          if (!s) return null;
          return (
            <li key={h.isin}>
              <button type="button" onClick={() => onSelectStock(h.isin)} className="flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left text-[13px] hover:bg-paper-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10" style={{ background: scoreColor(s.score) }} />
                <span className="min-w-0 flex-1 truncate text-ink">{shortStock(s)}</span>
                <span className="tabular-nums text-muted">{h.weight.toFixed(1)}%</span>
                <span className="w-6 text-right font-semibold tabular-nums text-ink">{s.score == null ? "–" : Math.round(s.score)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StockPanel({
  stock,
  map,
  onBack,
  backLabel,
  onFund,
}: {
  stock: FundMapStock;
  map: FundMap;
  onBack?: () => void;
  backLabel: string;
  onFund: (code: string) => void;
}) {
  const owners = map.funds
    .map((f) => ({ f, w: f.holdings.find((h) => h.isin === stock.isin)?.weight }))
    .filter((x): x is { f: FundMapFund; w: number } => x.w != null)
    .sort((a, b) => b.w - a.w);
  return (
    <div>
      {onBack && (
        <button type="button" onClick={onBack} className="mb-3 max-w-full truncate text-[12px] font-semibold text-muted hover:text-ink">
          ← {backLabel}
        </button>
      )}
      <p className="text-[12px] text-muted">
        {STATUS_LABEL[stock.status]} · {stock.peer_group || stock.sector}
      </p>
      <div className="mt-0.5 flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-snug text-ink">{shortStock(stock)}</h2>
        <span className="text-[24px] font-semibold tabular-nums text-ink">{stock.score == null ? "–" : Math.round(stock.score)}</span>
      </div>
      <div className="mt-2 flex justify-center">
        <Fingerprint percentiles={stock.percentiles} />
      </div>
      <p className="mb-1.5 mt-2 text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
        Held by {owners.length} of {map.funds.length} {map.category.name} funds
      </p>
      <ul className="max-h-56 overflow-auto">
        {owners.map(({ f, w }) => (
          <li key={f.scheme_code}>
            <button type="button" onClick={() => onFund(f.scheme_code)} className="flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left text-[13px] hover:bg-paper-2">
              <span className="min-w-0 flex-1 truncate text-ink">{tidyName(f.name)}</span>
              <span className="tabular-nums text-muted">{w.toFixed(1)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Nothing selected: where the category's funds sit, and what they hold most. */
function CategoryPanel({
  map,
  stocks,
  onFund,
  onStock,
}: {
  map: FundMap;
  stocks: Map<string, FundMapStock>;
  onFund: (code: string) => void;
  onStock: (isin: string) => void;
}) {
  const scored = map.funds.filter((f) => f.score != null && f.holdings_score != null);
  const mid = median(scored.map((f) => f.holdings_score!));
  const cut = map.category.cutoff;
  const groups = [
    { label: "Proven · owns quality", list: scored.filter((f) => f.score! >= cut && f.holdings_score! >= mid) },
    { label: "Proven · weaker holdings", list: scored.filter((f) => f.score! >= cut && f.holdings_score! < mid) },
    { label: "Owns quality · weaker record", list: scored.filter((f) => f.score! < cut && f.holdings_score! >= mid) },
    { label: "Neither", list: scored.filter((f) => f.score! < cut && f.holdings_score! < mid) },
  ];
  const owners = new Map<string, number>();
  for (const f of map.funds) for (const h of f.holdings) owners.set(h.isin, (owners.get(h.isin) ?? 0) + 1);
  const mostHeld = [...owners.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  return (
    <div>
      <p className="text-[12px] text-muted">Nothing selected</p>
      <h2 className="mt-0.5 text-[16px] font-semibold text-ink">{map.category.name}</h2>
      <p className="mt-1 text-[12px] text-muted">
        {scored.length} scored funds · {map.stocks.length} stocks held. Pick a fund or stock, or press Esc to come back here.
      </p>
      <div className="mt-4 space-y-3">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
              {g.label} <span className="font-normal tabular-nums">{g.list.length}</span>
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink">
              {g.list.length === 0 && <span className="text-muted">None</span>}
              {g.list
                .sort((a, b) => b.score! - a.score!)
                .map((f, i) => (
                  <span key={f.scheme_code}>
                    {i > 0 && <span className="text-muted"> · </span>}
                    <button type="button" onClick={() => onFund(f.scheme_code)} className="hover:underline">
                      {shortFund(f, map.category.name)}
                    </button>
                  </span>
                ))}
            </p>
          </div>
        ))}
      </div>
      <p className="mb-1.5 mt-5 text-[11px] font-semibold uppercase tracking-eyebrow text-muted">Most widely held</p>
      <ul>
        {mostHeld.map(([isin, n]) => {
          const s = stocks.get(isin);
          if (!s) return null;
          return (
            <li key={isin}>
              <button type="button" onClick={() => onStock(isin)} className="flex w-full items-center gap-3 rounded-md px-1.5 py-1.5 text-left text-[13px] hover:bg-paper-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10" style={{ background: scoreColor(s.score) }} />
                <span className="min-w-0 flex-1 truncate text-ink">{shortStock(s)}</span>
                <span className="tabular-nums text-muted">
                  {n} of {map.funds.length}
                </span>
                <span className="w-6 text-right font-semibold tabular-nums text-ink">{s.score == null ? "–" : Math.round(s.score)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Nothing selected on the all-categories map: who sits in each corner. */
function AllPanel({ map, onFund }: { map: FundMap; onFund: (code: string) => void }) {
  const funds = plotted(map);
  const medians = categoryMedians(funds);
  const where = (f: FundMapFund) => quadrantOf(f, 0, medians.get(f.category ?? "") ?? 0);
  const groups = [
    { label: "Proven · owns quality", list: funds.filter((f) => where(f).right && where(f).up) },
    { label: "Proven · weaker holdings", list: funds.filter((f) => where(f).right && !where(f).up) },
    { label: "Owns quality · weaker record", list: funds.filter((f) => !where(f).right && where(f).up) },
    { label: "Neither", list: funds.filter((f) => !where(f).right && !where(f).up) },
  ];
  const cats = new Set(funds.map((f) => f.category)).size;
  return (
    <div>
      <p className="text-[12px] text-muted">Nothing selected</p>
      <h2 className="mt-0.5 text-[16px] font-semibold text-ink">All categories</h2>
      <p className="mt-1 text-[12px] text-muted">
        {funds.length} scored funds across {cats} categories, each placed against its own category. Pick a fund to see its holdings.
      </p>
      <div className="mt-4 space-y-4">
        {groups.map((g) => {
          const top = [...g.list].sort((a, b) => b.score! - (b.cutoff ?? 0) - (a.score! - (a.cutoff ?? 0))).slice(0, 8);
          return (
            <div key={g.label}>
              <p className="text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
                {g.label} <span className="font-normal tabular-nums">{g.list.length}</span>
              </p>
              <ul className="mt-1">
                {top.map((f) => (
                  <li key={f.scheme_code}>
                    <button type="button" onClick={() => onFund(f.scheme_code)} className="flex w-full items-baseline gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-paper-2">
                      <span className="min-w-0 flex-1 truncate text-ink">{shortFund(f, f.category_name ?? "")}</span>
                      <span className="shrink-0 truncate text-[12px] text-muted">{f.category_name}</span>
                    </button>
                  </li>
                ))}
                {g.list.length > top.length && <li className="px-1.5 text-[12px] text-muted">+{g.list.length - top.length} more</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
