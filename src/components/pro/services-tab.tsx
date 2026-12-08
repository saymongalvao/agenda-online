"use client";

import { useState } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import type { Service } from "@/lib/types";
import { useApp } from "@/lib/store";
import { cn, formatDuration, formatPrice, uid } from "@/lib/utils";
import { SERVICE_ICON_OPTIONS, ServiceIcon } from "../shared";
import { Button } from "../ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input, Textarea } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { PanelHeader } from "./pro-app";

const DURATIONS = [15, 20, 30, 40, 50, 60, 70, 90];

export function ServicesTab() {
  const { data, saveService, showToast } = useApp();
  const [editing, setEditing] = useState<Service | null>(null);
  const [open, setOpen] = useState(false);
  const activeCount = data.services.filter((s) => s.active).length;

  const startNew = () => {
    setEditing({ id: uid("svc"), name: "", description: "", duration: 30, price: 50, active: true, icon: "design", order: Date.now() });
    setOpen(true);
  };

  return (
    <div className="scroll-area h-full overflow-y-auto pb-10">
      <PanelHeader
        eyebrow="Catálogo"
        title="Serviços"
        action={
          <Button size="sm" onClick={startNew} className="mb-0.5">
            <Plus /> Novo
          </Button>
        }
      />
      <p className="-mt-1 px-5 text-[13.5px] text-muted-ink">
        {activeCount} visíveis para clientes. Pause um serviço para escondê-lo sem apagar.
      </p>

      <ul className="mt-5 space-y-2.5 px-5">
        {data.services.map((s) => (
          <li key={s.id} className={cn("flex items-center gap-1 rounded-[22px] border border-line bg-surface pr-2 transition", !s.active && "bg-surface/50")}>
            <button
              onClick={() => {
                setEditing(s);
                setOpen(true);
              }}
              className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-4 text-left"
            >
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", s.active ? "bg-brand-soft text-brand" : "bg-ink/[0.05] text-muted-ink")}>
                <ServiceIcon kind={s.icon} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[15px] font-bold", s.active ? "text-ink" : "text-muted-ink")}>{s.name}</span>
                <span className="block text-[12.5px] text-muted-ink">
                  {s.active ? `${formatDuration(s.duration)} · ${formatPrice(s.price)}` : "Pausado · não aparece no link"}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-ink/60" />
            </button>
            <Switch
              checked={s.active}
              onCheckedChange={(v) => {
                saveService({ ...s, active: v });
                showToast(v ? `${s.name} voltou para a lista` : `${s.name} pausado`);
              }}
              aria-label={`${s.name} ativo`}
            />
          </li>
        ))}
      </ul>

      <ServiceDialog open={open} onOpenChange={setOpen} service={editing} isNew={!!editing && !data.services.some((s) => s.id === editing.id)} />
    </div>
  );
}

function ServiceDialog({ open, onOpenChange, service, isNew }: { open: boolean; onOpenChange: (v: boolean) => void; service: Service | null; isNew: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {service && <ServiceForm key={service.id} service={service} isNew={isNew} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ServiceForm({ service, isNew, onDone }: { service: Service; isNew: boolean; onDone: () => void }) {
  const { saveService, removeService, showToast } = useApp();
  const [form, setForm] = useState<Service>(service);
  const [priceText, setPriceText] = useState(String(service.price).replace(".", ","));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<Service>) => setForm((f) => ({ ...f, ...patch }));

  const price = Number(priceText.replace(/\./g, "").replace(",", ".")) || 0;
  const valid = form.name.trim().length >= 2 && form.duration > 0;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isNew ? "Novo serviço" : "Editar serviço"}</DialogTitle>
        <DialogDescription>O que você salvar aparece na hora para as clientes.</DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-5 pt-2">
        <div>
          <Label htmlFor="svc-name">Nome</Label>
          <Input id="svc-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex: Design com Henna" />
        </div>
        <div>
          <Label htmlFor="svc-desc">Descrição curta</Label>
          <Textarea id="svc-desc" value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={110} placeholder="Uma frase sobre o resultado." />
          <p className="mt-1 text-right text-[11.5px] text-muted-ink tabular">{form.description.length}/110</p>
        </div>
        <div>
          <Label>Duração</Label>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => set({ duration: d })}
                className={cn(
                  "h-11 min-w-[64px] rounded-full border px-3 text-[13.5px] font-semibold tabular transition",
                  form.duration === d ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink/75"
                )}
              >
                {formatDuration(d)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label htmlFor="svc-price">Preço</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-muted-ink">R$</span>
            <Input
              id="svc-price"
              inputMode="decimal"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value.replace(/[^\d,]/g, ""))}
              className="pl-11 tabular"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 pr-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-ink">É um tipo de design</p>
            <p className="text-[12.5px] leading-snug text-muted-ink">A cliente escolhe só um tipo de design por horário. Complementos somam com qualquer um.</p>
          </div>
          <Switch checked={!!form.exclusive} onCheckedChange={(v) => set({ exclusive: v })} aria-label="É um tipo de design" />
        </div>
        <div>
          <Label>Ícone</Label>
          <div className="flex gap-2">
            {SERVICE_ICON_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => set({ icon: o.value })}
                aria-label={o.label}
                title={o.label}
                className={cn(
                  "grid size-12 place-items-center rounded-2xl border transition",
                  form.icon === o.value ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-brand"
                )}
              >
                <ServiceIcon kind={o.value} className="size-5" />
              </button>
            ))}
          </div>
        </div>
        {!isNew && (
          <div className="pt-1">
            {confirmDelete ? (
              <div className="flex items-center gap-2 rounded-2xl bg-[#FBECE9] p-2 pl-4">
                <p className="flex-1 text-[13px] font-medium text-[#A23B2C]">Excluir de vez?</p>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Não
                </Button>
                <Button
                  size="sm"
                  className="bg-[#A23B2C] text-white shadow-none"
                  onClick={() => {
                    removeService(service.id);
                    showToast("Serviço excluído");
                    onDone();
                  }}
                >
                  Excluir
                </Button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="inline-flex h-11 items-center gap-2 text-[13.5px] font-semibold text-[#A23B2C]">
                <Trash2 className="size-4" /> Excluir serviço
              </button>
            )}
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <Button
          className="w-full"
          disabled={!valid}
          onClick={() => {
            saveService({ ...form, name: form.name.trim(), description: form.description.trim(), price });
            showToast(isNew ? "Serviço adicionado" : "Alterações salvas");
            onDone();
          }}
        >
          {isNew ? "Adicionar serviço" : "Salvar alterações"}
        </Button>
      </DialogFooter>
    </>
  );
}
