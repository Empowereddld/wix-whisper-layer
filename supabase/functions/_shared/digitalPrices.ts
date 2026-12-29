// Digital items keep one US-dollar base price. Every other region pays a fixed local price worked out from it with the
// same ratios as the owner's book and merch prices. Used by the storefront and by create-checkout, so the price shown
// is always the price charged. No exchange rates, no estimates.
const LOCAL: Record<string, { currency: string; rate: number }> = {
  CA: { currency: "CAD", rate: 1.36 },
  GB: { currency: "GBP", rate: 0.78 },
  IE: { currency: "EUR", rate: 0.94 },
  AU: { currency: "AUD", rate: 1.5 },
  NZ: { currency: "AUD", rate: 1.5 }, // Owner decision: New Zealand pays in Australian dollars.
};
export const DIGITAL_CURRENCIES = ["USD", ...new Set(Object.values(LOCAL).map((l) => l.currency))];

/** The region's own currency when it has one, otherwise null (pays the base price). */
export const localCurrency = (region: unknown): string | null =>
  typeof region === "string" && Object.keys(LOCAL).includes(region) ? LOCAL[region].currency : null;

/** What a buyer in this region pays, in cents: the nearest price ending in .99. */
export function digitalPrice(cents: number, currency: string, region: unknown): { amount: number; currency: string } {
  const base = { amount: cents, currency: currency.toUpperCase() };
  if (base.currency !== "USD" || cents <= 0 || !localCurrency(region)) return base;
  const { rate, currency: local } = LOCAL[region as string];
  return { amount: Math.max(1, Math.round((cents * rate + 1) / 100)) * 100 - 1, currency: local };
}

type Paid = { amount_paid: number | null; currency: string | null };
export const money = (cents: number, currency: string) => {
  const text = new Intl.NumberFormat("en", { style: "currency", currency }).format(cents / 100);
  return currency === "USD" ? `USD ${text}` : text;
};
/** Sales in different currencies are listed side by side, never added together: "USD $87.87 + CA$13.99". */
export function salesTotal(rows: Paid[]): string {
  const sums = new Map<string, number>();
  for (const row of rows) { const c = (row.currency || "USD").toUpperCase(); sums.set(c, (sums.get(c) ?? 0) + (row.amount_paid ?? 0)); }
  return [...sums].map(([currency, cents]) => money(cents, currency)).join(" + ") || money(0, "USD");
}
/** US-dollar equivalent, only for sizing chart bars. */
export function usdEquivalent(row: Paid): number {
  const local = Object.values(LOCAL).find((l) => l.currency === row.currency?.toUpperCase());
  return Math.round((row.amount_paid ?? 0) / (local?.rate ?? 1));
}
