"use client";

import { useState } from "react";
import { CalendarRange, CalendarX2, Copy, Coffee, PartyPopper, Timer } from "lucide-react";
import { useApp } from "@/lib/store";
import { isHolidayClosed, upcomingHolidays, withAutoClose, withHolidayChoice } from "@/lib/holidays";
import { cn, parseISODate, todayISO, toMinutes, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "@/lib/utils";
import { ChipGroup, SectionLabel } from "../shared";
import { Switch } from "../ui/switch";
import { TimeSelect } from "../ui/time-select";
import { PanelHeader } from "./pro-app";

const ORDER = [1, 2, 3, 4, 5, 6, 0];

function TimeField({ value, onChange, label, invalid }: { value: string; onChange: (v: string) => void; label: string; invalid?: boolean }) {
  return <TimeSelect value={value} onChange={onChange} label={label} step={30} from="05:00" to="23:00" invalid={invalid} className="w-[88px]" />;
}

const INVALID_HINT = "text-[12px] font-medium text-[#B1452F]";

const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Feriados nacionais: fecham sozinhos, e a profissional pode abrir/fechar cada um. */
function HolidaysSection() {
  const { data, updateSchedule, showToast } = useApp();
  const cfg = data.schedule.holidays ?? { autoClose: true, overrides: {} };
  const today = todayISO();
  const list = upcomingHolidays(today, 365);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? list : list.slice(0, 5);
  const booked = (iso: string) => data.appointments.filter((a) => a.date === iso && a.status === "confirmado").length;

  const setAuto = (v: boolean) => {
    updateSchedule((s) => ({ ...s, holidays: withAutoClose(s.holidays, v) }));
    showToast(v ? "Feriados oficiais fechados automaticamente" : "Todos os feriados abertos para agendamento");
  };
  const setDay = (iso: string, name: string, closed: boolean) => {
    updateSchedule((s) => ({ ...s, holidays: withHolidayChoice(s.holidays, iso, closed, today) }));
    const n = booked(iso);
    if (closed && n) showToast(`${name} fechado. ${n === 1 ? "Há 1 cliente marcada" : `Há ${n} clientes marcadas`}: avise pela agenda.`);
  };

  return (
    <div className="mt-6 px-5">
      <SectionLabel>Feriados</SectionLabel>
      <div className="mt-3 overflow-hidden rounded-[24px] border border-line bg-surface">
        <div className="flex items-center gap-3 p-4 pr-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
            <PartyPopper className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-ink">Fechar nos feriados nacionais</p>
            <p className="text-[12.5px] leading-snug text-muted-ink">Calculados todo ano. Abaixo você abre ou fecha cada um.</p>
          </div>
          <Switch checked={cfg.autoClose} onCheckedChange={setAuto} aria-label="Fechar nos feriados nacionais" />
        </div>

        {visible.map((h) => {
            const d = parseISODate(h.date);
            const weekdayOpen = !!data.schedule.week[d.getDay()]?.open;
            const closed = !!isHolidayClosed(data, h.date);
            const n = booked(h.date);
            if (!weekdayOpen)
              return (
                <div key={h.date} className="flex min-h-[60px] items-center gap-3 border-t border-line/70 py-2 pl-4 pr-4">
                  <div className="w-12 shrink-0 text-center">
                    <p className="font-display text-[19px] leading-none text-muted-ink tabular">{d.getDate()}</p>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase text-muted-ink">{MONTHS_SHORT[d.getMonth()]}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-ink/60">{h.name}</p>
                    <p className="text-[12px] text-muted-ink">{WEEKDAYS_LONG[d.getDay()]} · o estúdio já não abre</p>
                  </div>
                </div>
              );
            return (
              <div key={h.date} className="flex min-h-[60px] items-center gap-3 border-t border-line/70 py-2 pl-4 pr-2">
                <div className="w-12 shrink-0 text-center">
                  <p className="font-display text-[19px] leading-none text-ink tabular">{d.getDate()}</p>
                  <p className="mt-0.5 text-[11px] font-semibold uppercase text-muted-ink">{MONTHS_SHORT[d.getMonth()]}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-[14px] font-semibold", closed ? "text-ink" : "text-ink/70")}>{h.name}</p>
                  <p className="text-[12px] text-muted-ink">
                    {WEEKDAYS_LONG[d.getDay()]} · {closed ? "Fechado" : "Aberto"}
                    {h.optional && " · facultativo"}
                  </p>
                  {closed && n > 0 && (
                    <p className="text-[12px] font-medium text-[#9A6410]">{n === 1 ? "1 cliente marcada" : `${n} clientes marcadas`} neste dia</p>
                  )}
                </div>
                <Switch checked={closed} onCheckedChange={(v) => setDay(h.date, h.name, v)} aria-label={`Fechar em ${h.name}`} />
              </div>
            );
          })}
      </div>
      {list.length > 5 && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-2 inline-flex h-11 items-center px-1 text-[13px] font-semibold text-brand-ink">
          {showAll ? "Mostrar menos" : `Ver todos os ${list.length} feriados dos próximos 12 meses`}
        </button>
      )}
      <p className="mt-1 pl-1 text-[12px] leading-snug text-muted-ink">
        Feriados da sua cidade variam: bloqueie pela agenda, em “Encaixar / Bloquear”.
      </p>
    </div>
  );
}

export function HoursTab() {
  const { data, updateSchedule, showToast } = useApp();
  const { week, lunch, buffer, step, maxDaysAhead, cancelHours } = data.schedule;

  const setDay = (d: number, patch: Partial<(typeof week)[number]>) => {
    updateSchedule((s) => ({ ...s, week: { ...s.week, [d]: { ...s.week[d], ...patch } } }));
    // Fechar um dia da semana não cancela quem já marcou: avisa para ela não esquecer dessas clientes
    if (patch.open === false) {
      const today = todayISO();
      const n = data.appointments.filter((a) => a.status === "confirmado" && a.date >= today && parseISODate(a.date).getDay() === d).length;
      if (n) showToast(`${n === 1 ? "1 cliente já marcada" : `${n} clientes já marcadas`} em ${WEEKDAYS_LONG[d].toLowerCase()}. Os horários continuam na agenda.`);
    }
  };

  const copyMonday = () => {
    updateSchedule((s) => {
      const next = { ...s.week };
      [2, 3, 4, 5].forEach((d) => (next[d] = { ...s.week[1] }));
      return { ...s, week: next };
    });
    showToast("Horário de segunda copiado até sexta");
  };

  const openDays = ORDER.filter((d) => week[d].open).length;

  return (
    <div className="scroll-area h-full overflow-y-auto pb-10">
      <PanelHeader eyebrow="Funcionamento" title="Horários" />
      <p className="-mt-1 px-5 text-[13.5px] text-muted-ink">
        Aberto {openDays} {openDays === 1 ? "dia" : "dias"} por semana. As mudanças valem na hora para a agenda online.
      </p>

      <div className="mt-5 px-5">
        <div className="overflow-hidden rounded-[24px] border border-line bg-surface">
          {ORDER.map((d, i) => {
            const day = week[d];
            const badRange = day.open && toMinutes(day.end) <= toMinutes(day.start);
            return (
              <div key={d} className={cn("flex min-h-[64px] items-center gap-2 py-2 pl-4 pr-2", i > 0 && "border-t border-line/70")}>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-semibold", day.open ? "text-ink" : "text-muted-ink")}>
                    <span className="min-[385px]:hidden">{day.open ? WEEKDAYS_SHORT[d] : WEEKDAYS_LONG[d]}</span>
                    <span className="hidden min-[385px]:inline">{WEEKDAYS_LONG[d]}</span>
                  </p>
                  {!day.open && <p className="text-[12px] text-muted-ink">Fechado</p>}
                  {badRange && <p className={INVALID_HINT}>Fecha antes de abrir</p>}
                </div>
                {day.open && (
                  <div className="flex items-center gap-1">
                    <TimeField label={`Abertura ${WEEKDAYS_LONG[d]}`} value={day.start} onChange={(v) => setDay(d, { start: v })} />
                    <span className="text-muted-ink">–</span>
                    <TimeField label={`Fechamento ${WEEKDAYS_LONG[d]}`} value={day.end} onChange={(v) => setDay(d, { end: v })} invalid={badRange} />
                  </div>
                )}
                <Switch checked={day.open} onCheckedChange={(v) => setDay(d, { open: v })} aria-label={`${WEEKDAYS_LONG[d]} aberto`} />
              </div>
            );
          })}
        </div>
        <button onClick={copyMonday} className="mt-2 inline-flex h-11 items-center gap-2 px-1 text-[13px] font-semibold text-brand-ink">
          <Copy className="size-4" /> Copiar horário de segunda para os dias úteis
        </button>
      </div>

      <div className="mt-6 px-5">
        <SectionLabel>Pausa</SectionLabel>
        <div className="mt-3 rounded-[24px] border border-line bg-surface p-4 pr-2">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <Coffee className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink">Intervalo de almoço</p>
              <p className="text-[12.5px] text-muted-ink">Não aparece para agendamento</p>
            </div>
            <Switch
              checked={lunch.enabled}
              onCheckedChange={(v) => updateSchedule((s) => ({ ...s, lunch: { ...s.lunch, enabled: v } }))}
              aria-label="Intervalo de almoço"
            />
          </div>
          {lunch.enabled && (
            <div className="mt-3 flex items-center gap-2 pl-[52px]">
              <TimeField label="Início do almoço" value={lunch.start} onChange={(v) => updateSchedule((s) => ({ ...s, lunch: { ...s.lunch, start: v } }))} />
              <span className="text-muted-ink">às</span>
              <TimeField
                label="Fim do almoço"
                value={lunch.end}
                onChange={(v) => updateSchedule((s) => ({ ...s, lunch: { ...s.lunch, end: v } }))}
                invalid={toMinutes(lunch.end) <= toMinutes(lunch.start)}
              />
            </div>
          )}
          {lunch.enabled && toMinutes(lunch.end) <= toMinutes(lunch.start) && (
            <p className={cn(INVALID_HINT, "mt-2 pl-[52px]")}>O fim do almoço precisa ser depois do início.</p>
          )}
        </div>
      </div>

      <div className="mt-6 px-5">
        <SectionLabel>Intervalo entre atendimentos</SectionLabel>
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-ink">
          <Timer className="size-3.5" /> Tempo para limpar e preparar a sala entre clientes.
        </p>
        <ChipGroup
          className="mt-3"
          value={buffer}
          onChange={(v) => updateSchedule((s) => ({ ...s, buffer: v }))}
          options={[0, 10, 15, 20, 30].map((v) => ({ value: v, label: v === 0 ? "Sem intervalo" : `${v} min` }))}
        />
      </div>

      <div className="mt-6 px-5">
        <SectionLabel>Agenda aberta para</SectionLabel>
        <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-ink">
          <CalendarRange className="size-3.5" /> Até quantos dias à frente as clientes podem agendar.
        </p>
        <ChipGroup
          className="mt-3"
          value={maxDaysAhead ?? 60}
          onChange={(v) => updateSchedule((s) => ({ ...s, maxDaysAhead: v }))}
          options={[30, 60, 90].map((v) => ({ value: v, label: `${v} dias` }))}
        />
      </div>

      <div className="mt-6 px-5">
        <SectionLabel>Cancelamento pela cliente</SectionLabel>
        <p className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-muted-ink">
          <CalendarX2 className="mt-0.5 size-3.5 shrink-0" /> Pelo link da mensagem, ela pode cancelar até quanto tempo antes? Depois disso, só falando com você.
        </p>
        <ChipGroup
          className="mt-3"
          value={cancelHours ?? 2}
          onChange={(v) => updateSchedule((s) => ({ ...s, cancelHours: v }))}
          options={[1, 2, 6, 12, 24].map((v) => ({ value: v, label: v === 1 ? "1 hora" : `${v} horas` }))}
        />
      </div>

      <HolidaysSection />

      <div className="mt-6 px-5">
        <SectionLabel>Grade de horários</SectionLabel>
        <p className="mt-1.5 text-[13px] text-muted-ink">De quanto em quanto tempo os horários aparecem para a cliente.</p>
        <ChipGroup
          className="mt-3"
          value={step}
          onChange={(v) => updateSchedule((s) => ({ ...s, step: v }))}
          options={[15, 30, 60].map((v) => ({ value: v, label: v === 60 ? "1 hora" : `${v} min` }))}
        />
      </div>
    </div>
  );
}
