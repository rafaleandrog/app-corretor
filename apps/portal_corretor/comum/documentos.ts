// Documentos do negócio (B7, #367; D-157, F21): a lista do que falta num negócio, nascida da lista padrão
// do tipo dele (o funil), que o corretor edita em Ajustes. Regras puras, sem banco: usadas pelo backend e
// pelos testes. Só a lista e o "feito"; o arquivo do documento (anexo) fica fora deste bloco.

import { PIPELINES, type Pipeline } from './crm';

/** Nome de um documento: até 120 caracteres. */
export const LIMITE_NOME_DOCUMENTO = 120;
/** Itens na lista padrão de um tipo de negócio. */
export const LIMITE_LISTA_PADRAO = 30;
/** Itens vivos num negócio (os da lista padrão mais os acrescentados). */
export const LIMITE_DOCUMENTOS_NEGOCIO = 50;

/**
 * A lista de fábrica por tipo de negócio, enquanto o corretor não grava a dele. Proposta desta sessão
 * (vetável pelo dono): o fluxo cita só "certidões, financiamento" como exemplo.
 */
export const DOCUMENTOS_PADRAO: Record<Pipeline, readonly string[]> = {
  compra: [
    'Documentos pessoais do comprador',
    'Comprovante de renda',
    'Aprovação do financiamento',
    'Matrícula atualizada do imóvel',
    'Certidões do vendedor',
  ],
  venda_captacao: [
    'Documentos pessoais do proprietário',
    'Matrícula atualizada do imóvel',
    'IPTU do ano',
    'Certidões do proprietário',
    'Declaração de quitação do condomínio',
  ],
};

export const ehPipeline = (v: unknown): v is Pipeline => typeof v === 'string' && (PIPELINES as readonly string[]).includes(v);

/** Nome limpo (espaços juntados) ou `null` quando vazio, longo demais ou não texto. */
export function nomeDocumento(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const nome = v.replace(/\s+/g, ' ').trim();
  return nome && nome.length <= LIMITE_NOME_DOCUMENTO ? nome : null;
}

/** A lista padrão que o corretor manda gravar: textos, sem repetição (ignorando maiúsculas), até 30. Vazia vale. */
export function validarListaPadrao(v: unknown): { ok: true; itens: string[] } | { ok: false; erros: string[] } {
  if (!Array.isArray(v)) return { ok: false, erros: ['Mande a lista em "itens", como uma lista de nomes.'] };
  if (v.length > LIMITE_LISTA_PADRAO) return { ok: false, erros: [`A lista padrão tem no máximo ${LIMITE_LISTA_PADRAO} documentos.`] };
  const itens: string[] = [];
  const vistos = new Set<string>();
  const erros: string[] = [];
  v.forEach((x, i) => {
    const nome = nomeDocumento(x);
    if (!nome) return void erros.push(`Item ${i + 1}: nome vazio ou com mais de ${LIMITE_NOME_DOCUMENTO} caracteres.`);
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (vistos.has(chave)) return void erros.push(`"${nome}" aparece duas vezes.`);
    vistos.add(chave);
    itens.push(nome);
  });
  return erros.length ? { ok: false, erros } : { ok: true, itens };
}

/**
 * A lista padrão de um tipo na configuração da conta (`configuracoes_conta.documentos_padrao`, um objeto
 * por tipo). Tipo que a conta nunca gravou, ou gravado fora da forma, usa a de fábrica.
 */
export function listaPadrao(gravada: unknown, pipeline: Pipeline): { itens: string[]; de_fabrica: boolean } {
  const doTipo = gravada && typeof gravada === 'object' && !Array.isArray(gravada) ? (gravada as Record<string, unknown>)[pipeline] : undefined;
  const v = doTipo === undefined ? null : validarListaPadrao(doTipo);
  return v?.ok ? { itens: v.itens, de_fabrica: false } : { itens: [...DOCUMENTOS_PADRAO[pipeline]], de_fabrica: true };
}

export interface ItemDocumento {
  id: number;
  nome: string;
  feito: boolean;
  feito_em: string | null;
  origem: 'padrao' | 'corretor';
}

/** "Documentos 3 de 5", ou a frase da lista vazia. */
export function textoDocumentos(feitos: number, total: number): string {
  return total ? `Documentos ${feitos} de ${total}` : 'Sem documentos nesta lista';
}

/** O corpo das rotas: a contagem e os itens vivos, na ordem da lista. */
export function resumoDocumentos(linhas: Record<string, any>[]): { feitos: number; total: number; texto: string; itens: ItemDocumento[] } {
  const itens = linhas
    .filter((l) => !l.removido_em)
    .sort((a, b) => Number(a.ordem) - Number(b.ordem) || Number(a.id) - Number(b.id))
    .map((l) => ({
      id: Number(l.id),
      nome: String(l.nome),
      feito: !!l.feito_em,
      feito_em: l.feito_em ? new Date(l.feito_em).toISOString() : null,
      origem: (l.origem === 'corretor' ? 'corretor' : 'padrao') as ItemDocumento['origem'],
    }));
  const feitos = itens.filter((i) => i.feito).length;
  return { feitos, total: itens.length, texto: textoDocumentos(feitos, itens.length), itens };
}
