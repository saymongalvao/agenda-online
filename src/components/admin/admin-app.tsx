"use client";

import { signOut } from "firebase/auth";
import { ShieldAlert, WifiOff, Wrench } from "lucide-react";
import { firebase, firebaseConfigured } from "@/lib/firebase";
import { DEFAULT_STUDIO } from "@/lib/defaults";
import { AppStoreProvider, useApp } from "@/lib/store";
import { AppShell, CenterMessage } from "../app-shell";
import { ProApp } from "../pro/pro-app";
import { Toaster } from "../toaster";
import { Button } from "../ui/button";
import { LoginScreen, useAdminAccess, useAuthUser } from "./auth";

/** /admin — login + painel. */
export function AdminApp() {
  const user = useAuthUser();
  const access = useAdminAccess(user);

  if (!firebaseConfigured) {
    return (
      <AppShell accent={DEFAULT_STUDIO.accent}>
        <CenterMessage title="Firebase não configurado">Preencha o arquivo .env.production.local (veja README.md).</CenterMessage>
      </AppShell>
    );
  }

  if (user && access === "admin") {
    return (
      <AppStoreProvider mode="admin">
        <AdminScreen />
      </AppStoreProvider>
    );
  }

  let body: React.ReactNode;
  if (user === undefined || (user && access === "checking")) body = <CenterMessage />;
  else if (!user) body = <LoginScreen />;
  else if (access === "needs-setup")
    body = (
      <CenterMessage icon={<Wrench className="size-9 text-brand" strokeWidth={1.5} />} title="Falta a configuração inicial">
        <p>O painel ainda não foi configurado.</p>
        <Button asChild className="mt-5">
          <a href="/admin/setup">Configurar agora</a>
        </Button>
      </CenterMessage>
    );
  else if (access === "offline")
    body = (
      <CenterMessage icon={<WifiOff className="size-9 text-muted-ink" strokeWidth={1.5} />} title="Sem conexão">
        <p>Confira a internet e recarregue a página.</p>
      </CenterMessage>
    );
  else
    body = (
      <CenterMessage icon={<ShieldAlert className="size-9 text-[#A23B2C]" strokeWidth={1.5} />} title="Sem acesso">
        <p>Esta conta ({user.email}) não tem acesso a este painel.</p>
        <Button variant="outline" className="mt-5" onClick={() => signOut(firebase().auth)}>
          Entrar com outra conta
        </Button>
      </CenterMessage>
    );

  return (
    <AppShell accent={DEFAULT_STUDIO.accent}>
      <div className="relative min-h-0 flex-1">{body}</div>
    </AppShell>
  );
}

function AdminScreen() {
  const { data, ready, loadError } = useApp();
  return (
    <AppShell accent={data.studio.accent}>
      <div className="relative min-h-0 flex-1">
        {loadError && !ready ? (
          <CenterMessage icon={<WifiOff className="size-9 text-muted-ink" strokeWidth={1.5} />} title="Sem conexão">
            <p>Confira a internet e recarregue a página.</p>
          </CenterMessage>
        ) : !ready ? (
          <CenterMessage />
        ) : (
          <ProApp />
        )}
      </div>
      <Toaster />
    </AppShell>
  );
}
