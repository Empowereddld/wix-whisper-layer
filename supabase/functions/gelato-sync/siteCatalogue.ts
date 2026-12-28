import type { GelatoProductRow } from "./handler.ts";

// Compares Gelato's answer with the options already sold on the site. The site's own tables decide prices, photos and
// wording; Gelato only decides whether an option can still be printed, and as which product. No network or database here.

export type SiteOption = { id: string; product_id: string; product_uid: string; is_active: boolean };
export type SiteChanges = {
  /** Options whose Gelato product changed. Saving this closes checkout until new artwork is checked. */
  changedUid: { id: string; product_uid: string }[];
  close: string[];
  reopen: string[];
  /** How many options remain on the site. */
  onSite: number;
  /** New Gelato items without a site price yet, named for a person to review. */
  unplaced: string[];
};

export function compareWithSite(rows: GelatoProductRow[], options: SiteOption[]): SiteChanges {
  const site = new Map(options.map(o => [o.id, o]));
  const printable = new Map<string, string>();
  const unplaced: string[] = [];
  for (const row of rows) {
    const usable = row.status === "active" ? row.variants.filter(v => v.connected && !v.hidden && v.product_uid) : [];
    for (const v of usable) printable.set(v.id, v.product_uid!);
    if (!usable.length) { if (!row.variants.some(v => site.has(v.id))) unplaced.push(row.title); continue; }
    const fresh = usable.filter(v => !site.has(v.id));
    if (fresh.length === usable.length) unplaced.push(row.title);
    else fresh.forEach(v => unplaced.push(`${row.title} (${v.title})`));
  }
  return {
    changedUid: options.flatMap(o => { const uid = printable.get(o.id); return uid && uid !== o.product_uid ? [{ id: o.id, product_uid: uid }] : []; }),
    close: options.filter(o => o.is_active && !printable.has(o.id)).map(o => o.id),
    reopen: options.filter(o => !o.is_active && printable.has(o.id)).map(o => o.id),
    onSite: options.filter(o => printable.has(o.id)).length,
    unplaced,
  };
}

/** True when so much has vanished at once that Gelato's answer is more likely incomplete than real. */
export const looksPartial = (missing: number, known: number) => missing > 2 && missing > known / 4;
