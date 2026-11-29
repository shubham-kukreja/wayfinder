import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { TabRow } from "../components/ui/TabRow.js";
import { segmentColor } from "../components/AllocationBar.js";
import { useCoreAllocation } from "../hooks/useCoreAllocation.js";
import { BASKETS } from "../lib/baskets.js";
import { CLIENTS } from "../lib/clients.js";
import { decideFinding, loadFindings, loadOverview, type Overview } from "../lib/overviewApi.js";
import { CHANGES, SUMMARY, ENGINES, PENDING, WRITTEN, type EngineId, type Finding } from "../lib/overviewData.js";
import { EnginePanel } from "./overview/EnginePanels.js";
import { ReviewPanel, type Decision } from "./overview/ReviewPanel.js";
import { Working } from "./overview/Working.js";
import { demo, useDemoState } from "../demo/demoStore.js";
import { showToast } from "../demo/ui.js";

// Two views: Today (where the model stands and what advisors use) and
// Research and inputs (the three kinds of input and the research engine). The
// numbers, freshness, top funds and pending findings come from core
// (lib/overviewApi.ts); the commentary and the research engine's readings,
// apart from the sleeve outlook, are static (lib/overviewData.ts). Only work
// that would take time (today's view, a research module) shows a loader.

type View = "today" | "research";
const VIEWS: ReadonlyArray<{ id: View; label: string }> = [
  { id: "today", label: "Today" },
  { id: "research", label: "Research and inputs" },
];

const CARD = "rounded-xl border border-line bg-paper";

const day = (iso: string | null) =>
  iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Loads once per visit. */
function useLoaded<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setState({ data, error: null }),
      (e: unknown) => live && setState({ data: null, error: message(e) }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}

export function OverviewView() {
  const [localDecisions, setDecisions] = useState<Record<number, Decision>>({});
  // Demo mode keeps its own findings and decisions (in the demo store, so
  // Compare & Publish sees them) and writes nothing to core.
  const demoState = useDemoState();
  const overview = useLoaded(loadOverview);
  const live = useLoaded(() => (demoState.on ? Promise.resolve(PENDING) : loadFindings()));
  const findings = demoState.on ? PENDING : (live.data ?? []);
  const findingsReady = demoState.on || live.data != null;
  const decisions = demoState.on ? demoState.decisions : localDecisions;
  const decide = async (id: number, d: Decision, note: string) => {
    if (!demoState.on) {
      await decideFinding(id, d, note);
      setDecisions((m) => ({ ...m, [id]: d }));
      return;
    }
    await new Promise((r) => setTimeout(r, 700));
    demo.decide(id, d);
    if (d === "approved") showToast("Approved · added to draft model", { label: "Compare & Publish", to: "/reviews/decide" });
  };
  const [params, setParams] = useSearchParams();
  const [reviewing, setReviewing] = useState(() => params.get("review") === "1");
  const pending = findingsReady ? findings.filter((f) => !decisions[f.id]).length : null;
  // The commentary mentions the IT and pharma findings (65, 66).
  const resultsPending = findings.some((f) => (f.id === 65 || f.id === 66) && !decisions[f.id]);
  const close = useCallback(() => setReviewing(false), []);
  // Today's view loads once per visit, not again on each switch back.
  const [loaded, setLoaded] = useState(false);
  const view: View = params.get("view") === "research" ? "research" : "today";
  const setView = (v: View) => setParams(v === "today" ? {} : { view: v }, { replace: true });
  const data = overview.data;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-tight text-ink">Overview</h1>
          <p className="mt-1 text-[14px] text-muted">Where the model stands today, and the research behind it</p>
        </div>
        {data && (
          <p className="text-[13px] text-muted">
            Data to {day(data.dataTo)} · funds scored {day(data.scoredOn)}
          </p>
        )}
      </header>

      <TabRow options={VIEWS} value={view} onChange={setView} className="mt-6" />

      {live.error && !demoState.on && (
        <p role="alert" className="mt-4 text-[13px] text-danger-500">
          Research findings could not be loaded: {live.error}
        </p>
      )}
      {overview.error && (
        <p role="alert" className="mt-6 text-[13px] text-danger-500">
          Overview could not be loaded: {overview.error}
        </p>
      )}

      {view === "today" ? (
        <>
          {!overview.error && (
            <TodaysView data={data} pending={pending} resultsPending={resultsPending} onReview={() => setReviewing(true)} ready={loaded} onReady={() => setLoaded(true)} />
          )}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <AllocationOut />
            <FundsOut funds={data?.topFunds ?? null} />
            <PortfoliosOut />
          </div>
        </>
      ) : (
        data && (
          <>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Quantitative data={data} />
              <Qualitative findings={findings.filter((f) => !decisions[f.id])} ready={findingsReady} onReview={() => setReviewing(true)} />
              <Judgement data={data} pending={pending} />
            </div>
            <Engine data={data} />
            <p className="mt-6 text-[12px] text-muted">
              Apart from the sleeve outlook, the research engine's readings are illustrative, written {WRITTEN}.
            </p>
          </>
        )
      )}

      {reviewing && findingsReady && (
        <ReviewPanel findings={findings} decisions={decisions} needsNote={!demoState.on} onDecide={decide} onClose={close} />
      )}
    </div>
  );
}

function CardHead({ title, note, to, link }: { title: string; note?: string; to?: string; link?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-5 pb-3 pt-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {note && <p className="mt-0.5 text-[12px] text-muted">{note}</p>}
      </div>
      {to && link && (
        <Link to={to} className="shrink-0 text-[13px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
          {link}
        </Link>
      )}
    </div>
  );
}

const TODAY_STEPS = ["Reading the latest data", "Comparing with the published allocation", "Collecting new findings"];

function TodaysView({
  data,
  pending,
  resultsPending,
  onReview,
  ready,
  onReady,
}: {
  data: Overview | null;
  pending: number | null;
  resultsPending: boolean;
  onReview: () => void;
  ready: boolean;
  onReady: () => void;
}) {
  return (
    <section aria-label="Today's view" className={`mt-6 ${CARD}`}>
      <CardHead
        title="Today's view"
        note={data ? `${data.isDraft ? "Draft" : "Published"} allocation of ${day(data.published)}, against the policy-neutral mix` : "Against the policy-neutral mix"}
        to="/allocation"
        link="Allocation"
      />
      {!ready || !data ? (
        <Working steps={TODAY_STEPS} ms={2200} onDone={onReady} className="min-h-[232px] border-t border-line" />
      ) : (
        <>
          <p className="border-t border-line px-5 py-4 text-[16px] leading-relaxed text-ink motion-safe:animate-rise-in">
            {SUMMARY}{" "}
            <span className="text-muted">
              {pending == null
                ? ""
                : pending === 0
                ? "Every new finding has been reviewed."
                : `${pending} new research finding${pending === 1 ? "" : "s"} need${pending === 1 ? "s" : ""} your review.`}
            </span>
          </p>
          <div className="grid grid-cols-1 divide-y divide-line border-t border-line lg:grid-cols-[1.25fr_1fr_0.7fr] lg:divide-x lg:divide-y-0">
            <ul className="divide-y divide-line">
              {data.stance.map((s, i) => {
                const tilt = s.weight - s.neutral;
                return (
                  <li key={s.id} className="flex items-center gap-4 px-5 py-3.5 motion-safe:animate-rise-in" style={{ animationDelay: `${i * 90}ms` }}>
                    <span className="h-8 w-1 shrink-0" style={{ backgroundColor: segmentColor(s.id) }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-ink">{s.name}</p>
                      <p className="text-[12px] text-muted">{s.reason}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[20px] font-semibold tabular-nums text-ink">{s.weight.toFixed(1)}%</p>
                      <p className={`text-[12px] tabular-nums ${tilt >= 0 ? "text-brand-800" : "text-danger-500"}`}>
                        {tilt >= 0 ? "+" : "−"}
                        {Math.abs(tilt).toFixed(1)} vs neutral
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="px-5 py-4 motion-safe:animate-rise-in [animation-delay:200ms]">
              <h3 className="text-[13px] font-semibold text-ink">What changed since 31 Oct</h3>
              <p className="text-[12px] text-muted">Commentary written {WRITTEN}</p>
              <ul className="mt-2 space-y-2.5">
                {CHANGES.map((c) => (
                  <li key={c.text} className="flex gap-2 text-[13px] leading-snug text-ink-2">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${c.tone === "good" ? "bg-brand-500" : c.tone === "bad" ? "bg-danger-500" : "bg-muted"}`}
                      aria-hidden="true"
                    />
                    <span>
                      {c.text}
                      {c.pending && resultsPending && <span className="ml-1.5 rounded bg-warn-50 px-1.5 py-0.5 text-[11px] font-semibold text-warn-800">pending review</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col justify-between gap-4 bg-paper-2 px-5 py-4 motion-safe:animate-rise-in [animation-delay:300ms]">
              <div>
                <p className="text-[13px] text-muted">Awaiting your review</p>
                <p className="mt-1 text-[36px] font-semibold leading-none tabular-nums text-ink">{pending ?? "—"}</p>
                <p className="mt-1 text-[12px] text-muted">research findings</p>
              </div>
              <button
                type="button"
                onClick={onReview}
                disabled={!pending}
                className="h-9 rounded-md bg-ink px-4 text-[13px] font-semibold text-paper transition-colors duration-150 ease-out hover:bg-ink-2 disabled:bg-line disabled:text-muted"
              >
                {pending === 0 ? "All reviewed" : "Review findings"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Quantitative({ data }: { data: Overview }) {
  const t = data.totals;
  return (
    <section className={`flex flex-col ${CARD}`}>
      <CardHead title="Quantitative" note="Tracked model inputs, and how fresh they are" to="/model/datapoints" link="Data points" />
      <ul className="flex-1 divide-y divide-line border-t border-line">
        {data.feeds.map((f) => (
          <li key={f.name} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
            <span className="min-w-0">
              <span className="block text-ink">{f.name}</span>
              <span className="block truncate text-[12px] text-muted">
                {f.series} series{f.stale > 0 ? ` · ${f.stale} stale` : ""}
                {f.missing > 0 ? ` · ${f.missing} missing` : ""}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2 tabular-nums text-ink-2">
              <span className={`h-1.5 w-1.5 rounded-full ${f.stale + f.missing === 0 ? "bg-brand-500" : "bg-warn-800"}`} aria-hidden="true" />
              {f.latest ? day(f.latest) : "Set by config"}
            </span>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-5 py-3 text-[12px] text-muted">
        {t.fresh} of {t.tracked} fresh · {data.fundsScored.toLocaleString("en-IN")} funds scored
      </p>
    </section>
  );
}

function Qualitative({ findings, ready, onReview }: { findings: Finding[]; ready: boolean; onReview: () => void }) {
  return (
    <section className={`flex flex-col ${CARD}`}>
      <CardHead title="Qualitative" note="What research agents read in results, news and filings" />
      <ul className="flex-1 divide-y divide-line border-t border-line">
        {findings.slice(0, 3).map((f) => (
          <li key={f.id} className="px-5 py-3">
            <p className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="font-semibold text-ink">{f.label}</span>
              <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-800">{f.proposed}</span>
            </p>
            <p className="mt-1 line-clamp-2 text-[12px] italic leading-snug text-ink-2">“{f.quote}”</p>
            {f.url && (
              <a href={f.url} target="_blank" rel="noreferrer" className="text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
                {f.source} ↗
              </a>
            )}
          </li>
        ))}
        {findings.length === 0 && <li className="px-5 py-3 text-[13px] text-muted">{ready ? "No findings are waiting" : "Loading findings"}</li>}
      </ul>
      {findings.length > 0 && (
        <button type="button" onClick={onReview} className="border-t border-line px-5 py-3 text-left text-[12px] text-muted hover:text-ink">
          {findings.length} awaiting review · see all →
        </button>
      )}
    </section>
  );
}

function Judgement({ data, pending }: { data: Overview; pending: number | null }) {
  const due = data.nextReviewDays;
  const rows = [
    { label: "Policy-neutral mix", value: data.stance.map((s) => Math.round(s.neutral * 10) / 10).join(" / "), to: "/methodology" },
    { label: "Veto rules armed", value: `${data.vetoes.armed}, ${data.vetoes.firing === 0 ? "none" : data.vetoes.firing} firing`, to: "/methodology" },
    { label: "Manual overrides", value: data.overrides === 0 ? "None" : String(data.overrides), to: "/model/overrides" },
    { label: data.isDraft ? "Draft as of" : "Last published", value: day(data.published), to: "/reviews/history" },
    {
      label: "Next review",
      value: due == null ? "Not scheduled" : due < 0 ? `${-due} days overdue` : `In ${due} days`,
      to: "/reviews/cadence",
    },
  ];
  return (
    <section className={`flex flex-col ${CARD}`}>
      <CardHead title="Expert judgement" note="The rules and people the model answers to" to="/methodology" link="Methodology" />
      <dl className="flex-1 divide-y divide-line border-t border-line">
        {rows.map((j) => (
          <Link key={j.label} to={j.to} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-paper-2">
            <dt className="text-ink-2">{j.label}</dt>
            <dd className="font-semibold tabular-nums text-ink">{j.value}</dd>
          </Link>
        ))}
      </dl>
      <p className="border-t border-line px-5 py-3 text-[12px] text-muted">
        {pending == null ? "Checking for findings" : pending === 0 ? "No findings waiting for sign-off" : `${pending} findings waiting for sign-off`}
      </p>
    </section>
  );
}

function Engine({ data }: { data: Overview }) {
  const [selected, setSelected] = useState<EngineId>("regime");
  const [running, setRunning] = useState<EngineId | null>(null);
  const engine = ENGINES.find((e) => e.id === selected)!;
  const [first, second] = data.sleeves;
  const reading = (e: (typeof ENGINES)[number]) =>
    e.id === "outlook" && first && second ? `${first.name} and ${second.name.toLowerCase()} lead` : e.reading;

  function open(id: EngineId) {
    if (id === selected && !running) return;
    setSelected(id);
    setRunning(id);
  }

  return (
    <section aria-label="Agentic research engine" className={`mt-6 ${CARD}`}>
      <CardHead title="Agentic research engine" note="Research agents, language models and classifiers. Select a module to run it." />
      <div className="grid grid-cols-2 gap-px border-y border-line bg-line md:grid-cols-3 xl:grid-cols-6">
        {ENGINES.map((e) => {
          const on = e.id === selected;
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => open(e.id)}
              aria-pressed={on}
              className={`relative px-4 py-3.5 text-left outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink ${
                on ? "bg-paper-2" : "bg-paper hover:bg-paper-2"
              }`}
            >
              {on && <span className="absolute inset-x-0 top-0 h-0.5 bg-ink" aria-hidden="true" />}
              <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                {e.name}
                {running === e.id && <span className="h-1.5 w-1.5 rounded-full bg-brand-500 motion-safe:animate-pulse" aria-hidden="true" />}
              </span>
              <span className="mt-0.5 block text-[12px] text-muted">{running === e.id ? "Running" : reading(e)}</span>
            </button>
          );
        })}
      </div>
      <div className="min-h-[300px]">
        {running ? (
          <Working key={running} steps={engine.steps} ms={1300} onDone={() => setRunning(null)} className="min-h-[300px]" />
        ) : (
          <EnginePanel key={selected} id={selected} sleeves={data.sleeves} stance={data.stance} />
        )}
      </div>
    </section>
  );
}

function Output({ title, to, link, children }: { title: string; to: string; link: string; children: ReactNode }) {
  return (
    <section className={`flex flex-col ${CARD}`}>
      <CardHead title={title} to={to} link={link} />
      <div className="flex-1 border-t border-line">{children}</div>
    </section>
  );
}

function AllocationOut() {
  const { allocation } = useCoreAllocation();
  const rows = (allocation?.rollup ?? []).filter((r) => r.portfolioWeight > 0.0005);
  const top = [...rows].sort((a, b) => b.portfolioWeight - a.portfolioWeight).slice(0, 4);
  return (
    <Output title="Asset and sleeve allocation" to="/allocation" link="Open">
      <div className="px-5 pt-4">
        <div className="flex h-3 w-full gap-px bg-paper-2">
          {rows.map((r) => (
            <span
              key={r.id}
              title={`${r.label} ${(r.portfolioWeight * 100).toFixed(1)}%`}
              style={{
                width: `${r.portfolioWeight * 100}%`,
                backgroundColor: segmentColor(r.id, allocation ?? undefined),
              }}
            />
          ))}
        </div>
      </div>
      <ul className="px-5 py-3">
        {top.map((r) => (
          <li key={r.id} className="flex items-center justify-between py-1 text-[13px]">
            <span className="flex items-center gap-2 text-ink-2">
              <span
                className="h-2.5 w-2.5"
                style={{
                  backgroundColor: segmentColor(r.id, allocation ?? undefined),
                }}
                aria-hidden="true"
              />
              {r.label}
            </span>
            <span className="tabular-nums text-ink">{(r.portfolioWeight * 100).toFixed(1)}%</span>
          </li>
        ))}
        {!allocation && <li className="py-1 text-[13px] text-muted">Loading allocation</li>}
      </ul>
    </Output>
  );
}

function FundsOut({ funds }: { funds: Overview["topFunds"] | null }) {
  return (
    <Output title="Strategy and fund selection" to="/funds" link="Fund Rankings">
      <ul className="divide-y divide-line">
        {!funds && <li className="px-5 py-3 text-[13px] text-muted">Loading funds</li>}
        {funds?.map((f) => (
          <li key={f.code}>
            <Link to={`/funds/${f.code}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-paper-2">
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-ink">{f.name}</span>
                <span className="block text-[12px] text-muted">#1 in {f.category}</span>
              </span>
              <span className="text-[14px] font-semibold tabular-nums text-ink">{f.score}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Output>
  );
}

function PortfoliosOut() {
  const counts = BASKETS.map((b) => ({
    b,
    n: CLIENTS.filter((c) => c.basket === b.id).length,
  })).sort((x, y) => y.n - x.n);
  return (
    <Output title="Model portfolios" to="/baskets" link="Baskets">
      <ul className="divide-y divide-line">
        {counts.slice(0, 5).map(({ b, n }) => (
          <li key={b.id}>
            <Link to={`/baskets/${b.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-paper-2">
              <span className="min-w-0 truncate text-ink">
                <span className="text-muted">{b.code}</span> {b.name}
              </span>
              <span className="shrink-0 tabular-nums text-ink-2">
                {n} client{n === 1 ? "" : "s"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-5 py-3 text-[12px] text-muted">
        {BASKETS.length} archetypes · {CLIENTS.length} clients
      </p>
    </Output>
  );
}
