import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { demo, useDemo } from "./demoStore.js";

// The demo's shared pieces. Anything CORE wrote for the viewer (a brief, a
// reason, a trace) gets one treatment, defined here and nowhere else: a faint
// lilac tint, a lilac hairline and a small "CORE" marker.

/** The tint and hairline for AI-written surfaces. */
export const AI_SURFACE = "border border-lilac bg-[#F7F8FF]";

/** The small "CORE" marker that heads AI-written content. */
export function AiMark({ label, className = "" }: { label?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-eyebrow text-indigo ${className}`}>
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden="true">
        <path d="M6 0.5 7.3 4.7 11.5 6 7.3 7.3 6 11.5 4.7 7.3 0.5 6 4.7 4.7Z" fill="currentColor" />
      </svg>
      CORE
      {label && <span className="font-semibold normal-case tracking-normal text-muted">· {label}</span>}
    </span>
  );
}

/** A card with the AI treatment. */
export function AiCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl ${AI_SURFACE} ${className}`}>{children}</div>;
}

/**
 * Hover (or tap) to open a small panel under the trigger. The trigger keeps
 * its own text; `underline` adds the dotted rule that says "there is more".
 */
export function HoverPopover({
  trigger,
  children,
  align = "left",
  width = 300,
  underline = true,
  ai = true,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  width?: number;
  underline?: boolean;
  ai?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const show = () => {
    window.clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 140);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <span className="relative inline-block" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onFocus={show}
        onBlur={hide}
        aria-expanded={open}
        className={`text-left ${underline ? "underline decoration-muted decoration-dotted underline-offset-4 hover:decoration-ink" : ""}`}
      >
        {trigger}
      </button>
      {open && (
        <span
          role="tooltip"
          // Liquid glass: a translucent white pane that blurs and brightens
          // what sits behind it, a bright inner rim and a soft drop shadow.
          className={`absolute top-full z-40 mt-2 block rounded-[14px] border border-white/60 bg-white/55 p-3.5 text-left text-[13px] font-normal normal-case leading-snug tracking-normal text-ink-2 backdrop-blur-xl backdrop-saturate-150 motion-safe:animate-rise-in ${
            align === "right" ? "right-0" : "left-0"
          }`}
          style={{
            width,
            boxShadow:
              "0 12px 32px -8px rgba(10,10,10,0.18), 0 2px 6px rgba(10,10,10,0.06), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(255,255,255,0.35)",
          }}
        >
          {children}
        </span>
      )}
    </span>
  );
}

/** A small link to where a statement came from. */
export function SourceChip({ label, to, href }: { label: string; to?: string; href?: string }) {
  const cls = "ml-1.5 inline-flex items-center whitespace-nowrap rounded bg-paper px-1.5 py-0.5 align-baseline text-[11px] font-semibold text-ink-2 ring-1 ring-inset ring-line transition-colors duration-150 ease-out hover:text-ink hover:ring-ink";
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {label} ↗
      </a>
    );
  return (
    <Link to={to ?? "#"} className={cls}>
      {label} ↗
    </Link>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-ink ${className}`} aria-hidden="true" />;
}

export function Check({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 text-brand-800 ${className}`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5l3.2 3L13 4.5" />
    </svg>
  );
}

/** Lines that appear one at a time, each spinner → ✓, then `onDone`. Waits on the last line while `hold` is true. */
export function AgentTrace({ title, lines, per = 450, hold = false, onDone, className = "" }: { title: string; lines: string[]; per?: number; hold?: boolean; onDone: () => void; className?: string }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at >= lines.length - 1) return;
    const t = window.setTimeout(() => setAt((i) => i + 1), per);
    return () => window.clearTimeout(t);
  }, [at, lines.length, per]);
  useEffect(() => {
    if (at < lines.length - 1 || hold) return;
    const t = window.setTimeout(() => {
      setAt(lines.length);
      window.setTimeout(onDone, 260);
    }, per);
    return () => window.clearTimeout(t);
  }, [at, hold]);
  return (
    <AiCard className={`px-6 py-5 ${className}`}>
      <div role="status" aria-live="polite">
        <AiMark />
        <h2 className="mt-1.5 text-[15px] font-semibold text-ink">{title}</h2>
        <ol className="mt-3 space-y-2">
          {lines.slice(0, at + 1).map((l, i) => (
            <li key={l} className="flex items-center gap-2.5 text-[13px] text-ink-2 motion-safe:animate-rise-in">
              <span className="flex h-4 w-4 items-center justify-center">{i < at ? <Check /> : <Spinner />}</span>
              {l}
            </li>
          ))}
        </ol>
      </div>
    </AiCard>
  );
}

/** The trace, folded to one line once it is done. */
export function ShowWork({ title, lines, className = "" }: { title: string; lines: string[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <AiCard className={`px-5 py-3 ${className}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <AiMark />
        <span className="flex-1 text-[13px] text-ink-2">
          {title} in {lines.length} steps
        </span>
        <span className="text-[13px] font-semibold text-ink">{open ? "Hide work" : "Show work"}</span>
      </button>
      {open && (
        <ol className="mt-3 space-y-2 border-t border-lilac pt-3">
          {lines.map((l) => (
            <li key={l} className="flex items-center gap-2.5 text-[13px] text-ink-2">
              <Check />
              {l}
            </li>
          ))}
        </ol>
      )}
    </AiCard>
  );
}

/** Reveals `total` characters over `ms`, for text that streams in. */
export function useReveal(total: number, ms: number, enabled: boolean): number {
  const [n, setN] = useState(enabled ? 0 : total);
  useEffect(() => {
    if (!enabled) {
      setN(total);
      return;
    }
    let raf = 0;
    const start = performance.now() + 250;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - start) / ms));
      setN(Math.round(p * total));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [total, ms, enabled]);
  return n;
}

// ---- toasts -----------------------------------------------------------------------

interface Toast {
  id: number;
  text: string;
  link?: { label: string; to: string };
}
let toasts: Toast[] = [];
const toastListeners = new Set<(t: Toast[]) => void>();
const emit = () => toastListeners.forEach((l) => l(toasts));

export function showToast(text: string, link?: Toast["link"]) {
  const t = { id: Date.now() + Math.random(), text, link };
  toasts = [...toasts, t];
  emit();
  window.setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emit();
  }, 3800);
}

function ToastHost() {
  const [list, setList] = useState<Toast[]>(toasts);
  useEffect(() => {
    toastListeners.add(setList);
    return () => {
      toastListeners.delete(setList);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="pointer-events-auto flex items-center gap-4 rounded-md bg-ink px-4 py-2.5 text-[13px] text-paper shadow-xl motion-safe:animate-rise-in">
          <span>{t.text}</span>
          {t.link && (
            <Link to={t.link.to} className="font-semibold underline decoration-paper/40 underline-offset-4 hover:decoration-paper">
              {t.link.label} →
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * Toasts, and the controls for recording: Alt+Shift+R resets the demo to its
 * start and opens the dashboard; Alt+Shift+D toggles demo mode. The faint dot
 * in the bottom-right corner also resets.
 */
export function DemoChrome() {
  const on = useDemo();
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey) return;
      if (e.code === "KeyR" && demo.get().on) {
        e.preventDefault();
        demo.reset();
        navigate("/clients");
        showToast("Demo reset");
      } else if (e.code === "KeyD") {
        e.preventDefault();
        demo.setOn(!demo.get().on);
        showToast(demo.get().on ? "Demo mode on" : "Demo mode off");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
  return (
    <>
      <ToastHost />
      {on && (
        <button
          type="button"
          title="Reset demo (Alt+Shift+R)"
          aria-label="Reset demo"
          onClick={() => {
            demo.reset();
            navigate("/clients");
            showToast("Demo reset");
          }}
          className="fixed bottom-2 right-2 z-[60] h-2.5 w-2.5 rounded-full bg-line opacity-0 transition-opacity duration-150 hover:opacity-100"
        />
      )}
    </>
  );
}
