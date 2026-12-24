/**
 * Shared deep-link builder for the Flutter web studio.
 *
 * The studio is hosted at /studio/index.html and uses hash-based routing
 * (e.g. /studio/index.html#/planner), so every backend message/link must use
 * the same hash form to open the right screen.
 */
export function getStudioBaseUrl(): string {
  const raw = (
    process.env.EVENTOLOGY_APP_URL ||
    process.env.EVENTOLOGY_WEB_URL ||
    "https://eventology-website.vercel.app/studio"
  )
    .trim()
    .replace(/\/+$/, "");
  return raw.replace(/\/index\.html$/i, "");
}

export function buildStudioLink(route: string, query?: Record<string, string>): string {
  const base = getStudioBaseUrl();
  const normalized = route.startsWith("/") ? route : `/${route}`;
  const qs = query
    ? Object.entries(query)
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
        .join("&")
    : "";
  return `${base}/index.html#${normalized}${qs ? `?${qs}` : ""}`;
}
