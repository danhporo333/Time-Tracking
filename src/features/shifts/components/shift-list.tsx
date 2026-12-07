import type { ShiftItem } from "../types";
import { CreateShiftForm } from "./create-shift-form";
import { ShiftActions } from "./shift-actions";
import { ShiftForm } from "./shift-form";

type ShiftListProps = { shifts: ShiftItem[] };

export function ShiftList({ shifts }: ShiftListProps) {
  return (
    <div className="flex flex-col gap-4">
      <CreateShiftForm />
      {shifts.map((shift) => (
        <div key={shift.id} className="flex flex-col gap-2">
          <ShiftForm shift={shift} />
          <ShiftActions shift={shift} />
        </div>
      ))}
    </div>
  );
}
