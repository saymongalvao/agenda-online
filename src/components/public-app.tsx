"use client";

import { useEffect } from "react";
import { CalendarClock, WifiOff } from "lucide-react";
import { splitStudioName } from "@/lib/utils";
import { AppStoreProvider, useApp } from "@/lib/store";
import { firebaseConfigured } from "@/lib/firebase";
import { DEFAULT_STUDIO } from "@/lib/defaults";
import { AppShell, CenterMessage } from "./app-shell";
import { ClientApp } from "./client/client-app";
import { Toaster } from "./toaster";

/** Link público de agendamento (sem login). */
export function PublicApp() {
  if (!firebaseConfigured) {
    return (
      <AppShell accent={DEFAULT_STUDIO.accent}>
        <CenterMessage title="Firebase não configurado">Preencha o arquivo .env.production.local (veja README.md).</CenterMessage>
      </AppShell>
    );
  }
  return (
    <AppStoreProvider mode="public">
      <PublicScreen />
    </AppStoreProvider>
  );
}

function PublicScreen() {
  const { data, ready, needsSetup, loadError } = useApp();
  // Título da aba e do atalho com o nome do estúdio
  const studioName = splitStudioName(data.studio.name).main;
  useEffect(() => {
    if (studioName) document.title = `${studioName} · Agendamento online`;
  }, [studioName]);
  let body: React.ReactNode;
  if (loadError && !ready) {
    body = (
      <CenterMessage icon={<WifiOff className="size-9 text-muted-ink" strokeWidth={1.5} />} title="Sem conexão">
        Não conseguimos carregar a agenda. Confira a internet e recarregue a página.
      </CenterMessage>
    );
  } else if (!ready) {
    body = <CenterMessage />;
  } else if (needsSetup) {
    body = (
      <CenterMessage icon={<CalendarClock className="size-9 text-brand" strokeWidth={1.5} />} title="Agenda em configuração">
        Em breve os horários estarão disponíveis por aqui.
      </CenterMessage>
    );
  } else {
    body = <ClientApp />;
  }

  return (
    <AppShell accent={data.studio.accent}>
      <div className="relative min-h-0 flex-1">{body}</div>
      <Toaster />
    </AppShell>
  );
}
