import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getFirstImage, isSiteImage, merchImageUrl, type MerchProduct } from "@/lib/merch";
import { BOOK_SET, bookSetProduct } from "@/lib/bookSet";
import { type CartItem, useMerchCartStore } from "@/stores/merchCartStore";
import { getCountryOption, useRegionStore } from "@/stores/regionStore";

type Price = { amount: number; currency: string };
type VariantRow = { id: string; title: string; selected_options: Array<{ name: string; value: string }>; prices: Record<string, Price>; print_ready: boolean; sort_order: number; images: SavedImage[] | null };
// site_url is this site's own checked copy. url may be an archived address elsewhere, which is never loaded.
type SavedImage = { url: string; site_url?: string; alt: string | null };
const siteImages = (images: SavedImage[] | null) => (images ?? []).flatMap((i) => {
  const url = [i.site_url, i.url].find(isSiteImage);
  return url ? [{ url, altText: i.alt }] : [];
});

/** The merch catalogue for the visitor's region, priced from the saved regional prices. */
export const useMerchProducts = () => {
  const region = useRegionStore((s) => s.countryCode);
  return useQuery<MerchProduct[], Error>({
    queryKey: ["merch-products", region],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("merch_products")
        .select("id,kind,handle,title,description,options,images,merch_variants(id,title,selected_options,prices,print_ready,sort_order,images)")
        .order("sort_order");
      if (error) throw new Error("Unable to load merch.");
      const products = (data ?? []).flatMap((p): MerchProduct[] => {
        const rows = (p.merch_variants ?? []) as unknown as VariantRow[];
        const usd = rows.flatMap((v) => v.prices?.US ? [v.prices.US.amount / 100] : []);
        const variants = rows
          .filter((v) => v.prices?.[region])
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((v) => ({
            id: v.id, title: v.title, availableForSale: true, selectedOptions: v.selected_options ?? [],
            price: { amount: (v.prices[region].amount / 100).toFixed(2), currencyCode: v.prices[region].currency },
            printReady: v.print_ready, images: siteImages(v.images),
          }));
        if (!variants.length) return [];
        const cheapest = variants.reduce((min, v) => (parseFloat(v.price.amount) < parseFloat(min.price.amount) ? v : min));
        return [{ node: {
          id: p.id, kind: p.kind === "book" ? "book" as const : "merch" as const, handle: p.handle, title: p.title, description: p.description ?? "",
          priceRange: { minVariantPrice: cheapest.price },
          ...(usd.length ? { usdPrice: Math.min(...usd) } : {}),
          images: { edges: siteImages(p.images as unknown as SavedImage[]).map((node) => ({ node })) },
          variants: { edges: variants.map((node) => ({ node })) },
          options: (p.options ?? []) as Array<{ name: string; values: string[] }>,
        } }];
      });
      const set = bookSetProduct(products, region);
      return set ? [...products, set] : products;
    },
    staleTime: 1000 * 60 * 5,
    retry: 2,
    refetchOnReconnect: true,
  });
};

export const useMerchProduct = (handle: string | undefined) => {
  const query = useMerchProducts();
  return { ...query, data: query.data?.find((p) => p.node.handle === handle)?.node ?? null };
};

/**
 * Cart items that cannot be paid for right now, checked against the current
 * catalogue because the saved cart may be older than the last change. While the
 * catalogue is loading nothing is flagged: the server checks again before payment.
 */
export const useUnavailableCartItems = (): Set<string> => {
  const { data } = useMerchProducts();
  const items = useMerchCartStore((s) => s.items);
  if (!data) return new Set();
  const ready = new Set(data.flatMap((p) => p.node.variants.edges.filter((v) => v.node.printReady).map((v) => v.node.id)));
  return new Set(items.map((i) => i.variantId).filter((id) => !ready.has(id)));
};

/**
 * The price for a cart line in the visitor's current region, looked up by its option id. The saved price may be older
 * or in another currency, so it is only used until the catalogue has loaded or when the option is no longer sold.
 */
export const useCartItemPrice = () => {
  const { data } = useMerchProducts();
  return (item: CartItem): CartItem["price"] =>
    data?.flatMap((p) => p.node.variants.edges).find((v) => v.node.id === item.variantId)?.node.price ?? item.price;
};

/** True for the book set outside Canada: it has no price there, so it cannot be bought or added up with other items. */
export const useSetNotSoldHere = () => {
  const region = useRegionStore((s) => s.countryCode);
  return (variantId: string) => variantId === BOOK_SET.id && !BOOK_SET.prices[region];
};

/** The cart total before shipping, in the visitor's currency. */
export const useCartSubtotal = () => {
  const priceOf = useCartItemPrice();
  const notSoldHere = useSetNotSoldHere();
  const region = useRegionStore((s) => s.countryCode);
  const items = useMerchCartStore((s) => s.items).filter((i) => !notSoldHere(i.variantId));
  return {
    amount: items.reduce((sum, i) => sum + parseFloat(priceOf(i).amount) * i.quantity, 0).toFixed(2),
    currency: items[0] ? priceOf(items[0]).currencyCode : getCountryOption(region).currency,
  };
};

/**
 * The photo for a cart line, looked up by its option id in the current catalogue. Until that has loaded, or when the
 * option is no longer sold, it uses the saved photo if this site hosts it, otherwise a neutral placeholder.
 */
export const useCartItemImage = () => {
  const { data } = useMerchProducts();
  return (item: CartItem): string => {
    const product = data?.find((p) => p.node.variants.edges.some((v) => v.node.id === item.variantId))?.node;
    const current = product && (product.variants.edges.find((v) => v.node.id === item.variantId)?.node.images[0]?.url ?? getFirstImage(product));
    return merchImageUrl(current || getFirstImage(item.product.node), 200) || "/placeholder.svg";
  };
};
