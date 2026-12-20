import type { HelperDados } from '@urbiverso/sdk';
import { conectada, linhaDaPersona } from './agente-parado';

// O Negociador de fora (B14, #375; `specs/fluxo_de_negocio.md` §§ 6, 9.2 passo 7 e 9.5): o Negociador como
// usuário de serviço (role `negociador_ia`) na conta de IA do próprio corretor. Um só conduz por vez: com a
// persona ativa na conta (conectada, pelo sinal do B12: deu sinal nas últimas 24 h e não está numa queda
// aberta), a entrada de preço vai para ela e o motor de dentro do app não age naquela conta. Sem persona
// ativa, ou com ela fora do ar, vale o motor de hoje, se ligado.

type Linha = Record<string, any>;

/** A persona Negociador está ativa na conta? (lido pela conta: no listener a leitura enxerga todas). */
export async function negociadorDeForaAtivo(dados: HelperDados, conta: number): Promise<boolean> {
  return conectada(await linhaDaPersona(dados, conta, 'negociador'));
}

export type Conducao = { por: 'persona' | 'motor' | 'humano' | 'corretor'; rotulo: string; ativa: boolean };

/**
 * Quem conduz a negociação, para a tela do Negócio (`GET /negociacoes/:id`): o Negociador de fora (`persona`),
 * o motor do app (`motor`, ativo se o Negociador está ligado nos ajustes), a pessoa atribuída (`humano`) ou o
 * corretor. Nada sigiloso.
 */
export async function conducaoDa(dados: HelperDados, conta: number, n: Linha, motorLigado: boolean): Promise<Conducao> {
  if (n.conduzida_por === 'ia') {
    if (await negociadorDeForaAtivo(dados, conta)) return { por: 'persona', rotulo: 'Negociador', ativa: true };
    return { por: 'motor', rotulo: 'Negociador do app', ativa: motorLigado };
  }
  if (n.conduzida_por === 'humano') return { por: 'humano', rotulo: 'Negociador da equipe', ativa: true };
  return { por: 'corretor', rotulo: 'Você', ativa: true };
}
