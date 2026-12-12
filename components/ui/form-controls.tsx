"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "ui-focus inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border text-sm font-medium transition-[transform,opacity,background-color,border-color,color] duration-120 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "border-secondary bg-secondary text-secondary-foreground hover:bg-secondary/90",
        ghost:
          "border-transparent bg-transparent text-foreground/85 hover:bg-default-100 hover:text-foreground",
        soft:
          "border-border-subtle bg-default-50 text-foreground hover:border-default-300 hover:bg-default-100",
        danger:
          "border-danger/35 bg-danger/10 text-danger hover:border-danger/55 hover:bg-danger/15",
      },
      size: {
        sm: "h-8 rounded-lg px-3 text-xs",
        md: "h-9 px-3.5 text-sm",
        lg: "h-10 px-5 text-sm font-semibold",
      },
      isIconOnly: {
        true: "h-9 w-9 p-0",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isDisabled?: boolean;
  isPending?: boolean;
  onPress?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    asChild,
    children,
    className,
    disabled,
    isDisabled,
    isPending,
    isIconOnly,
    onClick,
    onPress,
    type = "button",
    variant,
    size,
    ...props
  },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      disabled={disabled || isDisabled || isPending}
      onClick={onPress ?? onClick}
      className={cn(buttonVariants({ variant, size, isIconOnly }), className)}
      {...props}
    >
      {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </Comp>
  );
});

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn("field-control", className)} {...props} />;
  },
);

const chipVariants = cva("inline-flex items-center rounded-md border font-medium tabular-nums", {
  variants: {
    variant: {
      primary: "border-primary/30 bg-primary/12 text-primary",
      secondary: "border-secondary/30 bg-secondary/12 text-secondary",
      soft: "border-border-subtle/70 bg-surface-muted/80 text-default-600",
      surface: "border-[var(--glass-border)] bg-[var(--glass-field-bg)] text-foreground/90",
    },
    size: {
      sm: "px-2.5 py-0.5 text-[11px]",
      md: "px-3 py-1 text-xs",
    },
  },
  defaultVariants: { variant: "soft", size: "md" },
});

type ChipProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof chipVariants>;

export const Chip = Object.assign(
  function Chip({ className, variant, size, ...props }: ChipProps) {
    return <span className={cn(chipVariants({ variant, size }), className)} {...props} />;
  },
  {
    Label({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
      return <span className={cn("truncate", className)} {...props} />;
    },
  },
);

export function ProgressBar({
  value,
  maxValue = 100,
  className,
}: {
  value: number;
  maxValue?: number;
  size?: "sm" | "md";
  "aria-label"?: string;
  className?: string;
}) {
  const width = `${Math.min(100, Math.max(0, (value / maxValue) * 100))}%`;
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-default-200/70", className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-[width] duration-300"
        style={{ width }}
      />
    </div>
  );
}
