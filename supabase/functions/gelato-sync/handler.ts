import { checkProducts, type ProductAnswer, type ProductResult, type SiteOption } from "./productCheck.ts";

export type SyncCaller = "admin" | "scheduled" | "unauthorized" | "forbidden";
export type SyncErrorCategory = "provider_auth" | "provider_unavailable" | "unsupported_products" | "template_changed" | "empty_catalogue" | "save_failed";

export class SyncError extends Error {
  constructor(public category: SyncErrorCategory) { super(category); }
}

// There is deliberately no way to write to the shop catalogue or the archived store products from here.
type SyncDependencies = {
  authorize: (request: Request) => Promise<SyncCaller>;
  startRun: (trigger: "manual" | "scheduled") => Promise<string | null>;
  siteOptions: () => Promise<SiteOption[]>;
  askGelato: (productUid: string) => Promise<ProductAnswer>;
  finishRun: (runId: string, result: { status: "succeeded" | "failed"; productCount?: number; errorCategory?: SyncErrorCategory }) => Promise<void>;
};

/** The most serious finding names the run; null means every product was confirmed. */
const finding = (results: ProductResult[]): SyncErrorCategory | null => {
  const has = (status: ProductResult["status"]) => results.some(r => r.status === status);
  return has("unsupported") ? "unsupported_products" : has("template_changed") ? "template_changed" : has("not_checked") ? "provider_unavailable" : null;
};

export function createSyncHandler(deps: SyncDependencies, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    let runId: string | null = null;
    try {
      const caller = await deps.authorize(request);
      if (caller === "unauthorized") return json({ error: "Sign in required" }, 401);
      if (caller === "forbidden") return json({ error: "Administrator access required" }, 403);
      const raw = await request.text();
      if (raw.length > 1024) return json({ error: "Request too large" }, 400);
      let body;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request" }, 400); }
      if (!body || Array.isArray(body) || typeof body !== "object" || Object.keys(body).some(key => key !== "action") || body.action !== "sync") return json({ error: "Only the sync action is available." }, 400);
      runId = await deps.startRun(caller === "scheduled" ? "scheduled" : "manual");
      if (!runId) return json({ error: "A Gelato check has just run. Please wait a minute and try again." }, 409);
      const options = await deps.siteOptions();
      if (!options.length) throw new SyncError("empty_catalogue");
      const results = await checkProducts(options, deps.askGelato);
      if (results.every(r => r.status === "not_checked")) throw new SyncError("provider_unavailable");
      const confirmed = results.filter(r => r.status === "confirmed").length;
      const problem = finding(results);
      await deps.finishRun(runId, { status: problem ? "failed" : "succeeded", productCount: confirmed, ...(problem && { errorCategory: problem }) });
      return json({ checked: results.length, confirmed, results });
    } catch (error) {
      const category: SyncErrorCategory | null = error instanceof SyncError ? error.category : runId ? "save_failed" : null;
      if (runId && category) await deps.finishRun(runId, { status: "failed", errorCategory: category }).catch(() => {});
      return json({ error: "Gelato could not be checked. Nothing in your shop was changed." }, runId ? 502 : 503);
    }
  };
}
