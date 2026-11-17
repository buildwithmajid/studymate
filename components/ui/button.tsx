import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border border-rule bg-surface text-ink hover:border-ink-muted",
  ghost: "text-ink hover:bg-ink/5",
  danger: "border border-rule bg-surface text-danger hover:border-danger hover:bg-danger-soft",
} as const;

const sizes = {
  sm: "h-7 gap-1.5 px-2.5 text-small",
  md: "h-9 gap-2 px-3.5 text-ui",
  icon: "size-8",
} as const;

export type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  /** Saat true: tombol nonaktif dan menampilkan `pendingLabel` (teks status, bukan spinner). */
  pending?: boolean;
  pendingLabel?: string;
};

export function Button({
  variant = "secondary",
  size = "md",
  pending = false,
  pendingLabel,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-sm font-medium",
        "transition-colors duration-150 ease-out",
        "disabled:pointer-events-none disabled:opacity-50",
        "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
