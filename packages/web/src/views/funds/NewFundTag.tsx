import type { FundScore } from "../../lib/coreApi.js";
import { isNewFund, missingText } from "./fundFormat.js";

export function NewFundTag({ f }: { f: FundScore }) {
  if (!isNewFund(f)) return null;
  const detail = f.filters.find((x) => x.name === "track_record")?.detail;
  return (
    <span
      className="ml-2 inline-flex shrink-0 items-center rounded-full bg-paper-2 px-1.5 py-px align-middle text-[10px] font-semibold uppercase tracking-eyebrow text-ink-2"
      title={`New fund: ${detail ?? "under the track-record minimum"}. ${missingText(f) ?? ""}`.trim()}
    >
      New
    </span>
  );
}
