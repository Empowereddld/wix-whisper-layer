import { campaignClosedResponse } from "../_shared/storyProsCampaign.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// The founding campaign is permanently closed, so link clicks earn nothing.
// This public endpoint only tells older pages that; it must never read or
// change member records, because a referral code proves nothing about the caller.
export function handler(req: Request): Response {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  return campaignClosedResponse(corsHeaders);
}

if (import.meta.main) Deno.serve(req => handler(req));
