import { describe, expect, it } from "vitest";
import type { GelatoProductRow } from "../../supabase/functions/gelato-sync/handler";
import { compareWithSite, looksPartial } from "../../supabase/functions/gelato-sync/siteCatalogue";
import { chooseEdition } from "@/lib/bookEditions";

const product = (title: string, ids: string[], over: Partial<GelatoProductRow> = {}, uid = "uid_1") =>
  ({ id: title, title, status: "active", variants: ids.map(id => ({ id, title: id, product_uid: uid, shop_variant_id: null, connected: true, hidden: false })), ...over }) as GelatoProductRow;
const option = (id: string, over = {}) => ({ id, product_id: "p", product_uid: "uid_1", is_active: true, ...over });

describe("Gelato products and the site catalogue", () => {
  it("changes nothing for options Gelato still prints, and never proposes prices, photos or wording", () => {
    expect(compareWithSite([product("Tote", ["a"])], [option("a")])).toEqual({ changedUid: [], close: [], reopen: [], onSite: 1, unplaced: [] });
  });
  it("names new products and new options for review instead of listing them", () => {
    const changes = compareWithSite([product("Tote", ["a", "b"]), product("Mug", ["c"]), product("Draft", ["d"], { status: "created" })], [option("a")]);
    expect(changes.unplaced).toEqual(["Tote (b)", "Mug", "Draft"]);
    expect(changes.onSite).toBe(1);
  });
  it("reports a changed Gelato product code and closes options Gelato no longer prints", () => {
    expect(compareWithSite([product("Tote", ["a"], {}, "uid_2")], [option("a"), option("gone")])).toMatchObject({ changedUid: [{ id: "a", product_uid: "uid_2" }], close: ["gone"] });
  });
  it("treats a large sudden loss as an incomplete answer", () => {
    expect(looksPartial(20, 44)).toBe(true);
    expect(looksPartial(2, 44)).toBe(false);
  });
  it("falls back to a language the chosen book is printed in", () => {
    const v = (language: string, format: string) => ({ node: { id: language + format, selectedOptions: [{ name: "Language", value: language }, { name: "Format", value: format }] } });
    const books = [{ handle: "one", variants: { edges: [v("English", "Paperback"), v("French", "Hardcover")] } }, { handle: "two", variants: { edges: [v("English", "Paperback")] } }] as never;
    expect(chooseEdition(books, { book: "one", language: "French", format: "Paperback" })?.variant.id).toBe("FrenchHardcover");
    expect(chooseEdition(books, { book: "two", language: "French" })?.variant.id).toBe("EnglishPaperback");
  });
});
