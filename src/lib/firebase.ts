import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

/**
 * Configuração web do Firebase. Esses valores são públicos por natureza (vão no site);
 * quem protege os dados são as regras em firestore.rules.
 * Preencha em .env.production.local (veja README.md).
 */
const config: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const useEmulator = process.env.NEXT_PUBLIC_USE_EMULATOR === "1";

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

let cached: { db: Firestore; auth: Auth } | null = null;

/** Inicializa uma vez (só no navegador). */
export function firebase() {
  if (cached) return cached;
  const app = getApps().length ? getApp() : initializeApp(config);
  const db = getFirestore(app);
  const auth = getAuth(app);
  if (useEmulator) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  // A profissional continua logada no celular até sair
  void setPersistence(auth, browserLocalPersistence);
  cached = { db, auth };
  return cached;
}
