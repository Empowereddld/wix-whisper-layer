import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { digitalPrice, salesTotal } from "../../supabase/functions/_shared/digitalPrices";
import { useCartItemPrice } from "@/hooks/useMerchProducts";
import { detectBuyerCountry, guessBuyerCountry } from "@/lib/merch";
import type { CartItem } from "@/stores/merchCartStore";
import { useRegionStore } from "@/stores/regionStore";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ order: async () => ({ error: null, data: [{ id: "p", kind: "merch", handle: "tote", title: "Tote", options: [], images: [],
    merch_variants: [{ id: "v", title: "Tote", selected_options: [], print_ready: true, sort_order: 0, images: [], prices: { US: { amount: 1900, currency: "USD" }, CA: { amount: 2599, currency: "CAD" } } }] }] }) }) }),
} }));
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const network = (loc: string) => vi.stubGlobal("fetch", async () => new Response(`h=site\nloc=${loc}\ntls=x\n`));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("prices in the visitor's currency", () => {
  it.each([["CA", "CA"], ["FR", "IE"], ["GB", "GB"], ["JM", "US"], ["XX", null]])("visitor connecting from %s gets the %s prices", async (loc, region) => {
    network(loc);
    expect(await detectBuyerCountry()).toBe(region);
  });
  it("recognises Canada from the clock even when the browser is set to US English", () => {
    expect(guessBuyerCountry("America/Toronto", ["en-US"])).toBe("CA");
    expect(guessBuyerCountry("America/New_York", ["en-US"])).toBe("US");
  });
  it("reprices a saved US-dollar cart line for a visitor in Canada", async () => {
    useRegionStore.setState({ countryCode: "CA" });
    const { result } = renderHook(() => useCartItemPrice(), { wrapper });
    await waitFor(() => expect(result.current({ variantId: "v", price: { amount: "19.00", currencyCode: "USD" } } as CartItem)).toEqual({ amount: "25.99", currencyCode: "CAD" }));
  });
  it("charges digital items a fixed local price, and the US price where there is none", () => {
    expect(["CA", "GB", "IE", "AU", "NZ"].map((r) => digitalPrice(999, "USD", r))).toEqual([
      { amount: 1399, currency: "CAD" }, { amount: 799, currency: "GBP" }, { amount: 899, currency: "EUR" }, { amount: 1499, currency: "AUD" }, { amount: 1499, currency: "AUD" }]);
    for (const region of ["US", "JM", undefined, "constructor"]) expect(digitalPrice(999, "USD", region)).toEqual({ amount: 999, currency: "USD" });
  });
  it("never adds sales in different currencies together", () => {
    expect(salesTotal([{ amount_paid: 999, currency: "USD" }, { amount_paid: 1399, currency: "CAD" }, { amount_paid: 999, currency: "usd" }])).toBe("USD $19.98 + CA$13.99");
  });
});
