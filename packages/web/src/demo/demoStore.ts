import { useSyncExternalStore } from "react";
import { CLIENTS, loadBook, resetOrders } from "../lib/clients.js";

// Demo mode for the investor video. `?demo=1` turns it on (kept in this
// browser), `?demo=0` turns it off. Every demo-only behaviour checks
// `useDemo()`; with it off the app is untouched.
//
// All demo state lives here, in one object, so a single reset returns the
// whole flow to the start between takes (Alt+Shift+R, or the hidden dot in
// the bottom-right corner).

const FLAG_KEY = "core.demo";
const STATE_KEY = "core.demo.state";

export type DemoDecision = "approved" | "rejected";

export interface DemoState {
  on: boolean;
  /** Research findings decided on the Overview drawer, by finding id. */
  decisions: Record<number, DemoDecision>;
  /** Model v14 published from Compare & Publish. */
  published: boolean;
  /** "Prepare 5 rebalances" has run on the Publish impact screen. */
  prepared: boolean;
}

const INITIAL: Omit<DemoState, "on"> = { decisions: {}, published: false, prepared: false };

function read(): DemoState {
  let on = false;
  let saved: Partial<DemoState> = {};
  try {
    on = localStorage.getItem(FLAG_KEY) === "1";
    saved = JSON.parse(localStorage.getItem(STATE_KEY) ?? "{}") as Partial<DemoState>;
  } catch {
    /* blocked storage: demo off */
  }
  return { ...INITIAL, ...saved, on };
}

let state: DemoState = read();
const listeners = new Set<() => void>();

function set(next: Partial<DemoState>) {
  state = { ...state, ...next };
  try {
    if (state.on) localStorage.setItem(FLAG_KEY, "1");
    else localStorage.removeItem(FLAG_KEY);
    const { on: _on, ...rest } = state;
    localStorage.setItem(STATE_KEY, JSON.stringify(rest));
  } catch {
    /* not kept */
  }
  listeners.forEach((l) => l());
}

/** Reads `?demo=1` / `?demo=0` from the URL once, before the app renders. */
export function initDemoFlag() {
  const v = new URLSearchParams(window.location.search).get("demo");
  if (v === "1") set({ on: true });
  else if (v === "0") set({ on: false });
}

/** Client summaries already written out in this visit: coming back shows them whole. */
export const writtenSummaries = new Set<string>();

export const demo = {
  get: () => state,
  setOn: (on: boolean) => set({ on }),
  decide: (id: number, d: DemoDecision) => set({ decisions: { ...state.decisions, [id]: d } }),
  publish: () => set({ published: true }),
  prepare: () => set({ prepared: true }),
  /** Back to the start of the video: no decisions, v13 published, none of your orders. */
  reset: () => {
    writtenSummaries.clear();
    set({ ...INITIAL });
    loadBook()
      .then(() => Promise.all(CLIENTS.map((c) => resetOrders(c.id))))
      .catch((e: unknown) => console.error("demo reset: orders were not withdrawn", e));
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDemoState(): DemoState {
  return useSyncExternalStore(subscribe, () => state);
}

/** True when demo mode is on. */
export function useDemo(): boolean {
  return useDemoState().on;
}
