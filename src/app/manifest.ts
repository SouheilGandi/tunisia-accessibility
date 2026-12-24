import type { MetadataRoute } from "next";
import { defaultLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/** Lets phones install the site. "/" then opens it in the reader's language. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { meta } = await getDictionary(defaultLocale);
  return {
    id: "/",
    name: meta.title,
    short_name: meta.shortTitle,
    description: meta.description,
    lang: defaultLocale,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
