import { useRegionStore } from "@/stores/regionStore";
import { digitalPrice, money } from "../../supabase/functions/_shared/digitalPrices";

/** The price a digital item is charged at in the visitor's region. */
export const useLocalPrice = () => {
  const region = useRegionStore((s) => s.countryCode);
  return (cents: number, currency = "USD") => {
    const price = digitalPrice(cents, currency, region);
    return { ...price, label: price.currency === "USD" ? `$${(price.amount / 100).toFixed(2)} USD` : money(price.amount, price.currency) };
  };
};
