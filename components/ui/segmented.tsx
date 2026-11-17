"use client";

import { cn } from "@/lib/cn";

/** Grup pilihan tunggal bergaya tombol bersambung (radio group yang aksesibel). */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-small font-medium text-ink">{label}</legend>
      <div role="radiogroup" aria-label={label} className="mt-1.5 inline-flex rounded-sm border border-rule bg-paper p-0.5">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-7 rounded-[3px] px-3 text-small text-ink-muted transition-colors duration-150",
              "hover:text-ink aria-checked:bg-surface aria-checked:font-medium aria-checked:text-ink aria-checked:shadow-[0_0_0_1px_var(--rule)]",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
