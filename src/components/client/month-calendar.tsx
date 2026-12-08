"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "@/lib/store";
import { dayStatus, lastBookableDate, unavailableReason } from "@/lib/availability";
import { holidayOn } from "@/lib/holidays";
import { capFirst, cn, parseISODate, toISODate, todayISO } from "@/lib/utils";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const WEEK_INITIALS = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Índice absoluto do mês (ano * 12 + mês), para comparar e navegar sem ambiguidade. */
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();

/** Como cada dia aparece no calendário. */
interface DayInfo {
  disabled?: boolean; // não pode ser tocado
  muted?: boolean; // texto apagado (fechado, passado, fora da agenda)
  strike?: boolean; // riscado (lotado)
  dot?: boolean; // ponto de "tem horário livre"
  badge?: number; // contador (agendamentos do dia, no painel)
  tag?: string; // rótulo para leitores de tela
}

interface SheetProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: string;
  onSelect: (iso: string) => void;
  title: string;
  description: string;
  minMonth: number;
  maxMonth: number;
  getDay: (iso: string) => DayInfo;
  summary: (days: string[]) => string;
  legend: React.ReactNode;
}

/** Calendário mensal genérico em janela flutuante, com navegação entre meses. */
function CalendarSheet({ open, onOpenChange, value, onSelect, title, description, minMonth, maxMonth, getDay, summary, legend }: SheetProps) {
  const today = todayISO();
  const [month, setMonth] = useState(() => monthIndex(parseISODate(value)));

  // Reabre sempre no mês do dia escolhido
  useEffect(() => {
    if (open) setMonth(monthIndex(parseISODate(value)));
  }, [open, value]);

  const year = Math.floor(month / 12);
  const m = month % 12;
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(year, m, i + 1)));
  const cells: (string | null)[] = [...Array.from({ length: new Date(year, m, 1).getDay() }, () => null), ...days];

  const navBtn =
    "grid size-11 place-items-center rounded-full text-ink transition hover:bg-ink/5 disabled:opacity-25 disabled:hover:bg-transparent";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <DialogBody className="pb-6">
          <div className="flex items-center justify-between">
            <button onClick={() => setMonth((x) => x - 1)} disabled={month <= minMonth} className={navBtn} aria-label="Mês anterior">
              <ChevronLeft className="size-5" />
            </button>
            <div className="text-center">
              <p className="font-display text-[20px] leading-tight text-ink" aria-live="polite">
                {capFirst(MONTHS[m])} <span className="text-muted-ink">{year}</span>
              </p>
              <p className="text-[12px] text-muted-ink">{summary(days)}</p>
            </div>
            <button onClick={() => setMonth((x) => x + 1)} disabled={month >= maxMonth} className={navBtn} aria-label="Próximo mês">
              <ChevronRight className="size-5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center" aria-hidden>
            {WEEK_INITIALS.map((w, i) => (
              <span key={i} className="text-[11px] font-bold uppercase text-muted-ink">
                {w}
              </span>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1">
            {cells.map((iso, i) => {
              if (!iso) return <span key={`e${i}`} />;
              const info = getDay(iso);
              const selected = iso === value;
              const day = parseISODate(iso).getDate();
              return (
                <button
                  key={iso}
                  disabled={info.disabled}
                  onClick={() => {
                    onSelect(iso);
                    onOpenChange(false);
                  }}
                  aria-label={`${day} de ${MONTHS[m]}${info.tag ? ` (${info.tag})` : ""}`}
                  aria-pressed={selected}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-2xl text-[15px] font-semibold tabular transition-all duration-150",
                    selected && "bg-brand text-on-brand shadow-[0_8px_20px_-10px_var(--brand)]",
                    !selected && !info.disabled && !info.muted && "bg-surface text-ink hover:bg-brand-soft active:scale-95",
                    !selected && !info.disabled && info.muted && "text-muted-ink/60 hover:bg-ink/5",
                    !selected && info.disabled && "cursor-default text-muted-ink/45",
                    info.strike && "line-through decoration-muted-ink/40"
                  )}
                >
                  {day}
                  {info.dot && !selected && <span className="absolute bottom-1.5 size-1 rounded-full bg-brand" />}
                  {!!info.badge && !selected && (
                    <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[18px] text-on-brand">
                      {info.badge}
                    </span>
                  )}
                  {iso === today && !selected && <span className="absolute inset-0 rounded-2xl border border-brand/40" />}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted-ink">{legend}</div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/* ---------- Versão da cliente: só dias com horário livre podem ser escolhidos ---------- */

export function MonthCalendar({
  open,
  onOpenChange,
  value,
  duration,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: string;
  duration: number;
  onSelect: (iso: string) => void;
}) {
  const { data } = useApp();
  const last = lastBookableDate(data);
  const lastDate = parseISODate(last);

  return (
    <CalendarSheet
      open={open}
      onOpenChange={onOpenChange}
      value={value}
      onSelect={onSelect}
      title="Escolha o dia"
      description={`Agenda aberta até ${lastDate.getDate()} de ${MONTHS[lastDate.getMonth()]}.`}
      minMonth={monthIndex(parseISODate(todayISO()))}
      maxMonth={monthIndex(lastDate)}
      getDay={(iso) => {
        const reason = unavailableReason(data, iso, duration);
        return { disabled: !!reason, strike: reason === "Lotado", dot: !reason, tag: reason };
      }}
      summary={(days) => {
        const free = days.filter((iso) => !unavailableReason(data, iso, duration)).length;
        return free === 0 ? "Sem dias livres" : plural(free, "dia livre", "dias livres");
      }}
      legend={
        <>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-brand" /> Com horário livre
          </span>
          <span className="flex items-center gap-1.5">
            <span className="line-through">12</span> Lotado
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-muted-ink/45">12</span> Fechado, feriado ou fora da agenda
          </span>
        </>
      }
    />
  );
}

/* ---------- Versão do painel: qualquer dia abre, com a quantidade de clientes marcadas ---------- */

export function ProMonthCalendar({
  open,
  onOpenChange,
  value,
  onSelect,
  title = "Ir para o dia",
  futureOnly = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: string;
  onSelect: (iso: string) => void;
  title?: string;
  /** Para encaixe/bloqueio: dias passados não podem ser escolhidos. */
  futureOnly?: boolean;
}) {
  const { data } = useApp();
  const today = todayISO();
  const nowMonth = monthIndex(parseISODate(today));
  const count = (iso: string) => data.appointments.filter((a) => a.date === iso && a.status === "confirmado").length;

  return (
    <CalendarSheet
      open={open}
      onOpenChange={onOpenChange}
      value={value}
      onSelect={onSelect}
      title={title}
      description={futureOnly ? "Escolha a data do encaixe ou bloqueio." : "O número mostra quantas clientes estão marcadas."}
      minMonth={futureOnly ? nowMonth : nowMonth - 3}
      maxMonth={nowMonth + 12}
      getDay={(iso) => {
        const st = dayStatus(data, iso);
        const holiday = holidayOn(iso);
        const past = iso < today;
        return {
          disabled: futureOnly && past,
          muted: !st.open || past,
          badge: count(iso),
          tag: st.reason === "feriado" ? st.holiday : !st.open ? (st.reason === "bloqueado" ? "bloqueado" : "fechado") : holiday?.name,
        };
      }}
      summary={(days) => {
        const total = days.reduce((s, iso) => s + count(iso), 0);
        return total === 0 ? "Nenhuma cliente marcada" : plural(total, "cliente marcada", "clientes marcadas");
      }}
      legend={
        <>
          <span className="flex items-center gap-1.5">
            <span className="grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[18px] text-on-brand">2</span>
            Clientes marcadas
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-muted-ink/60">12</span> Fechado, feriado ou bloqueado
          </span>
        </>
      }
    />
  );
}
