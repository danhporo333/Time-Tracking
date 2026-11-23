"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/components/form-message";
import { saveProbationRate } from "../actions";

type ProbationRateFormProps = {
  month: string;
  // null khi tháng chưa tạo mức lương
  probationRate: number | null;
};

export function ProbationRateForm({ month, probationRate }: ProbationRateFormProps) {
  const [state, action, pending] = useActionState(saveProbationRate, undefined);

  return (
    <form action={action} className="card flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      <div>
        <p className="font-semibold text-stone-900">Mức thử việc</p>
        <p className="text-sm text-stone-500">Dùng cho mọi nhân viên đang thử việc, cả ca sáng và ca chiều.</p>
      </div>
      {probationRate === null ? (
        <p className="text-sm text-amber-700">Chưa có mức thử việc của tháng này.</p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="field-label flex-1">
            Thử việc (đ/giờ)
            <input
              name="probationRate"
              required
              inputMode="numeric"
              defaultValue={probationRate}
              className="input"
            />
          </label>
          <button type="submit" disabled={pending} className="btn-primary sm:w-auto">
            {pending ? "Đang lưu..." : "Lưu mức thử việc"}
          </button>
        </div>
      )}
      <FormMessage state={state} successText="Đã lưu mức thử việc." />
    </form>
  );
}
