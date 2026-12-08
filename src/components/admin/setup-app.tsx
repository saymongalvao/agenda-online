"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { CircleCheck, LoaderCircle, ShieldAlert } from "lucide-react";
import { firebase, firebaseConfigured } from "@/lib/firebase";
import { claimAdmin, COL, writeInitialData } from "@/lib/db";
import { DEFAULT_SCHEDULE, DEFAULT_SERVICES, DEFAULT_STUDIO } from "@/lib/defaults";
import { maskPhone, onlyDigits } from "@/lib/utils";
import { AppShell, CenterMessage } from "../app-shell";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { LoginScreen, useAuthUser } from "./auth";

type Phase = "checking" | "form" | "done-before" | "saving" | "finished" | "taken" | "error";

/**
 * /admin/setup — usada uma única vez, logo depois do primeiro deploy.
 * A conta logada vira a dona do painel e o banco recebe os dados iniciais.
 * Depois disso, as regras do Firestore impedem que qualquer outra conta faça o mesmo.
 */
export function SetupApp() {
  const user = useAuthUser();
  const [phase, setPhase] = useState<Phase>("checking");
  const [form, setForm] = useState({ name: "", professional: "", whatsapp: "", neighborhood: "", address: "", instagram: "" });
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!user) return;
    getDoc(doc(firebase().db, COL.config, "estudio"))
      .then((s) => setPhase(s.exists() ? "done-before" : "form"))
      .catch(() => setPhase("error"));
  }, [user]);

  const errors = {
    name: form.name.trim().length < 2 ? "Digite o nome do estúdio" : null,
    professional: form.professional.trim().length < 2 ? "Digite seu nome" : null,
    whatsapp: onlyDigits(form.whatsapp).length < 10 ? "WhatsApp com DDD, ex: (75) 99999-9999" : null,
  };
  const valid = !errors.name && !errors.professional && !errors.whatsapp;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid || !user) return;
    setPhase("saving");
    const { db } = firebase();
    try {
      // 1) Vira a dona do painel (se ainda não for)
      let isOwner = false;
      try {
        const admin = await getDoc(doc(db, COL.config, "admin"));
        isOwner = admin.exists() && admin.data().uid === user.uid;
      } catch {
        /* leitura negada: ainda não é a dona */
      }
      if (!isOwner) {
        try {
          await claimAdmin(db, user.uid, user.email);
        } catch {
          return setPhase("taken");
        }
      }
      // 2) Dados iniciais
      await writeInitialData(
        db,
        {
          ...DEFAULT_STUDIO,
          name: form.name.trim(),
          professional: form.professional.trim(),
          whatsapp: onlyDigits(form.whatsapp),
          neighborhood: form.neighborhood.trim(),
          address: form.address.trim(),
          instagram: form.instagram.replace(/[@\s]/g, "").toLowerCase(),
        },
        DEFAULT_SCHEDULE,
        DEFAULT_SERVICES
      );
      setPhase("finished");
    } catch (err) {
      console.error(err);
      setPhase("error");
    }
  };

  let body: React.ReactNode;
  if (!firebaseConfigured) body = <CenterMessage title="Firebase não configurado">Preencha o arquivo .env.production.local.</CenterMessage>;
  else if (user === undefined) body = <CenterMessage />;
  else if (!user) body = <LoginScreen title="Configuração inicial" subtitle="Entre com a conta criada para a profissional no Firebase." />;
  else if (phase === "checking") body = <CenterMessage />;
  else if (phase === "done-before" || phase === "finished")
    body = (
      <CenterMessage icon={<CircleCheck className="size-10 text-[#3F6E46]" strokeWidth={1.5} />} title={phase === "finished" ? "Tudo pronto!" : "Já configurado"}>
        <p>{phase === "finished" ? "O painel foi criado. Agora ajuste serviços, preços e horários." : "Este sistema já foi configurado."}</p>
        <Button asChild className="mt-5">
          <a href="/admin">Abrir o painel</a>
        </Button>
      </CenterMessage>
    );
  else if (phase === "taken")
    body = (
      <CenterMessage icon={<ShieldAlert className="size-9 text-[#A23B2C]" strokeWidth={1.5} />} title="Painel já tem dona">
        <p>Outra conta já foi registrada como dona deste painel. Entre com ela.</p>
      </CenterMessage>
    );
  else if (phase === "error")
    body = (
      <CenterMessage icon={<ShieldAlert className="size-9 text-[#A23B2C]" strokeWidth={1.5} />} title="Algo deu errado">
        <p>Confira a internet e se as regras do Firestore foram publicadas (firebase deploy). Depois recarregue a página.</p>
      </CenterMessage>
    );
  else
    body = (
      <form onSubmit={submit} className="scroll-area h-full overflow-y-auto px-6 pb-10 pt-8" noValidate>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-ink">Configuração inicial</p>
        <h1 className="font-display mt-2 text-[28px] leading-tight text-ink">Dados do estúdio</h1>
        <p className="mt-1.5 text-[14px] text-muted-ink">
          Tudo pode ser mudado depois no painel. Serviços e horários começam com um exemplo para você ajustar.
        </p>
        <p className="mt-3 rounded-2xl bg-brand-soft px-4 py-3 text-[13px] text-brand-ink">
          A conta <strong>{user.email}</strong> será a dona do painel.
        </p>

        <div className="mt-6 space-y-5">
          <Field id="s-name" label="Nome do estúdio" error={touched ? errors.name : null}>
            <Input id="s-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex: Ana Souza | Designer de sobrancelhas" />
          </Field>
          <Field id="s-pro" label="Nome da profissional" error={touched ? errors.professional : null}>
            <Input id="s-pro" value={form.professional} onChange={(e) => set({ professional: e.target.value })} autoCapitalize="words" />
          </Field>
          <Field id="s-wa" label="WhatsApp (recebe as confirmações)" error={touched ? errors.whatsapp : null}>
            <Input id="s-wa" type="tel" inputMode="numeric" value={form.whatsapp} onChange={(e) => set({ whatsapp: maskPhone(e.target.value) })} placeholder="(75) 99999-9999" className="tabular" />
          </Field>
          <Field id="s-bairro" label="Bairro (opcional)">
            <Input id="s-bairro" value={form.neighborhood} onChange={(e) => set({ neighborhood: e.target.value })} />
          </Field>
          <Field id="s-end" label="Endereço (opcional)">
            <Input id="s-end" value={form.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          <Field id="s-ig" label="Instagram (opcional)">
            <Input id="s-ig" value={form.instagram} onChange={(e) => set({ instagram: e.target.value })} placeholder="@seuperfil" autoCapitalize="none" />
          </Field>
        </div>

        <Button type="submit" className="mt-8 h-[52px] w-full" disabled={phase === "saving"}>
          {phase === "saving" ? <LoaderCircle className="animate-spin" /> : "Criar painel"}
        </Button>
      </form>
    );

  return (
    <AppShell accent={DEFAULT_STUDIO.accent}>
      <div className="relative min-h-0 flex-1">{body}</div>
    </AppShell>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string | null; children: React.ReactNode }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="mt-1.5 pl-1 text-[12.5px] font-medium text-[#B1452F]">{error}</p>}
    </div>
  );
}
