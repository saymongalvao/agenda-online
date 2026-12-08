"use client";

import { useEffect, useState } from "react";
import { ArrowRight, AtSign, CalendarCheck, CalendarX2, Check, ChevronDown, Clock, MapPin, MessageCircle } from "lucide-react";
import type { Service } from "@/lib/types";
import { useApp } from "@/lib/store";
import { cancelLink } from "@/lib/db";
import { forgetBooking, myUpcomingBookings, type MyBooking } from "@/lib/my-bookings";
import { capFirst, cn, formatDuration, formatPrice, initials, longDateLabel, mapsLink, relativeDayLabel, splitStudioName, whatsappLink } from "@/lib/utils";
import { BottomBar, SectionLabel, ServiceIcon, StepProgress } from "../shared";
import { Button } from "../ui/button";

interface Props {
  selected: string[];
  onToggle: (id: string) => void;
  totalDuration: number;
  totalPrice: number;
  count: number;
  onNext: () => void;
}

export function StepServices({ selected, onToggle, totalDuration, totalPrice, count, onNext }: Props) {
  const { data } = useApp();
  const services = data.services.filter((s) => s.active);
  const designs = services.filter((s) => s.exclusive);
  const extras = services.filter((s) => !s.exclusive);
  // Só separa em grupos quando existem os dois tipos; senão mostra uma lista única
  const grouped = designs.length > 0 && extras.length > 0;

  let index = 0;
  const renderList = (list: Service[], kind: "radio" | "check") => (
    <ul className="mt-3 space-y-3" role={kind === "radio" ? "radiogroup" : "group"}>
      {list.map((s) => (
        <ServiceCard key={s.id} service={s} kind={kind} on={selected.includes(s.id)} onToggle={() => onToggle(s.id)} delay={index++ * 50} />
      ))}
    </ul>
  );

  return (
    <>
      <div className="scroll-area h-full overflow-y-auto pb-36">
        <StudioHeader />
        <MyNextBookings />

        <section className="px-5 pt-6">
          <StepProgress current={1} />
          <h2 className="font-display mt-3 text-[26px] leading-tight text-ink">Escolha seus serviços</h2>

          {grouped ? (
            <>
              <GroupTitle title="Tipo de design" hint="escolha 1" className="mt-5" />
              {renderList(designs, "radio")}
              <GroupTitle title="Complementos" hint="opcional" className="mt-7" />
              <p className="mt-1 text-[13px] text-muted-ink">Some ao design ou agende sozinho.</p>
              {renderList(extras, "check")}
            </>
          ) : (
            <>
              <p className="mt-1.5 text-[14px] text-muted-ink">Somamos o tempo e o valor para você.</p>
              <div className="mt-2">{renderList(services, designs.length ? "radio" : "check")}</div>
            </>
          )}

          {services.length === 0 && (
            <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted-ink">
              Nenhum serviço disponível no momento.
            </p>
          )}

          <CancelHelp />

          <p className="mt-6 text-center text-[12px] text-muted-ink/80">
            Agendamento online · {splitStudioName(data.studio.name).main}
          </p>
        </section>
      </div>

      {count > 0 && (
        <BottomBar>
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 pl-2.5">
              <p className="text-[12.5px] font-medium text-muted-ink">
                {count} {count === 1 ? "serviço" : "serviços"} · {formatDuration(totalDuration)}
              </p>
              <p className="font-display text-[22px] leading-tight text-ink tabular">{formatPrice(totalPrice)}</p>
            </div>
            <Button onClick={onNext} className="h-[52px] px-5 text-[14.5px]">
              Escolher horário
              <ArrowRight />
            </Button>
          </div>
        </BottomBar>
      )}
    </>
  );
}

/** "Seu horário marcado", com atalho para cancelar: só aparece no aparelho em que ela agendou. */
function MyNextBookings() {
  const { data } = useApp();
  const [mine, setMine] = useState<MyBooking[]>([]);

  useEffect(() => {
    const list = myUpcomingBookings();
    // Some da lista o que não está mais ocupado na agenda (foi cancelado)
    const live = new Set(data.appointments.map((a) => a.id));
    list.filter((b) => !live.has(b.id)).forEach((b) => forgetBooking(b.id));
    setMine(list.filter((b) => live.has(b.id)));
  }, [data.appointments]);

  if (mine.length === 0) return null;
  return (
    <div className="space-y-2 px-5 pt-5">
      {mine.map((b) => (
        <div key={b.id} className="flex items-center gap-3 rounded-[20px] border border-line bg-surface p-3.5 pl-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
            <CalendarCheck className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-ink">Seu horário</p>
            <p className="truncate text-[14px] font-semibold text-ink">
              {capFirst(relativeDayLabel(b.date) === "Hoje" || relativeDayLabel(b.date) === "Amanhã" ? relativeDayLabel(b.date) : longDateLabel(b.date))} às {b.start}
            </p>
          </div>
          <a
            href={cancelLink(window.location.origin, { id: b.id, date: b.date, cancelToken: b.token }) ?? "#"}
            className="shrink-0 rounded-full px-3 py-2 text-[12.5px] font-semibold text-[#A23B2C] transition hover:bg-[#FBECE9]"
          >
            Cancelar
          </a>
        </div>
      ))}
    </div>
  );
}

/**
 * "Já agendou e precisa cancelar?" — para quem abriu o link em outro aparelho (sem o cartão
 * "Seu horário"). Por segurança não existe busca por telefone: qualquer pessoa poderia cancelar
 * o horário de outra. O caminho é o link da mensagem ou falar com a profissional.
 */
function CancelHelp() {
  const { data } = useApp();
  const [open, setOpen] = useState(false);
  const { studio } = data;
  const who = studio.professional.split(" ")[0] || splitStudioName(studio.name).main;

  return (
    <div className="mt-8 rounded-[20px] border border-dashed border-line">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left">
        <CalendarX2 className="size-[18px] shrink-0 text-brand" />
        <span className="flex-1 text-[14px] font-semibold text-ink">Já agendou e precisa cancelar?</span>
        <ChevronDown className={cn("size-4 text-muted-ink transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4 text-[13.5px] leading-relaxed text-muted-ink">
          <p>
            <strong className="text-ink">No celular em que agendou</strong>, seu horário aparece no topo desta página com o botão “Cancelar”.
          </p>
          <p>
            <strong className="text-ink">Em outro aparelho</strong>, abra a conversa com {who} no WhatsApp: a mensagem que você enviou ao agendar tem o link
            “Se eu precisar cancelar”.
          </p>
          {studio.whatsapp && (
            <>
              <p>Não achou a mensagem? Fale direto com {who}:</p>
              <Button asChild variant="outline" className="h-11 w-full">
                <a href={whatsappLink(studio.whatsapp, `Olá, ${who}! Preciso cancelar o meu horário. Meu nome é `)} target="_blank" rel="noreferrer">
                  <MessageCircle /> Pedir cancelamento no WhatsApp
                </a>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function GroupTitle({ title, hint, className }: { title: string; hint: string; className?: string }) {
  return (
    <div className={cn("flex items-baseline gap-2", className)}>
      <SectionLabel className="text-ink/80">{title}</SectionLabel>
      <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-semibold text-muted-ink">{hint}</span>
    </div>
  );
}

function ServiceCard({ service: s, kind, on, onToggle, delay }: { service: Service; kind: "radio" | "check"; on: boolean; onToggle: () => void; delay: number }) {
  return (
    <li className="rise" style={{ animationDelay: `${delay}ms` }}>
      <button
        onClick={onToggle}
        role={kind === "radio" ? "radio" : "checkbox"}
        aria-checked={on}
        className={cn(
          "group relative flex w-full gap-4 rounded-[24px] border p-4 text-left transition-all duration-200 active:scale-[0.985]",
          on ? "border-brand bg-brand-soft shadow-[0_10px_30px_-16px_var(--brand)]" : "border-line bg-surface hover:border-ink/20"
        )}
      >
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl transition-colors", on ? "bg-brand text-on-brand" : "bg-brand-soft text-brand")}>
          <ServiceIcon kind={s.icon} className="size-[22px]" />
        </span>
        <span className="min-w-0 flex-1 pr-8">
          <span className="block text-[16px] font-bold leading-snug text-ink">{s.name}</span>
          {s.description && <span className="mt-1 block text-[13.5px] leading-snug text-muted-ink">{s.description}</span>}
          <span className="mt-3 flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink/70">
              <Clock className="size-3.5" />
              {formatDuration(s.duration)}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="font-display text-[18px] text-ink tabular">{formatPrice(s.price)}</span>
          </span>
        </span>
        {/* Rádio (escolha única) ou caixa de seleção (múltipla): a forma já comunica a regra */}
        {kind === "radio" ? (
          <span
            aria-hidden
            className={cn(
              "absolute right-4 top-4 grid size-7 place-items-center rounded-full border-2 transition-all duration-200",
              on ? "border-brand bg-surface" : "border-line bg-surface"
            )}
          >
            <span className={cn("size-3.5 rounded-full bg-brand transition-transform duration-200", on ? "scale-100" : "scale-0")} />
          </span>
        ) : (
          <span
            aria-hidden
            className={cn(
              "absolute right-4 top-4 grid size-7 place-items-center rounded-[9px] border-2 transition-all duration-200",
              on ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-transparent"
            )}
          >
            <Check className="size-4" strokeWidth={3} />
          </span>
        )}
      </button>
    </li>
  );
}

function StudioHeader() {
  const { data } = useApp();
  const { studio } = data;
  const { main, sub } = splitStudioName(studio.name);
  const map = mapsLink(studio);
  // Os chips quebram para a linha de baixo quando não cabem, em vez de serem cortados na borda
  const chip =
    "inline-flex h-10 max-w-full items-center gap-1.5 rounded-full bg-surface/80 px-3.5 text-[13px] font-semibold text-ink/80 transition hover:bg-surface [&>span]:truncate";

  return (
    <header className="relative overflow-hidden bg-brand-soft px-5 pb-5 pt-6">
      {/* detalhe gráfico: arco suave em referência ao desenho da sobrancelha */}
      <svg aria-hidden viewBox="0 0 400 120" className="pointer-events-none absolute -right-16 -top-6 w-[340px] text-brand opacity-[0.13]">
        <path d="M10 100 C 90 20, 230 0, 390 60" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" />
        <path d="M40 112 C 120 48, 240 34, 380 84" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>

      <div className="relative flex items-center gap-3.5">
        <div className="font-display grid size-14 shrink-0 place-items-center rounded-full bg-brand text-[22px] text-on-brand shadow-[0_8px_20px_-8px_var(--brand)]">
          {initials(studio.name)}
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-[25px] leading-[1.1] text-ink">{main}</h1>
          {sub && <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.22em] text-brand-ink/80">{sub}</p>}
        </div>
      </div>

      <p className="relative mt-4 text-[14.5px] leading-relaxed text-ink/80">{studio.bio}</p>

      <div className="relative mt-4 flex flex-wrap gap-2">
        {studio.whatsapp && (
          <a href={whatsappLink(studio.whatsapp, `Olá, ${studio.professional.split(" ")[0] || main}! Tenho uma dúvida sobre os serviços.`)} target="_blank" rel="noreferrer" className={chip}>
            <MessageCircle className="size-4 shrink-0 text-brand" />
            <span className="whitespace-nowrap">Tirar dúvida</span>
          </a>
        )}
        {map && (
          <a href={map} target="_blank" rel="noreferrer" className={chip}>
            <MapPin className="size-4 shrink-0 text-brand" />
            <span className="whitespace-nowrap">{studio.neighborhood || "Como chegar"}</span>
          </a>
        )}
        {studio.instagram && (
          <a href={`https://instagram.com/${studio.instagram}`} target="_blank" rel="noreferrer" className={cn(chip, "gap-1")}>
            <AtSign className="size-4 shrink-0 text-brand" />
            <span className="whitespace-nowrap">{studio.instagram}</span>
          </a>
        )}
      </div>
    </header>
  );
}
