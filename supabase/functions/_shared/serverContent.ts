import { memberHasActivePurchase } from "./memberPurchaseAccess.ts";

export async function verifiedMember(req: Request, admin: any) {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return !error && data?.user?.email_confirmed_at ? data.user : null;
}

export async function administrator(admin: any, userId: string): Promise<boolean> {
  const { data, error } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("Role lookup failed");
  return data === true;
}

export async function toolEntitlement(admin: any, userId: string, resourceId: string) {
  if (await administrator(admin, userId)) return true;
  const { data, error } = await admin.from("resources").select("is_published")
    .eq("id", resourceId).maybeSingle();
  if (error) throw new Error("Resource lookup failed");
  if (data?.is_published !== true) return false;
  return memberHasActivePurchase(admin, userId, resourceId);
}