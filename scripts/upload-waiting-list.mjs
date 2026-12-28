// Run locally on Node 22.18+ with the release folder outside this repository.
// node scripts/upload-waiting-list.mjs /path/to/Private [--upload]
// Only --upload needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// No file is public. Never use a VITE_ variable for the service key.
import { lstat, readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { waitingListAssets, waitingListMedia } from "../supabase/functions/generate-download-url/waitingListMedia.ts";
import { indexedTranscript } from "../src/pages/waiting-list/readAlong.ts";
import timings from "../src/pages/waiting-list/wordStarts.json" with { type: "json" };

const [dir, flag, ...extra] = process.argv.slice(2);
if (!dir || extra.length || (flag && flag !== "--upload")) {
  throw new Error("Use node scripts/upload-waiting-list.mjs <Private directory> [--upload]");
}

const mime = { ".mp3": "audio/mpeg", ".txt": "text/plain", ".pdf": "application/pdf" };
const files = [];
for (const name of waitingListAssets) {
  const path = join(dir, name);
  const stat = await lstat(path);
  if (!stat.isFile() || !stat.size) throw new Error("Missing or invalid file: " + name);
  const bytes = await readFile(path);
  const type = mime[extname(name)];
  if (
    (type === "audio/mpeg" && !(bytes.toString("ascii", 0, 3) === "ID3" || (bytes[0] === 255 && bytes[1] >= 224))) ||
    (type === "application/pdf" && bytes.toString("ascii", 0, 5) !== "%PDF-") ||
    (type === "text/plain" && !new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim())
  ) throw new Error("Unexpected file format: " + name);
  if (type === "text/plain") {
    const episode = Number.parseInt(name, 10);
    const { starts } = indexedTranscript(bytes.toString("utf8"), timings[episode - 1]);
    if (!starts || starts.some((time, i) => !Number.isInteger(time) || time < 0 || (i > 0 && time < starts[i - 1]))) {
      throw new Error("Check transcript and regenerate read-along timing before release: " + name);
    }
  }
  files.push({ path: waitingListMedia(name, false).path, bytes, type });
}

console.log("Checked %d files (%d bytes).", files.length, files.reduce((n, f) => n + f.bytes.length, 0));
if (flag !== "--upload") {
  console.log("Dry run only. Nothing was uploaded.");
  process.exit(0);
}

const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base ?? "")) {
  throw new Error("Set the target SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the local environment.");
}
const headers = { apikey: key, Authorization: "Bearer " + key };
const storage = base + "/storage/v1";
const bucket = await fetch(storage + "/bucket/resources-private", { headers, redirect: "error" });
if (!bucket.ok || (await bucket.json()).public !== false) {
  throw new Error("Could not confirm that resources-private is private. No files uploaded.");
}

for (const { path, bytes, type } of files) {
  const result = await fetch(storage + "/object/resources-private/" + path, {
    method: "POST", redirect: "error", body: bytes,
    headers: { ...headers, "Content-Type": type, "x-upsert": "false", "Cache-Control": "max-age=0" },
  });
  if (!result.ok) {
    // Make interrupted runs resumable without overwriting an existing release.
    const existing = await fetch(storage + "/object/authenticated/resources-private/" + path, {
      headers, redirect: "error",
    });
    if (!existing.ok || !bytes.equals(new Uint8Array(await existing.arrayBuffer()))) {
      throw new Error("Upload stopped at " + path + " (HTTP " + result.status + "). No existing files overwritten.");
    }
    console.log("Already uploaded", path);
  } else {
    console.log("Uploaded", path);
  }
}
