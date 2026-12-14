import type { ReactNode } from "react";

/**
 * A bar fixed to the bottom of the screen holding the page's main action,
 * used where the tab bar is not shown. A spacer keeps the end of the page
 * from hiding behind it.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="h-bar" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper">
        <div className="mx-auto max-w-xl px-5 pt-3 pb-4">{children}</div>
      </div>
    </>
  );
}
