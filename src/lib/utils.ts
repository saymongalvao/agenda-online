import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Service } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

/* ---------- Seleção de serviços ---------- */

/**
 * Marca/desmarca um serviço. Tipos de design principais (`exclusive`) não se somam:
 * marcar um deles desmarca o outro. Complementos continuam combináveis com tudo.
 */
export function toggleServiceSelection(services: Service[], selected: string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  const target = services.find((s) => s.id === id);
  if (!target?.exclusive) return [...selected, id];
  const exclusiveIds = new Set(services.filter((s) => s.exclusive).map((s) => s.id));
  return [...selected.filter((x) => !exclusiveIds.has(x)), id];
}

/* ---------- Dinheiro e duração ---------- */

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatPrice(value: number) {
  return brl.format(value).replace(/ /g, " ");
}

export function formatDuration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}

/* ---------- Horários ---------- */

export function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

/* ---------- Datas ----------
 * Datas são texto "YYYY-MM-DD" e horários são minutos/"HH:MM", sempre no fuso do estúdio
 * (America/Bahia, UTC−3, sem horário de verão). Objetos Date servem só para contas de
 * calendário (dia da semana, somar dias) e nunca para descobrir "hoje" pelo relógio local:
 * assim uma cliente com o celular em outro fuso vê exatamente a mesma agenda.
 */

export const STUDIO_TIME_ZONE = "America/Bahia";

const bahiaParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: STUDIO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data e minuto atuais no fuso do estúdio. */
export function studioNow(at: Date = new Date()) {
  const p = Object.fromEntries(bahiaParts.formatToParts(at).map((x) => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** Converte data + minutos (fuso da Bahia) no instante real correspondente. */
export function studioInstant(iso: string, minutes: number) {
  const [y, m, d] = iso.split("-").map(Number);
  // UTC−3 fixo: meia-noite na Bahia = 03:00 UTC
  return new Date(Date.UTC(y, m - 1, d, 3, 0) + minutes * 60000);
}

/** Soma dias a uma data "YYYY-MM-DD". */
export function addDaysISO(iso: string, n: number) {
  return toISODate(addDays(parseISODate(iso), n));
}

/** Quantos dias de `from` até `to` (podendo ser negativo). */
export function diffDaysISO(from: string, to: string) {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86400000);
}

export function toISODate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseISODate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number) {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

/** "Hoje" no fuso do estúdio. */
export function todayISO() {
  return studioNow().iso;
}

export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAYS_LONG = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function monthShort(d: Date) {
  return MONTHS_SHORT[d.getMonth()];
}

/** "Hoje", "Amanhã" ou "Quinta" */
export function relativeDayLabel(iso: string) {
  const t = todayISO();
  if (iso === t) return "Hoje";
  if (iso === addDaysISO(t, 1)) return "Amanhã";
  if (iso === addDaysISO(t, -1)) return "Ontem";
  return WEEKDAYS_LONG[parseISODate(iso).getDay()];
}

/** "quinta-feira, 10 de dezembro" */
export function longDateLabel(iso: string) {
  const d = parseISODate(iso);
  const wd = WEEKDAYS_LONG[d.getDay()].toLowerCase();
  const suffix = d.getDay() === 0 || d.getDay() === 6 ? "" : "-feira";
  return `${wd}${suffix}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
}

/* ---------- WhatsApp ---------- */

export function onlyDigits(v: string) {
  return v.replace(/\D/g, "");
}

/** Máscara brasileira: (75) 99999-9999 ou (75) 3333-4444 */
export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Divide "Nome | Descrição" (ou "Nome Sobrancelhas") em nome principal e subtítulo. */
export function splitStudioName(name: string): { main: string; sub: string } {
  if (name.includes("|")) {
    const [main, ...rest] = name.split("|");
    return { main: main.trim(), sub: rest.join("|").trim() };
  }
  const [main, ...rest] = name.split(/\s(?=Sobrancelhas)/i);
  return { main: main.trim(), sub: rest.join(" ").trim() };
}

/** Link do Google Maps para o endereço do estúdio (ou null se não houver endereço). */
export function mapsLink(s: { address: string; neighborhood: string }) {
  const q = [s.address, s.neighborhood].map((x) => x.trim()).filter(Boolean).join(", ");
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

export function whatsappLink(phoneDigits: string, message: string) {
  const d = onlyDigits(phoneDigits);
  const full = d.startsWith("55") && d.length > 11 ? d : `55${d}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

/* ---------- Cor ---------- */

/** Retorna se o texto sobre a cor deve ser escuro (true) ou claro (false). */
export function prefersDarkText(hex: string) {
  const h = hex.replace("#", "");
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.42;
}

export function initials(name: string) {
  return splitStudioName(name)
    .main.replace(/studio|estúdio|sobrancelhas/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "S";
}

export function capFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
