import { diaCivil, diaDaSemana, somarDias } from './fuso';

// O prazo de uma linha de lista ou de um cartão, em poucas letras: "atrasado", "hoje, 18h", "amanhã, 9h", "sáb, 10h",
// "19 jan". Usado em Clientes (o próximo passo) e em Negociações (até quando a proposta vale).

export interface Prazo {
  texto: string;
  /** `vencido`: já passou. `hoje`: ainda é hoje. `depois`: de amanhã em diante. */
  quando: 'vencido' | 'hoje' | 'depois';
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "18h" ou "18h30"; vazio na virada do dia (0:00 e 23:59), que é "o dia inteiro" e não uma hora marcada. */
function horaCurta(d: Date, fuso?: string): string {
  const [h, m] = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: fuso }).split(':').map(Number);
  if ((h === 0 && m === 0) || (h === 23 && m === 59)) return '';
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

/** O prazo no fuso da conta (sem fuso, o do navegador). Sem data, ou com data inválida, `null`. `vencido` é a palavra do que já passou. */
export function prazoCurto(iso: string | null | undefined, { agora = Date.now(), fuso, vencido = 'atrasado' }: { agora?: number; fuso?: string; vencido?: string } = {}): Prazo | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() < agora) return { texto: vencido, quando: 'vencido' };
  const dia = diaCivil(d, fuso);
  const hoje = diaCivil(agora, fuso);
  const hora = horaCurta(d, fuso);
  const com = (nome: string) => (hora ? `${nome}, ${hora}` : nome);
  if (dia === hoje) return { texto: com('hoje'), quando: 'hoje' };
  if (dia === somarDias(hoje, 1)) return { texto: com('amanhã'), quando: 'depois' };
  if (dia < somarDias(hoje, 7)) return { texto: com(DIAS[diaDaSemana(dia)]), quando: 'depois' };
  const [ano, mes, numero] = dia.split('-').map(Number);
  const outroAno = ano !== Number(hoje.slice(0, 4)) && dia > somarDias(hoje, 180);
  return { texto: `${numero} ${MESES[mes - 1]}${outroAno ? ` ${ano}` : ''}`, quando: 'depois' };
}
