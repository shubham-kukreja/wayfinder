import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { FundScoreStatus } from "../../lib/coreApi.js";
import { BookmarkIcon } from "../funds/fundIcons.js";

// The ranked list shared by Fund Rankings and Stock Rankings: one quiet row
// per item (rank, name, one line of context, a score bar and the score),
// grouped into Shortlist / Below cutoff / Filtered out. Everything else
// lives one click away (the fund page, or the stock's expanded row).

export interface RankedItem {
  id: string;
  name: string;
  /** One muted line under the name. */
  line: ReactNode;
  score: number | null;
  status: FundScoreStatus;
  /** Why it is filtered out, shown instead of the rank. */
  note?: string;
  /** A small pill after the name (e.g. "New"), with its hover text. */
  tag?: string;
  tagTitle?: string;
  to?: string;
  /** Shown under the row when it is opened (rows without `to`). */
  detail?: ReactNode;
}

const SECTIONS: Array<{ status: FundScoreStatus; label: string; hint: string }> = [
  { status: "shortlist", label: "Shortlist", hint: "Score at or above the cutoff, every check passed" },
  { status: "below_cutoff", label: "Below cutoff", hint: "Every check passed, score below the cutoff" },
  { status: "filtered_out", label: "Filtered out", hint: "Failed a hard filter, whatever the score" },
];

/** Whole numbers, except where rounding would lift a score to the cutoff (74.6 is not 75). */
export function formatScore(score: number | null, cutoff: number): string {
  if (score == null) return "–";
  const r = Math.round(score);
  return r >= cutoff && score < cutoff ? score.toFixed(1) : r.toString();
}

export function ScoreBar({ score, cutoff }: { score: number | null; cutoff: number }) {
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
      {score != null && (
        <div className={`h-full rounded-full ${score >= cutoff ? "bg-brand-800" : "bg-ink-2/40"}`} style={{ width: `${Math.max(2, score)}%` }} />
      )}
    </div>
  );
}

function Row({
  item,
  rank,
  cutoff,
  saved,
  onToggleSaved,
}: {
  item: RankedItem;
  rank: number | null;
  cutoff: number;
  saved?: boolean;
  onToggleSaved?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const muted = item.status === "filtered_out";
  const body = (
    <>
      <span className={`w-7 shrink-0 text-right text-[13px] tabular-nums ${rank == null ? "text-muted" : "text-ink-2"}`}>{rank ?? "–"}</span>
      <span className="min-w-0 flex-1">
        <span className={`flex items-center text-[15px] font-medium ${muted ? "text-ink-2" : "text-ink"}`}>
          <span className="truncate">{item.name}</span>
          {item.tag && (
            <span
              className="ml-2 inline-flex shrink-0 items-center rounded-full bg-paper-2 px-1.5 py-px text-[10px] font-semibold uppercase tracking-eyebrow text-ink-2"
              title={item.tagTitle}
            >
              {item.tag}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-[13px] text-muted">{item.note ? <span className="text-danger-500">{item.note}</span> : item.line}</span>
      </span>
      <span className="hidden w-28 shrink-0 sm:block">
        <ScoreBar score={item.score} cutoff={cutoff} />
      </span>
      <span className={`w-10 shrink-0 text-right text-[20px] font-semibold tabular-nums ${muted ? "text-ink-2" : "text-ink"}`}>
        {formatScore(item.score, cutoff)}
      </span>
    </>
  );
  const rowClass = "flex flex-1 items-center gap-4 py-3.5 pl-2 pr-1 text-left";
  return (
    <li className="group border-b border-line last:border-b-0">
      <div className="flex items-center rounded-lg transition-colors duration-100 ease-in hover:bg-paper-2">
        {item.to ? (
          <Link to={item.to} className={rowClass}>
            {body}
          </Link>
        ) : (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={rowClass}>
            {body}
          </button>
        )}
        {onToggleSaved && (
          <button
            type="button"
            onClick={() => onToggleSaved(item.id)}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${item.name} from saved` : `Save ${item.name}`}
            className={`mr-2 p-1 ${saved ? "text-ink" : "text-transparent group-hover:text-muted hover:!text-ink focus:text-muted"}`}
          >
            <BookmarkIcon filled={!!saved} />
          </button>
        )}
      </div>
      {open && item.detail && <div className="pb-5 pl-[52px] pr-4 pt-1">{item.detail}</div>}
    </li>
  );
}

export function RankedList({
  items,
  cutoff,
  saved,
  onToggleSaved,
  empty = "Nothing to show.",
}: {
  items: RankedItem[];
  cutoff: number;
  saved?: Set<string>;
  onToggleSaved?: (id: string) => void;
  empty?: string;
}) {
  const byScore = (a: RankedItem, b: RankedItem) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name);
  // Rank counts only what passes the filters: the shortlist, then the rest.
  let n = 0;
  const sections = SECTIONS.map((s) => {
    const list = items.filter((i) => i.status === s.status).sort(byScore);
    const ranks = list.map(() => (s.status === "filtered_out" ? null : ++n));
    return { ...s, list, ranks };
  }).filter((s) => s.list.length > 0);
  const unscored = items.filter((i) => i.status === "incomplete").length;

  if (sections.length === 0) return <p className="py-16 text-center text-sm text-muted">{empty}</p>;
  return (
    <div>
      {sections.map((s) => (
        <section key={s.status} className="mt-8 first:mt-0">
          <h2 className="mb-1 flex items-baseline gap-2 px-2 text-[12px] font-semibold uppercase tracking-eyebrow text-muted" title={s.hint}>
            {s.label} <span className="font-normal tabular-nums">{s.list.length}</span>
          </h2>
          <ul>
            {s.list.map((item, i) => (
              <Row key={item.id} item={item} rank={s.ranks[i] ?? null} cutoff={cutoff} saved={saved?.has(item.id)} onToggleSaved={onToggleSaved} />
            ))}
          </ul>
        </section>
      ))}
      {unscored > 0 && <p className="mt-8 px-2 text-[13px] text-muted">{unscored} more not scored: not enough history or data.</p>}
    </div>
  );
}

/** Category picker, view switch and search: the one row of controls above a ranked list. */
export function RankingControls<V extends string>({
  options,
  value,
  onChange,
  views,
  view,
  onView,
  query,
  onQuery,
  searchLabel,
  extra,
}: {
  options: Array<{ key: string; name: string; count?: number }>;
  value: string;
  onChange: (key: string) => void;
  views: ReadonlyArray<{ id: V; label: string }>;
  view: V;
  onView: (v: V) => void;
  query: string;
  onQuery: (q: string) => void;
  searchLabel: string;
  /** Shown before the search box (the layout toggle). */
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="relative">
        <span className="sr-only">Category</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 cursor-pointer appearance-none rounded-lg border border-line bg-paper pl-3.5 pr-9 text-[14px] font-semibold text-ink outline-none hover:border-ink-2 focus:border-ink"
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.name}
              {o.count != null ? ` (${o.count})` : ""}
            </option>
          ))}
        </select>
        <svg className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </label>
      <div className="flex h-10 items-center rounded-lg bg-paper-2 p-1" role="tablist">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => onView(v.id)}
            className={`h-8 rounded-md px-3 text-[13px] font-semibold transition-colors duration-100 ease-in ${
              view === v.id ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>
      {extra}
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={searchLabel}
        aria-label={searchLabel}
        className="ml-auto h-10 w-full rounded-lg border border-line bg-paper px-3.5 text-[14px] text-ink outline-none placeholder:text-muted focus:border-ink sm:w-64"
      />
    </div>
  );
}
