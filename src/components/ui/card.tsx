import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[24px] border border-[#dde5de] bg-white shadow-[0_10px_30px_rgba(31,54,45,0.04)]",
        className,
      )}
      {...props}
    />
  );
}
