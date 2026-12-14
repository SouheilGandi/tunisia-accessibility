"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ReportFormState } from "@/app/[lang]/report/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { maxReportNoteLength } from "@/modules/moderation/reports";

type Action = (state: ReportFormState, form: FormData) => Promise<ReportFormState>;

export function ReportForm({
  action,
  reasons,
  dict,
  backHref,
}: {
  action: Action;
  /** The reasons that fit what is reported, with their labels. */
  reasons: { value: string; label: string }[];
  dict: Dictionary["report"];
  backHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, { errors: [] });
  const summaryRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the error summary, or to the thank-you heading.
  useEffect(() => {
    if (state.sent) sentRef.current?.focus();
    else if (state.errors.length > 0) summaryRef.current?.focus();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Submitting by hand keeps the choices if the server finds an error.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => formAction(form));
  }

  if (state.sent) {
    return (
      <div role="status" className="space-y-3 rounded-md bg-mint-soft p-5">
        <h2 ref={sentRef} tabIndex={-1} className="text-title-m font-semibold">
          {dict.sentHeading}
        </h2>
        <p>{dict.sent}</p>
        <Link href={backHref} className="btn btn-primary w-full">
          {dict.back}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} onSubmit={onSubmit} className="space-y-6" noValidate>
      {state.errors.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded border-2 border-danger p-4">
          <h2 className="text-title-s font-semibold">{dict.errorsHeading}</h2>
          <ul className="mt-2 list-disc ps-6">
            {state.errors.map((error) => (
              <li key={error}>{dict.errors[error]}</li>
            ))}
          </ul>
        </div>
      )}

      <fieldset>
        <legend className="text-title-s font-semibold">{dict.reasonLegend}</legend>
        <div className="mt-3 space-y-2">
          {reasons.map(({ value, label }) => (
            <label
              key={value}
              className="flex min-h-13 cursor-pointer items-center gap-3 rounded-md border-[1.5px] border-line px-4 py-2 has-[:checked]:border-ink has-[:checked]:bg-mist"
            >
              <input type="radio" name="reason" value={value} className="size-5 shrink-0 accent-[var(--ink)]" />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="report-note" className="label">
          {dict.noteLabel}
        </label>
        <p id="report-note-hint" className="hint">
          {format(dict.noteHint, { max: maxReportNoteLength })}
        </p>
        <textarea
          id="report-note"
          name="note"
          rows={4}
          maxLength={maxReportNoteLength}
          aria-describedby="report-note-hint"
          className="field mt-2 min-h-30 py-3.5"
        />
      </div>

      <button type="submit" disabled={pending} aria-disabled={pending} className="btn btn-primary w-full">
        {pending ? dict.submitting : dict.submit}
      </button>
    </form>
  );
}
