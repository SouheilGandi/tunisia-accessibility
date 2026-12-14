"use client";

import { Camera } from "lucide-react";
import { useEffect, useState } from "react";
import { prefersLightData } from "./network";

/**
 * An observation photo. With data saver on, it waits for a tap instead of
 * downloading by itself; mobile data is expensive for many people in Tunisia.
 */
export function PhotoView({
  src,
  alt,
  size,
  showLabel,
}: {
  src: string;
  alt: string;
  size: number | null;
  /** "Show the photo ({size} KB)" */
  showLabel: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Decided after hydration, so nothing downloads before we know.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!prefersLightData()) setShow(true);
  }, []);

  if (!show) {
    return (
      <button
        type="button"
        onClick={() => setShow(true)}
        className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-[10px] bg-mist text-body-m font-semibold text-ink-soft"
      >
        <Camera size={28} strokeWidth={2} aria-hidden="true" className="text-muted" />
        {showLabel.replace("{size}", String(Math.max(1, Math.round((size ?? 0) / 1024))))}
      </button>
    );
  }
  // Plain <img>: photos are already about 300 KB, and Vercel image
  // optimisation has a small free quota.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className="max-h-96 w-full rounded-[10px] bg-mist object-cover" />;
}
