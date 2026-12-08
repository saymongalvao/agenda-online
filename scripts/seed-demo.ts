/**
 * Preenche os emuladores locais com um estúdio fictício e alguns agendamentos.
 * Rode com os emuladores ligados (npm run dev:full) em outro terminal:
 *
 *   npm run seed:demo
 *
 * Login do painel (/admin): demo@exemplo.com / demo1234 (só existe no emulador).
 */
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, connectFirestoreEmulator, getDocs, initializeFirestore } from "firebase/firestore";
import * as dbx from "../src/lib/db";
import { DEFAULT_SCHEDULE, DEFAULT_SERVICES, DEFAULT_STUDIO } from "../src/lib/defaults";
import { holidayOn } from "../src/lib/holidays";
import { addDaysISO, parseISODate, todayISO } from "../src/lib/utils";

const PROJECT = "demo-agenda";
const EMAIL = "demo@exemplo.com";
const PASSWORD = "demo1234";

const app = initializeApp({ apiKey: "demo-api-key", projectId: PROJECT, authDomain: `${PROJECT}.firebaseapp.com` });
const db = initializeFirestore(app, {});
connectFirestoreEmulator(db, "127.0.0.1", 8080);
const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });

function nextWorkdays(count: number) {
  const days: string[] = [];
  for (let i = 1; days.length < count && i < 60; i++) {
    const iso = addDaysISO(todayISO(), i);
    const wd = parseISODate(iso).getDay();
    const h = holidayOn(iso);
    if (wd >= 1 && wd <= 5 && !(h && !h.optional)) days.push(iso);
  }
  return days;
}

async function main() {
  const cred = await createUserWithEmailAndPassword(auth, EMAIL, PASSWORD).catch(() =>
    signInWithEmailAndPassword(auth, EMAIL, PASSWORD)
  );
  await dbx.claimAdmin(db, cred.user.uid, cred.user.email);

  const studio = {
    ...DEFAULT_STUDIO,
    name: "Studio Aurora | Design de sobrancelhas",
    professional: "Ana Souza",
    whatsapp: "11900000000",
    neighborhood: "Centro",
  };
  await dbx.writeInitialData(db, studio, DEFAULT_SCHEDULE, DEFAULT_SERVICES);

  const snap = await getDocs(collection(db, dbx.COL.servicos));
  const services = dbx.sortServices(snap.docs.map((d) => dbx.serviceFromDb(d.id, d.data())));
  const base = { studio, schedule: DEFAULT_SCHEDULE, services, appointments: [], blocks: [] };

  const clientes = ["Beatriz Lima", "Camila Rocha", "Daniela Alves", "Fernanda Dias"];
  const [d1, d2] = nextWorkdays(2);
  const slots: [string, string][] = [[d1, "09:00"], [d1, "10:30"], [d1, "14:00"], [d2, "11:00"]];
  for (const [i, [date, start]] of slots.entries()) {
    await dbx.bookOnline(db, base, {
      date,
      start,
      services: [services[i % services.length]],
      clientName: clientes[i],
      phone: `1190000000${i + 1}`,
    });
  }

  console.log("Demo pronta. Painel: /admin  (demo@exemplo.com / demo1234)");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
