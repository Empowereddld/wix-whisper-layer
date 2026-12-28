import { purchaseGrantsAccess } from "../_shared/guidebookAccess.ts";
import { WAITING_LIST_ID } from "../_shared/waitingList.ts";

// Only this manifest can resolve a buyer's asset key into a storage path.
// Product visibility and current price never grant access to this collection.
export const waitingListAssets = [
  "guide.pdf", "workbook.pdf",
  ...Array.from({ length: 10 }, (_, i) => {
    const part = String(i + 1).padStart(2, "0");
    return [part + ".mp3", part + ".txt"];
  }).flat(),
];

export function waitingListMedia(asset: unknown, download: unknown) {
  if (typeof asset !== "string" || !waitingListAssets.includes(asset)) return null;
  if (download !== undefined && typeof download !== "boolean") return null;
  const stream = !download && asset.endsWith(".mp3");
  return {
    path: "waiting-list/" + asset,
    ttl: stream ? 3600 : 300,
    options: download ? { download: "While-Youre-on-a-Waiting-List-" + asset } : undefined,
  };
}

interface GuestPurchase {
  id: string;
  user_id: string | null;
  resource_id: string;
  status: string;
  access_status: string;
  access_token_version: number;
}

export function grantsGuestMedia(
  row: GuestPurchase | null,
  pass: { purchaseId: string; version: number },
) {
  return row?.id === pass.purchaseId && row.user_id === null &&
    row.resource_id === WAITING_LIST_ID && purchaseGrantsAccess(row, pass.version);
}
