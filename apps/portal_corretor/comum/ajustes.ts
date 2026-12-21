// Ajustes no Padrão B (B8, spec 11.1 P11–P13): as seções do menu da esquerda e o endereço de cada uma.
// Puro, sem DOM: o frontend monta a tela e os testes conferem os apelidos.
import { linhaDosAgentes, type ResumoAgente } from './agentes';

/**
 * Seções de Ajustes. O menu (P18, #296): Conta e marca · Agentes · Conexões · Funil e abordagens · Horário
 * de atendimento · Privacidade. Plano e créditos não entra (D-87). Mensageiro e Negociador saíram do menu
 * e abrem pela tela Agentes (`pai: 'agentes'`): os endereços `?aba=mensageiro`, `?aba=negociador` e
 * `/ajustes/<seção>` continuam valendo, inclusive o `ajustes?aba=negociador` dos eventos. Para voltar os
 * dois ao menu, basta tirar o `pai` deles.
 */
export const ABAS_AJUSTES = [
  { id: 'conta', label: 'Seu perfil', icone: 'fa-solid fa-id-badge' },
  { id: 'agentes', label: 'Agentes', icone: 'fa-solid fa-robot' },
  { id: 'whatsapp', label: 'WhatsApp', icone: 'fa-brands fa-whatsapp' },
  { id: 'instagram', label: 'Instagram e Canva', icone: 'fa-brands fa-instagram' },
  { id: 'equipe', label: 'Equipe', icone: 'fa-solid fa-user-group' },
  { id: 'avisos', label: 'Avisos', icone: 'fa-solid fa-bell' },
  { id: 'funil', label: 'Funil e abordagens', icone: 'fa-solid fa-filter' },
  { id: 'atendimento', label: 'Horário de atendimento', icone: 'fa-solid fa-clock' },
  { id: 'privacidade', label: 'Privacidade', icone: 'fa-solid fa-user-shield' },
  { id: 'negociador', label: 'Negociador', icone: 'fa-solid fa-scale-balanced', pai: 'agentes' },
  { id: 'mensageiro', label: 'Mensageiro', icone: 'fa-solid fa-comments', pai: 'agentes' },
  // Endereço antigo (`?aba=conexoes`, `/ajustes/conexoes`, retorno do Instagram): abre Instagram e Canva.
  { id: 'conexoes', label: 'Conexões', icone: 'fa-solid fa-plug', pai: 'instagram' },
] as const;

/** Os itens do menu da esquerda (as seções sem `pai`), na ordem da P18. */
export const MENU_AJUSTES = ABAS_AJUSTES.filter((a) => !('pai' in a));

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
 * endereços antigos seguem vivos como apelidos: `/conta` abre Conta e marca, `/ajustes/<seção>` abre a
 * seção (`/ajustes/marca` abre Conta e marca) e `/ajustes/conexoes` segue sendo o retorno do Instagram
 * cadastrado na Meta. Em `/ajustes`, vale `?aba=`; sem ela, ou com uma desconhecida (o
 * `?aba=marca` de antes inclusive), cai em Conta e marca, a seção padrão.
 */
export const OPCOES_ABA_AJUSTES: { apelidos: Record<string, string>; rota: string } = {
  apelidos: {
    '/conta': 'conta',
    '/ajustes/marca': 'conta',
    ...Object.fromEntries(ABAS_AJUSTES.map((a) => [`/ajustes/${a.id}`, a.id])),
  },
  rota: ROTA_AJUSTES,
};

/** O item do menu que fica marcado na seção: a própria, ou o `pai` (Negociador e Mensageiro marcam Agentes). */
export function itemDoMenu(id: AbaAjustes): AbaAjustes {
  const a = ABAS_AJUSTES.find((x) => x.id === id);
  return (a && 'pai' in a ? a.pai : id) as AbaAjustes;
}

/** O que o menu de Ajustes sabe da conta para a linha de estado de cada seção (P12, diagnóstico 3.10). */
export interface EstadoAjustes {
  /** Estado de cada agente (`GET /agentes`), para "1 ligado · 2 em breve". */
  agentes?: ResumoAgente[] | null;
  negociador?: { ligado: boolean; estilo: string; conduz_padrao: string } | null;
  /** `indisponivel`: a instância não tem as credenciais da Meta (#30). */
  instagram?: 'conectado' | 'atencao' | 'desconectado' | 'indisponivel' | null;
  /** Telefone do perfil e cliques no botão da Página (30 dias), para a linha de WhatsApp. */
  whatsapp?: { telefone: string | null; cliques_30d: number | null } | null;
  /** Regras prontas ligadas e total (`GET /automacoes`). */
  avisos?: { ligadas: number; total: number } | null;
  /** Página no ar (`pagina.publicada_em`) e imóveis marcados para ela (`marcados_para_pagina`), de `GET /pagina`. */
  pagina?: { no_ar: boolean; imoveis: number } | null;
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
      return `${e.whatsapp?.telefone ? e.whatsapp.telefone : 'sem número'} · conversas no app: indisponível`;
    case 'instagram':
      return linhaDeEstado('conexoes', e);
    case 'equipe':
      return e.negociador ? `Negociador ${e.negociador.conduz_padrao === 'humano' ? 'com uma pessoa' : 'IA'} · ${e.negociador.ligado ? 'ativo' : 'pausado'}` : 'quem negocia por você';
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

/** Uma linha do card "Situação" da entrada de Ajustes: rótulo, selo opcional e valor (vazio enquanto o dado não chegou). */
export interface LinhaSituacao {
  rotulo: string;
  badge?: { texto: string; cor: 'sucesso' | 'padrao' };
  valor: string;
}

/** As três linhas do card "Situação" (#389): Página, WhatsApp e Agentes. Só leitura; sem o dado, a linha fica sem valor. */
export function linhasDaSituacao(e: EstadoAjustes = {}): LinhaSituacao[] {
  const p = e.pagina;
  const n = p?.imoveis ?? 0;
  const decisoes = e.precisa == null ? '' : e.precisa === 0 ? ' · nenhuma decisão espera você' : e.precisa === 1 ? ' · 1 decisão espera você' : ` · ${e.precisa} decisões esperam você`;
  return [
    {
      rotulo: 'Página',
      badge: p ? (p.no_ar ? { texto: 'No ar', cor: 'sucesso' } : { texto: 'Fora do ar', cor: 'padrao' }) : undefined,
      valor: p?.no_ar ? `${n} ${n === 1 ? 'imóvel' : 'imóveis'}` : '',
    },
    { rotulo: 'WhatsApp', valor: linhaDeEstado('whatsapp', e) },
    { rotulo: 'Agentes', valor: linhaDosAgentes(e.agentes) + decisoes },
  ];
}
