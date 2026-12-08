"use client";

import { createContext, useContext, useState } from "react";
import { cn, prefersDarkText } from "@/lib/utils";

const FrameContext = createContext<HTMLElement | null>(null);

/** Elemento da "tela" do app — usado como container das janelas que sobem de baixo. */
export function useFrameElement() {
  return useContext(FrameContext);
}

/**
 * No celular ocupa a tela inteira, como um app. No computador vira uma coluna
 * centralizada, do tamanho de um celular, para tudo continuar confortável de usar.
 */
export function AppShell({ accent, children, className }: { accent: string; children: React.ReactNode; className?: string }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const style = {
    "--brand": accent,
    "--on-brand": prefersDarkText(accent) ? "#2a211d" : "#ffffff",
  } as React.CSSProperties;

  return (
    <main style={style} className="stage flex min-h-dvh items-center justify-center sm:p-6">
      <FrameContext.Provider value={el}>
        <div
          ref={setEl}
          className={cn(
            "relative isolate flex h-dvh w-full flex-col overflow-hidden bg-background",
            "sm:h-[min(900px,calc(100dvh-48px))] sm:w-[440px] sm:rounded-[32px] sm:border sm:border-line sm:shadow-[0_40px_90px_-30px_rgba(40,25,15,0.45)]",
            className
          )}
        >
          {children}
        </div>
      </FrameContext.Provider>
    </main>
  );
}

/** Tela de carregamento/aviso centralizada. */
export function CenterMessage({ title, children, icon }: { title?: string; children?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      {icon ?? <div className="size-10 animate-pulse rounded-full bg-brand-tint" />}
      {title && <p className="font-display mt-5 text-[24px] leading-tight text-ink">{title}</p>}
      {children && <div className="mt-2 text-[14.5px] leading-relaxed text-muted-ink">{children}</div>}
    </div>
  );
}
