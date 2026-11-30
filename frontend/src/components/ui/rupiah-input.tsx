import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { formatRupiahDigits, parseRupiahDigits } from "@/lib/utils";

interface RupiahInputProps
  extends Omit<ComponentProps<typeof Input>, "type" | "value" | "onChange"> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
}

/** Input nominal Rupiah bertitik pemisah ribuan (misal 250000 -> "250.000"). */
export function RupiahInput({
  value,
  onValueChange,
  min = 0,
  onBlur,
  ...props
}: RupiahInputProps) {
  const [isCleared, setIsCleared] = useState(false);

  const displayValue =
    isCleared && value === 0 ? "" : formatRupiahDigits(value);

  return (
    <Input
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        if (digits === "") {
          setIsCleared(true);
          onValueChange(0);
          return;
        }
        setIsCleared(false);
        onValueChange(parseRupiahDigits(digits));
      }}
      onBlur={(e) => {
        setIsCleared(false);
        if (value < min) {
          onValueChange(min);
        }
        onBlur?.(e);
      }}
      {...props}
    />
  );
}

