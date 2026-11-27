// Meta (Facebook / Instagram) Pixel, only when VITE_META_PIXEL_ID is set at build time.
// The script is loaded from code (no inline <script>), so the strict CSP stays.
// Events follow the funnel: PageView, ViewContent (course page), InitiateCheckout
// (checkout opened), AddPaymentInfo (receipt sent), CompleteRegistration.
// "Purchase" belongs on the server, when an order is approved (Conversions API).

type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...a: unknown[]) => void };

const PIXEL_ID = (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() || "";
export const pixelEnabled = /^\d{6,20}$/.test(PIXEL_ID);

function fbq(): Fbq | undefined {
  return (window as unknown as { fbq?: Fbq }).fbq;
}

export function initPixel() {
  if (!pixelEnabled || typeof window === "undefined" || fbq()) return;
  const queueing: Fbq = function (...args: unknown[]) {
    if (queueing.callMethod) queueing.callMethod(...args);
    else queueing.queue!.push(args);
  } as Fbq;
  queueing.queue = [];
  queueing.loaded = true;
  queueing.version = "2.0";
  queueing.push = queueing;
  (window as unknown as { fbq: Fbq; _fbq: Fbq }).fbq = queueing;
  (window as unknown as { _fbq: Fbq })._fbq = queueing;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  queueing("init", PIXEL_ID);
}

export function track(event: string, params?: Record<string, unknown>) {
  if (!pixelEnabled) return;
  try {
    fbq()?.("track", event, params);
  } catch {
    /* tracking must never break the page */
  }
}
