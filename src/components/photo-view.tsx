"use client";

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
      <button type="button" onClick={() => setShow(true)} className="tap-target mt-3 underline">
        {showLabel.replace("{size}", String(Math.max(1, Math.round((size ?? 0) / 1024))))}
      </button>
    );
  }
  // Plain <img>: photos are already about 300 KB, and Vercel image
  // optimisation has a small free quota.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className="mt-3 max-h-96 w-auto rounded" />;
}
