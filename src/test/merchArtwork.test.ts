import { webcrypto } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { artworkPath, createArtworkHandler, type ArtworkDeps, type ArtworkVariant, type Caller } from "../../supabase/functions/merch-artwork/handler";
import { checkBook, templateFor, type PdfPage } from "../../supabase/functions/_shared/merchTemplates";

const ID = "0354d006-bbc7-4581-a319-dca07d19f5cb";
const UID = "photobooks-softcover_pf_200x200-mm-8x8-inch_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_250-gsm-100-lb-cover-coated-silk_ver";
const COVER = { width: 408.88, height: 206 };
const page = (width = 206, height = 206): PdfPage => ({ width, height, rotated: false, cropped: false });
const book = (inner = 30) => [page(COVER.width), ...Array.from({ length: inner + 2 }, () => page())];
const bytes = new TextEncoder().encode("%PDF-1.7 sample");
let sha = "";
beforeAll(async () => { sha = Buffer.from(await webcrypto.subtle.digest("SHA-256", bytes)).toString("hex"); });

function fixture(over: Partial<ArtworkVariant> = {}, caller: Caller = { result: "admin", userId: "admin-1" }) {
  const variant: ArtworkVariant = { id: ID, title: "English / Paperback", product_title: "Theatre", product_uid: UID, print_ready: false, options: [{ name: "Language", value: "English" }], saved: null, ...over };
  const deps = {
    authorize: vi.fn(async () => caller), allow: vi.fn(async () => true), variants: vi.fn(async () => [variant]), bucketIsPrivate: vi.fn(async () => true),
    exists: vi.fn(async () => false), uploadTarget: vi.fn(async () => "token"), download: vi.fn(async (): Promise<{ bytes: Uint8Array; type: string } | null> => ({ bytes, type: "application/pdf" })),
    readPdf: vi.fn(async (): Promise<PdfPage[] | null> => book()), lowestPpi: vi.fn(async (): Promise<number | null | undefined> => 300), coverSize: vi.fn(async (): Promise<typeof COVER | null> => COVER), viewUrl: vi.fn(async () => "https://files.example/view"),
    register: vi.fn(async (_input: unknown) => true), pause: vi.fn(async () => true),
  } satisfies ArtworkDeps;
  const handler = createArtworkHandler(deps, {});
  const post = (body: unknown) => handler(new Request("https://x.test", { method: "POST", body: JSON.stringify(body) }));
  const enable = (extra = {}) => post({ action: "enable", variant_id: ID, sha256: sha, proof_reference: "Proof 12", confirmed: true, ...extra });
  return { deps, post, enable };
}

describe("merch print artwork", () => {
  it("is limited to signed-in administrators within the rate limit", async () => {
    expect((await fixture({}, { result: "unauthorized" }).enable()).status).toBe(401);
    expect((await fixture({}, { result: "forbidden" }).enable()).status).toBe(403);
    const busy = fixture();
    busy.deps.allow.mockResolvedValue(false);
    expect((await busy.enable()).status).toBe(429);
    expect(busy.deps.variants).not.toHaveBeenCalled();
  });
  it("chooses the storage address itself from the option and file contents", async () => {
    const f = fixture();
    const body = { action: "upload", variant_id: ID, sha256: sha, bytes: bytes.length, content_type: "application/pdf" };
    expect(await (await f.post(body)).json()).toEqual({ stored: false, path: artworkPath(ID, sha), token: "token" });
    expect((await f.post({ ...body, path: "elsewhere.pdf" })).status).toBe(400);
    f.deps.exists.mockResolvedValue(true);
    expect(await (await f.post(body)).json()).toEqual({ stored: true });
    expect(f.deps.uploadTarget).toHaveBeenCalledTimes(1);
  });
  it("opens checkout only for a matching file with a proof reference and confirmation", async () => {
    const f = fixture();
    expect((await f.enable({ confirmed: false })).status).toBe(400);
    expect((await f.enable({ proof_reference: " " })).status).toBe(400);
    expect(f.deps.register).not.toHaveBeenCalled();
    expect((await f.enable()).status).toBe(200);
    expect(f.deps.register).toHaveBeenCalledWith({ variantId: ID, productUid: UID, pageCount: 30, proof: "Proof 12", adminId: "admin-1", files: [{ type: "default", path: artworkPath(ID, sha), sha256: sha, bytes: bytes.length }] });
  });
  it("refuses unknown templates, Arabic and Persian editions, and a public bucket", async () => {
    const open = fixture();
    open.deps.bucketIsPrivate.mockResolvedValue(false);
    for (const [f, status] of [[fixture({ product_uid: `${UID}x` }), 409], [fixture({ product_uid: "bag_product" }), 409], [fixture({ options: [{ name: "Language", value: "Arabic and English" }] }), 409], [fixture({ options: [{ name: "Language", value: "Persian" }] }), 409], [open, 503]] as const) {
      expect((await f.enable()).status).toBe(status);
      expect(f.deps.register).not.toHaveBeenCalled();
    }
  });
  it("refuses files that are missing, altered, of another type, unreadable or the wrong size", async () => {
    const changes: Array<(d: ReturnType<typeof fixture>["deps"]) => void> = [
      d => d.download.mockResolvedValue(null), d => d.download.mockResolvedValue({ bytes: new TextEncoder().encode("%PDF-other"), type: "application/pdf" }),
      d => d.download.mockResolvedValue({ bytes, type: "image/png" }), d => d.readPdf.mockResolvedValue(null), d => d.readPdf.mockResolvedValue(book(29)), d => d.coverSize.mockResolvedValue(null),
      d => d.readPdf.mockResolvedValue([page(), ...book().slice(1)]),
    ];
    for (const change of changes) {
      const f = fixture(); change(f.deps);
      expect((await f.enable()).status).toBe(422);
      expect(f.deps.register).not.toHaveBeenCalled();
    }
  });
  it("checks every page against the template", () => {
    const template = templateFor(UID)!;
    expect(checkBook(template, book(), COVER)).toEqual([]);
    expect(checkBook(template, [...book().slice(0, -1), page(200, 200)], COVER)[0]).toContain("Page 33");
    expect(checkBook(template, [...book().slice(0, -1), { ...page(), rotated: true }], COVER)).toHaveLength(1);
    expect(checkBook(template, book(26), COVER)).toHaveLength(1);
  });
  it("pauses checkout even when the artwork could not be saved today", async () => {
    const f = fixture({ print_ready: true, product_uid: "bag_product" });
    expect(await (await f.post({ action: "pause", variant_id: ID })).json()).toEqual({ open: false });
  });

  const TOTE = "bag_product_bsc_tote-bag_bqa_clc_bsi_std-t_bco_natural_bpr_4-0";
  const BOTTLE = "bottle_product_bsz_17-oz_bmat_stainless-steel-white_cl_4-0";
  const SHIRT = "apparel_product_gca_t-shirt_gsc_crewneck_gcu_kids_gqa_classic_gsi_l_gco_white_gpr_4-4_gildan_5000b";
  const flat = (uid: string, pages: PdfPage[]) => { const f = fixture({ product_uid: uid }); f.deps.readPdf.mockResolvedValue(pages); return f; };

  it("saves a tote or bottle as one front file without a page count", async () => {
    for (const [uid, size] of [[TOTE, page(254, 254)], [BOTTLE, page(87, 110)]] as const) {
      const f = flat(uid, [size]);
      expect((await f.enable()).status).toBe(200);
      expect(f.deps.register).toHaveBeenCalledWith(expect.objectContaining({ productUid: uid, pageCount: null, files: [{ type: "default", path: artworkPath(ID, sha), sha256: sha, bytes: bytes.length }] }));
      expect((await f.enable({ back_sha256: "b".repeat(64) })).status).toBe(400);
      expect((await f.post({ action: "upload", variant_id: ID, sha256: sha, bytes: 9, content_type: "application/pdf", file_type: "back" })).status).toBe(400);
    }
  });
  it("refuses a print side of the wrong size, turned, cropped, blurry, unreadable or with extra pages", async () => {
    expect((await flat(TOTE, [page(254.5, 253.5)]).enable()).status).toBe(200);
    for (const pages of [[page(254.6, 254)], [page(254, 304.8)], [page(254, 254), page(254, 254)], [{ ...page(254, 254), rotated: true }], [{ ...page(254, 254), cropped: true }]]) {
      const f = flat(TOTE, pages);
      expect((await f.enable()).status).toBe(422);
      expect(f.deps.register).not.toHaveBeenCalled();
    }
    for (const ppi of [150, undefined]) {
      const f = flat(TOTE, [page(254, 254)]); f.deps.lowestPpi.mockResolvedValue(ppi);
      expect((await f.enable()).status).toBe(422);
    }
  });
  it("needs a different front and back file for a two-sided shirt", async () => {
    const other = new TextEncoder().encode("%PDF-1.7 back");
    const back = Buffer.from(await webcrypto.subtle.digest("SHA-256", other)).toString("hex");
    const f = flat(SHIRT, [page(254, 304.8)]);
    f.deps.download.mockImplementation(async (...args: unknown[]) => ({ bytes: String(args[0]).endsWith("/back.pdf") ? other : bytes, type: "application/pdf" }));
    expect((await f.enable()).status).toBe(400);
    expect((await f.enable({ back_sha256: sha })).status).toBe(400);
    expect(f.deps.register).not.toHaveBeenCalled();
    expect((await f.enable({ back_sha256: back })).status).toBe(200);
    expect(f.deps.register).toHaveBeenCalledWith(expect.objectContaining({ pageCount: null, files: [
      { type: "default", path: `${ID}/${sha}/default.pdf`, sha256: sha, bytes: bytes.length }, { type: "back", path: `${ID}/${back}/back.pdf`, sha256: back, bytes: other.length }] }));
  });
  it("accepts only the exact product codes sold here", async () => {
    for (const uid of [TOTE.replace("natural", "black"), BOTTLE.replace("17-oz", "20-oz"), SHIRT.replace("white", "purple"), SHIRT.replace("4-4", "4-0"), SHIRT.replace("5000b", "5000")])
      expect((await flat(uid, [page(254, 254)]).enable()).status).toBe(409);
  });
});
