const INSTAGRAM_HOSTS = ['instagram.com', 'instagr.am'];

/**
 * Normalizes an Instagram link typed or pasted by staff.
 * Adds https:// when the scheme is missing and drops share-tracking query strings
 * (?igsh=…, ?utm_source=…). Returns '' for empty input and null when the link is
 * not an http(s) URL on an Instagram host.
 */
export function parseInstagramUrl(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return '';
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  if (!INSTAGRAM_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  url.protocol = 'https:';
  url.search = '';
  url.hash = '';
  return url.href;
}
