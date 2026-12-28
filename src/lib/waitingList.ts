import { isWaitingListPrice } from "../../supabase/functions/_shared/waitingListPrice";

export const WAITING_LIST_ID = '1e2b966c-72d1-46ad-ae40-e64c6790d151';
export const GUIDE_PATH = '/shop/while-youre-on-a-waiting-list';
export const LISTEN_PATH = '/listen/while-youre-on-a-waiting-list';
export const GUIDE_VISIBLE = import.meta.env.VITE_WAITING_LIST_VISIBLE === 'true';

export function waitingListPriceLabel(cents?: number | null, currency?: string) {
  if (cents == null || !currency || !isWaitingListPrice(cents, currency)) return null;
  const amount = new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  return `${amount} ${currency.toUpperCase()}`;
}
