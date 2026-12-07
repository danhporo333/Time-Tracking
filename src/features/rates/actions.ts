"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/result";
import { monthSchema, saveProbationRateSchema, saveRatesSchema } from "./schemas";
import { ensureMonthRatesFor, saveProbationRateFor, saveRatesFor } from "./service";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function ensureMonthRates(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const month = monthSchema.safeParse(field(formData, "month"));
  if (!month.success) return fail("COMMON_002", "Tháng sai định dạng");
  const result = await ensureMonthRatesFor(month.data);
  if (result.success) revalidatePath("/admin/rates");
  return result;
}

export async function saveMonthlyRates(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const month = monthSchema.safeParse(field(formData, "month"));
  if (!month.success) return fail("COMMON_002", "Tháng sai định dạng");

  // Mỗi mức gửi một cặp "pair" = "<userId>:<shiftId>" và một ô "rate-<userId>-<shiftId>".
  const pairs = formData.getAll("pair").filter((v): v is string => typeof v === "string");
  const byUser = new Map<string, { shiftId: string; rate: string }[]>();
  for (const pair of pairs) {
    const [userId = "", shiftId = ""] = pair.split(":");
    byUser.set(userId, [...(byUser.get(userId) ?? []), { shiftId, rate: field(formData, `rate-${userId}-${shiftId}`) }]);
  }
  const entries = [...byUser].map(([userId, rates]) => ({ userId, rates }));

  const parsed = saveRatesSchema.safeParse({ month: month.data, entries });
  if (!parsed.success) {
    const rateIssue = parsed.error.issues.find((i) => i.path.includes("rate"));
    if (rateIssue) return fail("RATE_001", rateIssue.message, parsed.error.flatten());
    return fail("COMMON_001", parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", parsed.error.flatten());
  }
  const result = await saveRatesFor(parsed.data.month, parsed.data.entries);
  if (result.success) revalidatePath("/admin/rates");
  return result;
}

export async function saveProbationRate(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const parsed = saveProbationRateSchema.safeParse({
    month: field(formData, "month"),
    probationRate: field(formData, "probationRate"),
  });
  if (!parsed.success) {
    const rateIssue = parsed.error.issues.find((i) => i.path[0] === "probationRate");
    if (rateIssue) return fail("RATE_001", rateIssue.message, parsed.error.flatten());
    return fail("COMMON_002", "Tháng sai định dạng");
  }
  const result = await saveProbationRateFor(parsed.data.month, parsed.data.probationRate);
  if (result.success) revalidatePath("/admin/rates");
  return result;
}
