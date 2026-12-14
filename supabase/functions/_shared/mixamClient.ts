// Mixam network client. Destination is one of the official Mixam sites chosen by MIXAM_REGION.
// Tokens last one hour and belong to one site, so saved account sign-in details are preferred over a pasted token.
import { mixamHost, type MixamResult } from "./mixamPrint.ts";

let cached: { token: string; host: string; expires: number } | null = null;

export function mixamConfiguration() {
  return {
    tokenConfigured: Boolean(Deno.env.get("MIXAM_API_TOKEN")),
    loginConfigured: Boolean(Deno.env.get("MIXAM_USER_EMAIL") && Deno.env.get("MIXAM_USER_PASSWORD")),
    regionConfigured: Boolean(mixamHost(Deno.env.get("MIXAM_REGION"))),
  };
}

async function token(host: string, fresh: boolean): Promise<string | null | "unavailable"> {
  const email = Deno.env.get("MIXAM_USER_EMAIL"), password = Deno.env.get("MIXAM_USER_PASSWORD");
  if (!email || !password) return Deno.env.get("MIXAM_API_TOKEN")?.trim() || null;
  if (!fresh && cached && cached.host === host && cached.expires > Date.now()) return cached.token;
  let response: Response;
  try {
    response = await fetch(`${host}/api/user/token`, {
      headers: { Authorization: `Basic ${btoa(unescape(encodeURIComponent(`${email}:${password}`)))}`, Accept: "text/plain" },
      signal: AbortSignal.timeout(15000),
    });
  } catch { return "unavailable"; }
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) return "unavailable";
  const value = (await response.text()).trim();
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(value)) return "unavailable";
  cached = { token: value, host, expires: Date.now() + 45 * 60_000 };
  return value;
}

export async function mixam<T = any>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<MixamResult<T>> {
  const host = mixamHost(Deno.env.get("MIXAM_REGION"));
  if (!host) return { kind: "not_configured" };
  for (let attempt = 0; attempt < 2; attempt++) {
    const bearer = await token(host, attempt === 1);
    if (bearer === "unavailable") return { kind: "unavailable" };
    // A saved token that is not shaped like a Mixam token can never be accepted.
    if (bearer && !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(bearer)) { console.error("mixam saved token is not in token format"); return { kind: "credentials" }; }
    if (!bearer) return Deno.env.get("MIXAM_API_TOKEN") || Deno.env.get("MIXAM_USER_EMAIL") ? { kind: "credentials" } : { kind: "not_configured" };
    let response: Response;
    try {
      response = await fetch(`${host}${path}`, {
        method: init.method || "GET",
        headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json", ...(init.body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(init.timeoutMs || 20000),
      });
    } catch (error) {
      console.error("mixam request failed before a reply", (error as Error)?.name || "error");
      return { kind: "unavailable" };
    }
    // Status only: never log paths with order references, bodies or credentials.
    if (!response.ok) console.error("mixam reply status", response.status, response.headers.get("content-type") || "");
    if (response.status === 401 || response.status === 403) {
      // An unauthorized reply means the request was not accepted, so one retry with a new token is safe.
      if (attempt === 0 && cached) { cached = null; continue; }
      return { kind: "credentials" };
    }
    if (response.status >= 400 && response.status < 500) {
      let message = "";
      try { const body = await response.json(); message = typeof body?.message === "string" ? body.message : ""; } catch { /* no usable detail */ }
      return { kind: "rejected", status: response.status, message: message.replace(/[\u0000-\u001f]+/g, " ").slice(0, 300) };
    }
    if (!response.ok) return { kind: "unavailable" };
    try { return { kind: "ok", data: await response.json() as T }; } catch { return { kind: "unavailable" }; }
  }
  return { kind: "credentials" };
}
