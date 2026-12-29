// The only print templates this site trusts, matched by Gelato's exact product code. No imports.
// Sources: Gelato's product API (trim size, valid page counts, "Text block total" size) and its help page
// "How do I design a photo book?" (one PDF: cover spread, blank endpaper, inner pages, blank endpaper).
// Shirts, the tote and the bottle: Gelato's catalogue print areas, confirmed against the files Gelato printed from in
// past delivered orders. File types follow its order API: "default" is the front, "back" the back of a two-sided shirt.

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

export type PrintSide = "default" | "back";
export type SideTemplate = Size & { name: string; sides: PrintSide[] };
const SHIRT: SideTemplate = { name: "Kids T-shirt, 10 x 12 in on the front and on the back", width: 254, height: 304.8, sides: ["default", "back"] };
/** Print area in mm for each product that is not a book. Exact codes only: another colour, size or print side is refused. */
const SIDES = new Map<string, SideTemplate>([
  ["bag_product_bsc_tote-bag_bqa_clc_bsi_std-t_bco_natural_bpr_4-0", { name: "Tote bag front, 10 x 10 in", width: 254, height: 254, sides: ["default"] }],
  ["bottle_product_bsz_17-oz_bmat_stainless-steel-white_cl_4-0", { name: "Water bottle, 87 x 110 mm", width: 87, height: 110, sides: ["default"] }],
  ...["ash", "white"].flatMap(colour => ["s", "m", "l", "xl"].map((size): [string, SideTemplate] =>
    [`apparel_product_gca_t-shirt_gsc_crewneck_gcu_kids_gqa_classic_gsi_${size}_gco_${colour}_gpr_4-4_gildan_5000b`, SHIRT])),
]);
export const sidesFor = (productUid: string): SideTemplate | null => SIDES.get(productUid) ?? null;
/** The files an option needs, one PDF each. */
export const printSides = (productUid: string): PrintSide[] => sidesFor(productUid)?.sides ?? ["default"];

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
const fits = (page: Size, wanted: Size, allowed = ROUNDING) => Math.abs(page.width - wanted.width) <= allowed && Math.abs(page.height - wanted.height) <= allowed;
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

const SIDE_ROUNDING = 0.5;
/** Gelato asks for 300 dots per inch; this leaves room for rounding only. */
const MIN_PPI = 295;
/** The same check for one side of a shirt, tote or bottle. `ppi` is the lowest picture resolution, or null when it is all shapes and text. */
export function checkSide(template: SideTemplate, pages: PdfPage[], ppi: number | null): string[] {
  if (pages.length !== 1) return [`The file must have one page. This one has ${pages.length}.`];
  const problems: string[] = [];
  if (pages[0].rotated || pages[0].cropped) problems.push("The page is rotated or cropped. Export it upright and uncropped.");
  if (!fits(pages[0], template, SIDE_ROUNDING)) problems.push(`The page must be ${mm(template)}. This one is ${mm(pages[0])}.`);
  if (ppi !== null && ppi < MIN_PPI) problems.push(`The artwork must be 300 pixels per inch at print size. This one has ${Math.floor(ppi)}.`);
  return problems;
}
