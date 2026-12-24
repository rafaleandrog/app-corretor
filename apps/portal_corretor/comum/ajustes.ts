// Ajustes no Padrão B (B8, spec 11.1 P11–P13): as seções do menu da esquerda e o endereço de cada uma.
// Puro, sem DOM: o frontend monta a tela e os testes conferem os apelidos.
import { CATALOGO_AGENTES, linhaDosAgentes, type ModeloAgente, type ResumoAgente } from './agentes';

/**
 * Seções de Ajustes, na ordem do menu (rodada 5, R5-21, D-171): quatro grupos, Você · Agentes · Conexões ·
 * Regras (`GRUPOS_AJUSTES`). Plano e créditos não entra (D-87). O Mensageiro abre pela tela Agentes
 * (`pai: 'agentes'`) e `conexoes` é o endereço antigo de Instagram e Canva: os dois não têm item próprio,
 * mas os endereços `?aba=` e `/ajustes/<seção>` continuam valendo.
 */
export const ABAS_AJUSTES = [
  { id: 'conta', label: 'Seu perfil', icone: 'fa-solid fa-id-badge' },
  { id: 'atendimento', label: 'Horário de atendimento', icone: 'fa-solid fa-clock' },
  { id: 'privacidade', label: 'Privacidade', icone: 'fa-solid fa-user-shield' },
  { id: 'agentes', label: 'Agentes', icone: 'fa-solid fa-robot' },
  { id: 'negociador', label: 'Negociador', icone: 'fa-solid fa-scale-balanced' },
  { id: 'equipe', label: 'Equipe', icone: 'fa-solid fa-user-group' },
  { id: 'whatsapp', label: 'WhatsApp', icone: 'fa-brands fa-whatsapp' },
  { id: 'instagram', label: 'Instagram e Canva', icone: 'fa-brands fa-instagram' },
  { id: 'avisos', label: 'Avisos', icone: 'fa-solid fa-bell' },
  { id: 'funil', label: 'Funil e abordagens', icone: 'fa-solid fa-filter' },
  { id: 'mensageiro', label: 'Mensageiro', icone: 'fa-solid fa-comments', pai: 'agentes' },
  // Endereço antigo (`?aba=conexoes`, `/ajustes/conexoes`, retorno do Instagram): abre Instagram e Canva.
  { id: 'conexoes', label: 'Conexões', icone: 'fa-solid fa-plug', pai: 'instagram' },
] as const;

/** Os itens do menu (as seções sem `pai`), na ordem da tela. */
export const MENU_AJUSTES = ABAS_AJUSTES.filter((a) => !('pai' in a));

/** Os quatro grupos do menu e as seções de cada um. */
export const GRUPOS_AJUSTES: { rotulo: string; ids: string[] }[] = [
  { rotulo: 'Você', ids: ['conta', 'atendimento', 'privacidade'] },
  { rotulo: 'Agentes', ids: ['agentes', 'negociador', 'equipe'] },
  { rotulo: 'Conexões', ids: ['whatsapp', 'instagram'] },
  { rotulo: 'Regras', ids: ['avisos', 'funil'] },
];

export type AbaAjustes = (typeof ABAS_AJUSTES)[number]['id'];

/** Apelido de `?aba=` que abre Agentes › Meu agente (#298). */
export const ALIAS_CONECTAR_AGENTE = 'conectar-agente';

/** A seção que abre quando o endereço não diz qual. */
export const ABA_PADRAO: AbaAjustes = 'conta';

/** Rota canônica da tela: gravar a seção num apelido (`/conta`, `/ajustes/conexoes`) leva a barra para ela. */
export const ROTA_AJUSTES = '/ajustes';

/** Ids na ordem que `abaDaUrl` espera: a seção padrão primeiro, porque é a que abre quando o endereço não diz qual. */
export const ABAS_AJUSTES_IDS: string[] = [ABA_PADRAO, ...ABAS_AJUSTES.map((a) => a.id).filter((id) => id !== ABA_PADRAO)];

const IDS = new Set<string>(ABAS_AJUSTES.map((a) => a.id));
export const ehAbaAjustes = (id: string | null | undefined): id is AbaAjustes => !!id && IDS.has(id);

/**
 * Opções de `abaDaUrl`/`abaNaUrl` (frontend/visual.ts) para Ajustes. O SDK não redireciona, então os
 * endereços antigos seguem vivos como apelidos: `/conta` abre Seu perfil, `/ajustes/<seção>` abre a
 * seção (`/ajustes/marca` abre Seu perfil) e `/ajustes/conexoes` segue sendo o retorno do Instagram
 * cadastrado na Meta. Em `/ajustes`, vale `?aba=`; sem ela, ou com uma desconhecida (o
 * `?aba=marca` de antes inclusive), cai em Seu perfil, a seção padrão.
 */
export const OPCOES_ABA_AJUSTES: { apelidos: Record<string, string>; rota: string } = {
  apelidos: {
    '/conta': 'conta',
    '/ajustes/marca': 'conta',
    ...Object.fromEntries(ABAS_AJUSTES.map((a) => [`/ajustes/${a.id}`, a.id])),
  },
  rota: ROTA_AJUSTES,
};

/** O item do menu que fica marcado na seção: a própria, ou o `pai` (o Mensageiro marca Agentes). */
export function itemDoMenu(id: AbaAjustes): AbaAjustes {
  const a = ABAS_AJUSTES.find((x) => x.id === id);
  return (a && 'pai' in a ? a.pai : id) as AbaAjustes;
}

/** O que o menu de Ajustes sabe da conta para a linha de estado de cada seção (P12, diagnóstico 3.10). */
export interface EstadoAjustes {
  /** Estado de cada agente (`GET /agentes`), para "1 ligado · 2 em breve". */
  agentes?: ResumoAgente[] | null;
  /** O que chegou hoje e o que foi resolvido sem o corretor (o resumo do dia do Porteiro). */
  hoje?: { lidas: number; resolvidas: number } | null;
  negociador?: { ligado: boolean; estilo: string; conduz_padrao: string } | null;
  /** `indisponivel`: a instância não tem as credenciais da Meta (#30). */
  instagram?: 'conectado' | 'atencao' | 'desconectado' | 'indisponivel' | null;
  /** Telefone do perfil e cliques no botão da Página (30 dias), para a linha de WhatsApp. */
  whatsapp?: { telefone: string | null; cliques_30d: number | null } | null;
  /** Regras prontas ligadas e total (`GET /automacoes`). */
  avisos?: { ligadas: number; total: number } | null;
  /** Decisões que esperam o corretor (`precisa_de_voce` de `GET /agentes`). */
  precisa?: number | null;
  configuracoes?: { validade_selecao_dias: number; dias_cliente_parado: number } | null;
}

const ROTULO_ESTILO: Record<string, string> = { cooperativo: 'cooperativo', firme: 'firme', consultivo: 'consultivo' };

/**
 * A linha de baixo de cada item do menu de Ajustes ("ligado · texto" na referência). Com o estado da
 * conta lido, diz o que está valendo; sem ele (ainda carregando, ou a leitura falhou), o que a seção tem.
 */
export function linhaDeEstado(id: AbaAjustes, e: EstadoAjustes = {}): string {
  switch (id) {
    case 'agentes':
      return linhaDosAgentes(e.agentes);
    case 'mensageiro':
      return 'chega com o WhatsApp';
    case 'whatsapp':
      // Ainda não lido (`undefined`) ou leitura que falhou (`null`): "sem número" seria afirmar o que não se sabe.
      if (!e.whatsapp) return 'número e botão da Página';
      return `${e.whatsapp.telefone || 'sem número'} · conversas no app: indisponível`;
    case 'instagram':
      return linhaDeEstado('conexoes', e);
    case 'equipe':
      if (!e.negociador) return 'quem negocia por você';
      // Desligado, quem conduz os negócios novos é o corretor, qualquer que seja o padrão gravado.
      return e.negociador.ligado ? `Negociador ${e.negociador.conduz_padrao === 'humano' ? 'com uma pessoa' : 'IA'} · ativo` : 'você conduz · Negociador pausado';
    case 'avisos':
      return e.avisos ? `${e.avisos.ligadas} de ${e.avisos.total} regras ligadas` : 'regras prontas do app';
    case 'negociador':
      return e.negociador
        ? `${e.negociador.ligado ? 'ligado' : 'pausado'} · ${e.negociador.conduz_padrao === 'humano' ? 'uma pessoa' : 'IA'} · ${ROTULO_ESTILO[e.negociador.estilo] ?? e.negociador.estilo}`
        : 'propostas e contrapropostas';
    case 'conexoes':
      return e.instagram === 'conectado'
        ? 'Instagram conectado · Canva por atalho'
        : e.instagram === 'atencao'
          ? 'Instagram precisa de atenção'
          : e.instagram === 'indisponivel'
            ? 'Instagram indisponível · Canva por atalho'
            : e.instagram === 'desconectado'
              ? 'Instagram desconectado · Canva por atalho'
              : 'Instagram e Canva';
    case 'conta':
      return 'nome, WhatsApp, e-mail, CRECI (opcional)';
    case 'funil':
      return 'etapas e mensagens prontas';
    case 'atendimento':
      return e.configuracoes
        ? `parado em ${e.configuracoes.dias_cliente_parado} dias · seleção vale ${e.configuracoes.validade_selecao_dias}`
        : 'prazos do atendimento';
    case 'privacidade':
      return 'consentimentos e exportação';
  }
}

/** A frase de Agentes: quem está ligado e o que resolveram hoje. O que não foi lido não vira afirmação. */
export function fraseDosAgentes(agentes: EstadoAjustes['agentes'], hoje?: EstadoAjustes['hoje']): string {
  if (!agentes) return 'O que cada um faz, e o que você libera para ele fazer sozinho.';
  const ligados = agentes.filter((a) => a.estado === 'ligado').map((a) => CATALOGO_AGENTES[a.modelo as ModeloAgente]?.nome).filter(Boolean);
  const quem = !ligados.length ? 'Nenhum agente ligado.' : ligados.length === 1 ? `${ligados[0]} ligado.` : `${ligados.slice(0, -1).join(', ')} e ${ligados.at(-1)} ligados.`;
  if (!hoje?.lidas) return quem;
  // Sem ninguém ligado, os números do dia vão sem sujeito.
  return `${quem} ${ligados.length ? `Hoje resolveram ${hoje.resolvidas} de ${hoje.lidas} sem você.` : `Resolvidas sem você hoje: ${hoje.resolvidas} de ${hoje.lidas}.`}`;
}

/** O ponto ao lado do item do menu (`urbi-nav`): só com o estado lido; sem ele, nenhum. */
export function indicadorDe(id: AbaAjustes, e: EstadoAjustes = {}): 'sucesso' | 'novo' | 'off' | undefined {
  switch (id) {
    case 'agentes':
      return e.agentes?.some((a) => a.estado === 'ligado') ? 'sucesso' : undefined;
    case 'negociador':
      return e.negociador ? (e.negociador.ligado ? 'sucesso' : 'off') : undefined;
    case 'whatsapp':
      return 'off';
    case 'instagram':
      if (!e.instagram) return undefined;
      return e.instagram === 'atencao' ? 'novo' : e.instagram === 'conectado' ? 'sucesso' : 'off';
    default:
      return undefined;
  }
}

/** Os itens que pedem o corretor agora: o Instagram com erro e as negociações esperando por ele. */
export const itensQuePedemAtencao = (e: EstadoAjustes = {}) => (e.instagram === 'atencao' ? 1 : 0) + (e.precisa ? 1 : 0);

/**
 * A frase do cabeçalho de Ajustes (roteiro § 7.1). Vazia enquanto nada foi lido; leitura que falhou
 * (`null`) nunca vira "tudo certo".
 */
export function fraseDosAjustes(e: EstadoAjustes = {}): string {
  const lidas = [e.instagram, e.negociador, e.configuracoes, e.whatsapp, e.avisos, e.agentes];
  if (lidas.every((x) => x === undefined)) return '';
  const n = itensQuePedemAtencao(e);
  const atencao = n === 0 ? '' : n === 1 ? '1 item pede atenção.' : `${n} itens pedem atenção.`;
  const abertura = lidas.some((x) => x === null) ? 'Não deu para conferir tudo agora.' : 'Tudo certo.';
  return atencao ? `${abertura} ${atencao}` : abertura;
}
