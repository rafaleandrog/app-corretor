// Endereços das telas do corretor (spec 11.0.5, D-103): cada sub-rota abre uma tela, e os caminhos
// antigos continuam como apelidos, porque o SDK não redireciona. Puro, sem lit nem `urbiVerso`, para
// o teste conferir cada apelido sem montar a app. A tabela `TELAS` de `index.ts` liga a chave à tela.

export type ChaveTela =
  | 'hoje'
  | 'para_voce'
  | 'conversas'
  | 'clientes'
  | 'importar'
  | 'cliente'
  | 'imoveis'
  | 'imovel'
  | 'novo_imovel'
  | 'empreendimento'
  | 'estudio'
  | 'pagina'
  | 'numeros'
  | 'ajustes'
  | 'negociacoes'
  | 'corretores';

export const ENDERECOS: Record<string, ChaveTela> = {
  '/': 'hoje',
  // Apelido: a spec chama Hoje de `/hoje` (11.1 P01); a tela mora na raiz.
  '/hoje': 'hoje',
  // Apelido: a Agenda virou a aba Agenda de Hoje (D-82).
  '/agenda': 'hoje',
  // Para você (I4): fora do menu; abre pelo Início (lista "Para você" e "Ver e desfazer") e pela notificação
  // de entrada (`?item=<id>`).
  '/para-voce': 'para_voce',
  // Apelido: o Assistente saiu do menu e abre na coluna de contexto (D-109); `/assistente` abre Hoje com ele aberto.
  '/assistente': 'hoje',
  // Conversas (P02, D-116): a caixa de conversas, sem WhatsApp até o bloco 6. Fora do menu (#287) e
  // congelada atrás de `mostrar_recursos_congelados`; o endereço continua resolvendo (`destinoCongelado`).
  '/conversas': 'conversas',
  '/clientes': 'clientes',
  // Apelido: o Funil virou a visão Funil de Clientes (D-83).
  '/funil': 'clientes',
  '/clientes/importar': 'importar',
  '/imoveis': 'imoveis',
  // Apelido: Empreendimentos virou a aba Empreendimentos de Imóveis (D-84); congelada (#287).
  '/empreendimentos': 'imoveis',
  // Novo imóvel em 4 passos (P07, M3); `?item=<id>` retoma um rascunho e `?passo=` abre o passo.
  '/imoveis/novo': 'novo_imovel',
  '/estudio': 'estudio',
  '/pagina': 'pagina',
  // Apelido: Minha página virou Página (spec 11.1, P09).
  '/minha-pagina': 'pagina',
  // Números saiu do menu (#287), mas não é congelado: abre sempre, a um toque do Hoje.
  '/numeros': 'numeros',
  // Apelido: Desempenho virou Números (D-103).
  '/desempenho': 'numeros',
  '/ajustes': 'ajustes',
  // Apelidos: os endereços antigos abrem Ajustes na aba certa. `/ajustes/conexoes` é também o
  // retorno do Instagram cadastrado na Meta (`?code=&state=`).
  '/conta': 'ajustes',
  '/ajustes/conta': 'ajustes',
  '/ajustes/agentes': 'ajustes',
  '/ajustes/marca': 'ajustes',
  '/ajustes/conexoes': 'ajustes',
  '/ajustes/whatsapp': 'ajustes',
  '/ajustes/instagram': 'ajustes',
  '/ajustes/equipe': 'ajustes',
  '/ajustes/avisos': 'ajustes',
  '/ajustes/funil': 'ajustes',
  '/ajustes/atendimento': 'ajustes',
  '/ajustes/mensageiro': 'ajustes',
  '/ajustes/negociador': 'ajustes',
  '/ajustes/privacidade': 'ajustes',
  // Clientes › Negociações sem o resto de Clientes: o menu do negociador humano (D7, spec 11.6).
  '/negociacoes': 'negociacoes',
  '/corretores': 'corretores',
};

/** Uma linha da tabela de redirecionamento (roteiro da rodada 5, § 12.4). */
export interface Redirecionamento {
  /** Sub-rota de hoje, sem a barra no fim. */
  de: string;
  /** Só com esta query (sem ela, a sub-rota inteira). */
  quando?: (q: URLSearchParams) => boolean;
  /** Para onde o endereço leva agora. Os parâmetros daqui só entram onde a query recebida não os trouxe. */
  para: string;
  /** Parâmetros que o destino substitui: saem antes. Todos os outros (`item`, `code`, `state`…) seguem. */
  troca?: string[];
  /** O destino do roteiro, quando ele ainda não existe: a issue da tela troca o `para` por ele. */
  final?: { para: string; issue: number };
}

/** `/numeros` sem relatório, ou na Conversão: os outros relatórios seguem na tela Números. */
const naConversao = (q: URLSearchParams) => (q.get('relatorio') ?? q.get('item') ?? 'conversao') === 'conversao';
const comAba = (aba: string) => (q: URLSearchParams) => q.get('aba') === aba;

/**
 * Endereços antigos do corretor e o lugar de cada um (roteiro § 12.4). `redirecionar` troca a barra ao chegar, sem
 * empilhar histórico. Destino que nasce numa issue de tela fica em `final`; até lá o endereço abre o de hoje.
 * Fora da tabela, porque o destino depende de id, de papel ou de interruptor: `fichaCanonica` (`/clientes/7`),
 * `negociacoesCanonica` (`/negociacoes`), `destinoCongelado` (`/conversas`, `/empreendimentos`) e `/assistente`,
 * que abre o Início com o Assistente (index.ts).
 */
export const REDIRECIONAMENTOS: readonly Redirecionamento[] = [
  { de: '/agenda', para: '/?aba=agenda', final: { para: '/?aba=tarefas', issue: 455 } },
  { de: '/', quando: comAba('agenda'), para: '/?aba=agenda', final: { para: '/?aba=tarefas', issue: 455 } },
  { de: '/desempenho', para: '/numeros' },
  { de: '/numeros', quando: naConversao, para: '/numeros', final: { para: '/?aba=conversao', issue: 455 } },
  { de: '/funil', para: '/clientes?visao=funil' },
  { de: '/minha-pagina', para: '/pagina' },
  { de: '/conta', para: '/ajustes?aba=conta' },
  { de: '/ajustes/conta', para: '/ajustes?aba=conta' },
  { de: '/ajustes/marca', para: '/ajustes?aba=conta' },
  { de: '/ajustes', quando: comAba('marca'), troca: ['aba'], para: '/ajustes?aba=conta' },
  { de: '/ajustes/agentes', para: '/ajustes?aba=agentes' },
  { de: '/ajustes/whatsapp', para: '/ajustes?aba=whatsapp' },
  { de: '/ajustes/instagram', para: '/ajustes?aba=instagram' },
  // O retorno do Instagram cadastrado na Meta: `code`, `state` e `error` seguem para a seção (telas/conexoes.ts).
  { de: '/ajustes/conexoes', para: '/ajustes?aba=instagram' },
  { de: '/ajustes', quando: comAba('conexoes'), troca: ['aba'], para: '/ajustes?aba=instagram' },
  { de: '/ajustes/equipe', para: '/ajustes?aba=equipe' },
  { de: '/ajustes/avisos', para: '/ajustes?aba=avisos' },
  { de: '/ajustes/funil', para: '/ajustes?aba=funil' },
  { de: '/ajustes/atendimento', para: '/ajustes?aba=atendimento' },
  { de: '/ajustes/privacidade', para: '/ajustes?aba=privacidade' },
  { de: '/ajustes/negociador', para: '/ajustes?aba=negociador' },
  { de: '/ajustes/mensageiro', para: '/ajustes?aba=agentes&agente=mensageiro' },
  { de: '/ajustes', quando: comAba('conectar-agente'), troca: ['aba', 'agente'], para: '/ajustes?aba=agentes&agente=meu_agente' },
  { de: '/ajustes', quando: comAba('atendente'), troca: ['aba', 'agente'], para: '/ajustes?aba=agentes&agente=atendente_site' },
];

const partir = (endereco: string): [string, string] => {
  const i = endereco.indexOf('?');
  return i < 0 ? [endereco, ''] : [endereco.slice(0, i), endereco.slice(i)];
};

/** O endereço novo (com a query) de um endereço antigo, ou `null` quando ele já é o certo. */
export function redirecionar(sub: string, busca = '', tabela = REDIRECIONAMENTOS): string | null {
  const inicial = normalizar(sub);
  let caminho = inicial;
  let q = new URLSearchParams(busca);
  const chegada = q.toString();
  // Um destino pode ser, ele mesmo, um endereço da tabela (`/desempenho` → `/numeros` → a aba do Início).
  for (let passo = 0; passo < 4; passo++) {
    const linha = tabela.find((r) => r.de === caminho && (!r.quando || r.quando(q)));
    if (!linha) break;
    const [para, padrao] = partir(linha.para);
    const nova = new URLSearchParams(q);
    for (const k of linha.troca ?? []) nova.delete(k);
    for (const [k, v] of new URLSearchParams(padrao)) if (!nova.has(k)) nova.set(k, v);
    if (para === caminho && nova.toString() === q.toString()) break;
    caminho = para;
    q = nova;
  }
  if (caminho === inicial && q.toString() === chegada) return null;
  return `${caminho}${q.size ? `?${q}` : ''}`;
}

/**
 * O endereço pelo qual o Assistente conhece a tela (`TELAS_APP`, comum/assistente.ts): lá, a seção de Ajustes, a
 * Agenda, o Funil e o Mensageiro têm nome de caminho; na barra, eles são `?aba=`, `?visao=` e `?agente=`.
 */
export function enderecoDoAssistente(sub: string, busca = ''): string {
  const q = new URLSearchParams(busca);
  const aba = q.get('aba') ?? '';
  if (sub === '/clientes' && q.get('visao') === 'funil') return '/funil';
  if (sub === '/ajustes' && aba === 'agentes' && q.get('agente') === 'mensageiro') return '/ajustes/mensageiro';
  if (sub === '/ajustes' && /^[a-z]+$/.test(aba)) return ENDERECOS[`/ajustes/${aba}`] ? `/ajustes/${aba}` : sub;
  return sub === '/' && aba === 'agenda' ? '/agenda' : sub;
}

const COM_ID: Record<string, ChaveTela> = { clientes: 'cliente', imoveis: 'imovel', empreendimentos: 'empreendimento' };

/** `/conta/` e `/conta` são a mesma tela; a raiz continua `/`. */
export const normalizar = (sub: string) => (sub.length > 1 ? sub.replace(/\/+$/, '') : sub) || '/';

/**
 * Rota exata primeiro; depois as de id numérico (`/clientes/:id`, `/imoveis/:id`, `/empreendimentos/:id`).
 * `/clientes/:id` é apelido da ficha na Lista (`fichaCanonica`): o app troca o endereço ao chegar.
 */
export function resolverEndereco(sub: string): { chave?: ChaveTela; param?: string } {
  const s = normalizar(sub);
  if (ENDERECOS[s]) return { chave: ENDERECOS[s] };
  const m = s.match(/^\/(clientes|imoveis|empreendimentos)\/(\d+)$/);
  return m ? { chave: COM_ID[m[1]], param: m[2] } : {};
}

/**
 * Contato do `?item=` de Clientes (`?item=7`, spec 11.0.2). O `item` só é contato na Lista: a chave
 * `visao` ausente ou `lista`. Em qualquer outra (`quadro`, `negociacoes` ou valor desconhecido) o `item`
 * é de outra coisa (a notificação de negociação abre `?visao=negociacoes&item=<negociacao_id>`) e nenhuma
 * ficha abre. Regra única: a tela de Clientes e `contatoDoEndereco` usam esta função.
 */
export function contatoDoItem(busca = ''): number | null {
  const q = new URLSearchParams(busca);
  const visao = q.get('visao');
  if (visao !== null && visao !== 'lista') return null;
  const item = q.get('item') ?? '';
  return /^\d+$/.test(item) ? Number(item) : null;
}

/**
 * Query depois de trocar a visão de Clientes (`para`: `lista` ou `quadro`), a partir da `busca` atual e da
 * visão `atual` que a tela mostra (já com o apelido `/funil`). Os demais parâmetros ficam. Ir à Lista só
 * mantém o `item` que já era contato na Lista (`contatoDoItem` e `atual === 'lista'`): um `item` que veio com
 * outra visão (`negociacoes`, `quadro`, desconhecida) ou que passou pelo Funil é de outra coisa e sai.
 * Clicar na visão em que já se está não desfaz a seleção. Regra única de `trocarVisao`.
 */
export function buscaDaVisao(busca: string, atual: string, para: string): string {
  const q = new URLSearchParams(busca);
  if (para === 'lista') {
    if (!(atual === 'lista' && contatoDoItem(busca) !== null)) q.delete('item');
    q.delete('visao');
  } else q.set('visao', para);
  return q.toString();
}

/**
 * Contato em foco no endereço (ficha aberta), para o Assistente e o Criar levarem o contexto: o item
 * selecionado na Lista de Clientes (`contatoDoItem`) ou o caminho antigo `/clientes/7`. `/funil` vale como
 * `/clientes`: é o nome que o Assistente guarda da visão Funil (`enderecoDoAssistente`), e a visão troca sem
 * trocar de tela.
 */
export function contatoDoEndereco(sub: string, busca = ''): number | null {
  const s = normalizar(sub);
  const m = s.match(/^\/clientes\/(\d+)$/);
  if (m) return Number(m[1]);
  return s === '/clientes' || s === '/funil' ? contatoDoItem(busca) : null;
}

/**
 * Ficha do cliente pelo caminho antigo (`/clientes/7?sugerir=1`): o endereço canônico é a Lista com o
 * item selecionado (P04, `/clientes?item=7&sugerir=1`). Devolve a query nova, ou `null` se o caminho
 * não é o antigo. A visão vai para Lista, porque a ficha mora nela.
 */
export function fichaCanonica(sub: string, busca = ''): string | null {
  const m = normalizar(sub).match(/^\/clientes\/(\d+)$/);
  if (!m) return null;
  const q = new URLSearchParams(busca);
  q.delete('visao');
  q.set('item', m[1]);
  return `?${q}`;
}

/**
 * P15 (D-96): o endereço `/negociacoes` aberto pelo corretor é apelido da visão Negociações de Clientes
 * (`/clientes?visao=negociacoes&item=<id>`). Devolve a query nova, ou `null` se não é `/negociacoes`.
 */
export function negociacoesCanonica(sub: string, busca = ''): string | null {
  if (normalizar(sub) !== '/negociacoes') return null;
  const q = new URLSearchParams(busca);
  const out = new URLSearchParams({ visao: 'negociacoes' });
  for (const [k, v] of q) if (k !== 'visao' && k !== 'item') out.append(k, v); // demais filtros seguem
  const item = Number(q.get('item'));
  if (Number.isInteger(item) && item > 0) out.set('item', String(item));
  return `?${out}`;
}

/**
 * Menu do corretor com os nomes do Padrão B (D-103): os 6 itens do MVP v2 (#287, decisão do dono de
 * 03/12/2026). Conversas virou a aba Conversa da ficha e Números fica a um toque do Início ("Ver relatório
 * completo"); os dois endereços continuam abrindo (`ENDERECOS`). Espelha o `nav` do manifesto (D-114;
 * testes/menu.test.ts confere que são os mesmos itens); o `nav` traz a mais só Equipe da plataforma ›
 * Corretores, que não tem outro caminho. O `nav` é estático (sem condição por parâmetro): o item só volta
 * por `versao` ou pelo nav condicional pedido ao shell.
 */
export const MENU: { titulo: string; rota: string; icone: string }[] = [
  { titulo: 'Início', rota: '/', icone: 'fa-solid fa-house' },
  { titulo: 'Clientes', rota: '/clientes', icone: 'fa-solid fa-address-book' },
  { titulo: 'Imóveis', rota: '/imoveis', icone: 'fa-solid fa-building' },
  { titulo: 'Estúdio', rota: '/estudio', icone: 'fa-solid fa-wand-magic-sparkles' },
  { titulo: 'Página', rota: '/pagina', icone: 'fa-solid fa-globe' },
  { titulo: 'Ajustes', rota: '/ajustes', icone: 'fa-solid fa-sliders' },
];

/** A conversa do cliente mora na aba Conversa da ficha (#286): o mesmo endereço da `main`. */
export const enderecoDaConversaNaFicha = (contatoId: number) => `/clientes?item=${contatoId}&secao=conversa`;

/**
 * Destino de um endereço de recurso congelado (#287) com o interruptor desligado, ou `null` quando ele abre:
 * - `/conversas` (com ou sem `?item=`): a tela não abre. Com `item` numérico, `conversa` diz qual conversa
 *   procurar para levar à ficha do cliente (aba Conversa); sem, vai à lista de Clientes.
 * - `/empreendimentos`, `/empreendimentos/:id` e `/imoveis?aba=empreendimentos`: a carteira de Imóveis, com
 *   o aviso de congelado. Os demais filtros de Imóveis saem com a aba (eram dela).
 */
export function destinoCongelado(
  sub: string,
  busca: string,
  recursos: { conversas: boolean; empreendimentos: boolean },
): { para: string; conversa?: number; aviso?: 'empreendimentos' } | null {
  const s = normalizar(sub);
  const q = new URLSearchParams(busca);
  if (!recursos.conversas && s === '/conversas') {
    const item = q.get('item') ?? '';
    return /^\d+$/.test(item) && Number(item) > 0 ? { para: '/clientes', conversa: Number(item) } : { para: '/clientes' };
  }
  if (!recursos.empreendimentos) {
    const daAba = s === '/imoveis' && q.get('aba') === 'empreendimentos';
    if (s === '/empreendimentos' || /^\/empreendimentos\/\d+$/.test(s) || daAba) return { para: '/imoveis', aviso: 'empreendimentos' };
  }
  return null;
}

/**
 * Menu do negociador humano (papel `negociador`, D7, spec 5.1 e 11.6; D-125): só as negociações
 * atribuídas a ele. A app abre direto nelas e qualquer outra rota redireciona para lá
 * (`destinoDoNegociador`). O `nav` do manifesto não filtra por papel (pedido ao shell 25).
 */
export const MENU_NEGOCIADOR: { titulo: string; rota: string; icone: string }[] = [
  { titulo: 'Negociações', rota: '/negociacoes', icone: 'fa-solid fa-handshake' },
];

/**
 * D-125: para quem tem só o papel `negociador`, toda rota da app que não é a das Negociações vai para
 * ela. O link de uma notificação de negociação (`/clientes?visao=negociacoes&item=<id>`) chega na mesma
 * negociação (`/negociacoes?item=<id>`); o resto abre a lista. `null` = já está nas Negociações.
 */
export function destinoDoNegociador(sub: string, busca: string): string | null {
  if (sub === '/negociacoes') return null;
  const q = new URLSearchParams(busca);
  const item = Number(q.get('item'));
  const daNegociacao = (sub === '/clientes' && q.get('visao') === 'negociacoes') || sub.startsWith('/negociacoes');
  return `/negociacoes${daNegociacao && Number.isInteger(item) && item > 0 ? `?item=${item}` : ''}`;
}
