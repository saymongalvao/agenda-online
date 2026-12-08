export type ServiceIcon = "design" | "henna" | "lamination" | "spa" | "other";

export interface Service {
  id: string;
  name: string;
  description: string;
  duration: number; // minutos
  price: number; // reais
  active: boolean;
  icon: ServiceIcon;
  /** Tipo de design principal: só um destes pode entrar em cada agendamento. */
  exclusive?: boolean;
  /** Posição na lista (menor aparece primeiro). */
  order?: number;
}

export interface Studio {
  name: string;
  professional: string;
  bio: string;
  neighborhood: string;
  address: string;
  whatsapp: string; // apenas dígitos, com DDD
  instagram: string; // sem @
  accent: string; // hex
}

export interface DayHours {
  open: boolean;
  start: string; // "HH:MM"
  end: string;
}

export interface Schedule {
  week: Record<number, DayHours>; // 0 = domingo ... 6 = sábado
  lunch: { enabled: boolean; start: string; end: string };
  buffer: number; // minutos entre atendimentos
  step: number; // granularidade da grade de horários
  maxDaysAhead: number; // até quantos dias à frente as clientes podem agendar
  cancelHours: number; // a cliente cancela pelo link até X horas antes do horário
  holidays: {
    autoClose: boolean; // fecha automaticamente nos feriados nacionais
    overrides: Record<string, boolean>; // por data: true = fechado, false = aberto
  };
}

export type AppointmentStatus = "confirmado" | "concluido" | "cancelado";

export interface Appointment {
  id: string;
  date: string; // "YYYY-MM-DD" (fuso da Bahia)
  start: string; // "HH:MM"
  duration: number;
  serviceIds: string[];
  serviceNames: string[];
  price: number;
  clientName: string;
  phone: string; // dígitos
  status: AppointmentStatus;
  source: "online" | "encaixe";
  createdAt: number;
  /** Quem cancelou (quando status = cancelado). */
  cancelledBy?: "cliente" | "profissional";
  /** Só no aparelho da cliente, logo após agendar: chave secreta do link de cancelamento. */
  cancelToken?: string;
}

export interface Block {
  id: string;
  date: string;
  allDay: boolean;
  start?: string;
  end?: string;
  reason: string;
}

/**
 * Tudo o que a agenda precisa para calcular horários.
 * No painel vem das coleções completas; no link público, `appointments` e `blocks`
 * são montados a partir de `slots_ocupados` (só horários, sem dados das clientes).
 */
export interface AppData {
  studio: Studio;
  services: Service[];
  schedule: Schedule;
  appointments: Appointment[];
  blocks: Block[];
}
