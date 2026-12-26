// Audit trail for Story Pros waitlist sends, written to public.email_send_log.
// Logging is best effort: it never throws, never retries a send and never
// changes the response. Rows hold no subject, body, link, raw error or
// caller-supplied text; only allowlisted names and categories.

export const AUDIT_TABLE = "email_send_log";
export const MEMBER_SOURCE = "storypros_waitlist";
// The healthcheck's auth-gate probe is internal traffic, not member mail.
export const PROBE_TEMPLATE = "__healthcheck_probe__";
export const PROBE_NAME = "storypros_internal_probe";
export const UNKNOWN_TEMPLATE = "storypros_unknown_template";

const KNOWN_TEMPLATES = new Set([
  "verify_dashboard_ownership", "founding_campaign_closed_welcome", "welcome",
  "email2_points_tiers", "email3_tier2", "email4_tier3", "email5_tier4", "email6_tier5",
  "email7_tier6_founder", "email7b_tier6_legend", "email7b_tier6", "referral_joined",
  "verification", "verification_reminder_1", "verification_reminder_2", "dashboard_recovery",
  "ef_guide_link_update", "weekly_digest", "nudge", "founder_scarcity",
  "inactivity_reengagement", "announcement", "slp_claim_admin_alert",
]);

export function safeTemplateName(template: unknown): string {
  if (template === PROBE_TEMPLATE) return PROBE_NAME;
  return typeof template === "string" && KNOWN_TEMPLATES.has(template) ? template : UNKNOWN_TEMPLATE;
}

const REASONS = new Set([
  "campaign_status_unavailable", "founding_campaign_closed", "verification_lookup_unavailable",
  "verification_not_eligible_for_grace", "suppression_list", "provider_not_configured",
  "pre_send_error", "post_dispatch_error", "transport_error", "transport_timeout",
  "provider_rejected", "provider_rate_limited", "provider_server_error", "provider_unexpected_status",
  "malformed_success", "missing_provider_id", "unclassified",
]);

export type AuditStatus = "pending" | "sent" | "failed" | "suppressed";
export interface AuditResult {
  status: AuditStatus;
  outcome: "provider_accepted" | "unknown" | "failed" | "suppressed";
  reason?: string;
  httpStatus?: number;
  providerMessageId?: string;
}

export const accepted = (providerMessageId: string): AuditResult =>
  ({ status: "sent", outcome: "provider_accepted", providerMessageId });
export const unknown = (reason: string, httpStatus?: number): AuditResult =>
  ({ status: "pending", outcome: "unknown", reason, httpStatus });
export const failed = (reason: string, httpStatus?: number): AuditResult =>
  ({ status: "failed", outcome: "failed", reason, httpStatus });
export const suppressedBy = (reason: string): AuditResult =>
  ({ status: "suppressed", outcome: "suppressed", reason });

// A provider ID is usable only when it is a short plain token.
export function usableProviderId(id: unknown): string | null {
  return typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : null;
}

// Only a definitive refusal counts as failed; anything that may still have
// been handed to the provider stays unresolved.
export function classifyHttpFailure(status: number): AuditResult {
  if (status === 429) return failed("provider_rate_limited", status);
  if (status >= 400 && status < 500 && status !== 408) return failed("provider_rejected", status);
  if (status >= 500 || status === 408) return unknown("provider_server_error", status);
  return unknown("provider_unexpected_status", status);
}

export function classifyTransportError(error: unknown): AuditResult {
  const name = error instanceof Error ? error.name : "";
  return unknown(name === "AbortError" || name === "TimeoutError" ? "transport_timeout" : "transport_error");
}

export interface AuditOptions {
  requestedTemplate: unknown;
  recipient: unknown;
  softTimeoutMs?: number; // how long the request waits for a log write
  hardTimeoutMs?: number; // when a write still in flight is abandoned
  now?: () => number;
  newId?: () => string;
  waitUntil?: ((p: Promise<unknown>) => void) | null;
}

export interface SendAudit {
  readonly attemptId: string | null;
  readonly providerCallStarted: boolean;
  setEffectiveTemplate(template: unknown): void;
  started(): Promise<void>;
  resolve(result: AuditResult): void;
  finish(): Promise<void>;
}

const sleep = (ms: number) => {
  let id: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<"timeout">((r) => { id = setTimeout(() => r("timeout"), ms); });
  return { promise, cancel: () => clearTimeout(id) };
};

export function createSendAudit(db: any, opts: AuditOptions): SendAudit {
  const now = opts.now ?? Date.now;
  const soft = opts.softTimeoutMs ?? 1200;
  const hard = Math.max(opts.hardTimeoutMs ?? 8000, soft);
  const waitUntil = opts.waitUntil !== undefined
    ? opts.waitUntil
    : (typeof (globalThis as any).EdgeRuntime?.waitUntil === "function"
      ? (p: Promise<unknown>) => (globalThis as any).EdgeRuntime.waitUntil(p)
      : null);

  const recipient = typeof opts.recipient === "string" ? opts.recipient.trim().toLowerCase() : "";
  const enabled = !!db && recipient.length > 0 && recipient.length <= 320;
  let attemptId: string | null = null;
  try {
    attemptId = enabled ? `storypros:${(opts.newId ?? (() => crypto.randomUUID()))()}` : null;
  } catch { attemptId = null; }

  const requested = safeTemplateName(opts.requestedTemplate);
  const source = requested === PROBE_NAME ? PROBE_NAME : MEMBER_SOURCE;
  const startedAt = now();
  let effective: string | null = null;
  let providerCallStarted = false;
  let startedWritten = false;
  let result: AuditResult | null = null;
  let finished = false;
  let chain: Promise<void> = Promise.resolve();

  const insertOnce = async (row: Record<string, unknown>): Promise<void> => {
    const controller = new AbortController();
    const limit = sleep(hard);
    try {
      const run = (async () => {
        let query = db.from(AUDIT_TABLE).insert(row);
        if (query && typeof query.abortSignal === "function") query = query.abortSignal(controller.signal);
        const res = await query;
        const code = res?.error?.code;
        if (res?.error) console.warn("storypros audit write refused", { code: typeof code === "string" && /^[A-Za-z0-9]{1,10}$/.test(code) ? code : "other" });
      })();
      run.catch(() => {});
      if (await Promise.race([run, limit.promise]) === "timeout") {
        controller.abort();
        console.warn("storypros audit write abandoned", { category: "timeout" });
      }
    } catch {
      console.warn("storypros audit write failed", { category: "exception" });
    } finally {
      limit.cancel();
    }
  };

  // Writes are chained so the started row always precedes the final row.
  const write = async (row: Record<string, unknown>): Promise<void> => {
    try {
      chain = chain.then(() => insertOnce(row));
      const limit = sleep(soft);
      const first = await Promise.race([chain, limit.promise]);
      limit.cancel();
      if (first === "timeout" && waitUntil) {
        try { waitUntil(chain); } catch { /* the write keeps its own hard limit */ }
      }
    } catch { /* never surfaces */ }
  };

  const row = (phase: "started" | "terminal", r: AuditResult | { status: "pending"; outcome: "started" }) => {
    const t = now();
    const metadata: Record<string, unknown> = {
      source, phase, outcome: r.outcome,
      requested_template: requested, effective_template: effective ?? requested,
      attempt_id: attemptId, event_at: new Date(t).toISOString(), elapsed_ms: Math.max(0, t - startedAt),
    };
    if ("reason" in r && r.reason) metadata.reason = REASONS.has(r.reason) ? r.reason : "unclassified";
    if ("httpStatus" in r && Number.isInteger(r.httpStatus)) metadata.http_status = r.httpStatus;
    if ("providerMessageId" in r && r.providerMessageId) metadata.provider_message_id = r.providerMessageId;
    return { message_id: attemptId, template_name: effective ?? requested, recipient_email: recipient, status: r.status, metadata };
  };

  return {
    get attemptId() { return attemptId; },
    get providerCallStarted() { return providerCallStarted; },
    setEffectiveTemplate(template: unknown) {
      effective = source === PROBE_NAME ? PROBE_NAME : safeTemplateName(template);
    },
    async started() {
      providerCallStarted = true;
      if (!attemptId || startedWritten || finished) return;
      startedWritten = true;
      try { await write(row("started", { status: "pending", outcome: "started" })); } catch { /* best effort */ }
    },
    resolve(r: AuditResult) {
      if (!result) result = r;
    },
    async finish() {
      if (finished) return;
      finished = true;
      if (!attemptId) return;
      try {
        let r = result ?? (providerCallStarted ? unknown("unclassified") : failed("unclassified"));
        // Accepted is claimed only with a usable provider ID.
        if (r.status === "sent" && !usableProviderId(r.providerMessageId)) r = unknown("missing_provider_id");
        await write(row("terminal", r));
      } catch { /* best effort */ }
    },
  };
}
