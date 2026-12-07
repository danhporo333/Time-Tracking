"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/components/form-message";
import { deleteShift, setShiftActive } from "../actions";
import type { ShiftItem } from "../types";

type ShiftActionsProps = { shift: ShiftItem };

// Ẩn hoặc dùng lại ca; xóa ca (chỉ ca do chủ quán thêm). Form riêng, không lồng trong form lưu.
export function ShiftActions({ shift }: ShiftActionsProps) {
  const [activeState, activeAction, activePending] = useActionState(setShiftActive, undefined);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteShift, undefined);

  function confirmDelete(event: React.FormEvent<HTMLFormElement>) {
    const message = `Xóa ${shift.name}? Mức lương của ca này cũng bị xóa, không khôi phục được.`;
    if (!window.confirm(message)) event.preventDefault();
  }

  return (
    <div className="flex flex-col gap-2 px-1">
      <div className="flex gap-3">
        <form action={activeAction} className="flex-1">
          <input type="hidden" name="id" value={shift.id} />
          <input type="hidden" name="active" value={String(!shift.isActive)} />
          <button type="submit" disabled={activePending} className="btn-secondary w-full">
            {shift.isActive ? "Ẩn ca" : "Dùng lại ca"}
          </button>
        </form>
        {!shift.isSystem && (
          <form action={deleteAction} onSubmit={confirmDelete} className="flex-1">
            <input type="hidden" name="id" value={shift.id} />
            <button type="submit" disabled={deletePending} className="btn-danger w-full">
              {deletePending ? "Đang xóa..." : "Xóa ca"}
            </button>
          </form>
        )}
      </div>
      {activeState && !activeState.success && <FormMessage state={activeState} successText="" />}
      {deleteState && !deleteState.success && <FormMessage state={deleteState} successText="" />}
    </div>
  );
}