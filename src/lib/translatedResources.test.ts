import { describe, expect, it } from "vitest";
import { translationsForLanguage, translatedResourcePath, TRANSLATED_LANGUAGES, languageFromCode, translatedCollectionCounts } from "./translatedResources";
import { TRANSLATED_BOOKS, UPCOMING_BOOKS } from "./translatedBooks";

describe("public translated resource connections", () => {
  it("automatically groups only published resources by their assigned language", () => {
    const items = [
      { id: "french", languages: ["French"], is_published: true },
      { id: "draft", languages: ["French"], is_published: false },
      { id: "spanish", languages: ["Spanish"], is_published: true },
      { id: "multilingual", languages: ["French", "Welsh"], is_published: true },
    ];
    expect(translationsForLanguage(items, "French").map((item) => item.id)).toEqual(["french", "multilingual"]);
    expect(translationsForLanguage(items, "Welsh").map((item) => item.id)).toEqual(["multilingual"]);
  });
  it("links to the exact individual Library item, never the gallery or file", () => {
    expect(translatedResourcePath({ id: "aa22b1a2-f9cb-4f8f-a837-cdd6266189b2" })).toBe("/hub/resource/aa22b1a2-f9cb-4f8f-a837-cdd6266189b2");
  });
  it("represents all ten languages, including upcoming-only languages", () => {
    expect(TRANSLATED_LANGUAGES).toHaveLength(10);
    expect(languageFromCode("jam")?.english).toBe("Jamaican Creole");
  });
  it("resolves shareable links only to known languages", () => {
    expect(["cy", "fr", "es", "jam"].map((code) => languageFromCode(code)?.id)).toEqual(["welsh", "french", "spanish", "jamaican-creole"]);
    expect(languageFromCode("welsh")?.code).toBe("cy");
    expect(languageFromCode("unknown")).toBeUndefined();
    expect(languageFromCode(null)).toBeUndefined();
  });
  it("counts eight published books separately from nine upcoming editions", () => {
    const catalogue = TRANSLATED_LANGUAGES.map((language) => ({ books: TRANSLATED_BOOKS[language.english] || [], upcoming: UPCOMING_BOOKS[language.english] || [], resources: [] }));
    expect(translatedCollectionCounts(catalogue)).toEqual({ languages: 10, books: 8, upcoming: 9, resources: 0 });
  });
  it("counts each published resource once even when it appears in multiple languages and updates for additions", () => {
    const catalogue = [{ books: [], upcoming: [], resources: Array.from({ length: 9 }, (_, index) => ({ id: `poster-${index}` })) }, { books: [], upcoming: [], resources: [{ id: "poster-0" }] }];
    expect(translatedCollectionCounts(catalogue).resources).toBe(9);
    catalogue[1].resources.push({ id: "new-poster" });
    expect(translatedCollectionCounts(catalogue).resources).toBe(10);
  });
});