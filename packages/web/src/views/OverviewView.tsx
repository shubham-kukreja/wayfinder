import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AS_OF, ENGINES, INPUTS, STANCE, WORKFLOW, type EngineId } from "../lib/overviewData.js";
import { EnginePanel } from "./overview/EnginePanels.js";
import { Working } from "./overview/Working.js";

// How CORE works, top to bottom: three kinds of intelligence feed the research
// engine, whose findings run through the investment workflow into what an
// advisor uses. Content is static (lib/overviewData.ts).

const PAGE_STEPS = ["Reading market and fund data", "Running research agents", "Scoring and allocating"];

export function OverviewView() {
  const [ready, setReady] = useState(false);
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-tight text-ink">Intelligence infrastructure for advisors</h1>
          <p className="mt-1 text-[15px] font-semibold text-brand-800">Continuous research. Systematic decisions. Human oversight.</p>
        </div>
        <p className="text-[13px] text-muted">Data to {AS_OF}</p>
      </header>

      {!ready ? (
        <Working steps={PAGE_STEPS} ms={1800} onDone={() => setReady(true)} className="mt-6 min-h-[520px] rounded-xl border border-line bg-paper" />
      ) : (
        <Body />
      )}
    </div>
  );
}

/** One horizontal band of the page, arriving in turn. */
function Band({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <div className="motion-safe:animate-rise-in" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** The connectors between bands: three lines, or one down the middle. */
function Links({ count }: { count: 1 | 3 }) {
  return (
    <div className={`hidden h-5 lg:grid ${count === 3 ? "grid-cols-3 gap-4" : "grid-cols-1"}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="mx-auto h-full w-px bg-ink/25" />
      ))}
    </div>
  );
}

function Body() {
  const [selected, setSelected] = useState<EngineId>("regime");
  // The module still being worked out, if any; each opening takes a moment.
  const [running, setRunning] = useState<EngineId | null>(null);
  const engine = ENGINES.find((e) => e.id === selected)!;

  function open(id: EngineId) {
    if (id === selected) return;
    setSelected(id);
    setRunning(id);
  }

  return (
    <>
      <Band delay={0}>
        <section aria-label="Current stance" className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
          {STANCE.map((s) => {
            const tilt = s.weight - s.neutral;
            return (
              <Link key={s.name} to="/allocation" className="bg-paper px-5 py-4 transition-colors duration-150 ease-out hover:bg-paper-2">
                <p className="flex items-center gap-2 text-[12px] text-muted">
                  <span className="h-2.5 w-2.5" style={{ backgroundColor: s.color }} aria-hidden="true" />
                  {s.name}
                </p>
                <p className="mt-1 text-[24px] font-semibold tabular-nums text-ink">{s.weight.toFixed(1)}%</p>
                <p className={`text-[12px] tabular-nums ${tilt >= 0 ? "text-brand-800" : "text-danger-500"}`}>
                  {tilt >= 0 ? "+" : "−"}
                  {Math.abs(tilt).toFixed(1)} vs neutral
                </p>
              </Link>
            );
          })}
          <Link to="/reviews/decide" className="bg-paper px-5 py-4 transition-colors duration-150 ease-out hover:bg-paper-2">
            <p className="text-[12px] text-muted">Human oversight</p>
            <p className="mt-1 text-[24px] font-semibold tabular-nums text-ink">8</p>
            <p className="text-[12px] text-ink-2">research findings awaiting review</p>
          </Link>
        </section>
      </Band>

      <div className="h-5" />

      <Band delay={120}>
        <section aria-label="Intelligence inputs" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {INPUTS.map((p, i) => (
            <Link key={p.title} to={p.to} className="group flex flex-col rounded-xl border border-line bg-paper p-5 transition-colors duration-150 ease-out hover:border-ink">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[17px] font-semibold text-ink">{p.title}</h2>
                <PillarIcon index={i} />
              </div>
              <dl className="mt-3 divide-y divide-line border-y border-line">
                {p.items.map((it) => (
                  <div key={it.label} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                    <dt className="text-ink-2">{it.label}</dt>
                    <dd className="shrink-0 font-semibold tabular-nums text-ink">{it.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[13px] text-muted group-hover:text-ink">{p.link} →</p>
            </Link>
          ))}
        </section>
      </Band>

      <Links count={3} />
      <div className="h-4 lg:hidden" />

      <Band delay={240}>
        <section aria-label="Agentic research engine" className="rounded-xl bg-ink p-4">
          <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div className="px-2 py-2 text-center">
              <h2 className="font-display text-[26px] leading-tight text-paper">Agentic research engine</h2>
              <p className="mt-2 text-[14px] text-paper/70">Research agents · LLMs · Classifier models</p>
              <p className="mt-4 flex items-center justify-center gap-2 text-[12px] text-paper/70">
                <span className="h-2 w-2 rounded-full bg-brand-500 motion-safe:animate-pulse" aria-hidden="true" />
                Select a module to see its findings
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {ENGINES.map((e) => {
                const on = e.id === selected;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => open(e.id)}
                    aria-pressed={on}
                    className={`min-h-[84px] rounded-md px-4 py-3 text-left outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      on ? "bg-paper text-ink" : "bg-paper/10 text-paper hover:bg-paper/20"
                    }`}
                  >
                    <span className="block text-[14px] font-semibold">{e.name}</span>
                    <span className={`mt-1 block text-[12px] ${on ? "text-muted" : "text-paper/60"}`}>{e.line}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 min-h-[300px] overflow-hidden rounded-md bg-paper">
            {running ? (
              <Working key={running} steps={engine.steps} ms={1100} onDone={() => setRunning(null)} className="min-h-[300px]" />
            ) : (
              <EnginePanel key={selected} id={selected} />
            )}
          </div>
        </section>
      </Band>

      <Links count={1} />
      <div className="h-4 lg:hidden" />

      <Band delay={360}>
        <section aria-label="Investment workflow" className="rounded-xl bg-brand-50 px-5 py-5">
          <h2 className="text-center text-[17px] font-semibold text-ink">Proprietary investment workflows</h2>
          <ol className="mt-4 flex flex-col gap-2 md:flex-row md:items-stretch">
            {WORKFLOW.map((w, i) => (
              <li key={w.step} className="flex flex-1 flex-col items-center gap-2 md:flex-row">
                <div className="w-full flex-1 self-stretch rounded-md bg-paper px-3 py-3 text-center">
                  <p className="text-[14px] font-semibold text-ink">{w.step}</p>
                  <p className="mt-0.5 text-[12px] tabular-nums text-muted">{w.value}</p>
                </div>
                {i < WORKFLOW.length - 1 && (
                  <span className="rotate-90 text-brand-800 md:rotate-0" aria-hidden="true">
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>
      </Band>

      <Links count={3} />
      <div className="h-4 lg:hidden" />

      <Band delay={480}>
        <section aria-label="What advisors use" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Output to="/allocation" title="Asset and sleeve allocation" note="3 asset classes, split into sleeves" />
          <Output to="/funds" title="Strategy and fund selection" note="40 funds shortlisted" />
          <Output to="/baskets" title="Model portfolios" note="7 client archetypes" />
        </section>
      </Band>

      <p className="mt-6 text-[12px] text-muted">Regime, theme and scenario readings are illustrative.</p>
    </>
  );
}

function Output({ to, title, note }: { to: string; title: string; note: string }) {
  return (
    <Link to={to} className="group rounded-xl border border-line bg-paper px-5 py-4 text-center transition-colors duration-150 ease-out hover:border-ink">
      <p className="text-[16px] font-semibold text-ink">
        {title} <span className="text-muted group-hover:text-ink">→</span>
      </p>
      <p className="mt-0.5 text-[13px] text-muted">{note}</p>
    </Link>
  );
}

/** Chart, document and reviewed-person marks for the three inputs. */
function PillarIcon({ index }: { index: number }) {
  const paths = [
    "M4 20V14M9 20v-8M14 20v-5M19 20V9M4 10l6-5 3 3 7-6M15 2h5v5",
    "M6 3h8l5 5v13H6zM14 3v5h5M9 12h7M9 16h7",
    "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-6 7-6 1 0 2 .1 3 .5M14 18l3 3 5-6",
  ];
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-brand-800" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[index]} />
    </svg>
  );
}
