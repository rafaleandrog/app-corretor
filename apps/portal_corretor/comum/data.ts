// Data e hora que chegam de fora (#499): o dia tem de existir e o ano ficar entre 1900 e 2100. `Date` aceita
// 31/02 (vira 3 de março) e anos que o banco não guarda (500). Vale o dia como foi escrito, antes de qualquer
// fuso: 31/12, 01/01 e 29/02 de ano bissexto nunca são empurrados para o dia vizinho. Sem I/O.
import { validarAutorizacao } from './imoveis';

/** `AAAA-MM-DD` que existe, de 1900 a 2100: a mesma regra das datas da autorização de venda (#229, #233). */
export const diaExistente = (dia: string): boolean => validarAutorizacao({ inicio: dia }, true).ok;

/** Instante de `AAAA-MM-DD` ou `AAAA-MM-DDTHH:mm…` (com ou sem fuso); `null` se não vale. */
export function instanteExistente(v: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})($|T\d{2}:\d{2})/.exec(v);
  if (!m || !diaExistente(m[1])) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const COMO_ESCREVER_DATA = 'Use AAAA-MM-DD ou AAAA-MM-DDTHH:mm (fuso opcional), num dia que exista, de 1900 a 2100.';

/**
 * A recusa de uma data de formulário. Escrita como data, mas num dia que não vale: frase para o corretor, com o
 * rótulo do campo na tela. Qualquer outra escrita ("7pm") é erro de integração e recebe `daIntegracao`.
 */
export function recusaDeData(rotulo: string, valor: string, daIntegracao: string): string {
  const m = /^((?:[+-]\d{6}|\d{4,})-\d{2}-\d{2})($|T)/.exec(valor);
  if (!m || diaExistente(m[1])) return daIntegracao;
  return `A data de “${rotulo}” não vale. Veja se o dia existe e escreva o ano com quatro números, de 1900 a 2100.`;
}

/**
 * A recusa do primeiro filtro de data da URL que é uma data ruim, ou `null`. Texto que não é data ("ontem")
 * segue ignorado pela rota, como sempre.
 */
export function recusaDeDataNaUrl(query: Record<string, unknown>, campos: readonly string[]): string | null {
  for (const campo of campos) {
    const v = typeof query[campo] === 'string' ? (query[campo] as string).trim() : '';
    if (!v) continue;
    const m = /^[+-]?(\d{4,})-(\d{1,2})-(\d{1,2})/.exec(v);
    let ruim: boolean;
    if (m) {
      ruim = !diaExistente(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`);
    } else {
      // Outra escrita que o `Date` entende ("December 31, 10000"): só o ano é conferido.
      const ano = new Date(v).getUTCFullYear();
      ruim = !Number.isNaN(ano) && (ano < 1900 || ano > 2100);
    }
    if (ruim) return `${campo}: data inválida. ${COMO_ESCREVER_DATA}`;
  }
  return null;
}
