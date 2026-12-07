"use client";

import { useActionState } from "react";
import { FormMessage } from "@/shared/components/form-message";
import { saveMonthlyRates } from "../actions";
import type { RateRow, RateShift } from "../types";

type RatesFormProps = {
  month: string;
  shifts: RateShift[];
  rows: RateRow[];
};

export function RatesForm({ month, shifts, rows }: RatesFormProps) {
  const [state, action, pending] = useActionState(saveMonthlyRates, undefined);
  const editable = rows.filter((r) => shifts.some((s) => r.rates[s.id] !== undefined));

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      {rows.map((row) => {
        const missing = shifts.filter((s) => row.rates[s.id] === undefined);
        return (
          <div key={row.userId} className="card flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-stone-900">{row.fullName}</p>
                <p className="text-sm text-stone-500">{row.username}</p>
              </div>
              {row.isProbation && (
                <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-800">
                  Thử việc
                </span>
              )}
            </div>
            {row.isProbation && (
              <p className="text-sm text-stone-500">
                Đang tính theo mức thử việc. Mức dưới đây dùng khi lên chính thức.
              </p>
            )}
            {missing.length > 0 && (
              <p className="text-sm text-amber-700">
                Chưa có mức lương của tháng này: {missing.map((s) => s.name).join(", ")}.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              {shifts.map((shift) => {
                const rate = row.rates[shift.id];
                if (rate === undefined) return null;
                return (
                  <label key={shift.id} className="field-label">
                    <input type="hidden" name="pair" value={`${row.userId}:${shift.id}`} />
                    {shift.name} (đ/giờ)
                    <input
                      name={`rate-${row.userId}-${shift.id}`}
                      required
                      inputMode="numeric"
                      defaultValue={rate}
                      className="input"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
      <FormMessage state={state} successText="Đã lưu mức lương." />
      {editable.length > 0 && (
        <button type="submit" disabled={pending} className="btn-primary sticky bottom-4 shadow-lg">
          {pending ? "Đang lưu..." : "Lưu mức lương"}
        </button>
      )}
    </form>
  );
}