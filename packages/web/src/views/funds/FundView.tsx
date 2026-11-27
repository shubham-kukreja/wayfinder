import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AumChart } from "../../components/clients/AumChart.js";
import { Breadcrumb } from "../../components/clients/ui.js";
import { Pill } from "../../components/ui/Pill.js";
import { TabRow } from "../../components/ui/TabRow.js";
import { useNavs } from "../../hooks/useNavs.js";
import { inRange, type Point, type Range } from "../../lib/aum.js";
import { fundScoresApi, type FundProfile } from "../../lib/coreApi.js";
import { researchFor, type FundResearch } from "../../lib/fundResearch.js";
import { formatSignedPct } from "../../lib/format.js";
import { FILTER_LABEL, STATUS_LABEL, STATUS_TONE, formatAum, formatDate, formatMetric, formatPct, heatClass, metricLabel } from "./fundFormat.js";

// One fund in full: research commentary, returns against the benchmark, the
// score and how it is built, risk, and the people running it. Figures come
// from core (GET /v1/funds/{code}); the commentary is static (lib/fundResearch).

type Tab = "overview" | "scores" | "research";
const PERIODS = ["1y", "3y", "5y", "10y"] as const;
const NAV_RANGES: Range[] = ["1M", "6M", "YTD", "1Y", "5Y"];

const fiveYearsAgo = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 5);
  return d.toISOString().slice(0, 10);
};
const num = (v: number | undefined, digits = 2) => (v == null ? "–" : v.toFixed(digits));

export function FundView() {
  const { code = "" } = useParams();
  const [profile, setProfile] = useState<FundProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const research = researchFor(code);

  useEffect(() => {
    const ac = new AbortController();
    setProfile(null);
    setError(null);
    fundScoresApi
      .profile(code, ac.signal)
      .then(setProfile)
      .catch((e: unknown) => !ac.signal.aborted && setError(e instanceof Error ? e.message : String(e)));
    return () => ac.abort();
  }, [code]);

  if (error || !profile) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
        <Breadcrumb items={[{ label: "Fund Rankings", to: "/funds" }, { label: "Fund" }]} />
        <p className={`mt-6 text-[13px] ${error ? "text-danger-500" : "text-muted"}`}>{error ?? "Loading the fund…"}</p>
      </div>
    );
  }
  const { score, category, details } = profile;
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "scores", label: "Scores" },
    { id: "research", label: "Research" },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
      <Breadcrumb items={[{ label: "Fund Rankings", to: `/funds?c=${category.key}` }, { label: score.name }]} />
      <header className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-md bg-lilac px-2 py-0.5 text-[12px] font-semibold text-ink">{category.name}</span>
            <Pill tone={STATUS_TONE[score.status]}>{STATUS_LABEL[score.status]}</Pill>
            {research && <Pill tone={research.tag === "Regulatory flag" ? "danger" : "neutral"}>{research.tag}</Pill>}
          </div>
          <h1 className="mt-2 font-display text-[28px] leading-tight text-ink">{score.name}</h1>
          <p className="mt-1 text-[13px] text-muted">
            {score.amc} · benchmark {details.benchmark || "not reported"}
            {score.facts.launch_date ? ` · launched ${formatDate(score.facts.launch_date)}` : ""}
          </p>
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          <Head label="Rank" value={score.rank ? `#${score.rank}` : "–"} note={score.ranked_of ? `of ${score.ranked_of}` : ""} />
          <Head label="Score" value={score.composite == null ? "–" : score.composite.toFixed(1)} note={`cutoff ${category.cutoff}`} />
        </dl>
      </header>

      <div className="mt-6 border-b border-line">
        <TabRow options={tabs} value={tab} onChange={setTab} className="border-b-0" />
      </div>

      {tab === "overview" && <Overview profile={profile} research={research} onResearch={() => setTab("research")} code={code} />}
      {tab === "scores" && <Scores profile={profile} />}
      {tab === "research" && <Research research={research} />}
    </div>
  );
}

function Head({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-1 text-[22px] font-semibold tabular-nums text-ink">
        {value}
        {note && <span className="ml-1.5 text-[13px] font-normal text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function Overview({ profile, research, onResearch, code }: { profile: FundProfile; research: FundResearch | null; onResearch: () => void; code: string }) {
  const { score, details } = profile;
  const last = details.monthly[details.monthly.length - 1];
  const [range, setRange] = useState<Range>("1Y");
  const from = useMemo(fiveYearsAgo, []);
  const codes = useMemo(() => [code], [code]);
  const { navs, error } = useNavs(codes, from);
  const points: Point[] = useMemo(() => {
    const s = navs?.get(code);
    return s ? inRange(s.dates.map((date, i) => ({ date, value: s.navs[i]!, invested: 0 })), range) : [];
  }, [navs, code, range]);
  const change = points.length > 1 ? points[points.length - 1]!.value / points[0]!.value - 1 : null;
  const current = details.managers.filter((m) => !m.end);
  const departed = details.managers.filter((m) => m.end && m.end >= `${new Date().getFullYear() - 1}`);

  return (
    <>
      {research && (
        <section className="mt-6 border-l-2 border-ink bg-paper-2 px-5 py-4">
          <p className="text-[15px] font-semibold text-ink">{research.headline}</p>
          <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-ink-2">{research.summary}</p>
          <button type="button" onClick={onResearch} className="mt-2 text-[13px] font-semibold text-ink underline decoration-line underline-offset-4">
            Read the research
          </button>
        </section>
      )}

      <dl className="mt-6 grid grid-cols-2 rounded-xl border border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
        <Stat label="Assets" value={formatAum(score.facts.aum_cr)} note={details.aum_date ? `as of ${formatDate(details.aum_date)}` : ""} />
        <Stat label="Expense ratio" value={score.facts.ter_direct == null ? "–" : `${score.facts.ter_direct.toFixed(2)}%`} note={details.ter_regular == null ? "Direct plan" : `Direct · Regular ${details.ter_regular.toFixed(2)}%`} />
        <Stat label="Exit load" value={details.exit_load_pct == null ? "–" : `${details.exit_load_pct.toFixed(2)}%`} />
        <Stat label="10Y rolling return" value={formatPct(score.metrics["rolling_return_10y"])} note="Average of monthly 10-year returns" />
      </dl>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-xl border border-line bg-paper">
          <div className="flex items-baseline justify-between px-5 pb-3 pt-4">
            <h2 className="text-[15px] font-semibold text-ink">NAV</h2>
            {change != null && <span className={`text-[13px] font-semibold tabular-nums ${change >= 0 ? "text-brand-800" : "text-danger-500"}`}>{formatSignedPct(change, 2)} over {range}</span>}
          </div>
          {error ? (
            <p className="px-5 pb-5 text-[13px] text-danger-500">Failed to load NAVs: {error}</p>
          ) : (
            <AumChart
              points={points}
              range={range}
              onRange={setRange}
              ranges={NAV_RANGES}
              loading={!navs}
              label="NAV"
              format={(v) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: v < 100 ? 1 : 0 })}`}
              formatExact={(v) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}
            />
          )}
        </section>

        <section className="rounded-xl border border-line bg-paper">
          <div className="px-5 pb-3 pt-4">
            <h2 className="text-[15px] font-semibold text-ink">Returns against the benchmark</h2>
            <p className="mt-1 text-[12px] text-muted">Annualised, Direct plan{last ? `, as of ${formatDate(last.report_date)}` : ""}</p>
          </div>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-y border-line text-[12px] text-muted">
                <th className="px-5 py-2 text-left font-normal">Period</th>
                <th className="px-3 py-2 text-right font-normal">Fund</th>
                <th className="px-3 py-2 text-right font-normal">Benchmark</th>
                <th className="px-5 py-2 text-right font-normal">Gap</th>
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => {
                const r = last?.returns[p];
                const gap = r?.direct != null && r.benchmark != null ? r.direct - r.benchmark : null;
                return (
                  <tr key={p} className="border-b border-line last:border-0">
                    <td className="px-5 py-2.5 text-ink-2">{p.toUpperCase()}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-ink">{formatPct(r?.direct)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">{formatPct(r?.benchmark)}</td>
                    <td className={`px-5 py-2.5 text-right tabular-nums ${gap == null ? "text-muted" : gap >= 0 ? "text-brand-800" : "text-danger-500"}`}>
                      {gap == null ? "–" : `${gap >= 0 ? "+" : "−"}${Math.abs(gap).toFixed(1)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {last && PERIODS.every((p) => last.returns[p]?.benchmark == null) && (
            <p className="border-t border-line px-5 py-3 text-[12px] text-muted">The data vendor reports no benchmark returns for this fund.</p>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-line bg-paper">
        <h2 className="px-5 pb-3 pt-4 text-[15px] font-semibold text-ink">Fund managers</h2>
        <ul className="divide-y divide-line border-t border-line">
          {current.map((m) => (
            <li key={m.name} className="flex justify-between gap-3 px-5 py-2.5 text-[13px]">
              <span className="text-ink">{m.name}</span>
              <span className="tabular-nums text-muted">{m.start ? `since ${formatDate(m.start)}` : ""}</span>
            </li>
          ))}
          {departed.map((m) => (
            <li key={m.name} className="flex justify-between gap-3 px-5 py-2.5 text-[13px]">
              <span className="text-muted">{m.name}</span>
              <span className="text-muted">left</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-5 py-3 text-[12px] text-muted">
          From the data vendor, which can lag announcements and often misstates leaving dates, so none are shown. See Research for announced changes.
        </p>
      </section>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="border-line px-5 py-4 [&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-t-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 text-[20px] font-semibold tabular-nums text-ink">{value}</dd>
      {note && <dd className="mt-1 text-[12px] text-muted">{note}</dd>}
    </div>
  );
}

function Scores({ profile }: { profile: FundProfile }) {
  const { score, category, details } = profile;
  const total = category.metrics.reduce((s, m) => s + Math.max(0, m.weight), 0);
  const weighted = category.metrics.filter((m) => m.weight > 0);
  const other = category.metrics.filter((m) => m.weight === 0);
  // Only periods measured against a benchmark: the vendor's 1-year figures use different units.
  const risk = details.risk.filter((r) => r.benchmark);
  const row = (id: string, weight: number | null) => {
    const p = score.percentiles[id];
    return (
      <tr key={id} className="border-b border-line last:border-0">
        <td className="px-5 py-2.5 text-ink">
          {metricLabel(id)}
          {score.fallbacks[id] != null && <span className="ml-1.5 text-[12px] text-muted">({score.fallbacks[id]}-year figure used)</span>}
        </td>
        <td className="px-3 py-2.5 text-right tabular-nums text-muted">{weight == null ? "–" : `${Math.round((weight / total) * 100)}%`}</td>
        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-ink">{formatMetric(id, score.metrics[id])}</td>
        <td className="w-24 py-1 pl-3 pr-5">
          <span className={`flex h-8 items-center justify-center text-[13px] font-semibold tabular-nums ${heatClass(p)}`}>{p == null ? "–" : Math.round(p)}</span>
        </td>
      </tr>
    );
  };
  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="overflow-x-auto rounded-xl border border-line bg-paper">
        <h2 className="px-5 pb-3 pt-4 text-[15px] font-semibold text-ink">Score breakdown</h2>
        <table className="w-full min-w-[520px] text-[13px]">
          <thead>
            <tr className="border-y border-line text-[12px] text-muted">
              <th className="px-5 py-2 text-left font-normal">Measure</th>
              <th className="px-3 py-2 text-right font-normal">Weight</th>
              <th className="px-3 py-2 text-right font-normal">Value</th>
              <th className="py-2 pl-3 pr-5 text-center font-normal">Percentile</th>
            </tr>
          </thead>
          <tbody>
            {weighted.map((m) => row(m.id, m.weight))}
            <tr className="border-b border-line bg-paper-2">
              <td colSpan={4} className="px-5 py-2 text-[12px] text-muted">
                Shown for context, not part of the score
              </td>
            </tr>
            {other.map((m) => row(m.id, null))}
          </tbody>
        </table>
        <p className="border-t border-line px-5 py-3 text-[12px] text-muted">Percentile within {category.name}, 100 is best. Scored {formatDate(profile.run.as_of)}.</p>
      </section>
      <div className="space-y-6">
        <section className="rounded-xl border border-line bg-paper">
          <h2 className="px-5 pb-3 pt-4 text-[15px] font-semibold text-ink">Hard filters</h2>
          <ul className="divide-y divide-line border-t border-line">
            {score.filters.map((f) => (
              <li key={f.name} className="px-5 py-3">
                <span className={`text-[13px] font-semibold ${f.ok ? "text-ink" : "text-danger-500"}`}>
                  {FILTER_LABEL[f.name] ?? f.name}: {f.ok ? "passes" : "fails"}
                </span>
                <span className="mt-0.5 block text-[12px] text-muted">{f.detail}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-line bg-paper">
          <h2 className="px-5 pb-3 pt-4 text-[15px] font-semibold text-ink">Risk</h2>
          {risk.length === 0 ? (
            <p className="border-t border-line px-5 py-3 text-[13px] text-muted">Not reported</p>
          ) : (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-y border-line text-[12px] text-muted">
                  <th className="px-5 py-2 text-left font-normal">Measure</th>
                  {risk.map((r) => (
                    <th key={r.years} className="px-3 py-2 text-right font-normal last:pr-5">
                      {r.years}Y
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Sharpe", "sharpe", 2],
                    ["Alpha", "alpha", 2],
                    ["Standard deviation %", "std_dev", 1],
                    ["Upside capture", "upside_capture", 0],
                    ["Downside capture", "downside_capture", 0],
                    ["Max drawdown %", "max_drawdown", 1],
                  ] as const
                ).map(([label, key, digits]) => (
                  <tr key={key} className="border-b border-line last:border-0">
                    <td className="px-5 py-2 text-ink-2">{label}</td>
                    {risk.map((r) => (
                      <td key={r.years} className="px-3 py-2 text-right tabular-nums text-ink last:pr-5">
                        {num(r[key], digits)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

function Research({ research }: { research: FundResearch | null }) {
  if (!research) {
    return (
      <p className="mt-6 text-[13px] text-muted">
        No research commentary for this fund yet. It is written for a few funds only; see <Link to="/funds/140228" className="underline">Edelweiss Mid Cap</Link> for an example.
      </p>
    );
  }
  return (
    <article className="mt-6 max-w-3xl">
      <h2 className="text-lg font-semibold text-ink">{research.headline}</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{research.summary}</p>
      <ol className="mt-6 divide-y divide-line border-y border-line">
        {research.points.map((p) => (
          <li key={p.title} className="py-4">
            <h3 className="text-[14px] font-semibold text-ink">{p.title}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{p.body}</p>
            <p className="mt-2 text-[12px] text-muted">
              {p.sources.length === 0
                ? "From core's fund data and our reading of it"
                : p.sources.map((s, i) => (
                    <span key={s.url}>
                      {i > 0 && " · "}
                      <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-ink">
                        {s.label}
                      </a>
                      {!s.checked && " (not opened: seen in search results only)"}
                    </span>
                  ))}
            </p>
          </li>
        ))}
      </ol>
      <h3 className="mt-6 text-[14px] font-semibold text-ink">What to watch</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
        {research.watch.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
      <p className="mt-6 text-[12px] text-muted">Written {formatDate(research.asOf)}. It does not update itself, and it is not investment advice. It does not change the fund's score or rank.</p>
    </article>
  );
}
