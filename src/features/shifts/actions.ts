"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/result";
import { createShiftSchema, shiftIdSchema, updateShiftSchema } from "./schemas";
import {
  createShift as createShiftService,
  deleteShift as deleteShiftService,
  setShiftActive as setShiftActiveService,
  updateShiftSettings,
} from "./service";

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function updateShift(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const parsed = updateShiftSchema.safeParse({
    id: field(formData, "id"),
    startTime: field(formData, "startTime"),
    endTime: field(formData, "endTime"),
    defaultHours: field(formData, "defaultHours"),
    defaultRate: field(formData, "defaultRate"),
  });
  if (!parsed.success) {
    return fail("SHIFT_001", parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", parsed.error.flatten());
  }
  const { id, ...input } = parsed.data;
  const result = await updateShiftSettings(id, input);
  if (result.success) revalidateShiftPages();
  return result;
}

function revalidateShiftPages() {
  for (const path of ["/admin/shifts", "/admin/attendance", "/admin/rates", "/admin/payroll", "/admin/stats", "/me"]) {
    revalidatePath(path);
  }
}

export async function createShift(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const parsed = createShiftSchema.safeParse({
    name: field(formData, "name"),
    startTime: field(formData, "startTime"),
    endTime: field(formData, "endTime"),
    defaultHours: field(formData, "defaultHours"),
    defaultRate: field(formData, "defaultRate"),
  });
  if (!parsed.success) {
    return fail("SHIFT_001", parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", parsed.error.flatten());
  }
  const result = await createShiftService(parsed.data);
  if (result.success) revalidateShiftPages();
  return result;
}

export async function deleteShift(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const parsed = shiftIdSchema.safeParse({ id: field(formData, "id") });
  if (!parsed.success) return fail("COMMON_001", "Không tìm thấy ca");
  const result = await deleteShiftService(parsed.data.id);
  if (result.success) revalidateShiftPages();
  return result;
}

// formData.active: "true" để dùng lại ca, "false" để ẩn ca.
export async function setShiftActive(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();
  const parsed = shiftIdSchema.safeParse({ id: field(formData, "id") });
  if (!parsed.success) return fail("COMMON_001", "Không tìm thấy ca");
  const active = field(formData, "active");
  if (active !== "true" && active !== "false") return fail("COMMON_001", "Trạng thái ca không hợp lệ");
  const result = await setShiftActiveService(parsed.data.id, active === "true");
  if (result.success) revalidateShiftPages();
  return result;
}
