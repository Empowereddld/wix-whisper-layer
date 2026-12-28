import toteFlatlay from "@/assets/tote-flatlay-desk.png.asset.json";

// Merch catalogue shape used by the shop pages. Products, prices and photos are
// read from the site's own catalogue; orders are printed by Gelato.
export interface MerchProduct {
  node: {
    id: string;
    kind: "merch" | "book";
    title: string;
    description: string;
    handle: string;
    priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
    images: { edges: Array<{ node: { url: string; altText: string | null } }> };
    variants: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          price: { amount: string; currencyCode: string };
          availableForSale: boolean;
          selectedOptions: Array<{ name: string; value: string }>;
          /** True once this option's print artwork is saved, so it can be paid for on this site. */
          printReady: boolean;
          legacyShopVariantId: string | null;
          /** This option's own photos, when it has them (each book edition has its own cover). */
          images: Array<{ url: string; altText: string | null }>;
        };
      }>;
    };
    options: Array<{ name: string; values: string[] }>;
  };
}

export type RegionCode = "CA" | "US" | "GB" | "IE" | "AU" | "NZ";

const EU_ISO_CODES = new Set([
  "AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT",
  "LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE",
]);
/** Delivery countries offered at checkout for each region. */
export const REGION_COUNTRIES: Record<RegionCode, string[]> = {
  CA: ["CA"], US: ["US"], GB: ["GB"], IE: [...EU_ISO_CODES].sort(), AU: ["AU"], NZ: ["NZ"],
};

/** Best first guess of the visitor's region from their browser language; they can change it any time. */
export function detectBuyerCountry(): RegionCode {
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const iso = (tag || "").split("-")[1]?.toUpperCase();
    if (!iso) continue;
    if (iso === "CA" || iso === "US" || iso === "GB" || iso === "AU" || iso === "NZ") return iso;
    if (EU_ISO_CODES.has(iso)) return "IE";
  }
  return "US";
}

export function formatMerchPrice(amount: string, currencyCode: string) {
  const formatted = new Intl.NumberFormat("en", { style: "currency", currency: currencyCode }).format(parseFloat(amount));
  // Explicitly label US dollars so visitors see "USD $22.00".
  return currencyCode === "USD" ? `USD ${formatted}` : formatted;
}

export const formatMinor = (amount: number, currencyCode: string) => formatMerchPrice((amount / 100).toFixed(2), currencyCode);

// Extra site-hosted mockups appended to a product's saved gallery.
const EXTRA_IMAGES: Record<string, Array<{ url: string; altText: string | null }>> = {
  "tote-bag-1-in-14-dld-awareness-tote-bag": [
    {
      url: toteFlatlay.url,
      altText: "1 in 14 DLD awareness tote bag styled on a desk with a book and coffee",
    },
  ],
};

export function getProductImages(product: MerchProduct["node"]) {
  return [...product.images.edges.map((e) => e.node).filter((n) => !!n?.url), ...(EXTRA_IMAGES[product.handle] ?? [])];
}

export function getFirstImage(product: MerchProduct["node"]) {
  return getProductImages(product)[0]?.url ?? "";
}

/** Saved photos come in two sizes; small slots load the small one. */
export function merchImageUrl(url: string, width: number) {
  if (url.startsWith("https://cdn.shopify.com/")) return `${url}${url.includes("?") ? "&" : "?"}width=${width <= 700 ? 600 : 1200}`;
  return width <= 700 ? url.replace(/-1200\.webp$/, "-600.webp") : url;
}

// Until every product's print artwork is saved, checkout falls back to the previous shop checkout.
const LEGACY_SHOP = "https://wix-whisper-layer-8yzs2.myshopify.com";
export function legacyCheckoutUrl(items: Array<{ legacyShopVariantId: string | null; quantity: number }>) {
  if (items.some((i) => !i.legacyShopVariantId)) return null;
  return `${LEGACY_SHOP}/cart/${items.map((i) => `${i.legacyShopVariantId}:${i.quantity}`).join(",")}`;
}
