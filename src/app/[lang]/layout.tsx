import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Readex_Pro } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NavigationTracker } from "@/components/navigation-history";
import { RegisterServiceWorker } from "@/components/offline-copy";
import { TabBar } from "@/components/tab-bar";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import "../globals.css";

// Served from this site at build time: no request to Google from readers.
// Readex Pro for headings (it also covers Arabic, for later); Atkinson
// Hyperlegible Next for text, designed for readers with low vision.
const headingFont = Readex_Pro({ subsets: ["latin"], variable: "--font-readex", display: "swap" });
// Next.js has no fallback metrics for this font yet, so none are generated.
const bodyFont = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  variable: "--font-atkinson",
  display: "swap",
  adjustFontFallback: false,
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: { default: dict.meta.title, template: `%s · ${dict.meta.title}` },
    description: dict.meta.description,
    alternates: { languages: { fr: "/fr", en: "/en" } },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141618" },
  ],
};

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <html lang={lang} dir="ltr" className={`h-full antialiased ${headingFont.variable} ${bodyFont.variable}`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="skip-link">
          {dict.nav.skipToContent}
        </a>
        {children}
        <RegisterServiceWorker />
        {/* The bar reads the URL. Only routes with an unknown id wait for it,
            and those (the place pages) hide the bar, so nothing is shown meanwhile. */}
        <Suspense fallback={null}>
          <NavigationTracker />
          <TabBar
            lang={lang}
            labels={{
              main: dict.nav.main,
              feed: dict.nav.feed,
              map: dict.nav.map,
              add: dict.nav.add,
              search: dict.nav.search,
              profile: dict.nav.profile,
            }}
          />
        </Suspense>
      </body>
    </html>
  );
}
