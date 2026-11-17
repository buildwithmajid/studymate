import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const fieldBase = cn(
  "w-full rounded-sm border border-rule bg-surface px-3 text-ui text-ink",
  "placeholder:text-ink-muted transition-colors duration-150 ease-out",
  "hover:border-ink-muted/60 focus-visible:border-accent focus-visible:outline-offset-0",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-danger",
);

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-20 resize-y py-2", className)} {...props} />;
}

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (a11y: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
  }) => ReactNode;
};

/** Label + kontrol + hint/error dengan aria yang sudah tersambung. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  const descId = error || hint ? `${id}-desc` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-ink">
        {label}
      </label>
      {children({ id, "aria-describedby": descId, "aria-invalid": error ? true : undefined })}
      {(error || hint) && (
        <p id={descId} className={cn("text-small", error ? "text-danger" : "text-ink-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-ui text-ink", className)}>
      <input type="checkbox" className="size-4 cursor-pointer accent-accent" {...props} />
      {label}
    </label>
  );
}
