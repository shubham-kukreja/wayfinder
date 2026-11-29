import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { segmentColor } from "../components/AllocationBar.js";
import { Breadcrumb, PrimaryButton, SecondaryButton } from "../components/clients/ui.js";
import { prefetchBook, useBook } from "../hooks/useBook.js";
import { useCoreAllocation } from "../hooks/useCoreAllocation.js";
import { useInvestmentPlan } from "../hooks/useInvestmentPlan.js";
import { basketById, basketLabel } from "../lib/baskets.js";
import { CLIENTS, clientById, type Client } from "../lib/clients.js";
import { formatPct } from "../lib/format.js";
import { offModel, rebalance } from "../lib/rebalance.js";
import { END_LINE, MODEL, V14 } from "./demoData.js";
import { demo, useDemoState } from "./demoStore.js";
import { AiCard, AiMark, Check, Spinner } from "./ui.js";

/** Warms what the first screens need, so nothing loads on camera. */
export function DemoPrefetch() {
  useCoreAllocation();
  useEffect(() => {
    prefetchBook(CLIENTS);
    const kabir = clientById("kabir-sethi");
    if (kabir) prefetchBook([kabir]);
  }, []);
  return null;
}

// ---- Scene 9: Publish impact ----------------------------------------------------

type Status = "idle" | "preparing" | "ready";

/** How far one client is from their model portfolio, and the trades to fix it. */
interface Impact {
  drift: number;
  trades: number;
  error: string | null;
}

/** Works out one client's impact, exactly as their Rebalance page would. */
function Check1({ client, onResult }: { client: Client; onResult: (id: string, impact: Impact) => void }) {
  const one = useMemo(() => [client], [client]);
  const book = useBook(one, "MAX");
  const plan = useInvestmentPlan(1_00_000, client.id);
  useEffect(() => {
    const error = plan.error ?? book.error;
    if (error) return onResult(client.id, { drift: 0, trades: 0, error });
    if (plan.loading || book.loading || !plan.allocation) return;
    const { rows, trades } = rebalance(plan.lines, book.holdings, (s) => segmentColor(s, plan.allocation ?? undefined));
    onResult(client.id, { drift: offModel(rows), trades: trades.length, error: null });
  }, [client.id, plan.lines, plan.loading, plan.error, plan.allocation, book.holdings, book.loading, book.error, onResult]);
  return null;
}

export function ImpactView() {
  const navigate = useNavigate();
  const { prepared } = useDemoState();
  const [impacts, setImpacts] = useState<Record<string, Impact>>({});
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [running, setRunning] = useState(false);

  const report = useCallback((id: string, next: Impact) => {
    setImpacts((all) => {
      const was = all[id];
      return was && was.drift === next.drift && was.trades === next.trades && was.error === next.error ? all : { ...all, [id]: next };
    });
  }, []);

  const checking = CLIENTS.some((c) => !impacts[c.id]);
  const off = CLIENTS.filter((c) => (impacts[c.id]?.trades ?? 0) > 0).sort((a, b) => impacts[b.id]!.drift - impacts[a.id]!.drift);
  const failed = CLIENTS.filter((c) => impacts[c.id]?.error);
  const within = CLIENTS.length - off.length - failed.length;
  const statusOf = (id: string): Status => status[id] ?? (prepared ? "ready" : "idle");

  function prepareAll() {
    setRunning(true);
    off.forEach((c, i) => {
      window.setTimeout(() => setStatus((s) => ({ ...s, [c.id]: "preparing" })), i * 300);
      window.setTimeout(() => setStatus((s) => ({ ...s, [c.id]: "ready" })), i * 300 + 650);
    });
    window.setTimeout(
      () => {
        setRunning(false);
        demo.prepare();
      },
      Math.max(0, off.length - 1) * 300 + 700,
    );
  }

  const ready = off.length > 0 && off.every((c) => statusOf(c.id) === "ready");

  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
      {CLIENTS.map((c) => (
        <Check1 key={c.id} client={c} onResult={report} />
      ))}
      <Breadcrumb items={[{ label: "Compare & Publish", to: "/reviews/decide" }, { label: "Publish impact" }]} />

      <AiCard className="mt-4 px-6 py-5 motion-safe:animate-rise-in">
        <AiMark label={`${V14.label} · published today`} />
        <h1 className="mt-2 font-display text-[26px] leading-tight text-ink">
          {checking
            ? `Model ${MODEL.next} published`
            : `Model ${MODEL.next} published · ${off.length} of ${CLIENTS.length} clients now off their model portfolio by more than 1%`}
        </h1>
        <p className="mt-1.5 text-[13px] text-muted">Every client is checked against their own model portfolio.</p>
      </AiCard>

      <section className="mt-6 overflow-hidden rounded-xl border border-line bg-paper">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pb-3 pt-5">
          <h2 className="text-lg font-semibold text-ink">Clients to rebalance</h2>
          <p className="text-[13px] text-muted">Drift is the share of the portfolio in the wrong sleeves</p>
        </div>
        {checking ? (
          <div className="flex min-h-[288px] items-center justify-center gap-3 border-t border-line text-[13px] text-ink-2" role="status">
            <Spinner />
            Checking {CLIENTS.length} clients against their model portfolios
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-y border-line text-left text-[12px] text-muted">
                  <th className="px-5 py-2.5 font-normal">Client</th>
                  <th className="px-3 py-2.5 font-normal">Basket</th>
                  <th className="px-3 py-2.5 text-right font-normal">Drift</th>
                  <th className="px-3 py-2.5 text-right font-normal">Trades</th>
                  <th className="w-[200px] px-5 py-2.5 text-right font-normal">Order</th>
                </tr>
              </thead>
              <tbody>
                {off.map((c, i) => {
                  const b = basketById(c.basket);
                  const s = statusOf(c.id);
                  const to = `/clients/${c.id}/rebalance`;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => s === "ready" && navigate(to)}
                      className={`border-b border-line last:border-0 motion-safe:animate-rise-in ${s === "ready" ? "cursor-pointer hover:bg-paper-2" : ""}`}
                      style={{ animationDelay: `${i * 70}ms` }}
                    >
                      <td className="px-5 py-3.5">
                        <span className="block font-semibold text-ink">{c.name}</span>
                        <span className="text-[12px] text-muted">{c.city}</span>
                      </td>
                      <td className="px-3 py-3.5 text-ink-2">{b ? basketLabel(b) : c.basketName}</td>
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-warn-600">{formatPct(impacts[c.id]!.drift, 1)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-ink">{impacts[c.id]!.trades}</td>
                      <td className="px-5 py-3.5 text-right">
                        {s === "idle" && <span className="text-muted">Not prepared</span>}
                        {s === "preparing" && (
                          <span className="inline-flex items-center gap-2 text-ink-2">
                            <Spinner />
                            Preparing…
                          </span>
                        )}
                        {s === "ready" && (
                          <Link to={to} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1.5 font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink motion-safe:animate-rise-in">
                            <Check />
                            Order ready
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="border-t border-line px-5 py-3 text-[13px] text-muted">
              {within} clients still within band
              {failed.length > 0 && ` · could not check ${failed.map((c) => clientById(c.id)?.name ?? c.id).join(", ")}`}
            </p>
          </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <SecondaryButton onClick={() => off[0] && navigate(`/clients/${off[0].id}/rebalance`)} disabled={checking || off.length === 0}>
          Review one by one
        </SecondaryButton>
        <PrimaryButton onClick={prepareAll} disabled={checking || off.length === 0 || running || ready}>
          {ready ? `${off.length} rebalances ready` : running ? "Preparing…" : `Prepare ${off.length} rebalances`}
        </PrimaryButton>
      </div>
    </div>
  );
}

// ---- Scene 10: end card ---------------------------------------------------------------

export function EndCard() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-8 text-center">
      <p className="font-display text-[64px] font-extrabold leading-none tracking-display text-ink motion-safe:animate-rise-in">CORE.</p>
      <p className="mt-6 text-[22px] text-ink-2 motion-safe:animate-rise-in [animation-delay:400ms]">{END_LINE}</p>
    </div>
  );
}
