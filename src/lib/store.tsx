"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, documentId, onSnapshot, query, where } from "firebase/firestore";
import type { AppData, Appointment, Block, Schedule, Service, Studio } from "./types";
import { DEFAULT_SCHEDULE, DEFAULT_STUDIO } from "./defaults";
import { firebase } from "./firebase";
import * as dbx from "./db";
import { addDaysISO, relativeDayLabel, todayISO } from "./utils";

/**
 * "public": link da cliente — lê só o que é público (estúdio, agenda, serviços e horários ocupados).
 * "admin": painel — lê agendamentos e bloqueios completos (as regras só permitem para a dona).
 */
export type StoreMode = "public" | "admin";

interface Toast {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
}

interface StoreValue {
  mode: StoreMode;
  /** Primeiro carregamento concluído. */
  ready: boolean;
  /** O banco ainda não foi configurado (falta config/estudio). */
  needsSetup: boolean;
  /** Erro ao ler do servidor (ex.: sem internet). */
  loadError: boolean;
  data: AppData;

  updateStudio: (s: Studio) => Promise<boolean>;
  updateSchedule: (updater: (s: Schedule) => Schedule) => void;
  saveService: (service: Service) => void;
  removeService: (id: string) => void;
  addAppointment: (a: Omit<Appointment, "id" | "createdAt">) => Promise<boolean>;
  setAppointmentStatus: (id: string, status: Appointment["status"]) => void;
  addBlock: (b: Omit<Block, "id">) => void;
  removeBlock: (id: string) => void;
  book: (input: dbx.BookingInput) => Promise<Appointment>;

  toast: Toast | null;
  showToast: (message: string, action?: Toast["action"]) => void;
  dismissToast: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Quantos dias para trás o painel carrega (histórico visível no calendário). */
const ADMIN_HISTORY_DAYS = 100;

export function AppStoreProvider({ mode, children }: { mode: StoreMode; children: React.ReactNode }) {
  const [studio, setStudio] = useState<Studio>(DEFAULT_STUDIO);
  const [schedule, setSchedule] = useState<Schedule>(DEFAULT_SCHEDULE);
  const [services, setServices] = useState<Service[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loaded, setLoaded] = useState({ studio: false, schedule: false, services: false, busy: false });
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  const notifyRef = useRef<(msg: string) => void>(() => {});

  const markLoaded = (k: keyof typeof loaded) => setLoaded((l) => (l[k] ? l : { ...l, [k]: true }));
  const onError = useCallback((e: unknown) => {
    console.error(e);
    setLoadError(true);
  }, []);

  // Configurações e serviços (iguais nos dois modos)
  useEffect(() => {
    const { db } = firebase();
    const unsubs = [
      onSnapshot(
        doc(db, dbx.COL.config, "estudio"),
        (s) => {
          setNeedsSetup(!s.exists());
          setStudio(dbx.studioFromDb(s.data()));
          markLoaded("studio");
        },
        onError
      ),
      onSnapshot(
        doc(db, dbx.COL.config, "agenda"),
        (s) => {
          setSchedule(dbx.scheduleFromDb(s.data()));
          markLoaded("schedule");
        },
        onError
      ),
      onSnapshot(
        collection(db, dbx.COL.servicos),
        (s) => {
          setServices(dbx.sortServices(s.docs.map((d) => dbx.serviceFromDb(d.id, d.data()))));
          markLoaded("services");
        },
        onError
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [onError]);

  // Horários ocupados: no link público, só a coleção sem dados pessoais
  const maxDays = schedule.maxDaysAhead;
  useEffect(() => {
    if (mode !== "public" || !loaded.schedule) return;
    const { db } = firebase();
    const from = todayISO();
    const to = addDaysISO(from, maxDays + 1);
    const q = query(collection(db, dbx.COL.slots), where(documentId(), ">=", from), where(documentId(), "<=", to));
    return onSnapshot(
      q,
      (s) => {
        const days: Record<string, dbx.DayOccupancy> = {};
        s.docs.forEach((d) => (days[d.id] = (d.data().ocupado ?? {}) as dbx.DayOccupancy));
        const busy = dbx.occupancyToBusy(days);
        setAppointments(busy.appointments);
        setBlocks(busy.blocks);
        markLoaded("busy");
      },
      onError
    );
  }, [mode, loaded.schedule, maxDays, onError]);

  // No painel: agendamentos e bloqueios completos, em tempo real
  useEffect(() => {
    if (mode !== "admin") return;
    const { db } = firebase();
    const from = addDaysISO(todayISO(), -ADMIN_HISTORY_DAYS);
    let gotApts = false;
    let gotBlocks = false;
    const done = () => gotApts && gotBlocks && markLoaded("busy");
    const unsubs = [
      onSnapshot(
        query(collection(db, dbx.COL.agendamentos), where("data", ">=", from)),
        (s) => {
          setAppointments(s.docs.map((d) => dbx.appointmentFromDb(d.id, d.data())));
          // Com o painel aberto, avisa na hora quando uma cliente cancela pelo link
          if (gotApts)
            for (const ch of s.docChanges()) {
              const d = ch.doc.data();
              if (ch.type === "modified" && d.status === "cancelado" && d.canceladoPor === "cliente" && !ch.doc.metadata.hasPendingWrites) {
                const a = dbx.appointmentFromDb(ch.doc.id, d);
                notifyRef.current(`${a.clientName.split(" ")[0]} cancelou ${relativeDayLabel(a.date).toLowerCase()} às ${a.start}`);
              }
            }
          gotApts = true;
          done();
        },
        onError
      ),
      onSnapshot(
        query(collection(db, dbx.COL.bloqueios), where("data", ">=", from)),
        (s) => {
          setBlocks(s.docs.map((d) => dbx.blockFromDb(d.id, d.data())));
          gotBlocks = true;
          done();
        },
        onError
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [mode, onError]);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, action?: Toast["action"]) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 5000 : 2800);
  }, []);
  notifyRef.current = (msg) => showToast(msg);

  const data = useMemo<AppData>(() => ({ studio, schedule, services, appointments, blocks }), [studio, schedule, services, appointments, blocks]);
  const dataRef = useRef(data);
  dataRef.current = data;

  const ready = loaded.studio && loaded.schedule && loaded.services && (needsSetup || loaded.busy);

  const value = useMemo<StoreValue>(() => {
    const { db } = firebase();
    // Gravações: a tela já muda na hora (cache local do Firestore); se o servidor recusar, avisa
    const run = (p: Promise<unknown>, fail = "Não foi possível salvar. Confira a internet e tente de novo.") =>
      p.then(
        () => true,
        (e) => {
          console.error(e);
          showToast(fail);
          return false;
        }
      );

    return {
      mode,
      ready,
      needsSetup,
      loadError,
      data,

      updateStudio: (s) => run(dbx.saveStudio(db, s)),
      updateSchedule: (updater) => {
        const next = updater(scheduleRef.current);
        scheduleRef.current = next;
        setSchedule(next);
        void run(dbx.saveSchedule(db, next));
      },
      saveService: (s) => void run(dbx.saveService(db, s)),
      removeService: (id) => void run(dbx.deleteService(db, id)),
      addAppointment: (a) => run(dbx.addAppointmentAdmin(db, a)),
      setAppointmentStatus: (id, status) => {
        const apt = dataRef.current.appointments.find((a) => a.id === id);
        if (apt) void run(dbx.setAppointmentStatus(db, apt, status));
      },
      addBlock: (b) => void run(dbx.addBlock(db, b)),
      removeBlock: (id) => {
        const b = dataRef.current.blocks.find((x) => x.id === id);
        if (b) void run(dbx.removeBlock(db, b));
      },
      book: (input) => dbx.bookOnline(db, dataRef.current, input),

      toast,
      showToast,
      dismissToast,
    };
  }, [mode, ready, needsSetup, loadError, data, toast, showToast, dismissToast]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useApp() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useApp precisa estar dentro de <AppStoreProvider>");
  return ctx;
}
