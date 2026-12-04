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
  { id: 'conta', label: 'Conta e marca', icone: 'fa-solid fa-id-badge' },
  { id: 'agentes', label: 'Agentes', icone: 'fa-solid fa-robot' },
  { id: 'conexoes', label: 'Conexões', icone: 'fa-solid fa-plug' },
  { id: 'funil', label: 'Funil e abordagens', icone: 'fa-solid fa-filter' },
  { id: 'atendimento', label: 'Horário de atendimento', icone: 'fa-solid fa-clock' },
  { id: 'privacidade', label: 'Privacidade', icone: 'fa-solid fa-user-shield' },
  { id: 'negociador', label: 'Negociador', icone: 'fa-solid fa-scale-balanced', pai: 'agentes' },
  { id: 'mensageiro', label: 'Mensageiro', icone: 'fa-solid fa-comments', pai: 'agentes' },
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
    case 'negociador':
      return e.negociador
        ? `${e.negociador.ligado ? 'ligado' : 'pausado'} · ${e.negociador.conduz_padrao === 'humano' ? 'uma pessoa' : 'IA'} · ${ROTULO_ESTILO[e.negociador.estilo] ?? e.negociador.estilo}`
        : 'propostas e contrapropostas';
    case 'conexoes':
      return e.instagram === 'conectado'
        ? 'Instagram conectado'
        : e.instagram === 'atencao'
          ? 'Instagram precisa de atenção'
          : e.instagram === 'indisponivel'
            ? 'Instagram e WhatsApp indisponíveis'
            : e.instagram === 'desconectado'
              ? 'nada conectado'
              : 'Instagram e WhatsApp';
    case 'conta':
      return 'perfil, CRECI, marca';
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
