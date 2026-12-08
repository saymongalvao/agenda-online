"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { ArrowLeft } from "lucide-react";
import { firebase, firebaseConfigured } from "@/lib/firebase";
import { COL, studioFromDb } from "@/lib/db";
import { DEFAULT_STUDIO } from "@/lib/defaults";
import type { Studio } from "@/lib/types";
import { maskPhone, splitStudioName, whatsappLink } from "@/lib/utils";
import { AppShell } from "./app-shell";

/** Aviso de privacidade (LGPD) em linguagem simples. */
export function PrivacyPage() {
  const [studio, setStudio] = useState<Studio>(DEFAULT_STUDIO);
  useEffect(() => {
    if (!firebaseConfigured) return;
    getDoc(doc(firebase().db, COL.config, "estudio"))
      .then((s) => s.exists() && setStudio(studioFromDb(s.data())))
      .catch(() => {});
  }, []);

  const who = studio.professional || splitStudioName(studio.name).main || "a profissional responsável por esta agenda";

  return (
    <AppShell accent={studio.accent}>
      <div className="scroll-area h-full overflow-y-auto px-6 pb-12 pt-4">
        <a href="/" className="-ml-2 inline-flex h-11 items-center gap-2 rounded-full px-2 text-[14px] font-semibold text-ink">
          <ArrowLeft className="size-5" /> Voltar para a agenda
        </a>
        <h1 className="font-display mt-3 text-[28px] leading-tight text-ink">Privacidade</h1>
        <p className="mt-1 text-[13px] text-muted-ink">Como seus dados são usados neste agendamento</p>

        <div className="mt-6 space-y-5 text-[14.5px] leading-relaxed text-ink/85 [&_h2]:mb-1 [&_h2]:text-[15px] [&_h2]:font-bold [&_h2]:text-ink">
          <section>
            <h2>Quem cuida dos dados</h2>
            <p>{who}, responsável pelos atendimentos agendados por este link.</p>
          </section>
          <section>
            <h2>O que coletamos</h2>
            <p>Seu nome, seu WhatsApp, os serviços escolhidos e o dia e horário do atendimento. Não pedimos documentos, e-mail, endereço nem dados de pagamento.</p>
          </section>
          <section>
            <h2>Para quê</h2>
            <p>Só para reservar o seu horário, organizar a agenda e falar com você sobre o atendimento (confirmar, remarcar ou avisar de imprevistos).</p>
          </section>
          <section>
            <h2>Quem vê</h2>
            <p>
              Apenas a profissional, no painel protegido por senha. Outras clientes veem só que um horário está ocupado, nunca quem marcou. Os dados ficam
              guardados no Google Firebase e não são vendidos nem repassados a ninguém.
            </p>
          </section>
          <section>
            <h2>Por quanto tempo</h2>
            <p>Enquanto forem úteis para o histórico de atendimentos. Você pode pedir a exclusão a qualquer momento.</p>
          </section>
          <section>
            <h2>Neste aparelho</h2>
            <p>Para você não digitar tudo de novo, seu nome e WhatsApp ficam salvos só no seu navegador, junto com o horário marcado (para você poder cancelar por aqui). Limpar os dados do navegador apaga essa lembrança.</p>
          </section>
          <section>
            <h2>Seus direitos</h2>
            <p>
              Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode pedir para ver, corrigir ou apagar seus dados.
              {studio.whatsapp ? (
                <>
                  {" "}
                  Basta chamar no WhatsApp{" "}
                  <a className="font-semibold text-brand-ink underline underline-offset-2" href={whatsappLink(studio.whatsapp, "Olá! Quero falar sobre os meus dados do agendamento.")}>
                    {maskPhone(studio.whatsapp)}
                  </a>
                  .
                </>
              ) : (
                " Basta falar com a profissional."
              )}
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
