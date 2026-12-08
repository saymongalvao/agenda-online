"use client";

import { ChevronDown } from "lucide-react";
import { cn, fromMinutes, toMinutes } from "@/lib/utils";

/**
 * Seletor de horário sempre em 24h (o input type="time" nativo pode aparecer em AM/PM
 * dependendo do idioma do aparelho). No iPhone abre a "roleta" nativa.
 */
export function TimeSelect({
  value,
  onChange,
  step = 15,
  from = "06:00",
  to = "22:00",
  label,
  id,
  className,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  step?: number;
  from?: string;
  to?: string;
  label?: string;
  id?: string;
  className?: string;
  invalid?: boolean;
}) {
  const options: string[] = [];
  for (let t = toMinutes(from); t <= toMinutes(to); t += step) options.push(fromMinutes(t));
  if (value && !options.includes(value)) options.push(value), options.sort();

  return (
    <div className={cn("relative", className)}>
      <select
        id={id}
        aria-label={label}
        aria-invalid={invalid}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-11 w-full cursor-pointer appearance-none rounded-xl border border-line bg-background pl-3 pr-7 text-[15px] font-semibold text-ink tabular outline-none transition",
          "focus:border-brand focus:ring-4 focus:ring-brand/12 aria-[invalid=true]:border-[#C2533F]"
        )}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-ink" />
    </div>
  );
}
