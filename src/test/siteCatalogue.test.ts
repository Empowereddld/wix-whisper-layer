import { describe, expect, it } from "vitest";
import type { GelatoProductRow } from "../../supabase/functions/gelato-sync/handler";
import { buildSiteCatalogue, mergeShopRegions, readBookTitle } from "../../supabase/functions/gelato-sync/siteCatalogue";
import { chooseEdition } from "@/lib/bookEditions";

let n = 0;
function edition(title: string, over: Partial<GelatoProductRow> = {}) {
  const k = String(++n);
  const row = { id: `p${k}`, title, status: "active", shop_product_id: k, variants: [{ id: `v${k}`, title: "20x20 cm", product_uid: "photobooks-softcover_x", shop_variant_id: `9${k}`, connected: true, hidden: false }], ...over } as GelatoProductRow;
  const node = (amount: string, currencyCode: string) => ({ id: `gid://shopify/Product/${k}`, handle: `h-${k}`, description: "", images: { nodes: [{ url: `https://cdn.shopify.com/${k}.webp` }, { url: "https://elsewhere.example/x.png" }] },
    variants: { nodes: [{ id: `gid://shopify/ProductVariant/9${k}`, availableForSale: true, selectedOptions: [], price: { amount, currencyCode } }] } });
  return { row, CA: node("18.99", "CAD"), US: node("14.0", "USD") };
}
const build = (items: ReturnType<typeof edition>[]) => buildSiteCatalogue(items.map(i => i.row), mergeShopRegions({ CA: items.map(i => i.CA), US: items.map(i => i.US) }));

describe("Gelato books on the site", () => {
  it("recognises each edition's book, language and format from its Gelato name", () => {
    const read = (t: string) => { const r = readBookTitle(t); return r && [r.book.handle, r.language, r.format]; };
    expect(read("Dan et l’avion en papier — Français (Hardcover)")).toEqual(["dan-and-the-paper-airplane", "French", "Hardcover"]);
    expect(read("丹和纸飞机 — 简体中文 (Paperback)")).toEqual(["dan-and-the-paper-airplane", "Chinese", "Paperback"]);
    expect(read("دَن و هواپیمای کاغذی — فارسی (Paperback)")).toEqual(["dan-and-the-paper-airplane", "Persian", "Paperback"]);
    expect(read("دان والطائرة الورقية — Arabic & English (Paperback)")).toEqual(["dan-and-the-paper-airplane", "Arabic and English", "Paperback"]);
    expect(read("Dan an Daria Mek Som Frenz (Paperback)")).toEqual(["dan-and-daria-make-friends", "Jamaican Creole and English", "Paperback"]);
    expect(read("Dan and Daria and the Theatre Exchange — Spanish (Paperback)")).toEqual(["dan-and-daria-and-the-theatre-exchange", "Spanish", "Paperback"]);
    expect(read("Parent Guidebook: Dan and the Paper Airplane (Hardcover)")).toEqual(["parent-guidebook-dan-and-the-paper-airplane", "English", "Hardcover"]);
    expect(read("Something Else (Paperback)")).toBeNull();
  });
  it("groups editions under one book with regional prices, English first", () => {
    const site = build([edition("Dan a’r Awyren Bapur — Cymraeg (Paperback)"), edition("Dan and the Paper Airplane — English (Hardcover)")]);
    expect(site.products).toHaveLength(1);
    expect(site.products[0].options[0]).toEqual({ name: "Language", values: ["English", "Welsh"] });
    expect(site.variants[0].prices).toEqual({ CA: { amount: 1899, currency: "CAD" }, US: { amount: 1400, currency: "USD" } });
    expect(site.variants[0].images).toHaveLength(1);
    expect(site.unplaced).toEqual([]);
  });
  it("keeps drafts, repeated editions and unknown books off the site and names them", () => {
    const site = build([edition("Dan and Daria Make Friends (Paperback)"), edition("Dan and Daria Make Friends (Paperback)"), edition("Mystery (Paperback)"), edition("Draft (Paperback)", { status: "created", shop_product_id: null })]);
    expect(site.variants).toHaveLength(1);
    expect(site.unplaced).toHaveLength(3);
  });
  it("lists any other new Gelato product as merch", () => {
    const mug = edition("Mug"); mug.row.variants[0].product_uid = "mug_x";
    expect(build([mug]).products[0]).toMatchObject({ kind: "merch", handle: mug.CA.handle, title: "Mug" });
  });
  it("falls back to a language the chosen book is printed in", () => {
    const v = (language: string, format: string) => ({ node: { id: language + format, selectedOptions: [{ name: "Language", value: language }, { name: "Format", value: format }] } });
    const books = [{ handle: "one", variants: { edges: [v("English", "Paperback"), v("French", "Hardcover")] } }, { handle: "two", variants: { edges: [v("English", "Paperback")] } }] as never;
    expect(chooseEdition(books, { book: "one", language: "French", format: "Paperback" })?.variant.id).toBe("FrenchHardcover");
    expect(chooseEdition(books, { book: "two", language: "French" })?.variant.id).toBe("EnglishPaperback");
  });
});
