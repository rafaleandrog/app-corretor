// Recursos congelados na tela (#287) e fuso da conta (#262), os dois de `GET /conta`, que a raiz da app
// (`index.ts`) lê uma vez por conta de trabalho. Os recursos são parâmetro da instância: vale a primeira
// leitura, e a troca de conta só traz o fuso. Até chegar, `recursos()` é `null` e as telas congeladas esperam;
// a falha da leitura vale como desligado (sem travar a tela). Gate só de tela: o backend não muda.
import { recursosDaResposta, RECURSOS_DESLIGADOS, type Recursos } from '../comum/recursos';
import { fusoUtilizavel } from '../comum/fuso';
import { chamarApi, contaDeTrabalho, ehContaTrocada } from './apoio.js';

let atual: Recursos | null = null;
let aviso: 'empreendimentos' | null = null;
let fuso: string | undefined;
/** A conta de que `fuso` foi lido. */
let contaDoFuso: number | null = null;

/** Fuso da conta de trabalho, nunca o de outra; `undefined` (o do navegador) até chegar ou se falhar. */
export const fusoDaConta = (): string | undefined => (fuso && contaDeTrabalho() === contaDoFuso ? fuso : undefined);

/** O que a tela mostra agora; `null` enquanto `GET /conta` não respondeu. */
export const recursos = (): Recursos | null => atual;

/** Com o valor ainda não lido, as telas e atalhos se comportam como desligado. */
export const recursosOuDesligado = (): Recursos => atual ?? RECURSOS_DESLIGADOS;

/**
 * Lê `GET /conta` e guarda o fuso e, na primeira vez, `recursos`. Conta trocada no meio: devolve `null` sem
 * guardar nada (quem trocou a conta pede de novo). Qualquer outra falha: sem fuso e, na primeira vez, desligado.
 */
export async function carregarRecursos(): Promise<Recursos | null> {
  try {
    const conta = (await chamarApi('/conta')) as { fuso?: unknown };
    atual ??= recursosDaResposta(conta);
    fuso = fusoUtilizavel(conta?.fuso);
    contaDoFuso = contaDeTrabalho();
  } catch (e) {
    if (ehContaTrocada(e)) return null;
    fuso = undefined;
    atual ??= { ...RECURSOS_DESLIGADOS };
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
