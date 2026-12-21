"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer size-4 shrink-0 rounded-[4px] border border-[#cfcbc3] bg-white shadow-xs transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-[#FBCBA7] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-[#FF843D] data-[state=checked]:bg-[#FF843D] data-[state=checked]:text-white data-[state=indeterminate]:border-[#FF843D] data-[state=indeterminate]:bg-[#FF843D] data-[state=indeterminate]:text-white",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-current transition-none"
      >
        <Check className="size-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
