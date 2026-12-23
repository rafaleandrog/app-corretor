// Rodada 5 — peças comuns a todas as telas do mockup. Só primitivos `urbi-*`; nenhum CSS, nenhum `style=`.
// Cada função aqui vira (ou já é) uma função de `apps/portal_corretor/frontend/` — o nome de destino está no comentário.
import { html, nothing } from 'lit';

// ---------------------------------------------------------------- dados de exemplo (specs/telas_padrao_b.md § 5)
export const CORRETOR = { nome: 'Rafael Gualberto', primeiro: 'Rafael' };
export const HOJE = 'quarta, 23 de dezembro';

export const CLIENTES = [
  { id: 1, nome: 'Ana Ribeiro', temperatura: 'Quente', etapa: 'Proposta', procura: 'Casa 4 quartos · até R$ 1,5 mi', passo: 'Responder a contraproposta', quando: 'hoje', ultimo: 'há 2 h', origem: 'Instagram', imovel: 'Casa 4 quartos · Jardim Botânico' },
  { id: 2, nome: 'Juliana Prado', temperatura: 'Quente', etapa: 'Proposta', procura: 'Apartamento 3 quartos · Sudoeste', passo: 'Levar a proposta ao proprietário', quando: 'hoje', ultimo: 'ontem', origem: 'Indicação', imovel: 'Apartamento 3 quartos · Sudoeste' },
  { id: 3, nome: 'Carlos Menezes', temperatura: 'Morno', etapa: 'Visita', procura: 'Apartamento 2 ou 3 quartos · até R$ 1 mi', passo: 'Visita sábado, 10h', quando: 'sáb', ultimo: 'há 3 dias', origem: 'Minha Página', imovel: 'Apartamento 3 quartos · Sudoeste' },
  { id: 4, nome: 'Fernanda Souza', temperatura: 'Morno', etapa: 'Novo', procura: 'Lote · até R$ 450 mil', passo: 'Enviar três lotes que combinam', quando: 'amanhã', ultimo: 'há 1 dia', origem: 'Indicação', imovel: '' },
  { id: 5, nome: 'Roberto Lima', temperatura: 'Frio', etapa: 'Em atendimento', procura: 'Cobertura · Noroeste', passo: 'Retomar o contato', quando: 'atrasado', ultimo: 'há 9 dias', origem: 'Minha Página', imovel: '' },
  { id: 6, nome: 'Marcos Teixeira', temperatura: 'Frio', etapa: 'Visita', procura: 'Lote · Reserva do Colorado', passo: 'Perguntar o que achou do lote', quando: 'sex', ultimo: 'há 6 dias', origem: 'Portal', imovel: 'Lote 450 m² · Reserva do Colorado' },
];

export const IMOVEIS = [
  { id: 1, nome: 'Casa 4 quartos · Jardim Botânico', preco: 'R$ 1.450.000', area: '320 m²', situacao: 'Publicado', qualidade: 92, visitas: 148, interessados: 4, foto: 12 },
  { id: 2, nome: 'Apartamento 3 quartos · Sudoeste', preco: 'R$ 980.000', area: '112 m²', situacao: 'Publicado', qualidade: 78, visitas: 96, interessados: 3, foto: 9 },
  { id: 3, nome: 'Lote 450 m² · Reserva do Colorado Q1-03', preco: 'R$ 395.000', area: '450 m²', situacao: 'Publicado', qualidade: 64, visitas: 41, interessados: 2, foto: 5 },
  { id: 4, nome: 'Cobertura 3 quartos · Noroeste', preco: 'R$ 2.100.000', area: '198 m²', situacao: 'Rascunho', qualidade: 41, visitas: 0, interessados: 0, foto: 2 },
];

export const COR_TEMPERATURA = { Quente: 'alerta', Morno: 'padrao', Frio: 'info' };
export const COR_SITUACAO = { Publicado: 'sucesso', Rascunho: 'padrao', Reservado: 'alerta', Vendido: 'info' };
/** A cor de cada agente é fixa em todo o app (etiqueta do cartão de decisão; specs/fluxo_de_negocio.md § 8.1). */
export const COR_AGENTE = { Porteiro: 'variante_3', Mensageiro: 'variante_1', Negociador: 'variante_2', Você: 'padrao', Rotina: 'variante_8' };

/** Celular = até 900 px, o corte dos primitivos (o mesmo `celular()` de frontend/moldura.ts). */
export const celular = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 900px)').matches;

// ---------------------------------------------------------------- página
/** As opções do Criar (frontend/criar.ts, OPCOES_CRIAR). Rodada 5: entra "Nova tarefa"; "Novo post" passa a "Nova peça". */
export const OPCOES_CRIAR = [
  { rotulo: 'Novo cliente', icone: 'fa-solid fa-user-plus' },
  { rotulo: 'Novo imóvel', icone: 'fa-solid fa-house-medical' },
  { rotulo: 'Nova tarefa', icone: 'fa-solid fa-square-check' },
  { rotulo: 'Nova visita', icone: 'fa-solid fa-calendar-plus' },
  { rotulo: 'Nova proposta', icone: 'fa-solid fa-file-signature' },
  { rotulo: 'Nova peça', icone: 'fa-solid fa-wand-magic-sparkles' },
];

/**
 * O cabeçalho igual de toda tela: título, uma frase de estado e, à direita, [ações da tela] · Buscar · Assistente · Criar.
 * Destino: `frontend/index.ts` (render) e `frontend/criar.ts`. O Assistente e o Buscar saem do cabeçalho da coluna
 * esquerda (`cabecalhoColuna`, moldura.ts) e vêm para cá, em toda tela.
 */
export function pagina({ titulo, subtitulo = '', voltar = '', acoes = nothing, corpo, estreita = false, criarAberto = false }) {
  return html`<urbi-shell-page titulo=${titulo} subtitulo=${subtitulo} ?dashboard=${!estreita}>
    ${voltar ? html`<urbi-botao-voltar slot="voltar" texto=${voltar}></urbi-botao-voltar>` : nothing}
    <urbi-linha slot="actions">
      ${acoes}
      <urbi-botao variante="secundario" icone="fa-solid fa-magnifying-glass" ariaLabel="Buscar" title="Buscar (/)"></urbi-botao>
      ${celular()
        ? html`<urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" ariaLabel="Assistente"></urbi-botao>`
        : html`<urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" title="Assistente (A)">Assistente</urbi-botao>`}
      <urbi-dropdown flutuante ?aberto=${criarAberto}>
        <urbi-botao slot="trigger" variante="primario" icone="fa-solid fa-plus">Criar</urbi-botao>
        <urbi-stack slot="menu">${OPCOES_CRIAR.map((o) => html`<urbi-dropdown-item icone=${o.icone}>${o.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
      </urbi-dropdown>
    </urbi-linha>
    ${corpo}
  </urbi-shell-page>`;
}

/** Menu "mais" de uma tela ou de um item: tudo o que não é a ação principal mora aqui (spec 2.6, princípio 13). */
export function mais(itens, rotulo = 'Mais ações') {
  return html`<urbi-dropdown flutuante>
    <urbi-botao slot="trigger" variante="secundario" icone="fa-solid fa-ellipsis" ariaLabel=${rotulo}></urbi-botao>
    <urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
  </urbi-dropdown>`;
}

// ---------------------------------------------------------------- duas colunas
/**
 * As larguras das duas colunas (fração da coluna da ESQUERDA). Três formas, e só três:
 *   'principal-lateral'  o conteúdo à esquerda (2/3) e o apoio à direita (1/3)  — Início, fichas, formulários
 *   'lista-foco'         a lista à esquerda (43%) e o item escolhido à direita   — Para você, Estúdio, Ajustes
 *   'meio'               metade e metade                                         — Página (formulário e prévia)
 * Destino: `REFERENCIAS_R4` e `largurasDuasColunas` em `frontend/moldura.ts` (as frações passam a ser estas).
 */
export const FRACOES = { 'principal-lateral': 0.67, 'lista-foco': 0.43, meio: 0.5, 'menu-foco': 0.26 };

/**
 * Duas colunas no computador (o `urbi-3-colunas` com o centro vazio, como em `duasColunas` de moldura.ts) e uma
 * coluna no celular, na ordem `primeiro` (o que o corretor precisa ver antes). O `destaque` é o cartão que pede ação
 * agora ("Próximo passo", "Sua decisão"): no computador abre a lateral; no celular sobe para o topo da tela.
 */
export function duas({ esquerda, direita, destaque = nothing, forma = 'principal-lateral', primeiro = 'esquerda', rotulos = ['Lista', 'Foco'], slot = nothing }) {
  // Celular: uma coluna. Primeiro o `destaque` (o que pede ação agora), depois a coluna `primeiro`, depois a outra.
  if (celular()) {
    return html`<urbi-hospedeiro slot=${slot} expandir>${destaque}${primeiro === 'esquerda' ? html`${esquerda}${direita}` : html`${direita}${esquerda}`}</urbi-hospedeiro>`;
  }
  const f = FRACOES[forma];
  return html`<urbi-3-colunas slot=${slot} gap="8px" largura-esquerda=${`calc((100% - 16px) * ${f})`} largura-direita=${`calc((100% - 16px) * ${(1 - f).toFixed(2)})`}
    painel-esquerda="principal" painel-direita="principal" label-esquerda=${rotulos[0]} label-direita=${rotulos[1]} painel-ativo="esquerda">
    <urbi-hospedeiro slot="esquerda" expandir>${esquerda}</urbi-hospedeiro>
    <urbi-hospedeiro slot="direita" expandir>${destaque}${direita}</urbi-hospedeiro>
  </urbi-3-colunas>`;
}

// ---------------------------------------------------------------- linhas de lista
/**
 * A linha padrão de toda lista: [início] título + uma linha de apoio à esquerda, e o fim (selo, prazo, botão) à direita.
 * No celular a linha quebra (`quebrar`), e o fim desce.
 */
export function linha({ inicio = nothing, titulo, apoio = '', topo = nothing, fim = nothing }) {
  const texto = html`<urbi-linha alinhar="centro" expandir>
      ${inicio}
      <urbi-stack expandir>
        ${topo}
        <urbi-prosa>${titulo}</urbi-prosa>
        ${apoio ? html`<urbi-prosa papel="secundario">${apoio}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-linha>`;
  if (fim === nothing) return texto;
  // Celular: o fim (prazo, selo, botão) desce para uma linha própria, à direita; o texto fica com a largura toda.
  if (celular()) return html`<urbi-stack>${texto}<urbi-linha alinhar="centro" justificar="fim">${fim}</urbi-linha></urbi-stack>`;
  return html`<urbi-linha justificar="entre" alinhar="centro">${texto}<urbi-linha alinhar="centro">${fim}</urbi-linha></urbi-linha>`;
}

/** Lista com separador a partir de itens já prontos (cada item é um template). */
export function lista(itens, { clicavel = false, vazio = 'Nada por aqui.' } = {}) {
  return html`<urbi-lista .itens=${itens} .render_item=${(i) => i} separador ?clicavel=${clicavel} mensagem-vazio=${vazio}></urbi-lista>`;
}

/** Par rótulo e valor, um embaixo do outro (ficha, resumo). */
export const par = (rotulo, valor) => html`<urbi-stack><urbi-prosa papel="fraco">${rotulo}</urbi-prosa><urbi-prosa>${valor}</urbi-prosa></urbi-stack>`;

/** A fileira única de filtros de uma lista: busca, atalhos (um só ativo) e o botão Filtros para o resto. */
export function filtros({ busca, opcoes, ativo, extra = nothing, comFiltros = true }) {
  return html`<urbi-linha alinhar="centro" quebrar>
    <urbi-input icone="fa-solid fa-magnifying-glass" placeholder=${busca}></urbi-input>
    <urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>
    ${comFiltros ? html`<urbi-botao variante="fantasma" icone="fa-solid fa-sliders">Filtros</urbi-botao>` : nothing}
    ${extra}
  </urbi-linha>`;
}

/** Abas de página: no computador, abas; no celular, a faixa de botões (o padrão do primitivo). */
export const abas = (lista, ativa, conteudo) => html`<urbi-abas .abas=${lista.map((a) => (typeof a === 'string' ? { id: a, label: a } : a))} ativa=${ativa}>${conteudo}</urbi-abas>`;

/** Miniatura de imóvel sem foto de verdade: o ícone no lugar (a plataforma não tem miniatura; pendência visual V-08). */
export const miniatura = (icone = 'fa-solid fa-house') => html`<urbi-avatar nome="" icone=${icone} tamanho="40"></urbi-avatar>`;

/** O ícone de cada agente, igual em todo o app (lista Para você, tela Agentes, trilha da decisão). */
export const ICONE_AGENTE = { Porteiro: 'fa-solid fa-door-open', Mensageiro: 'fa-solid fa-paper-plane', Negociador: 'fa-solid fa-handshake', Você: 'fa-solid fa-user', Rotina: 'fa-solid fa-clock-rotate-left' };
export const avatarAgente = (agente, tamanho = '32') => html`<urbi-avatar nome=${agente} icone=${ICONE_AGENTE[agente] ?? 'fa-solid fa-robot'} tamanho=${tamanho} title=${agente}></urbi-avatar>`;

/** Rodapé de cartão: o atalho "ver tudo" fica embaixo, à direita (o slot `acoes` do cartão só comporta botão de ícone, 40 px). */
export const verTudo = (rotulo) => html`<urbi-linha justificar="fim"><urbi-botao variante="texto" pequeno>${rotulo}</urbi-botao></urbi-linha>`;

/** Selo do agente que parou para o corretor decidir. */
export const seloAgente = (agente) => html`<urbi-badge cor=${COR_AGENTE[agente] ?? 'padrao'}>${agente}</urbi-badge>`;
