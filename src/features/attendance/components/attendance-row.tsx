"use client";

import { useState } from "react";
import type { DayEntryRow, DayShift } from "../types";

type AttendanceRowProps = {
  row: DayEntryRow;
  shifts: DayShift[];
};

function chipClass(selected: boolean, tone: "shift" | "off") {
  const on = tone === "off" ? "border-stone-700 bg-stone-700 text-white" : "border-red-600 bg-red-600 text-white";
  const off = "border-stone-300 bg-white text-stone-700 hover:bg-stone-50";
  return `relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-center text-sm leading-5 font-semibold select-none focus-within:ring-2 focus-within:ring-red-500 focus-within:ring-offset-2 ${selected ? on : off}`;
}

export function AttendanceRow({ row, shifts }: AttendanceRowProps) {
  const availableShifts = shifts.filter((s) => s.isActive || row.shifts[s.id] !== undefined);
  const [off, setOff] = useState(row.off);
  const [on, setOn] = useState<Record<number, boolean>>(
    Object.fromEntries(shifts.map((s) => [s.id, row.shifts[s.id] !== undefined])),
  );
  const [hours, setHours] = useState<Record<number, string>>(
    Object.fromEntries(shifts.map((s) => [s.id, String(row.shifts[s.id]?.hours ?? s.defaultHours)])),
  );
  const id = row.userId;

  function toggleShift(shift: DayShift, checked: boolean) {
    setOn((s) => ({ ...s, [shift.id]: checked }));
    if (checked) {
      setOff(false);
      setHours((h) => ((h[shift.id] ?? "").trim() === "" ? { ...h, [shift.id]: String(shift.defaultHours) } : h));
    }
  }

  function toggleOff(checked: boolean) {
    setOff(checked);
    if (checked) setOn(Object.fromEntries(shifts.map((s) => [s.id, false])));
  }

  return (
    <div className="card flex flex-col gap-3">
      <input type="hidden" name="userId" value={id} />
      <div>
        <p className="font-semibold text-stone-900">{row.fullName}</p>
        <p className="text-sm text-stone-500">{row.username}</p>
      </div>
      <div className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {availableShifts.map((shift) => (
          <label key={shift.id} className={chipClass(on[shift.id] ?? false, "shift")}>
            <input
              type="checkbox"
              name={`shift-${shift.id}-${id}`}
              checked={on[shift.id] ?? false}
              onChange={(e) => toggleShift(shift, e.target.checked)}
              className="sr-only"
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">{shift.name}{!shift.isActive && " (đã ẩn)"}</span>
          </label>
        ))}
        <label className={chipClass(off, "off")}>
          <input
            type="checkbox"
            name={`off-${id}`}
            checked={off}
            onChange={(e) => toggleOff(e.target.checked)}
            className="sr-only"
          />
          Off
        </label>
      </div>
      {availableShifts.map(
        (shift) =>
          on[shift.id] && (
            <fieldset key={shift.id} className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-3">
              <legend className="max-w-full px-1 text-sm font-semibold text-stone-800 [overflow-wrap:anywhere]">
                {shift.name}{!shift.isActive && " (đã ẩn)"}
              </legend>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
                <label className="field-label min-w-0">
                  Số giờ
                  <input
                    name={`hours-${shift.id}-${id}`}
                    inputMode="decimal"
                    value={hours[shift.id] ?? ""}
                    onChange={(e) => setHours((h) => ({ ...h, [shift.id]: e.target.value }))}
                    className="input"
                  />
                </label>
                <label className="field-label min-w-0">
                  Ghi chú
                  <input
                    name={`note-${shift.id}-${id}`}
                    maxLength={255}
                    defaultValue={row.shifts[shift.id]?.note ?? ""}
                    placeholder="Ví dụ: về sớm lúc 13h"
                    className="input"
                  />
                </label>
              </div>
            </fieldset>
          ),
      )}
    </div>
  );
}
