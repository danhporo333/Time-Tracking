import type { ChangeEvent } from "react";

type ShiftTimeInputProps = {
  name: "startTime" | "endTime";
  defaultValue?: string;
  placeholder: string;
};

function formatTimeInput(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const typed = input.value;
  const digits = typed.replace(/\D/g, "").slice(0, 4);
  const formatted = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  if (formatted === typed) return;

  const digitsBeforeCaret = Math.min(typed.slice(0, input.selectionStart ?? typed.length).replace(/\D/g, "").length, 4);
  const caret = digitsBeforeCaret > 2 ? digitsBeforeCaret + 1 : digitsBeforeCaret;
  input.value = formatted;
  input.setSelectionRange(caret, caret);
}

export function ShiftTimeInput({ name, defaultValue, placeholder }: ShiftTimeInputProps) {
  return (
    <input
      name={name}
      required
      inputMode="numeric"
      defaultValue={defaultValue}
      placeholder={placeholder}
      onChange={formatTimeInput}
      className="input"
    />
  );
}
