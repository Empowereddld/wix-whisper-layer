import { describe, expect, it } from "vitest";
import { TRANSLATED_BOOKS } from "./translatedBooks";

describe("translated book purchase destinations", () => {
  it("keeps each known edition connected to its own product rather than the storefront", () => {
    expect(Object.entries(TRANSLATED_BOOKS).map(([language, books]) => [language, books.map((book) => book.href)])).toEqual([
      ["French", ["https://www.amazon.ca/dp/B0DZCNPK9J", "https://www.amazon.ca/dp/B0G4DGGN5V"]],
      ["Spanish", ["https://www.amazon.com/dp/B0F12L8T4S"]],
      ["Persian", ["https://www.amazon.com/dp/1069763616"]],
      ["Czech", ["https://www.abebooks.com/9781069763600/Dan-Paper-Airplane-Camesha-Russell-1069763608/plp"]],
      ["Welsh", ["https://www.amazon.co.uk/dp/B0FR8Y17HG", "https://www.amazon.co.uk/dp/B0FR9K8JJT", "https://www.amazon.co.uk/dp/B0FRXSCBZN"]],
    ]);
  });
  it("routes the Czech edition to its own verified listing, not the mismatched Persian one", () => {
    expect(TRANSLATED_BOOKS.Czech.map((book) => book.href)).toEqual([
      "https://www.abebooks.com/9781069763600/Dan-Paper-Airplane-Camesha-Russell-1069763608/plp",
    ]);
    expect(TRANSLATED_BOOKS.Czech[0].href).not.toBe(TRANSLATED_BOOKS.Persian[0].href);
  });
});