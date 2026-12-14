import { Flag } from "lucide-react";
import Link from "next/link";

/** The design's flag: opens the report page for an observation. */
export function ReportLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      prefetch={false}
      className="-me-3 flex size-12 shrink-0 items-center justify-center rounded-full text-ink-soft"
    >
      <Flag size={22} strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}
