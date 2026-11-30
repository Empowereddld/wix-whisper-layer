// Preserve independent entitlements: one suspended purchase never blocks another.
export async function memberHasActivePurchase(admin: any, userId: string, resourceId: string): Promise<boolean> {
  const { data, error } = await admin.from("purchases").select("id")
    .eq("user_id", userId).eq("resource_id", resourceId)
    .eq("status", "completed").eq("access_status", "active").limit(1);
  if (error) throw new Error("Purchase lookup failed");
  return (data?.length ?? 0) > 0;
}