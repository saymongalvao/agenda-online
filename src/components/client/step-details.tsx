"use client";

import { useState } from "react";
import { CalendarDays, Clock, LoaderCircle, ShieldCheck } from "lucide-react";
import type { Appointment, Service } from "@/lib/types";
import { useApp } from "@/lib/store";
import { availableSlots } from "@/lib/availability";
import { SlotTakenError } from "@/lib/db";
import { capFirst, cn, fromMinutes, longDateLabel, maskPhone, onlyDigits, toMinutes } from "@/lib/utils";
import { BottomBar } from "../shared";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { SelectionSummary, StepHeader } from "./step-schedule";

interface Props {
  services: Service[];
  totalDuration: number;
  totalPrice: number;
  date: string;
  time: string;
  onBack: () => void;
  onBooked: (a: Appointment) => void;
}

export function StepDetails({ services, totalDuration, totalPrice, date, time, onBack, onBooked }: Props) {
  const { data, book, showToast } = useApp();
  // Cliente que já agendou neste aparelho não precisa digitar tudo de novo
  const [remembered] = useState(loadClient);
  const [name, setName] = useState(remembered?.name ?? "");
  const [phone, setPhone] = useState(remembered ? maskPhone(remembered.phone) : "");
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);

  const nameError = name.trim().split(/\s+/).filter((p) => p.length > 1).length < 2 ? "Digite seu nome e sobrenome" : null;
  const phoneDigits = onlyDigits(phone);
  const phoneError = phoneDigits.length < 11 ? "Digite o WhatsApp com DDD, ex: (75) 99999-9999" : null;
  const valid = !nameError && !phoneError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid || sending) return;

    // Checagem rápida com o que já está na tela; a definitiva acontece na transação do servidor
    if (!availableSlots(data, date, totalDuration).includes(time)) {
      showToast("Esse horário acabou de ser ocupado. Escolha outro.");
      onBack();
      return;
    }

    setSending(true);
    const clientName = name.trim().replace(/\s+/g, " ");
    try {
      const apt = await book({ date, start: time, services, clientName, phone: phoneDigits });
      saveClient({ name: clientName, phone: phoneDigits });
      onBooked(apt);
    } catch (err) {
      setSending(false);
      if (err instanceof SlotTakenError) {
        showToast("Outra cliente acabou de reservar esse horário. Escolha outro.");
        onBack();
      } else {
        console.error(err);
        showToast("Não foi possível confirmar agora. Confira a internet e tente de novo.");
      }
    }
  };

  const end = fromMinutes(toMinutes(time) + totalDuration);

  return (
    <form onSubmit={submit} className="contents" noValidate>
      <div className="scroll-area h-full overflow-y-auto pb-36">
        <StepHeader title="Seus dados" step={3} onBack={onBack} />

        <div className="rise px-5 pt-5">
          <div className="overflow-hidden rounded-[24px] bg-ink text-background">
            <div className="flex items-center gap-4 px-5 py-4">
              <CalendarDays className="size-5 shrink-0 text-[color-mix(in_oklab,var(--brand)_55%,white)]" strokeWidth={1.7} />
              <div>
                <p className="text-[15px] font-semibold">{capFirst(longDateLabel(date))}</p>
                <p className="flex items-center gap-1.5 text-[13px] text-background/65">
                  <Clock className="size-3.5" /> {time} às {end}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <SelectionSummary services={services} totalDuration={totalDuration} totalPrice={totalPrice} />
          </div>

          {remembered && (
            <p className="mt-6 text-[14px] text-ink/80">
              Que bom te ver de novo, <strong className="font-semibold text-ink">{remembered.name.split(" ")[0]}</strong>! Confira seus dados:
            </p>
          )}

          <div className={remembered ? "mt-4 space-y-5" : "mt-7 space-y-5"}>
            <div>
              <Label htmlFor="name">Nome completo</Label>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Como devemos te chamar?"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={touched && !!nameError}
                autoCapitalize="words"
              />
              {touched && nameError && <FieldError>{nameError}</FieldError>}
            </div>
            <div>
              <Label htmlFor="phone">WhatsApp</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="(75) 99999-9999"
                value={phone}
                onChange={(e) => setPhone(maskPhone(e.target.value))}
                aria-invalid={touched && !!phoneError}
                className="tabular"
              />
              {touched && phoneError && <FieldError>{phoneError}</FieldError>}
            </div>
          </div>

          <p className="mt-6 flex items-start gap-2.5 rounded-2xl bg-brand-soft px-4 py-3 text-[13px] leading-relaxed text-brand-ink">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            <span>
              Seu nome e WhatsApp são usados só para este agendamento.{" "}
              <a href="/privacidade" target="_blank" className="font-semibold underline underline-offset-2">
                Privacidade
              </a>
              . Pagamento no estúdio.
            </span>
          </p>
        </div>
      </div>

      <BottomBar>
        <Button type="submit" disabled={sending} className={cn("h-[52px] w-full", touched && !valid && "opacity-90")}>
          {sending ? (
            <>
              <LoaderCircle className="animate-spin" /> Reservando…
            </>
          ) : (
            "Confirmar agendamento"
          )}
        </Button>
      </BottomBar>
    </form>
  );
}

const CLIENT_KEY = "agenda-cliente";

function loadClient(): { name: string; phone: string } | null {
  try {
    const raw = localStorage.getItem(CLIENT_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v.name === "string" && typeof v.phone === "string" ? v : null;
  } catch {
    return null;
  }
}

function saveClient(v: { name: string; phone: string }) {
  try {
    localStorage.setItem(CLIENT_KEY, JSON.stringify(v));
  } catch {}
}

function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="mt-1.5 pl-1 text-[12.5px] font-medium text-[#B1452F]">{children}</p>;
}
