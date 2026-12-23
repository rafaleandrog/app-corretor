import { html, nothing, type TemplateResult } from 'lit';
import { ref } from 'lit/directives/ref.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { CANAIS, OPCOES_PARADO_DIAS, PAPEIS, PAPEIS_NA_TELA, TEMPERATURAS } from '../comum/crm';
import { ESTADOS_FILTRO, ROTULO_ESTADO, type EstadoLead } from '../comum/funil';
import { corQualidade, gesto, reais, ROTULO_TIPO_IMOVEL, SITUACAO_IMOVEL } from './apoio.js';

declare const urbiVerso: UrbiVersoAPI;

// Fundação visual (spec 2.6 princípio 14, 2.7, 11.5): o chip, o cartão de imóvel, o estado na URL
// e o padrão "uma ação principal + mais" que as telas compartilham, para nenhuma desenhar o seu.
// Reexportado por `apoio.ts`; as telas importam de lá.

type Cor = 'padrao' | 'sucesso' | 'erro' | 'alerta' | 'info';

export const TEMPERATURA: Record<(typeof TEMPERATURAS)[number], { rotulo: string; cor: Cor }> = {
  frio: { rotulo: 'Frio', cor: 'info' },
  morno: { rotulo: 'Morno', cor: 'alerta' },
  quente: { rotulo: 'Quente', cor: 'erro' },
};

export const ROTULO_PAPEL: Record<string, string> = {
  comprador: 'Comprador',
  proprietario: 'Proprietário',
  investidor: 'Investidor',
  parceiro: 'Parceiro',
  fornecedor: 'Fornecedor',
};

export const ROTULO_ORIGEM: Record<string, string> = {
  pagina: 'Minha página',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  portal: 'Portal imobiliário',
  indicacao: 'Indicação',
  rede: 'Rede',
  incorporadora: 'Incorporadora',
  placa: 'Placa',
  evento: 'Evento',
  importacao: 'Importação',
  outro: 'Outro',
};

const COR_ETAPA: Record<string, Cor> = { aberta: 'info', ganha: 'sucesso', perdida: 'padrao' };

/** Cor do estado do lead (#281): em andamento em `info`, fechado em `sucesso`, perdido neutro. */
const COR_ESTADO: Record<EstadoLead, Cor> = {
  novo: 'info', em_atendimento: 'info', visita: 'info', proposta: 'info', fechado: 'sucesso', perdido: 'padrao', sem_negocio: 'padrao',
};

export type TipoChip = 'temperatura' | 'papel' | 'origem' | 'etapa' | 'estado';

/**
 * Rótulo e cor de um chip. Etapa é linha do banco (o nome é do corretor), então vem como
 * `{ nome, tipo }`; os demais são o valor gravado. Valor desconhecido sai cru, em `padrao`.
 */
export function rotuloChip(tipo: TipoChip, valor: string | { nome: string; tipo: string }): { rotulo: string; cor: Cor } {
  if (typeof valor !== 'string') return { rotulo: valor.nome, cor: COR_ETAPA[valor.tipo] ?? 'padrao' };
  if (tipo === 'temperatura') return TEMPERATURA[valor as keyof typeof TEMPERATURA] ?? { rotulo: valor, cor: 'padrao' };
  if (tipo === 'estado') return { rotulo: ROTULO_ESTADO[valor as EstadoLead] ?? valor, cor: COR_ESTADO[valor as EstadoLead] ?? 'padrao' };
  const rotulos = tipo === 'papel' ? ROTULO_PAPEL : tipo === 'origem' ? ROTULO_ORIGEM : {};
  return { rotulo: rotulos[valor] ?? valor, cor: 'padrao' };
}

/** Opções de `urbi-select` na ordem do catálogo. Etapa não tem catálogo fixo. */
export function opcoesChip(tipo: Exclude<TipoChip, 'etapa'>): { valor: string; rotulo: string }[] {
  const valores: readonly string[] = tipo === 'temperatura' ? TEMPERATURAS : tipo === 'papel' ? PAPEIS : tipo === 'estado' ? ESTADOS_FILTRO : CANAIS;
  return valores.map((valor) => ({ valor, rotulo: rotuloChip(tipo, valor).rotulo }));
}

/** Papéis do filtro e do cadastro: só comprador e proprietário (spec 15.9, S11). */
export const opcoesPapelNaTela = () => PAPEIS_NA_TELA.map((valor) => ({ valor, rotulo: ROTULO_PAPEL[valor] }));

/** "Sem contato há N dias", iguais na Lista e no Quadro de Clientes. */
export const opcoesParado = () => OPCOES_PARADO_DIAS.map((d) => ({ valor: String(d), rotulo: `${d} dias` }));

/** Chip (`urbi-badge`) de temperatura, papel, origem, etapa ou estado; `motivo` vai no `title`. Sem valor (ou contato sem negócio), nada. */
export function chip(tipo: TipoChip, valor: string | { nome: string; tipo: string } | null | undefined, motivo?: string | null) {
  if (!valor || (tipo === 'estado' && valor === 'sem_negocio')) return nothing;
  const { rotulo, cor } = rotuloChip(tipo, valor);
  // Texto que a app não controla (nome da etapa, valor fora do catálogo) pede `quebra-linha` (ui-componentes-conteudo, badge).
  const livre = typeof valor !== 'string' || rotulo === valor;
  return html`<urbi-badge cor=${cor} title=${motivo ?? nothing} ?quebra-linha=${livre}>${rotulo}</urbi-badge>`;
}

/**
 * A tela está no celular (≤ 900 px, o corte dos primitivos de layout; ui.md § política mobile do fill).
 * Lido a cada desenho: a tela que muda de forma no celular (M1) pergunta aqui, sem CSS próprio.
 */
export const noCelular = (): boolean => !!consultaCelular()?.matches;

const consultaCelular = (): MediaQueryList | null =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 900px)') : null;

/**
 * Avisa quando a tela cruza o corte do celular (900 px), num sentido ou no outro (girar o telefone,
 * redimensionar a janela): a tela que muda de forma redesenha. Devolve quem desliga o aviso. Navegador sem
 * `matchMedia` ou sem `addEventListener` na consulta: não avisa (a forma se acerta no próximo desenho).
 */
export function escutarCelular(aoMudar: () => void): () => void {
  const consulta = consultaCelular();
  if (!consulta || typeof consulta.addEventListener !== 'function') return () => {};
  const ouvinte = () => aoMudar();
  consulta.addEventListener('change', ouvinte);
  return () => consulta.removeEventListener('change', ouvinte);
}

// Estado na URL (overview.md § Navegação SPA): a sub-rota vem de `href(subRota())`, a query é da
// tela. `replaceState` para filtro não empilhar uma entrada de histórico a cada tecla.

/** Aplica as mudanças: valor vazio tira a chave; `tirar` limpa chaves que a mudança invalida (a página, por exemplo). */
export function aplicarFiltros(filtros: URLSearchParams, mudancas: Record<string, string | number | null | undefined>, tirar: string[] = []) {
  for (const [k, v] of Object.entries(mudancas)) {
    if (v === null || v === undefined || v === '') filtros.delete(k);
    else filtros.set(k, String(v));
  }
  for (const k of tirar) filtros.delete(k);
  return filtros;
}

/** Endereço da sub-rota atual (ou de `rota`) com a query dada. */
export function urlComFiltros(filtros: URLSearchParams, rota = urbiVerso.subRota()) {
  const qs = filtros.toString();
  return `${urbiVerso.href(rota)}${qs ? `?${qs}` : ''}`;
}

/** Filtros da URL atual, para a tela guardar e passar a `filtrosNaUrl`. */
export const filtrosDaUrl = () => new URLSearchParams(window.location.search);

/** Aplica as mudanças em `filtros` e as reflete na URL sem empilhar histórico. */
export function filtrosNaUrl(filtros: URLSearchParams, mudancas: Record<string, string | number | null | undefined> = {}, tirar: string[] = []) {
  aplicarFiltros(filtros, mudancas, tirar);
  history.replaceState(history.state, '', urlComFiltros(filtros));
  return filtros;
}

export interface OpcoesAba {
  /** Parâmetro da query que guarda a aba (padrão `aba`; Clientes usa `visao`). */
  chave?: string;
  /** Caminho antigo → aba que ele abre (`/funil` → `quadro`), quando a query não diz. */
  apelidos?: Record<string, string>;
  /** Rota canônica da tela: gravar a aba num apelido leva a barra para ela. */
  rota?: string;
}

/** Sub-rota atual sem a barra final (`/funil/` e `/funil` são o mesmo endereço). */
const subAtual = () => urbiVerso.subRota().replace(/(.)\/+$/, '$1') || '/';

/** Aba do `urbi-abas` lida da query, depois do apelido do caminho; fora da lista, a primeira (pedido ao shell 8). */
export function abaDaUrl(abas: string[], { chave = 'aba', apelidos = {} }: OpcoesAba = {}) {
  const naQuery = filtrosDaUrl().get(chave);
  const aba = naQuery ?? apelidos[subAtual()] ?? '';
  return abas.includes(aba) ? aba : abas[0];
}

/** Reflete a aba escolhida na query (vazia tira a chave), mantendo os demais parâmetros. */
export function abaNaUrl(aba: string, { chave = 'aba', rota }: OpcoesAba = {}) {
  const filtros = aplicarFiltros(filtrosDaUrl(), { [chave]: aba });
  history.replaceState(history.state, '', urlComFiltros(filtros, rota));
  return filtros;
}

// Uma fileira de filtros por tela (rodada 5, G5): busca, até cinco atalhos e o botão "Filtros" para o resto.
// Uso, no `render` da tela (todas as partes são opcionais):
//   filtros({
//     busca: { dica: 'Buscar por nome ou telefone' },                 // grava `?busca=`
//     chave: 'pronto',                                                // o parâmetro que os atalhos gravam
//     opcoes: [{ id: 'todos', rotulo: 'Todos', valor: '' }, { id: 'novos', rotulo: 'Novos' }],
//     mais: { campos: [{ nome: 'origem', tipo: 'selecao', rotulo: 'Origem', placeholder: 'Todas', opcoes }] },
//     aoMudar: (mudancas) => this.filtrar(mudancas),                  // a URL já foi gravada: reler e redesenhar
//   })
// A peça lê os valores da URL a cada desenho e grava nela (`filtrosNaUrl`, sem empilhar histórico).
// O mesmo parâmetro pode servir aos atalhos e a um campo: valor de atalho não conta como critério do formulário.

/** O que cabe de atalhos na fileira (REGRAS § 5); o resto vai para "Filtros". */
export const MAX_ATALHOS = 5;

export interface OpcaoAtalho {
  id: string;
  rotulo: string;
  /** O que vai para a URL; sem ele, o `id`. Vazio tira o parâmetro ("Todos"). */
  valor?: string;
}

export type OpcoesFiltros = {
  /**
   * Sem `busca`, a fileira não tem campo (Funil, períodos). `rotulo` é o nome do campo (todo campo tem um, #192;
   * padrão `Buscar`); `chave`, o parâmetro da URL (padrão `busca`).
   */
  busca?: { dica: string; rotulo?: string; chave?: string };
  /** O id do atalho ativo; sem ele, sai da URL (pelo valor ou pelo id). Vazio: nenhum. */
  ativo?: string;
  /**
   * Os critérios do botão "Filtros": os campos do `urbiVerso.formulario`, com o `nome` igual ao parâmetro da URL.
   * O valor inicial é o da URL; `valor` no campo (até `null`, `false` ou vazio) vale no lugar dele. A contagem
   * do botão são os critérios na URL; no parâmetro dos atalhos, o valor de um atalho não é critério.
   */
  mais?: { campos: CampoFormulario[]; mensagem?: string };
  /** Parâmetros que toda mudança apaga, além do que ela grava (padrão: a paginação). */
  tirar?: string[];
  /** Chamada depois de gravar a URL, só com o que mudou (vazio = tirado); no formulário, contra o valor inicial. É aqui que a tela recarrega. */
  aoMudar: (mudancas: Record<string, string>) => void;
} & (
  | { /** Os atalhos, até cinco, um só ativo. */ opcoes: OpcaoAtalho[]; chave: string }
  | { opcoes?: undefined; chave?: undefined }
);

const valorDoAtalho = (o: OpcaoAtalho) => o.valor ?? o.id;

/** O valor do campo na URL, no tipo que o formulário espera. */
function valorNaUrl(campo: CampoFormulario, url: URLSearchParams) {
  const v = url.get(campo.nome);
  if (campo.tipo === 'booleano') return v === 'true';
  if (campo.tipo === 'numero' || campo.tipo === 'busca') return v ? Number(v) : null;
  return v || null;
}

/** O valor do formulário na forma em que vai para a URL (vazio = tirado). */
const paraUrl = (v: unknown) => (v === null || v === undefined || v === false ? '' : String(v));

export function filtros({ busca, opcoes, chave, ativo, mais, tirar = ['pagina'], aoMudar }: OpcoesFiltros): TemplateResult {
  const url = filtrosDaUrl();
  const gravar = (mudancas: Record<string, string>) => {
    filtrosNaUrl(filtrosDaUrl(), mudancas, tirar.filter((k) => !(k in mudancas)));
    aoMudar(mudancas);
  };
  const chaveBusca = busca?.chave ?? 'busca';
  const atalhos = opcoes?.slice(0, MAX_ATALHOS) ?? [];
  const atalhoDe = (v: string) => atalhos.find((o) => valorDoAtalho(o) === v) ?? atalhos.find((o) => o.id === v);
  // Os critérios do formulário: a URL sem o valor que é de um atalho.
  const criterios = (u: URLSearchParams) => {
    if (chave && atalhoDe(u.get(chave) ?? '')) u.delete(chave);
    return u;
  };
  const doFormulario = criterios(filtrosDaUrl());
  const ligados = mais?.campos.filter((c) => doFormulario.get(c.nome) && !(c.tipo === 'booleano' && doFormulario.get(c.nome) !== 'true')).length ?? 0;
  const abrir = async () => {
    if (!mais) return;
    // Conta trocada com o formulário aberto: o que se escolheu nele não vale para a outra.
    const g = gesto();
    let v;
    let campos: CampoFormulario[];
    try {
      const atual = criterios(filtrosDaUrl());
      campos = mais.campos.map((c) => ({ ...c, valor: c.valor !== undefined ? c.valor : valorNaUrl(c, atual) }) as CampoFormulario);
      v = await g.esperar(urbiVerso.formulario({
        titulo: 'Filtros',
        ...(mais.mensagem ? { mensagem: mais.mensagem } : {}),
        rotuloConfirmar: 'Aplicar',
        campos,
      }));
    } catch (e) {
      if (g.encerrado(e)) return;
      throw e;
    }
    if (!v) return;
    const mudancas = Object.fromEntries(campos.filter((c) => paraUrl(v[c.nome]) !== paraUrl(c.valor)).map((c) => [c.nome, paraUrl(v[c.nome])]));
    if (Object.keys(mudancas).length) gravar(mudancas);
  };
  return html`<urbi-linha alinhar="fim" quebrar>
    ${busca
      ? html`<urbi-input label=${busca.rotulo ?? 'Buscar'} icone="fa-solid fa-magnifying-glass" placeholder=${busca.dica} valor=${url.get(chaveBusca) ?? ''}
          @urbi:input-change=${(e: CustomEvent) => gravar({ [chaveBusca]: String(e.detail.valor ?? '') })}></urbi-input>`
      : nothing}
    ${opcoes
      ? html`<urbi-chips-atalho .opcoes=${atalhos.map(({ id, rotulo }) => ({ id, rotulo }))}
          ativo=${ativo ?? atalhoDe(url.get(chave) ?? '')?.id ?? ''}
          @urbi:chip-atalho:click=${(e: CustomEvent) => {
            const o = opcoes.find((x) => x.id === e.detail.id);
            if (o) gravar({ [chave]: valorDoAtalho(o) });
          }}></urbi-chips-atalho>`
      : nothing}
    ${mais
      ? html`<urbi-botao variante="fantasma" icone="fa-solid fa-sliders" @click=${() => void abrir()}>Filtros${ligados ? ` (${ligados})` : ''}</urbi-botao>`
      : nothing}
  </urbi-linha>`;
}

// Cartão de imóvel nas telas autenticadas: `urbi-card` + `urbi-avatar` grande como capa. Exceção
// nomeada D-65 até o shell oferecer cartão com capa (pedidos ao shell, item 7).

export interface ImovelCartao {
  id: number;
  codigo: string;
  titulo: string | null;
  tipo: string;
  situacao: string;
  bairro: string | null;
  cidade: string | null;
  preco_c: number | null;
  capa_url: string | null;
  quartos?: number | null;
  area_util_m2?: number | null;
  area_total_m2?: number | null;
  vagas?: number | null;
  publicavel?: boolean;
  qualidade?: { nota: number; faltas?: string[] };
  /** Números dos últimos 90 dias (B4); ausente ou `null` quando a rota não os dá. */
  numeros_90d?: { visitas_ficha: number; contatos: number; visitas: number; propostas: number; taxa_contato: { texto: string; forma: string } } | null;
  publicado_pagina?: boolean;
}

export function cartaoImovel(i: ImovelCartao, aoAbrir?: (i: ImovelCartao) => void): TemplateResult {
  const s = SITUACAO_IMOVEL[i.situacao] ?? { rotulo: i.situacao, cor: 'padrao' };
  const area = i.area_util_m2 ?? i.area_total_m2;
  const local = [i.bairro, i.cidade].filter(Boolean).join(', ');
  const numeros = [
    i.quartos ? { icone: 'fa-solid fa-bed', texto: `${i.quartos} ${i.quartos === 1 ? 'quarto' : 'quartos'}` } : null,
    area ? { icone: 'fa-solid fa-ruler-combined', texto: `${area} m²` } : null,
    i.vagas ? { icone: 'fa-solid fa-car', texto: `${i.vagas} ${i.vagas === 1 ? 'vaga' : 'vagas'}` } : null,
  ].filter((n): n is { icone: string; texto: string } => n !== null);
  return html`<urbi-card expandir ?clicavel=${!!aoAbrir} titulo=${`${i.codigo} · ${i.titulo ?? ROTULO_TIPO_IMOVEL[i.tipo] ?? i.tipo}`}
    @urbi:card-click=${() => aoAbrir?.(i)}>
    <urbi-stack>
      <urbi-avatar nome=${i.codigo} foto=${i.capa_url ?? ''} icone=${i.capa_url ? '' : 'fa-solid fa-image'} tamanho="160"></urbi-avatar>
      <urbi-prosa papel="secao">${i.preco_c ? reais(i.preco_c) : 'sob consulta'}</urbi-prosa>
      ${local ? html`<urbi-prosa papel="secundario">${local}</urbi-prosa>` : nothing}
      ${numeros.length
        ? html`<urbi-linha quebrar>${numeros.map((n) => html`<urbi-icone classe=${n.icone}></urbi-icone><urbi-prosa inline>${n.texto}</urbi-prosa>`)}</urbi-linha>`
        : nothing}
      <urbi-linha quebrar>
        <urbi-badge cor=${s.cor}>${s.rotulo}</urbi-badge>
        ${i.publicavel ? html`<urbi-badge cor="sucesso">Na página</urbi-badge>` : nothing}
        ${i.qualidade ? html`<urbi-badge cor=${corQualidade(i.qualidade.nota)} title="Qualidade do anúncio">${i.qualidade.nota}</urbi-badge>` : nothing}
      </urbi-linha>
    </urbi-stack>
  </urbi-card>`;
}

// Uma ação principal + "mais" (princípio 14): o botão do que se faz quase sempre, e o resto num
// `urbi-dropdown`. Cada item ouve o próprio `urbi:dropdown-select`.

export interface Acao {
  rotulo: string;
  icone?: string;
  perigo?: boolean;
  /** Link para sub-rota da app (só na ação principal). */
  sub?: string;
  aoEscolher?: () => void;
}

/**
 * Escolha num menu (Criar, "mais"): fecha o menu antes de agir (#182, item 3). O formulário ou a tela
 * nova abrem com o menu já fechado, em vez de ficar por cima deles (`aberto` é a prop do `urbi-dropdown`).
 */
export function fecharMenu(ev: Event) {
  const menu = (ev.target as HTMLElement | null)?.closest?.('urbi-dropdown') as (HTMLElement & { aberto?: boolean }) | null;
  if (menu) menu.aberto = false;
}

export function acoesComMais(principal: Acao, secundarias: Acao[]): TemplateResult {
  const botao = principal.sub
    ? html`<urbi-botao icone=${principal.icone ?? nothing} href=${urbiVerso.href(principal.sub)}>${principal.rotulo}</urbi-botao>`
    : html`<urbi-botao icone=${principal.icone ?? nothing} @click=${() => principal.aoEscolher?.()}>${principal.rotulo}</urbi-botao>`;
  return html`<urbi-linha>
    ${botao}
    ${secundarias.length
      ? html`<urbi-dropdown flutuante>
          <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis">Mais</urbi-botao>
          <div slot="menu">
            ${secundarias.map(
              (a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo}
                @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), a.sub ? urbiVerso.navegarSub(a.sub) : a.aoEscolher?.())}>${a.rotulo}</urbi-dropdown-item>`,
            )}
          </div>
        </urbi-dropdown>`
      : nothing}
  </urbi-linha>`;
}

// Item selecionado na lista (spec 11.0.2): `?item=<id>` por `replaceState`, como os filtros. Recarregar
// a página ou abrir o link reabre o mesmo item no centro e na direita.

/** Id do item selecionado na URL atual (texto: a lista pode ter ids que não são números). */
export const itemDaUrl = (): string | null => filtrosDaUrl().get('item') || null;

/** Grava (ou tira, com vazio) o item selecionado, mantendo os filtros e sem empilhar histórico. */
export const itemNaUrl = (id: string | number | null) => filtrosNaUrl(filtrosDaUrl(), { item: id });

/**
 * Pedido do menu Criar (`?criar=<tipo>`) para a tela que abre a criação. Consome o parâmetro (sai
 * da URL, para recarregar não abrir de novo) e diz se o pedido era este.
 */
export function pedidoDeCriar(tipo: string): boolean {
  const filtros = filtrosDaUrl();
  if (filtros.get('criar') !== tipo) return false;
  filtrosNaUrl(filtros, {}, ['criar']);
  return true;
}

// CRECI opcional (D-93): quando falta, o mesmo aviso discreto em toda tela que o mostra, com o atalho
// para Ajustes › Conta e marca. Nunca é pendência nem trava nada. O texto é o de `comum/conta.ts`.

import { AVISO_CRECI } from '../comum/conta';

export function avisoCreci(): TemplateResult {
  return html`<urbi-linha quebrar>
    <urbi-prosa papel="dica">${AVISO_CRECI}</urbi-prosa>
    <urbi-botao variante="fantasma" icone="fa-solid fa-id-badge" href=${urbiVerso.href('/ajustes/conta')}>Ajustes › Conta e marca</urbi-botao>
  </urbi-linha>`;
}

/**
 * Escolha única com explicação (os "rádios" da referência: repetidos no Importar, tom de voz da marca,
 * estilo do Negociador). O SDK 100 não tem rádio nem grupo de opções: cada opção é um `urbi-card
 * clicavel` com o círculo marcado no ícone e a explicação no corpo; a escolhida leva o selo "em uso"
 * (ou o rótulo dado). Diferença de primitivo registrada (D-124; pedido ao shell 29).
 */
export function escolhaUnica<T extends string>(
  opcoes: readonly { id: T; rotulo: string; explicacao: string; exemplo?: string }[],
  ativo: T,
  aoEscolher: (id: T) => void,
  { selo = 'em uso', desabilitado = false, nome = 'Escolha uma opção' }: { selo?: string; desabilitado?: boolean; nome?: string } = {},
): TemplateResult {
  const escolher = (id: T) => {
    if (!desabilitado && id !== ativo) aoEscolher(id);
  };
  // Grupo de rádio (WAI-ARIA): o host de cada `urbi-card` é o radio (role, tabindex e teclado vão no
  // host, sem wrapper nem CSS). O contêiner é o pai das opções (grid/stack da tela, que o helper não
  // possui): o role="radiogroup" e o nome vão nele pela primeira opção, que é a âncora.
  const marcarGrupo = (el?: Element) => {
    const grupo = el?.parentElement;
    if (!grupo) return;
    grupo.setAttribute('role', 'radiogroup');
    grupo.setAttribute('aria-label', nome);
  };
  const teclado = (i: number) => (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || desabilitado) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      escolher(opcoes[i].id);
      return;
    }
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const alvo = e.key === 'Home' ? 0 : e.key === 'End' ? opcoes.length - 1 : passo ? (i + passo + opcoes.length) % opcoes.length : -1;
    if (alvo < 0) return;
    e.preventDefault();
    const irmaos = (e.currentTarget as Element).parentElement?.querySelectorAll(':scope > [role="radio"]');
    (irmaos?.[alvo] as HTMLElement | undefined)?.focus();
    escolher(opcoes[alvo].id);
  };
  const haAtivo = opcoes.some((o) => o.id === ativo);
  return html`${opcoes.map(
    (o, i) => html`<urbi-card ${i === 0 ? ref(marcarGrupo) : nothing} ?clicavel=${!desabilitado} titulo=${o.rotulo} icone=${o.id === ativo ? 'fa-solid fa-circle-dot' : 'fa-regular fa-circle'}
      role="radio" aria-checked=${o.id === ativo ? 'true' : 'false'} aria-disabled=${desabilitado ? 'true' : 'false'}
      tabindex=${o.id === ativo || (!haAtivo && i === 0) ? '0' : '-1'}
      @keydown=${teclado(i)}
      @urbi:card-click=${() => escolher(o.id)}>
      ${o.id === ativo ? html`<urbi-linha><urbi-badge cor="sucesso">${selo}</urbi-badge></urbi-linha>` : nothing}
      <urbi-prosa papel="secundario">${o.explicacao}</urbi-prosa>
      ${o.exemplo ? html`<urbi-prosa papel="dica">${o.exemplo}</urbi-prosa>` : nothing}
    </urbi-card>`,
  )}`;
}
