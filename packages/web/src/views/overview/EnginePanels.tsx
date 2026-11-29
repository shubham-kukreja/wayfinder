import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { SleeveScore, Stance } from "../../lib/overviewApi.js";
import { REGIME, SCENARIOS, SECTORS, THEMES, WATCHED_FUNDS, type EngineId } from "../../lib/overviewData.js";

// What each engine module found, shown under the module tiles.

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`;
const moveTone = (v: number) => (v > 0 ? "text-brand-800" : v < 0 ? "text-danger-500" : "text-muted");
const CHIP = "inline-block rounded px-2 py-0.5 text-[12px] font-semibold";
const GOOD = "bg-brand-50 text-brand-800";
const QUIET = "bg-paper-2 text-ink-2";
const WATCH = "bg-warn-50 text-warn-800";

export function EnginePanel({ id, sleeves, stance }: { id: EngineId; sleeves: SleeveScore[]; stance: Stance[] }) {
  if (id === "regime") return <Regime />;
  if (id === "outlook") return <Outlook sleeves={sleeves} />;
  if (id === "holdings") return <Holdings />;
  if (id === "narrative") return <Narratives />;
  if (id === "scoring") return <Scoring />;
  return <Scenarios stance={stance} />;
}

function Frame({ title, note, link, children }: { title: string; note: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <div className="motion-safe:animate-rise-in">
      <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pb-3 pt-4">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          <p className="mt-0.5 text-[13px] text-muted">{note}</p>
        </div>
        {link && (
          <Link to={link.to} className="text-[13px] font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
            {link.label} →
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-[13px]">
        <thead>
          <tr className="border-y border-line text-left text-[12px] text-muted">
            {head.map((h) => (
              <th key={h} className="px-5 py-2 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

function Regime() {
  return (
    <Frame title={REGIME.label} note={`${REGIME.summary} Confidence ${REGIME.confidence}%.`} link={{ to: "/model/signals", label: "Signals" }}>
      <dl className="grid grid-cols-1 gap-px border-t border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {REGIME.readings.map((r) => (
          <div key={r.name} className="bg-paper px-5 py-3.5">
            <dt className="text-[12px] text-muted">{r.name}</dt>
            <dd className="mt-1 text-[20px] font-semibold tabular-nums text-ink">{r.value}</dd>
            <dd className="text-[12px] text-muted">{r.note}</dd>
          </div>
        ))}
      </dl>
    </Frame>
  );
}

function Outlook({ sleeves }: { sleeves: SleeveScore[] }) {
  return (
    <Frame title="Sleeve outlook" note="Each sleeve's score from its drivers, with what helps and hurts it most." link={{ to: "/allocation", label: "Allocation" }}>
      <Table head={["Sleeve", "Score", "Strongest", "Weakest", "Tilt"]}>
        {sleeves.map((s) => (
          <tr key={s.name}>
            <td className="px-5 py-2.5 font-semibold text-ink">{s.name}</td>
            <td className="px-5 py-2.5">
              <span className="flex items-center gap-3 tabular-nums text-ink">
                <span className="w-5">{s.score}</span>
                <span className="h-1.5 w-24 bg-paper-2" aria-hidden="true">
                  <span className={`block h-full ${s.score >= 60 ? "bg-brand-500" : s.score >= 45 ? "bg-ink-2/40" : "bg-danger-500"}`} style={{ width: `${s.score}%` }} />
                </span>
              </span>
            </td>
            <td className="px-5 py-2.5 text-ink-2">{s.strongest}</td>
            <td className="px-5 py-2.5 text-ink-2">{s.weakest}</td>
            <td className={`px-5 py-2.5 font-semibold tabular-nums ${moveTone(s.weight - s.neutral)}`}>{signed(s.weight - s.neutral)}</td>
          </tr>
        ))}
      </Table>
    </Frame>
  );
}

function Holdings() {
  return (
    <Frame title="Funds under watch" note="Concentration, manager changes and news inside shortlisted funds." link={{ to: "/funds", label: "Fund Rankings" }}>
      <Table head={["Fund", "Flag", "What was found", "Final score"]}>
        {WATCHED_FUNDS.map((f) => (
          <tr key={f.code}>
            <td className="px-5 py-3">
              <Link to={`/funds/${f.code}`} className="font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                {f.name}
              </Link>
            </td>
            <td className="px-5 py-3">
              <span className={`${CHIP} ${f.flag === "Regulatory flag" ? "bg-danger-50 text-danger-500" : QUIET}`}>{f.flag}</span>
            </td>
            <td className="px-5 py-3 text-ink-2">{f.note}</td>
            <td className="px-5 py-3 font-semibold tabular-nums text-ink">{f.score}</td>
          </tr>
        ))}
      </Table>
    </Frame>
  );
}

function Narratives() {
  return (
    <Frame title="Live themes" note="What the news and filings keep returning to, and whether it is gaining ground.">
      <Table head={["Theme", "Momentum", "Touches", "In short"]}>
        {THEMES.map((t) => (
          <tr key={t.name}>
            <td className="px-5 py-3 font-semibold text-ink">{t.name}</td>
            <td className="px-5 py-3">
              <span className={`${CHIP} ${t.momentum === "Rising" ? GOOD : t.momentum === "Fading" ? WATCH : QUIET}`}>{t.momentum}</span>
            </td>
            <td className="px-5 py-3 text-ink-2">{t.touches}</td>
            <td className="px-5 py-3 text-ink-2">{t.note}</td>
          </tr>
        ))}
      </Table>
    </Frame>
  );
}

function Scoring() {
  return (
    <Frame title="Sector scorecard" note="Research agents' reading of the September-quarter results, with cycle position and risks." link={{ to: "/model/signals", label: "Signals" }}>
      <Table head={["Sector", "Results", "Cycle", "Overhang", "Confidence"]}>
        {SECTORS.map((s) => (
          <tr key={s.sector}>
            <td className="px-5 py-2.5 font-semibold text-ink">{s.sector}</td>
            <td className="px-5 py-2.5">
              <span className={`${CHIP} ${s.results === "Beats" ? GOOD : QUIET}`}>{s.results}</span>
            </td>
            <td className="px-5 py-2.5 text-ink-2">{s.cycle}</td>
            <td className="px-5 py-2.5">{s.overhang ? <span className={`${CHIP} ${WATCH}`}>Flagged</span> : <span className="text-muted">None</span>}</td>
            <td className="px-5 py-2.5 text-ink-2">{s.confidence}</td>
          </tr>
        ))}
      </Table>
    </Frame>
  );
}

function Scenarios({ stance }: { stance: Stance[] }) {
  return (
    <Frame title="What would move the allocation" note="Change in asset class weights, in percentage points." link={{ to: "/model/overrides", label: "Overrides" }}>
      <Table head={["Scenario", ...stance.map((s) => s.name), "What changes"]}>
        {SCENARIOS.map((s) => (
          <tr key={s.name}>
            <td className="px-5 py-3 font-semibold text-ink">{s.name}</td>
            {s.moves.map((m, i) => (
              <td key={i} className={`px-5 py-3 font-semibold tabular-nums ${moveTone(m)}`}>
                {signed(m)}
              </td>
            ))}
            <td className="px-5 py-3 text-ink-2">{s.note}</td>
          </tr>
        ))}
      </Table>
    </Frame>
  );
}
