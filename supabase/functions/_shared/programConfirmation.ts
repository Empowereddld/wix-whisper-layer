const SOURCES = new Set(["workshop", "educational-app"]);
const encode = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function signature(payload: string) {
  const secret = Deno.env.get("STORYPROS_DASHBOARD_SECRET");
  if (!secret) throw new Error("Confirmation unavailable");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`program-confirm:${payload}`));
  return encode(String.fromCharCode(...new Uint8Array(sig)));
}
export async function issueProgramConfirmation(email: string, source: string) {
  if (!SOURCES.has(source)) throw new Error("Unknown source");
  const payload = `p1.${encode(email)}.${Math.floor(Date.now() / 1000) + 604800}.${source}`;
  return `${payload}.${await signature(payload)}`;
}
export async function verifyProgramConfirmation(raw: unknown): Promise<{email: string; source: string} | null> {
  if (typeof raw !== "string" || raw.length > 650) return null;
  const parts = raw.split(".");
  if (parts.length !== 5 || parts[0] !== "p1" || !SOURCES.has(parts[3]) || !/^\d{9,11}$/.test(parts[2]) || Number(parts[2]) < Date.now() / 1000) return null;
  const expected = await signature(parts.slice(0, 4).join("."));
  let diff = expected.length ^ parts[4].length;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (parts[4].charCodeAt(i) || 0);
  if (diff) return null;
  try {
    const email = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? { email, source: parts[3] } : null;
  } catch { return null; }
}