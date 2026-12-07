// Fuso da conta nas telas (#262): o dia e a hora que o corretor vê seguem o fuso da conta
// (`req.contexto.fuso`, que `GET /conta` devolve), o mesmo da fila do dia no backend, e não o do
// navegador. Sem fuso (leitura que ainda não chegou, ou que falhou), vale o do navegador, como antes.
// As páginas públicas (seleção e portal do cliente) não usam isto: seguem no fuso de quem as abre.

/** Fuso IANA utilizável pelo `Intl`; qualquer outro valor vira `undefined` (o do navegador). */
export function fusoUtilizavel(f: unknown): string | undefined {
  if (typeof f !== 'string' || !f.trim()) return undefined;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: f });
    return f;
  } catch {
    return undefined;
  }
}

/** Dia civil `AAAA-MM-DD` do instante no fuso dado (sem fuso: o do navegador). */
export function diaCivil(instante: Date | string | number, fuso?: string): string {
  return new Date(instante).toLocaleDateString('sv-SE', { timeZone: fuso });
}

/** Soma dias a um dia civil, sem passar por fuso nenhum. */
export function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Dia da semana (0 = domingo) de um dia civil. */
export function diaDaSemana(dia: string): number {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Minutos que o fuso está à frente do UTC naquele instante (São Paulo: -180). */
function deslocamentoMin(fuso: string, instante: Date): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(instante)
      .map((x) => [x.type, x.value]),
  );
  const comoUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60000);
}

/** O instante de "dia, às h:00" no fuso dado (sem fuso: no do navegador). */
export function instanteNoDia(dia: string, hora: number, fuso?: string): Date {
  const [a, m, d] = dia.split('-').map(Number);
  if (!fuso) return new Date(a, m - 1, d, hora, 0, 0, 0);
  const ingenuo = Date.UTC(a, m - 1, d, hora, 0, 0, 0);
  // Duas passadas acertam a virada do horário de verão (o deslocamento do palpite pode ser o do outro lado).
  let t = ingenuo - deslocamentoMin(fuso, new Date(ingenuo)) * 60000;
  t = ingenuo - deslocamentoMin(fuso, new Date(t)) * 60000;
  return new Date(t);
}

/** "14:30" no fuso dado. */
export function horaNoFuso(instante: Date | string, fuso?: string): string {
  return new Date(instante).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fuso });
}
