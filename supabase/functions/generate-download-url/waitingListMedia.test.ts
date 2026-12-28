import { strict as assert } from "node:assert";
import { WAITING_LIST_ID } from "../_shared/waitingList.ts";
import { grantsGuestMedia, waitingListAssets, waitingListMedia } from "./waitingListMedia.ts";

Deno.test("Only exact tracks, transcripts and PDFs resolve to a private path", () => {
  assert.equal(new Set(waitingListAssets).size, 22);
  for (const asset of waitingListAssets) {
    const media = waitingListMedia(asset, false);
    assert.equal(media?.path, "waiting-list/" + asset);
    assert.equal(media?.ttl, asset.endsWith(".mp3") ? 3600 : 300);
    assert.equal(media?.options, undefined);
    const save = waitingListMedia(asset, true);
    assert.equal(save?.options?.download, "While-Youre-on-a-Waiting-List-" + asset);
    assert.equal(save?.ttl, 300);
  }
  for (const key of ["", "1.mp3", "00.mp3", "11.txt", "../guide.pdf", "02.mp3?x", "07.mp3\n", null, ["03.txt"]]) {
    assert.equal(waitingListMedia(key, false), null);
  }
  assert.equal(waitingListMedia("01.mp3", "false"), null);
});

Deno.test("A verified guest pass is limited to its current active purchase of the audio guide", () => {
  const guest = {
    id: "purchase", user_id: null, resource_id: WAITING_LIST_ID, status: "completed",
    access_status: "active", access_token_version: 2,
  };
  const pass = { purchaseId: guest.id, version: guest.access_token_version };
  assert.equal(grantsGuestMedia(guest, pass), true);
  assert.equal(grantsGuestMedia(null, pass), false);
  for (const edit of [
    { id: "different" }, { resource_id: "other" }, { user_id: "member" },
    { status: "refunded" }, { status: "pending" }, { access_status: "suspended" },
    { access_status: "revoked" }, { access_token_version: 3 },
  ]) {
    assert.equal(grantsGuestMedia({ ...guest, ...edit }, pass), false);
  }
});
