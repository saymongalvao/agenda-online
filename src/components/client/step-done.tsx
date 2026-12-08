"use client";

import { CalendarPlus, MapPin, MessageCircle, Navigation, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import type { Appointment } from "@/lib/types";
import { useApp } from "@/lib/store";
import { cancelLink } from "@/lib/db";
import { rememberBooking } from "@/lib/my-bookings";
import { capFirst, formatDuration, formatPrice, fromMinutes, longDateLabel, maskPhone, mapsLink, relativeDayLabel, splitStudioName, studioInstant, toMinutes, whatsappLink } from "@/lib/utils";
import { Button } from "../ui/button";

export function StepDone({ appointment: a, onRestart }: { appointment: Appointment; onRestart: () => void }) {
  const { data, showToast } = useApp();
  const { studio } = data;
  const end = fromMinutes(toMinutes(a.start) + a.duration);
  const cancelUrl = typeof window !== "undefined" ? cancelLink(window.location.origin, a) : null;

  // Guarda no aparelho da cliente, para ela achar o horário (e o cancelamento) ao voltar no link
  useEffect(() => {
    if (a.cancelToken) rememberBooking({ id: a.id, date: a.date, start: a.start, end, services: a.serviceNames, token: a.cancelToken });
  }, [a, end]);

  const message = [
    `Olá, ${studio.professional || splitStudioName(studio.name).main}! ✨`,
    `Acabei de agendar pelo link:`,
    ``,
    `• Serviço: ${a.serviceNames.join(" + ")}`,
    `• Dia: ${longDateLabel(a.date)}`,
    `• Horário: ${a.start} às ${end}`,
    `• Valor: ${formatPrice(a.price)}`,
    ``,
    `Nome: ${a.clientName}`,
    `WhatsApp: ${maskPhone(a.phone)}`,
    ...(cancelUrl ? [``, `Se eu precisar cancelar, uso este link:`, cancelUrl] : []),
  ].join("\n");

  const addToCalendar = () => {
    // Horário em UTC (sufixo Z), calculado a partir do fuso da Bahia: correto em qualquer celular
    const stamp = (min: number) => studioInstant(a.date, min).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const startMin = toMinutes(a.start);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Agenda Online//PT",
      "BEGIN:VEVENT",
      `UID:${a.id}@agenda-online`,
      `DTSTAMP:${stamp(startMin)}`,
      `DTSTART:${stamp(startMin)}`,
      `DTEND:${stamp(startMin + a.duration)}`,
      `SUMMARY:${icsText(`${a.serviceNames.join(" + ")} · ${splitStudioName(studio.name).main}`)}`,
      `LOCATION:${icsText([studio.address, studio.neighborhood].filter(Boolean).join(" - "))}`,
      `DESCRIPTION:${icsText(`Agendamento confirmado. Valor: ${formatPrice(a.price)}`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT2H",
      "ACTION:DISPLAY",
      "DESCRIPTION:Lembrete do seu horário",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `agendamento-${a.date}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Evento pronto para adicionar à agenda");
  };

  const firstName = a.clientName.split(" ")[0];
  const rel = relativeDayLabel(a.date);

  return (
    <div className="scroll-area h-full overflow-y-auto pb-10">
      <div className="flex flex-col items-center px-6 pt-10 text-center">
        <div className="relative grid size-20 place-items-center">
          <span className="ring-pulse absolute inset-0 rounded-full bg-brand/30" />
          <span className="pop relative grid size-20 place-items-center rounded-full bg-brand text-on-brand shadow-[0_14px_34px_-12px_var(--brand)]">
            <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path className="draw-check" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        </div>
        <h2 className="font-display rise mt-6 text-[30px] leading-tight text-ink" style={{ animationDelay: "150ms" }}>
          Tudo certo, {firstName}!
        </h2>
        <p className="rise mt-2 max-w-[280px] text-[15px] leading-relaxed text-muted-ink" style={{ animationDelay: "220ms" }}>
          Seu horário está reservado. Te esperamos {rel === "Hoje" || rel === "Amanhã"
            ? rel.toLowerCase()
            : `${rel === "Sábado" || rel === "Domingo" ? "no" : "na"} ${rel.toLowerCase()}`}, às {a.start}.
        </p>
      </div>

      {/* "Ticket" com resumo */}
      <div className="rise mx-5 mt-7 overflow-hidden rounded-[26px] border border-line bg-surface" style={{ animationDelay: "300ms" }}>
        <div className="px-5 pb-4 pt-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-ink">Resumo</p>
          <p className="font-display mt-2 text-[21px] leading-snug text-ink">{capFirst(longDateLabel(a.date))}</p>
          <p className="mt-0.5 text-[15px] font-semibold text-brand-ink tabular">
            {a.start} às {end} · {formatDuration(a.duration)}
          </p>
        </div>
        <div className="relative h-px">
          <span className="absolute -left-3 -top-3 size-6 rounded-full border border-line bg-background" />
          <span className="absolute -right-3 -top-3 size-6 rounded-full border border-line bg-background" />
          <div className="mx-5 border-t border-dashed border-line" />
        </div>
        <div className="space-y-2.5 px-5 pb-5 pt-4 text-[14px]">
          {a.serviceNames.map((n, i) => {
            const s = data.services.find((x) => x.id === a.serviceIds[i]);
            return (
              <div key={n} className="flex justify-between gap-3">
                <span className="text-ink/80">{n}</span>
                <span className="font-semibold text-ink tabular">{s ? formatPrice(s.price) : ""}</span>
              </div>
            );
          })}
          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <span className="font-semibold text-ink">Total</span>
            <span className="font-display text-[22px] text-ink tabular">{formatPrice(a.price)}</span>
          </div>
        </div>
      </div>

      <div className="rise mx-5 mt-5 space-y-2.5" style={{ animationDelay: "380ms" }}>
        <Button asChild className="h-[54px] w-full bg-[#1F8A55] shadow-[0_8px_24px_-10px_#1F8A55] text-white">
          <a href={whatsappLink(studio.whatsapp, message)} target="_blank" rel="noreferrer">
            <MessageCircle /> Enviar confirmação no WhatsApp
          </a>
        </Button>
        <Button variant="outline" className="h-[54px] w-full" onClick={addToCalendar}>
          <CalendarPlus /> Adicionar à minha agenda
        </Button>
      </div>

      {mapsLink(studio) && (
        <a
          href={mapsLink(studio)!}
          target="_blank"
          rel="noreferrer"
          className="rise mx-5 mt-5 flex items-center gap-3.5 rounded-[22px] bg-brand-soft p-4 transition hover:bg-brand-tint/70"
          style={{ animationDelay: "440ms" }}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-brand">
            <MapPin className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-ink">{studio.address || studio.neighborhood}</span>
            <span className="block text-[13px] text-muted-ink">{studio.address ? studio.neighborhood : "Como chegar"}</span>
          </span>
          <Navigation className="size-4 text-brand-ink" />
        </a>
      )}

      {cancelUrl && (
        <p className="mx-6 mt-5 text-center text-[12.5px] leading-relaxed text-muted-ink">
          Imprevisto? O link para cancelar vai junto na mensagem do WhatsApp.{" "}
          <a href={cancelUrl} className="font-semibold text-brand-ink underline underline-offset-2">
            Cancelar este horário
          </a>
        </p>
      )}

      <div className="mt-4 flex justify-center">
        <Button variant="ghost" size="sm" onClick={onRestart} className="text-muted-ink">
          <RotateCcw /> Fazer outro agendamento
        </Button>
      </div>
    </div>
  );
}

/** Escapa texto para o formato de calendário (.ics). */
function icsText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
}
