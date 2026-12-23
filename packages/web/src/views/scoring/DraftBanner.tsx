import { Button } from "../../components/ui/Button.js";
import { describeChange } from "./scoringForm.js";
import type { ScoringDraft } from "./useScoringDraft.js";

// Shown above a rankings page while it displays unsaved settings: what
// changed, what it does to the shortlist overall, and Save / Edit / Discard.

export function DraftBanner({
  draft,
  groupNoun,
}: {
  draft: ScoringDraft;
  groupNoun: string;
}) {
  const { form, current, preview, kind } = draft;
  if (!form || !current) return null;
  const changes = describeChange(kind, form, current);
  const before = preview?.before.shortlist ?? 0;
  const after = preview?.after.shortlist ?? 0;
  const busy = draft.saving === "saving" || draft.saving === "scoring";
  const noun = kind === "fund" ? "funds" : "stocks";

  return (
    <div className="mb-5 rounded-xl border border-brand-800/30 bg-brand-50 px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink">
            {busy
              ? draft.saving === "saving"
                ? "Saving…"
                : "Saved. Re-scoring every " +
                  (kind === "fund" ? "fund" : "stock") +
                  "…"
              : "Previewing unsaved weights"}
          </p>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {changes.length
              ? changes.join(" · ")
              : "Same as the settings in force."}
          </p>
          {preview && (
            <p className="mt-1 text-[13px] text-ink-2">
              Shortlist across all {groupNoun}:{" "}
              <b className="text-ink">
                {before} → {after}
              </b>{" "}
              · {preview.changed} of {preview.total} {noun} change score, rank
              or status.
            </p>
          )}
          {draft.previewing && (
            <p className="mt-1 text-[13px] text-muted">Updating the preview…</p>
          )}
          {draft.error && (
            <p className="mt-1 text-[13px] text-danger-500">{draft.error}</p>
          )}
        </div>
        {draft.isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={draft.note}
              maxLength={500}
              disabled={busy}
              onChange={(e) => draft.setNote(e.target.value)}
              placeholder="Note (optional)"
              className="h-9 w-52 rounded-md border border-line bg-paper px-3 text-[13px] text-ink placeholder:text-muted"
            />
            <Button
              size="sm"
              variant="dark"
              disabled={
                busy || !preview || draft.previewing || changes.length === 0
              }
              onClick={() => void draft.save()}
            >
              {busy ? "Saving…" : "Save"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={draft.openEditor}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={draft.discard}
            >
              Discard
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The "Edit weights" button for a rankings page header (admins only). */
export function EditWeightsButton({ draft }: { draft: ScoringDraft }) {
  if (!draft.isAdmin || !draft.view) return null;
  return (
    <button
      type="button"
      onClick={draft.openEditor}
      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-[13px] font-semibold text-ink transition-colors duration-100 ease-in hover:bg-paper-2"
    >
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3 4h10M3 8h10M3 12h10"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle
          cx="6"
          cy="4"
          r="1.6"
          fill="var(--paper, #fff)"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <circle
          cx="10.5"
          cy="8"
          r="1.6"
          fill="var(--paper, #fff)"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <circle
          cx="5"
          cy="12"
          r="1.6"
          fill="var(--paper, #fff)"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      </svg>
      {draft.form ? "Edit draft" : "Edit weights"}
    </button>
  );
}
