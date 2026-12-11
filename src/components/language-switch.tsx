"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";

/** Links to the same page in the other language. */
export function LanguageSwitch({ current, label }: { current: Locale; label: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const other: Locale = current === "fr" ? "en" : "fr";
  const rest = pathname.replace(/^\/(fr|en)(?=\/|$)/, "");
  const query = searchParams.toString();
  return (
    <Link
      href={`/${other}${rest}${query ? `?${query}` : ""}`}
      hrefLang={other}
      lang={other}
      className="tap-target underline"
    >
      {label}
    </Link>
  );
}
