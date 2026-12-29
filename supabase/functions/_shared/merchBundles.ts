// Sets sold as one item at one price. The set exists only here: the storefront shows it and the server prices and
// expands it from this same definition, so the shown price, the charged price and the books printed cannot differ.
export type Bundle = {
  /** Used like an option id in carts and orders. It never matches a catalogue row. */
  id: string; handle: string; title: string; variantTitle: string;
  /** Regions without a price cannot buy the set. */
  prices: Record<string, { amount: number; currency: string }>;
  /** One copy of each of these catalogue options per set. */
  contents: string[];
};

/** Owner price, 2026-12-29: CA$84.95 plus shipping, Canada only. */
export const BOOK_SET: Bundle = {
  id: "5e7b00c5-0005-4a84-9500-ca0000008495",
  handle: "living-life-with-dld-five-book-set",
  title: "Living Life with DLD: Five-Book Set",
  variantTitle: "English / Paperback",
  prices: { CA: { amount: 8495, currency: "CAD" } },
  contents: [
    "63acc265-4dcb-4958-83c3-f186ce2aace6", // Dan and the Paper Airplane
    "ae7a5c1e-5688-4a3a-8b3a-99fdc34b8fd8", // Dan & Daria Make Friends
    "4cd1e133-b6f3-404e-8005-b2608d933dae", // Dan and Daria Go to a Birthday Party
    "0354d006-bbc7-4581-a319-dca07d19f5cb", // Dan & Daria and the Theatre Exchange
    "a0fa1bc2-c1be-499d-8535-0bc7d2958998", // Dan and the Paper Airplane: Parent Guidebook
  ],
};
const BUNDLES = [BOOK_SET];
export const findBundle = (id: string): Bundle | undefined => BUNDLES.find(b => b.id === id);

export const MAX_COPIES = 10;
export const COPIES_MESSAGE = `You can order up to ${MAX_COPIES} copies of each item, counting the books inside a set.`;
type Line = { variantId: string; quantity: number };

/** Every catalogue option a cart needs, with the total number of copies across sets and single items. */
export function copiesOf(lines: Line[]): Map<string, number> {
  const copies = new Map<string, number>();
  for (const { variantId, quantity } of lines) for (const id of findBundle(variantId)?.contents ?? [variantId]) copies.set(id, (copies.get(id) ?? 0) + quantity);
  return copies;
}
export const tooManyCopies = (lines: Line[]) => [...copiesOf(lines).values()].some(n => n > MAX_COPIES);
