import type { AppData } from "./types";
import { addDays, parseISODate, toISODate } from "./utils";

export interface Holiday {
  date: string; // "YYYY-MM-DD"
  name: string;
  /** Ponto facultativo (Carnaval, Corpus Christi): abre por padrão. */
  optional: boolean;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), base dos feriados móveis. */
function easter(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const cache = new Map<number, Holiday[]>();

/** Feriados nacionais do Brasil no ano informado (fixos + móveis). */
export function nationalHolidays(year: number): Holiday[] {
  const hit = cache.get(year);
  if (hit) return hit;
  const fixed = (m: number, d: number, name: string): Holiday => ({ date: toISODate(new Date(year, m - 1, d)), name, optional: false });
  const e = easter(year);
  const moving = (offset: number, name: string, optional = false): Holiday => ({ date: toISODate(addDays(e, offset)), name, optional });

  const list = [
    fixed(1, 1, "Confraternização Universal"),
    moving(-48, "Carnaval (segunda)", true),
    moving(-47, "Carnaval (terça)", true),
    moving(-2, "Sexta-feira Santa"),
    fixed(4, 21, "Tiradentes"),
    fixed(5, 1, "Dia do Trabalho"),
    moving(60, "Corpus Christi", true),
    fixed(9, 7, "Independência do Brasil"),
    fixed(10, 12, "Nossa Senhora Aparecida"),
    fixed(11, 2, "Finados"),
    fixed(11, 15, "Proclamação da República"),
    fixed(11, 20, "Dia da Consciência Negra"),
    fixed(12, 25, "Natal"),
  ].sort((a, b) => a.date.localeCompare(b.date));
  cache.set(year, list);
  return list;
}

export function holidayOn(iso: string): Holiday | undefined {
  return nationalHolidays(parseISODate(iso).getFullYear()).find((h) => h.date === iso);
}

/**
 * O estúdio fecha neste feriado? Feriados oficiais fecham e facultativos abrem por padrão;
 * a profissional pode inverter qualquer um no painel (overrides: true = fechado, false = aberto).
 */
export function isHolidayClosed(data: AppData, iso: string): Holiday | undefined {
  const h = holidayOn(iso);
  if (!h) return undefined;
  const cfg = data.schedule.holidays;
  // A escolha feita para o dia sempre vale; sem escolha, segue a regra geral
  const override = cfg?.overrides?.[iso];
  const closed = override ?? (!!cfg?.autoClose && !h.optional);
  return closed ? h : undefined;
}

type HolidayCfg = AppData["schedule"]["holidays"];

/**
 * Abre ou fecha um feriado específico. Aproveita para apagar escolhas de datas
 * que já passaram, para a lista não crescer para sempre.
 */
export function withHolidayChoice(cfg: HolidayCfg | undefined, iso: string, closed: boolean, today: string): HolidayCfg {
  const base = cfg ?? { autoClose: true, overrides: {} };
  const overrides = Object.fromEntries(Object.entries(base.overrides ?? {}).filter(([d]) => d >= today));
  overrides[iso] = closed;
  return { ...base, overrides };
}

/** Liga/desliga a regra geral e volta todos os feriados futuros ao padrão dela. */
export function withAutoClose(cfg: HolidayCfg | undefined, autoClose: boolean): HolidayCfg {
  return { ...(cfg ?? { overrides: {} }), autoClose, overrides: {} };
}

/** Próximos feriados a partir de hoje, cobrindo `days` dias. */
export function upcomingHolidays(fromIso: string, days: number): Holiday[] {
  const start = parseISODate(fromIso);
  const end = toISODate(addDays(start, days));
  const years = [start.getFullYear(), start.getFullYear() + 1, start.getFullYear() + 2];
  return years.flatMap(nationalHolidays).filter((h) => h.date >= fromIso && h.date <= end);
}
