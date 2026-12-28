// Used by the storefront and new Checkout sessions only. Existing orders
// continue to settle against the product and Price ID used at purchase.
export function isWaitingListPrice(cents?: number | null, currency?: string): boolean {
  return cents === 1599 && currency?.toUpperCase() === "USD";
}
