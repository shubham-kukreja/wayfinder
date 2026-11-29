import { useEffect, useState } from "react";
import { loadModelPreview, type ModelPreview as Preview, type PortfolioDrift } from "../lib/portfolioApi.js";

// What publishing now would do to every model portfolio: equity, debt and gold
// against the portfolio's own figures, on the published model and the draft.

const COLUMNS = [
  { node: "l1.equity", label: "Equity" },
  { node: "l1.debt", label: "Debt" },
  { node: "l1.metals", label: "Gold" },
];

const pct = (v: string) => (100 * Number(v)).toFixed(1);

function Cell({ sheet, published, draft }: { sheet: string; published: PortfolioDrift | undefined; draft: PortfolioDrift }) {
  return (
    <td className="px-3 py-3 align-top tabular-nums">
      <span className="flex items-baseline justify-end gap-2">
        <span className="text-muted">{Number(pct(sheet))}</span>
        <span className="text-ink-2">{published ? pct(published.final) : "–"}</span>
        <span className="text-muted">→</span>
        <span className="font-semibold text-ink">{pct(draft.final)}</span>
      </span>
      {draft.limited && <span className="mt-0.5 block text-right text-[12px] text-warn-600">held at limit; signals said {pct(draft.signals)}</span>}
    </td>
  );
}

/** version changes when a new model is published, so the table is read again. */
export function ModelPreview({ version }: { version: string }) {
  const [state, setState] = useState<{ data: Preview | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    loadModelPreview()
      .then((data) => live && setState({ data, error: null }))
      .catch((e: unknown) => live && setState({ data: null, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, [version]);

  const { data, error } = state;
  const held = data?.data.filter((p) => p.draft.some((d) => d.limited)).length ?? 0;

  return (
    <section className="mt-6 overflow-hidden rounded-lg border border-line bg-paper">
      <div className="px-5 pb-3 pt-5">
        <h2 className="text-lg font-semibold text-ink">Model portfolios if you publish</h2>
        {data && (
          <p className="mt-0.5 text-[13px] text-muted">
            Each cell: the portfolio's own figure, then published → draft, in %. Signals may move a class at most {data.drift_limit} points.{" "}
            {held === 0 ? "No portfolio hits the limit." : `${held} of ${data.data.length} portfolios hit the limit.`}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-1 text-[13px] text-danger-500">
            Could not load the preview: {error}
          </p>
        )}
        {!data && !error && <p className="mt-0.5 text-[13px] text-muted">Working out the portfolios…</p>}
      </div>
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-y border-line text-[12px] text-muted">
                <th className="px-5 py-2.5 text-left font-normal">Portfolio</th>
                {COLUMNS.map((c) => (
                  <th key={c.node} className="px-3 py-2.5 text-right font-normal">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.data.map((p) => (
                <tr key={p.portfolio.key} className="border-b border-line last:border-0">
                  <td className="px-5 py-3 align-top font-semibold text-ink">{p.portfolio.name}</td>
                  {COLUMNS.map((c) => {
                    const draft = p.draft.find((d) => d.node === c.node);
                    return draft ? (
                      <Cell key={c.node} sheet={draft.sheet} draft={draft} published={p.published?.find((d) => d.node === c.node)} />
                    ) : (
                      <td key={c.node} />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
