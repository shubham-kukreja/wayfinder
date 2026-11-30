import { useEffect, useMemo, useRef, useState } from "react";
import type { Allocation } from "@wayfinder/engine";
import { Link, useNavigate, useNavigationType, useParams, useSearchParams } from "react-router-dom";
import {
  AllocationBar,
  type AllocationDepth,
} from "../../components/AllocationBar.js";
import { TabRow } from "../../components/ui/TabRow.js";
import { FundPickerPanel } from "../../components/clients/FundPickerPanel.js";
import { OrderHandoff } from "../../components/clients/OrderHandoff.js";
import { Preparing } from "../../components/clients/Preparing.js";
import { RebalanceIcon } from "../../components/clients/icons.js";
import {
  Breadcrumb,
  PrimaryButton,
  SecondaryButton,
} from "../../components/clients/ui.js";
import {
  SleeveAllocation,
  type SleeveFilter,
} from "../../components/SleeveAllocation.js";
import { Slider } from "../../components/ui/Slider.js";
import {
  useInvestmentPlan,
  type FundSlot,
  type PlannedLine,
} from "../../hooks/useInvestmentPlan.js";
import { formatRupees, formatRupeesCompact } from "../../lib/backtestFormat.js";
import { basketById } from "../../lib/baskets.js";
import { portfolioNeutral, sleeveVsNeutral } from "../../lib/neutral.js";
import {
  assetClassOf,
  clientById,
  holdingsOf,
  loadOrders,
  placeOrder,
  type FundChoice,
} from "../../lib/clients.js";
import type { FundScore } from "../../lib/coreApi.js";
import { formatPct } from "../../lib/format.js";
import { MODEL, SUMMARY } from "../../demo/demoData.js";
import { useDemo } from "../../demo/demoStore.js";
import {
  AdjustedLine,
  CompactFunds,
  OrderSummary,
  ReviewOrder,
  SummarySteps,
  ScorePopover,
  TiltPopover,
  WhyPortfolio,
  type Adjustment,
} from "../../demo/InvestDemo.js";

// Invest more for a client: the amount; the model's sleeves (the Allocation page
// widget, in the model's order) with one or two funds and the rupees for
// each; and the order, largest amount first, to confirm.

const DEPTH_OPTIONS: ReadonlyArray<{ id: AllocationDepth; label: string }> = [
  { id: "overview", label: "Asset classes" },
  { id: "detail", label: "Sleeves" },
];
const PRESETS = [1_00_000, 5_00_000, 10_00_000, 25_00_000];
const STEPS = ["Amount", "Funds", "Review"] as const;
type Step = 0 | 1 | 2 | 3; // 3: placed

// The step is in the address (?step=…), so the browser's Back goes to the step
// before. What was chosen is kept here, so leaving the flow (to a fund's page,
// say) and coming back returns to the same place. Cleared once the order is
// placed, and when the flow is opened afresh.
const STEP_PARAM = ["", "funds", "review", "done"] as const;
interface Draft {
  amount: number;
  picks: Record<string, FundChoice>;
  adjust: Adjustment | null;
}
const drafts = new Map<string, Draft>();

// The amount slider runs on a log scale from ₹10,000 to ₹1 Cr, so ₹1L and
// ₹25L are both easy to land on, and snaps to round figures.
const MIN_AMOUNT = 10_000;
const MAX_AMOUNT = 1_00_00_000;
const toAmount = (pos: number) => {
  const raw = MIN_AMOUNT * (MAX_AMOUNT / MIN_AMOUNT) ** (pos / 1000);
  const step = raw < 1_00_000 ? 1_000 : raw < 10_00_000 ? 10_000 : 1_00_000;
  return Math.min(MAX_AMOUNT, Math.round(raw / step) * step);
};
const toPos = (amount: number) =>
  (1000 *
    Math.log(Math.max(MIN_AMOUNT, Math.min(MAX_AMOUNT, amount)) / MIN_AMOUNT)) /
  Math.log(MAX_AMOUNT / MIN_AMOUNT);

const presetLabel = (v: number) =>
  v >= 1_00_00_000 ? `₹${v / 1_00_00_000} Cr` : `₹${v / 1_00_000}L`;
const fmtDay = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

interface Buy {
  sleeve: string;
  label: string;
  color: string;
  slot: FundSlot;
}

/** A model portfolio by asset class, in percent, leaving out classes it does not hold. */
function assetMix(lines: PlannedLine[], allocation: Allocation) {
  return ["l1.equity", "l1.debt", "l1.metals"].flatMap((id) => {
    const prefix = `${id.slice(3)}.`;
    const weight = 100 * lines.filter((l) => l.sleeve.startsWith(prefix)).reduce((s, l) => s + l.weight, 0);
    const neutral = 100 * (portfolioNeutral(allocation, id) ?? 0);
    return weight > 0 ? [{ id, weight, tilt: weight - neutral }] : [];
  });
}

export function InvestView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const client = clientById(id);
  const basket = basketById(client?.basket);
  const [params, setParams] = useSearchParams();
  // "POP": the user came here with Back or Forward (or opened the address).
  const returned = useNavigationType() === "POP";
  const asked = Math.max(0, STEP_PARAM.indexOf((params.get("step") ?? "") as (typeof STEP_PARAM)[number])) as Step;
  // The draft as it was when this screen opened.
  const [saved] = useState(() => {
    if (asked === 0 && !returned) drafts.delete(id ?? "");
    return drafts.get(id ?? "") ?? null;
  });
  const [amount, setAmountRaw] = useState(saved?.amount ?? client?.investable ?? 0);
  // The slider keeps its own position: the amount snaps to round figures, and
  // deriving the position back from it would stall small moves.
  const [pos, setPos] = useState(() => toPos(saved?.amount ?? client?.investable ?? MIN_AMOUNT));
  const setAmount = (v: number) => {
    setAmountRaw(v);
    setPos(toPos(v));
  };
  const [placed, setPlaced] = useState(false);
  // A later step needs what was chosen on the way to it.
  const step: Step = asked === 3 ? (placed ? 3 : 0) : asked > 0 && !drafts.has(id ?? "") ? 0 : asked;
  const forward = (s: Step, replace = false) => setParams(s === 0 ? {} : { step: STEP_PARAM[s]! }, { replace });
  // Back through history, so the browser's Back does not walk the steps twice.
  const back = (s: Step) => navigate(s - step);
  // Each step opens at the top of the page, not wherever the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const [filter, setFilter] = useState<SleeveFilter>("all");
  const [depth, setDepth] = useState<AllocationDepth>("overview");
  // Demo: the split under the amount starts folded to one plain line.
  const [splitOpen, setSplitOpen] = useState(false);
  const [sending, setSending] = useState(false);
  // After the amount is chosen, the funds step first plays a short moment
  // while the sleeves fill in, then shows the plan.
  const [preparing, setPreparing] = useState(false);
  // The loading moment plays on the way forward only.
  const loadingStep = preparing && !returned;
  const [platform, setPlatform] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<{
    sleeve: string;
    slot: number;
  } | null>(null);
  const demoOn = useDemo();
  const plan = useInvestmentPlan(amount, client?.id, saved?.picks);
  const bySleeve = useMemo(
    () => new Map(plan.lines.map((l) => [l.sleeve, l])),
    [plan.lines],
  );
  const buys: Buy[] = useMemo(
    () =>
      plan.lines.flatMap((l) =>
        l.funds.map((slot) => ({
          sleeve: l.sleeve,
          label: l.label,
          color: l.color,
          slot,
        })),
      ),
    [plan.lines],
  );

  // ---- demo mode (investor video): see src/demo ----

  // Selection is personal: a fund the client already holds a lot of is
  // skipped for the next in its peer set (largest-cap is left alone).
  const [adjust, setAdjust] = useState<Adjustment | null>(saved?.adjust ?? null);
  const adjustTried = useRef(!!saved?.adjust);
  useEffect(() => {
    if (!demoOn || !client || adjustTried.current || step < 1 || plan.loading || plan.lines.length === 0) return;
    adjustTried.current = true;
    const held = holdingsOf(loadOrders(client.id));
    const equity = held.filter((h) => assetClassOf(h.sleeve) === "equity").reduce((s, h) => s + h.invested, 0);
    const byCode = new Map(held.map((h) => [h.schemeCode, h.invested]));
    if (equity <= 0) return;
    // Picked funds the client already holds, largest holding first; the
    // first with an eligible fund to swap in (not held either) is adjusted.
    const candidates: Array<{ line: PlannedLine; slot: FundSlot; fund: FundChoice; v: number }> = [];
    for (const line of plan.lines) {
      if (assetClassOf(line.sleeve) !== "equity" || line.sleeve === "equity.large") continue;
      for (const slot of line.funds) {
        const v = slot.fund ? byCode.get(slot.fund.schemeCode) : undefined;
        if (v && slot.fund) candidates.push({ line, slot, fund: slot.fund, v });
      }
    }
    candidates.sort((a, b) => b.v - a.v);
    for (const c of candidates) {
      const taken = new Set(c.line.funds.map((f) => f.fund?.schemeCode));
      const next = c.line.options.find(
        (o) => (o.status === "shortlist" || o.status === "below_cutoff") && !taken.has(o.schemeCode) && !byCode.has(o.schemeCode),
      );
      if (!next) continue;
      // Pin every slot, in rank order, or the skipped fund would refill one.
      const kept = c.line.funds.map((f) => f.fund).filter((f): f is FundChoice => !!f && f.schemeCode !== c.fund.schemeCode);
      [...kept, next].forEach((f, i) => i < c.line.funds.length && plan.pick(c.line.sleeve, i, f));
      setAdjust({ sleeve: c.line.sleeve, slot: c.slot.slot, skipped: c.fund, used: next, share: c.v / equity, undone: false });
      return;
    }
  }, [demoOn, step, plan.loading, plan.lines]);

  useEffect(() => {
    if (client && step > 0 && step < 3) drafts.set(client.id, { amount, picks: plan.picks, adjust });
  }, [client, step, amount, plan.picks, adjust]);

  // Fund rows cascade in, in page order.
  const cascade = useMemo(() => {
    const m = new Map<string, number>();
    let i = 0;
    for (const l of plan.lines) {
      m.set(l.sleeve, i);
      i += l.funds.length;
    }
    return m;
  }, [plan.lines]);

  if (!client) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-8 py-8 text-sm text-muted">
        No such client.{" "}
        <Link to="/clients" className="font-semibold text-ink underline">
          Clients
        </Link>
      </div>
    );
  }
  const first = client.name.split(" ")[0] ?? client.name;
  const total = plan.lines.reduce((s, l) => s + l.amount, 0);
  const missing = buys.filter((b) => !b.slot.fund).length;
  const ordered = [...buys].sort((a, b) => b.slot.amount - a.slot.amount);
  const choosingLine = choosing
    ? (bySleeve.get(choosing.sleeve) ?? null)
    : null;
  const choosingSlot = choosingLine?.funds[choosing!.slot] ?? null;
  // Demo: what CORE does while the recommendations load, and how long each
  // step holds (uneven, so it reads as work rather than a timer).
  const traceLines = [
    `Reading ${first}'s profile and income need…`,
    `Applying model ${MODEL.version}, published ${MODEL.published.replace(/ \d{4}$/, "")}…`,
    `Tilting ${plan.lines.length} sleeves on ${MODEL.signals} signals…`,
    "Ranking funds within each peer set…",
    `Checking overlap with ${client.id === "kabir-sethi" ? "his" : "their"} ${holdingsOf(loadOrders(client.id)).length} holdings…`,
  ];
  const traceTimes = [520, 380, 760, 1050, 620];
  const scoreFor = (sleeve: string, code: string): FundScore | null =>
    plan.rankingFor(sleeve)?.funds.find((f) => f.scheme_code === code) ?? null;

  async function confirm() {
    await placeOrder(client!.id, {
      kind: "invest",
      lines: buys
        .filter((b) => b.slot.fund)
        .map((b) => ({
          sleeve: b.sleeve,
          label: b.label,
          schemeCode: b.slot.fund!.schemeCode,
          schemeName: b.slot.fund!.schemeName,
          amount: b.slot.amount,
        })),
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
      <Breadcrumb
        items={[
          { label: "Clients", to: "/clients" },
          { label: client.name, to: `/clients/${client.id}` },
          { label: "Invest more" },
        ]}
      />
      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-tight text-ink">
            Invest more for {first}
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {basket ? (
              <Link
                to={`/baskets/${basket.id}`}
                className="underline decoration-line underline-offset-4 transition-colors duration-150 ease-out hover:text-ink"
              >
                {basket.code} · {basket.name}
              </Link>
            ) : (
              client.basketName
            )}{" "}
            · the model portfolio, split into funds from Fund Rankings
          </p>
        </div>
        {step < 3 && (
          <Stepper step={step} onGo={(s) => s < step && back(s)} />
        )}
      </header>

      {plan.error && (
        <p className="mt-6 text-[13px] text-danger-500">
          Failed to load the model portfolio: {plan.error}
        </p>
      )}

      {/* Coming back to a step does not play its entrance again. */}
      <div className={returned ? "still" : undefined}>
      {step === 0 && (
        <section className="mt-8 rounded-xl border border-line bg-paper p-6 animate-rise-in">
          <label
            htmlFor="invest-amount"
            className="text-[15px] font-semibold text-ink"
          >
            How much is {first} investing?
          </label>
          <p className="mt-3 text-[32px] font-semibold leading-tight tabular-nums text-ink">
            {formatRupees(amount)}
          </p>
          <Slider
            id="invest-amount"
            min={0}
            max={1000}
            step={1}
            value={pos}
            onChange={(e) => {
              const p = Number(e.target.value);
              setPos(p);
              setAmountRaw(toAmount(p));
            }}
            aria-valuetext={formatRupees(amount)}
            className="mt-4 w-full"
          />
          <div className="mt-1 flex justify-between text-[12px] tabular-nums text-muted">
            <span>₹10,000</span>
            <span>₹1 Cr</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(p)}
                aria-pressed={amount === p}
                className={`h-9 rounded-md border px-3 text-[13px] font-semibold tabular-nums transition-colors duration-150 ease-out ${
                  amount === p
                    ? "border-ink bg-ink text-paper"
                    : "border-line text-ink hover:bg-paper-2"
                }`}
              >
                {presetLabel(p)}
              </button>
            ))}
          </div>
          {/* Demo: the next step sits beside the presets; the split folds below. */}
          {demoOn && (
            <PrimaryButton
              disabled={amount < 1000 || plan.lines.length === 0}
              onClick={() => {
                drafts.set(client.id, { amount, picks: plan.picks, adjust });
                setPreparing(true);
                forward(1);
              }}
            >
              Show fund recommendations
            </PrimaryButton>
          )}
          </div>
          {plan.allocation && demoOn ? (
            <div className="mt-6 border-t border-line pt-5">
              <button
                type="button"
                onClick={() => setSplitOpen((v) => !v)}
                aria-expanded={splitOpen}
                aria-label={splitOpen ? "Hide the split" : "Show the split"}
                className="flex w-full items-center justify-between gap-6 text-left"
              >
                <span className="text-[15px] font-semibold text-ink">
                  How is the {formatRupeesCompact(amount).replace(/\.0(?=(L|Cr)$)/, "")} investment split?
                </span>
                <svg viewBox="0 0 16 16" className={`h-4 w-4 shrink-0 text-ink transition-transform duration-150 ${splitOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </button>
              {splitOpen && (
                <div className="mt-4 motion-safe:animate-rise-in">
                  <TabRow
                    options={DEPTH_OPTIONS}
                    value={depth}
                    onChange={setDepth}
                    className="mb-5"
                  />
                  <AllocationBar allocation={plan.allocation} depth={depth} />
                </div>
              )}
            </div>
          ) : plan.allocation ? (
            <div className="mt-8 border-t border-line pt-6">
              {/* The same allocation display as Allocation's top card. */}
              <TabRow
                options={DEPTH_OPTIONS}
                value={depth}
                onChange={setDepth}
                className="mb-5"
              />
              <AllocationBar allocation={plan.allocation} depth={depth} />
            </div>
          ) : (
            <p className="mt-4 text-[13px] text-muted">
              Loading the model allocation…
            </p>
          )}
          {!demoOn && (
          <div className="mt-8 flex justify-end">
            <PrimaryButton
              disabled={amount < 1000 || plan.lines.length === 0}
              onClick={() => {
                drafts.set(client.id, { amount, picks: plan.picks, adjust });
                setPreparing(true);
                forward(1);
              }}
            >
              Show funds
            </PrimaryButton>
          </div>
          )}
        </section>
      )}

      {step === 1 && plan.allocation && loadingStep && demoOn && (
        <SummarySteps
          steps={traceLines}
          times={traceTimes}
          hold={plan.loading}
          onDone={() => setPreparing(false)}
        />
      )}

      {step === 1 && plan.allocation && loadingStep && !demoOn && (
        <Preparing
          client={client.id}
          className="mt-8"
          lines={[
            "Reading the model allocation",
            `Ranking funds in ${plan.lines.length} sleeves`,
            `Picking the best funds for ${first}`,
          ]}
          onDone={() => setPreparing(false)}
        />
      )}

      {step === 1 && plan.allocation && !loadingStep && (
        <div className="mt-8 animate-rise-in">
          {demoOn && (
            <OrderSummary
              amount={formatRupeesCompact(total)}
              sleeves={plan.lines.length}
              funds={buys.length}
              version={MODEL.version}
              published={MODEL.published}
              adjust={adjust}
              first={first}
              portfolio={plan.portfolio ? `the ${plan.portfolio.name} portfolio` : "the model portfolio"}
            />
          )}
          {demoOn ? (
            <CompactFunds
              lines={plan.lines}
              title={`${formatRupeesCompact(total).replace(/\.0(?=(L|Cr)$)/, "")} across ${buys.length} funds`}
              total={formatRupeesCompact(total).replace(/\.0(?=(L|Cr)$)/, "")}
              deltaFor={(sleeve) => sleeveVsNeutral(plan.allocation!, sleeve)}
              scoreFor={scoreFor}
              onChange={(sleeve, slot) => setChoosing({ sleeve, slot })}
              adjust={adjust}
              onUndo={() => {
                if (!adjust) return;
                const line = bySleeve.get(adjust.sleeve);
                for (const f of line?.funds ?? []) plan.reset(adjust.sleeve, f.slot);
                setAdjust({ ...adjust, undone: true });
              }}
              first={first}
            />
          ) : (
          <SleeveAllocation
            renderNeutral={
              demoOn
                ? (sleeve, label, delta, content) => (
                    <TiltPopover sleeve={sleeve} label={label} delta={delta}>
                      {content}
                    </TiltPopover>
                  )
                : undefined
            }
            allocation={plan.allocation}
            filter={filter}
            onFilter={setFilter}
            title={`${formatRupees(total)} across ${plan.lines.length} sleeves`}
            subtitle={
              <>
                {buys.length} funds · model{" "}
                {plan.version?.kind === "draft" ? "draft" : "published"}
                {plan.version ? `, ${fmtDay(plan.version.as_of)}` : ""}
              </>
            }
            renderValue={(sleeve, weight) => {
              const line = bySleeve.get(sleeve);
              return (
                <>
                  <span className="mr-3 text-[13px] font-normal text-muted">
                    {formatPct(weight, 1)}
                  </span>
                  {line ? formatRupees(line.amount) : formatPct(weight, 1)}
                </>
              );
            }}
            renderDetail={(sleeve) => {
              const line = bySleeve.get(sleeve);
              if (!line) return null;
              const adj =
                demoOn && adjust && !adjust.undone && adjust.sleeve === sleeve
                  ? adjust
                  : null;
              return (
                <>
                  <FundRows
                    line={line}
                    loading={plan.loading}
                    onChange={(slot) => setChoosing({ sleeve, slot })}
                    demo={
                      demoOn
                        ? {
                            start: cascade.get(sleeve) ?? 0,
                            adjusted: !!adj,
                            scoreFor: (code) => scoreFor(sleeve, code),
                          }
                        : null
                    }
                  />
                  {adj && (
                    <AdjustedLine
                      first={first}
                      adj={adj}
                      onUndo={() => {
                        for (const f of line.funds) plan.reset(adj.sleeve, f.slot);
                        setAdjust({ ...adj, undone: true });
                      }}
                    />
                  )}
                </>
              );
            }}
          />
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => back(0)}
              className="text-[13px] font-semibold text-muted transition-colors duration-150 ease-out hover:text-ink"
            >
              Change amount
            </button>
            <div className="flex items-center gap-3">
              {missing > 0 && (
                <span className="text-[12px] text-danger-500">
                  {missing} without a fund
                </span>
              )}
              <PrimaryButton
                disabled={plan.loading || missing > 0}
                onClick={() => forward(2)}
              >
                Review order
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div
          className={
            demoOn
              ? "mt-8 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]"
              : ""
          }
        >
        <section className={`${demoOn ? "" : "mt-8 "}rounded-xl border border-line bg-paper animate-rise-in`}>
          {demoOn ? (
            <ReviewOrder
              name={client.name}
              total={total}
              buys={buys.map((b) => ({ sleeve: b.sleeve, label: b.label, color: b.color, fund: b.slot.fund, amount: b.slot.amount }))}
            />
          ) : (
          <>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pb-3 pt-5">
            <h2 className="text-lg font-semibold text-ink">
              Order for {client.name}
            </h2>
            <p className="text-[13px] text-muted">
              {buys.length} purchases, largest first
            </p>
          </div>
          <ol className="divide-y divide-line border-t border-line">
            {ordered.map((b, i) => (
              <li
                key={`${b.sleeve}:${b.slot.slot}`}
                className="grid grid-cols-[24px_12px_minmax(0,1fr)_auto] items-center gap-x-3 px-6 py-3"
              >
                <span className="text-[13px] tabular-nums text-muted">
                  {i + 1}
                </span>
                <span
                  className="h-2.5 w-2.5"
                  style={{ backgroundColor: b.color }}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] text-ink">
                    {b.slot.fund?.schemeName ?? "No fund picked"}
                  </span>
                  <span className="text-[12px] text-muted">{b.label}</span>
                </span>
                <span className="text-[14px] font-semibold tabular-nums text-ink">
                  {formatRupees(b.slot.amount)}
                </span>
              </li>
            ))}
          </ol>
          <div className="flex items-center justify-between border-t border-line px-6 py-4">
            <span className="text-[14px] text-ink-2">Total</span>
            <span className="text-[22px] font-semibold tabular-nums text-ink">
              {formatRupees(total)}
            </span>
          </div>
          </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
            <button
              type="button"
              onClick={() => back(1)}
              className="text-[13px] font-semibold text-muted transition-colors duration-150 ease-out hover:text-ink"
            >
              Back to funds
            </button>
            <PrimaryButton
              disabled={missing > 0}
              onClick={() => setSending(true)}
            >
              Confirm investment
            </PrimaryButton>
          </div>
        </section>
        {demoOn && (
          <WhyPortfolio
            first={first}
            example={
              bySleeve.get("equity.large")?.funds[0]?.fund ?? null
            }
            total={total}
            adjust={adjust}
            holdings={holdingsOf(loadOrders(client.id)).length}
            liquid={bySleeve.get("debt.liquid")?.amount ?? 0}
            monthlyIncome={SUMMARY[client.id]?.monthlyIncome ?? null}
            mix={assetMix(plan.lines, plan.allocation!)}
            basket={basketById(client.basket)?.code ?? client.basketName}
            largestFund={total > 0 ? (100 * Math.max(0, ...buys.map((b) => b.slot.amount))) / total : 0}
          />
        )}
        </div>
      )}

      {step === 3 && (
        <section className="mt-8 rounded-xl border border-line bg-paper px-6 py-12 text-center animate-rise-in">
          <h2 className="text-[22px] font-semibold tabular-nums text-ink">
            {formatRupees(total)} invested for {first}
          </h2>
          <p className="mt-2 text-[13px] text-muted">
            {buys.length} funds across {plan.lines.length} sleeves
            {platform
              ? `, sent through ${platform} for ${first}'s approval`
              : ""}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <PrimaryButton onClick={() => navigate(`/clients/${client.id}`)}>
              Back to {first}
            </PrimaryButton>
            <SecondaryButton onClick={() => forward(0)}>
              Invest more
            </SecondaryButton>
          </div>
        </section>
      )}

      </div>

      {sending && (
        <OrderHandoff
          clientFirstName={first}
          amount={total}
          funds={buys.length}
          onPlaced={async (p) => {
            await confirm();
            setPlatform(p);
          }}
          onClose={() => {
            setSending(false);
            if (platform) {
              // Placed: Back must not offer the same order again.
              drafts.delete(client.id);
              setPlaced(true);
              forward(3, true);
            }
          }}
        />
      )}

      {choosingLine && choosingSlot && (
        <FundPickerPanel
          sleeveLabel={
            choosingLine.funds.length > 1
              ? `${choosingLine.label}, fund ${choosingSlot.slot + 1} of ${choosingLine.funds.length}`
              : choosingLine.label
          }
          weight={
            choosingLine.weight *
            (choosingSlot.amount / Math.max(1, choosingLine.amount))
          }
          amount={choosingSlot.amount}
          ranking={plan.rankingFor(choosingLine.sleeve)}
          current={choosingSlot.fund}
          fallback={choosingLine.fallback}
          overridden={choosingSlot.overridden}
          onPick={(f: FundChoice) =>
            plan.pick(choosingLine.sleeve, choosingSlot.slot, f)
          }
          onReset={() => plan.reset(choosingLine.sleeve, choosingSlot.slot)}
          onClose={() => setChoosing(null)}
        />
      )}
    </div>
  );
}

function meta(f: FundChoice): string {
  if (f.source !== "ranking")
    return f.source === "default"
      ? "Default for this sleeve"
      : "Picked by search";
  if (f.status === "incomplete") return "Not scored, under 10 years";
  return `#${f.rank ?? "–"} of ${f.rankedOf ?? "–"}${f.composite != null ? ` · score ${Math.round(f.composite)}` : ""}`;
}

function FundRows({
  line,
  loading,
  onChange,
  demo,
}: {
  line: PlannedLine;
  loading: boolean;
  onChange: (slot: number) => void;
  /** Demo mode: cascade offset, the slot CORE adjusted, and sub-scores. */
  demo: {
    start: number;
    /** CORE adjusted this sleeve: its pins are not the advisor's choice. */
    adjusted: boolean;
    scoreFor: (code: string) => FundScore | null;
  } | null;
}) {
  return (
    <ul className="border-l border-line">
      {line.funds.map((s, i) => {
        const share = line.amount > 0 ? s.amount / line.amount : 1;
        const score =
          s.fund?.source === "ranking" && s.fund.composite != null
            ? s.fund.composite
            : null;
        return (
          <li
            key={s.slot}
            className={`grid grid-cols-[48px_minmax(0,1fr)_auto_auto] items-center gap-x-4 py-2 pl-4 ${demo ? "motion-safe:animate-rise-in" : ""}`}
            style={demo ? { animationDelay: `${(demo.start + i) * 40}ms` } : undefined}
          >
            <span className="text-[13px] tabular-nums text-muted">
              {line.funds.length > 1 ? `${Math.round(share * 100)}%` : "All"}
            </span>
            <span className="min-w-0">
              <span
                className="block truncate text-[14px] text-ink"
                title={s.fund?.schemeName}
              >
                {s.fund?.schemeName ??
                  (loading ? "Finding a fund…" : "No fund available")}
              </span>
              {s.fund && (
                <span className="mt-1 flex items-center gap-2 text-[12px] tabular-nums text-muted">
                  {score != null && (
                    <span
                      className="h-1 w-16 overflow-hidden rounded-full bg-paper-2"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full bg-[#2BAB48]"
                        style={{ width: `${score}%` }}
                      />
                    </span>
                  )}
                  {demo && s.fund.source === "ranking" ? (
                    <ScorePopover fund={s.fund} score={demo.scoreFor(s.fund.schemeCode)}>
                      {meta(s.fund)}
                    </ScorePopover>
                  ) : (
                    meta(s.fund)
                  )}
                  {s.overridden && !demo?.adjusted && " · chosen by you"}
                </span>
              )}
            </span>
            <span className="text-[14px] font-semibold tabular-nums text-ink">
              {formatRupees(s.amount)}
            </span>
            <button
              type="button"
              onClick={() => onChange(s.slot)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[12px] font-semibold text-ink-2 transition-colors duration-150 ease-out hover:bg-paper-2 hover:text-ink"
            >
              <RebalanceIcon className="h-3.5 w-3.5" />
              Change
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Stepper({ step, onGo }: { step: Step; onGo: (s: Step) => void }) {
  return (
    <ol
      className="flex flex-wrap items-center gap-x-3 gap-y-2"
      aria-label="Steps"
    >
      {STEPS.map((label, i) => {
        const state = i < step ? "done" : i === step ? "current" : "next";
        return (
          <li key={label} className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onGo(i as Step)}
              disabled={state !== "done"}
              aria-current={state === "current" ? "step" : undefined}
              className={`flex items-center gap-2 text-[13px] ${state === "current" ? "font-semibold text-ink" : state === "done" ? "text-ink-2 hover:text-ink" : "text-muted"}`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] tabular-nums ${
                  state === "current"
                    ? "bg-ink text-paper"
                    : state === "done"
                      ? "bg-paper-2 text-ink"
                      : "border border-line text-muted"
                }`}
              >
                {i + 1}
              </span>
              {label}
            </button>
            {i < STEPS.length - 1 && (
              <span className="h-px w-6 bg-line" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
