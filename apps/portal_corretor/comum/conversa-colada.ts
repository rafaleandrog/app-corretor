// Colar uma conversa no Novo cliente rápido (B15, #376; `specs/fluxo_de_negocio.md` §§ 4, 5.1 e 13.1). O
// corretor cola o texto, o Mensageiro monta o cadastro sugerido e o corretor confere antes de salvar. Aqui
// fica o que é puro: o limite do texto, os avisos, a conferência da entrada e da confirmação e a limpeza do
// cadastro que o Mensageiro devolve.

import { CANAIS } from './crm';
import { normalizarTelefone, telefoneValido } from './conta';

/**
 * O maior texto colado. É o mesmo corte que o Mensageiro aplica ao texto de uma entrada (`textoDaEntrada`,
 * `backend/agentes-servico.ts`): nada do que o corretor colou é cortado em silêncio no caminho.
 */
export const LIMITE_CONVERSA_COLADA = 2000;

/** O aviso que a tela mostra antes de enviar (F20): o texto vai ao Mensageiro, que roda na conta de IA do corretor. */
export const AVISO_ENVIO_IA = 'O texto colado vai ao Mensageiro, o agente de IA da sua conta. Cole só o que você pode compartilhar e confira o cadastro antes de salvar.';

/** O aviso de LGPD do cadastro que o Mensageiro monta (`frontend/telas/clientes.ts`, `AVISO_LGPD`; um teste confere que são iguais). */
export const AVISO_LGPD_CADASTRO = 'Cadastre só quem autorizou o contato.';

/** O resto do aviso do Novo cliente rápido: o que o Mensageiro preenche e o corretor confere (`R4NovoCliente`). */
export const AVISO_RESTO_CADASTRO = 'O resto (faixa de preço, bairros, prazo) o Mensageiro preenche a partir da conversa e você confere depois.';

export const MENSAGEIRO_FORA = 'O Mensageiro não está ligado. Preencha o cadastro à mão.';

type Livre = Record<string, unknown>;
const objeto = (v: unknown): v is Livre => !!v && typeof v === 'object' && !Array.isArray(v);
const limpo = (v: unknown, max: number): string | null => (typeof v === 'string' ? v.trim().slice(0, max) || null : null);

/** O corpo de `POST /entradas/conversa-colada`: o texto (não vazio, até o limite) e o "estou ciente" do corretor. */
export function validarEntradaColada(corpo: unknown): { ok: true; texto: string } | { ok: false; erros: string[] } {
  const c = objeto(corpo) ? corpo : {};
  const erros: string[] = [];
  if (c.ciente_envio_ia !== true) erros.push('Confirme que o texto vai ao Mensageiro (ciente_envio_ia: true).');
  const t = typeof c.texto === 'string' ? c.texto.trim() : '';
  if (typeof c.texto !== 'string' || !t) erros.push('Cole a conversa.');
  else if (t.length > LIMITE_CONVERSA_COLADA) erros.push(`A conversa passa de ${LIMITE_CONVERSA_COLADA} caracteres; cole só o trecho com os dados do cliente.`);
  return erros.length ? { ok: false, erros } : { ok: true, texto: t };
}

export interface CadastroSugerido {
  nome: string | null;
  telefone: string | null;
  interesse: string | null;
  origem: string | null;
  anotacao: string | null;
}

/**
 * O cadastro como o Mensageiro o devolve, limpo pelo app: só os cinco campos, no tamanho certo, telefone
 * normalizado (inválido vira vazio) e origem só se estiver na lista de canais. Nada além disso é guardado.
 */
export function sanearCadastro(bruto: unknown): CadastroSugerido {
  const c = objeto(bruto) ? bruto : {};
  const tel = typeof c.telefone === 'string' ? normalizarTelefone(c.telefone) : null;
  const origem = limpo(c.origem, 30)?.toLowerCase() ?? null;
  return {
    nome: limpo(c.nome, 200),
    telefone: tel && telefoneValido(tel) ? tel : null,
    interesse: limpo(c.interesse, 300),
    origem: origem && (CANAIS as readonly string[]).includes(origem) ? origem : null,
    anotacao: limpo(c.anotacao, 1000),
  };
}

export interface Confirmacao {
  nome: string;
  telefone: string;
  interesse: string | null;
  origem_id: number | null;
  anotacao: string | null;
  consentimento: boolean;
}

/** O corpo de `POST /entradas/:id/confirmar`: o cadastro como o corretor o deixou (nome e telefone são obrigatórios). */
export function validarConfirmacao(corpo: unknown): { ok: true; dados: Confirmacao } | { ok: false; erros: string[] } {
  const c = objeto(corpo) ? corpo : {};
  const erros: string[] = [];
  const nome = limpo(c.nome, 200);
  if (!nome) erros.push('Informe o nome.');
  const bruto = typeof c.telefone === 'string' ? normalizarTelefone(c.telefone) : null;
  if (!bruto) erros.push('Informe o telefone.');
  else if (!telefoneValido(bruto)) erros.push('Telefone inválido. Use DDD e número.');
  for (const k of ['interesse', 'anotacao'] as const) if (c[k] !== undefined && c[k] !== null && typeof c[k] !== 'string') erros.push(`O campo ${k} deve ser texto.`);
  let origem_id: number | null = null;
  if (c.origem_id !== undefined && c.origem_id !== null) {
    const n = Number(c.origem_id);
    if (!Number.isInteger(n) || n <= 0) erros.push('origem_id inválido.');
    else origem_id = n;
  }
  if (c.consentimento !== undefined && typeof c.consentimento !== 'boolean') erros.push('O campo consentimento deve ser verdadeiro ou falso.');
  if (erros.length) return { ok: false, erros };
  return {
    ok: true,
    dados: { nome: nome!, telefone: bruto!, interesse: limpo(c.interesse, 300), origem_id, anotacao: limpo(c.anotacao, 1000), consentimento: c.consentimento === true },
  };
}

/** O que vai para `contatos.observacoes` de um cadastro por conversa colada: o interesse e a anotação, em linhas. */
export function observacoesDoCadastro(interesse: string | null, anotacao: string | null): string | null {
  const linhas = [interesse ? `Interesse: ${interesse}` : null, anotacao].filter((l): l is string => !!l);
  return linhas.length ? linhas.join('\n') : null;
}
