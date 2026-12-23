import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  coreAuth,
  scoringSettingsApi,
  type ScoringKind,
  type ScoringPreview,
  type ScoringSettingsView,
} from "../../lib/coreApi.js";
import {
  formProblem,
  fromForm,
  handoffKey,
  toForm,
  type ScoringForm,
} from "./scoringForm.js";

// A draft of scoring settings on a rankings page: Apply previews it on the
// group being viewed (and re-previews when the group changes), Save stores
// it as a new version and waits for the re-score, Discard drops it.

export type SaveState = "idle" | "saving" | "scoring" | "failed";

export interface ScoringDraft {
  kind: ScoringKind;
  view: ScoringSettingsView | null;
  /** Settings in force, as a form. */
  current: ScoringForm | null;
  defaults: ScoringForm | null;
  workbook: boolean;
  isAdmin: boolean;
  /** The applied draft; null when the page shows the saved rankings. */
  form: ScoringForm | null;
  preview: ScoringPreview | null;
  /** The group preview.scores belong to (they lag a group switch). */
  previewGroup: string | null;
  previewing: boolean;
  error: string | null;
  saving: SaveState;
  /** Bumped after each save, so the page reloads its ranking. */
  savedCount: number;
  /** Set when a draft came from History (e.g. "Restore version 4"). */
  note: string;
  setNote: (n: string) => void;
  editorOpen: boolean;
  openEditor: () => void;
  closeEditor: () => void;
  apply: (f: ScoringForm) => void;
  discard: () => void;
  save: () => Promise<void>;
}

export function useScoringDraft(
  kind: ScoringKind,
  group: string | null,
): ScoringDraft {
  const [view, setView] = useState<ScoringSettingsView | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [form, setForm] = useState<ScoringForm | null>(null);
  const [preview, setPreview] = useState<ScoringPreview | null>(null);
  const [previewGroup, setPreviewGroup] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<SaveState>("idle");
  const [savedCount, setSavedCount] = useState(0);
  const [note, setNote] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const seq = useRef(0);

  const loadView = useCallback(
    () => scoringSettingsApi.get(kind).then(setView),
    [kind],
  );

  useEffect(() => {
    coreAuth
      .me()
      .then((u) => setIsAdmin(u.role === "admin"))
      .catch(() => {});
    loadView().catch(() => {});
  }, [loadView]);

  const workbook = view?.composite === "workbook";
  const current = useMemo(
    () => (view ? toForm(kind, view.settings) : null),
    [view, kind],
  );
  const defaults = useMemo(
    () => (view ? toForm(kind, view.defaults) : null),
    [view, kind],
  );

  // A version restored from History arrives as an applied draft.
  useEffect(() => {
    if (!view) return;
    try {
      const raw = sessionStorage.getItem(handoffKey(kind));
      if (!raw) return;
      sessionStorage.removeItem(handoffKey(kind));
      const h = JSON.parse(raw) as {
        settings: Record<string, unknown>;
        note?: string;
      };
      setForm(toForm(kind, h.settings));
      setNote(h.note ?? "");
    } catch {
      // Unreadable hand-off: ignore it.
    }
  }, [view, kind]);

  // Preview whenever the draft or the group changes.
  useEffect(() => {
    if (!form || !group) return;
    const problem = formProblem(kind, form, workbook);
    if (problem) {
      setError(problem);
      return;
    }
    const id = ++seq.current;
    setPreviewing(true);
    setError(null);
    scoringSettingsApi
      .preview(kind, fromForm(kind, form), group)
      .then((p) => {
        if (id !== seq.current) return;
        setPreview(p);
        setPreviewGroup(group);
      })
      .catch(
        (e: unknown) =>
          id === seq.current &&
          setError(e instanceof Error ? e.message : "Preview failed"),
      )
      .finally(() => id === seq.current && setPreviewing(false));
  }, [form, group, kind, workbook]);

  const discard = useCallback(() => {
    seq.current++;
    setForm(null);
    setPreview(null);
    setPreviewing(false);
    setError(null);
    setNote("");
    setSaving("idle");
  }, []);

  const save = useCallback(async () => {
    if (!form) return;
    setSaving("saving");
    setError(null);
    try {
      const res = await scoringSettingsApi.save(
        kind,
        fromForm(kind, form),
        note.trim(),
      );
      setSaving("scoring");
      for (let i = 0; i < 150; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const run = await scoringSettingsApi.job(res.job_run_id);
        if (run.status === "succeeded") break;
        if (["failed", "cancelled", "skipped"].includes(run.status)) {
          setSaving("failed");
          setError(
            `Saved as version ${res.version.id}, but the re-score ${run.status}${run.error?.message ? `: ${run.error.message}` : ""}.`,
          );
          await loadView().catch(() => {});
          return;
        }
      }
      await loadView().catch(() => {});
      discard();
      setSavedCount((n) => n + 1);
    } catch (e) {
      setSaving("idle");
      setError(e instanceof Error ? e.message : "Save failed");
    }
  }, [form, kind, note, loadView, discard]);

  return {
    kind,
    view,
    current,
    defaults,
    workbook,
    isAdmin,
    form,
    preview,
    previewGroup,
    previewing,
    error,
    saving,
    savedCount,
    note,
    setNote,
    editorOpen,
    openEditor: () => setEditorOpen(true),
    closeEditor: () => setEditorOpen(false),
    apply: (f) => {
      setForm(f);
      setPreview(null);
      setEditorOpen(false);
    },
    discard,
    save,
  };
}
