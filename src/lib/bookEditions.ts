import type { MerchProduct } from "@/lib/merch";

type Book = MerchProduct["node"];
type Variant = Book["variants"]["edges"][number]["node"];
const option = (variant: Variant, name: string) => variant.selectedOptions.find((o) => o.name === name)?.value ?? "";
const unique = (values: string[]) => [...new Set(values)];

/** The edition to show: exactly what was asked for when it exists, otherwise the nearest one that can be bought. */
export function chooseEdition(books: Book[], wanted: { book?: string | null; language?: string | null; format?: string | null }) {
  const book = books.find((b) => b.handle === wanted.book) ?? books.find((b) => b.variants.edges.some((e) => e.node.printReady)) ?? books[0];
  if (!book) return null;
  const variants = book.variants.edges.map((e) => e.node);
  const languages = unique(variants.map((v) => option(v, "Language")));
  const language = languages.includes(wanted.language ?? "") ? wanted.language! : languages[0];
  const inLanguage = variants.filter((v) => option(v, "Language") === language);
  const formats = unique(inLanguage.map((v) => option(v, "Format")));
  const format = formats.includes(wanted.format ?? "") ? wanted.format! : formats[0];
  return { book, languages, language, formats, format, variant: inLanguage.find((v) => option(v, "Format") === format)! };
}
