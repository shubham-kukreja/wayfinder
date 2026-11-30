import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatRupeesCompact } from "../lib/backtestFormat.js";
import type { Client } from "../lib/clients.js";
import { SUMMARY, type ClientSummaryData } from "./demoData.js";
import { writtenSummaries } from "./demoStore.js";
import { HoverPopover, showToast, useReveal } from "./ui.js";

// The client's Summary tab (demo): CORE's paragraph on who they are and what
// matters now, the next few things coming up, and their tasks by status.

const ICON = "h-4 w-4 shrink-0";
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const Spark = () => (
  <svg viewBox="0 0 12 12" className="h-4 w-4 text-indigo" aria-hidden="true">
    <path d="M6 0.5 7.3 4.7 11.5 6 7.3 7.3 6 11.5 4.7 7.3 0.5 6 4.7 4.7Z" fill="currentColor" />
  </svg>
);
const Calendar = () => (
  <svg viewBox="0 0 16 16" className={ICON} aria-hidden="true" {...stroke}>
    <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
  </svg>
);
const Folder = () => (
  <svg viewBox="0 0 16 16" className={ICON} aria-hidden="true" {...stroke}>
    <path d="M2 4.5a1 1 0 0 1 1-1h3l1.5 1.5H13a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
  </svg>
);
const Video = () => (
  <svg viewBox="0 0 16 16" className={ICON} aria-hidden="true" {...stroke}>
    <rect x="1.5" y="4" width="9" height="8" rx="1.5" />
    <path d="M10.5 7l4-2v6l-4-2" />
  </svg>
);
const Warn = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={`${ICON} ${className}`} aria-hidden="true" {...stroke}>
    <path d="M8 2.2 14.5 13.5h-13z" />
    <path d="M8 6.5v3M8 11.6v.1" />
  </svg>
);
const Due = () => (
  <svg viewBox="0 0 16 16" className={`${ICON} text-indigo`} aria-hidden="true" {...stroke}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.5 8h5M8.5 6l2 2-2 2" />
  </svg>
);
const Tick = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={`${ICON} ${className}`} aria-hidden="true" {...stroke}>
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
);
const DoneIcon = () => (
  <svg viewBox="0 0 16 16" className={`${ICON} text-brand-800`} aria-hidden="true" {...stroke}>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.5 8.2l1.8 1.8 3.4-3.6" />
  </svg>
);

export function hasSummary(clientId: string | undefined): boolean {
  return !!clientId && !!SUMMARY[clientId];
}

export function ClientSummary({ client }: { client: Client }) {
  const data = SUMMARY[client.id];
  if (!data) return null;
  return (
    <div className="mt-8">
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Paragraph clientId={client.id} data={data} />
        <SideCard client={client} data={data} />
      </div>
      <div className="mt-10 border-t border-line pt-8">
        <h2 className="text-[17px] font-semibold text-ink">Tasks</h2>
        <Tasks data={data} />
      </div>
    </div>
  );
}

// A highlighter pen: a translucent yellow band behind the words, drawn left
// to right once the paragraph has streamed in.
const MARKER = "linear-gradient(transparent 14%, rgba(255, 221, 87, 0.55) 14%, rgba(255, 221, 87, 0.55) 90%, transparent 90%)";
const markerStyle = (drawn: boolean) => ({
  backgroundImage: MARKER,
  backgroundRepeat: "no-repeat",
  backgroundSize: drawn ? "100% 100%" : "0% 100%",
  transition: "background-size 650ms cubic-bezier(0.4, 0, 0.2, 1)",
  WebkitBoxDecorationBreak: "clone" as const,
  boxDecorationBreak: "clone" as const,
});

function Paragraph({ clientId, data }: { clientId: string; data: ClientSummaryData }) {
  const total = data.parts.reduce((s, p) => s + p.text.length, 0);
  const [first] = useState(() => !writtenSummaries.has(clientId));
  useEffect(() => {
    writtenSummaries.add(clientId);
  }, [clientId]);
  const shown = useReveal(total, 1200, first);
  const [drawn, setDrawn] = useState(!first);
  useEffect(() => {
    if (shown < total) return;
    const t = window.setTimeout(() => setDrawn(true), 250);
    return () => window.clearTimeout(t);
  }, [shown, total]);
  let left = shown;
  return (
    <section className="min-w-0">
      <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink">
        <Spark />
        Summary
      </h2>
      <p className="mt-4 min-h-[132px] text-[19px] leading-[1.7] text-ink">
        {data.parts.map((p, i) => {
          const n = Math.max(0, Math.min(p.text.length, left));
          left -= p.text.length;
          if (n === 0) return null;
          const text = p.text.slice(0, n);
          if (!p.source || n < p.text.length) return <span key={i}>{text}</span>;
          const trigger = p.highlight ? (
            <span className="rounded-sm px-0.5 underline decoration-ink/40 decoration-1 underline-offset-[5px] hover:decoration-ink" style={markerStyle(drawn)}>
              {text}
            </span>
          ) : (
            <span className="underline decoration-ink/40 decoration-1 underline-offset-[5px] hover:decoration-ink">{text}</span>
          );
          return (
            <HoverPopover key={i} underline={false} trigger={trigger}>
              <span className="block text-[11px] font-bold uppercase tracking-eyebrow text-muted">Source</span>
              <span className="mt-1 block font-semibold text-ink">{p.source.label}</span>
              <span className="mt-1 block">{p.source.detail}</span>
            </HoverPopover>
          );
        })}
        {shown >= total && (
          <Link
            to={`/clients/${clientId}/invest`}
            className={`ml-2 whitespace-nowrap rounded-sm px-0.5 text-[17px] font-semibold text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink ${first ? "motion-safe:animate-rise-in" : ""}`}
            style={markerStyle(drawn)}
          >
            Invest ₹25L for Kabir →
          </Link>
        )}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-2 text-[14px]">
        <span className="inline-flex h-9 items-center gap-2 rounded-md bg-paper-2 px-3 text-ink-2">
          <Calendar />
          {data.meetings} meetings
        </span>
        <span className="inline-flex h-9 items-center gap-2 rounded-md bg-paper-2 px-3 text-ink-2">
          <Folder />
          {data.documents} documents
        </span>
        <span className="ml-1 text-muted">· {data.updated}</span>
      </div>
    </section>
  );
}

/** A quiet text action: the row reads first, the action is there when wanted. */
function ActionLink({ children, onClick, to }: { children: ReactNode; onClick?: () => void; to?: string }) {
  const cls = "shrink-0 text-[13px] font-semibold text-ink-2 transition-colors duration-150 ease-out hover:text-ink";
  return to ? (
    <Link to={to} className={cls}>
      {children} →
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children} →
    </button>
  );
}

function SideCard({ client, data }: { client: Client; data: ClientSummaryData }) {
  return (
    <aside className="border-x border-line bg-paper px-5 py-4">
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-[12px] text-muted">{data.income.label}</dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">{data.income.value}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-muted">Net worth</dt>
          <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">{formatRupeesCompact(client.netWorth)}</dd>
        </div>
      </dl>
      <p className="mt-5 text-[12px] text-muted">Coming up</p>
      <ul className="mt-1">
        {data.events.map((e) => (
          <li key={e.title} className="flex items-center gap-3 py-2.5">
            <span className="flex w-5 shrink-0 justify-center">
              {e.kind === "meeting" && (
                <span className="text-indigo">
                  <Video />
                </span>
              )}
              {e.kind === "date" && (
                <span className="text-center text-[10px] font-bold leading-none text-danger-500">
                  {e.month}
                  <span className="block text-[13px] text-ink">{e.day}</span>
                </span>
              )}
              {e.kind === "alert" && <Warn className="text-warn-600" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] text-ink">{e.title}</span>
              <span className="block truncate text-[12px] text-muted">{e.kind === "alert" ? e.detail : e.when}</span>
            </span>
            {e.kind === "alert" ? (
              <ActionLink to={e.to}>{e.action}</ActionLink>
            ) : (
              <ActionLink onClick={() => showToast(e.toast)}>{e.action}</ActionLink>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Column({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-paper-2 p-2">
      <p className="flex items-center gap-2 px-2 pb-2 pt-1 text-[13px] font-semibold text-ink-2">
        {icon}
        {title}
      </p>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

const CARD = "rounded-lg border border-line bg-paper px-3.5 py-3 text-[14px] leading-snug";

function Tasks({ data }: { data: ClientSummaryData }) {
  return (
    <div className="mt-4 grid grid-cols-1 items-start gap-4 md:grid-cols-3">
      <Column icon={<Warn className="text-warn-600" />} title="Overdue">
        {data.tasks.overdue.map((t) => (
          <li key={t} className={`${CARD} flex gap-2.5 text-ink`}>
            <Warn className="mt-0.5 text-warn-600" />
            {t}
          </li>
        ))}
      </Column>
      <Column icon={<Due />} title="Due soon">
        {data.tasks.soon.map((t) => (
          <li key={t.text} className={`${CARD} text-ink`}>
            {t.to ? (
              <Link to={t.to} className="hover:underline hover:decoration-line hover:underline-offset-4">
                {t.text}
              </Link>
            ) : (
              t.text
            )}
          </li>
        ))}
      </Column>
      <Column icon={<DoneIcon />} title="Done">
        {data.tasks.done.map((t) => (
          <li key={t} className={`${CARD} flex gap-2.5 text-muted`}>
            <Tick className="mt-0.5 text-muted" />
            {t}
          </li>
        ))}
      </Column>
    </div>
  );
}
