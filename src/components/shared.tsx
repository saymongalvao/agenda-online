"use client";

import { useEffect, useRef } from "react";
import { Droplet, Leaf, PenTool, Sparkles, WandSparkles } from "lucide-react";
import type { ServiceIcon as IconKind } from "@/lib/types";
import { addDays, cn, monthShort, parseISODate, toISODate, todayISO, WEEKDAYS_SHORT } from "@/lib/utils";

export function ServiceIcon({ kind, className }: { kind: IconKind; className?: string }) {
  const Icon = { design: PenTool, henna: Droplet, lamination: WandSparkles, spa: Leaf, other: Sparkles }[kind] ?? Sparkles;
  return <Icon className={className} strokeWidth={1.6} />;
}

export const SERVICE_ICON_OPTIONS: { value: IconKind; label: string }[] = [
  { value: "design", label: "Design" },
  { value: "henna", label: "Henna" },
  { value: "lamination", label: "Lamination" },
  { value: "spa", label: "Cuidado" },
  { value: "other", label: "Outro" },
];

/** Barra inferior fixa dentro da tela (fica acima da bottom navigation, se houver). */
export function BottomBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("bar-enter absolute inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))]", className)}>
      <div className="rounded-[26px] border border-white/60 bg-surface/95 p-2.5 shadow-[0_18px_50px_-12px_rgba(42,33,29,0.35)] backdrop-blur-xl">
        {children}
      </div>
    </div>
  );
}

/** Carrossel horizontal de dias. */
export function DayStrip({
  value,
  onChange,
  from = 0,
  days = 14,
  disabledReason,
  dots,
}: {
  value: string;
  onChange: (iso: string) => void;
  from?: number;
  days?: number;
  disabledReason?: (iso: string) => string | undefined;
  dots?: (iso: string) => number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const today = todayISO();
  const base = parseISODate(today); // "hoje" no fuso do estúdio
  const list = Array.from({ length: days }, (_, i) => toISODate(addDays(base, from + i)));

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-iso="${value}"]`);
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <div ref={ref} className="no-scrollbar -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 pt-2.5">
      {list.map((iso) => {
        const d = parseISODate(iso);
        const selected = iso === value;
        const reason = disabledReason?.(iso);
        const count = dots?.(iso) ?? 0;
        return (
          <button
            key={iso}
            data-iso={iso}
            disabled={!!reason}
            onClick={() => onChange(iso)}
            className={cn(
              "relative flex h-[84px] w-[60px] shrink-0 snap-center flex-col items-center justify-center rounded-[20px] border transition-all duration-200",
              selected
                ? "border-brand bg-brand text-on-brand shadow-[0_10px_24px_-10px_var(--brand)]"
                : "border-line bg-surface text-ink hover:border-ink/25",
              reason && "border-dashed bg-transparent text-muted-ink/60 hover:border-line"
            )}
          >
            <span className={cn("text-[11px] font-semibold uppercase tracking-wide", selected ? "opacity-85" : "text-muted-ink")}>
              {iso === today ? "Hoje" : WEEKDAYS_SHORT[d.getDay()]}
            </span>
            <span className="font-display mt-0.5 text-[24px] leading-none tabular">{d.getDate()}</span>
            <span className={cn("mt-1 text-[10.5px] font-medium", selected ? "opacity-80" : "text-muted-ink")}>
              {reason ?? monthShort(d)}
            </span>
            {count > 0 && !selected && (
              <span className="absolute -right-1 -top-2 grid min-w-5 place-items-center rounded-full border-2 border-background bg-brand px-1 text-[10px] font-bold leading-4 text-on-brand">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const STEP_NAMES = ["Serviços", "Horário", "Seus dados"];

/** Indicador de progresso do agendamento: 3 segmentos + nome da etapa atual. */
export function StepProgress({ current, className }: { current: 1 | 2 | 3; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)} aria-label={`Etapa ${current} de 3: ${STEP_NAMES[current - 1]}`}>
      <div className="flex flex-1 gap-1.5" aria-hidden>
        {STEP_NAMES.map((_, i) => (
          <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
            <span className={cn("block h-full rounded-full bg-brand transition-all duration-500", i < current ? "w-full" : "w-0")} />
          </span>
        ))}
      </div>
      <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-ink tabular">
        {current}/3 · {STEP_NAMES[current - 1]}
      </span>
    </div>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-bold uppercase tracking-[0.16em] text-muted-ink", className)}>{children}</p>;
}

/** Grupo de chips de escolha única (área de toque 44px). */
export function ChipGroup<T extends string | number>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "h-11 rounded-full border px-4 text-[14px] font-semibold transition-all",
            value === o.value ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink/80 hover:border-ink/25"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
