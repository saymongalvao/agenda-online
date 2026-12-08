import type { Schedule, Service, Studio } from "./types";

/**
 * Valores iniciais usados UMA vez, na tela de configuração (/admin/setup).
 * Depois disso tudo vive no Firestore e é editado pelo painel.
 */

export const ACCENT_PRESETS = [
  { name: "Rosé", value: "#B4675A" },
  { name: "Cacau", value: "#7A5236" },
  { name: "Sálvia", value: "#5F7458" },
  { name: "Ameixa", value: "#7D4A68" },
  { name: "Mel", value: "#A87B3E" },
  { name: "Grafite", value: "#3F3A39" },
];

export const DEFAULT_STUDIO: Studio = {
  name: "",
  professional: "",
  bio: "Design de sobrancelhas que respeita o seu rosto. Atendimento sem pressa, em um espaço feito para você relaxar.",
  neighborhood: "",
  address: "",
  whatsapp: "",
  instagram: "",
  accent: ACCENT_PRESETS[0].value,
};

export const DEFAULT_SCHEDULE: Schedule = {
  week: {
    0: { open: false, start: "09:00", end: "13:00" },
    1: { open: true, start: "09:00", end: "18:00" },
    2: { open: true, start: "09:00", end: "18:00" },
    3: { open: true, start: "09:00", end: "18:00" },
    4: { open: true, start: "09:00", end: "18:00" },
    5: { open: true, start: "09:00", end: "18:00" },
    6: { open: true, start: "08:00", end: "13:00" },
  },
  lunch: { enabled: true, start: "12:00", end: "13:00" },
  buffer: 10,
  step: 30,
  maxDaysAhead: 60,
  cancelHours: 2,
  holidays: { autoClose: true, overrides: {} },
};

/** Serviços de exemplo: a profissional ajusta preços, durações e textos no painel. */
export const DEFAULT_SERVICES: Omit<Service, "id">[] = [
  {
    name: "Design Personalizado",
    description: "Mapeamento do rosto e desenho feito sob medida para o seu formato.",
    duration: 40,
    price: 55,
    active: true,
    icon: "design",
    exclusive: true,
    order: 1,
  },
  {
    name: "Design com Henna",
    description: "Design completo com henna para preencher falhas e dar definição.",
    duration: 60,
    price: 75,
    active: true,
    icon: "henna",
    exclusive: true,
    order: 2,
  },
  {
    name: "Brow Lamination",
    description: "Fios alinhados e disciplinados por até 6 semanas, efeito penteado.",
    duration: 70,
    price: 140,
    active: true,
    icon: "lamination",
    order: 3,
  },
  {
    name: "Nutrição / SPA dos Fios",
    description: "Hidratação com óleos e ativos que fortalecem e dão brilho aos fios.",
    duration: 20,
    price: 35,
    active: true,
    icon: "spa",
    order: 4,
  },
];
