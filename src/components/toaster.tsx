"use client";

import { CircleCheck } from "lucide-react";
import { useApp } from "@/lib/store";

export function Toaster() {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[60] flex justify-center px-4">
      <div
        key={toast.id}
        role="status"
        className="rise pointer-events-auto flex min-h-12 max-w-full items-center gap-3 rounded-[24px] bg-ink py-1.5 pl-4 pr-1.5 text-[14px] font-medium text-background shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]"
      >
        <CircleCheck className="size-[18px] shrink-0 text-[color-mix(in_oklab,var(--brand)_55%,white)]" />
        {/* Mensagem inteira, em até 2 linhas, em vez de cortada com reticências */}
        <span className="line-clamp-2 py-1.5 pr-2 leading-snug">{toast.message}</span>
        {toast.action && (
          <button
            onClick={() => {
              toast.action?.onClick();
              dismissToast();
            }}
            className="h-9 shrink-0 rounded-full bg-white/12 px-4 text-[13px] font-bold transition hover:bg-white/20"
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
