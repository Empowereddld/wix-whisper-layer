import {
  checkBook, innerPages, MAX_PRINT_BYTES, onHold, type PdfPage, PRINT_TYPE, type Size, templateFor, validPageCount,
} from "../_shared/merchTemplates.ts";
import { isUuid, type StoredFile } from "../_shared/merchRules.ts";

export type Caller = { result: "admin"; userId: string } | { result: "unauthorized" | "forbidden" };
export type ArtworkVariant = {
  id: string; title: string; product_title: string; product_uid: string; print_ready: boolean; options: { name: string; value: string }[];
  saved: { files: StoredFile[]; product_uid: string | null; page_count: number | null; proof_reference: string | null; confirmed_at: string | null; paused_at: string | null } | null;
};
export type ArtworkDeps = {
  authorize: (request: Request) => Promise<Caller>;
  allow: (userId: string) => Promise<boolean>;
  /** Options currently in the shop. */
  variants: () => Promise<ArtworkVariant[]>;
  bucketIsPrivate: () => Promise<boolean>;
  exists: (path: string) => Promise<boolean>;
  /** A one-file upload pass that can never replace a stored file. */
  uploadTarget: (path: string) => Promise<string>;
  download: (path: string) => Promise<{ bytes: Uint8Array; type: string } | null>;
  readPdf: (bytes: Uint8Array) => Promise<PdfPage[] | null>;
  /** Gelato's own cover size for this product and page count. */
  coverSize: (productUid: string, pageCount: number) => Promise<Size | null>;
  viewUrl: (path: string) => Promise<string | null>;
  register: (input: { variantId: string; productUid: string; files: StoredFile[]; pageCount: number; proof: string; adminId: string }) => Promise<boolean>;
  pause: (variantId: string, adminId: string) => Promise<boolean>;
};

const ALLOWED: Record<string, string[]> = {
  list: ["action"], upload: ["action", "variant_id", "sha256", "bytes", "content_type"], inspect: ["action", "variant_id", "sha256"],
  enable: ["action", "variant_id", "sha256", "proof_reference", "confirmed"], pause: ["action", "variant_id"],
};
const NO_TEMPLATE = "Gelato's exact file size for this product is not confirmed yet, so artwork cannot be saved for it here.";
const HOLD = "Arabic and Persian editions are on hold.";
const blocked = (v: ArtworkVariant) => onHold(v.options) ? HOLD : templateFor(v.product_uid) ? null : NO_TEMPLATE;
/** The address of a file follows from its option, contents and type, so different artwork can never share one. */
export const artworkPath = (variantId: string, sha256: string) => `${variantId}/${sha256}/default.pdf`;
const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");

export function createArtworkHandler(deps: ArtworkDeps, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  // Reads the stored file itself; nothing the browser says about it is trusted.
  async function verify(variant: ArtworkVariant, sha256: string): Promise<{ file: StoredFile; pageCount: number } | { problems: string[]; pageCount: number | null }> {
    const template = templateFor(variant.product_uid)!;
    const path = artworkPath(variant.id, sha256);
    const stored = await deps.download(path);
    const fail = (problem: string, pageCount: number | null = null) => ({ problems: [problem], pageCount });
    if (!stored) return fail("The file has not arrived yet. Please upload it again.");
    const { bytes } = stored;
    if (!bytes.length || bytes.length > MAX_PRINT_BYTES || hex(await crypto.subtle.digest("SHA-256", bytes as BufferSource)) !== sha256) return fail("The stored file does not match the one you chose. Please export it again and re-upload.");
    if (stored.type.split(";")[0].trim() !== PRINT_TYPE || new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return fail("This is not a PDF file.");
    const pages = await deps.readPdf(bytes);
    if (!pages?.length) return fail("This PDF could not be read. Remove any password and export it again.");
    const pageCount = innerPages(pages.length);
    if (!validPageCount(pageCount)) return { problems: checkBook(template, pages, { width: 0, height: 0 }), pageCount: null };
    const cover = await deps.coverSize(variant.product_uid, pageCount);
    if (!cover) return fail("Gelato's cover size could not be confirmed just now. Please try again.", pageCount);
    const problems = checkBook(template, pages, cover);
    return problems.length ? { problems, pageCount } : { file: { type: "default", path, sha256, bytes: bytes.length }, pageCount };
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const caller = await deps.authorize(request);
      if (caller.result === "unauthorized") return json({ error: "Sign in required" }, 401);
      if (caller.result !== "admin") return json({ error: "Administrator access required" }, 403);
      if (!(await deps.allow(caller.userId))) return json({ error: "Too many attempts. Please try again later." }, 429);
      const raw = await request.text();
      if (raw.length > 2048) return json({ error: "Request too large" }, 400);
      let body: Record<string, unknown>;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request" }, 400); }
      const action = body && typeof body === "object" && !Array.isArray(body) && typeof body.action === "string" ? body.action : "";
      if (!Object.keys(ALLOWED).includes(action) || Object.keys(body).some(key => !ALLOWED[action].includes(key))) return json({ error: "Invalid request" }, 400);

      const variants = await deps.variants();
      if (action === "list") return json({ options: variants.map(v => ({
        id: v.id, product: v.product_title, option: v.title, template: templateFor(v.product_uid)?.name ?? null, blocked: blocked(v), open: v.print_ready,
        saved: v.saved?.files.length ? { sha256: v.saved.files[0].sha256, pageCount: v.saved.page_count, proof: v.saved.proof_reference, confirmedAt: v.saved.confirmed_at,
          pausedAt: v.saved.paused_at, outdated: v.saved.product_uid !== v.product_uid } : null,
      })) });

      const variant = isUuid(body.variant_id) ? variants.find(v => v.id === (body.variant_id as string).toLowerCase()) : undefined;
      if (!variant) return json({ error: "This option is not in the shop." }, 404);
      if (action === "pause") return await deps.pause(variant.id, caller.userId) ? json({ open: false }) : json({ error: "Checkout is already closed for this option." }, 409);

      const reason = blocked(variant);
      if (reason) return json({ error: reason }, 409);
      if (typeof body.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(body.sha256)) return json({ error: "Choose a file first." }, 400);
      if (!(await deps.bucketIsPrivate())) return json({ error: "Private file storage is not available. Nothing was saved." }, 503);
      const path = artworkPath(variant.id, body.sha256);

      if (action === "upload") {
        if (body.content_type !== PRINT_TYPE) return json({ error: "Choose a PDF file." }, 400);
        if (!Number.isInteger(body.bytes) || (body.bytes as number) < 1 || (body.bytes as number) > MAX_PRINT_BYTES) return json({ error: "The file must be 50 MB or smaller." }, 400);
        return json(await deps.exists(path) ? { stored: true } : { stored: false, path, token: await deps.uploadTarget(path) });
      }

      const proof = typeof body.proof_reference === "string" ? body.proof_reference.trim() : "";
      if (action === "enable" && (body.confirmed !== true || proof.length < 3 || proof.length > 200 || [...proof].some(c => c < " ")))
        return json({ error: "Enter the proof or test order reference and confirm that you checked it." }, 400);
      const checked = await verify(variant, body.sha256);
      if (action === "inspect") return json({ matches: "file" in checked, pageCount: checked.pageCount, problems: "file" in checked ? [] : checked.problems, viewUrl: await deps.viewUrl(path) });
      if (!("file" in checked)) return json({ error: checked.problems[0] }, 422);
      const saved = await deps.register({ variantId: variant.id, productUid: variant.product_uid, files: [checked.file], pageCount: checked.pageCount, proof, adminId: caller.userId });
      return saved ? json({ open: true }) : json({ error: "This option changed while you were working. Refresh and check it again." }, 409);
    } catch (error) {
      console.error("merch-artwork failed", error instanceof Error ? error.name : "error");
      return json({ error: "Something went wrong. Nothing was opened for sale. Please try again." }, 500);
    }
  };
}
