"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { firebase } from "@/lib/firebase";
import { COL } from "@/lib/db";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/** Usuária logada: undefined = ainda verificando, null = deslogada. */
export function useAuthUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(firebase().auth, setUser), []);
  return user;
}

export type AccessState = "checking" | "needs-setup" | "admin" | "denied" | "offline";

/**
 * Confere se a conta logada é a dona do painel.
 * As regras só deixam ler config/admin quem é a admin; para as demais, a leitura é negada.
 */
export function useAdminAccess(user: User | null | undefined): AccessState {
  const [state, setState] = useState<AccessState>("checking");
  useEffect(() => {
    if (!user) return;
    let alive = true;
    setState("checking");
    (async () => {
      const { db } = firebase();
      try {
        const studio = await getDoc(doc(db, COL.config, "estudio"));
        if (!studio.exists()) return alive && setState("needs-setup");
        const admin = await getDoc(doc(db, COL.config, "admin"));
        if (alive) setState(admin.exists() && admin.data().uid === user.uid ? "admin" : "denied");
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (alive) setState(code === "permission-denied" ? "denied" : "offline");
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);
  return state;
}

const AUTH_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/user-not-found": "E-mail ou senha incorretos.",
  "auth/invalid-email": "Esse e-mail não parece certo.",
  "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos e tente de novo.",
  "auth/network-request-failed": "Sem conexão. Confira a internet.",
  "auth/user-disabled": "Esta conta foi desativada.",
};

export function LoginScreen({ title = "Painel da profissional", subtitle = "Entre com o e-mail e a senha do painel." }: { title?: string; subtitle?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(firebase().auth, email.trim(), password);
    } catch (err) {
      setError(AUTH_ERRORS[(err as { code?: string }).code ?? ""] ?? "Não foi possível entrar. Tente de novo.");
      setBusy(false);
    }
  };

  const reset = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) return setError("Digite seu e-mail acima e toque de novo em “Esqueci a senha”.");
    try {
      await sendPasswordResetEmail(firebase().auth, email.trim());
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/invalid-email" || code === "auth/network-request-failed") return setError(AUTH_ERRORS[code]);
    }
    // Mesmo aviso sempre, para não revelar quais e-mails têm conta
    setInfo("Se esse e-mail tiver acesso, você vai receber um link para criar uma senha nova. Confira também o spam.");
  };

  return (
    <form onSubmit={submit} className="scroll-area flex h-full flex-col justify-center overflow-y-auto px-6 py-10" noValidate>
      <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
        <LockKeyhole className="size-6" strokeWidth={1.7} />
      </span>
      <h1 className="font-display mt-5 text-[30px] leading-tight text-ink">{title}</h1>
      <p className="mt-1.5 text-[14.5px] text-muted-ink">{subtitle}</p>

      <div className="mt-8 space-y-5">
        <div>
          <Label htmlFor="login-email">E-mail</Label>
          <Input id="login-email" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="login-pass">Senha</Label>
          <Input id="login-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>

      {error && <p className="mt-4 rounded-2xl bg-[#FBECE9] px-4 py-3 text-[13.5px] font-medium text-[#A23B2C]">{error}</p>}
      {info && <p className="mt-4 rounded-2xl bg-brand-soft px-4 py-3 text-[13.5px] text-brand-ink">{info}</p>}

      <Button type="submit" className="mt-6 h-[52px] w-full" disabled={busy || !email || !password}>
        {busy ? <LoaderCircle className="animate-spin" /> : "Entrar"}
      </Button>
      <button type="button" onClick={reset} className="mt-3 h-11 text-[14px] font-semibold text-brand-ink">
        Esqueci a senha
      </button>
    </form>
  );
}
