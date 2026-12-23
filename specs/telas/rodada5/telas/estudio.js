// Rodada 5 — Estúdio: a lista de peças, a peça escolhida em três cartões e a Nova peça. Destino: frontend/telas/estudio.ts.
import { html, nothing } from 'lit';
import { pagina, duas, linha, miniatura, celular, IMOVEIS } from './_comum.js';
import { avisoDiscreto, AVISO_CRECI } from './imovel.js';

const SUBTITULO = '2 peças esperam você. 5 publicadas este mês.';
const COR_PECA = { 'Espera você': 'alerta', Agendada: 'info', Publicada: 'sucesso' };

/** As peças de exemplo: duas esperam o corretor, uma está agendada e cinco saíram neste mês. */
const PECAS = [
  { id: 1, titulo: 'Casa com piscina no Jardim Botânico', formato: 'Carrossel · 5 imagens', situacao: 'Espera você', quando: 'pronta desde ontem' },
  { id: 2, titulo: 'Lote pronto para construir na Reserva do Colorado', formato: 'Story · falta a arte', situacao: 'Espera você', quando: 'há 3 dias' },
  { id: 3, titulo: 'Apartamento no Sudoeste baixou o preço', formato: 'Post · 1 imagem', situacao: 'Agendada', quando: 'sexta, 18h' },
  { id: 4, titulo: '3 dicas para financiar em 2027', formato: 'Carrossel · 4 imagens', situacao: 'Publicada', quando: '18 dez' },
  { id: 5, titulo: 'Casa 4 quartos com quintal no Jardim Botânico', formato: 'Post · 1 imagem', situacao: 'Publicada', quando: '15 dez' },
  { id: 6, titulo: 'Apartamento 3 quartos no Sudoeste', formato: 'Carrossel · 5 imagens', situacao: 'Publicada', quando: '11 dez' },
  { id: 7, titulo: 'Lote 450 m² na Reserva do Colorado', formato: 'Post · 1 imagem', situacao: 'Publicada', quando: '8 dez' },
  { id: 8, titulo: 'Como é morar no Jardim Botânico', formato: 'Story · 1 imagem', situacao: 'Publicada', quando: '3 dez' },
];
const PECA = PECAS[0];

/** Uma peça na lista: miniatura da arte, título, formato e, no fim, a situação com o quando. A aberta leva a seta. */
const linhaPeca = (p, aberta) => linha({
  inicio: miniatura('fa-solid fa-image'), titulo: p.titulo, apoio: p.formato,
  fim: html`<urbi-badge cor=${COR_PECA[p.situacao]}>${p.situacao} · ${p.quando}</urbi-badge>
    ${p.id === aberta ? html`<urbi-icone classe="fa-solid fa-chevron-right"></urbi-icone>` : nothing}`,
});

/** A coluna da esquerda: uma fileira de atalhos (o Estúdio não tem busca) e a lista; a peça aberta fica marcada. */
function listaPecas(aberta = 0, experimento = false) {
  return html`
    <urbi-chips-atalho .opcoes=${['Todas', 'Esperam você', 'Agendadas', 'Publicadas'].map((o) => ({ id: o, rotulo: o }))} ativo="Todas"></urbi-chips-atalho>
    <urbi-card>
      ${experimento
        ? html`<urbi-lista .itens=${PECAS} .render_item=${(p) => linhaPeca(p, 0)} .itemAtivo=${(p) => p.id === aberta} .indicador=${(p) => (p.id === aberta ? 'online' : '')} separador clicavel></urbi-lista>`
        : html`<urbi-lista .itens=${PECAS} .render_item=${(p) => linhaPeca(p, aberta)} .itemAtivo=${(p) => p.id === aberta} separador clicavel mensagem-vazio="Nenhuma peça neste filtro."></urbi-lista>`}
    </urbi-card>`;
}

// ---------------------------------------------------------------- a peça, em três cartões
/** Menu "mais" na cabeça de um cartão (o slot `acoes` comporta um botão de ícone). Destino: frontend/visual.ts. */
const maisDoCartao = (itens, rotulo) => html`<urbi-dropdown slot="acoes" flutuante>
  <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel=${rotulo}></urbi-botao>
  <urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
</urbi-dropdown>`;

/** Rótulo de um campo que não é `urbi-input` (fileira de atalhos), no mesmo tom dos rótulos de campo. */
const campo = (rotulo, conteudo) => html`<urbi-stack><urbi-prosa papel="secao">${rotulo}</urbi-prosa>${conteudo}</urbi-stack>`;
const atalhos = (itens, ativo) => html`<urbi-chips-atalho .opcoes=${itens.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>`;

/** Arte: as imagens (a plataforma não tem miniatura: avatar com ícone, pendência visual), Abrir no Canva e o resto no menu. */
const cartaoArte = () => html`<urbi-card titulo="Arte" icone="fa-regular fa-images">
  ${maisDoCartao([
    { rotulo: 'Trocar as fotos', icone: 'fa-solid fa-arrows-rotate' },
    { rotulo: 'Enviar outra arte', icone: 'fa-solid fa-upload' },
    { rotulo: 'Baixar', icone: 'fa-solid fa-download' },
    { rotulo: 'Usar outra ferramenta', icone: 'fa-solid fa-toolbox' },
  ], 'Mais ações da arte')}
  <urbi-stack>
    <urbi-linha quebrar>
      ${[1, 2, 3, 4, 5].map((n) => html`<urbi-avatar nome="" icone="fa-solid fa-image" tamanho="72" title=${`Imagem ${n} de 5`}></urbi-avatar>`)}
    </urbi-linha>
    <urbi-prosa papel="secundario">Carrossel com 5 imagens, feito no Canva.</urbi-prosa>
    <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-arrow-up-right-from-square">Abrir no Canva</urbi-botao></urbi-linha>
  </urbi-stack>
</urbi-card>`;

/** Legenda: o texto como vai sair, editável; Reescrever chama a IA e Salvar grava (`PATCH /estudio/pecas/:id`). */
const cartaoLegenda = () => html`<urbi-card titulo="Legenda" icone="fa-solid fa-align-left">
  <urbi-stack>
    <urbi-textarea rows="4" valor="Casa térrea com piscina no Jardim Botânico. 4 quartos, 2 suítes, 320 m² e quintal com churrasqueira. Agende sua visita pelo link."></urbi-textarea>
    <urbi-prosa papel="fraco">#jardimbotanico #casacompiscina #brasilia</urbi-prosa>
    <urbi-linha>
      <urbi-botao variante="secundario">Salvar</urbi-botao>
      <urbi-botao variante="fantasma" icone="fa-solid fa-wand-magic-sparkles">Reescrever</urbi-botao>
    </urbi-linha>
  </urbi-stack>
</urbi-card>`;

/** Publicação: quando, os avisos que não bloqueiam (CRECI, autorização de venda) e a única ação principal da tela. */
const cartaoPublicacao = () => html`<urbi-card titulo="Publicação" icone="fa-regular fa-calendar">
  ${maisDoCartao([
    { rotulo: 'Publiquei por fora', icone: 'fa-solid fa-check-double' },
    { rotulo: 'Voltar a rascunho', icone: 'fa-solid fa-rotate-left' },
    { rotulo: 'Copiar o link', icone: 'fa-solid fa-link' },
    { rotulo: 'Remover', icone: 'fa-solid fa-trash', perigo: true },
  ], 'Mais ações da peça')}
  <urbi-stack>
    <urbi-grid min="220px" sem-expandir>
      ${campo('Quando', atalhos(['Agora', 'Agendar'], 'Agendar'))}
      <urbi-input-data-hora label="Dia e hora" valor="2026-12-25T18:00"></urbi-input-data-hora>
    </urbi-grid>
    <urbi-prosa papel="secundario">Sai no Instagram @rafaelgualberto.</urbi-prosa>
    ${avisoDiscreto(AVISO_CRECI, 'Seu perfil')}
    ${avisoDiscreto('A autorização de venda deste imóvel ainda não foi assinada.', 'Abrir o imóvel')}
    <urbi-linha><urbi-botao variante="primario" icone="fa-solid fa-check">Aprovar e agendar</urbi-botao></urbi-linha>
  </urbi-stack>
</urbi-card>`;

const tresCartoes = () => html`${cartaoArte()}${cartaoLegenda()}${cartaoPublicacao()}`;

/** No computador a peça abre ao lado da lista; o nome dela e a situação encabeçam a coluna da direita. */
const pecaAberta = () => html`
  <urbi-stack>
    <urbi-prosa papel="titulo">${PECA.titulo}</urbi-prosa>
    <urbi-linha alinhar="centro" quebrar>
      <urbi-badge cor="alerta">Espera você</urbi-badge>
      <urbi-prosa papel="secundario" inline>${PECA.formato} · ${IMOVEIS[0].nome}</urbi-prosa>
    </urbi-linha>
  </urbi-stack>
  ${tresCartoes()}`;

// ---------------------------------------------------------------- Nova peça
/** Nova peça: sobre o quê, o formato, o que destacar e um botão. O pedido vai por `POST /estudio/pedido`. */
const cartaoNovaPeca = () => html`<urbi-card titulo="Nova peça" icone="fa-solid fa-wand-magic-sparkles">
  <urbi-stack>
    ${campo('Sobre o quê', atalhos(['Um imóvel', 'Um tema livre'], 'Um imóvel'))}
    <urbi-select pesquisavel placeholder="Buscar o imóvel…" valor=${IMOVEIS[0].nome} .opcoes=${IMOVEIS.slice(0, 3).map((i) => ({ valor: i.nome, rotulo: i.nome }))}></urbi-select>
    ${campo('Formato', atalhos(['Post', 'Carrossel', 'Story'], 'Carrossel'))}
    <urbi-textarea label="O que destacar (opcional)" rows="2" placeholder="Ex.: a varanda gourmet e a vista."></urbi-textarea>
    <urbi-prosa papel="secundario">O Estúdio escreve a legenda e prepara a arte com as fotos públicas do imóvel. Nada é publicado sem a sua aprovação.</urbi-prosa>
    <urbi-linha><urbi-botao variante="primario" icone="fa-solid fa-wand-magic-sparkles">Preparar a peça</urbi-botao></urbi-linha>
  </urbi-stack>
</urbi-card>`;

const coluna = (conteudo) => html`<urbi-hospedeiro expandir>${conteudo}</urbi-hospedeiro>`;
const listaEFoco = (aberta, foco, experimento = false) => duas({ forma: 'lista-foco', rotulos: ['Peças', 'Peça'], esquerda: listaPecas(aberta, experimento), direita: foco });

export const telas = [
  // Computador: a lista e a peça escolhida, lado a lado. Celular: só a lista; a peça abre como página (Estudio-peca).
  { id: 'Estudio', titulo: 'Estúdio · peças e a peça escolhida', grupo: 'Estúdio', arquivo: 'estudio.js',
    render: (ctx) => pagina({ titulo: 'Estúdio', subtitulo: SUBTITULO, corpo: celular() ? coluna(listaPecas()) : listaEFoco(PECA.id, pecaAberta()) }) },
  { id: 'Estudio-peca', titulo: 'Estúdio · a peça aberta (celular)', grupo: 'Estúdio', arquivo: 'estudio.js', modos: ['celular'],
    render: (ctx) => pagina({ titulo: PECA.titulo, subtitulo: `${PECA.formato} · espera você`, voltar: 'Estúdio', corpo: coluna(tresCartoes()) }) },
  // Computador: o cartão Nova peça no lugar da peça, com a lista ao lado. Celular: página própria, com Voltar.
  { id: 'Nova-peca', titulo: 'Estúdio · Nova peça', grupo: 'Estúdio', arquivo: 'estudio.js',
    render: (ctx) => (celular()
      ? pagina({ titulo: 'Nova peça', voltar: 'Estúdio', corpo: coluna(cartaoNovaPeca()) })
      : pagina({ titulo: 'Estúdio', subtitulo: SUBTITULO, corpo: listaEFoco(0, cartaoNovaPeca()) })) },
  { id: 'X-experimento', titulo: 'experimento', grupo: 'x', arquivo: 'estudio.js', modos: ['computador'],
    render: (ctx) => pagina({ titulo: 'Estúdio', subtitulo: SUBTITULO, corpo: listaEFoco(PECA.id, pecaAberta(), true) }) },
];
