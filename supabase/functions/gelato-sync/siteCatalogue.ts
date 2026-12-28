import type { GelatoProductRow } from "./handler.ts";

// Turns the synced Gelato products into what shoppers see. No network or database here, so it is fully testable.

export type Price = { amount: number; currency: string };
/** The shop's own record of a product: photos, and each option's price per region. */
export type ShopProduct = {
  id: string; handle: string; description: string; images: string[];
  variants: { id: string; available: boolean; options: { name: string; value: string }[]; prices: Record<string, Price> }[];
};
export type SiteVariant = {
  id: string; product_id: string; title: string; selected_options: { name: string; value: string }[]; product_uid: string;
  prices: Record<string, Price>; images: { url: string; alt: string | null }[]; sort_order: number; legacy_shop_variant_id: string; is_active: true;
};
export type SiteProduct = {
  id: string; handle: string; kind: "merch" | "book"; title: string; description: string;
  options: { name: string; values: string[] }[]; images: { url: string; alt: string | null }[]; sort_order: number; is_active: true;
};
export type SiteCatalogue = { products: SiteProduct[]; variants: SiteVariant[]; unplaced: string[] };

// The five books. Every edition in Gelato is its own product; here they become one book with language and format options.
export const BOOKS = [
  { id: "b0000000-0000-4000-8000-000000000001", handle: "dan-and-the-paper-airplane", title: "Dan and the Paper Airplane",
    description: "A picture book that helps children recognize language challenges and experience what it feels like to live with DLD.",
    editions: { English: "dan and the paper airplane", French: "dan et l'avion en papier", Spanish: "dan y el avión de papel", Welsh: "dan a'r awyren bapur", Czech: "dan a letadlo z papíru",
      Chinese: "丹和纸飞机", Persian: "دَن و هواپیمای کاغذی", "Arabic and English": "دان والطائرة الورقية", "Jamaican Creole and English": "dan an di piepa ierplien" } },
  { id: "b0000000-0000-4000-8000-000000000002", handle: "dan-and-daria-make-friends", title: "Dan & Daria Make Friends",
    description: "A story about friendship, self-advocacy, and being brave for children with Developmental Language Disorder.",
    editions: { English: "dan and daria make friends", French: "dan et daria deviennent des amis", Welsh: "dan a daria yn gwneud ffrindiau", "Jamaican Creole and English": "dan an daria mek som frenz" } },
  { id: "b0000000-0000-4000-8000-000000000003", handle: "dan-and-daria-go-to-a-birthday-party", title: "Dan and Daria Go to a Birthday Party",
    description: "Explores what DLD looks like in social settings and helps children find their voice through the Pause Button strategy.",
    editions: { English: "dan and daria go to a birthday party", Welsh: "dan a daria yn mynd i barti pen-blwydd", "Jamaican Creole and English": "dan an daria gu a waahn bortdie paati" } },
  { id: "b0000000-0000-4000-8000-000000000004", handle: "dan-and-daria-and-the-theatre-exchange", title: "Dan & Daria and the Theatre Exchange",
    description: "A story about being brave when words are hard, exploring anxiety, self-advocacy, and finding people who understand DLD.",
    editions: { English: "dan and daria and the theatre exchange" } },
  { id: "b0000000-0000-4000-8000-000000000005", handle: "parent-guidebook-dan-and-the-paper-airplane", title: "Dan and the Paper Airplane: Parent Guidebook",
    description: "A practical companion for parents with conversation prompts, strategies, and confidence-building activities to use alongside Dan and the Paper Airplane.",
    editions: { English: "parent guidebook: dan and the paper airplane" } },
] as { id: string; handle: string; title: string; description: string; editions: Record<string, string> }[];

const LANGUAGE_NAMES: Record<string, string> = {
  english: "English", français: "French", french: "French", español: "Spanish", spanish: "Spanish", cymraeg: "Welsh", welsh: "Welsh", čeština: "Czech", czech: "Czech",
  简体中文: "Chinese", chinese: "Chinese", فارسی: "Persian", persian: "Persian", arabic: "Arabic", italian: "Italian", italiano: "Italian", catalan: "Catalan", català: "Catalan",
  "jamaican creole": "Jamaican Creole", "arabic and english": "Arabic and English", "jamaican creole and english": "Jamaican Creole and English",
};
const norm = (value: string) => value.normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/&/g, "and").replace(/\s+/g, " ").trim();

/** Reads the book, language and format from an edition's name, such as "Dan and Daria Make Friends — French (Paperback)". */
export function readBookTitle(title: string): { book: (typeof BOOKS)[number]; language: string; format: "Paperback" | "Hardcover" } | null {
  const match = title.match(/^(.*?)\s*\((paperback|hardcover)\)\s*$/i);
  if (!match) return null;
  const format = match[2].toLowerCase() === "paperback" ? "Paperback" : "Hardcover";
  const [name, suffix] = match[1].split(/\s+[—–]\s+/);
  for (const book of BOOKS) {
    const edition = Object.entries(book.editions).find(([, known]) => norm(known) === norm(name));
    if (!edition) continue;
    if (!suffix) return { book, language: edition[0], format };
    const language = LANGUAGE_NAMES[norm(suffix)];
    return language ? { book, language, format } : null;
  }
  return null;
}

const noDash = (value: string) => value.replace(/\s*—\s*/g, ", ").replace(/\s+/g, " ").trim();
const isBook = (row: GelatoProductRow) => /\((paperback|hardcover)\)\s*$/i.test(row.title) || row.variants.some(v => v.product_uid?.startsWith("photobooks-"));

/** Only products that are live in Gelato, published in the shop and priced can be sold; the rest are named in `unplaced`. */
export function buildSiteCatalogue(rows: GelatoProductRow[], shop: ShopProduct[]): SiteCatalogue {
  const shopById = new Map(shop.map(p => [p.id, p]));
  const products: SiteProduct[] = [];
  const variants: SiteVariant[] = [];
  const unplaced: string[] = [];
  const books = new Map<string, { language: string; format: string; variant: SiteVariant }[]>();
  let order = 20;

  for (const row of rows) {
    const sold = row.status === "active" && row.shop_product_id ? shopById.get(row.shop_product_id) : undefined;
    const images = (sold?.images ?? []).map(url => ({ url, alt: null }));
    const usable = (sold ? row.variants : []).flatMap(v => {
      const priced = sold!.variants.find(s => s.id === v.shop_variant_id);
      return v.connected && !v.hidden && v.product_uid && priced?.available && Object.keys(priced.prices).length ? [{ v, priced }] : [];
    });
    if (!sold || !usable.length) { unplaced.push(row.title); continue; }

    if (isBook(row)) {
      const read = readBookTitle(row.title);
      const editions = read ? books.get(read.book.id) ?? [] : [];
      if (!read || editions.some(e => e.language === read.language && e.format === read.format)) { unplaced.push(row.title); continue; }
      const { v, priced } = usable[0];
      books.set(read.book.id, [...editions, { language: read.language, format: read.format, variant: {
        id: v.id, product_id: read.book.id, title: `${read.language} / ${read.format}`, product_uid: v.product_uid!,
        selected_options: [{ name: "Language", value: read.language }, { name: "Format", value: read.format }],
        prices: priced.prices, images, sort_order: 0, legacy_shop_variant_id: priced.id, is_active: true,
      } }]);
      continue;
    }

    usable.forEach(({ v, priced }) => variants.push({
      id: v.id, product_id: row.id, title: v.title, selected_options: priced.options, product_uid: v.product_uid!,
      prices: priced.prices, images: [], sort_order: sold.variants.indexOf(priced) + 1, legacy_shop_variant_id: priced.id, is_active: true,
    }));
    const names = [...new Set(usable.flatMap(({ priced }) => priced.options.map(o => o.name)))];
    products.push({
      id: row.id, handle: sold.handle, kind: "merch", title: noDash(row.title), description: noDash(sold.description), images, sort_order: order++, is_active: true,
      options: names.map(name => ({ name, values: [...new Set(sold.variants.flatMap(s => s.options.filter(o => o.name === name).map(o => o.value)))]
        .filter(value => usable.some(({ priced }) => priced.options.some(o => o.name === name && o.value === value))) })),
    });
  }

  BOOKS.forEach((book, index) => {
    const editions = books.get(book.id);
    if (!editions) return;
    const languages = [...new Set(editions.map(e => e.language))].sort((a, b) => a === "English" ? -1 : b === "English" ? 1 : a.localeCompare(b));
    const formats = ["Paperback", "Hardcover"].filter(format => editions.some(e => e.format === format));
    editions.sort((a, b) => languages.indexOf(a.language) - languages.indexOf(b.language) || formats.indexOf(a.format) - formats.indexOf(b.format));
    editions.forEach((e, i) => variants.push({ ...e.variant, sort_order: i + 1 }));
    products.push({
      id: book.id, handle: book.handle, kind: "book", title: book.title, description: book.description, images: editions[0].variant.images,
      options: [{ name: "Language", values: languages }, { name: "Format", values: formats }], sort_order: 100 + index, is_active: true,
    });
  });
  return { products, variants, unplaced };
}

// deno-lint-ignore no-explicit-any
type ShopAnswer = any;
const numericId = (gid: unknown) => typeof gid === "string" ? gid.split("/").pop() ?? "" : "";
const lasting = (url: unknown): url is string => typeof url === "string" && url.startsWith("https://cdn.shopify.com/");

/** Combines the shop's answer for each region into one record per product. */
export function mergeShopRegions(answers: Record<string, ShopAnswer[]>): ShopProduct[] {
  const merged = new Map<string, ShopProduct>();
  for (const [region, nodes] of Object.entries(answers)) for (const node of nodes) {
    const id = numericId(node?.id);
    if (!id || typeof node.handle !== "string") continue;
    const product: ShopProduct = merged.get(id) ?? { id, handle: node.handle, description: typeof node.description === "string" ? node.description.slice(0, 20000) : "",
      images: (node.images?.nodes ?? []).map((i: ShopAnswer) => i?.url).filter(lasting).slice(0, 6), variants: [] };
    merged.set(id, product);
    for (const v of node.variants?.nodes ?? []) {
      const amount = Math.round(Number(v?.price?.amount) * 100);
      const currency = v?.price?.currencyCode;
      if (!Number.isInteger(amount) || amount <= 0 || !/^[A-Z]{3}$/.test(currency ?? "")) continue;
      let variant = product.variants.find(existing => existing.id === numericId(v.id));
      if (!variant) product.variants.push(variant = { id: numericId(v.id), available: false, options: (v.selectedOptions ?? []).map((o: ShopAnswer) => ({ name: String(o.name), value: String(o.value) })), prices: {} });
      variant.available ||= v.availableForSale === true;
      variant.prices[region] = { amount, currency };
    }
  }
  return [...merged.values()];
}
