/**
 * Testes de ponta a ponta das regras do Firestore + lógica de agendamento.
 * Rodam contra os emuladores locais (nada toca o banco real):
 *
 *   npm test
 *
 * Simulam três pessoas: a cliente (sem login), a profissional (admin) e uma intrusa
 * (conta criada pela API, sem ser a dona do painel).
 */
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import * as dbx from "../src/lib/db";
import { DEFAULT_SCHEDULE, DEFAULT_SERVICES, DEFAULT_STUDIO } from "../src/lib/defaults";
import { holidayOn } from "../src/lib/holidays";
import type { AppData, Service } from "../src/lib/types";
import { addDaysISO, parseISODate, todayISO } from "../src/lib/utils";

const PROJECT = "demo-agenda";
const apps: FirebaseApp[] = [];
const dbs: Firestore[] = [];

function client(name: string) {
  const app = initializeApp({ apiKey: "demo-api-key", projectId: PROJECT, authDomain: `${PROJECT}.firebaseapp.com` }, name);
  const db = initializeFirestore(app, {});
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  apps.push(app);
  dbs.push(db);
  return { app, db, auth };
}

async function resetEmulators() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
}

async function denied(p: Promise<unknown>, what: string) {
  await assert.rejects(p, (e: { code?: string }) => {
    assert.equal(e.code, "permission-denied", `${what}: esperava permission-denied, veio ${e.code}`);
    return true;
  });
}

/** Próximo dia útil (seg–sex, sem feriado oficial), a pelo menos `min` dias de hoje. */
function nextWorkday(min = 2) {
  for (let i = min; i < 60; i++) {
    const iso = addDaysISO(todayISO(), i);
    const wd = parseISODate(iso).getDay();
    const h = holidayOn(iso);
    if (wd >= 1 && wd <= 5 && !(h && !h.optional)) return iso;
  }
  throw new Error("sem dia útil");
}

const cliente = client("cliente");
const cliente2 = client("cliente2");
const admin = client("admin");
const intrusa = client("intrusa");

let services: Service[] = [];
let base: AppData;
const design = () => services.find((s) => s.name === "Design Personalizado")!;

async function setupStudio() {
  const cred = await createUserWithEmailAndPassword(admin.auth, "dona@teste.com", "senha-forte-123");
  await dbx.claimAdmin(admin.db, cred.user.uid, cred.user.email);
  await dbx.writeInitialData(admin.db, { ...DEFAULT_STUDIO, name: "Estúdio Teste", whatsapp: "75999990000" }, DEFAULT_SCHEDULE, DEFAULT_SERVICES);
  const snap = await getDocs(collection(cliente.db, dbx.COL.servicos));
  services = dbx.sortServices(snap.docs.map((d) => dbx.serviceFromDb(d.id, d.data())));
  base = { studio: DEFAULT_STUDIO, schedule: DEFAULT_SCHEDULE, services, appointments: [], blocks: [] };
}

const booking = (date: string, start: string, s: Service[] = [design()]) => ({
  date,
  start,
  services: s,
  clientName: "Maria Cliente",
  phone: "75988887777",
});

/** Monta um agendamento "na mão", como faria alguém tentando burlar o app. */
function rawApt(date: string, ini: number, fim: number, extra: Record<string, unknown> = {}) {
  return {
    data: date,
    inicio: ini,
    fim,
    servicos: [{ id: "x", nome: "Design", preco: 55, duracaoMin: fim - ini }],
    total: 55,
    nome: "Fulana Teste",
    whatsapp: "75988887777",
    status: "confirmado",
    origem: "online",
    criadoEm: serverTimestamp(),
    cancelHash: "0".repeat(64),
    ...extra,
  };
}

before(async () => {
  await resetEmulators();
});

after(async () => {
  await Promise.all(dbs.map((d) => terminate(d)));
  await Promise.all(apps.map((a) => deleteApp(a)));
});

describe("configuração inicial", () => {
  beforeEach(resetEmulators);

  test("a primeira conta vira dona; uma segunda conta não consegue tomar o painel", async () => {
    await setupStudio();
    const outra = await createUserWithEmailAndPassword(intrusa.auth, "intrusa@teste.com", "senha-123456");
    await denied(dbx.claimAdmin(intrusa.db, outra.user.uid, outra.user.email), "intrusa tomando config/admin");
    await denied(setDoc(doc(intrusa.db, "config/admin"), { uid: outra.user.uid, email: "", criadoEm: serverTimestamp() }), "sobrescrever admin");
    await denied(dbx.saveStudio(intrusa.db, { ...DEFAULT_STUDIO, name: "Hackeado" }), "intrusa editando estúdio");
    await denied(dbx.saveService(intrusa.db, { ...design(), price: 1 }), "intrusa mudando preço");
    await denied(getDocs(collection(intrusa.db, dbx.COL.agendamentos)), "intrusa lendo agendamentos");
    await signOut(intrusa.auth);
  });

  test("ninguém lê config/admin além da dona", async () => {
    await setupStudio();
    await denied(getDoc(doc(cliente.db, "config/admin")), "visitante lendo config/admin");
    const ok = await getDoc(doc(admin.db, "config/admin"));
    assert.equal(ok.exists(), true);
  });
});

describe("agendamento online", () => {
  beforeEach(async () => {
    await resetEmulators();
    await setupStudio();
  });

  test("cliente sem login agenda; o horário aparece ocupado sem dados pessoais", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));

    const slot = await getDoc(doc(cliente.db, dbx.COL.slots, day));
    assert.deepEqual(slot.data()?.ocupado[apt.id], { ini: 600, fim: 640, tipo: "agendamento" });
    assert.equal(JSON.stringify(slot.data()).includes("Maria"), false, "slots_ocupados não pode ter o nome");

    const full = await getDoc(doc(admin.db, dbx.COL.agendamentos, apt.id));
    assert.equal(full.data()?.nome, "Maria Cliente");
    assert.equal(full.data()?.whatsapp, "75988887777");
    await denied(getDoc(doc(cliente.db, dbx.COL.agendamentos, apt.id)), "cliente lendo agendamento");
    await denied(getDocs(collection(cliente.db, dbx.COL.agendamentos)), "cliente listando agendamentos");
  });

  test("o mesmo horário não pode ser reservado duas vezes", async () => {
    const day = nextWorkday();
    await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    await assert.rejects(dbx.bookOnline(cliente2.db, base, booking(day, "10:00")), dbx.SlotTakenError);
    // Sobreposição respeitando o intervalo de 10 min (10:00–10:40 + 10 min)
    await assert.rejects(dbx.bookOnline(cliente2.db, base, booking(day, "10:30")), dbx.SlotTakenError);
    await dbx.bookOnline(cliente2.db, base, booking(day, "11:00"));
  });

  test("duas clientes confirmando ao mesmo tempo: só uma consegue", async () => {
    const day = nextWorkday(3);
    const results = await Promise.allSettled([
      dbx.bookOnline(cliente.db, base, booking(day, "14:00")),
      dbx.bookOnline(cliente2.db, base, booking(day, "14:00")),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const fail = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    assert.equal(ok.length, 1, "exatamente uma reserva deve passar");
    assert.ok(fail[0].reason instanceof dbx.SlotTakenError, `a outra deve ser recusada por conflito (veio ${fail[0].reason})`);
    const slot = await getDoc(doc(cliente.db, dbx.COL.slots, day));
    assert.equal(Object.keys(slot.data()?.ocupado ?? {}).length, 1);
  });

  test("bloqueio do dia inteiro impede agendamento e não expõe o motivo", async () => {
    const day = nextWorkday();
    await dbx.addBlock(admin.db, { date: day, allDay: true, reason: "Consulta médica" });
    const slot = await getDoc(doc(cliente.db, dbx.COL.slots, day));
    assert.equal(JSON.stringify(slot.data()).includes("Consulta"), false);
    const busy = dbx.occupancyToBusy({ [day]: slot.data()?.ocupado });
    await assert.rejects(dbx.bookOnline(cliente.db, { ...base, ...busy }, booking(day, "10:00")), dbx.SlotTakenError);
    await denied(getDocs(collection(cliente.db, dbx.COL.bloqueios)), "cliente lendo bloqueios");
  });

  test("cancelar libera o horário para outra cliente", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "15:00"));
    await dbx.setAppointmentStatus(admin.db, apt, "cancelado");
    const slot = await getDoc(doc(cliente.db, dbx.COL.slots, day));
    assert.equal(apt.id in (slot.data()?.ocupado ?? {}), false);
    await dbx.bookOnline(cliente2.db, base, booking(day, "15:00"));
  });
});

describe("cancelamento pela cliente (link)", () => {
  beforeEach(async () => {
    await resetEmulators();
    await setupStudio();
  });

  test("com o link certo, cancela de outro aparelho e libera o horário", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    assert.match(apt.cancelToken ?? "", /^[0-9a-f]{32}$/);
    await dbx.cancelByClient(cliente2.db, { date: day, id: apt.id, token: apt.cancelToken! });

    const full = (await getDoc(doc(admin.db, dbx.COL.agendamentos, apt.id))).data();
    assert.equal(full?.status, "cancelado");
    assert.equal(full?.canceladoPor, "cliente");
    const slot = await getDoc(doc(cliente.db, dbx.COL.slots, day));
    assert.equal(apt.id in (slot.data()?.ocupado ?? {}), false);
    await dbx.bookOnline(cliente2.db, base, booking(day, "10:00"));
    // Cancelar de novo não faz nada (já está cancelado)
    await assert.rejects(dbx.cancelByClient(cliente.db, { date: day, id: apt.id, token: apt.cancelToken! }), dbx.CancelDeniedError);
  });

  test("chave errada não cancela", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    await assert.rejects(dbx.cancelByClient(cliente2.db, { date: day, id: apt.id, token: "f".repeat(32) }), dbx.CancelDeniedError);
    const full = (await getDoc(doc(admin.db, dbx.COL.agendamentos, apt.id))).data();
    assert.equal(full?.status, "confirmado");
  });

  test("não dá para cancelar sem liberar o horário, nem liberar sem cancelar, nem mudar outros dados", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    const t = apt.cancelToken!;
    const fields = { status: "cancelado", canceladoPor: "cliente", cancelToken: t, canceladoEm: serverTimestamp() };
    await denied(updateDoc(doc(cliente2.db, dbx.COL.agendamentos, apt.id), fields), "cancelar sem liberar o slot");
    await denied(updateDoc(doc(cliente2.db, dbx.COL.slots, day), { [`ocupado.${apt.id}`]: deleteField() }), "liberar slot sem cancelar");
    const b = writeBatch(cliente2.db);
    b.update(doc(cliente2.db, dbx.COL.agendamentos, apt.id), { ...fields, nome: "Outra Pessoa" });
    b.update(doc(cliente2.db, dbx.COL.slots, day), { [`ocupado.${apt.id}`]: deleteField() });
    await denied(b.commit(), "mudar o nome junto com o cancelamento");
  });

  test("fora do prazo definido no painel, só falando com a profissional", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    await dbx.saveSchedule(admin.db, { ...DEFAULT_SCHEDULE, cancelHours: 24 * 90 });
    await assert.rejects(dbx.cancelByClient(cliente2.db, { date: day, id: apt.id, token: apt.cancelToken! }), dbx.CancelDeniedError);
  });

  test("quando a profissional cancela, fica registrado que foi ela", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    await dbx.setAppointmentStatus(admin.db, apt, "cancelado");
    assert.equal((await getDoc(doc(admin.db, dbx.COL.agendamentos, apt.id))).data()?.canceladoPor, "profissional");
    await dbx.setAppointmentStatus(admin.db, apt, "confirmado");
    const back = (await getDoc(doc(admin.db, dbx.COL.agendamentos, apt.id))).data();
    assert.equal(back?.status, "confirmado");
    assert.equal("canceladoPor" in (back ?? {}), false);
  });
});

describe("tentativas de burlar o app (gravação direta)", () => {
  beforeEach(async () => {
    await resetEmulators();
    await setupStudio();
  });

  test("marcar horário em slots_ocupados sem agendamento", async () => {
    const day = nextWorkday();
    await denied(setDoc(doc(cliente.db, dbx.COL.slots, day), { ocupado: { falso: { ini: 0, fim: 1440, tipo: "agendamento" } } }), "slot sem agendamento");
    await denied(setDoc(doc(cliente.db, dbx.COL.slots, day), { ocupado: { falso: { ini: 0, fim: 1440, tipo: "bloqueio" } } }), "bloqueio falso");
  });

  test("criar agendamento sem ocupar o horário", async () => {
    const day = nextWorkday();
    await denied(setDoc(doc(cliente.db, dbx.COL.agendamentos, "x1"), rawApt(day, 600, 640)), "agendamento sem slot");
  });

  test("alterar ou apagar o horário de outra cliente", async () => {
    const day = nextWorkday();
    const apt = await dbx.bookOnline(cliente.db, base, booking(day, "10:00"));
    await denied(updateDoc(doc(cliente2.db, dbx.COL.slots, day), { [`ocupado.${apt.id}.ini`]: 0 }), "mudar slot alheio");
    await denied(updateDoc(doc(cliente2.db, dbx.COL.slots, day), { [`ocupado.${apt.id}`]: deleteField() }), "apagar slot alheio");
    await denied(updateDoc(doc(cliente2.db, dbx.COL.agendamentos, apt.id), { status: "cancelado" }), "cancelar agendamento alheio");
  });

  test("dados inválidos são recusados", async () => {
    const day = nextWorkday();
    const tryApt = (data: Record<string, unknown>, date = day) => {
      const ref = doc(collection(cliente.db, dbx.COL.agendamentos));
      const b = writeBatch(cliente.db);
      b.set(ref, data);
      b.set(doc(cliente.db, dbx.COL.slots, date), { ocupado: { [ref.id]: { ini: data.inicio, fim: data.fim, tipo: "agendamento" } } }, { merge: true });
      return b.commit();
    };
    // Sanidade: a mesma gravação com dados corretos passa
    await tryApt(rawApt(day, 900, 940));
    await denied(tryApt(rawApt(day, 600, 640, { whatsapp: "123" })), "telefone inválido");
    await denied(tryApt(rawApt(day, 600, 640, { nome: "" })), "nome vazio");
    await denied(tryApt(rawApt(day, 600, 640, { status: "concluido" })), "status inicial errado");
    await denied(tryApt(rawApt(day, 600, 640, { origem: "encaixe" })), "fingir encaixe");
    await denied(tryApt(rawApt(day, 600, 640, { extra: "x" })), "campo a mais");
    const past = addDaysISO(todayISO(), -3);
    await denied(tryApt(rawApt(past, 600, 640), past), "data no passado");
    const far = addDaysISO(todayISO(), DEFAULT_SCHEDULE.maxDaysAhead + 10);
    await denied(tryApt(rawApt(far, 600, 640), far), "além da janela de dias");
  });
});
