"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { ActionToast } from "@/shared/components/action-toast";
import { FormMessage } from "@/shared/components/form-message";
import { createShift } from "../actions";
import { ShiftTimeInput } from "./shift-time-input";

export function CreateShiftForm() {
  const [state, action, pending] = useActionState(createShift, undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (state?.success) dialog.current?.close();
  }, [state]);

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="btn-primary self-start"
      >
        + Thêm ca mới
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl shadow-xl backdrop:bg-black/50"
      >
        <form action={action} className="card flex flex-col gap-4">
          <h2 id={titleId} className="text-lg font-semibold text-stone-900">Thêm ca mới</h2>
          <label className="field-label">
            Tên ca
            <input name="name" required maxLength={50} placeholder="Ví dụ: Ca tối" className="input" />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="field-label">
              Giờ bắt đầu
              <ShiftTimeInput name="startTime" placeholder="07:30" />
            </label>
            <label className="field-label">
              Giờ kết thúc
              <ShiftTimeInput name="endTime" placeholder="16:00" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="field-label">
              Số giờ mặc định
              <input name="defaultHours" required inputMode="decimal" placeholder="8.5" className="input" />
            </label>
            <label className="field-label">
              Mức mặc định (đ/giờ)
              <input name="defaultRate" required inputMode="numeric" placeholder="24000" className="input" />
            </label>
          </div>
          {state && !state.success && <FormMessage state={state} successText="" />}
          <div className="flex justify-end gap-3">
            <button type="button" disabled={pending} onClick={() => dialog.current?.close()} className="btn-secondary">
              Đóng
            </button>
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Đang lưu..." : "Lưu ca"}
            </button>
          </div>
        </form>
      </dialog>
      <ActionToast state={state?.success ? state : undefined} successText="Đã lưu ca thành công" />
    </div>
  );
}
