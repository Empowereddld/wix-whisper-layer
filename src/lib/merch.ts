import toteFlatlay from "@/assets/tote-flatlay-desk.png.asset.json";

// Merch catalogue shape used by the shop pages. Products, prices and photos are
// read from the site's own catalogue; orders are printed by Gelato.
export interface MerchProduct {
  node: {
    id: string;
    kind: "merch" | "book" | "set";
    title: string;
    description: string;
    handle: string;
    priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
    /** Lowest price in US dollars, only for ordering products priced in different currencies. */
    usdPrice?: number;
    /** Only for a set: what its items cost bought one by one, in minor units. */
    separately?: number;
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

const regionFor = (iso: string): RegionCode | null =>
  EU_ISO_CODES.has(iso) ? "IE" : iso in REGION_COUNTRIES ? (iso as RegionCode) : null;

// The clock is a better clue than the language: many people in Canada use a browser set to US English.
const ZONES: Array<[RegionCode, RegExp]> = [
  ["CA", /^(Canada\/|America\/(Toronto|Montreal|Vancouver|Edmonton|Calgary|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit|Thunder_Bay|Glace_Bay|Goose_Bay|Swift_Current|Dawson|Fort_Nelson|Inuvik|Cambridge_Bay|Rankin_Inlet|Resolute|Blanc-Sablon|Creston|Atikokan|Dawson_Creek)$)/],
  ["GB", /^Europe\/(London|Belfast)$/], ["AU", /^Australia\//], ["NZ", /^Pacific\/(Auckland|Chatham)$/],
];

/** Instant guess from the browser's clock and language, used until the network answers or when it cannot. */
export function guessBuyerCountry(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone, languages = navigator.languages?.length ? navigator.languages : [navigator.language]): RegionCode {
  const zone = ZONES.find(([, pattern]) => pattern.test(timeZone ?? ""));
  if (zone) return zone[0];
  for (const tag of languages) {
    const region = regionFor((tag || "").split("-")[1]?.toUpperCase() ?? "");
    if (region) return region;
  }
  return "US";
}

/** The country the visitor is connecting from, answered by the site's own network. Null when it cannot tell. */
export async function detectBuyerCountry(): Promise<RegionCode | null> {
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 3000);
  try {
    const response = await fetch("/cdn-cgi/trace", { signal: abort.signal });
    const iso = (await response.text()).match(/^loc=([A-Z]{2})$/m)?.[1];
    if (!iso || iso === "XX") return null;
    // Countries without their own prices see US dollars.
    return regionFor(iso) ?? "US";
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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

/** Shop photos are only ever loaded from this site; saved carts and old records may still name another host. */
export const isSiteImage = (url: unknown): url is string => typeof url === "string" && /^\/(?![/\\])/.test(url);

export function getProductImages(product: MerchProduct["node"]) {
  return [...(product.images?.edges ?? []).map((e) => e?.node).filter((n) => isSiteImage(n?.url)), ...(EXTRA_IMAGES[product.handle] ?? [])];
}

export function getFirstImage(product: MerchProduct["node"]) {
  return getProductImages(product)[0]?.url ?? "";
}

/** Saved photos come in two sizes; small slots load the small one. */
export function merchImageUrl(url: string, width: number) {
  return width <= 700 ? url.replace(/-1200\.webp$/, "-600.webp") : url;
}
