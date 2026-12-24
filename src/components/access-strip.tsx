import { Check, EqualNot, Minus, X } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import type { AccessState } from "@/modules/observations/summary";
import type { AccessibilityFeature } from "@/modules/observations/features";

export type { AccessState };

/** The dictionary parts the strip needs; small enough to send to the browser. */
export type AccessLabels = Pick<Dictionary, "features" | "answers" | "access" | "entrance">;

export const accessLabels = (dict: Dictionary): AccessLabels => ({
  features: dict.features,
  answers: dict.answers,
  access: dict.access,
  entrance: dict.entrance,
});

/** What a state is called out loud: an observation's answer, or a summary. */
export function stateText(labels: AccessLabels, state: AccessState) {
  if (state === "unknown") return labels.access.unknown;
  if (state === "mixed") return labels.access.mixed;
  if (state === "notChecked") return labels.answers.notChecked;
  return labels.answers[state];
}

const tileClass: Record<AccessState, string> = {
  yes: "bg-mint text-on-status",
  partly: "bg-saffron text-on-status",
  no: "bg-brick text-white",
  notChecked: "border-[1.5px] border-dashed border-line-strong bg-paper text-muted",
  unknown: "border-[1.5px] border-dashed border-line-strong bg-paper text-muted",
  mixed: "border-[1.5px] border-ink bg-paper text-ink",
};

/** The glyph that doubles each colour, so state never rests on colour alone. */
export function AccessGlyph({ state, size = 22 }: { state: AccessState; size?: number }) {
  // Lucide draws on a 24 px grid; 2.5 there is the design's 2.29 px at 22 px.
  const props = { size, strokeWidth: 2.5, "aria-hidden": true } as const;
  if (state === "yes") return <Check {...props} />;
  if (state === "partly") return <Minus {...props} />;
  if (state === "no") return <X {...props} />;
  if (state === "mixed") return <EqualNot {...props} />;
  return <QuestionGlyph size={size} />;
}

/** The design's question mark (no circle), from the Figma file. */
function QuestionGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.29167}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.33333 7.51667C7.60425 6.69176 8.15911 5.98976 8.89913 5.53564C9.63915 5.08151 10.5163 4.90472 11.3745 5.03675C12.2326 5.16877 13.0161 5.60104 13.5854 6.2566C14.1547 6.91216 14.4729 7.74848 14.4833 8.61667C14.4833 11 11 11.9167 11 11.9167V13.0167" />
      <path d="M11 17.6H11.01" />
    </svg>
  );
}

/** A coloured square with its glyph, as used in lists and form answers. */
export function AccessBox({
  state,
  className = "size-9 rounded-md",
  glyphSize = 20,
}: {
  state: AccessState;
  className?: string;
  glyphSize?: number;
}) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center ${className} ${tileClass[state]}`}>
      <AccessGlyph state={state} size={glyphSize} />
    </span>
  );
}

/**
 * The access strip: one tile per checklist item. It is the design's
 * signature element, used in the feed, on place pages and on the map. It
 * is never reduced to one score: each item keeps its own state, and an
 * item nobody checked shows as unknown, not as fine.
 */
export function AccessStrip({
  items,
  labels,
  label,
}: {
  items: { feature: AccessibilityFeature; state: AccessState }[];
  labels: AccessLabels;
  /** Names the list for screen readers. */
  label: string;
}) {
  return (
    <ul aria-label={label} className="grid grid-cols-5 gap-2.5">
      {items.map(({ feature, state }) => (
        <li key={feature} className="flex min-w-0 flex-col items-center gap-1.5">
          <AccessBox state={state} className="h-11 w-full rounded-[10px]" glyphSize={22} />
          <span aria-hidden="true" className="w-full text-center text-caption text-ink-soft [overflow-wrap:anywhere]">
            {labels.features[feature].short}
          </span>
          <span className="sr-only">
            {format(labels.access.item, { feature: labels.features[feature].label, state: stateText(labels, state) })}
          </span>
        </li>
      ))}
    </ul>
  );
}
