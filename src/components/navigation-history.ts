"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Pages opened inside the app since it loaded, for browsers without the Navigation API. */
let inAppNavigations = 0;

/** Counts page changes made inside the app. Rendered once, in the layout. */
export function NavigationTracker() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else inAppNavigations += 1;
  }, [path]);
  return null;
}

interface NavigationLike {
  currentEntry?: { index: number } | null;
}

/**
 * Whether the previous page in this tab is a page of this site, so going
 * back stays here. The Navigation API only lists this site's own entries,
 * and stays right after a redirect that replaced the current page.
 */
export function canGoBackInApp(): boolean {
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  if (navigation?.currentEntry) return navigation.currentEntry.index > 0;
  return inAppNavigations > 0;
}
