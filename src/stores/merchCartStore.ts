import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { isSiteImage, type MerchProduct } from "@/lib/merch";

export interface CartItem {
  product: MerchProduct;
  variantId: string;
  variantTitle: string;
  price: { amount: string; currencyCode: string };
  quantity: number;
  selectedOptions: Array<{ name: string; value: string }>;
}

export const MAX_PER_ITEM = 10;

interface MerchCartStore {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: CartItem) => Promise<void>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => void;
  getItemCount: () => number;
  getSubtotal: () => number;
}

/** Drops photo addresses on other hosts from a saved cart before anything can load them. Lines and quantities are kept. */
const withSiteImagesOnly = (item: CartItem): CartItem => {
  const node = item.product.node;
  return { ...item, product: { ...item.product, node: {
    ...node,
    images: { edges: (node.images?.edges ?? []).filter((e) => isSiteImage(e?.node?.url)) },
    variants: { edges: (node.variants?.edges ?? []).filter((e) => e?.node).map((e) => ({ node: { ...e.node, images: (e.node.images ?? []).filter((i) => isSiteImage(i?.url)) } })) },
  } } };
};

// The cart lives in this browser only. Prices shown here are a reminder: the
// amount charged is always worked out again on the server at checkout.
export const useMerchCartStore = create<MerchCartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      addItem: async (item) => {
        const existing = get().items.find((i) => i.variantId === item.variantId);
        const quantity = Math.min(MAX_PER_ITEM, (existing?.quantity ?? 0) + item.quantity);
        set({
          items: existing
            ? get().items.map((i) => (i.variantId === item.variantId ? { ...i, quantity } : i))
            : [...get().items, { ...item, quantity }],
        });
      },
      updateQuantity: async (variantId, quantity) => {
        if (quantity <= 0) { await get().removeItem(variantId); return; }
        set({ items: get().items.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(MAX_PER_ITEM, quantity) } : i)) });
      },
      removeItem: async (variantId) => { set({ items: get().items.filter((i) => i.variantId !== variantId) }); },
      clearCart: () => set({ items: [] }),
      getItemCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
      getSubtotal: () => get().items.reduce((sum, item) => sum + parseFloat(item.price.amount) * item.quantity, 0),
    }),
    {
      name: "edld-merch-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
      merge: (saved, current) => ({ ...current, items: ((saved as Partial<MerchCartStore> | undefined)?.items ?? []).map(withSiteImagesOnly) }),
    }
  )
);
