// The confirmatrice's checkout link carries ?ref=<lead code>. We keep it for
// 30 days and send it with the CCP order, so the sale counts for her.
const KEY = "ra_lead_ref";
const DAYS = 30;

export function captureLeadRef(search: string = window.location.search) {
  const ref = new URLSearchParams(search).get("ref");
  if (!ref || !/^[A-Za-z0-9]{6,12}$/.test(ref)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ref: ref.toUpperCase(), at: Date.now() }));
  } catch { /* storage disabled */ }
}

export function leadRef(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { ref, at } = JSON.parse(raw);
    if (Date.now() - at > DAYS * 864e5) { localStorage.removeItem(KEY); return null; }
    return ref;
  } catch {
    return null;
  }
}

/** The sales page is served on its own host: funnel.<domain>. */
export const isFunnelHost = () => typeof window !== "undefined" && window.location.hostname.startsWith("funnel.");
