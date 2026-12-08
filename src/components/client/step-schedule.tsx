"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, CalendarOff, Moon, Sun, Sunset } from "lucide-react";
import type { Service } from "@/lib/types";
import { useApp } from "@/lib/store";
import { availableSlots, unavailableReason } from "@/lib/availability";
import { addDaysISO, capFirst, cn, diffDaysISO, formatDuration, formatPrice, longDateLabel, todayISO, toMinutes } from "@/lib/utils";
import { BottomBar, DayStrip, SectionLabel, StepProgress } from "../shared";
import { Button } from "../ui/button";
import { MonthCalendar } from "./month-calendar";

/** Dias mostrados na faixa horizontal; para datas mais distantes há o calendário mensal. */
const STRIP_DAYS = 21;

interface Props {
  services: Service[];
  totalDuration: number;
  totalPrice: number;
  date: string | null;
  time: string | null;
  onDate: (iso: string) => void;
  onTime: (t: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepHeader({ title, step, onBack }: { title: string; step: 2 | 3; onBack: () => void }) {
  return (
    <div className="sticky top-0 z-10 border-b border-line/60 bg-background/90 px-2 pb-3 pt-1.5 backdrop-blur-lg">
      <div className="flex items-center gap-2">
        <button onClick={onBack} className="grid size-11 place-items-center rounded-full text-ink transition hover:bg-ink/5" aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-[17px] font-bold text-ink">{title}</h2>
      </div>
      <StepProgress current={step} className="mt-1 px-3" />
    </div>
  );
}

export function SelectionSummary({ services, totalDuration, totalPrice }: { services: Service[]; totalDuration: number; totalPrice: number }) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{services.map((s) => s.name).join(" + ")}</p>
        <p className="text-[12.5px] text-muted-ink">{formatDuration(totalDuration)} de atendimento</p>
      </div>
      <p className="font-display text-[19px] text-ink tabular">{formatPrice(totalPrice)}</p>
    </div>
  );
}

export function StepSchedule({ services, totalDuration, totalPrice, date, time, onDate, onTime, onBack, onNext }: Props) {
  const { data } = useApp();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const maxAhead = data.schedule.maxDaysAhead ?? 60;

  const reasonFor = (iso: string) => unavailableReason(data, iso, totalDuration);

  // Primeiro dia com horário livre, para já abrir a tela com algo útil
  const today = todayISO();
  const firstAvailable = useMemo(() => {
    for (let i = 0; i <= maxAhead; i++) {
      const iso = addDaysISO(today, i);
      if (availableSlots(data, iso, totalDuration).length) return iso;
    }
    return today;
  }, [data, totalDuration, maxAhead, today]);

  useEffect(() => {
    if (!date) onDate(firstAvailable);
  }, [date, firstAvailable, onDate]);

  const current = date ?? firstAvailable;
  const slots = availableSlots(data, current, totalDuration);
  const groups = [
    { label: "Manhã", icon: Sun, items: slots.filter((s) => toMinutes(s) < 12 * 60) },
    { label: "Tarde", icon: Sunset, items: slots.filter((s) => toMinutes(s) >= 12 * 60 && toMinutes(s) < 18 * 60) },
    { label: "Noite", icon: Moon, items: slots.filter((s) => toMinutes(s) >= 18 * 60) },
  ].filter((g) => g.items.length);

  const nextWithSlots = useMemo(() => {
    for (let i = 1; i <= maxAhead; i++) {
      const iso = addDaysISO(today, i);
      if (iso > current && availableSlots(data, iso, totalDuration).length) return iso;
    }
    return null;
  }, [data, current, totalDuration, maxAhead, today]);

  // A faixa mostra 3 semanas, mas cresce para incluir um dia escolhido no calendário mensal
  const daysToCurrent = diffDaysISO(today, current);
  const stripDays = Math.min(maxAhead + 1, Math.max(STRIP_DAYS, daysToCurrent + 4));

  return (
    <>
      <div className="scroll-area h-full overflow-y-auto pb-36">
        <StepHeader title="Dia e horário" step={2} onBack={onBack} />

        <div className="rise px-5 pt-5">
          <SelectionSummary services={services} totalDuration={totalDuration} totalPrice={totalPrice} />

          <div className="mt-6 flex items-center justify-between">
            <SectionLabel>Escolha o dia</SectionLabel>
            <button
              onClick={() => setCalendarOpen(true)}
              className="-mr-2 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-brand-ink transition hover:bg-brand-soft"
            >
              <CalendarDays className="size-4" /> Ver mês inteiro
            </button>
          </div>
          <div className="mt-1">
            <DayStrip value={current} onChange={onDate} days={stripDays} disabledReason={reasonFor} />
          </div>
          <MonthCalendar open={calendarOpen} onOpenChange={setCalendarOpen} value={current} duration={totalDuration} onSelect={onDate} />

          <div className="mt-7 flex items-baseline justify-between">
            <SectionLabel>Horários livres</SectionLabel>
            <span className="text-[12.5px] font-medium text-muted-ink">{capFirst(longDateLabel(current).split(",")[0])}</span>
          </div>

          {groups.length === 0 ? (
            <div className="mt-4 flex flex-col items-center rounded-[24px] border border-dashed border-line px-6 py-8 text-center">
              <CalendarOff className="size-7 text-muted-ink" strokeWidth={1.5} />
              <p className="mt-3 text-[15px] font-semibold text-ink">Sem horários para este dia</p>
              <p className="mt-1 text-[13.5px] text-muted-ink">A agenda está cheia ou o estúdio não atende.</p>
              {nextWithSlots && (
                <Button variant="soft" size="sm" className="mt-4" onClick={() => onDate(nextWithSlots)}>
                  Ver próximo dia livre
                  <ArrowRight />
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-3 space-y-5">
              {groups.map((g) => (
                <div key={g.label}>
                  <p className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-ink/70">
                    <g.icon className="size-4 text-brand" strokeWidth={1.8} />
                    {g.label}
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {g.items.map((t) => (
                      <button
                        key={t}
                        onClick={() => onTime(t)}
                        aria-pressed={time === t}
                        className={cn(
                          "h-12 rounded-2xl border text-[15px] font-semibold tabular transition-all duration-150 active:scale-95",
                          time === t
                            ? "border-brand bg-brand text-on-brand shadow-[0_8px_20px_-10px_var(--brand)]"
                            : "border-line bg-surface text-ink hover:border-brand/50"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {time && (
        <BottomBar>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 pl-2.5">
              <p className="truncate text-[12.5px] font-medium text-muted-ink">{capFirst(longDateLabel(current))}</p>
              <p className="font-display text-[22px] leading-tight text-ink tabular">às {time}</p>
            </div>
            <Button onClick={onNext} className="h-[52px] px-6">
              Continuar
              <ArrowRight />
            </Button>
          </div>
        </BottomBar>
      )}
    </>
  );
}
