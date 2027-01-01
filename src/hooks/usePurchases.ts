import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { WAITING_LIST_ID } from "@/lib/waitingList";
import { supabase } from "@/integrations/supabase/client";

export interface Product {
  id: string;
  resource_id: string;
  price: number;
  stripe_price_id: string | null;
  currency: string;
  is_active: boolean;
  tax_rate: number | null;
  created_at: string;
}

export interface Purchase {
  id: string;
  user_id: string;
  resource_id: string;
  product_id: string;
  stripe_payment_intent_id: string | null;
  amount_paid: number;
  currency: string;
  status: string;
  access_status: string;
  purchased_at: string;
}

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .then(({ data }) => {
        if (data) setProducts(data as Product[]);
        setLoading(false);
      });
  }, []);

  const priceMap = useMemo(() => {
    const map: Record<string, Product> = {};
    products.forEach((p) => {
      map[p.resource_id] = p;
    });
    return map;
  }, [products]);

  return { products, priceMap, loading };
}

export function usePurchases(userId?: string) {
  const [result, setResult] = useState<{
    userId: string;
    purchases: Purchase[];
    guide: "owned" | "none" | "unknown";
  }>();
  const request = useRef(0);

  const fetchPurchases = useCallback(async () => {
    const current = ++request.current;
    if (!userId) { setResult(undefined); return; }
    let purchases: Purchase[] = [];
    let guide: "owned" | "none" | "unknown" = "unknown";
    try {
      const { data } = await supabase.from("purchases").select("*")
        .eq("user_id", userId).eq("status", "completed");
      if (current !== request.current) return;
      purchases = (data as Purchase[] | null) ?? [];
      if (purchases.some((p) => p.user_id === userId && p.resource_id === WAITING_LIST_ID && p.access_status === "active")) {
        guide = "owned";
      } else {
        // Guest orders stay private. Never query orders by an email from the browser.
        const check = await supabase.functions.invoke("generate-download-url", {
          body: { resource_id: WAITING_LIST_ID, check_access: true },
        });
        if (!check.error && typeof check.data?.has_access === "boolean")
          guide = check.data.has_access ? "owned" : "none";
      }
    } catch {
      // A failed check must not invite an existing buyer to pay again.
    }
    if (current === request.current) setResult({ userId, purchases, guide });
  }, [userId]);

  useEffect(() => {
    void fetchPurchases();
    return () => { request.current++; };
  }, [fetchPurchases]);

  const active = userId && result?.userId === userId ? result : undefined;
  const purchasedResourceIds = useMemo(() => {
    const ids = new Set(active?.purchases.map((p) => p.resource_id));
    if (active?.guide === "owned") ids.add(WAITING_LIST_ID);
    else ids.delete(WAITING_LIST_ID);
    return ids;
  }, [active]);
  return {
    purchases: active?.purchases ?? [], purchasedResourceIds, loading: !!userId && !active,
    guideCheckFailed: active?.guide === "unknown", refetch: fetchPurchases,
  };
}
