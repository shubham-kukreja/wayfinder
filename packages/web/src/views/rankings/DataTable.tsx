import { useMemo, useState, type ReactNode } from "react";
import type { FundScoreStatus } from "../../lib/coreApi.js";
import { SortIcon } from "../funds/fundIcons.js";

// The table view of a ranking: every data point in one sortable grid, kept
// quiet. No cell borders or heat tiles; light group headings, a sticky name
// column, right-aligned figures, and emphasis only where a figure is strong.

export type ColumnKind = "score" | "percentile" | "number" | "text";

export interface DataColumn<T> {
  key: string;
  group: string;
  label: string;
  title?: string;
  value: (row: T) => number | null | undefined;
  render?: (row: T) => ReactNode;
  kind?: ColumnKind;
  /** Lower is better: sorting by this column starts ascending. */
  ascending?: boolean;
  cellTitle?: (row: T) => string | undefined;
}

const STATUS_DOT: Record<FundScoreStatus, string> = {
  shortlist: "bg-brand-800",
  below_cutoff: "bg-ink-2/30",
  filtered_out: "bg-danger-500",
  incomplete: "bg-line",
};
const STATUS_TEXT: Record<FundScoreStatus, string> = {
  shortlist: "Shortlist",
  below_cutoff: "Below cutoff",
  filtered_out: "Filtered out",
  incomplete: "Not scored",
};

export function StatusDot({ status, title }: { status: FundScoreStatus; title?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] text-ink-2" title={title}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {STATUS_TEXT[status]}
    </span>
  );
}

function pctClass(v: number | null | undefined): string {
  if (v == null) return "text-muted";
  if (v >= 75) return "font-semibold text-brand-800";
  if (v < 25) return "text-muted";
  return "text-ink";
}

function Cell<T>({ col, row }: { col: DataColumn<T>; row: T }) {
  const v = col.value(row);
  const content = col.render ? col.render(row) : v == null ? "–" : v.toString();
  switch (col.kind) {
    case "score":
      return (
        <span className="inline-flex items-center justify-end gap-2">
          <span className="h-1 w-8 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
            {v != null && <span className="block h-full rounded-full bg-ink" style={{ width: `${Math.max(3, v)}%` }} />}
          </span>
          <span className="w-7 text-right font-semibold text-ink">{content}</span>
        </span>
      );
    case "percentile":
      return <span className={pctClass(v)}>{content}</span>;
    default:
      return <span className={v == null ? "text-muted" : "text-ink-2"}>{content}</span>;
  }
}

export function DataTable<T>({
  rows,
  rowKey,
  name,
  nameLabel,
  columns,
  onRowClick,
  defaultSort,
}: {
  rows: T[];
  rowKey: (row: T) => string;
  /** The sticky first column. */
  name: (row: T) => ReactNode;
  nameLabel: string;
  columns: DataColumn<T>[];
  onRowClick?: (row: T) => void;
  defaultSort: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: defaultSort, dir: "asc" });
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    return [...rows].sort((a, b) => {
      const va = col.value(a);
      const vb = col.value(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1; // missing values always last
      if (vb == null) return -1;
      return sort.dir === "asc" ? va - vb : vb - va;
    });
  }, [rows, columns, sort]);

  const toggle = (c: DataColumn<T>) =>
    setSort((s) =>
      s.key === c.key ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: c.ascending ? "asc" : "desc" },
    );

  // Consecutive columns of a group share one heading.
  const groups: Array<{ name: string; span: number }> = [];
  for (const c of columns) {
    const last = groups[groups.length - 1];
    if (last && last.name === c.group) last.span++;
    else groups.push({ name: c.group, span: 1 });
  }
  const groupStart = new Set<string>();
  columns.forEach((c, i) => {
    if (i > 0 && columns[i - 1]!.group !== c.group) groupStart.add(c.key);
  });
  const pad = (key: string) => (groupStart.has(key) ? "pl-6" : "pl-3");

  return (
    <div className="max-h-[calc(100vh-240px)] min-h-[320px] overflow-auto rounded-xl border border-line bg-paper">
      <table className="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
        <thead className="sticky top-0 z-20 bg-paper">
          <tr>
            <th rowSpan={2} className="sticky left-0 z-30 min-w-[200px] border-b border-line bg-paper px-4 pb-2 pt-3 text-left align-bottom text-[11px] font-semibold uppercase tracking-eyebrow text-muted">
              {nameLabel}
            </th>
            {groups.map((g, i) => (
              <th key={`${g.name}-${i}`} colSpan={g.span} className={`bg-paper pr-3 pt-3 text-left text-[12px] font-semibold text-ink ${i > 0 ? "pl-6" : "pl-3"}`}>
                <span className="block border-b border-line pb-1">{g.name}</span>
              </th>
            ))}
          </tr>
          <tr>
            {columns.map((c) => {
              const active = sort.key === c.key;
              return (
                <th key={c.key} className={`border-b border-line bg-paper pb-2 pr-3 pt-1.5 text-right font-normal ${pad(c.key)}`}>
                  <button
                    type="button"
                    onClick={() => toggle(c)}
                    title={c.title}
                    className={`inline-flex items-center whitespace-nowrap text-[11px] font-semibold uppercase tracking-eyebrow transition-colors duration-100 ease-in ${
                      active ? "text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    {c.label}
                    <SortIcon dir={active ? sort.dir : null} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={`group ${onRowClick ? "cursor-pointer" : ""}`}
            >
              <td className="sticky left-0 z-10 border-b border-line bg-paper px-4 py-2.5 group-hover:bg-paper-2">{name(r)}</td>
              {columns.map((c) => (
                <td
                  key={c.key}
                  title={c.cellTitle?.(r)}
                  className={`whitespace-nowrap border-b border-line py-2.5 pr-3 text-right group-hover:bg-paper-2 ${pad(c.key)}`}
                >
                  <Cell col={c} row={r} />
                </td>
              ))}
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length + 1} className="px-5 py-12 text-center text-sm text-muted">
                Nothing to show.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Table (the default) or list, remembered per page in this browser. */
export type Layout = "list" | "table";

export function useLayout(page: string): [Layout, (l: Layout) => void] {
  // A new key, so a list choice saved before the table became the default
  // does not hold anyone on the list.
  const storageKey = `core.${page}.view`;
  const [layout, setLayout] = useState<Layout>(() => {
    try {
      return localStorage.getItem(storageKey) === "list" ? "list" : "table";
    } catch {
      return "table";
    }
  });
  const set = (l: Layout) => {
    setLayout(l);
    try {
      localStorage.setItem(storageKey, l);
    } catch {
      // Blocked storage: the choice lasts for this visit.
    }
  };
  return [layout, set];
}

export function LayoutToggle({ value, onChange }: { value: Layout; onChange: (l: Layout) => void }) {
  const btn = (l: Layout, label: string, icon: ReactNode) => (
    <button
      type="button"
      role="tab"
      aria-selected={value === l}
      aria-label={label}
      title={label}
      onClick={() => onChange(l)}
      className={`flex h-8 w-9 items-center justify-center rounded-md transition-colors duration-100 ease-in ${
        value === l ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink"
      }`}
    >
      {icon}
    </button>
  );
  return (
    <div className="flex h-10 items-center rounded-lg bg-paper-2 p-1" role="tablist" aria-label="Layout">
      {btn(
        "list",
        "List",
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
          <path d="M2.5 4h11M2.5 8h11M2.5 12h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>,
      )}
      {btn(
        "table",
        "Table: every data point",
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
          <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M2 6.5h12M6 6.5v7M10 6.5v7" stroke="currentColor" strokeWidth="1.3" />
        </svg>,
      )}
    </div>
  );
}

/** Rank among items that pass the filters (shortlist first), as the list shows it. */
export function passingRanks<T>(rows: T[], status: (r: T) => FundScoreStatus, score: (r: T) => number | null, id: (r: T) => string) {
  const order: FundScoreStatus[] = ["shortlist", "below_cutoff"];
  const m = new Map<string, number>();
  let n = 0;
  for (const st of order) {
    rows
      .filter((r) => status(r) === st)
      .sort((a, b) => (score(b) ?? -1) - (score(a) ?? -1))
      .forEach((r) => m.set(id(r), ++n));
  }
  return m;
}
