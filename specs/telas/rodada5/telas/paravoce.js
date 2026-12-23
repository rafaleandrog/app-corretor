// Rodada 5 — Para você: o que espera a decisão do corretor e o que os agentes fizeram sozinhos hoje.
// Destino: frontend/telas/para-voce.ts (as regras de tela continuam em comum/para-voce.ts).
// O conteúdo do cartão segue specs/fluxo_de_negocio.md § 8.1 (decisão) e § 8.2 (feito e Desfazer).
import { html, nothing } from 'lit';
import { pagina, duas, linha, lista, mais, verTudo, avatarAgente, seloAgente, celular } from './_comum.js';
import { PARA_VOCE } from './inicio.js';

// ---------------------------------------------------------------- peça que faltava no _comum.js
/**
 * Item de uma lista em que um fica escolhido (a forma `lista-foco`): o `urbi-inbox-item` já traz a faixa lateral e o
 * fundo do item ativo. `inicio` e `fim` são passivos (avatar, prazo, selo): a linha inteira é o botão.
 * Destino: as listas de `para-voce.ts`, `estudio.ts` e `conversas.ts` (hoje `urbi-lista` com `indicador`).
 */
export const itemEscolhivel = ({ inicio = nothing, titulo, apoio = '', fim = nothing, ativo = false }) => html`<urbi-inbox-item titulo=${titulo} subtitulo=${apoio} ?ativo=${ativo}>
  ${inicio === nothing ? nothing : html`<urbi-linha slot="inicio">${inicio}</urbi-linha>`}
  ${fim === nothing ? nothing : html`<urbi-linha slot="fim">${fim}</urbi-linha>`}
</urbi-inbox-item>`;

/** Uma lista de itens escolhíveis: no computador, com o escolhido marcado; no celular, a lista padrão de duas linhas (tocar abre a página do item). */
export const listaEscolhivel = (itens, escolhido = -1) => (celular()
  ? lista(itens.map((i) => linha(i)), { clicavel: true })
  : html`<urbi-stack>${itens.map((i, n) => itemEscolhivel({ ...i, ativo: n === escolhido }))}</urbi-stack>`);

/** O texto que o agente quer enviar (ou enviou), citado. */
const citacao = (texto) => html`<urbi-markdown sem-margens conteudo=${`> ${texto}`}></urbi-markdown>`;

// ---------------------------------------------------------------- dados de exemplo
/** As decisões são os itens da lista do Início que vieram dos três agentes, na mesma ordem (urgência, depois prazo). */
const DECISOES = PARA_VOCE.filter((i) => ['Porteiro', 'Mensageiro', 'Negociador'].includes(i.agente));

/** As três mais recentes de "Os agentes fizeram hoje". `desfazer` vazio = não se desfaz (responder, negociar e registros; § 8.2). */
const FEITOS = [
  { agente: 'Mensageiro', titulo: 'Marcou a ligação com Marcos Teixeira para hoje, 09:30', hora: '08:41', desfazer: 'dá para desfazer' },
  { agente: 'Mensageiro', titulo: 'Respondeu Juliana Prado sobre os documentos da proposta', hora: '08:35', desfazer: '' },
  { agente: 'Porteiro', titulo: 'Classificou o pedido de Fernanda Souza: quer comprar um lote', hora: '08:20', desfazer: '' },
];

const prazo = (i) => html`<urbi-prosa papel=${i.urgente || i.prazo === 'atrasado' ? 'alerta' : 'fraco'} inline>${i.prazo}</urbi-prosa>`;

// ---------------------------------------------------------------- esquerda: as duas listas
/** Esperam sua decisão: ícone do agente, título, uma linha de apoio e o prazo. Sem botão na linha: clicar escolhe. */
const cartaoDecisoes = (escolhida = -1) => html`<urbi-card titulo=${`Esperam sua decisão · ${DECISOES.length}`} icone="fa-solid fa-inbox">
  ${listaEscolhivel(DECISOES.map((d) => ({ inicio: avatarAgente(d.agente), titulo: d.titulo, apoio: `${d.agente} · ${d.apoio}`, fim: prazo(d) })), escolhida)}
</urbi-card>`;

/** Os agentes fizeram hoje: as três mais recentes e "Ver os 11". A linha diz quem fez, quando, e se ainda dá para desfazer. */
const cartaoFeitos = (escolhido = -1) => html`<urbi-card titulo="Os agentes fizeram hoje · 11" icone="fa-solid fa-robot">
  ${listaEscolhivel(FEITOS.map((f) => ({ inicio: avatarAgente(f.agente), titulo: f.titulo, apoio: `${f.agente} · ${f.hora}`,
    fim: f.desfazer ? html`<urbi-prosa papel="fraco" inline>${f.desfazer}</urbi-prosa>` : nothing })), escolhido)}
  ${verTudo('Ver os 11')}
</urbi-card>`;

const listas = ({ decisao = -1, feito = -1 } = {}) => html`${cartaoDecisoes(decisao)}${cartaoFeitos(feito)}`;

// ---------------------------------------------------------------- direita: a decisão escolhida (fluxo § 8.1)
const MENU_DA_DECISAO = [
  { rotulo: 'Ligar', icone: 'fa-solid fa-phone' },
  { rotulo: 'Eu assumo a conversa', icone: 'fa-solid fa-hand' },
  { rotulo: 'Descartar', icone: 'fa-solid fa-trash', perigo: true },
];

/**
 * O cartão de decisão, com os campos do fluxo § 8.1: etiqueta do agente, título (verbo + alvo), resumo, o que o agente
 * sugere (o texto pronto, citado), por que parou, prazo e as opções. Nunca mostra recuo, alvo nem BATNA.
 */
const cartaoDecisao = () => html`<urbi-card>
  <urbi-stack>
    <urbi-linha justificar="entre" alinhar="centro">
      <urbi-linha alinhar="centro">${seloAgente('Negociador')}<urbi-prosa papel="secundario" inline>sugere</urbi-prosa></urbi-linha>
      <urbi-prosa papel="alerta" inline>vence hoje, 18h</urbi-prosa>
    </urbi-linha>
    <urbi-prosa papel="titulo">Aceitar a contraproposta de Ana Ribeiro: R$ 1.390.000</urbi-prosa>
    <urbi-prosa papel="secundario">Ana subiu a oferta de R$ 1.350.000 para R$ 1.390.000 pela Casa 4 quartos · Jardim Botânico. Está dentro do que o proprietário aceita.</urbi-prosa>
    <urbi-prosa papel="fraco">O Negociador quer enviar:</urbi-prosa>
    ${citacao('Ana, boa notícia: o proprietário aceita R$ 1.390.000. Posso preparar a minuta do contrato para você assinar ainda esta semana?')}
    <urbi-prosa papel="alerta">Parou porque: o valor muda o acordo e a decisão final é sua.</urbi-prosa>
    <urbi-linha quebrar>
      <urbi-botao variante="primario">Aprovar e enviar</urbi-botao>
      <urbi-botao variante="secundario">Escrever eu</urbi-botao>
      ${mais(MENU_DA_DECISAO, 'Mais ações da decisão')}
    </urbi-linha>
  </urbi-stack>
</urbi-card>`;

/** A trilha em até quatro linhas: quem fez o quê, e quando (do cliente até o corretor). */
const cartaoTrilha = () => html`<urbi-card titulo="Como chegou até você" icone="fa-solid fa-route">
  ${lista([
    linha({ inicio: html`<urbi-avatar nome="Ana Ribeiro" tamanho="32"></urbi-avatar>`, titulo: 'Escreveu: “Consigo chegar em R$ 1.390.000. É o meu limite.”', apoio: 'Ana Ribeiro · 08:12 · pelo Portal do Cliente' }),
    linha({ inicio: avatarAgente('Porteiro'), titulo: 'Classificou como negociação de preço, urgente, e passou ao Negociador', apoio: 'Porteiro · 08:12 · certeza alta' }),
    linha({ inicio: avatarAgente('Negociador'), titulo: 'Conferiu com o que o proprietário aceita e preparou a resposta', apoio: 'Negociador · 08:13' }),
    linha({ inicio: avatarAgente('Você'), titulo: 'Espera a sua decisão: aceitar um valor nunca sai sem o seu clique', apoio: 'Você · desde 08:13' }),
  ])}
</urbi-card>`;

const decisao = () => html`${cartaoDecisao()}${cartaoTrilha()}`;

// ---------------------------------------------------------------- direita: o que um agente fez sozinho (fluxo § 8.2)
/**
 * O que foi feito, o texto que saiu e o Desfazer com o prazo. A janela segue o verbo (§ 8.2): marcar e lembrar se
 * desfazem até o horário; cadastrar e atualizar, por 24 h; responder e negociar não se desfazem (fica só "enviada às
 * 08:35"). Depois do prazo, o botão some e fica o registro.
 */
const cartaoFeito = () => html`<urbi-card>
  <urbi-stack>
    <urbi-linha justificar="entre" alinhar="centro">
      <urbi-linha alinhar="centro">${seloAgente('Mensageiro')}<urbi-prosa papel="secundario" inline>fez sozinho</urbi-prosa></urbi-linha>
      <urbi-prosa papel="fraco" inline>hoje, 08:41</urbi-prosa>
    </urbi-linha>
    <urbi-prosa papel="titulo">Marcou a ligação com Marcos Teixeira para hoje, 09:30</urbi-prosa>
    <urbi-prosa papel="secundario">Marcos pediu uma ligação ainda de manhã para falar do lote. Sua agenda estava livre às 09:30.</urbi-prosa>
    <urbi-prosa papel="fraco">O Mensageiro enviou:</urbi-prosa>
    ${citacao('Anotado, Marcos. O Rafael liga para você hoje, por volta das 9h30.')}
    <urbi-linha alinhar="centro" quebrar>
      <urbi-botao variante="secundario" icone="fa-solid fa-rotate-left">Desfazer</urbi-botao>
      <urbi-prosa papel="fraco" inline>dá para desfazer até 09:30</urbi-prosa>
    </urbi-linha>
    <urbi-prosa papel="fraco">Desfazer tira a ligação da sua agenda. A mensagem já enviada continua na conversa.</urbi-prosa>
  </urbi-stack>
</urbi-card>`;

// ---------------------------------------------------------------- telas
const SUBTITULO = '3 esperam sua decisão. Os agentes resolveram 11 sozinhos hoje.';
const paraVoce = (corpo) => pagina({ titulo: 'Para você', subtitulo: SUBTITULO, voltar: 'Início', corpo });
/** No celular a tela é a lista; tocar num item abre a página dele, com Voltar "Para você". */
const soAsListas = () => html`<urbi-hospedeiro expandir>${listas()}</urbi-hospedeiro>`;
const paginaDoItem = (titulo, subtitulo, conteudo) => pagina({ titulo, subtitulo, voltar: 'Para você', corpo: html`<urbi-hospedeiro expandir>${conteudo}</urbi-hospedeiro>` });

export const telas = [
  { id: 'Para-voce', titulo: 'Para você · decisão escolhida', grupo: 'Para você', arquivo: 'paravoce.js',
    render: (ctx) => paraVoce(celular()
      ? soAsListas()
      : duas({ forma: 'lista-foco', rotulos: ['Para você', 'Decisão'], esquerda: listas({ decisao: 0 }), direita: decisao() })) },
  { id: 'Para-voce-decisao', titulo: 'Para você · a decisão aberta (celular)', grupo: 'Para você', arquivo: 'paravoce.js', modos: ['celular'],
    render: (ctx) => paginaDoItem('Contraproposta de Ana Ribeiro', 'Negociador sugere aceitar R$ 1.390.000. Vence hoje, 18h.', decisao()) },
  { id: 'Para-voce-feito', titulo: 'Para você · feito por um agente, com Desfazer', grupo: 'Para você', arquivo: 'paravoce.js',
    render: (ctx) => (celular()
      ? paginaDoItem('Ligação com Marcos Teixeira', 'O Mensageiro marcou sozinho hoje, 08:41.', cartaoFeito())
      : paraVoce(duas({ forma: 'lista-foco', rotulos: ['Para você', 'Feito'], esquerda: listas({ feito: 0 }), direita: cartaoFeito() }))) },
];
