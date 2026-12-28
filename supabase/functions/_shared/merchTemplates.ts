// The only print templates this site trusts, matched by Gelato's exact product code. No imports.
// Sources: Gelato's product API (trim size, valid page counts, "Text block total" size) and its help page
// "How do I design a photo book?" (one PDF: cover spread, blank endpaper, inner pages, blank endpaper).
// Shirts, the tote and the bottle are left out on purpose: Gelato's product API publishes no exact file size for them.

export const PRINT_BUCKET = "merch-print-files";
export const PRINT_TYPE = "application/pdf";
export const MAX_PRINT_BYTES = 50 * 1024 * 1024;

export type BookTemplate = { name: string; pageWidth: number; pageHeight: number };
export type Size = { width: number; height: number };
export type PdfPage = Size & { rotated: boolean; cropped: boolean };

const PAPER = "_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_";
const SOFT = `${PAPER}250-gsm-100-lb-cover-coated-silk_ver`;
const HARD = `${PAPER}130-gsm-65-lb-cover-coated-silk_ver`;
/** Page sizes in mm, with Gelato's 3 mm photo book bleed on every side. */
const TEMPLATES = new Map<string, BookTemplate>([
  [`photobooks-softcover_pf_200x200-mm-8x8-inch${SOFT}`, { name: "Paperback, 20 x 20 cm", pageWidth: 206, pageHeight: 206 }],
  [`photobooks-hardcover_pf_200x200-mm-8x8-inch${HARD}`, { name: "Hardcover, 20 x 20 cm", pageWidth: 206, pageHeight: 206 }],
  [`photobooks-softcover_pf_210x280-mm-8x11-inch${SOFT}`, { name: "Paperback, 21 x 28 cm", pageWidth: 216, pageHeight: 286 }],
  [`photobooks-hardcover_pf_210x280-mm-8x11-inch${HARD}`, { name: "Hardcover, 21 x 28 cm", pageWidth: 216, pageHeight: 286 }],
]);
export const templateFor = (productUid: string): BookTemplate | null => TEMPLATES.get(productUid) ?? null;

/** Gelato needs a page count for every photo book, in quotes and in orders. */
export const needsPageCount = (productUid: string) => productUid.startsWith("photobooks-");
/** Inner pages only, exactly as Gelato counts them: even numbers from 28 to 200. */
export const validPageCount = (count: unknown): count is number => Number.isInteger(count) && (count as number) >= 28 && (count as number) <= 200 && (count as number) % 2 === 0;

/** Owner decision: Arabic and Persian editions stay on hold. */
export const onHold = (options: { name: string; value: string }[]) => options.some(o => /arabic|persian/i.test(o.value));

// The PDF holds the cover spread and two blank endpapers besides the inner pages.
const EXTRA_PAGES = 3;
export const innerPages = (pdfPages: number) => pdfPages - EXTRA_PAGES;
/** Allows only for rounding between points and millimetres. */
const ROUNDING = 0.3;
const fits = (page: Size, wanted: Size) => Math.abs(page.width - wanted.width) <= ROUNDING && Math.abs(page.height - wanted.height) <= ROUNDING;
const mm = (s: Size) => `${Math.round(s.width * 10) / 10} x ${Math.round(s.height * 10) / 10} mm`;

/** Every way a file differs from the template; an empty list means it matches. `cover` is Gelato's own size for this page count. */
export function checkBook(template: BookTemplate, pages: PdfPage[], cover: Size): string[] {
  const problems: string[] = [];
  if (!validPageCount(innerPages(pages.length))) return ["The page count does not match. Gelato needs a cover spread, a blank page, an even number of inner pages from 28 to 200, then a blank page."];
  if (pages.some(p => p.rotated || p.cropped)) problems.push("Some pages are rotated or cropped. Export the file with every page upright and uncropped.");
  if (!fits(pages[0], cover)) problems.push(`Page 1 must be the full cover spread, ${mm(cover)}. This file has ${mm(pages[0])}.`);
  const wanted = { width: template.pageWidth, height: template.pageHeight };
  const wrong = pages.findIndex((p, i) => i > 0 && !fits(p, wanted));
  if (wrong > 0) problems.push(`Every page after the cover must be ${mm(wanted)}. Page ${wrong + 1} is ${mm(pages[wrong])}.`);
  return problems;
}
