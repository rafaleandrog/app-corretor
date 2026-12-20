// Os agentes como usuários de serviço (B11, #371; `specs/fluxo_de_negocio.md` §§ 4.4, 5, 6A e 9).
// Porteiro, Mensageiro e Negociador são usuários externos da conta do corretor, cada um com o seu token e
// um role do app (`porteiro`, `mensageiro`, `negociador_ia`). Rodam fora da instância, na conta de IA do
// corretor, e falam com o app só pelas rotas de `backend/agentes-servico.ts`. Aqui fica o que é puro: os
// roles, o JSON Schema do plano do Mensageiro (§ 6A.1) e do movimento do Negociador (10.9.8), a correção do
// `destino` que o app faz sobre a classificação do Porteiro e as conferências do plano (§§ 5.1 a 5.3). O JSON
// Schema da classificação (§ 4.4) mora em `comum/envelope.ts`, desde o B8.

import { MOVIMENTOS, valoresCitados } from './negociador';
import { CERTEZAS, TIPOS_ACAO, type Certeza, type Destino, type Intencao, type Sensibilidade, type TipoAcao } from './envelope';

/** A leitura do Porteiro que as regras do destino usam (só os campos fechados). */
export interface Leitura {
  intencao: Intencao;
  tipo_acao: TipoAcao;
  sensibilidade: readonly Sensibilidade[];
  certeza: Certeza | null;
}

/** Os roles externos dos agentes e a persona de cada um. O role `negociador` (sem `_ia`) é da pessoa. */
export const ROLES_DE_AGENTE = { porteiro: 'porteiro', mensageiro: 'mensageiro', negociador_ia: 'negociador' } as const;
export type RoleDeAgente = keyof typeof ROLES_DE_AGENTE;
export type Persona = (typeof ROLES_DE_AGENTE)[RoleDeAgente];
export const PERSONAS: readonly Persona[] = ['porteiro', 'mensageiro', 'negociador'];
/** O role de cada persona (o que a rota confere em `rolesApp`). */
export const ROLE_DA_PERSONA: Record<Persona, RoleDeAgente> = { porteiro: 'porteiro', mensageiro: 'mensageiro', negociador: 'negociador_ia' };

/** As últimas mensagens da conversa que o Mensageiro e o Negociador leem (spec 10.9.8: 30). */
export const MENSAGENS_DO_CONTEXTO = 30;

// ---------- § 6A.1: o plano do Mensageiro ----------

/** As fontes que o Mensageiro pode citar (§ 6A.1). Todas liberadas a ele nesta versão (§ 6A.3). */
export const FONTES = ['imoveis_publicos', 'pagina', 'bairros', 'perguntas_respostas', 'ficha_contato', 'historico_conversa'] as const;
export type Fonte = (typeof FONTES)[number];
export const FONTES_LIBERADAS_MENSAGEIRO: readonly Fonte[] = FONTES;
/** `publicar` fica fora do plano de propósito: aprovar a peça é sempre do corretor (§ 6A.1). */
export const VERBOS_DO_PLANO = TIPOS_ACAO.filter((v) => v !== 'publicar');
export const TIPOS_ENVIO = ['imovel', 'selecao', 'link_portal'] as const;

export const SCHEMA_PLANO = {
  type: 'object',
  additionalProperties: false,
  required: ['passos', 'precisa_aprovacao', 'motivo'],
  properties: {
    passos: {
      type: 'array', minItems: 1, maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tipo_acao', 'parametros'],
        properties: {
          tipo_acao: { enum: [...VERBOS_DO_PLANO] },
          parametros: {
            type: 'object',
            additionalProperties: false,
            properties: {
              texto: { type: 'string', maxLength: 1200 },
              campo: { type: 'string', maxLength: 60 },
              valor: { type: 'string', maxLength: 300 },
              quando: { type: 'string', format: 'date-time' },
              imovel_codigos: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 20 } },
              tipo_envio: { enum: [...TIPOS_ENVIO] },
              instrucao_negociador: { type: 'string', maxLength: 400 },
              // `cadastrar` de uma conversa colada (B15): o cadastro sugerido, que o corretor confere antes de salvar.
              cadastro: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  nome: { type: 'string', maxLength: 200 }, telefone: { type: 'string', maxLength: 30 }, interesse: { type: 'string', maxLength: 300 },
                  origem: { type: 'string', maxLength: 30 }, anotacao: { type: 'string', maxLength: 1000 },
                },
              },
            },
          },
          fontes_citadas: { type: 'array', items: { enum: [...FONTES] } },
        },
      },
    },
    precisa_aprovacao: { type: 'boolean' },
    motivo: { type: 'string', maxLength: 280 },
    certeza: { enum: [...CERTEZAS] },
  },
} as const;

export interface PassoPlano {
  tipo_acao: Exclude<TipoAcao, 'publicar'>;
  parametros: {
    texto?: string; campo?: string; valor?: string; quando?: string; imovel_codigos?: string[];
    tipo_envio?: (typeof TIPOS_ENVIO)[number]; instrucao_negociador?: string;
    cadastro?: { nome?: string; telefone?: string; interesse?: string; origem?: string; anotacao?: string };
  };
  fontes_citadas?: Fonte[];
}
export interface Plano {
  passos: PassoPlano[];
  precisa_aprovacao: boolean;
  motivo: string;
  certeza?: Certeza;
}

type Resultado<T> = { ok: true; dados: T } | { ok: false; erros: string[] };
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const texto = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const em = (lista: readonly string[], v: unknown) => typeof v === 'string' && lista.includes(v);
const DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const sobra = (o: Record<string, unknown>, aceitas: readonly string[], onde: string) => Object.keys(o).filter((k) => !aceitas.includes(k)).map((k) => `Campo a mais: ${onde}${k}.`);

/** Confere um plano contra `SCHEMA_PLANO` (sem dependência). Fora dele, a rota recusa (422) e o envelope fica como estava. */
export function validarPlano(v: unknown): Resultado<Plano> {
  if (!objeto(v)) return { ok: false, erros: ['O plano é um objeto.'] };
  const erros = sobra(v, Object.keys(SCHEMA_PLANO.properties), '');
  for (const k of SCHEMA_PLANO.required) if (!(k in v)) erros.push(`Falta o campo ${k}.`);
  if ('precisa_aprovacao' in v && typeof v.precisa_aprovacao !== 'boolean') erros.push('precisa_aprovacao é verdadeiro ou falso.');
  if ('motivo' in v && !texto(v.motivo, 280)) erros.push('motivo é texto de até 280 caracteres.');
  if ('certeza' in v && !em(CERTEZAS, v.certeza)) erros.push('certeza fora da lista.');
  if ('passos' in v) {
    const passos = v.passos;
    if (!Array.isArray(passos) || passos.length < 1 || passos.length > 3) erros.push('passos é uma lista de 1 a 3 passos.');
    else passos.forEach((p, i) => {
      const onde = `passos[${i}].`;
      if (!objeto(p)) return void erros.push(`${onde.slice(0, -1)} é um objeto.`);
      erros.push(...sobra(p, ['tipo_acao', 'parametros', 'fontes_citadas'], onde));
      if (!em(VERBOS_DO_PLANO, p.tipo_acao)) erros.push(`${onde}tipo_acao fora da lista.`);
      if (!objeto(p.parametros)) erros.push(`${onde}parametros é um objeto.`);
      else {
        const q = p.parametros;
        erros.push(...sobra(q, ['texto', 'campo', 'valor', 'quando', 'imovel_codigos', 'tipo_envio', 'instrucao_negociador', 'cadastro'], `${onde}parametros.`));
        if ('texto' in q && !texto(q.texto, 1200)) erros.push(`${onde}parametros.texto é texto de até 1200 caracteres.`);
        if ('campo' in q && !texto(q.campo, 60)) erros.push(`${onde}parametros.campo é texto de até 60 caracteres.`);
        if ('valor' in q && !texto(q.valor, 300)) erros.push(`${onde}parametros.valor é texto de até 300 caracteres.`);
        if ('quando' in q && !(typeof q.quando === 'string' && DATA_HORA.test(q.quando) && Number.isFinite(Date.parse(q.quando)))) erros.push(`${onde}parametros.quando é data e hora (ISO 8601).`);
        if ('imovel_codigos' in q && !(Array.isArray(q.imovel_codigos) && q.imovel_codigos.length <= 6 && q.imovel_codigos.every((c) => texto(c, 20)))) erros.push(`${onde}parametros.imovel_codigos tem até 6 códigos de até 20 caracteres.`);
        if ('tipo_envio' in q && !em(TIPOS_ENVIO, q.tipo_envio)) erros.push(`${onde}parametros.tipo_envio fora da lista.`);
        if ('cadastro' in q) {
          const k = q.cadastro;
          if (!objeto(k)) erros.push(`${onde}parametros.cadastro é um objeto.`);
          else {
            erros.push(...sobra(k, ['nome', 'telefone', 'interesse', 'origem', 'anotacao'], `${onde}parametros.cadastro.`));
            for (const [c, max] of [['nome', 200], ['telefone', 30], ['interesse', 300], ['origem', 30], ['anotacao', 1000]] as const) if (c in k && !texto(k[c], max)) erros.push(`${onde}parametros.cadastro.${c} é texto de até ${max} caracteres.`);
          }
        }
        if ('instrucao_negociador' in q && !texto(q.instrucao_negociador, 400)) erros.push(`${onde}parametros.instrucao_negociador é texto de até 400 caracteres.`);
      }
      if ('fontes_citadas' in p && !(Array.isArray(p.fontes_citadas) && p.fontes_citadas.every((f) => em(FONTES, f)))) erros.push(`${onde}fontes_citadas é uma lista de fontes da lista.`);
    });
  }
  return erros.length ? { ok: false, erros } : { ok: true, dados: v as unknown as Plano };
}

// ---------- 10.9.8: o movimento do Negociador ----------

/** Os campos do movimento (a resposta de 10.9.8) e o envelope que ele responde. Nada do mandato vem do agente. */
const CAMPOS_MOVIMENTO = [
  'envelope_id', 'objecao', 'interesses_identificados', 'teto_estimado_comprador_c', 'fonte_estimativa', 'movimento', 'contraproposta',
  'mensagem', 'passar_ao_corretor', 'motivo', 'resumo_rodada',
] as const;
const textoOuNulo = (v: unknown, max: number) => v === null || texto(v, max);
const inteiroPositivo = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 2_147_483_647;

/**
 * Confere o corpo do movimento: o JSON de 10.9.8 (o mesmo `SCHEMA_RESPOSTA` do motor de dentro do app, fechado)
 * mais o `envelope_id` da fila. Estrito: campo a mais, tipo errado ou movimento fora da lista recusam (422).
 */
export function validarMovimentoDoAgente(v: unknown): Resultado<Record<string, unknown> & { envelope_id: number; movimento: string }> {
  if (!objeto(v)) return { ok: false, erros: ['O movimento é um objeto.'] };
  const erros = sobra(v, CAMPOS_MOVIMENTO, '');
  if (!inteiroPositivo(v.envelope_id)) erros.push('envelope_id é o número do item da fila.');
  if (!em(MOVIMENTOS, v.movimento)) erros.push(`movimento é um de: ${MOVIMENTOS.join(', ')}.`);
  if ('contraproposta' in v && v.contraproposta !== null) {
    const c = v.contraproposta;
    if (!objeto(c)) erros.push('contraproposta é um objeto ou null.');
    else {
      erros.push(...sobra(c, ['valor_c', 'condicoes', 'concessao', 'contrapartida', 'validade_horas'], 'contraproposta.'));
      if (!inteiroPositivo(c.valor_c)) erros.push('contraproposta.valor_c é inteiro positivo, em centavos.');
      for (const k of ['condicoes', 'concessao', 'contrapartida'] as const) if (k in c && !textoOuNulo(c[k], 500)) erros.push(`contraproposta.${k} é texto ou null.`);
      if ('validade_horas' in c && c.validade_horas !== null && !inteiroPositivo(c.validade_horas)) erros.push('contraproposta.validade_horas é inteiro positivo ou null.');
    }
  }
  if (v.movimento === 'contraproposta' && !objeto(v.contraproposta)) erros.push('contraproposta: o movimento "contraproposta" leva o valor.');
  if ('mensagem' in v && !textoOuNulo(v.mensagem, 1000)) erros.push('mensagem é texto de até 1000 caracteres ou null.');
  if ('passar_ao_corretor' in v && typeof v.passar_ao_corretor !== 'boolean') erros.push('passar_ao_corretor é verdadeiro ou falso.');
  for (const k of ['motivo', 'resumo_rodada', 'fonte_estimativa'] as const) if (k in v && !textoOuNulo(v[k], 300)) erros.push(`${k} é texto de até 300 caracteres ou null.`);
  if ('teto_estimado_comprador_c' in v && v.teto_estimado_comprador_c !== null && !inteiroPositivo(v.teto_estimado_comprador_c)) erros.push('teto_estimado_comprador_c é inteiro positivo ou null.');
  if ('interesses_identificados' in v && !(Array.isArray(v.interesses_identificados) && v.interesses_identificados.length <= 10 && v.interesses_identificados.every((i) => texto(i, 200)))) {
    erros.push('interesses_identificados é uma lista de até 10 textos.');
  }
  if ('objecao' in v && v.objecao !== null) {
    const o = v.objecao;
    if (!objeto(o)) erros.push('objecao é um objeto ou null.');
    else {
      erros.push(...sobra(o, ['categoria', 'trecho'], 'objecao.'));
      if ('categoria' in o && !textoOuNulo(o.categoria, 60)) erros.push('objecao.categoria é texto ou null.');
      if ('trecho' in o && !textoOuNulo(o.trecho, 500)) erros.push('objecao.trecho é texto ou null.');
    }
  }
  return erros.length ? { ok: false, erros } : { ok: true, dados: v as Record<string, unknown> & { envelope_id: number; movimento: string } };
}

// ---------- § 4.4 e § 5.2: o destino que o app corrige ----------

/** Verbos que o próprio app faz depois da classificação, sem passar por agente (§ 5.1, "app"). */
export const VERBOS_DO_APP: readonly TipoAcao[] = ['lembrar', 'avisar', 'registrar', 'ignorar'];
const SENSIBILIDADE_SEMPRE_HUMANO: readonly Sensibilidade[] = ['juridico', 'documental', 'agressividade'];
const SENSIBILIDADE_DE_PRECO: readonly Sensibilidade[] = ['preco', 'desconto', 'comissao'];
/** Verbos do Mensageiro que falam com o cliente: com negociação em andamento, quem fala é o Negociador ou o corretor (§ 5.2 regra 3). */
const VERBOS_DA_CONVERSA: readonly TipoAcao[] = ['responder', 'qualificar', 'agendar', 'enviar', 'reativar'];

export interface ContextoDestino {
  /** `remetente.papel` do envelope (lido do banco). */
  papel: string | null;
  /** Negociação da conta em andamento com o cliente: `ia` (o Negociador conduz), `outro` (o corretor ou a pessoa) ou nenhuma. */
  negociacao: 'ia' | 'outro' | null;
}

/**
 * O `destino` que vale, a partir da classificação do Porteiro (§ 4.2: "Porteiro, corrigido pelo app"). O
 * Porteiro sugere; o app decide pelas regras de §§ 5.1 e 5.2: verbo do app → `nenhum`; escalar, pedido de
 * pessoa, sensibilidade jurídica, documental ou agressiva, certeza baixa → `humano`; preço → o Negociador só se
 * ele conduz uma negociação aberta, senão `humano`; um atendente por vez; visitante só com pesquisar e cadastrar.
 */
export function corrigirDestino(c: Leitura, ctx: ContextoDestino): Destino {
  // As regras de parada (§ 5.1 e § 5.2) vêm antes do verbo do app: pedir pessoa, jurídico, documental,
  // agressividade e certeza baixa vão ao corretor mesmo com `registrar`, `ignorar`, `lembrar` ou `avisar`.
  const paraOCorretor = c.tipo_acao === 'escalar' || c.tipo_acao === 'publicar' || c.intencao === 'pedir_pessoa'
    || c.sensibilidade.some((s) => SENSIBILIDADE_SEMPRE_HUMANO.includes(s)) || c.certeza === 'baixa';
  if (paraOCorretor) return 'humano';
  // Verbo do app com preço, desconto ou comissão não executa sozinho: `decidirExecucao` (agentes.ts) manda ao
  // corretor e `estadoInicial` (envelope.ts) o deixa `escalada`. Como o verbo não é `negociar`, o destino é `humano`.
  if (VERBOS_DO_APP.includes(c.tipo_acao)) return c.sensibilidade.some((s) => SENSIBILIDADE_DE_PRECO.includes(s)) ? 'humano' : 'nenhum';
  if (c.tipo_acao === 'negociar' || c.sensibilidade.some((s) => SENSIBILIDADE_DE_PRECO.includes(s))) return ctx.negociacao === 'ia' ? 'negociador' : 'humano';
  if (ctx.negociacao && VERBOS_DA_CONVERSA.includes(c.tipo_acao)) return ctx.negociacao === 'ia' ? 'negociador' : 'humano';
  const visitante = !ctx.papel || ctx.papel === 'visitante';
  if (visitante && !['pesquisar', 'cadastrar'].includes(c.tipo_acao)) return 'humano';
  return 'mensageiro';
}

/** Por que a classificação parou no corretor (o cartão de "Para você"), na ordem de `corrigirDestino`. */
export function motivoDoHumano(c: Leitura, ctx: ContextoDestino): string {
  if (c.tipo_acao === 'escalar') return 'O Porteiro passou a decisão para você.';
  if (c.tipo_acao === 'publicar') return 'Aprovar a peça é sempre seu.';
  if (c.intencao === 'pedir_pessoa') return 'O cliente pediu para falar com uma pessoa.';
  if (c.sensibilidade.includes('agressividade')) return 'Mensagem em tom agressivo: sempre com você.';
  if (c.sensibilidade.some((s) => SENSIBILIDADE_SEMPRE_HUMANO.includes(s))) return 'Assunto jurídico ou de documento: sempre com você.';
  if (c.certeza === 'baixa') return 'O Porteiro não teve certeza do que era: quem decide é você.';
  if (c.tipo_acao === 'negociar' || c.sensibilidade.some((s) => SENSIBILIDADE_DE_PRECO.includes(s))) return 'Fala de preço: quem decide é você.';
  if (ctx.negociacao === 'outro') return 'Há uma negociação em andamento com este cliente conduzida por você ou por quem você atribuiu.';
  return 'Quem escreveu é visitante: a ele quem responde é o Atendente do site, e o agente não age sozinho.';
}

// ---------- §§ 5.1 a 5.3: o que o plano não pode fazer sozinho ----------

/** Verbos sensíveis para a concordância (§ 5.3): falam com o cliente ou o comprometem. */
export const VERBOS_SENSIVEIS: readonly TipoAcao[] = ['responder', 'qualificar', 'agendar', 'enviar', 'reativar', 'negociar'];
/**
 * Verbos delegáveis que o app já executa sozinho quando delegados (B11): falar com o cliente pelo Portal. Os
 * outros (cadastrar imóvel, atualizar, agendar, enviar) ainda não têm o efeito no app e ficam com o corretor.
 */
export const VERBOS_QUE_O_APP_EXECUTA: readonly TipoAcao[] = ['responder', 'qualificar', 'reativar'];
export const MOTIVO_SEM_EFEITO = 'Nesta versão o app ainda não faz isso sozinho: fica com você.';
export const MOTIVO_PEDIU_APROVACAO = 'O Mensageiro pediu a sua aprovação.';
export const MOTIVO_FONTE = 'O Mensageiro citou uma fonte que não está liberada para ele.';
export const MOTIVO_TEXTO_COM_VALOR = 'A resposta cita valor: só você fala de valor com o cliente.';
export const MOTIVO_SEM_TEXTO = 'O Mensageiro não escreveu o texto: quem responde é você.';
export const MOTIVO_SEM_CONTATO = 'A entrada não tem cliente identificado: quem responde é você.';
export const MOTIVO_DISCORDANCIA = 'O Porteiro e o Mensageiro leram a entrada de jeitos diferentes: escolha você.';
export const MOTIVO_MOVIMENTO = 'O Negociador de fora ainda só sugere: o envio da contraproposta é seu.';

/** O texto cita valor em reais ou percentual? Quem fala de valor com o cliente é o corretor (§ 5.1, `responder`). */
export function textoComValor(t: string | null | undefined): boolean {
  if (!t) return false;
  return /\d\s*%|\bpor\s*cento\b|r\$/i.test(t) || valoresCitados(t).length > 0;
}

/** A certeza que vale para o plano: a menor entre a do Porteiro e a que o Mensageiro declarou. */
export function certezaDoPlano(porteiro: Certeza | null | undefined, mensageiro: Certeza | null | undefined): Certeza | null {
  const ordem: Certeza[] = ['baixa', 'media', 'alta'];
  const lidas = [porteiro, mensageiro].filter((c): c is Certeza => !!c && ordem.includes(c));
  if (!lidas.length) return null;
  return ordem[Math.min(...lidas.map((c) => ordem.indexOf(c)))];
}
