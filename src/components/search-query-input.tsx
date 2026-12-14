"use client";

import { useEffect, useRef, type InputHTMLAttributes } from "react";

/**
 * The search box. It is part of the page's static shell, so it is never
 * swapped out while someone types on a slow connection. The current query
 * is filled in once the page is interactive, unless typing has started.
 */
export function SearchQueryInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "value">) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("q");
    if (query && ref.current && ref.current.value === "") ref.current.value = query;
  }, []);
  return <input ref={ref} {...props} />;
}
