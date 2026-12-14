import type { MetadataRoute } from "next";

/**
 * Search engines stay out until the pilot opens: set ALLOW_INDEXING=true at
 * build time to let them in. Link preview bots are always allowed, so place
 * links shared on WhatsApp or Facebook still show a title and summary.
 */
export default function robots(): MetadataRoute.Robots {
  const previewBots = ["facebookexternalhit", "WhatsApp", "TelegramBot", "Twitterbot"];
  if (process.env.ALLOW_INDEXING === "true") {
    return { rules: { userAgent: "*", allow: "/" } };
  }
  return {
    rules: [
      { userAgent: previewBots, allow: "/" },
      { userAgent: "*", disallow: "/" },
    ],
  };
}
