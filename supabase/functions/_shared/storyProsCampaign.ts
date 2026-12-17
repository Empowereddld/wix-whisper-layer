// Every Edge Function reads the same database-controlled campaign state.
// Database triggers and locked RPCs remain authoritative for cutoff races.
export interface StoryProsCampaignState {
  registration_closed: boolean;
  closed: boolean;
  closed_at: string | null;
  verification_grace_ends_at: string | null;
  verification_grace_active: boolean;
}

export async function readStoryProsCampaign(admin: any): Promise<{
  available: boolean;
  state: StoryProsCampaignState | null;
}> {
  try {
    const { data, error } = await admin.rpc("get_storypros_campaign_status");
    if (error || !data || typeof data !== "object" || Array.isArray(data) || typeof data.closed !== "boolean") return { available: false, state: null };
    return {
      available: true,
      state: {
        // Older status responses cannot authorize new registrations.
        registration_closed: data.closed === true || data.registration_closed !== false,
        closed: data.closed === true,
        closed_at: typeof data.closed_at === "string" ? data.closed_at : null,
        verification_grace_ends_at: typeof data.verification_grace_ends_at === "string"
          ? data.verification_grace_ends_at
          : null,
        verification_grace_active: data.verification_grace_active === true,
      },
    };
  } catch {
    return { available: false, state: null };
  }
}

export const campaignClosedResponse = (headers: Record<string, string>) =>
  new Response(JSON.stringify({
    success: false,
    campaign_closed: true,
    awarded: false,
    reason: "campaign_closed",
    points_awarded: 0,
    error: "The Story Pros founding member campaign is closed.",
  }), {
    status: 200,
    headers: { ...headers, "Content-Type": "application/json" },
  });
