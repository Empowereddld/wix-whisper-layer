export type PublishedTranslation = {
  id: string;
  languages: string[] | null;
  is_published: boolean;
};

// Use the same record IDs as the Resource Library, never a second catalogue.
export function translationsForLanguage<T extends PublishedTranslation>(resources: T[], language: string): T[] {
  return resources.filter((resource) => resource.is_published && resource.languages?.some((value) => value.trim().toLowerCase() === language.trim().toLowerCase()));
}

export const translatedResourcePath = (resource: Pick<PublishedTranslation, "id">) => `/hub/resource/${resource.id}`;

export const TRANSLATED_LANGUAGES = [
  { id: "french", code: "fr", native: "Français", english: "French" },
  { id: "spanish", code: "es", native: "Español", english: "Spanish" },
  { id: "italian", code: "it", native: "Italiano", english: "Italian" },
  { id: "catalan", code: "ca", native: "Català", english: "Catalan" },
  { id: "welsh", code: "cy", native: "Cymraeg", english: "Welsh" },
  { id: "persian", code: "fa", native: "فارسی", english: "Persian", dir: "rtl" as const },
  { id: "arabic", code: "ar", native: "العربية", english: "Arabic", dir: "rtl" as const },
  { id: "chinese", code: "zh", native: "中文", english: "Chinese" },
  { id: "czech", code: "cs", native: "Čeština", english: "Czech" },
  { id: "jamaican-creole", code: "jam", native: "Patwa", english: "Jamaican Creole" },
];

export function languageFromCode(value: string | null) {
  return TRANSLATED_LANGUAGES.find((language) => language.code === value || language.id === value);
}

export function translatedCollectionCounts(languages: { books: unknown[]; resources: { id: string }[]; upcoming: unknown[] }[]) {
  return {
    languages: languages.length,
    books: languages.reduce((total, language) => total + language.books.length, 0),
    resources: new Set(languages.flatMap((language) => language.resources.map((resource) => resource.id))).size,
    upcoming: languages.reduce((total, language) => total + language.upcoming.length, 0),
  };
}