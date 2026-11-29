import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Breadcrumb, PrimaryButton, SecondaryButton } from "../components/clients/ui.js";
import { prefetchBook } from "../hooks/useBook.js";
import { useCoreAllocation } from "../hooks/useCoreAllocation.js";
import { basketById, basketLabel } from "../lib/baskets.js";
import { CLIENTS, clientById } from "../lib/clients.js";
import { formatPct } from "../lib/format.js";
import { DRIFT, END_LINE, MODEL, V14 } from "./demoData.js";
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

export function ImpactView() {
  const navigate = useNavigate();
  const { prepared } = useDemoState();
  const [checking, setChecking] = useState(true);
  const [status, setStatus] = useState<Status[]>(() => DRIFT.map(() => (prepared ? "ready" : "idle")));
  const [running, setRunning] = useState(false);

  // A short beat while the book is checked against the new model.
  useEffect(() => {
    const t = window.setTimeout(() => setChecking(false), 900);
    return () => window.clearTimeout(t);
  }, []);

  function prepareAll() {
    setRunning(true);
    DRIFT.forEach((_, i) => {
      window.setTimeout(() => setStatus((s) => s.map((v, j) => (j === i ? "preparing" : v))), i * 300);
      window.setTimeout(() => setStatus((s) => s.map((v, j) => (j === i ? "ready" : v))), i * 300 + 650);
    });
    window.setTimeout(
      () => {
        setRunning(false);
        demo.prepare();
      },
      (DRIFT.length - 1) * 300 + 700,
    );
  }

  const ready = status.every((s) => s === "ready");
  const within = CLIENTS.length - DRIFT.length;
  const moves = V14.moves.map((m) => `${m.name} ${m.after >= m.before ? "+" : "−"}${Math.abs(m.after - m.before).toFixed(1)}pp`).join(" · ");

  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
      <Breadcrumb items={[{ label: "Compare & Publish", to: "/reviews/decide" }, { label: "Publish impact" }]} />

      <AiCard className="mt-4 px-6 py-5 motion-safe:animate-rise-in">
        <AiMark label={`${V14.label} · published today`} />
        <h1 className="mt-2 font-display text-[26px] leading-tight text-ink">
          Model {MODEL.next} published · {DRIFT.length} of {CLIENTS.length} clients now off model by more than 1%
        </h1>
        <p className="mt-1.5 text-[13px] text-muted">{moves}. Every client was checked against the new model.</p>
      </AiCard>

      <section className="mt-6 overflow-hidden rounded-xl border border-line bg-paper">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pb-3 pt-5">
          <h2 className="text-lg font-semibold text-ink">Clients to rebalance</h2>
          <p className="text-[13px] text-muted">Drift is the share of the portfolio in the wrong sleeves</p>
        </div>
        {checking ? (
          <div className="flex min-h-[288px] items-center justify-center gap-3 border-t border-line text-[13px] text-ink-2" role="status">
            <Spinner />
            Checking {CLIENTS.length} clients against model {MODEL.next}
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
                {DRIFT.map((d, i) => {
                  const c = clientById(d.clientId)!;
                  const b = basketById(c.basket);
                  const s = status[i]!;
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
                      <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-warn-600">{formatPct(d.drift, 1)}</td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-ink">{d.trades}</td>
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
            </p>
          </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <SecondaryButton onClick={() => navigate(`/clients/${DRIFT[0]!.clientId}/rebalance`)} disabled={checking}>
          Review one by one
        </SecondaryButton>
        <PrimaryButton onClick={prepareAll} disabled={checking || running || ready}>
          {ready ? `${DRIFT.length} rebalances ready` : running ? "Preparing…" : `Prepare ${DRIFT.length} rebalances`}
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
