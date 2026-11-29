import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { segmentColor as segmentColorFor } from "../components/AllocationBar.js";
import { Segmented } from "../components/clients/ui.js";
import type { FundScore } from "../lib/coreApi.js";
import type { FundChoice } from "../lib/clients.js";
import { formatSignedPct } from "../lib/format.js";
import { formatRupees } from "../lib/backtestFormat.js";
import { shortFundName } from "../views/clients/ClientsView.js";
import { SLEEVE_WHY, SOURCES, SUBSCORES } from "./demoData.js";
import { AiMark, HoverPopover, SourceChip, showToast } from "./ui.js";

const one = (v: number) => v.toFixed(1);

// ---- Scene 5: why a sleeve is tilted, why a fund was picked ------------------------

export function TiltPopover({ sleeve, label, delta, children }: { sleeve: string; label: string; delta: number; children: ReactNode }) {
  const why = SLEEVE_WHY[sleeve];
  if (!why) return <>{children}</>;
  return (
    <HoverPopover trigger={children} align="right" width={320}>
      <span className="flex items-center justify-between gap-3">
        <AiMark />
        <span className={`font-semibold tabular-nums ${delta >= 0 ? "text-brand-800" : "text-danger-500"}`}>
          {label} {formatSignedPct(delta, 2)}
        </span>
      </span>
      <span className="mt-2 block text-[14px] text-ink">{why.reason}</span>
      <span className="mt-3 block text-[12px] text-muted">Top signal</span>
      <span className="mt-1 flex items-center gap-3">
        <span className="text-ink">{why.signal}</span>
        <span className="h-1.5 flex-1 bg-paper-2">
          <span className="block h-full bg-ink" style={{ width: `${why.score}%` }} />
        </span>
        <span className="tabular-nums text-ink">{why.score}/100</span>
      </span>
      {why.source && (
        <span className="mt-3 block">
          <SourceChip label={why.source.label} href={why.source.url} />
        </span>
      )}
    </HoverPopover>
  );
}

export function ScorePopover({ fund, score, children }: { fund: FundChoice; score: FundScore | null; children: ReactNode }) {
  const fixed = SUBSCORES[fund.schemeCode];
  const p = score?.percentiles ?? {};
  const parts = fixed
    ? [
        ["Return", fixed.ret],
        ["Risk-adjusted", fixed.risk],
        ["Cost", fixed.cost],
        ["Consistency", fixed.consistency],
      ]
    : [
        // Fund Rankings keys percentiles by metric (higher is better).
        ["Return", p.rolling_return_10y ?? p.rolling_return_5y],
        ["Risk-adjusted", p.sharpe_10y],
        ["Cost", p.expense_ratio],
        ["Consistency", p.consistency_10y],
      ];
  const total = fixed?.score ?? (fund.composite != null ? Math.round(fund.composite) : null);
  return (
    <HoverPopover trigger={children} width={300} ai={false} underline={false}>
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate font-semibold text-ink">{shortFundName(fund.schemeName)}</span>
        {total != null && <span className="shrink-0 text-[18px] font-semibold tabular-nums text-ink">{total}</span>}
      </span>
      <span className="block text-[12px] text-muted">
        #{fund.rank ?? "–"} of {fund.rankedOf ?? "–"} in its peer set
      </span>
      <span className="mt-3 block space-y-2">
        {parts.map(([name, v]) => (
          <span key={name as string} className="grid grid-cols-[96px_minmax(0,1fr)_28px] items-center gap-3">
            <span className="text-[12px] text-ink-2">{name}</span>
            <span className="h-1.5 bg-paper-2">
              <span className="block h-full bg-[#2BAB48]" style={{ width: `${typeof v === "number" ? v : 0}%` }} />
            </span>
            <span className="text-right text-[12px] tabular-nums text-ink">{typeof v === "number" ? Math.round(v) : "–"}</span>
          </span>
        ))}
      </span>
      <Link to={`/funds/${fund.schemeCode}`} className="mt-3 inline-block text-[12px] font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
        Open in Fund Rankings ↗
      </Link>
    </HoverPopover>
  );
}

export interface Adjustment {
  sleeve: string;
  slot: number;
  skipped: FundChoice;
  used: FundChoice;
  share: number;
  undone: boolean;
}

export function AdjustedLine({ first, adj, onUndo }: { first: string; adj: Adjustment; onUndo: () => void }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-lilac bg-[#F7F8FF] px-3 py-2 text-[12px] text-ink-2 motion-safe:animate-rise-in">
      <AiMark />
      <span>
        Adjusted for {first}: skipped {shortFundName(adj.skipped.schemeName)} (already {(adj.share * 100).toFixed(1)}% of his equity) → used #{adj.used.rank ?? 2}{" "}
        {shortFundName(adj.used.schemeName)}
      </span>
      <button type="button" onClick={onUndo} className="ml-auto font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
        Undo
      </button>
    </p>
  );
}

// ---- Scene 6: why this portfolio ------------------------------------------------------

export function WhyPortfolio({
  first,
  example,
  total,
  adjust,
  holdings,
  liquid,
  monthlyIncome,
  mix,
  basket,
  largestFund,
}: {
  first: string;
  example: FundChoice | null;
  /** The order total, ₹. */
  total: number;
  adjust: Adjustment | null;
  /** Funds the client already holds. */
  holdings: number;
  /** ₹ going to liquid debt (cash on call). */
  liquid: number;
  /** The client's monthly draw from the portfolio, ₹, if known. */
  monthlyIncome: number | null;
  /** The client's model portfolio by asset class, in percent: its weight and tilt from the sheet. */
  mix: Array<{ id: string; weight: number; tilt: number }>;
  /** The client's basket code, e.g. "A3b-ii". */
  basket: string;
  /** The largest single fund's share of this order, in percent. */
  largestFund: number;
}) {
  const [view, setView] = useState<"Advisor" | "Client">("Advisor");
  const [saved, setSaved] = useState(false);
  const ex = example ? `${shortFundName(example.schemeName)} #${example.rank ?? 1} of ${example.rankedOf ?? "–"}` : "Nippon India Large Cap #1 of 23";
  const rupees = (pct: number) => lakhs((total * pct) / 100);
  const months = monthlyIncome ? Math.floor(liquid / monthlyIncome) : null;
  const swapped = adjust && !adjust.undone ? adjust : null;
  // Months of income held in all this order's debt (bonds and cash).
  const debtMonths = monthlyIncome ? Math.floor((total * (mix.find((m) => m.id === "l1.debt")?.weight ?? 0)) / 100 / monthlyIncome) : 0;
  const plain: Record<string, string> = { "l1.equity": "Equity", "l1.debt": "Debt", "l1.metals": "Gold" };

  // The largest tilt away from the portfolio's own figures.
  const lead = mix.reduce((m, x) => (Math.abs(x.tilt) > Math.abs(m?.tilt ?? 0) ? x : m), mix[0]);
  const debtHeld = mix.some((m) => m.id === "l1.debt");
  const advisor = [
    {
      head: "Split",
      text: lead && Math.abs(lead.tilt) >= 0.05 ? `${plain[lead.id]} ${lead.tilt > 0 ? "+" : "−"}${one(Math.abs(lead.tilt))} pts on today's signals` : "at the model portfolio's own mix",
      chip: null,
    },
    { head: "Funds", text: "top-ranked in every peer set", chip: null },
    {
      head: "Fit",
      text: [
        months ? `${months} month${months === 1 ? "" : "s"} of income in liquid` : null,
        swapped ? `${shortFundName(swapped.skipped.schemeName).split(" ")[0]} skipped` : null,
      ]
        .filter(Boolean)
        .join(" · ") || `checked against his ${holdings} holdings`,
      chip: null,
    },
    ...(debtHeld ? [{ head: "Watch", text: "RBI rate path", chip: null }] : []),
  ];
  const checks = [`${basket} portfolio, within its drift limit`, `Largest fund ${one(largestFund)}% of this order`, `Overlap checked (${holdings} holdings)`];

  const about: Record<string, { to: string; text: string }> = {
    "l1.equity": { to: "to grow", text: "in shares of well-run Indian and global companies" },
    "l1.debt": {
      to: "for steady income",
      text: debtMonths > 1 ? `in bonds and cash, about ${debtMonths} months of your income` : "in bonds and cash, for steady, predictable returns",
    },
    "l1.metals": { to: "as a cushion", text: "in gold, which tends to hold up when markets fall" },
  };
  const client = mix.map((m) => ({ id: m.id, head: `${rupees(m.weight)} ${about[m.id]!.to}`, text: about[m.id]!.text }));

  const btn = "inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-[13px] font-semibold transition-colors duration-150 ease-out";
  return (
    <section className="flex flex-col rounded-xl border border-line bg-paper px-5 py-4 motion-safe:animate-rise-in [animation-delay:120ms]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Spark />
          Why this portfolio
        </h2>
        <Segmented options={["Advisor", "Client"] as const} value={view} onChange={setView} label="Audience" />
      </div>

      {view === "Advisor" ? (
        <div key="advisor" className="motion-safe:animate-rise-in">
          {/* The split against policy: what the tilt actually did. */}
          <div className="mt-4 flex h-2 w-full gap-px overflow-hidden rounded-full">
            {mix.map((m) => (
              <span key={m.id} style={{ width: `${m.weight}%`, backgroundColor: segmentColorFor(m.id) }} />
            ))}
          </div>
          <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[12px]">
            {mix.map((m) => (
              <div key={m.id}>
                <dt className="text-muted">{plain[m.id]}</dt>
                <dd className="mt-0.5 text-[14px] font-semibold tabular-nums text-ink">
                  {one(m.weight)}%{" "}
                  <span className={`text-[12px] font-semibold ${m.tilt >= 0 ? "text-brand-800" : "text-danger-500"}`}>
                    {m.tilt >= 0 ? "+" : "−"}
                    {Math.abs(m.tilt).toFixed(1)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 space-y-2.5 border-t border-line pt-4">
            {advisor.map((b) => (
              <li key={b.head} className="truncate text-[14px] leading-relaxed text-ink-2" title={`${b.head}: ${b.text}`}>
                <span className="font-semibold text-ink">{b.head}:</span> {b.text}
                {b.chip}
              </li>
            ))}
          </ul>
          <ul className="mt-4 space-y-1.5 rounded-lg bg-paper-2 px-3 py-2.5">
            {checks.map((c) => (
              <li key={c} className="flex items-center gap-2 text-[12px] text-ink-2">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-brand-800" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8.5l3.2 3L13 4.5" />
                </svg>
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => {
                setSaved(true);
                showToast(`Saved to ${first}'s notes`);
              }}
              className={`${btn} bg-ink text-paper hover:bg-ink/85`}
            >
              {saved ? "Saved to notes" : `Save to ${first}'s notes`}
            </button>
            <button type="button" onClick={() => showToast("Rationale copied")} className={`${btn} border border-line bg-paper text-ink hover:bg-paper-2`}>
              Copy rationale
            </button>
          </div>
        </div>
      ) : (
        <div key="client" className="motion-safe:animate-rise-in">
          <p className="mt-4 text-[15px] text-ink">
            {first}, here's how your {lakhs(total)} will work:
          </p>
          <ul className="mt-3 space-y-3">
            {client.map((b, i) => (
              <li key={b.head} className="flex gap-3 text-[14px] leading-relaxed text-ink-2">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0" style={{ backgroundColor: segmentColorFor(b.id) }} aria-hidden="true" />
                <span>
                  <span className="font-semibold text-ink">{b.head}</span> {b.text}.
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-paper-2 px-3 py-2.5 text-[13px] leading-relaxed text-ink-2">
            Each fund is among the best in its group on returns, risk and cost. We'll keep an eye on interest rates and tell you if anything needs to change.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <button type="button" onClick={() => showToast(`Sent to ${first} on WhatsApp`)} className={`${btn} bg-ink text-paper hover:bg-ink/85`}>
              {/* WhatsApp: green bubble, white handset. */}
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
                <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
                <path
                  fill="#fff"
                  d="M9.1 7.3c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s1 2.6 1.1 2.7c.1.2 1.9 3 4.7 4.1 2.3.9 2.8.7 3.3.7.5-.1 1.6-.7 1.9-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2z"
                />
              </svg>
              Share with {first}
            </button>
            <button type="button" onClick={() => window.setTimeout(() => showToast("PDF ready"), 500)} className={`${btn} border border-line bg-paper text-ink hover:bg-paper-2`}>
              Download PDF
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// ---- Scene 4 result: what CORE did, in two lines ---------------------------------

const Spark = ({ spinning = false, once, className = "" }: { spinning?: boolean; once?: number; className?: string }) => (
  <svg
    viewBox="0 0 12 12"
    className={`h-3.5 w-3.5 text-indigo ${spinning ? "motion-safe:animate-[spin_1.6s_linear_infinite]" : ""} ${once != null ? "motion-safe:animate-[spin_0.9s_cubic-bezier(0.4,0,0.2,1)_1_backwards]" : ""} ${className}`}
    style={once != null ? { animationDelay: `${once}ms` } : undefined}
    aria-hidden="true"
  >
    <path d="M6 0.5 7.3 4.7 11.5 6 7.3 7.3 6 11.5 4.7 7.3 0.5 6 4.7 4.7Z" fill="currentColor" />
  </svg>
);

const term = (text: string, label: string, detail: string) => (
  <HoverPopover underline={false} trigger={<span className="underline decoration-ink/40 decoration-1 underline-offset-[5px] hover:decoration-ink">{text}</span>}>
    <span className="block text-[11px] font-bold uppercase tracking-eyebrow text-muted">Source</span>
    <span className="mt-1 block font-semibold text-ink">{label}</span>
    <span className="mt-1 block">{detail}</span>
  </HoverPopover>
);

/** Replaces the agent trace once it is done: the order in plain words. */
export function OrderSummary({
  amount,
  sleeves,
  funds,
  version,
  published,
  adjust,
  first,
  portfolio,
}: {
  /** The client's model portfolio, in words. */
  portfolio: string;
  amount: string;
  sleeves: number;
  funds: number;
  version: string;
  published: string;
  adjust: Adjustment | null;
  first: string;
}) {
  return (
    <section className="mb-6 motion-safe:animate-rise-in">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Spark />
          Summary
        </h2>
      </div>
      <p className="mt-2 max-w-[1100px] text-[16px] leading-[1.65] text-ink">
        {amount} is split across {sleeves} sleeves of{" "}
        {term(`model ${version}`, `Model ${version} · published ${published}`, "Approved by the investment committee; it leans slightly to equity because growth beat expectations.")}
        , as {portfolio}, into {funds}{" "}
        {term("top-ranked funds", "Fund Rankings · 27 Nov", "Each sleeve takes the best-scoring funds in its peer set on return, risk-adjusted return, cost and consistency.")}
        {adjust && !adjust.undone ? (
          <>
            . {shortFundName(adjust.skipped.schemeName)} was swapped for {shortFundName(adjust.used.schemeName)}, since {first}{" "}
            {term("already holds it", "Holdings · 29 Nov", `${(adjust.share * 100).toFixed(1)}% of ${first}'s equity is already in ${shortFundName(adjust.skipped.schemeName)}.`)}.
          </>
        ) : (
          "."
        )}
      </p>
    </section>
  );
}

/**
 * While the order is built: the same "Summary" heading as the result, with
 * the steps ticking off under it. When it is done, `onDone` swaps it for the
 * two-line summary in the same place. Waits on the last step while `hold`.
 */
export function SummarySteps({ steps, times, hold, onDone }: { steps: string[]; times: number[]; hold: boolean; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const ms = (i: number) => times[i] ?? 500;
  useEffect(() => {
    if (at >= steps.length - 1) return;
    const t = window.setTimeout(() => setAt((i) => i + 1), ms(at));
    return () => window.clearTimeout(t);
  }, [at, steps.length]);
  useEffect(() => {
    if (at < steps.length - 1 || hold) return;
    const t = window.setTimeout(() => setAt(steps.length), ms(at));
    return () => window.clearTimeout(t);
  }, [at, hold, steps.length]);
  useEffect(() => {
    if (at < steps.length) return;
    const t = window.setTimeout(onDone, 250);
    return () => window.clearTimeout(t);
  }, [at]);
  return (
    <section className="mt-8 min-h-[220px]" role="status" aria-live="polite">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <Spark spinning={at < steps.length} />
        Summary
      </h2>
      {/* A rule down the left, the steps in grey; the current one is darker. */}
      <ol className="ml-1.5 mt-4 space-y-2.5 border-l-2 border-line pl-5">
        {steps.slice(0, at + 1).map((l, i) => (
          <li
            key={l}
            className={`text-[17px] leading-snug transition-colors duration-300 motion-safe:animate-rise-in ${i === at ? "text-ink-2" : "text-muted"}`}
          >
            {l}
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---- Funds step, compact: one row per fund, grouped by asset class -------------

const GROUPS = [
  { id: "equity", label: "Equity" },
  { id: "debt", label: "Debt" },
  { id: "metals", label: "Gold" },
] as const;

const classOf = (sleeve: string) => (sleeve.startsWith("debt.") ? "debt" : sleeve.startsWith("metals.") ? "metals" : "equity");

const lakhs = (v: number) =>
  v >= 1_00_00_000 ? `₹${(v / 1_00_00_000).toFixed(2)}Cr` : `₹${(v / 1_00_000).toFixed(v >= 10_00_000 ? 1 : 2)}L`;

export interface CompactLine {
  sleeve: string;
  label: string;
  color: string;
  amount: number;
  funds: Array<{ slot: number; fund: FundChoice | null; amount: number; overridden: boolean }>;
}

/**
 * The order as a short list: a header per asset class with its total, then a
 * row per fund. The sleeve's tilt and the fund's sub-scores are on hover, the
 * personal swap is a single muted line under the fund it changed.
 */
const COLS = "grid grid-cols-[10px_minmax(0,2.4fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_104px_32px] items-center gap-x-5";

/**
 * An amount in lakhs that shows the exact rupees on hover. The switch
 * flickers: digits scramble and settle left to right over about 300ms.
 */
function HoverAmount({ value, className = "" }: { value: number; className?: string }) {
  const [hover, setHover] = useState(false);
  const [text, setText] = useState(() => lakhs(value));
  useEffect(() => {
    const target = hover ? formatRupees(Math.round(value)) : lakhs(value);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setText(target);
      return;
    }
    const frames = 9;
    let f = 0;
    const id = window.setInterval(() => {
      f += 1;
      if (f >= frames) {
        setText(target);
        window.clearInterval(id);
        return;
      }
      const settled = Math.floor((f / frames) * target.length);
      setText(target.replace(/\d/g, (d, i: number) => (i < settled ? d : String(Math.floor(Math.random() * 10)))));
    }, 32);
    return () => window.clearInterval(id);
  }, [hover, value]);
  return (
    <span
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={formatRupees(Math.round(value))}
      className={`cursor-default tabular-nums ${className}`}
    >
      {text}
    </span>
  );
}

export function CompactFunds({
  lines,
  title,
  total,
  deltaFor,
  scoreFor,
  onChange,
  adjust,
  onUndo,
  first,
}: {
  lines: CompactLine[];
  title: string;
  /** The order total, shown over the amount column. */
  total: string;
  deltaFor: (sleeve: string) => number | null;
  scoreFor: (sleeve: string, code: string) => FundScore | null;
  onChange: (sleeve: string, slot: number) => void;
  adjust: Adjustment | null;
  onUndo: () => void;
  first: string;
}) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  // The single best fund in the order: highest score among the #1s.
  const top = lines
    .flatMap((l) => l.funds.map((f) => ({ l, f: f.fund })))
    .filter((x) => x.f?.source === "ranking" && x.f.rank === 1 && x.f.composite != null)
    .sort((a, b) => b.f!.composite! - a.f!.composite!)[0];
  const topCode = top?.f?.schemeCode ?? null;
  const toggle = (id: string) =>
    setClosed((c) => {
      const next = new Set(c);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  let row = 0;
  return (
    // No overflow clipping here: the hover panels on the last rows hang below the card.
    <section className="rounded-xl border border-line bg-paper">
      <div>
        {/* The summary above already says what this is, so the card opens on
            its column heads, with the order total over the amounts. */}
        <div className={`${COLS} px-5 py-3 text-[12px] text-muted`} aria-label={title}>
          <span className="col-span-2">Fund</span>
          <span>Sleeve</span>
          <span>Rank in peer set</span>
          <span className="text-right">
            <span className="block text-[15px] font-semibold tabular-nums text-ink">{total}</span>
          </span>
          <span />
        </div>
        {GROUPS.map((g) => {
          const inGroup = lines.filter((l) => classOf(l.sleeve) === g.id);
          if (inGroup.length === 0) return null;
          const total = inGroup.reduce((s, l) => s + l.amount, 0);
          return (
            <div key={g.id}>
              <button
                type="button"
                onClick={() => toggle(g.id)}
                aria-expanded={!closed.has(g.id)}
                className={`${COLS} w-full border-y border-line bg-paper-2 px-5 py-2 text-left text-[12px] font-semibold text-ink-2 transition-colors duration-150 ease-out hover:bg-paper-3`}
              >
                <span className="col-span-4 flex items-center gap-2">
                  {g.label}
                  <span className="font-normal text-muted">
                    {inGroup.reduce((n, l) => n + l.funds.length, 0)} funds
                  </span>
                </span>
                <span className="text-right text-[13px] text-ink">
                  <HoverAmount value={total} />
                </span>
                <span className="flex justify-end text-muted">
                  <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform duration-150 ${closed.has(g.id) ? "-rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 6l4 4 4-4" />
                  </svg>
                </span>
              </button>
              {!closed.has(g.id) && (
              <ul className="divide-y divide-line">
                {inGroup.flatMap((l) =>
                  l.funds.map((s) => {
                    const i = row++;
                    const delta = deltaFor(l.sleeve);
                    const adj = adjust && !adjust.undone && adjust.sleeve === l.sleeve && s.fund?.schemeCode === adjust.used.schemeCode ? adjust : null;
                    const sleeveLabel = l.funds.length > 1 ? `${l.label} · ${Math.round((s.amount / Math.max(1, l.amount)) * 100)}%` : l.label;
                    const ranked = s.fund?.source === "ranking" && s.fund.rank != null ? s.fund : null;
                    const isTop = !!topCode && s.fund?.schemeCode === topCode;
                    const score = ranked?.composite != null ? Math.round(ranked.composite) : null;
                    return (
                      <li
                        key={`${l.sleeve}:${s.slot}`}
                        className={`${COLS} relative isolate px-5 py-2.5 hover:z-20 focus-within:z-20 motion-safe:animate-rise-in`}
                        style={{ animationDelay: `${i * 40}ms` }}
                      >
                        {(adj || isTop) && (
                          // The tint fills across the row like a bar: indigo where CORE
                          // changed the pick, green for the order's top fund.
                          <span
                            aria-hidden="true"
                            className={`absolute inset-0 -z-10 origin-left motion-safe:animate-fill-x ${adj ? "bg-indigo/[0.05]" : "bg-brand-500/[0.08]"}`}
                            style={{ animationDuration: "900ms", animationDelay: `${400 + i * 40}ms` }}
                          />
                        )}
                        <span className="h-2.5 w-2.5" style={{ backgroundColor: l.color }} aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-[14px] text-ink" title={s.fund?.schemeName}>
                              {s.fund ? shortFundName(s.fund.schemeName) : "No fund available"}
                            </span>
                            {isTop && ranked && (
                              <HoverPopover
                                underline={false}
                                width={280}
                                ai={false}
                                trigger={
                                  <span
                                    className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2 text-[11px] font-bold uppercase tracking-eyebrow text-brand-800 motion-safe:animate-rise-in"
                                    style={{ animationDelay: `${1300 + i * 40}ms` }}
                                  >
                                    <svg
                                      viewBox="0 0 12 12"
                                      className="h-3 w-3 motion-safe:animate-[spin_0.9s_cubic-bezier(0.4,0,0.2,1)_1_backwards]"
                                      style={{ animationDelay: `${1300 + i * 40}ms` }}
                                      aria-hidden="true"
                                    >
                                      <path d="M6 0.8l1.5 3.3 3.6.4-2.7 2.4.8 3.6L6 8.7 2.8 10.5l.8-3.6L.9 4.5l3.6-.4z" fill="currentColor" />
                                    </svg>
                                    Top fund
                                  </span>
                                }
                              >
                                <span className="block text-[13px] text-ink">
                                  The highest-scoring fund in this order: <span className="font-semibold">#1 of {ranked.rankedOf}</span> in {l.label}, score{" "}
                                  {Math.round(ranked.composite ?? 0)}.
                                </span>
                              </HoverPopover>
                            )}
                            {adj && (
                              // CORE made this pick for the client; the why and Undo are on hover.
                              <HoverPopover
                                underline={false}
                                width={300}
                                trigger={
                                  // Arrives once the tint has filled; its star turns once.
                                  <span
                                    className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-indigo/10 px-2 text-[11px] font-bold uppercase tracking-eyebrow text-indigo motion-safe:animate-rise-in"
                                    style={{ animationDelay: `${1300 + i * 40}ms` }}
                                  >
                                    <Spark once={1300 + i * 40} />
                                    CORE swap
                                  </span>
                                }
                              >
                                <span className="block text-[13px] text-ink">
                                  Picked in place of <span className="font-semibold">{shortFundName(adj.skipped.schemeName)}</span>: {first} already has{" "}
                                  {(adj.share * 100).toFixed(1)}% of his equity in it.
                                </span>
                                <button
                                  type="button"
                                  onClick={onUndo}
                                  className="mt-2 text-[12px] font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink"
                                >
                                  Undo, use {shortFundName(adj.skipped.schemeName)}
                                </button>
                              </HoverPopover>
                            )}
                          </span>
                          {s.overridden && !(adjust && !adjust.undone && adjust.sleeve === l.sleeve) && <span className="mt-0.5 block text-[12px] text-muted">Chosen by you</span>}
                        </span>
                        <span className="truncate text-[13px] text-ink-2">
                          {delta != null ? (
                            <TiltPopover sleeve={l.sleeve} label={l.label} delta={delta}>
                              {sleeveLabel}
                            </TiltPopover>
                          ) : (
                            sleeveLabel
                          )}
                        </span>
                        <span className="flex min-w-0 items-center gap-3 text-[13px] tabular-nums text-ink-2">
                          {ranked ? (
                            <>
                              {/* The rank is the point: a chip, green for the top of the peer set. */}
                              <ScorePopover fund={ranked} score={scoreFor(l.sleeve, ranked.schemeCode)}>
                                <span className="inline-flex items-baseline gap-1.5">
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[13px] font-bold ${
                                      ranked.rank === 1 ? "bg-brand-50 text-brand-800" : "bg-paper-2 text-ink"
                                    }`}
                                  >
                                    #{ranked.rank}
                                  </span>
                                  <span className="text-ink-2">of {ranked.rankedOf}</span>
                                  {score != null && <span className="text-muted">· score {score}</span>}
                                </span>
                              </ScorePopover>
                            </>
                          ) : (
                            <span className="text-muted">Default fund</span>
                          )}
                        </span>
                        <span className="text-right text-[14px] font-semibold text-ink">
                          <HoverAmount value={s.amount} />
                        </span>
                        <button
                          type="button"
                          onClick={() => onChange(l.sleeve, s.slot)}
                          aria-label={`Change ${s.fund ? shortFundName(s.fund.schemeName) : "fund"}`}
                          title="Change fund"
                          className="flex h-8 w-8 items-center justify-center justify-self-end rounded-md text-muted transition-colors duration-150 ease-out hover:bg-paper-2 hover:text-ink"
                        >
                          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M10.8 2.7a1.6 1.6 0 0 1 2.3 2.3l-7.6 7.6-3 .7.7-3z" />
                            <path d="M9.6 3.9l2.3 2.3" />
                          </svg>
                        </button>
                      </li>
                    );
                  }),
                )}
              </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---- Review step: the order, compact, with what is charged on the way in -------

/** Stamp duty on mutual fund purchases: 0.005% of the amount, since 1 Jul 2020. */
export const STAMP_DUTY = 0.00005;

export interface ReviewBuy {
  sleeve: string;
  label: string;
  color: string;
  fund: FundChoice | null;
  amount: number;
}

export function ReviewOrder({ name, buys, total }: { name: string; buys: ReviewBuy[]; total: number }) {
  const stamp = Math.round(total * STAMP_DUTY * 100) / 100;
  const net = total - stamp;
  const exact = (v: number) => formatRupees(Math.round(v));
  const money = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pb-3 pt-4">
        <h2 className="text-lg font-semibold text-ink">Order for {name}</h2>
        <p className="text-[13px] text-muted">
          {buys.length} purchases · Direct plans · lump sum
        </p>
      </div>
      {GROUPS.map((g) => {
        const rows = buys.filter((b) => classOf(b.sleeve) === g.id).sort((a, b) => b.amount - a.amount);
        if (rows.length === 0) return null;
        return (
          <div key={g.id}>
            <div className="flex items-baseline justify-between border-y border-line bg-paper-2 px-5 py-2 text-[12px] font-semibold text-ink-2">
              <span>{g.label}</span>
              <span className="text-[13px] tabular-nums text-ink">{exact(rows.reduce((s, b) => s + b.amount, 0))}</span>
            </div>
            <ul className="divide-y divide-line">
              {rows.map((b) => (
                <li key={`${b.sleeve}:${b.fund?.schemeCode}`} className="grid grid-cols-[10px_minmax(0,1fr)_minmax(0,0.5fr)_auto] items-center gap-x-4 px-5 py-2.5">
                  <span className="h-2.5 w-2.5" style={{ backgroundColor: b.color }} aria-hidden="true" />
                  <span className="truncate text-[14px] text-ink" title={b.fund?.schemeName}>
                    {b.fund ? shortFundName(b.fund.schemeName) : "No fund picked"}
                  </span>
                  <span className="truncate text-[13px] text-muted">{b.label}</span>
                  <span className="text-right text-[14px] font-semibold tabular-nums text-ink">{exact(b.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {/* What reaches the funds: purchases carry stamp duty, nothing else. */}
      {/* The order amount is the headline (it is what leaves Kabir's account);
          stamp duty and what reaches the funds sit under it. */}
      <dl className="border-t border-line px-5 py-4">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-[14px] font-semibold text-ink">Order amount</dt>
          <dd className="text-[22px] font-semibold tabular-nums text-ink">{exact(total)}</dd>
        </div>
        <div className="mt-2 space-y-1 text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              <HoverPopover underline trigger={<span>Stamp duty (0.005%)</span>} width={280} ai={false}>
                Charged by the government on every mutual fund purchase, and taken from the amount before units are bought.
              </HoverPopover>
            </dt>
            <dd className="tabular-nums text-muted">−{money(stamp)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Invested in funds</dt>
            <dd className="tabular-nums text-muted">{money(net)}</dd>
          </div>
        </div>
      </dl>
    </>
  );
}
