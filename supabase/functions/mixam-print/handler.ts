type PrintDependencies = {
  authorize: (request: Request) => Promise<"admin" | "unauthorized" | "forbidden">;
  configured: () => { tokenConfigured: boolean; regionConfigured: boolean };
  orders: (request: Request) => Promise<unknown[]>;
};

// No provider requests or submissions until the official API contract is verified.
export function createPrintHandler(deps: PrintDependencies, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const authorization = await deps.authorize(request);
      if (authorization !== "admin") return json({ error: authorization === "unauthorized" ? "Sign in required" : "Administrator access required" }, authorization === "unauthorized" ? 401 : 403);
      const text = await request.text();
      if (text.length > 1024) return json({ error: "Request too large" }, 400);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: "Invalid request" }, 400); }
      if (!body || Array.isArray(body) || typeof body !== "object" || Object.keys(body).some(key => key !== "action") || !["status", "orders"].includes(body.action)) {
        return json({ error: "Only status and orders actions are available. Printing is disabled until setup is complete." }, 400);
      }
      if (body.action === "orders") return json({ orders: await deps.orders(request) });
      return json({ ...deps.configured(), connectionVerified: false, submissionEnabled: false,
        productFamily: "Dan & Daria books", setupStatus: "awaiting_api_specification" });
    } catch {
      return json({ error: "Unable to load print setup. Please try again." }, 503);
    }
  };
}