// Recursos congelados na tela (#287): o que `GET /conta` devolve em `recursos`, lido uma vez por conta de
// trabalho pela raiz da app (`index.ts`). Até chegar, `recursos()` é `null` e as telas congeladas esperam;
// a falha da leitura vale como desligado (sem travar a tela). Gate só de tela: o backend não muda.
import { recursosDaResposta, RECURSOS_DESLIGADOS, type Recursos } from '../comum/recursos';
import { chamarApi, ehContaTrocada } from './apoio.js';

let atual: Recursos | null = null;
let aviso: 'empreendimentos' | null = null;

/** O que a tela mostra agora; `null` enquanto `GET /conta` não respondeu. */
export const recursos = (): Recursos | null => atual;

/** Com o valor ainda não lido, as telas e atalhos se comportam como desligado. */
export const recursosOuDesligado = (): Recursos => atual ?? RECURSOS_DESLIGADOS;

/** Testes e troca de conta: zera o que foi lido. */
export function definirRecursos(r: Recursos | null) {
  atual = r;
}

/**
 * Lê `GET /conta` e guarda `recursos`. Conta trocada no meio: devolve `null` sem guardar (quem trocou a conta
 * pede de novo). Qualquer outra falha: desligado.
 */
export async function carregarRecursos(): Promise<Recursos | null> {
  try {
    atual = recursosDaResposta(await chamarApi('/conta'));
  } catch (e) {
    if (ehContaTrocada(e)) return null;
    atual = { ...RECURSOS_DESLIGADOS };
  }
  return atual;
}

/** Aviso de uma vez, na chegada a Imóveis depois do redirecionamento de `/empreendimentos`. */
export function avisarCongelado(qual: 'empreendimentos') {
  aviso = qual;
}

/** Lê e apaga o aviso (só a primeira tela depois do redirecionamento o mostra). */
export function avisoCongelado(): 'empreendimentos' | null {
  const a = aviso;
  aviso = null;
  return a;
}
