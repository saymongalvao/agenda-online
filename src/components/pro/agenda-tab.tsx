"use client";

import { useMemo, useState } from "react";
import { Ban, CalendarDays, Check, CircleSlash, Lock, MessageCircle, PartyPopper, Plus, Undo2, X } from "lucide-react";
import type { Appointment, Block } from "@/lib/types";
import { useApp } from "@/lib/store";
import { dayStatus } from "@/lib/availability";
import { holidayOn, isHolidayClosed, withHolidayChoice } from "@/lib/holidays";
import { capFirst, cn, formatDuration, formatPrice, fromMinutes, longDateLabel, maskPhone, parseISODate, relativeDayLabel, studioNow, todayISO, toMinutes, whatsappLink } from "@/lib/utils";
import { DayStrip } from "../shared";
import { ProMonthCalendar } from "../client/month-calendar";
import { Button } from "../ui/button";
import { PanelHeader } from "./pro-app";
import { QuickActionSheet } from "./quick-action-sheet";

type Item = { kind: "apt"; at: number; apt: Appointment } | { kind: "block"; at: number; block: Block };

export function AgendaTab() {
  const { data } = useApp();
  const [date, setDate] = useState(todayISO());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // A faixa mostra de 3 dias atrás a 3 semanas à frente, e se estende para incluir um dia escolhido no calendário
  const diff = Math.round((parseISODate(date).getTime() - parseISODate(todayISO()).getTime()) / 86400000);
  const stripFrom = Math.min(-3, diff - 3);
  const stripDays = Math.max(20, diff + 3) - stripFrom + 1;

  const dayApts = data.appointments.filter((a) => a.date === date);
  const items: Item[] = useMemo(() => {
    const list: Item[] = [
      ...dayApts.map((apt) => ({ kind: "apt" as const, at: toMinutes(apt.start), apt })),
      ...data.blocks.filter((b) => b.date === date).map((block) => ({ kind: "block" as const, at: block.allDay ? -1 : toMinutes(block.start ?? "00:00"), block })),
    ];
    return list.sort((a, b) => a.at - b.at);
  }, [dayApts, data.blocks, date]);

  const active = dayApts.filter((a) => a.status !== "cancelado");
  const done = dayApts.filter((a) => a.status === "concluido");
  const revenue = active.reduce((s, a) => s + a.price, 0);
  const status = dayStatus(data, date);
  const firstName = data.studio.professional.split(" ")[0];

  // Na agenda de hoje, destaca quem está sendo atendida agora ou é a próxima da fila
  const nowMin = studioNow().minutes;
  const current =
    date === todayISO()
      ? [...dayApts]
          .filter((a) => a.status === "confirmado" && toMinutes(a.start) + a.duration > nowMin)
          .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))[0]
      : undefined;
  const currentLabel = current && toMinutes(current.start) <= nowMin ? "Agora" : "Próxima";

  const countFor = (iso: string) => data.appointments.filter((a) => a.date === iso && a.status === "confirmado").length;

  return (
    <>
      <div className="scroll-area h-full overflow-y-auto pb-28">
        <PanelHeader
          eyebrow={`Olá, ${firstName}`}
          title={relativeDayLabel(date)}
          action={
            <Button variant="soft" size="sm" className="mb-0.5" onClick={() => setCalendarOpen(true)}>
              <CalendarDays /> Ver mês
            </Button>
          }
        />
        <p className="-mt-1 px-5 text-[13.5px] text-muted-ink">{capFirst(longDateLabel(date))}</p>

        <div className="mt-4 px-5">
          <DayStrip value={date} onChange={setDate} from={stripFrom} days={stripDays} dots={countFor} />
        </div>
        <ProMonthCalendar open={calendarOpen} onOpenChange={setCalendarOpen} value={date} onSelect={setDate} />

        <div className="mt-5 grid grid-cols-3 gap-2 px-5">
          <Stat label="Agendados" value={String(active.length)} />
          <Stat label="Concluídos" value={`${done.length}/${active.length}`} />
          <Stat label="Previsto" value={formatPrice(revenue)} highlight />
        </div>

        <div className="mt-6 space-y-3 px-5">
          <HolidayBanner date={date} />

          {!status.open && status.reason === "fechado" && (
            <div className="rounded-[22px] border border-dashed border-line px-5 py-4 text-[13.5px] text-muted-ink">
              O estúdio não abre neste dia da semana. Você pode mudar isso na aba <strong className="text-ink">Horários</strong>.
            </div>
          )}

          {items.length === 0 && status.open && (
            <div className="flex flex-col items-center rounded-[24px] border border-dashed border-line px-6 py-10 text-center">
              <p className="font-display text-[20px] text-ink">Agenda livre</p>
              <p className="mt-1 text-[13.5px] text-muted-ink">Nenhum atendimento marcado para este dia.</p>
              <Button variant="soft" size="sm" className="mt-4" onClick={() => setSheetOpen(true)}>
                <Plus /> Encaixar cliente
              </Button>
            </div>
          )}

          {items.map((it, i) =>
            it.kind === "apt" ? (
              <AppointmentCard key={it.apt.id} apt={it.apt} delay={i * 40} highlight={it.apt.id === current?.id ? currentLabel : undefined} />
            ) : (
              <BlockCard key={it.block.id} block={it.block} />
            )
          )}
        </div>
      </div>

      {/* Botão flutuante */}
      <button
        onClick={() => setSheetOpen(true)}
        className="absolute bottom-4 right-4 z-10 flex h-14 items-center gap-2 rounded-full bg-ink pl-4 pr-5 text-[14.5px] font-semibold text-background shadow-[0_14px_30px_-10px_rgba(42,33,29,0.6)] transition active:scale-95"
      >
        <Plus className="size-5" /> Encaixar / Bloquear
      </button>

      <QuickActionSheet open={sheetOpen} onOpenChange={setSheetOpen} date={date} onSaved={setDate} />
    </>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-[18px] px-3 py-3", highlight ? "bg-brand text-on-brand" : "bg-surface border border-line")}>
      <p className={cn("text-[11px] font-semibold", highlight ? "opacity-80" : "text-muted-ink")}>{label}</p>
      <p className="font-display mt-0.5 truncate text-[20px] leading-tight tabular">{value}</p>
    </div>
  );
}

function AppointmentCard({ apt, delay, highlight }: { apt: Appointment; delay: number; highlight?: string }) {
  const { data, setAppointmentStatus, showToast } = useApp();
  const end = fromMinutes(toMinutes(apt.start) + apt.duration);
  const isNew = apt.source === "online" && Date.now() - apt.createdAt < 1000 * 60 * 30;
  const cancelled = apt.status === "cancelado";
  const done = apt.status === "concluido";
  const isFuture = apt.date > todayISO();

  const message = `Olá, ${apt.clientName.split(" ")[0]}! Aqui é do estúdio. Passando para confirmar seu horário ${relativeDayLabel(apt.date).toLowerCase()} às ${apt.start}. Até lá! ✨`;
  const byClient = cancelled && apt.cancelledBy === "cliente";
  const canNotify = cancelled && !byClient && !!apt.phone && apt.date >= todayISO();
  const cancelMessage = [
    `Olá, ${apt.clientName.split(" ")[0]}! Aqui é ${data.studio.professional.split(" ")[0] || "do estúdio"}.`,
    `Infelizmente precisei cancelar seu horário de ${longDateLabel(apt.date)} às ${apt.start} (${apt.serviceNames.join(" + ")}). Desculpe o transtorno!`,
    ``,
    `Se quiser, escolha um novo horário aqui:`,
    typeof window !== "undefined" ? window.location.origin : "",
  ].join("\n");

  return (
    <div className="rise flex gap-3" style={{ animationDelay: `${delay}ms` }}>
      <div className="w-12 shrink-0 pt-3.5 text-right">
        <p className={cn("text-[15px] font-bold tabular", cancelled ? "text-muted-ink/60 line-through" : "text-ink")}>{apt.start}</p>
        <p className="text-[11.5px] text-muted-ink tabular">{end}</p>
      </div>

      <div
        className={cn(
          "relative min-w-0 flex-1 overflow-hidden rounded-[22px] border p-4 transition-all",
          done && "border-line bg-surface/60",
          cancelled && "border-dashed border-line bg-transparent",
          !done && !cancelled && "border-line bg-surface shadow-[0_6px_20px_-14px_rgba(42,33,29,0.4)]",
          highlight && "border-brand ring-4 ring-brand/10"
        )}
      >
        {!cancelled && <span className={cn("absolute inset-y-3 left-0 w-1 rounded-r-full", done ? "bg-[#6E9B74]" : "bg-brand")} />}

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={cn("truncate text-[15.5px] font-bold", cancelled ? "text-muted-ink line-through" : "text-ink")}>{apt.clientName}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-ink">{apt.serviceNames.join(" + ")}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {highlight && <Badge tone="brand">{highlight}</Badge>}
            {done && <Badge tone="green">Concluído</Badge>}
            {cancelled && <Badge tone={byClient ? "warn" : "muted"}>{byClient ? "Cliente cancelou" : "Cancelado"}</Badge>}
            {!done && !cancelled && isNew && !highlight && <Badge tone="brand">Novo</Badge>}
            {apt.source === "encaixe" && !cancelled && <Badge tone="muted">Encaixe</Badge>}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-ink">
          <span className="whitespace-nowrap tabular">{formatDuration(apt.duration)}</span>
          <span>·</span>
          <span className="whitespace-nowrap font-semibold text-ink/80 tabular">{formatPrice(apt.price)}</span>
          {apt.phone && (
            <>
              <span>·</span>
              <a href={whatsappLink(apt.phone, message)} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 font-medium text-brand-ink underline-offset-2 hover:underline">
                <MessageCircle className="size-3.5 shrink-0" />
                <span className="truncate">{maskPhone(apt.phone)}</span>
              </a>
            </>
          )}
        </div>

        {apt.status === "confirmado" && (
          // Em telas estreitas os dois botões ficam um embaixo do outro, em vez de serem cortados
          <div className="mt-3.5 flex flex-wrap gap-2">
            {!isFuture && (
            <Button
              variant="soft"
              size="sm"
              className="h-11 min-w-[7.5rem] flex-1 px-3"
              onClick={() => {
                setAppointmentStatus(apt.id, "concluido");
                showToast(`${apt.clientName.split(" ")[0]} concluído`, { label: "Desfazer", onClick: () => setAppointmentStatus(apt.id, "confirmado") });
              }}
            >
              <Check /> Concluir
            </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-11 min-w-[7.5rem] flex-1 px-3 text-[#A23B2C] hover:bg-[#FBECE9]"
              onClick={() => {
                setAppointmentStatus(apt.id, "cancelado");
                showToast(apt.phone ? "Horário liberado. Avise a cliente pelo botão verde." : "Horário cancelado e liberado", {
                  label: "Desfazer",
                  onClick: () => setAppointmentStatus(apt.id, "confirmado"),
                });
              }}
            >
              <CircleSlash /> Cancelar
            </Button>
          </div>
        )}
        {canNotify && (
          <Button asChild size="sm" className="mt-3.5 h-11 w-full bg-[#1F8A55] text-white hover:bg-[#1F8A55]/90">
            <a href={whatsappLink(apt.phone, cancelMessage)} target="_blank" rel="noreferrer">
              <MessageCircle /> Avisar {apt.clientName.split(" ")[0]} no WhatsApp
            </a>
          </Button>
        )}
        {byClient && <p className="mt-2 text-[12.5px] text-muted-ink">Ela cancelou pelo link. O horário já foi liberado na agenda online.</p>}
        {apt.status !== "confirmado" && (
          <button
            onClick={() => setAppointmentStatus(apt.id, "confirmado")}
            className="mt-2 -mb-1 inline-flex h-10 items-center gap-1.5 rounded-full px-1 text-[12.5px] font-semibold text-muted-ink transition hover:text-ink"
          >
            <Undo2 className="size-3.5" /> {cancelled ? "Reativar horário" : "Voltar para confirmado"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Aviso de feriado no dia aberto na agenda, com um toque para abrir ou fechar a agenda online. */
function HolidayBanner({ date }: { date: string }) {
  const { data, updateSchedule, showToast } = useApp();
  const holiday = holidayOn(date);
  if (!holiday) return null;

  const weekdayOpen = !!data.schedule.week[parseISODate(date).getDay()]?.open;
  const closed = !!isHolidayClosed(data, date);
  const past = date < todayISO();
  const booked = data.appointments.filter((a) => a.date === date && a.status === "confirmado").length;

  const setClosed = (v: boolean) => {
    const before = data.schedule.holidays;
    updateSchedule((s) => ({ ...s, holidays: withHolidayChoice(s.holidays, date, v, todayISO()) }));
    showToast(v ? `${holiday.name}: agenda fechada` : `${holiday.name}: agenda aberta para as clientes`, {
      label: "Desfazer",
      onClick: () => updateSchedule((s) => ({ ...s, holidays: before })),
    });
  };

  let text: React.ReactNode;
  if (!weekdayOpen) text = "O estúdio já não abre neste dia da semana.";
  else if (closed)
    text = booked
      ? `A agenda online está fechada, mas ${booked === 1 ? "há 1 cliente marcada" : `há ${booked} clientes marcadas`}. Confirme com ${booked === 1 ? "ela" : "elas"} ou reabra o dia.`
      : "A agenda online está fechada neste dia.";
  else text = holiday.optional ? "Ponto facultativo: a agenda online está aberta normalmente." : "Você abriu este feriado: as clientes podem agendar.";

  return (
    <div className={cn("rounded-[22px] border px-5 py-4 text-[13.5px] text-muted-ink", closed && booked ? "border-[#E9C98F] bg-[#FFF8EC]" : "border-dashed border-line")}>
      <div className="flex items-start gap-3">
        <PartyPopper className="mt-0.5 size-4 shrink-0 text-brand" />
        <p>
          <strong className="text-ink">{holiday.name}</strong>
          {" · "}
          {text}
        </p>
      </div>
      {weekdayOpen && !past && (
        <Button variant={closed ? "default" : "soft"} size="sm" className="ml-7 mt-3" onClick={() => setClosed(!closed)}>
          {closed ? "Abrir agenda neste feriado" : "Fechar agenda neste feriado"}
        </Button>
      )}
    </div>
  );
}

function BlockCard({ block }: { block: Block }) {
  const { removeBlock, showToast, addBlock } = useApp();
  return (
    <div className="rise flex gap-3">
      <div className="w-12 shrink-0 pt-3.5 text-right">
        {block.allDay ? <Ban className="ml-auto size-4 text-muted-ink" /> : <p className="text-[15px] font-bold text-muted-ink tabular">{block.start}</p>}
        {!block.allDay && <p className="text-[11.5px] text-muted-ink tabular">{block.end}</p>}
      </div>
      <div
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[22px] border border-line p-4"
        style={{
          backgroundImage: "repeating-linear-gradient(135deg, transparent 0 9px, color-mix(in oklab, var(--ink) 5%, transparent) 9px 10px)",
        }}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-muted-ink">
          <Lock className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-bold text-ink">{block.reason || "Horário bloqueado"}</p>
          <p className="text-[12.5px] text-muted-ink">{block.allDay ? "Dia inteiro bloqueado" : "Bloqueado para a agenda online"}</p>
        </div>
        <button
          onClick={() => {
            removeBlock(block.id);
            const { id: _id, ...rest } = block;
            showToast("Bloqueio removido", { label: "Desfazer", onClick: () => addBlock(rest) });
          }}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted-ink transition hover:bg-ink/5 hover:text-ink"
          aria-label="Remover bloqueio"
        >
          <X className="size-[18px]" />
        </button>
      </div>
    </div>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone: "brand" | "green" | "muted" | "warn" }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide",
        tone === "warn" && "bg-[#FBECE9] text-[#A23B2C]",
        tone === "brand" && "bg-brand text-on-brand",
        tone === "green" && "bg-[#E4F0E4] text-[#3F6E46]",
        tone === "muted" && "bg-ink/[0.06] text-muted-ink"
      )}
    >
      {children}
    </span>
  );
}
