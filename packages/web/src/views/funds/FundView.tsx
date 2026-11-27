import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AumChart } from "../../components/clients/AumChart.js";
import { Breadcrumb } from "../../components/clients/ui.js";
import { Pill } from "../../components/ui/Pill.js";
import { TabRow } from "../../components/ui/TabRow.js";
import { useNavs } from "../../hooks/useNavs.js";
import { inRange, type Point, type Range } from "../../lib/aum.js";
import { fundScoresApi, type FundProfile } from "../../lib/coreApi.js";
import { researchFor, type FundResearch, type ResearchInsight } from "../../lib/fundResearch.js";
import { finalScore } from "../../lib/fundScore.js";
import { ScoreBuildUp } from "./ScoreBuildUp.js";
import { formatSignedPct } from "../../lib/format.js";
import { FILTER_LABEL, STATUS_LABEL, STATUS_TONE, formatAum, formatDate, formatMetric, formatPct, heatClass, metricLabel } from "./fundFormat.js";

// One fund in full: research commentary, returns against the benchmark, the
// score and how it is built, risk, and the people running it. Figures come
// from core (GET /v1/funds/{code}); the commentary is static (lib/fundResearch).

type Tab = "overview" | "scores" | "research";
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
  const built = finalScore(score.scheme_code, score.composite);
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "scores", label: "Scores" },
    { id: "research", label: "Insights" },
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
          <Head label={built ? "Quantitative rank" : "Rank"} value={score.rank ? `#${score.rank}` : "–"} note={score.ranked_of ? `of ${score.ranked_of}` : ""} />
          <Head
            label={built ? "Final score" : "Quantitative score"}
            value={built ? built.final.toFixed(1) : score.composite == null ? "–" : score.composite.toFixed(1)}
            note={`cutoff ${category.cutoff}`}
          />
        </dl>
      </header>

      <div className="mt-6 border-b border-line">
        <TabRow options={tabs} value={tab} onChange={setTab} className="border-b-0" />
      </div>

      {tab === "overview" && <Overview profile={profile} research={research} code={code} />}
      {tab === "scores" && (
        <>
          {built && <ScoreBuildUp score={built} profile={profile} />}
          <Scores profile={profile} />
        </>
      )}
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

function Overview({ profile, research, code }: { profile: FundProfile; research: FundResearch | null; code: string }) {
  const { score, details } = profile;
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

      <div className={`mt-6 grid grid-cols-1 items-start gap-6 ${research ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : ""}`}>
        <div className="min-w-0 space-y-6">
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

      <dl className="grid grid-cols-2 rounded-xl border border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
        <Stat label="Assets" value={formatAum(score.facts.aum_cr)} note={details.aum_date ? `as of ${formatDate(details.aum_date)}` : ""} />
        <Stat label="Expense ratio" value={score.facts.ter_direct == null ? "–" : `${score.facts.ter_direct.toFixed(2)}%`} note={details.ter_regular == null ? "Direct plan" : `Direct · Regular ${details.ter_regular.toFixed(2)}%`} />
        <Stat label="Exit load" value={details.exit_load_pct == null ? "–" : `${details.exit_load_pct.toFixed(2)}%`} />
        <Stat label="10Y rolling return" value={formatPct(score.metrics["rolling_return_10y"])} note="Average of monthly 10-year returns" />
      </dl>
      <section className="rounded-xl border border-line bg-paper">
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
          From the data vendor, which can lag announcements and often misstates leaving dates, so none are shown. See Insights for announced changes.
        </p>
      </section>
        </div>
        {research && <Commentary research={research} />}
      </div>
    </>
  );
}

const TONE = {
  good: { box: "border-brand-500 bg-brand-50/50 hover:bg-brand-50", mark: "text-brand-800", sign: "+", word: "In favour" },
  bad: { box: "border-danger-500 bg-danger-50/50 hover:bg-danger-50", mark: "text-danger-500", sign: "−", word: "Against" },
  neutral: { box: "border-line bg-paper-2/60 hover:bg-paper-2", mark: "text-muted", sign: "•", word: "To know" },
} as const;

const SOURCE_LINK = "underline decoration-line underline-offset-4 transition-colors duration-150 ease-out hover:text-ink";

/**
 * One insight. The whole card opens its first source in a new tab (the title
 * link is stretched over it); further sources are their own links on top.
 */
function Insight({ item }: { item: ResearchInsight }) {
  const t = TONE[item.tone];
  const [main, ...more] = item.sources;
  return (
    <li className={`relative border-l-2 px-4 py-3 transition-colors duration-150 ease-out focus-within:ring-2 focus-within:ring-ink ${t.box}`}>
      <p className="pl-[18px] text-[11px] text-muted">{item.topic}</p>
      <h3 className="flex gap-2 text-[13px] font-semibold text-ink">
        {/* A sign as well as the colour, so the tone does not rest on colour alone. */}
        <span className={`w-2.5 shrink-0 ${t.mark}`} aria-hidden="true">
          {t.sign}
        </span>
        {main ? (
          <a href={main.url} target="_blank" rel="noreferrer" className="outline-none after:absolute after:inset-0 after:content-['']">
            <span className="sr-only">{t.word}: </span>
            {item.title}
            <span aria-hidden="true" className="ml-1 font-normal text-muted">
              ↗
            </span>
          </a>
        ) : (
          <span>{item.title}</span>
        )}
      </h3>
      <p className="mt-1 pl-[18px] text-[13px] leading-relaxed text-ink-2">{item.body}</p>
      <p className="mt-2 pl-[18px] text-[12px] text-muted">
        {item.computed && "Our figure, from NAVs · compare: "}
        {[main, ...more].map(
          (src, i) =>
            src && (
              <span key={src.url}>
                {i > 0 && " · "}
                <a href={src.url} target="_blank" rel="noreferrer" className={`relative z-10 ${SOURCE_LINK}`}>
                  {src.label}
                </a>
                {!src.checked && " (not opened: seen in search results only)"}
              </span>
            ),
        )}
      </p>
    </li>
  );
}

const TONES = ["all", "good", "bad", "neutral"] as const;
const TONE_LABEL = { all: "All", good: "In favour", bad: "Against", neutral: "To know" } as const;

/** For, against and to-know in turn, so the first screen shows both sides. */
function interleave(list: ResearchInsight[]): ResearchInsight[] {
  const queues = (["good", "bad", "neutral"] as const).map((t) => list.filter((i) => i.tone === t));
  const out: ResearchInsight[] = [];
  while (out.length < list.length) for (const q of queues) if (q.length > 0) out.push(q.shift()!);
  return out;
}

/** Insights filtered by tone and topic. */
function useFiltered(research: FundResearch) {
  const [tone, setTone] = useState<(typeof TONES)[number]>("all");
  const [topic, setTopic] = useState<string>("All topics");
  const topics = ["All topics", ...new Set(research.insights.map((i) => i.topic))];
  const matching = research.insights.filter((i) => (tone === "all" || i.tone === tone) && (topic === "All topics" || i.topic === topic));
  // Pinned insights lead; the rest alternate for and against when unfiltered by tone.
  const rest = matching.filter((i) => !i.pinned);
  const items = [...matching.filter((i) => i.pinned), ...(tone === "all" ? interleave(rest) : rest)];
  const filters = (
    <>
      <TabRow
        className="mt-3"
        options={TONES.map((t) => ({ id: t, label: `${TONE_LABEL[t]} ${research.insights.filter((i) => t === "all" || i.tone === t).length}` }))}
        value={tone}
        onChange={setTone}
      />
      <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Topic">
        {topics.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            aria-pressed={t === topic}
            className={`h-7 rounded-md px-2 text-[12px] font-semibold transition-colors duration-150 ease-out ${t === topic ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
          >
            {t}
          </button>
        ))}
      </div>
    </>
  );
  return { items, filters, key: `${tone}:${topic}` };
}

function Commentary({ research }: { research: FundResearch }) {
  const { items, filters, key } = useFiltered(research);
  return (
    <section className="flex h-[794px] flex-col rounded-xl border border-line bg-paper">
      <div className="px-5 pb-3 pt-4">
        <h2 className="text-[15px] font-semibold text-ink">Insights</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{research.summary}</p>
        {filters}
      </div>
      {/* Keyed by the filter, so a new filter starts at the top. */}
      <ul key={key} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain border-t border-line p-3" tabIndex={0} aria-label="Insights">
        {items.map((i) => (
          <Insight key={i.title} item={i} />
        ))}
        {items.length === 0 && <li className="px-2 py-3 text-[13px] text-muted">Nothing here for this filter</li>}
      </ul>
      <p className="border-t border-line px-5 py-3 text-[12px] text-muted">
        {items.length} of {research.insights.length} · written {formatDate(research.asOf)} · click a card to open its source
      </p>
    </section>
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
        No insights for this fund yet. They are written for a few funds only; see <Link to="/funds/140228" className="underline">Edelweiss Mid Cap</Link> for an example.
      </p>
    );
  }
  return <ResearchArticle research={research} />;
}

function ResearchArticle({ research }: { research: FundResearch }) {
  const { items, filters } = useFiltered(research);
  return (
    <article className="mt-6 max-w-3xl">
      <h2 className="text-lg font-semibold text-ink">Insights</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{research.summary}</p>
      {filters}
      <ul className="mt-4 space-y-2">
        {items.map((p) => (
          <Insight key={p.title} item={p} />
        ))}
      </ul>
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
