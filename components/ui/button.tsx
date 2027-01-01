import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-bold min-h-11 transition-colors disabled:opacity-60",
  {
    variants: {
      variant: { default: "primary", outline: "outlineBtn", light: "soft" },
    },
  },
);
export function Button({
  asChild,
  variant = "default",
  className,
  ...rest
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline" | "light";
}) {
  const C = asChild ? Slot : "button";
  return <C className={twMerge(styles({ variant }), className)} {...rest} />;
}
