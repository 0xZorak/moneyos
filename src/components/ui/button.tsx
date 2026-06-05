import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#176b50]/30 disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" && "bg-[#176b50] text-white shadow-sm hover:bg-[#0d4d3a]",
        variant === "secondary" && "border border-[#dde5de] bg-white text-[#263630] hover:bg-[#f5f8f5]",
        variant === "quiet" && "text-[#176b50] hover:bg-[#dcefe7]",
        className,
      )}
      {...props}
    />
  );
}
