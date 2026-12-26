import { diaCivil, horaNoFuso, instanteNoDia, somarDias } from './fuso';

// A data das tarefas (rodada 5, plano § 5.3), sempre no fuso da conta: "Hoje" é às 18h; passadas as 18h, a tarefa
// nasce para amanhã às 9h, e quem cria avisa. Regras puras, usadas pela janela Nova tarefa e pela tarefa
// rápida do Início ("Hoje na agenda").

const HORA_HOJE = 18;
const HORA_AMANHA = 9;

/** Já passou da hora das tarefas de hoje: "Hoje" vira amanhã às 9h. */
export const passouDasDezoito = (agora: Date, fuso?: string): boolean => agora.getTime() >= instanteNoDia(diaCivil(agora, fuso), HORA_HOJE, fuso).getTime();

/** O instante de uma tarefa para hoje ou para amanhã. */
export function quandoDaTarefa(escolha: 'hoje' | 'amanha', agora: Date, fuso?: string): Date {
  const hoje = diaCivil(agora, fuso);
  return escolha === 'hoje' && !passouDasDezoito(agora, fuso) ? instanteNoDia(hoje, HORA_HOJE, fuso) : instanteNoDia(somarDias(hoje, 1), HORA_AMANHA, fuso);
}

/** Dia (`AAAA-MM-DD`) e hora (`HH:MM`) escolhidos, no fuso dado. `null`: falta um dos dois ou não é data nem hora. */
export function instanteEscolhido(dia: string, hora: string, fuso?: string): Date | null {
  const h = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !h || Number(h[1]) > 23 || Number(h[2]) > 59) return null;
  // Ano de um ou dois dígitos ("0026"): `Date.UTC` o leria como 1926. Vai como foi escrito, e a rota recusa (#499).
  const d = dia < '0100' ? new Date(`${dia}T${h[1].padStart(2, '0')}:${h[2]}:00Z`) : new Date(instanteNoDia(dia, Number(h[1]), fuso).getTime() + Number(h[2]) * 60_000);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "hoje, 18h", "amanhã, 9h", "26/12, 15h30": como o aviso diz para quando ficou. */
export function quandoCurto(quando: Date, agora: Date, fuso?: string): string {
  const dia = diaCivil(quando, fuso);
  const hoje = diaCivil(agora, fuso);
  const [, mes, d] = dia.split('-');
  const nome = dia === hoje ? 'hoje' : dia === somarDias(hoje, 1) ? 'amanhã' : `${d}/${mes}`;
  const [h, min] = horaNoFuso(quando, fuso).split(':');
  return `${nome}, ${Number(h)}h${min === '00' ? '' : min}`;
}
