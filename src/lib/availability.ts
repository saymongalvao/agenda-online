import type { AppData } from "./types";
import { isHolidayClosed } from "./holidays";
import { addDaysISO, fromMinutes, overlaps, parseISODate, studioNow, toMinutes, todayISO } from "./utils";

export interface DayStatus {
  open: boolean;
  reason?: "fechado" | "bloqueado" | "feriado";
  holiday?: string; // nome do feriado, quando for o motivo
}

export function dayStatus(data: AppData, iso: string): DayStatus {
  const weekday = parseISODate(iso).getDay();
  const hours = data.schedule.week[weekday];
  if (!hours?.open) return { open: false, reason: "fechado" };
  const holiday = isHolidayClosed(data, iso);
  if (holiday) return { open: false, reason: "feriado", holiday: holiday.name };
  if (data.blocks.some((b) => b.date === iso && b.allDay)) return { open: false, reason: "bloqueado" };
  return { open: true };
}

/**
 * Intervalos ocupados no dia (agendamentos ativos + bloqueios + almoço), em minutos.
 * O intervalo de preparo vale antes e depois de cada atendimento, para que um horário
 * novo nunca termine colado no início do próximo.
 */
export function busyRanges(data: AppData, iso: string, ignoreAppointmentId?: string) {
  const { buffer, lunch } = data.schedule;
  const ranges: [number, number][] = [];

  for (const a of data.appointments) {
    if (a.date !== iso || a.status === "cancelado" || a.id === ignoreAppointmentId) continue;
    const s = toMinutes(a.start);
    ranges.push([s - buffer, s + a.duration + buffer]);
  }
  for (const b of data.blocks) {
    if (b.date !== iso) continue;
    if (b.allDay) ranges.push([0, 24 * 60]);
    else if (b.start && b.end) ranges.push([toMinutes(b.start), toMinutes(b.end)]);
  }
  if (lunch.enabled) ranges.push([toMinutes(lunch.start), toMinutes(lunch.end)]);
  return ranges;
}

/** Última data em que a cliente pode agendar (hoje + antecedência máxima definida no painel). */
export function lastBookableDate(data: AppData): string {
  return addDaysISO(todayISO(), data.schedule.maxDaysAhead ?? 60);
}

/** Gera os horários livres para um serviço de `duration` minutos na data informada. */
export function availableSlots(data: AppData, iso: string, duration: number): string[] {
  const status = dayStatus(data, iso);
  if (!status.open || duration <= 0 || iso < todayISO() || iso > lastBookableDate(data)) return [];

  const weekday = parseISODate(iso).getDay();
  const hours = data.schedule.week[weekday];
  const open = toMinutes(hours.start);
  const close = toMinutes(hours.end);
  const step = data.schedule.step || 30;
  const busy = busyRanges(data, iso);

  let minStart = open;
  const now = studioNow();
  if (iso === now.iso) {
    // Pelo menos 30 min de antecedência para agendar no mesmo dia (relógio da Bahia)
    minStart = Math.max(open, now.minutes + 30);
  }

  const result: string[] = [];
  for (let t = open; t + duration <= close; t += step) {
    if (t < minStart) continue;
    const end = t + duration;
    if (busy.some(([s, e]) => overlaps(t, end, s, e))) continue;
    result.push(fromMinutes(t));
  }
  return result;
}

/** Verifica conflito para um encaixe manual (retorna nomes/descrições conflitantes). */
/** Motivo curto de um dia não estar disponível para a cliente, ou undefined se tem horário. */
export function unavailableReason(data: AppData, iso: string, duration: number): string | undefined {
  if (iso < todayISO()) return "Passou";
  if (iso > lastBookableDate(data)) return "Em breve";
  const st = dayStatus(data, iso);
  if (!st.open) return st.reason === "bloqueado" ? "Indisp." : st.reason === "feriado" ? "Feriado" : "Fechado";
  // Dia aberto, mas sem espaço para a duração escolhida: avisa antes do toque
  if (!availableSlots(data, iso, duration).length) return "Lotado";
  return undefined;
}

export function findConflicts(data: AppData, iso: string, start: string, duration: number) {
  const s = toMinutes(start);
  const e = s + duration;
  const conflicts: string[] = [];
  for (const a of data.appointments) {
    if (a.date !== iso || a.status === "cancelado") continue;
    const as = toMinutes(a.start);
    if (overlaps(s, e, as, as + a.duration)) conflicts.push(`${a.start} · ${a.clientName}`);
  }
  for (const b of data.blocks) {
    if (b.date !== iso) continue;
    if (b.allDay) conflicts.push("Dia bloqueado");
    else if (b.start && b.end && overlaps(s, e, toMinutes(b.start), toMinutes(b.end))) conflicts.push(`${b.start} · ${b.reason || "Bloqueio"}`);
  }

  const { lunch } = data.schedule;
  if (lunch.enabled && overlaps(s, e, toMinutes(lunch.start), toMinutes(lunch.end))) conflicts.push(`Almoço (${lunch.start}–${lunch.end})`);

  const hours = data.schedule.week[parseISODate(iso).getDay()];
  const holiday = isHolidayClosed(data, iso);
  if (holiday) conflicts.push(`Feriado: ${holiday.name}`);
  if (!hours?.open) conflicts.push("Estúdio fechado neste dia");
  else if (s < toMinutes(hours.start) || e > toMinutes(hours.end)) conflicts.push(`Fora do expediente (${hours.start}–${hours.end})`);

  return conflicts;
}
