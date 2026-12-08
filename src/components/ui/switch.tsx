"use client";

import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    ref={ref}
    className={cn(
      // área de toque de 44px com trilho visual menor
      "group relative inline-flex h-11 w-[52px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-none disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    <span className="absolute h-[30px] w-[50px] rounded-full bg-[#E3D9CF] transition-colors duration-200 group-data-[state=checked]:bg-brand group-focus-visible:ring-2 group-focus-visible:ring-brand/40" />
    <SwitchPrimitives.Thumb className="pointer-events-none relative block size-[26px] -translate-x-[10px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transition-transform duration-200 ease-[cubic-bezier(.3,1.4,.6,1)] data-[state=checked]:translate-x-[10px]" />
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
