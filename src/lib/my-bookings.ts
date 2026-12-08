/**
 * Horários que a cliente marcou NESTE aparelho (guardados só no navegador dela).
 * Servem para mostrar "Seu próximo horário" com o atalho de cancelar no link de agendamento.
 */
import { todayISO } from "./utils";

export interface MyBooking {
  id: string;
  date: string;
  start: string;
  end: string;
  services: string[];
  token: string;
}

const KEY = "agenda.meus-horarios";

function read(): MyBooking[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as MyBooking[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list: MyBooking[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* navegador sem armazenamento: só não lembra */
  }
}

/** Próximos horários guardados (os que já passaram são descartados). */
export function myUpcomingBookings(): MyBooking[] {
  const today = todayISO();
  const all = read();
  const upcoming = all.filter((b) => b.date >= today);
  if (upcoming.length !== all.length) write(upcoming);
  return upcoming.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export function rememberBooking(b: MyBooking) {
  write([...read().filter((x) => x.id !== b.id), b]);
}

export function forgetBooking(id: string) {
  write(read().filter((x) => x.id !== id));
}
