"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { CalendarX2, CircleCheck, Clock, LinkIcon, MessageCircle } from "lucide-react";
import { firebase, firebaseConfigured } from "@/lib/firebase";
import { CancelDeniedError, COL, cancelByClient, scheduleFromDb, studioFromDb, type DayOccupancy } from "@/lib/db";
import { DEFAULT_SCHEDULE, DEFAULT_STUDIO } from "@/lib/defaults";
import { forgetBooking } from "@/lib/my-bookings";
import type { Schedule, Studio } from "@/lib/types";
import { capFirst, fromMinutes, longDateLabel, splitStudioName, studioInstant, whatsappLink } from "@/lib/utils";
import { AppShell, CenterMessage } from "./app-shell";
import { Button } from "./ui/button";

type Phase = "loading" | "invalid" | "gone" | "past" | "late" | "ready" | "confirm" | "working" | "done" | "denied" | "offline";

interface Target {
  date: string;
  id: string;
  token: string;
  start: number;
  end: number;
}

/**
 * Página aberta pelo link de cancelamento (/cancelar?d=data&a=id&t=chave).
 * Sem login: a chave secreta do link é o que autoriza o cancelamento (conferida pelas regras).
 * Mostra só dia e horário, lidos da agenda pública: nenhum dado pessoal aparece aqui.
 */
export function CancelPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [studio, setStudio] = useState<Studio>(DEFAULT_STUDIO);
  const [schedule, setSchedule] = useState<Schedule>(DEFAULT_SCHEDULE);
  const [target, setTarget] = useState<Target | null>(null);

  useEffect(() => {
    document.title = "Cancelar horário";
    const q = new URLSearchParams(window.location.search);
    const date = q.get("d") ?? "";
    const id = q.get("a") ?? "";
    const token = q.get("t") ?? "";
    if (!firebaseConfigured || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[A-Za-z0-9]{10,40}$/.test(id) || !/^[0-9a-f]{32}$/.test(token)) {
      setPhase("invalid");
      return;
    }

    const { db } = firebase();
    Promise.all([getDoc(doc(db, COL.config, "estudio")), getDoc(doc(db, COL.config, "agenda")), getDoc(doc(db, COL.slots, date))])
      .then(([st, ag, day]) => {
        const s = studioFromDb(st.data());
        const sc = scheduleFromDb(ag.data());
        setStudio(s);
        setSchedule(sc);
        if (s.name) document.title = `Cancelar horário · ${splitStudioName(s.name).main}`;

        const entry = ((day.data()?.ocupado ?? {}) as DayOccupancy)[id];
        if (!entry || entry.tipo !== "agendamento") {
          forgetBooking(id);
          setPhase("gone");
          return;
        }
        setTarget({ date, id, token, start: entry.ini, end: entry.fim });
        const start = studioInstant(date, entry.ini).getTime();
        const now = Date.now();
        if (now >= start) setPhase("past");
        else if (now > start - sc.cancelHours * 3600_000) setPhase("late");
        else setPhase("ready");
      })
      .catch((e) => {
        console.error(e);
        setPhase("offline");
      });
  }, []);

  const who = studio.professional.split(" ")[0] || splitStudioName(studio.name).main || "o estúdio";
  const when = target ? `${longDateLabel(target.date)}, às ${fromMinutes(target.start)}` : "";

  const confirmCancel = async () => {
    if (!target) return;
    setPhase("working");
    try {
      await cancelByClient(firebase().db, target);
      forgetBooking(target.id);
      setPhase("done");
    } catch (e) {
      console.error(e);
      setPhase(e instanceof CancelDeniedError ? "denied" : "offline");
    }
  };

  const contact = (text: string, label = `Falar com ${who} no WhatsApp`) =>
    studio.whatsapp ? (
      <Button asChild className="h-[52px] w-full bg-[#1F8A55] text-white shadow-[0_8px_24px_-10px_#1F8A55]">
        <a href={whatsappLink(studio.whatsapp, text)} target="_blank" rel="noreferrer">
          <MessageCircle /> {label}
        </a>
      </Button>
    ) : null;

  const newBooking = (
    <Button asChild variant="outline" className="h-[52px] w-full">
      <a href="/">Ver horários disponíveis</a>
    </Button>
  );

  let body: React.ReactNode;
  if (phase === "loading" || phase === "working") {
    body = <CenterMessage title={phase === "working" ? "Cancelando…" : undefined} />;
  } else if (phase === "invalid") {
    body = (
      <Screen icon={<LinkIcon />} title="Link incompleto">
        Abra o link exatamente como veio na mensagem do WhatsApp. Se não der certo, fale direto com o estúdio.
        <Actions>{newBooking}</Actions>
      </Screen>
    );
  } else if (phase === "offline") {
    body = (
      <Screen icon={<CalendarX2 />} title="Sem conexão">
        Não conseguimos falar com a agenda agora. Confira a internet e tente de novo.
        <Actions>
          <Button className="h-[52px] w-full" onClick={() => window.location.reload()}>
            Tentar de novo
          </Button>
        </Actions>
      </Screen>
    );
  } else if (phase === "gone") {
    body = (
      <Screen icon={<CalendarX2 />} title="Este horário já foi cancelado">
        Ele não está mais na agenda. Se quiser, escolha um novo horário.
        <Actions>
          {newBooking}
          {contact("Olá! Tenho uma dúvida sobre o meu agendamento.")}
        </Actions>
      </Screen>
    );
  } else if (phase === "past") {
    body = (
      <Screen icon={<Clock />} title="Este horário já passou">
        {capFirst(when)}.
        <Actions>{newBooking}</Actions>
      </Screen>
    );
  } else if (phase === "late") {
    const h = schedule.cancelHours;
    body = (
      <Screen icon={<Clock />} title="Falta pouco para o seu horário">
        {capFirst(when)}. Pelo link, o cancelamento vai até {h === 1 ? "1 hora" : `${h} horas`} antes. Agora, fale direto com {who}:
        <Actions>{contact(`Olá, ${who}! Tenho horário de ${when} e não vou conseguir ir. Podemos conversar?`)}</Actions>
      </Screen>
    );
  } else if (phase === "denied") {
    body = (
      <Screen icon={<CalendarX2 />} title="Não foi possível cancelar">
        Este link não confere com o agendamento ou o prazo para cancelar terminou. Fale direto com {who}.
        <Actions>{contact(`Olá, ${who}! Tentei cancelar meu horário de ${when} pelo link e não consegui.`)}</Actions>
      </Screen>
    );
  } else if (phase === "done") {
    body = (
      <Screen icon={<CircleCheck />} title="Horário cancelado">
        {capFirst(when)} foi liberado. Avise {who} para ela já saber:
        <Actions>
          {contact(`Olá, ${who}! Precisei cancelar meu horário de ${when} pelo link. Obrigada!`, `Avisar ${who} no WhatsApp`)}
          {newBooking}
        </Actions>
      </Screen>
    );
  } else {
    // ready | confirm
    const t = target!;
    body = (
      <div className="scroll-area flex h-full flex-col overflow-y-auto px-6 pb-10 pt-10">
        <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-muted-ink">{splitStudioName(studio.name).main}</p>
        <h1 className="font-display mt-2 text-[30px] leading-tight text-ink">Cancelar horário</h1>

        <div className="mt-6 rounded-[24px] border border-line bg-surface p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-ink">Seu horário</p>
          <p className="font-display mt-2 text-[21px] leading-snug text-ink">{capFirst(longDateLabel(t.date))}</p>
          <p className="mt-0.5 text-[15px] font-semibold text-brand-ink tabular">
            {fromMinutes(t.start)} às {fromMinutes(t.end)}
          </p>
        </div>

        <p className="mt-5 text-[14px] leading-relaxed text-muted-ink">
          Ao cancelar, o horário fica livre para outra cliente. Se mudar de ideia depois, é só agendar de novo (se ainda estiver livre).
        </p>

        <div className="mt-auto space-y-2.5 pt-8">
          {phase === "ready" ? (
            <>
              <Button className="h-[54px] w-full bg-[#A23B2C] text-white shadow-[0_8px_24px_-12px_#A23B2C]" onClick={() => setPhase("confirm")}>
                Cancelar meu horário
              </Button>
              <Button asChild variant="ghost" className="h-[48px] w-full text-muted-ink">
                <a href="/">Manter horário</a>
              </Button>
            </>
          ) : (
            <>
              <p className="pb-1 text-center text-[14.5px] font-semibold text-ink">Tem certeza? Isso não pode ser desfeito.</p>
              <Button className="h-[54px] w-full bg-[#A23B2C] text-white shadow-[0_8px_24px_-12px_#A23B2C]" onClick={confirmCancel}>
                Sim, cancelar
              </Button>
              <Button variant="outline" className="h-[48px] w-full" onClick={() => setPhase("ready")}>
                Não, voltar
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return <AppShell accent={studio.accent}>{body}</AppShell>;
}

function Screen({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-7 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-brand-soft text-brand [&_svg]:size-7">{icon}</span>
      <h1 className="font-display mt-5 text-[26px] leading-tight text-ink">{title}</h1>
      <div className="mt-2 w-full text-[14.5px] leading-relaxed text-muted-ink">{children}</div>
    </div>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-7 w-full space-y-2.5">{children}</div>;
}
