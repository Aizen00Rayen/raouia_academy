/**
 * Returns the URL only if it is an absolute http(s) link, otherwise undefined.
 * Use for any user-supplied link rendered in href/src: blocks `javascript:`,
 * `data:` and other script-capable schemes (stored XSS).
 */
export function safeUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
