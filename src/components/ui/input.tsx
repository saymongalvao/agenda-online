import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      "flex h-12 w-full rounded-2xl border border-line bg-surface px-4 text-[16px] text-ink placeholder:text-muted-ink/70 transition-colors",
      "focus-visible:outline-none focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/12",
      "aria-[invalid=true]:border-[#C2533F] disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[88px] w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[16px] leading-snug text-ink placeholder:text-muted-ink/70 transition-colors resize-none",
      "focus-visible:outline-none focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/12",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export { Input, Textarea };
