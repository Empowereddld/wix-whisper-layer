import { describe, expect, it } from "vitest";
import { chooseEdition } from "@/lib/bookEditions";

describe("choosing a printed edition", () => {
  it("falls back to a language the chosen book is printed in", () => {
    const v = (language: string, format: string) => ({ node: { id: language + format, selectedOptions: [{ name: "Language", value: language }, { name: "Format", value: format }] } });
    const books = [{ handle: "one", variants: { edges: [v("English", "Paperback"), v("French", "Hardcover")] } }, { handle: "two", variants: { edges: [v("English", "Paperback")] } }] as never;
    expect(chooseEdition(books, { book: "one", language: "French", format: "Paperback" })?.variant.id).toBe("FrenchHardcover");
    expect(chooseEdition(books, { book: "two", language: "French" })?.variant.id).toBe("EnglishPaperback");
  });
});
