"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/result";
import { saveDayEntriesSchema } from "./schemas";
import { saveDayEntriesFor } from "./service";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function shiftFrom(formData: FormData, shiftId: string, id: string) {
  if (formData.get(`shift-${shiftId}-${id}`) !== "on") return [];
  return [{ shiftId, hours: text(formData, `hours-${shiftId}-${id}`), note: text(formData, `note-${shiftId}-${id}`) }];
}
export async function saveDayEntries(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireOwner();

  // Biểu mẫu gửi danh sách "shiftId" (các ca hiển thị). Mỗi nhân viên gửi: userId, off-<id>, và với mỗi ca:
  // shift-<shiftId>-<id>, hours-<shiftId>-<id>, note-<shiftId>-<id>.
  const shiftIds = formData.getAll("shiftId").filter((v): v is string => typeof v === "string");
  const userIds = formData.getAll("userId").filter((v): v is string => typeof v === "string");
  const entries = userIds.map((id) => ({
    userId: id,
    off: formData.get(`off-${id}`) === "on",
    shifts: shiftIds.flatMap((shiftId) => shiftFrom(formData, shiftId, id)),
  }));

  // Ô "holiday" tích thì gửi kèm ghi chú "holidayNote" (tên ngày lễ), không tích thì không phải ngày lễ.
  const holiday = formData.get("holiday") === "on" ? { note: text(formData, "holidayNote") } : null;

  const parsed = saveDayEntriesSchema.safeParse({ date: text(formData, "date"), entries, holiday });
  if (!parsed.success) {
    const issues = parsed.error.issues;
    if (issues.some((i) => i.path[0] === "date")) {
      return fail("COMMON_002", "Ngày sai định dạng", parsed.error.flatten());
    }
    if (issues.some((i) => i.path[0] === "holiday")) {
      return fail("ATT_004", issues[0]?.message ?? "Thiếu tên ngày lễ", parsed.error.flatten());
    }
    const hoursIssue = issues.find((i) => i.path.includes("hours"));
    if (hoursIssue) return fail("ATT_001", hoursIssue.message, parsed.error.flatten());
    return fail("COMMON_001", issues[0]?.message ?? "Dữ liệu không hợp lệ", parsed.error.flatten());
  }

  const result = await saveDayEntriesFor(parsed.data.date, parsed.data.entries, parsed.data.holiday);
  if (result.success) {
    revalidatePath("/admin/attendance");
    revalidatePath("/admin/payroll");
    revalidatePath("/me");
  }
  return result;
}
