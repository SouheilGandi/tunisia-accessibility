"use client";

import { ChevronLeft, Share } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";

const iconButton = "flex size-12 items-center justify-center rounded-full";

/**
 * Goes back to where the reader came from when that was a page of this
 * site, otherwise to `fallback`. A plain link without JavaScript.
 */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    const sameSite = document.referrer.startsWith(window.location.origin);
    if (sameSite && window.history.length > 1) {
      event.preventDefault();
      router.back();
    }
  }
  return (
    <Link href={fallback} onClick={onClick} aria-label={label} className={iconButton}>
      <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}

/**
 * Shares the current page with the phone's share sheet, or copies the link
 * where there is none. Shown only once the browser can do one of the two.
 */
export function ShareButton({ title, label, copied }: { title: string; label: string; copied: string }) {
  const [mode, setMode] = useState<"none" | "share" | "copy">("none");
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Decided after hydration: the server cannot know what the browser offers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode("share" in navigator ? "share" : "clipboard" in navigator ? "copy" : "none");
  }, []);

  async function onClick() {
    const url = window.location.href.split("#")[0];
    try {
      if (mode === "share") await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage(copied);
      }
    } catch {
      // Cancelled by the reader: nothing to do.
    }
  }

  return (
    <>
      {mode !== "none" && (
        <button type="button" onClick={onClick} aria-label={label} className={iconButton}>
          <Share size={24} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>
    </>
  );
}
