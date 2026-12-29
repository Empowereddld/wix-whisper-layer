import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { allow } from "../_shared/rateLimit.ts";
import { printBucketIsPrivate } from "../_shared/merchBackend.ts";
import { PRINT_BUCKET } from "../_shared/merchTemplates.ts";
import { type ArtworkVariant, createArtworkHandler } from "./handler.ts";
import { lowestPpi, readPdf } from "./pdf.ts";

const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = () => service().storage.from(PRINT_BUCKET);

const handler = createArtworkHandler({
  authorize: async request => {
    const header = request.headers.get("Authorization") || "";
    if (!header.startsWith("Bearer ") || !header.slice(7)) return { result: "unauthorized" };
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: header } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error || !data.user) return { result: "unauthorized" };
    const role = await client.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
    return !role.error && role.data === true ? { result: "admin", userId: data.user.id } : { result: "forbidden" };
  },
  allow: userId => allow(service(), [{ bucket: "merch-artwork", id: userId, max: 300, windowMin: 60 }]),
  variants: async () => {
    const { data, error } = await service().from("merch_variants")
      .select("id,title,product_uid,print_ready,selected_options,merch_products!inner(title,sort_order),merch_variant_files(files,product_uid,page_count,proof_reference,confirmed_at,paused_at)")
      .eq("is_active", true).order("sort_order").order("id");
    if (error) throw new Error("catalogue unavailable");
    // deno-lint-ignore no-explicit-any
    return (data as any[]).sort((a, b) => a.merch_products.sort_order - b.merch_products.sort_order).map(row => ({
      id: row.id, title: row.title, product_title: row.merch_products.title, product_uid: row.product_uid, print_ready: row.print_ready,
      options: row.selected_options ?? [], saved: row.merch_variant_files ?? null,
    })) as ArtworkVariant[];
  },
  bucketIsPrivate: () => printBucketIsPrivate(service()),
  exists: async path => !(await bucket().info(path)).error,
  uploadTarget: async path => {
    const { data, error } = await bucket().createSignedUploadUrl(path, { upsert: false });
    if (error) throw new Error("upload unavailable");
    return data.token;
  },
  download: async path => {
    const { data, error } = await bucket().download(path);
    return error || !data ? null : { bytes: new Uint8Array(await data.arrayBuffer()), type: data.type };
  },
  readPdf,
  lowestPpi: bytes => lowestPpi(bytes).catch(() => undefined),
  coverSize: async (productUid, pageCount) => {
    const key = Deno.env.get("GELATO_API_KEY");
    if (!key) return null;
    try {
      const response = await fetch(`https://product.gelatoapis.com/v3/products/${encodeURIComponent(productUid)}/cover-dimensions?pageCount=${pageCount}`, { headers: { "X-API-KEY": key }, signal: AbortSignal.timeout(15000) });
      if (!response.ok) { await response.body?.cancel(); return null; }
      const answer = await response.json();
      // Hardcovers wrap around the board; paperbacks end at the bleed. Both are the outer edge of the cover file.
      const outer = answer?.wraparoundInsideSize ?? answer?.bleedSize;
      return answer?.measureUnit === "mm" && outer?.width > 0 && outer?.height > 0 ? { width: outer.width, height: outer.height } : null;
    } catch { return null; }
  },
  viewUrl: async path => (await bucket().createSignedUrl(path, 300)).data?.signedUrl ?? null,
  register: async ({ variantId, productUid, files, pageCount, proof, adminId }) => {
    const { data, error } = await service().rpc("register_merch_artwork", { p_variant_id: variantId, p_product_uid: productUid, p_files: files, p_page_count: pageCount, p_proof_reference: proof, p_admin_id: adminId });
    if (error) throw new Error("artwork not saved");
    return data === true;
  },
  pause: async (variantId, adminId) => {
    const { data, error } = await service().rpc("pause_merch_artwork", { p_variant_id: variantId, p_admin_id: adminId });
    if (error) throw new Error("not paused");
    return data === true;
  },
}, corsHeaders);

if (import.meta.main) Deno.serve(handler);
