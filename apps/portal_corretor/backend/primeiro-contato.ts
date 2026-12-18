import type { HelperDados } from '@urbiverso/sdk';

// Primeiro contato humano com o cliente (#362, B2; passagem P4 de specs/fluxo_de_negocio.md § 2.1).
// `contatos.primeiro_contato_em` é gravado uma vez só, no primeiro contato que o corretor registra:
// mensagem enviada por ele (na conversa, na confirmação de visita, na abordagem), envio ao cliente
// (imóvel, seleção, link do portal) ou atividade marcada como feita. O segundo contato não muda a data.
// Não contam: mensagem de agente ou do sistema, tarefa só criada, visita com "não compareceu" e ação do
// próprio cliente no portal.

/** Instante válido e não futuro; senão, agora. */
function instante(quando: unknown, agora: Date): string {
  const t = quando instanceof Date ? quando.getTime() : typeof quando === 'string' ? new Date(quando).getTime() : NaN;
  return Number.isFinite(t) && t <= agora.getTime() ? new Date(t).toISOString() : agora.toISOString();
}

/**
 * Grava o primeiro contato do cliente, se ainda não houver. `quando` é o momento do contato (a hora da
 * atividade feita, por exemplo); sem ele, ou no futuro, vale agora. Lê e grava pelo `dados` da conta
 * ativa: contato de outra conta não é encontrado e nada é gravado. Nunca lança: o contato já foi
 * registrado no lugar dele, e esta data é só a medida.
 */
export async function marcarPrimeiroContato(dados: HelperDados, contatoId: unknown, quando?: unknown, agora = new Date()): Promise<boolean> {
  const id = Number(contatoId);
  if (!Number.isInteger(id) || id <= 0) return false;
  try {
    // Guarda e escrita num só UPDATE (atualizarSe): só grava se a coluna ainda é nula; quem chega depois
    // recebe null e não muda a data. Contato inexistente ou de outra conta também devolve null.
    const gravado = await dados.atualizarSe('contatos', id, { primeiro_contato_em: instante(quando, agora) }, { 'primeiro_contato_em[nulo]': 'true' });
    return gravado != null;
  } catch (e) {
    console.warn(`[portal_corretor] contato ${id}: primeiro contato não gravado: ${(e as Error).message}`);
    return false;
  }
}
