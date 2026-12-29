import { needsPageCount, templateFor } from "../_shared/merchTemplates.ts";

// Checks the products this site sells directly against Gelato's product API, one request per distinct product code.
// The site's own catalogue is the authority: nothing here reads a connected shop or proposes a catalogue change.

export type SiteOption = { name: string; product_uid: string; page_count: number | null };
/** What Gelato's product API said for one code. Provider messages are never carried further than this. */
export type ProductAnswer = { kind: "found"; product: unknown } | { kind: "missing" } | { kind: "no_answer" };
export type ProductStatus = "confirmed" | "unsupported" | "template_changed" | "not_checked";
export type ProductResult = { productUid: string; status: ProductStatus; options: string[] };

const CONCURRENCY = 4;
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

/**
 * Gelato's own country list is deliberately not used: it is empty for products Gelato still quotes and ships.
 * Checkout asks for a live quote for the buyer's address, which is the real delivery check.
 */
export function judge(productUid: string, pageCounts: number[], answer: ProductAnswer): ProductStatus {
  if (answer.kind === "missing") return "unsupported";
  if (answer.kind === "no_answer") return "not_checked";
  const product = record(answer.product);
  const status = record(product.attributes).ProductStatus;
  // An answer without the expected fields proves nothing either way.
  if (product.productUid !== productUid || typeof status !== "string" || typeof product.isPrintable !== "boolean") return "not_checked";
  if (status !== "activated" || !product.isPrintable) return "unsupported";
  if (!needsPageCount(productUid)) return "confirmed";
  const template = templateFor(productUid);
  const dimensions = record(product.dimensions);
  const measures = (name: string, wanted: number) => { const d = record(dimensions[name]); return d.measureUnit === "mm" && Number(d.value) === wanted; };
  const counts = product.validPageCounts;
  const same = template && measures("Text block total width", template.pageWidth) && measures("Text block total height", template.pageHeight)
    && Array.isArray(counts) && counts.length > 0 && pageCounts.every(count => counts.includes(count));
  return same ? "confirmed" : "template_changed";
}

export async function checkProducts(options: SiteOption[], ask: (productUid: string) => Promise<ProductAnswer>): Promise<ProductResult[]> {
  const groups = new Map<string, SiteOption[]>();
  for (const option of options) groups.set(option.product_uid, [...(groups.get(option.product_uid) ?? []), option]);
  const queue = [...groups].map(([productUid, members], index) => ({ productUid, members, index }));
  const results: ProductResult[] = new Array(queue.length);
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const pageCounts = [...new Set(next.members.flatMap(o => o.page_count === null ? [] : [o.page_count]))];
      results[next.index] = { productUid: next.productUid, status: judge(next.productUid, pageCounts, await ask(next.productUid)), options: next.members.map(o => o.name) };
    }
  }));
  return results;
}
