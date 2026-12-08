"use client";

import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { ArrowUpRight, AtSign, Check, Copy, LoaderCircle, LogOut } from "lucide-react";
import { useApp } from "@/lib/store";
import { firebase } from "@/lib/firebase";
import { ACCENT_PRESETS } from "@/lib/defaults";
import type { Studio } from "@/lib/types";
import { cn, initials, maskPhone, onlyDigits } from "@/lib/utils";
import { BottomBar, SectionLabel } from "../shared";
import { Button } from "../ui/button";
import { Input, Textarea } from "../ui/input";
import { Label } from "../ui/label";
import { PanelHeader } from "./pro-app";

export function StudioTab() {
  const { data, updateStudio, showToast } = useApp();
  // Rascunho local: só vai para o servidor ao tocar em "Salvar"
  const [draft, setDraft] = useState<Studio>(data.studio);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<Studio>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.studio);

  // Se mudar em outro aparelho e aqui não houver edição pendente, acompanha
  useEffect(() => {
    if (!dirty) setDraft(data.studio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.studio]);

  const phoneOk = onlyDigits(draft.whatsapp).length >= 10;
  const nameOk = draft.name.trim().length >= 2;

  const save = async () => {
    if (!phoneOk || !nameOk) return showToast(!nameOk ? "Preencha o nome do estúdio" : "Confira o WhatsApp com DDD");
    setSaving(true);
    const ok = await updateStudio(draft);
    setSaving(false);
    if (ok) showToast("Dados do estúdio salvos");
  };

  const link = typeof window !== "undefined" ? window.location.origin : "";
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      showToast("Link copiado. Cole na bio do Instagram ou no WhatsApp.");
    } catch {
      showToast(link);
    }
  };

  return (
    <>
      <div className="scroll-area h-full overflow-y-auto pb-32">
        <PanelHeader eyebrow="Perfil público" title="Estúdio" />
        <p className="-mt-1 px-5 text-[13.5px] text-muted-ink">O que você salvar aqui aparece para as clientes.</p>

        {/* Link para as clientes */}
        <div className="mx-5 mt-5 rounded-[24px] border border-line bg-surface p-4">
          <SectionLabel>Seu link de agendamento</SectionLabel>
          <p className="mt-1.5 truncate text-[15px] font-semibold text-ink">{link.replace(/^https?:\/\//, "")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="soft" onClick={copyLink}>
              <Copy /> Copiar link
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <a href="/" target="_blank" rel="noreferrer">
                Ver como cliente <ArrowUpRight />
              </a>
            </Button>
          </div>
        </div>

        {/* Prévia */}
        <div className="mx-5 mt-4 flex items-center gap-3.5 rounded-[24px] bg-brand-soft p-4" style={{ ["--brand" as string]: draft.accent }}>
          <div className="font-display grid size-14 shrink-0 place-items-center rounded-full bg-brand text-[22px] text-on-brand transition-colors">
            {initials(draft.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-[19px] leading-tight text-ink">{draft.name || "Nome do estúdio"}</p>
            <p className="truncate text-[12.5px] text-muted-ink">
              {[draft.neighborhood, draft.instagram && `@${draft.instagram}`].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="mt-6 px-5">
          <SectionLabel>Cor principal</SectionLabel>
          <div className="mt-3 grid grid-cols-6 gap-2">
            {ACCENT_PRESETS.map((c) => {
              const active = c.value.toLowerCase() === draft.accent.toLowerCase();
              return (
                <button key={c.value} onClick={() => set({ accent: c.value })} aria-label={c.name} className="flex flex-col items-center gap-1.5">
                  <span
                    className={cn("grid size-11 place-items-center rounded-full text-white transition-transform", active ? "scale-105 ring-2 ring-offset-2 ring-offset-background" : "hover:scale-105")}
                    style={{ background: c.value, ["--tw-ring-color" as string]: c.value }}
                  >
                    {active && <Check className="size-5" strokeWidth={2.6} />}
                  </span>
                  <span className={cn("text-[11px]", active ? "font-bold text-ink" : "text-muted-ink")}>{c.name}</span>
                </button>
              );
            })}
          </div>
          <label className="mt-3 flex h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface px-3">
            <input
              type="color"
              value={draft.accent}
              onChange={(e) => set({ accent: e.target.value })}
              className="size-8 cursor-pointer rounded-lg border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-lg [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
            />
            <span className="flex-1 text-[14px] font-medium text-ink/80">Cor personalizada</span>
            <span className="text-[13px] font-semibold uppercase text-muted-ink tabular">{draft.accent}</span>
          </label>
        </div>

        <div className="mt-7 space-y-5 px-5">
          <SectionLabel>Informações</SectionLabel>
          <div>
            <Label htmlFor="st-name">Nome do estúdio</Label>
            <Input id="st-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!nameOk} />
            <p className="mt-1.5 pl-1 text-[12px] text-muted-ink">Use “|” para separar o subtítulo. Ex: Seu Nome | Designer de sobrancelhas</p>
          </div>
          <div>
            <Label htmlFor="st-pro">Seu nome</Label>
            <Input id="st-pro" value={draft.professional} onChange={(e) => set({ professional: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="st-bio">Bio curta</Label>
            <Textarea id="st-bio" value={draft.bio} maxLength={160} onChange={(e) => set({ bio: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="st-wa">WhatsApp do estúdio</Label>
            <Input
              id="st-wa"
              type="tel"
              inputMode="numeric"
              value={maskPhone(draft.whatsapp)}
              onChange={(e) => set({ whatsapp: onlyDigits(e.target.value).slice(0, 11) })}
              aria-invalid={!phoneOk}
              className="tabular"
            />
            <p className="mt-1.5 pl-1 text-[12px] text-muted-ink">É para esse número que chegam as confirmações das clientes.</p>
          </div>
          <div className="grid grid-cols-[1fr_1.4fr] gap-3">
            <div>
              <Label htmlFor="st-bairro">Bairro</Label>
              <Input id="st-bairro" value={draft.neighborhood} onChange={(e) => set({ neighborhood: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="st-ig">Instagram</Label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-ink" />
                <Input
                  id="st-ig"
                  value={draft.instagram}
                  onChange={(e) => set({ instagram: e.target.value.replace(/[@\s]/g, "").toLowerCase() })}
                  className="pl-9"
                  autoCapitalize="none"
                />
              </div>
            </div>
          </div>
          <div>
            <Label htmlFor="st-end">Endereço</Label>
            <Input id="st-end" value={draft.address} onChange={(e) => set({ address: e.target.value })} />
          </div>
        </div>

        <div className="mt-10 px-5">
          <SectionLabel>Conta</SectionLabel>
          <p className="mt-1.5 text-[13px] text-muted-ink">Conectada como {firebase().auth.currentUser?.email}</p>
          <Button variant="outline" className="mt-3 w-full" onClick={() => signOut(firebase().auth)}>
            <LogOut /> Sair do painel
          </Button>
        </div>
      </div>

      {dirty && (
        <BottomBar>
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 pl-2.5 text-[13px] font-medium text-muted-ink">Alterações não salvas</p>
            <Button variant="ghost" size="sm" onClick={() => setDraft(data.studio)}>
              Desfazer
            </Button>
            <Button onClick={save} disabled={saving} className="h-12 px-6">
              {saving ? <LoaderCircle className="animate-spin" /> : "Salvar"}
            </Button>
          </div>
        </BottomBar>
      )}
    </>
  );
}
