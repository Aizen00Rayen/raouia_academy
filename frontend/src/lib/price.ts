/**
 * Price display helpers. `discounted_price` comes from the API and is exactly
 * what the buyer is charged (expert + admin discounts, Paypart 1000 DZD floor),
 * so the badge percentage is derived from it rather than from discount_percent
 * alone (which ignores the admin discount).
 */
export interface Priced {
  price_dzd: string | number;
  discounted_price?: number | null;
}

export function priceInfo(item: Priced) {
  const original = Number(item.price_dzd) || 0;
  const final = item.discounted_price != null ? Number(item.discounted_price) : original;
  const percent = original > 0 && final < original ? Math.round((1 - final / original) * 100) : 0;
  return { original, final, percent, hasDiscount: percent > 0 };
}

export const formatDZD = (n: number | string) => Number(n).toLocaleString("fr-DZ");
