/*
 * Keeps the last places someone opened readable without a connection
 * (ADR 0031). Everything else goes to the network as usual.
 *
 * A copy is one self-contained HTML file: styles inlined, scripts removed.
 * It is fetched without cookies, so it never holds anything about an account.
 */
const cacheName = "places-v1";
const maxPlaces = 20;
const maxAgeMs = 30 * 24 * 60 * 60 * 1000;
const placePath = /^\/(fr|en)\/places\/[0-9a-f-]{36}$/;
const offlinePages = ["/fr/offline", "/en/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all(offlinePages.map((path) => save(path))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== cacheName) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

/** Sent by a place page once it is open: { path, name, banner, listLabel }. */
self.addEventListener("message", (event) => {
  const { type, path, name, banner, listLabel } = event.data ?? {};
  if (type !== "save-place" || !placePath.test(path)) return;
  const notice =
    `<p role="note" style="padding:12px 20px;background:var(--mist);color:var(--ink)">${escapeHtml(banner)} ` +
    `<a class="link-inline" href="/${path.slice(1, 3)}/offline">${escapeHtml(listLabel)}</a></p>`;
  event.waitUntil(
    save(path, { name, notice })
      .then(prune)
      // No connection, or no room left: the page itself is not affected.
      .catch(() => {}),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate" || event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).catch(() => offlineResponse(new URL(event.request.url).pathname)));
});

async function save(path, { name = "", notice = "" } = {}) {
  const cache = await caches.open(cacheName);
  const response = await fetch(path, { credentials: "omit", cache: "no-cache" });
  if (!response.ok) {
    // Removed from the guide: do not keep showing it offline.
    if (response.status === 404 || response.status === 410) await cache.delete(path);
    if (offlinePages.includes(path)) throw new Error(`${path}: ${response.status}`);
    return;
  }
  const html = await selfContained(await response.text(), notice);
  // Deleted first, so that the newest copy is always last in keys().
  await cache.delete(path);
  await cache.put(
    path,
    new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-saved-at": String(Date.now()),
        "x-name": encodeURIComponent(name),
      },
    }),
  );
}

async function selfContained(html, notice) {
  const styles = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)) {
    const href = tag.match(/href="([^"]+)"/)?.[1];
    if (!href) continue;
    const url = new URL(href.replaceAll("&amp;", "&"), self.location.origin);
    const css = await fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(new Error("No styles"))));
    styles.push(css.replace(/url\((["']?)(?!data:|#)([^"')]+)\1\)/g, (_, q, u) => `url("${new URL(u, url)}")`));
  }
  // Buttons and forms need the scripts or the network.
  styles.push("button,form{display:none!important}");
  return (
    html
      // Next.js scripts. The small inline ones that put streamed content in place stay.
      .replace(/<script\b[^>]*\bsrc="[^>]*>\s*<\/script>/g, "")
      .replace(/<script\b[^>]*>\s*\(?self\.__next_f[\s\S]*?<\/script>/g, "")
      .replace(/<link\b[^>]*rel="(?:stylesheet|preload|modulepreload)"[^>]*>/g, "")
      // Functions as replacements: "$" in the text must stay as it is.
      .replace("</head>", () => `<style>${styles.join("\n")}</style></head>`)
      .replace(/<main\b/, (main) => notice + main)
  );
}

const isFresh = (response) => Date.now() - Number(response.headers.get("x-saved-at")) < maxAgeMs;

/** The saved places, newest first. */
async function savedPlaces(cache) {
  const requests = (await cache.keys()).filter((r) => placePath.test(new URL(r.url).pathname));
  const places = await Promise.all(
    requests.map(async (request) => ({
      path: new URL(request.url).pathname,
      response: await cache.match(request),
    })),
  );
  return places.filter(({ response }) => response).reverse();
}

async function prune() {
  const cache = await caches.open(cacheName);
  const places = await savedPlaces(cache);
  await Promise.all(
    places
      .filter(({ response }, index) => index >= maxPlaces || !isFresh(response))
      .map(({ path }) => cache.delete(path)),
  );
}

async function offlineResponse(pathname) {
  const cache = await caches.open(cacheName);
  if (placePath.test(pathname)) {
    const saved = await cache.match(pathname);
    if (saved && isFresh(saved)) return saved;
  }
  const lang = pathname.match(/^\/(fr|en)(?:\/|$)/)?.[1] ?? (/^en\b/i.test(self.navigator.language) ? "en" : "fr");
  const page = await cache.match(`/${lang}/offline`);
  if (!page) return Response.error();
  const items = (await savedPlaces(cache))
    .filter(({ path, response }) => path.startsWith(`/${lang}/`) && isFresh(response))
    .map(({ path, response }) => {
      const name = decodeURIComponent(response.headers.get("x-name") ?? "");
      return `<li><a href="${path}">${escapeHtml(name)}</a></li>`;
    });
  const html = (await page.text()).replace(/(<ul\b[^>]*data-saved-places[^>]*>)/, (ul) => ul + items.join(""));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
