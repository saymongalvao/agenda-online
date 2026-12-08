"use client";

import { useState } from "react";
import { CalendarDays, Clock3, Sparkles, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { AgendaTab } from "./agenda-tab";
import { HoursTab } from "./hours-tab";
import { ServicesTab } from "./services-tab";
import { StudioTab } from "./studio-tab";

type Tab = "agenda" | "horarios" | "servicos" | "estudio";

const TABS: { id: Tab; label: string; icon: typeof CalendarDays }[] = [
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "horarios", label: "Horários", icon: Clock3 },
  { id: "servicos", label: "Serviços", icon: Sparkles },
  { id: "estudio", label: "Estúdio", icon: Store },
];

export function ProApp() {
  const [tab, setTab] = useState<Tab>("agenda");

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="relative min-h-0 flex-1">
        {tab === "agenda" && <AgendaTab />}
        {tab === "horarios" && <HoursTab />}
        {tab === "servicos" && <ServicesTab />}
        {tab === "estudio" && <StudioTab />}
      </div>

      <nav className="relative z-20 shrink-0 border-t border-line bg-surface/95 px-2 pb-[max(6px,env(safe-area-inset-bottom))] backdrop-blur-xl sm:pb-3">
        <ul className="grid grid-cols-4">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <li key={t.id}>
                <button
                  onClick={() => setTab(t.id)}
                  aria-current={active ? "page" : undefined}
                  className="group flex h-[62px] w-full flex-col items-center justify-center gap-1"
                >
                  <span
                    className={cn(
                      "grid h-8 w-14 place-items-center rounded-full transition-all duration-300",
                      active ? "bg-brand-soft text-brand-ink" : "text-muted-ink group-hover:text-ink"
                    )}
                  >
                    <t.icon className="size-[21px]" strokeWidth={active ? 2.1 : 1.7} />
                  </span>
                  <span className={cn("text-[11.5px] transition-colors", active ? "font-bold text-ink" : "font-medium text-muted-ink")}>
                    {t.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Cabeçalho padrão das abas do painel. */
export function PanelHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 px-5 pb-2 pt-6">
      <div className="min-w-0">
        {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-ink">{eyebrow}</p>}
        <h1 className="font-display mt-1 truncate text-[28px] leading-tight text-ink">{title}</h1>
      </div>
      {action}
    </div>
  );
}
