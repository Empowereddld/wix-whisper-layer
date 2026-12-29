import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MerchProduct } from "@/lib/merch";
import { useMerchCartStore } from "@/stores/merchCartStore";
import { useRegionStore } from "@/stores/regionStore";

type Price = { amount: number; currency: string };
type VariantRow = { id: string; title: string; selected_options: Array<{ name: string; value: string }>; prices: Record<string, Price>; print_ready: boolean; sort_order: number; images: SavedImage[] | null };
// site_url is this site's own checked copy; url keeps the earlier address for versions published before the copy existed.
type SavedImage = { url: string; site_url?: string; alt: string | null };
const toImage = (i: SavedImage) => ({ url: i.site_url ?? i.url, altText: i.alt });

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
      return (data ?? []).flatMap((p) => {
        const variants = ((p.merch_variants ?? []) as unknown as VariantRow[])
          .filter((v) => v.prices?.[region])
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((v) => ({
            id: v.id, title: v.title, availableForSale: true, selectedOptions: v.selected_options ?? [],
            price: { amount: (v.prices[region].amount / 100).toFixed(2), currencyCode: v.prices[region].currency },
            printReady: v.print_ready, images: (v.images ?? []).map(toImage),
          }));
        if (!variants.length) return [];
        const cheapest = variants.reduce((min, v) => (parseFloat(v.price.amount) < parseFloat(min.price.amount) ? v : min));
        return [{ node: {
          id: p.id, kind: p.kind === "book" ? "book" as const : "merch" as const, handle: p.handle, title: p.title, description: p.description ?? "",
          priceRange: { minVariantPrice: cheapest.price },
          images: { edges: ((p.images ?? []) as unknown as SavedImage[]).map((i) => ({ node: toImage(i) })) },
          variants: { edges: variants.map((node) => ({ node })) },
          options: (p.options ?? []) as Array<{ name: string; values: string[] }>,
        } }];
      });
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
