import { GOALS } from "./goals.ts";
import { toolEntitlement } from "../_shared/serverContent.ts";

export const IEP_RESOURCE_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
export const PREVIEW_IDS = new Set([1, 2, 3, 4]);

export async function goalContent(admin: any, userId: string) {
  const hasPurchased = await toolEntitlement(admin, userId, IEP_RESOURCE_ID);
  return {
    hasPurchased,
    goals: GOALS.map(goal => hasPurchased || PREVIEW_IDS.has(goal.id) ? goal :
      { id: goal.id, cat: goal.cat, sub: goal.sub, preview: goal.preview, tpl: "", fields: [] }),
  };
}