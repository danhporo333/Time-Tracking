"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/components/form-message";
import { promoteStaff, revertProbation } from "../actions";

type ProbationFormProps = { staffId: number; isProbation: boolean };

// Đang thử việc: nút "Lên chính thức" (từ hôm nay). Đã chính thức: nút đưa lại về thử việc khi bấm nhầm.
export function ProbationForm({ staffId, isProbation }: ProbationFormProps) {
  const [state, action, pending] = useActionState(isProbation ? promoteStaff : revertProbation, undefined);

  function confirmSubmit(event: React.FormEvent<HTMLFormElement>) {
    const message = isProbation
      ? "Lên chính thức từ hôm nay? Giờ làm trước hôm nay vẫn tính mức thử việc."
      : "Đưa lại về thử việc? Mọi giờ làm sẽ tính mức thử việc.";
    if (!window.confirm(message)) event.preventDefault();
  }

  return (
    <form action={action} onSubmit={confirmSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={staffId} />
      <p className="text-sm text-stone-600">
        {isProbation
          ? "Đang thử việc: mọi giờ làm tính theo mức thử việc của tháng."
          : "Bấm nhầm lên chính thức thì có thể đưa lại về thử việc."}
      </p>
      {state && !state.success && <FormMessage state={state} successText="" />}
      <button type="submit" disabled={pending} className={isProbation ? "btn-success" : "btn-secondary"}>
        {pending ? "Đang lưu..." : isProbation ? "Lên chính thức" : "Đưa lại về thử việc"}
      </button>
    </form>
  );
}
