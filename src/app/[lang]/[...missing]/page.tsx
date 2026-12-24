import { notFound } from "next/navigation";

/**
 * Any address that matches no other page. Without this, a mistyped link shows
 * Next.js's own English "404", which has no language and no way back.
 */
export default function MissingPage() {
  notFound();
}
