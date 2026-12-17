import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface StoryProsCampaignStatus {
  available: boolean;
  registration_closed: boolean;
  closed: boolean;
  closed_at: string | null;
  verification_grace_ends_at: string | null;
  verification_grace_active: boolean;
}

const FAIL_CLOSED: StoryProsCampaignStatus = {
  registration_closed: true,
  closed: true,
  available: false,
  closed_at: null,
  verification_grace_ends_at: null,
  verification_grace_active: false,
};

/**
 * Reads the database campaign switch. Start closed and fail closed so a
 * missing/unavailable status RPC can never expose the founding signup form.
 */
export function useStoryProsCampaign() {
  const [status, setStatus] = useState<StoryProsCampaignStatus>(FAIL_CLOSED);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      // Typed loosely: the generated database types only list this status
      // function once the closure change is applied to the database.
      const { data, error } = await (supabase as any).rpc("get_storypros_campaign_status");
      if (cancelled) return;
      if (error || !data || typeof data !== "object" || Array.isArray(data) || typeof data.closed !== "boolean") {
        setStatus(FAIL_CLOSED);
        return;
      }
      setStatus({
        available: true,
        // Older status responses cannot authorize new registrations.
        registration_closed: data.closed === true || data.registration_closed !== false,
        closed: data.closed === true,
        closed_at: typeof data.closed_at === "string" ? data.closed_at : null,
        verification_grace_ends_at:
          typeof data.verification_grace_ends_at === "string"
            ? data.verification_grace_ends_at
            : null,
        verification_grace_active: data.verification_grace_active === true,
      });
    };

    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    const refreshTimer = window.setInterval(() => void refresh(), 30_000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      window.clearInterval(refreshTimer);
    };
  }, []);

  return status;
}
