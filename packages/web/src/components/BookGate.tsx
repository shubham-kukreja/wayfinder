import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { bookLoaded, loadBook, useBookVersion } from "../lib/clients.js";

/**
 * Renders its children once clients, baskets and orders are loaded from core,
 * and again whenever they change. Each page opened refreshes them. `quiet` shows
 * nothing while loading or on failure.
 */
export function BookGate({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  useBookVersion();
  const { pathname } = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    loadBook().catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [attempt, pathname]);

  if (bookLoaded()) return <>{children}</>;
  if (quiet) return null;
  return (
    <div className="mx-auto w-full max-w-[1440px] px-8 py-8 text-sm text-muted">
      {error ? (
        <p role="alert">
          Clients could not be loaded: {error}{" "}
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold text-ink underline">
            Try again
          </button>
        </p>
      ) : (
        <p role="status">Loading clients</p>
      )}
    </div>
  );
}
