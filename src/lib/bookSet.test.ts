import { describe, expect, it } from "vitest";
import type { MerchProduct } from "@/lib/merch";
import { BOOK_SET, bookSetProduct, savingLabel } from "./bookSet";
import { shopItems } from "./shopCatalogue";

const books = (cad = "18.99", ready = true): MerchProduct[] => BOOK_SET.contents.map((id, i) => ({ node: {
  id: `p${i}`, kind: "book", handle: `b${i}`, title: `Book ${i}`, description: "", usdPrice: 14, priceRange: { minVariantPrice: { amount: cad, currencyCode: "CAD" } }, images: { edges: [] }, options: [],
  variants: { edges: [{ node: { id, title: "English / Paperback", price: { amount: cad, currencyCode: "CAD" }, availableForSale: true, selectedOptions: [], printReady: i === 2 ? ready : true, images: [{ url: `/b${i}-1200.webp`, altText: null }] } }] },
} }));

describe("five-book set in the shop", () => {
  it("costs CA$84.95 in Canada and saves CA$10 against CA$94.95", () => {
    const { node } = bookSetProduct(books(), "CA")!;
    expect(node.priceRange.minVariantPrice).toEqual({ amount: "84.95", currencyCode: "CAD" });
    expect(savingLabel(node)).toBe("Save CA$10 vs CA$94.95 separately");
    expect(node.images.edges).toHaveLength(5);
  });
  it("claims no saving when the books cost no more on their own", () => {
    expect(savingLabel(bookSetProduct(books("16.99"), "CA")!.node)).toBeNull();
  });
  it("is not offered in any other region, or when a book is missing", () => {
    for (const region of ["US", "GB", "IE", "AU", "NZ"]) expect(bookSetProduct(books(), region)).toBeNull();
    expect(bookSetProduct(books().slice(1), "CA")).toBeNull();
  });
  it("cannot be bought while one of its books is unavailable", () => {
    expect(bookSetProduct(books("18.99", false), "CA")!.node.variants.edges[0].node.printReady).toBe(false);
  });
  it("is listed with the storybooks and opens its own page", () => {
    const item = shopItems([...books(), bookSetProduct(books(), "CA")!], [], "CA").find((i) => i.set)!;
    expect(item).toMatchObject({ category: "books", price: "CA$84.95", to: "/shop/merch/living-life-with-dld-five-book-set" });
  });
});
