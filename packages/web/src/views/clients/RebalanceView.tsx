import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Breadcrumb,
  PrimaryButton,
  SecondaryButton,
} from "../../components/clients/ui.js";
import { Preparing } from "../../components/clients/Preparing.js";
import { useBook } from "../../hooks/useBook.js";
import { useInvestmentPlan } from "../../hooks/useInvestmentPlan.js";
import { formatRupees } from "../../lib/backtestFormat.js";
import { clientById, placeOrder } from "../../lib/clients.js";
import { formatPct } from "../../lib/format.js";
import { BAND, offModel, rebalance, type Row } from "../../lib/rebalance.js";
import { segmentColor } from "../../components/AllocationBar.js";

// Rebalance a client back to their model portfolio (lib/rebalance.ts).

export function RebalanceView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const client = clientById(id);
  const one = useMemo(() => (client ? [client] : []), [client]);
  const book = useBook(one, "MAX");
  const plan = useInvestmentPlan(1_00_000, client?.id); // for each sleeve's top-ranked fund
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What was confirmed: recording the order changes the holdings, and with
  // them the live trades.
  const [confirmed, setConfirmed] = useState({ moved: 0, trades: 0 });
  const [preparing, setPreparing] = useState(true);

  const { rows, trades } = useMemo(
    () =>
      !plan.allocation || book.loading
        ? { rows: [], trades: [] }
        : rebalance(plan.lines, book.holdings, (sleeve) => segmentColor(sleeve, plan.allocation ?? undefined)),
    [plan.allocation, plan.lines, book.holdings, book.loading],
  );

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
  const first = client.name.split(" ")[0];
  const moved = trades
    .filter((t) => t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);
  const totalDrift = offModel(rows);
  const loading = book.loading || plan.loading;

  async function confirm() {
    const snapshot = { moved, trades: trades.length };
    setSaving(true);
    setError(null);
    try {
      await placeOrder(client!.id, { kind: "rebalance", lines: trades });
      setConfirmed(snapshot);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8">
      <Breadcrumb
        items={[
          { label: "Clients", to: "/clients" },
          { label: client.name, to: `/clients/${client.id}` },
          { label: "Rebalance" },
        ]}
      />
      <header className="mt-4">
        <h1 className="font-display text-[28px] leading-tight text-ink">
          Rebalance {first} to the model
        </h1>
        <p className="mt-1 max-w-3xl text-[13px] text-muted">
          Sleeves more than {formatPct(BAND, 0)} of the portfolio away from the
          model portfolio{plan.portfolio ? ` (${plan.portfolio.name})` : ""} are traded back. Sells and buys net to zero, so no new money is
          needed
        </p>
      </header>

      {done ? (
        <section className="mt-8 rounded-xl border border-line bg-paper px-6 py-12 text-center">
          <h2 className="text-[22px] font-semibold tabular-nums text-ink">
            {formatRupees(confirmed.moved)} moved for {first}
          </h2>
          <p className="mt-2 text-[13px] text-muted">
            {confirmed.trades} trades, now in {first}'s holdings and activity
          </p>
          <div className="mt-6 flex justify-center">
            <PrimaryButton onClick={() => navigate(`/clients/${client.id}`)}>
              Back to {first}
            </PrimaryButton>
          </div>
        </section>
      ) : (
        <>
          {plan.error && (
            <p role="alert" className="mt-6 text-[13px] text-danger-500">
              Failed to load the model portfolio: {plan.error}
            </p>
          )}
          <dl className="mt-6 grid grid-cols-1 rounded-xl border border-line sm:grid-cols-3 sm:divide-x sm:divide-line">
            <Fig
              label="Off the model"
              value={loading ? "…" : formatPct(totalDrift, 1)}
              note="Share of the portfolio in the wrong sleeves"
            />
            <Fig
              label="To move"
              value={loading ? "…" : formatRupees(moved)}
              note={`${trades.filter((t) => t.amount < 0).length} sells, ${trades.filter((t) => t.amount > 0).length} buys`}
            />
            <Fig
              label="Portfolio"
              value={
                loading
                  ? "…"
                  : formatRupees(
                      Math.round(
                        book.holdings.reduce((s, h) => s + h.value, 0),
                      ),
                    )
              }
              note="At the latest NAVs"
            />
          </dl>

          {preparing ? (
            <Preparing
              client={client.id}
              className="mt-6"
              lines={[
                `Valuing ${first}'s holdings`,
                "Comparing with the model",
                "Working out the trades",
              ]}
              onDone={() => setPreparing(false)}
            />
          ) : (
            <section className="mt-6 overflow-x-auto rounded-xl border border-line bg-paper animate-rise-in">
              <table className="w-full min-w-[760px] text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[12px] text-muted">
                    <th className="px-5 py-2.5 font-normal">Sleeve</th>
                    <th className="px-3 py-2.5 text-right font-normal">Now</th>
                    <th className="px-3 py-2.5 text-right font-normal">
                      Model
                    </th>
                    <th className="px-3 py-2.5 text-right font-normal">
                      Drift
                    </th>
                    <th className="px-5 py-2.5 text-right font-normal">
                      Trade
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-muted">
                        Comparing holdings with the model…
                      </td>
                    </tr>
                  )}
                  {rows.map((r) => (
                    <RowView key={r.sleeve} row={r} />
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <SecondaryButton onClick={() => navigate(`/clients/${client.id}`)}>
              Cancel
            </SecondaryButton>
            {error && <p role="alert" className="ml-auto text-[13px] text-danger-500">{error}</p>}
            <PrimaryButton
              disabled={saving || preparing || loading || trades.length === 0}
              onClick={confirm}
            >
              {trades.length === 0 && !loading
                ? "Already within the band"
                : "Confirm rebalance"}
            </PrimaryButton>
          </div>
        </>
      )}
    </div>
  );
}

function RowView({ row }: { row: Row }) {
  const net = row.trades.reduce((s, t) => s + t.amount, 0);
  return (
    <>
      <tr className="border-b border-line">
        <td className="px-5 py-3">
          <span className="flex items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 shrink-0"
              style={{ backgroundColor: row.color }}
              aria-hidden="true"
            />
            <span className="text-ink">{row.label}</span>
          </span>
        </td>
        <td className="px-3 py-3 text-right tabular-nums text-ink">
          {formatPct(row.nowShare, 1)}
          <span className="block text-[12px] text-muted">
            {formatRupees(Math.round(row.now))}
          </span>
        </td>
        <td className="px-3 py-3 text-right tabular-nums text-ink-2">
          {formatPct(row.model, 1)}
        </td>
        <td
          className={`px-3 py-3 text-right tabular-nums ${Math.abs(row.drift) < BAND ? "text-muted" : "text-ink"}`}
        >
          {row.drift >= 0 ? "+" : "−"}
          {formatPct(Math.abs(row.drift), 1)}
        </td>
        <td className="px-5 py-3 text-right tabular-nums">
          {row.trades.length === 0 ? (
            <span className="text-muted">Within band</span>
          ) : (
            <span
              className={net < 0 ? "text-ink" : "font-semibold text-brand-800"}
            >
              {net < 0 ? "Sell" : "Buy"} {formatRupees(Math.abs(net))}
            </span>
          )}
        </td>
      </tr>
      {row.trades.map((t) => (
        <tr
          key={t.schemeCode}
          className="border-b border-line bg-paper-2/50 text-[12px]"
        >
          <td className="py-2 pl-10 pr-3 text-ink-2" colSpan={4}>
            {t.schemeName}
          </td>
          <td className="px-5 py-2 text-right tabular-nums text-ink-2">
            {t.amount < 0 ? "Sell" : "Buy"} {formatRupees(Math.abs(t.amount))}
          </td>
        </tr>
      ))}
    </>
  );
}

function Fig({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="border-line px-5 py-4 [&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-t-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 text-[22px] font-semibold tabular-nums text-ink">
        {value}
      </dd>
      <dd className="mt-1 text-[12px] text-muted">{note}</dd>
    </div>
  );
}
