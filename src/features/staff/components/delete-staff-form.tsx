"use client";

import { useActionState } from "react";
import { deleteStaff } from "../actions";
import { FormMessage } from "@/shared/components/form-message";

type DeleteStaffFormProps = { staffId: number; fullName: string };

export function DeleteStaffForm({ staffId, fullName }: DeleteStaffFormProps) {
  const [state, action, pending] = useActionState(deleteStaff, undefined);

  function confirmSubmit(event: React.FormEvent<HTMLFormElement>) {
    const message = `Xóa nhân viên ${fullName}? Toàn bộ chấm công, thưởng phạt và mức lương của người này cũng bị xóa, không khôi phục được.`;
    if (!window.confirm(message)) event.preventDefault();
  }

  return (
    <form action={action} onSubmit={confirmSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={staffId} />
      {state && !state.success && <FormMessage state={state} successText="" />}
      <button type="submit" disabled={pending} className="btn-danger">
        {pending ? "Đang xóa..." : "Xóa nhân viên"}
      </button>
    </form>
  );
}
