// Rodada 5 — Negócio (a negociação de um cliente por um imóvel, como página).
// Destino: frontend/telas/negociacoes.ts (o detalhe) e frontend/telas/mandato.ts (o formulário que "Editar" abre).
import { html, nothing } from 'lit';
import { pagina, duas, lista, mais, par, verTudo, avatarAgente, seloAgente, celular } from './_comum.js';

/** A etiqueta do que só o corretor vê (REGRAS § 7): mandato do proprietário, alvo e mínimo aceito. */
export const soVoceVe = () => html`<urbi-badge cor="alerta">só você vê</urbi-badge>`;

/** Pares rótulo e valor lado a lado (os cartões da lateral: duas colunas no computador, uma no celular estreito). */
const pares = (itens) => html`<urbi-grid min="150px" sem-expandir>${itens}</urbi-grid>`;

/** Encerrar é só do corretor e mora no menu do cabeçalho (computador e celular). */
const ACOES_NEGOCIO = () => mais([
  { rotulo: 'Encerrar como ganha', icone: 'fa-solid fa-trophy' },
  { rotulo: 'Encerrar como perdida', icone: 'fa-solid fa-xmark', perigo: true },
], 'Mais ações do negócio');

// ---------------------------------------------------------------- principal
/**
 * O cartão que pede a decisão (fluxo § 8.1): quem propôs, o que propõe, por quê, por que parou, o prazo e os botões.
 * Uma ação principal; a alternativa ao lado; o resto no menu. O aceite final é sempre do corretor.
 * Este é o estado "oferta do cliente esperando você". Os botões são as ações que já existem (`POST /negociacoes/:id/decisao`):
 * "Levar ao proprietário" = `aceitar_acordo` (aceita a oferta do comprador e a negociação passa a "Aguardando proprietário";
 * hoje o botão se chama "Passar ao proprietário"); "Nova contraproposta" = a de hoje. Não existe "recusar" nem "aceitar e
 * enviar ao cliente": quem fecha é o proprietário. Os outros estados do cartão estão no roteiro § 3.7.
 */
const suaDecisao = () => html`<urbi-card titulo="Sua decisão" icone="fa-solid fa-gavel">
  <urbi-linha alinhar="centro">${seloAgente('Negociador')}<urbi-prosa papel="alerta" inline>vence hoje, 18h</urbi-prosa></urbi-linha>
  <urbi-prosa papel="titulo">Ana Ribeiro ofereceu R$ 1.390.000</urbi-prosa>
  <urbi-prosa>Ana subiu de R$ 1.350.000 para R$ 1.390.000, à vista, e disse que é o limite dela. Está dentro do que o proprietário aceita.</urbi-prosa>
  <urbi-prosa papel="secundario">O Negociador parou aqui: aceitar a oferta é sempre decisão sua, e quem fecha é o proprietário.</urbi-prosa>
  <urbi-linha alinhar="centro" quebrar>
    <urbi-botao variante="primario" icone="fa-solid fa-handshake">Levar ao proprietário</urbi-botao>
    <urbi-botao variante="secundario">Nova contraproposta</urbi-botao>
    ${mais([
      { rotulo: 'Pedir sugestão ao Negociador', icone: 'fa-solid fa-wand-magic-sparkles' },
      { rotulo: 'Registrar oferta do cliente', icone: 'fa-solid fa-plus' },
    ], 'Mais opções da decisão')}
  </urbi-linha>
</urbi-card>`;

/** A escada de propostas, da mais nova para a mais antiga. A última fala do cliente vai citada na rodada dela. */
const RODADAS = [
  { quem: 'Ana Ribeiro', cliente: true, oque: 'Ana Ribeiro ofereceu R$ 1.390.000', apoio: 'Rodada 3 · hoje, 08:12 · à vista · pelo portal', situacao: 'Espera você', cor: 'alerta',
    fala: '“Pensamos bem e chegamos a R$ 1.390.000, à vista. É o nosso limite.”' },
  { quem: 'Você', oque: 'Você respondeu R$ 1.420.000, pelo proprietário', apoio: 'Rodada 2 · ontem, 16:05 · com os armários planejados', situacao: 'Respondida', cor: 'padrao' },
  { quem: 'Ana Ribeiro', cliente: true, oque: 'Ana Ribeiro ofereceu R$ 1.350.000', apoio: 'Rodada 1 · 17 de dezembro · financiamento aprovado', situacao: 'Recusada', cor: 'padrao' },
];
const degrau = (r) => {
  const selo = html`<urbi-badge cor=${r.cor}>${r.situacao}</urbi-badge>`;
  return html`<urbi-linha alinhar="inicio">
    ${r.cliente ? html`<urbi-avatar nome=${r.quem} tamanho="32"></urbi-avatar>` : avatarAgente(r.quem)}
    <urbi-stack expandir>
      ${celular()
        ? html`<urbi-prosa>${r.oque}</urbi-prosa>`
        : html`<urbi-linha alinhar="centro" justificar="entre"><urbi-prosa>${r.oque}</urbi-prosa>${selo}</urbi-linha>`}
      <urbi-prosa papel="secundario">${r.apoio}</urbi-prosa>
      ${r.fala ? html`<urbi-prosa papel="dica">${r.fala}</urbi-prosa>` : nothing}
      ${celular() ? html`<urbi-linha justificar="fim">${selo}</urbi-linha>` : nothing}
    </urbi-stack>
  </urbi-linha>`;
};
const rodadas = () => html`<urbi-card titulo="Rodadas" icone="fa-solid fa-stairs">${lista(RODADAS.map(degrau))}</urbi-card>`;

// ---------------------------------------------------------------- lateral
/**
 * O mandato do proprietário, uma vez só na tela e com a etiqueta "só você vê". O "Mínimo aceito" (o ponto de recuo)
 * começa escondido. Nunca vai a tela de cliente nem a rota pública; para o negociador humano, só leitura (D-112).
 */
const oQueAceita = () => html`<urbi-card titulo="O que o proprietário aceita" icone="fa-solid fa-lock">
  <urbi-stack>
    <urbi-linha alinhar="centro">${soVoceVe()}</urbi-linha>
    ${pares([
      par('Pedido', 'R$ 1.450.000'),
      par('Alvo', '••••••'),
      html`<urbi-stack>
        <urbi-prosa papel="fraco">Mínimo aceito</urbi-prosa>
        <urbi-linha alinhar="centro"><urbi-prosa inline>••••••</urbi-prosa><urbi-botao variante="texto" pequeno compacto>mostrar os dois</urbi-botao></urbi-linha>
      </urbi-stack>`,
      par('Validade', 'até 31 de janeiro'),
      par('Rodadas e passo', 'até 6 rodadas · passo de até 3%'),
      par('Concessões', 'Armários planejados'),
    ])}
    <urbi-prosa papel="fraco">O cliente nunca vê. O Negociador usa estes valores para negociar por você.</urbi-prosa>
  </urbi-stack>
  ${verTudo('Editar')}
</urbi-card>`;

/** O resto do contexto em um cartão: quem conduz (com "Assumir"), a comissão deste negócio e a leitura do comprador. */
const resumo = () => html`<urbi-card titulo="Resumo" icone="fa-solid fa-receipt">
  <urbi-stack>
    <urbi-linha alinhar="centro" justificar="entre">
      <urbi-linha alinhar="centro">${avatarAgente('Negociador')}${par('Quem negocia', 'Negociador')}</urbi-linha>
      <urbi-botao pequeno variante="secundario">Assumir</urbi-botao>
    </urbi-linha>
    ${par('Comissão deste negócio', 'R$ 69.500 prevista · 5% de R$ 1.390.000')}
    ${par('Leitura do comprador', 'Quer fechar antes do fim do ano e já tem o financiamento aprovado. Disse duas vezes que R$ 1.390.000 é o limite.')}
  </urbi-stack>
</urbi-card>`;

export const telas = [
  { id: 'Negocio', titulo: 'Negócio', grupo: 'Clientes', arquivo: 'negocio.js',
    // No celular o título fica só com o nome (três linhas no cabeçalho era demais) e o imóvel desce para a frase de estado.
    render: (ctx) => pagina({
      titulo: celular() ? 'Ana Ribeiro' : 'Ana Ribeiro · Casa 4 quartos · Jardim Botânico',
      subtitulo: `${celular() ? 'Casa 4 quartos · Jardim Botânico · ' : ''}Rodada 3 de 6 · a vez é sua · vence hoje, 18h`, voltar: 'Negociações', acoes: ACOES_NEGOCIO(),
      corpo: duas({ esquerda: html`${suaDecisao()}${rodadas()}`, direita: html`${oQueAceita()}${resumo()}` }) }) },
];
