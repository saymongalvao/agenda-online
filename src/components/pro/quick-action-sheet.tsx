"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, Lock, UserPlus } from "lucide-react";
import { ProMonthCalendar } from "../client/month-calendar";
import { useApp } from "@/lib/store";
import { availableSlots, findConflicts } from "@/lib/availability";
import { capFirst, parseISODate, cn, formatDuration, formatPrice, longDateLabel, maskPhone, onlyDigits, todayISO, toggleServiceSelection, toMinutes } from "@/lib/utils";
import { ChipGroup } from "../shared";
import { Button } from "../ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { TimeSelect } from "../ui/time-select";

type Mode = "encaixe" | "bloqueio";

export function QuickActionSheet({
  open,
  onOpenChange,
  date: initialDate,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  date: string;
  /** Avisa a agenda do dia usado, para ela mostrar o resultado. */
  onSaved?: (iso: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("encaixe");
  // Começa no dia aberto na agenda (ou hoje, se ele já passou), mas pode ser trocado aqui mesmo
  const startDate = initialDate < todayISO() ? todayISO() : initialDate;
  const [date, setDate] = useState(startDate);
  const [calendarOpen, setCalendarOpen] = useState(false);
  useEffect(() => {
    if (open) setDate(startDate);
  }, [open, startDate]);

  const finish = () => {
    onSaved?.(date);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "encaixe" ? "Encaixar cliente" : "Bloquear agenda"}</DialogTitle>
          <DialogDescription className="sr-only">Escolha o dia e preencha os dados.</DialogDescription>
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="mt-3 flex h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 text-left transition hover:border-ink/25"
          >
            <CalendarDays className="size-[18px] shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold text-ink">{capFirst(longDateLabel(date).replace("-feira", ""))}</span>
            <span className="text-[13px] font-semibold text-brand-ink">Trocar</span>
          </button>
          <ProMonthCalendar open={calendarOpen} onOpenChange={setCalendarOpen} value={date} onSelect={setDate} title="Escolha o dia" futureOnly />
          <div className="mt-4 grid grid-cols-2 rounded-full bg-ink/[0.06] p-1">
            {([
              ["encaixe", "Encaixar", UserPlus],
              ["bloqueio", "Bloquear", Lock],
            ] as const).map(([v, label, Icon]) => (
              <button
                key={v}
                onClick={() => setMode(v)}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold transition-all",
                  mode === v ? "bg-surface text-ink shadow-sm" : "text-muted-ink"
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        </DialogHeader>
        {open &&
          (mode === "encaixe" ? (
            <FitInForm key={date} date={date} onDone={finish} />
          ) : (
            <BlockForm key={date} date={date} onDone={finish} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function FitInForm({ date, onDone }: { date: string; onDone: () => void }) {
  const { data, addAppointment, showToast } = useApp();
  const services = data.services.filter((s) => s.active);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ids, setIds] = useState<string[]>(services[0] ? [services[0].id] : []);
  const chosen = services.filter((s) => ids.includes(s.id));
  const duration = chosen.reduce((a, s) => a + s.duration, 0);
  const price = chosen.reduce((a, s) => a + s.price, 0);

  const suggestions = availableSlots(data, date, duration || 30).slice(0, 6);
  const [time, setTime] = useState(suggestions[0] ?? "10:00");
  useEffect(() => {
    if (suggestions.length && !suggestions.includes(time) && time === "10:00") setTime(suggestions[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conflicts = time && duration ? findConflicts(data, date, time, duration) : [];
  const canSave = name.trim().length >= 2 && ids.length > 0 && !!time;

  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const ok = await addAppointment({
      date,
      start: time,
      duration,
      serviceIds: chosen.map((s) => s.id),
      serviceNames: chosen.map((s) => s.name),
      price,
      clientName: name.trim(),
      phone: onlyDigits(phone),
      status: "confirmado",
      source: "encaixe",
    });
    setSaving(false);
    if (!ok) return;
    showToast(`${name.trim().split(" ")[0]} encaixada às ${time}`);
    onDone();
  };

  return (
    <>
      <DialogBody className="space-y-5 pt-2">
        <div>
          <Label htmlFor="fit-name">Nome da cliente</Label>
          <Input id="fit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Carla Mendes" autoCapitalize="words" />
        </div>
        <div>
          <Label htmlFor="fit-phone">WhatsApp (opcional)</Label>
          <Input id="fit-phone" type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(75) 99999-9999" />
        </div>
        <div>
          <Label>Serviços</Label>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => {
              const on = ids.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIds((cur) => toggleServiceSelection(services, cur, s.id))}
                  className={cn(
                    "h-11 rounded-full border px-4 text-[13.5px] font-semibold transition-all",
                    on ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink/75"
                  )}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
          {chosen.length > 0 && (
            <p className="mt-2 pl-1 text-[12.5px] text-muted-ink">
              {formatDuration(duration)} · {formatPrice(price)}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="fit-time">Horário</Label>
          {suggestions.length > 0 && (
            <div className="no-scrollbar -mx-6 mb-2.5 flex gap-2 overflow-x-auto px-6">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTime(s)}
                  className={cn(
                    "h-11 shrink-0 rounded-full border px-4 text-[14px] font-semibold tabular transition",
                    time === s ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-ink"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <TimeSelect id="fit-time" value={time} onChange={setTime} step={5} from="06:00" to="22:00" className="[&_select]:h-12 [&_select]:rounded-2xl [&_select]:bg-surface [&_select]:pl-4" />
          <p className="mt-1.5 pl-1 text-[12px] text-muted-ink">No encaixe vale qualquer horário, de 5 em 5 minutos, mesmo fora da grade.</p>
        </div>
        {conflicts.length > 0 && (
          <div className="flex gap-2.5 rounded-2xl bg-[#FFF4E0] px-4 py-3 text-[13px] text-[#7A5313]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Conflita com:</p>
              <p>{conflicts.join(" · ")}</p>
            </div>
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button className="w-full" disabled={!canSave || saving} onClick={save}>
          {conflicts.length ? "Encaixar mesmo assim" : "Confirmar encaixe"}
        </Button>
      </DialogFooter>
    </>
  );
}

const REASONS = ["Compromisso pessoal", "Curso", "Folga", "Manutenção"];

function BlockForm({ date, onDone }: { date: string; onDone: () => void }) {
  const { data, addBlock, showToast } = useApp();
  const hours = data.schedule.week[parseISODate(date).getDay()];
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState("15:00");
  const [reason, setReason] = useState("");

  const invalid = !allDay && toMinutes(end) <= toMinutes(start);
  const affected = data.appointments.filter(
    (a) =>
      a.date === date &&
      a.status === "confirmado" &&
      (allDay || (toMinutes(a.start) < toMinutes(end) && toMinutes(a.start) + a.duration > toMinutes(start)))
  );

  return (
    <>
      <DialogBody className="space-y-5 pt-2">
        <div>
          <Label>O que bloquear?</Label>
          <ChipGroup
            value={allDay ? "dia" : "horario"}
            onChange={(v) => setAllDay(v === "dia")}
            options={[
              { value: "horario", label: "Um período" },
              { value: "dia", label: "O dia inteiro" },
            ]}
          />
        </div>
        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="blk-start">Das</Label>
              <TimeSelect id="blk-start" value={start} onChange={setStart} step={15} className="[&_select]:h-12 [&_select]:rounded-2xl [&_select]:bg-surface [&_select]:pl-4" />
            </div>
            <div>
              <Label htmlFor="blk-end">Até</Label>
              <TimeSelect id="blk-end" value={end} onChange={setEnd} step={15} invalid={invalid} className="[&_select]:h-12 [&_select]:rounded-2xl [&_select]:bg-surface [&_select]:pl-4" />
            </div>
            {hours?.open && (
              <p className="col-span-2 -mt-1 pl-1 text-[12px] text-muted-ink">
                Funcionamento neste dia: {hours.start} às {hours.end}
              </p>
            )}
          </div>
        )}
        <div>
          <Label htmlFor="blk-reason">Motivo (só você vê)</Label>
          <Input id="blk-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex: consulta médica" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className="h-9 rounded-full bg-ink/[0.05] px-3.5 text-[12.5px] font-semibold text-ink/70 transition hover:bg-ink/10"
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        {affected.length > 0 && (
          <div className="flex gap-2.5 rounded-2xl bg-[#FFF4E0] px-4 py-3 text-[13px] text-[#7A5313]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>
              {affected.length === 1 ? "Já existe 1 cliente" : `Já existem ${affected.length} clientes`} nesse período. O bloqueio não cancela
              agendamentos, só impede novos.
            </p>
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button
          variant="ink"
          className="w-full"
          disabled={invalid}
          onClick={() => {
            addBlock({ date, allDay, start: allDay ? undefined : start, end: allDay ? undefined : end, reason: reason.trim() || (allDay ? "Dia bloqueado" : "Horário bloqueado") });
            showToast(allDay ? "Dia bloqueado na agenda online" : `Bloqueado das ${start} às ${end}`);
            onDone();
          }}
        >
          <Lock /> {allDay ? "Bloquear o dia" : "Bloquear período"}
        </Button>
      </DialogFooter>
    </>
  );
}
