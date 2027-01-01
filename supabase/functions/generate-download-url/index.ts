import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { memberHasActivePurchase } from "../_shared/memberPurchaseAccess.ts";
import { type AudioMember, verifiedGuestAudioPurchase } from "../_shared/guestAudioPurchase.ts";
import { verifyAccessToken } from "../_shared/guidebookAccess.ts";
import { allow, clientIp } from "../_shared/rateLimit.ts";
import { WAITING_LIST_ID } from "../_shared/waitingList.ts";
import { grantsGuestMedia, waitingListMedia } from "./waitingListMedia.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Single-file resources keep the following rules. The audio bundle is always purchase-only.
//   - the caller is an admin, OR
//   - the caller has a completed purchase of this exact resource, OR
//   - the resource is published AND has no product rows at all (deliberately free).
// Any pricing row (active, inactive, duplicate, zero) or lookup error blocks
// non-purchasers. Unpublished resources are admin-only.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => null);
    const resource_id = body?.resource_id;
    const isBundle = typeof resource_id === "string" && resource_id.toLowerCase() === WAITING_LIST_ID;
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // A guest pass and a server-verified account are separate access paths.
    const guest = isBundle && body.access_token != null;
    let member: AudioMember | undefined;
    if (!guest) {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return json({ error: "Unauthorized" }, 401);
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: authError } = await userClient.auth.getUser();
      if (isBundle && authError && (!authError.status || authError.status >= 500))
        return json({ error: "Access check unavailable" }, 503);
      if (authError || !user) return json({ error: "Unauthorized" }, 401);
      member = user;
    }

    if (isBundle) {
      const hasAccess = async () => !!member && (
        await memberHasActivePurchase(admin, member.id, WAITING_LIST_ID) ||
        await verifiedGuestAudioPurchase(admin, member)
      );
      // The library gets only a boolean, never an order, pass or signed URL.
      if (body.check_access === true) {
        if (guest) return json({ error: "Sign in required" }, 401);
        return json({ has_access: await hasAccess() });
      }
      const media = waitingListMedia(body.asset, body.download);
      if (!media) return json({ error: "Invalid asset" }, 400);
      if (guest) {
        if (!await allow(admin, [{ bucket: "waiting-list-pass", id: clientIp(req), max: 120, windowMin: 60 }])) {
          return json({ error: "Too many attempts. Please try again later." }, 429);
        }
        const pass = await verifyAccessToken(body.access_token);
        if (!pass) return json({ error: "Access required" }, 403);
        const { data, error } = await admin.from("purchases")
          .select("id, user_id, resource_id, status, access_status, access_token_version")
          .eq("id", pass.purchaseId).maybeSingle();
        if (error) return json({ error: "Access check unavailable" }, 500);
        if (!grantsGuestMedia(data, pass)) return json({ error: "Access required" }, 403);
      } else if (!await hasAccess()) {
        return json({ error: "Purchase required" }, 403);
      }
      const { data, error } = await admin.storage.from("resources-private")
        .createSignedUrl(media.path, media.ttl, media.options);
      if (error || !data?.signedUrl) return json({ error: "File temporarily unavailable" }, 500);
      return json({ url: data.signedUrl, expires_in: media.ttl });
    }

    const userId = member?.id;
    if (!userId) return json({ error: "Unauthorized" }, 401);
    if (typeof resource_id !== "string" || !UUID_RE.test(resource_id)) {
      return json({ error: "resource_id required" }, 400);
    }

    const { data: resource, error: resErr } = await admin
      .from("resources")
      .select("id, file_url, is_private, is_published")
      .eq("id", resource_id)
      .maybeSingle();
    if (resErr) return json({ error: "Internal server error" }, 500);
    if (!resource) return json({ error: "Resource not found" }, 404);

    const { data: isAdminData, error: adminErr } = await admin.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (adminErr) return json({ error: "Internal server error" }, 500);
    const isAdmin = isAdminData === true;

    // Unpublished: admin-only
    if (resource.is_published !== true && !isAdmin) {
      return json({ error: "Resource not found" }, 404);
    }

    const { data: privateRow, error: pfErr } = await admin
      .from("resource_private_files")
      .select("storage_path")
      .eq("resource_id", resource_id)
      .maybeSingle();
    if (pfErr) return json({ error: "Internal server error" }, 500);

    const privatePath: string | null = privateRow?.storage_path ?? null;
    const isPrivate = resource.is_private === true || !!privatePath;

    if (!isPrivate) {
      // Public free downloads unchanged
      if (!resource.file_url) return json({ error: "Resource not found" }, 404);
      return json({ url: resource.file_url });
    }

    if (!privatePath) return json({ error: "Resource not found" }, 404);

    if (!isAdmin) {
      // Own completed purchase of this exact resource (survives price being turned off)
      const hasPurchase = await memberHasActivePurchase(admin, userId, resource_id);

      if (!hasPurchase) {
        // Deliberately free = zero product rows of any kind. Anything else fails closed.
        const { count, error: prodErr } = await admin
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("resource_id", resource_id);
        if (prodErr || count === null) return json({ error: "Internal server error" }, 500);
        if (count > 0) return json({ error: "Purchase required" }, 403);
      }
    }

    const path = privatePath.startsWith("resources-private/")
      ? privatePath.replace("resources-private/", "")
      : privatePath;

    const { data: signedUrl, error: signErr } = await admin.storage
      .from("resources-private")
      .createSignedUrl(path, 60);
    if (signErr || !signedUrl) return json({ error: "Failed to generate download URL" }, 500);

    return json({ url: signedUrl.signedUrl });
  } catch {
    return json({ error: "Internal server error" }, 500);
  }
});
