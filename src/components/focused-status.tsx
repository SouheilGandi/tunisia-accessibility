"use client";

import { useEffect, useRef } from "react";

/**
 * Says what an action just did. It takes the focus, because the button that
 * was pressed is gone. Give it a new `key` to announce the same text again.
 */
export function FocusedStatus({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p ref={ref} tabIndex={-1} role="status" className="rounded border-2 border-ink p-4 font-semibold">
      {text}
    </p>
  );
}
