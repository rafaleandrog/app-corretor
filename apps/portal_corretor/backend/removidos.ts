import type { HelperDados } from '@urbiverso/sdk';

// #493: atividade, conversa, ação e negociação de um cliente removido não são pendência. A remoção fecha o que
// era dele na mesma transação (`crm.ts`); isto aqui é a outra metade: o que ficou vivo de antes some das leituras.
// O filtro do framework não tem "fora desta lista" nem junção, então os removidos são lidos uma vez por
// requisição e o resto é aritmética: nunca uma consulta por item.

type Linha = Record<string, any>;
type OpcoesLista = NonNullable<Parameters<HelperDados['listar']>[1]> & { por_pagina: number };

/** Os ids dos clientes removidos da conta (soft delete). Leia uma vez por requisição e passe adiante. */
export async function contatosRemovidos(dados: HelperDados): Promise<ReadonlySet<number>> {
  // Sem teto: acima do padrão o `varrerTudo` lança, e uma conta que importou e limpou muito ficaria sem Início.
  return new Set((await dados.varrerTudo('contatos', { removidos: 'apenas', maximo: Number.MAX_SAFE_INTEGER })).map((c) => Number(c.id)));
}

/** A linha é de um cliente removido? Sem cliente (`contato_id` nulo), não é. */
export const deRemovido = (l: Linha, fora: ReadonlySet<number>): boolean => !!l.contato_id && fora.has(Number(l.contato_id));

/** Quantas linhas deste filtro são de cliente removido: só a conta, sem carregar as linhas. */
async function quantosSaem(dados: HelperDados, tabela: string, filtros: Record<string, unknown>, fora: ReadonlySet<number>): Promise<number> {
  const pedidos = filtros.contato_id === undefined ? null : String(filtros.contato_id).split(',').map(Number);
  const alvo = pedidos ? pedidos.filter((c) => fora.has(c)) : [...fora];
  if (!alvo.length) return 0;
  return Number((await dados.listar(tabela, { filtros: { ...filtros, contato_id: alvo.join(',') }, por_pagina: 1 })).total);
}

/** Só o total de `listarSemRemovidos`, para quem não usa as linhas: nada cresce com o que ficou dos removidos. */
export async function contarSemRemovidos(dados: HelperDados, tabela: string, filtros: Record<string, unknown>, fora: ReadonlySet<number>): Promise<number> {
  const [todas, saem] = await Promise.all([dados.listar(tabela, { filtros, por_pagina: 1 }), quantosSaem(dados, tabela, filtros, fora)]);
  return Math.max(0, Number(todas.total) - saem);
}

/**
 * `listar` (primeira página) sem as linhas de cliente removido, com `total` e `paginas` da lista já filtrada. Conta as
 * que saem com os mesmos filtros e pede essa quantidade a mais: a página vem cheia mesmo que os removidos
 * ocupassem o topo da ordem.
 */
export async function listarSemRemovidos(dados: HelperDados, tabela: string, opcoes: OpcoesLista, fora: ReadonlySet<number>) {
  const { filtros = {}, por_pagina } = opcoes;
  const saem = await quantosSaem(dados, tabela, filtros, fora);
  if (!saem) return dados.listar(tabela, opcoes);
  const r = await dados.listar(tabela, { ...opcoes, por_pagina: por_pagina + saem });
  const total = Math.max(0, Number(r.total) - saem);
  return { ...r, dados: r.dados.filter((l) => !deRemovido(l, fora)).slice(0, por_pagina), total, por_pagina, paginas: Math.ceil(total / por_pagina) };
}

/** Quem é o cliente de uma ação dos agentes: o da referência ou, sem ela, o do remetente. */
export const contatoDaAcao = (a: Linha): number | null => Number(a.refs?.contato_id ?? a.remetente?.contato_id) || null;

/**
 * A ação é de um cliente removido? O cadastro desfeito fica: é o registro do Desfazer, que tira o cliente.
 */
export const acaoDeRemovido = (a: Linha, fora: ReadonlySet<number>): boolean =>
  fora.has(contatoDaAcao(a) ?? 0) && !(a.tipo_acao === 'cadastrar' && a.estado === 'desfeita');

/** Quantas ações deste filtro são de cliente removido. `refs` é json, fora do filtro do banco: lê as do recorte e confere. */
export async function contarAcoesDeRemovidos(dados: HelperDados, filtros: Record<string, unknown>, fora: ReadonlySet<number>, conta: (a: Linha) => boolean = () => true): Promise<number> {
  if (!fora.size) return 0;
  return (await dados.varrerTudo('acoes_agente', { filtros, maximo: Number.MAX_SAFE_INTEGER })).filter((a) => acaoDeRemovido(a, fora) && conta(a)).length;
}
