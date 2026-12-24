"use client";

import { Map, Plus, Search, TextAlignJustify, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

export interface TabBarLabels {
  main: string;
  feed: string;
  map: string;
  add: string;
  search: string;
  profile: string;
}

type Tab = "feed" | "map" | "add" | "search" | "profile";

/**
 * Pages about one place have their own top bar and bottom action instead.
 * Adding a new place is not one of them: it keeps the tab bar, like the Add tab.
 */
const withoutTabBar = /^\/(fr|en)\/places\/(?!new(\/|$))/;

function activeTab(path: string, lang: Locale): Tab | null {
  const rest = path.slice(`/${lang}`.length) || "/";
  if (rest === "/") return "feed";
  if (rest.startsWith("/map")) return "map";
  if (rest.startsWith("/observe") || /^\/places\/new(\/|$)/.test(rest)) return "add";
  if (rest.startsWith("/search")) return "search";
  if (/^\/(profile|sign-in|sign-up|forgot-password|pseudonym)/.test(rest)) return "profile";
  return null;
}

/**
 * The bottom navigation from the design: Feed, Map, a raised mint "Add"
 * button, Search and Profile. Fixed to the bottom of the screen, with a
 * spacer in the page flow so it never covers the end of a page.
 */
export function TabBar({ lang, labels }: { lang: Locale; labels: TabBarLabels }) {
  const path = usePathname();
  if (withoutTabBar.test(path)) return null;
  const active = activeTab(path, lang);

  return (
    <>
      <div aria-hidden="true" className="h-bar shrink-0" />
      <nav aria-label={labels.main} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper">
        <ul className="mx-auto flex max-w-xl items-start px-2 pt-2 pb-3">
          <TabLink href={`/${lang}`} icon={TextAlignJustify} label={labels.feed} active={active === "feed"} />
          <TabLink href={`/${lang}/map`} icon={Map} label={labels.map} active={active === "map"} />
          <li className="relative flex min-w-0 flex-1 justify-center">
            <Link
              href={`/${lang}/observe`}
              aria-current={active === "add" ? "page" : undefined}
              className="flex min-h-12 w-full min-w-0 flex-col items-center gap-1 pt-1"
            >
              {/* Raised above the bar; the label stays in the row with the others. */}
              <span
                aria-hidden="true"
                className="absolute -top-[30px] flex size-[60px] items-center justify-center rounded-full border-4 border-paper bg-mint text-on-status"
              >
                <Plus size={28} strokeWidth={2.5} />
              </span>
              <span aria-hidden="true" className="size-[24px]" />
              <span className="tab-label font-bold text-ink">{labels.add}</span>
            </Link>
          </li>
          <TabLink href={`/${lang}/search`} icon={Search} label={labels.search} active={active === "search"} />
          <TabLink href={`/${lang}/profile`} icon={UserRound} label={labels.profile} active={active === "profile"} />
        </ul>
      </nav>
    </>
  );
}

function TabLink({
  href,
  icon: Icon,
  label,
  active,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
}) {
  return (
    <li className="flex min-w-0 flex-1 justify-center">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-12 w-full min-w-0 flex-col items-center gap-1 pt-1 ${
          active ? "font-bold text-ink" : "text-muted"
        }`}
      >
        <Icon size={24} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
        <span className="tab-label">{label}</span>
        <span aria-hidden="true" className={`h-1 w-6 rounded-sm ${active ? "bg-mint" : ""}`} />
      </Link>
    </li>
  );
}
