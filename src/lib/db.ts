import {
  collection,
  deleteField,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  deleteDoc,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import type { AppData, Appointment, AppointmentStatus, Block, Schedule, Service, ServiceIcon, Studio } from "./types";
import { DEFAULT_SCHEDULE, DEFAULT_STUDIO } from "./defaults";
import { availableSlots } from "./availability";
import { fromMinutes, toMinutes } from "./utils";

/*
 * Estrutura do Firestore (nomes em português, como combinado):
 *
 *   config/estudio          dados públicos do estúdio
 *   config/agenda           horários, almoço, intervalo, janela e feriados
 *   config/admin            { uid } da dona do painel (gravado uma única vez)
 *   servicos/{id}           catálogo
 *   agendamentos/{id}       dados completos (só a admin lê)
 *   bloqueios/{id}          bloqueios com motivo (só a admin lê)
 *   slots_ocupados/{data}   { ocupado: { [id]: { ini, fim, tipo } } } — público, sem dados pessoais
 */

export const COL = {
  config: "config",
  servicos: "servicos",
  agendamentos: "agendamentos",
  bloqueios: "bloqueios",
  slots: "slots_ocupados",
} as const;

export type SlotEntry = { ini: number; fim: number; tipo: "agendamento" | "bloqueio" };
export type DayOccupancy = Record<string, SlotEntry>;

/* ---------------- Conversões app ⇄ Firestore ---------------- */

export function studioToDb(s: Studio) {
  return {
    nome: s.name.trim(),
    profissional: s.professional.trim(),
    bio: s.bio.trim(),
    endereco: s.address.trim(),
    bairro: s.neighborhood.trim(),
    whatsapp: s.whatsapp,
    instagram: s.instagram,
    cor: s.accent,
  };
}

export function studioFromDb(d: DocumentData | undefined): Studio {
  if (!d) return DEFAULT_STUDIO;
  return {
    name: d.nome ?? "",
    professional: d.profissional ?? "",
    bio: d.bio ?? "",
    address: d.endereco ?? "",
    neighborhood: d.bairro ?? "",
    whatsapp: d.whatsapp ?? "",
    instagram: d.instagram ?? "",
    accent: d.cor ?? DEFAULT_STUDIO.accent,
  };
}

export function scheduleToDb(s: Schedule) {
  const semana: Record<string, { aberto: boolean; inicio: string; fim: string }> = {};
  for (let d = 0; d < 7; d++) {
    const day = s.week[d] ?? DEFAULT_SCHEDULE.week[d];
    semana[String(d)] = { aberto: day.open, inicio: day.start, fim: day.end };
  }
  return {
    semana,
    almoco: { ativo: s.lunch.enabled, inicio: s.lunch.start, fim: s.lunch.end },
    intervaloMin: s.buffer,
    gradeMin: s.step,
    diasAFrente: s.maxDaysAhead,
    cancelarAteHoras: Math.round(s.cancelHours),
    feriados: { fecharAuto: s.holidays.autoClose, escolhas: s.holidays.overrides ?? {} },
  };
}

export function scheduleFromDb(d: DocumentData | undefined): Schedule {
  if (!d) return DEFAULT_SCHEDULE;
  const week: Schedule["week"] = {};
  for (let i = 0; i < 7; i++) {
    const x = d.semana?.[String(i)];
    week[i] = x ? { open: !!x.aberto, start: x.inicio, end: x.fim } : DEFAULT_SCHEDULE.week[i];
  }
  return {
    week,
    lunch: d.almoco ? { enabled: !!d.almoco.ativo, start: d.almoco.inicio, end: d.almoco.fim } : DEFAULT_SCHEDULE.lunch,
    buffer: d.intervaloMin ?? DEFAULT_SCHEDULE.buffer,
    step: d.gradeMin ?? DEFAULT_SCHEDULE.step,
    maxDaysAhead: d.diasAFrente ?? DEFAULT_SCHEDULE.maxDaysAhead,
    cancelHours: d.cancelarAteHoras ?? DEFAULT_SCHEDULE.cancelHours,
    holidays: { autoClose: d.feriados?.fecharAuto ?? true, overrides: d.feriados?.escolhas ?? {} },
  };
}

export function serviceToDb(s: Service) {
  return {
    nome: s.name.trim(),
    descricao: s.description.trim(),
    duracaoMin: s.duration,
    preco: s.price,
    ativo: s.active,
    tipoDesign: !!s.exclusive,
    ordem: s.order ?? Date.now(),
    icone: s.icon,
  };
}

export function serviceFromDb(id: string, d: DocumentData): Service {
  return {
    id,
    name: d.nome ?? "",
    description: d.descricao ?? "",
    duration: d.duracaoMin ?? 30,
    price: d.preco ?? 0,
    active: !!d.ativo,
    icon: (d.icone as ServiceIcon) ?? "other",
    exclusive: !!d.tipoDesign,
    order: d.ordem ?? 0,
  };
}

export function sortServices(list: Service[]) {
  return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

export function appointmentFromDb(id: string, d: DocumentData): Appointment {
  const servicos: { id: string; nome: string }[] = d.servicos ?? [];
  return {
    id,
    date: d.data,
    start: fromMinutes(d.inicio),
    duration: d.fim - d.inicio,
    serviceIds: servicos.map((s) => s.id),
    serviceNames: servicos.map((s) => s.nome),
    price: d.total ?? 0,
    clientName: d.nome ?? "",
    phone: d.whatsapp ?? "",
    status: d.status ?? "confirmado",
    source: d.origem ?? "online",
    createdAt: d.criadoEm?.toMillis?.() ?? Date.now(),
    cancelledBy: d.canceladoPor,
  };
}

export function blockFromDb(id: string, d: DocumentData): Block {
  return {
    id,
    date: d.data,
    allDay: !!d.diaInteiro,
    start: d.diaInteiro ? undefined : fromMinutes(d.inicio),
    end: d.diaInteiro ? undefined : fromMinutes(d.fim),
    reason: d.motivo ?? "",
  };
}

/**
 * Para o link público: transforma `slots_ocupados` em agendamentos/bloqueios "anônimos",
 * só com horário — o suficiente para calcular a disponibilidade.
 */
export function occupancyToBusy(days: Record<string, DayOccupancy>) {
  const appointments: Appointment[] = [];
  const blocks: Block[] = [];
  for (const [date, ocupado] of Object.entries(days)) {
    for (const [id, e] of Object.entries(ocupado ?? {})) {
      if (e.tipo === "bloqueio") {
        const allDay = e.ini <= 0 && e.fim >= 24 * 60;
        blocks.push({ id, date, allDay, start: allDay ? undefined : fromMinutes(e.ini), end: allDay ? undefined : fromMinutes(e.fim), reason: "" });
      } else {
        appointments.push({
          id,
          date,
          start: fromMinutes(e.ini),
          duration: e.fim - e.ini,
          serviceIds: [],
          serviceNames: [],
          price: 0,
          clientName: "",
          phone: "",
          status: "confirmado",
          source: "online",
          createdAt: 0,
        });
      }
    }
  }
  return { appointments, blocks };
}

/* ---------------- Agendamento online (cliente, sem login) ---------------- */

export class SlotTakenError extends Error {
  constructor() {
    super("Esse horário acabou de ser ocupado.");
    this.name = "SlotTakenError";
  }
}

export interface BookingInput {
  date: string;
  start: string; // "HH:MM"
  services: Service[];
  clientName: string;
  phone: string; // dígitos
}

/**
 * Reserva o horário de forma atômica.
 * Dentro da transação o dia é relido do servidor: se outra cliente confirmou o mesmo
 * horário um instante antes, a conta é refeita com o dado novo e a reserva é recusada.
 * O agendamento e a marcação em `slots_ocupados` são gravados juntos (tudo ou nada).
 */
export async function bookOnline(db: Firestore, base: AppData, input: BookingInput): Promise<Appointment> {
  try {
    return await bookOnlineOnce(db, base, input);
  } catch (e) {
    // Se outra cliente gravou o mesmo dia no mesmo instante, o servidor pode recusar a gravação
    // (em vez de pedir nova tentativa). Refazemos uma vez com o dado novo: se o horário foi
    // ocupado, vira SlotTakenError; se não, a reserva passa normalmente.
    if ((e as { code?: string }).code === "permission-denied") return bookOnlineOnce(db, base, input);
    throw e;
  }
}

/* ---------------- Cancelamento pela cliente (link secreto) ----------------
 * Na reserva, o aparelho da cliente sorteia uma chave secreta e grava no agendamento só o
 * "resumo" dela (SHA-256). A chave vai no link de cancelamento da mensagem de WhatsApp.
 * Para cancelar, a cliente apresenta a chave; as regras do Firestore conferem o resumo.
 * Quem não tem o link não consegue cancelar (nem ver) o horário de ninguém.
 */

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Endereço da página de cancelamento de um agendamento. */
export function cancelLink(origin: string, a: { date: string; id: string; cancelToken?: string }) {
  if (!a.cancelToken) return null;
  return `${origin}/cancelar?d=${a.date}&a=${encodeURIComponent(a.id)}&t=${a.cancelToken}`;
}

export class CancelDeniedError extends Error {
  constructor() {
    super("Não foi possível cancelar por este link.");
    this.name = "CancelDeniedError";
  }
}

/** A cliente cancela o próprio horário: marca como cancelado e libera o horário, juntos. */
export async function cancelByClient(db: Firestore, p: { date: string; id: string; token: string }) {
  const batch = writeBatch(db);
  batch.update(doc(db, COL.agendamentos, p.id), {
    status: "cancelado",
    canceladoPor: "cliente",
    cancelToken: p.token,
    canceladoEm: serverTimestamp(),
  });
  batch.update(doc(db, COL.slots, p.date), { [`ocupado.${p.id}`]: deleteField() });
  try {
    await batch.commit();
  } catch (e) {
    if ((e as { code?: string }).code === "permission-denied" || (e as { code?: string }).code === "not-found") throw new CancelDeniedError();
    throw e;
  }
}

async function bookOnlineOnce(db: Firestore, base: AppData, input: BookingInput): Promise<Appointment> {
  const cancelToken = randomToken();
  const cancelHash = await sha256Hex(cancelToken);
  const duration = input.services.reduce((a, s) => a + s.duration, 0);
  const total = input.services.reduce((a, s) => a + s.price, 0);
  const ini = toMinutes(input.start);
  const fim = ini + duration;
  const dayRef = doc(db, COL.slots, input.date);
  const aptRef = doc(collection(db, COL.agendamentos));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(dayRef);
    const ocupado = ((snap.exists() ? snap.data().ocupado : null) ?? {}) as DayOccupancy;
    const fresh: AppData = { ...base, ...occupancyToBusy({ [input.date]: ocupado }) };
    if (!availableSlots(fresh, input.date, duration).includes(input.start)) throw new SlotTakenError();

    tx.set(aptRef, {
      data: input.date,
      inicio: ini,
      fim,
      servicos: input.services.map((s) => ({ id: s.id, nome: s.name, preco: s.price, duracaoMin: s.duration })),
      total,
      nome: input.clientName,
      whatsapp: input.phone,
      status: "confirmado",
      origem: "online",
      criadoEm: serverTimestamp(),
      cancelHash,
    });
    tx.set(dayRef, { ocupado: { [aptRef.id]: { ini, fim, tipo: "agendamento" } } }, { merge: true });
  });

  return {
    id: aptRef.id,
    date: input.date,
    start: input.start,
    duration,
    serviceIds: input.services.map((s) => s.id),
    serviceNames: input.services.map((s) => s.name),
    price: total,
    clientName: input.clientName,
    phone: input.phone,
    status: "confirmado",
    source: "online",
    createdAt: Date.now(),
    cancelToken,
  };
}

/* ---------------- Painel (só a admin) ---------------- */

export const saveStudio = (db: Firestore, s: Studio) => setDoc(doc(db, COL.config, "estudio"), studioToDb(s));
export const saveSchedule = (db: Firestore, s: Schedule) => setDoc(doc(db, COL.config, "agenda"), scheduleToDb(s));
export const saveService = (db: Firestore, s: Service) => setDoc(doc(db, COL.servicos, s.id), serviceToDb(s));
export const deleteService = (db: Firestore, id: string) => deleteDoc(doc(db, COL.servicos, id));

const entryFor = (a: Pick<Appointment, "start" | "duration">): SlotEntry => {
  const ini = toMinutes(a.start);
  return { ini, fim: ini + a.duration, tipo: "agendamento" };
};

/** Encaixe feito pela profissional (pode sobrepor outro horário, se ela quiser). */
export async function addAppointmentAdmin(db: Firestore, a: Omit<Appointment, "id" | "createdAt">) {
  const ref = doc(collection(db, COL.agendamentos));
  const e = entryFor(a);
  const batch = writeBatch(db);
  batch.set(ref, {
    data: a.date,
    inicio: e.ini,
    fim: e.fim,
    servicos: a.serviceIds.map((id, i) => ({ id, nome: a.serviceNames[i] ?? "" })),
    total: a.price,
    nome: a.clientName,
    whatsapp: a.phone,
    status: a.status,
    origem: a.source,
    criadoEm: serverTimestamp(),
  });
  if (a.status !== "cancelado") batch.set(doc(db, COL.slots, a.date), { ocupado: { [ref.id]: e } }, { merge: true });
  await batch.commit();
  return ref.id;
}

/** Muda o status. Cancelar libera o horário na hora; reativar ocupa de novo. */
export async function setAppointmentStatus(db: Firestore, a: Appointment, status: AppointmentStatus) {
  const batch = writeBatch(db);
  batch.update(doc(db, COL.agendamentos, a.id), { status, canceladoPor: status === "cancelado" ? "profissional" : deleteField() });
  batch.set(doc(db, COL.slots, a.date), { ocupado: { [a.id]: status === "cancelado" ? deleteField() : entryFor(a) } }, { merge: true });
  await batch.commit();
}

export async function addBlock(db: Firestore, b: Omit<Block, "id">) {
  const ref = doc(collection(db, COL.bloqueios));
  const ini = b.allDay ? 0 : toMinutes(b.start ?? "00:00");
  const fim = b.allDay ? 24 * 60 : toMinutes(b.end ?? "23:59");
  const batch = writeBatch(db);
  batch.set(ref, { data: b.date, diaInteiro: b.allDay, inicio: ini, fim, motivo: b.reason });
  batch.set(doc(db, COL.slots, b.date), { ocupado: { [ref.id]: { ini, fim, tipo: "bloqueio" } } }, { merge: true });
  await batch.commit();
}

export async function removeBlock(db: Firestore, b: Block) {
  const batch = writeBatch(db);
  batch.delete(doc(db, COL.bloqueios, b.id));
  batch.set(doc(db, COL.slots, b.date), { ocupado: { [b.id]: deleteField() } }, { merge: true });
  await batch.commit();
}

/* ---------------- Configuração inicial ---------------- */

/** Passo 1: a conta logada vira a dona do painel (só funciona se ninguém fez isso antes). */
export const claimAdmin = (db: Firestore, uid: string, email: string | null) =>
  setDoc(doc(db, COL.config, "admin"), { uid, email: email ?? "", criadoEm: serverTimestamp() });

/** Passo 2: grava estúdio, horários e serviços iniciais. */
export async function writeInitialData(db: Firestore, studio: Studio, schedule: Schedule, services: Omit<Service, "id">[]) {
  const batch = writeBatch(db);
  batch.set(doc(db, COL.config, "agenda"), scheduleToDb(schedule));
  for (const s of services) batch.set(doc(collection(db, COL.servicos)), serviceToDb({ ...s, id: "" }));
  // Por último: a existência de config/estudio é o sinal de "sistema configurado"
  batch.set(doc(db, COL.config, "estudio"), studioToDb(studio));
  await batch.commit();
}
