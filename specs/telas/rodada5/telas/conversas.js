// Rodada 5 — Conversas (FUTURO: a tela chega com a conexão do WhatsApp; não entra em issue desta rodada).
// Destino: frontend/telas/conversas.ts (hoje congelada).
import { html } from 'lit';
import { pagina, mais, seloAgente, celular } from './_comum.js';
import { comTopo } from './inicio2.js';
import { listaEscolhivel } from './paravoce.js';

/** O aviso de tela futura: discreto, no topo, na largura inteira. */
const avisoFuturo = () => html`<urbi-banner variante="info" icone="fa-brands fa-whatsapp">
  Esta tela chega com a conexão do WhatsApp. Por enquanto, a conversa de cada cliente fica na ficha dele.
</urbi-banner>`;

// ---------------------------------------------------------------- esquerda: a lista de conversas
const CONVERSAS = [
  { nome: 'Carlos Menezes', ultima: 'E consigo levar minha esposa no sábado para ver de novo? Pode ser às 10h?', quando: 'há 12 min', atende: 'Mensageiro' },
  { nome: 'Marcos Teixeira', ultima: 'Anotado, Marcos. O Rafael liga para você hoje, por volta das 9h30.', quando: '08:41', atende: 'Mensageiro' },
  { nome: 'Juliana Prado', ultima: 'Segue a lista dos documentos da proposta.', quando: '08:35', atende: 'Mensageiro' },
  { nome: 'Fernanda Souza', ultima: 'Procuro um lote até R$ 450 mil.', quando: '08:20', atende: 'Você' },
  { nome: 'Ana Ribeiro', ultima: 'Consigo chegar em R$ 1.390.000. É o meu limite.', quando: '08:12', atende: 'Negociador' },
  { nome: 'Roberto Lima', ultima: 'Vou pensar e aviso você.', quando: 'há 9 dias', atende: 'Você' },
];

/** Uma conversa na lista: a pessoa, a última mensagem, há quanto tempo e quem atende (o selo do agente ou "Você"). */
const itemConversa = (c) => ({
  inicio: html`<urbi-avatar nome=${c.nome} tamanho="32"></urbi-avatar>`,
  titulo: c.nome, apoio: c.ultima,
  fim: html`<urbi-prosa papel="fraco" inline>${c.quando}</urbi-prosa>${seloAgente(c.atende)}`,
});

const listaDeConversas = (escolhida = -1) => html`
  <urbi-chips-atalho .opcoes=${['Todas', 'Minha vez', 'Com o Mensageiro', 'Não lidas'].map((o) => ({ id: o, rotulo: o }))} ativo="Todas"></urbi-chips-atalho>
  <urbi-card>${listaEscolhivel(CONVERSAS.map(itemConversa), escolhida)}</urbi-card>`;

// ---------------------------------------------------------------- direita: a conversa escolhida
/** Quem é e quem atende. "Assumir" tira a conversa do agente (um atendente por vez; fluxo § 5.2). */
const cabecalhoDaConversa = () => html`<urbi-card>
  <urbi-linha justificar="entre" alinhar="centro" quebrar>
    <urbi-linha alinhar="centro">
      <urbi-avatar nome="Carlos Menezes" tamanho="40"></urbi-avatar>
      <urbi-stack>
        <urbi-prosa>Carlos Menezes</urbi-prosa>
        <urbi-prosa papel="secundario">Morno · visita · Apartamento 3 quartos · Sudoeste</urbi-prosa>
      </urbi-stack>
    </urbi-linha>
    <urbi-linha alinhar="centro">
      ${seloAgente('Mensageiro')}<urbi-prosa papel="secundario" inline>atende</urbi-prosa>
      <urbi-botao variante="secundario" icone="fa-solid fa-hand">Assumir</urbi-botao>
      ${mais([
        { rotulo: 'Abrir o cliente', icone: 'fa-solid fa-user' },
        { rotulo: 'Arquivar a conversa', icone: 'fa-solid fa-box-archive' },
      ], 'Mais ações da conversa')}
    </urbi-linha>
  </urbi-linha>
</urbi-card>`;

/** As datas das mensagens de exemplo são relativas a hoje, para o separador de dia sair "Ontem" e "Hoje". */
const em = (diasAtras, hora, minuto) => { const d = new Date(); d.setDate(d.getDate() - diasAtras); d.setHours(hora, minuto, 0, 0); return d.toISOString(); };
/** O que saiu daqui (do corretor ou de um agente) fica à direita; o que o agente escreveu leva o selo dele. */
const DAQUI = -1;
const MENSAGENS = [
  { id: 1, autorId: 3, autorNome: 'Carlos Menezes', texto: 'Rafael, a visita de amanhã às 11h está de pé?', criadoEm: em(1, 18, 40) },
  { id: 2, autorId: DAQUI, autorNome: 'Mensageiro', autorIcone: 'fa-solid fa-paper-plane', texto: 'Está sim, Carlos. Amanhã, 11h, no Apartamento 3 quartos · Sudoeste.', criadoEm: em(1, 18, 41), destaque: { variante: 'info', rotulo: 'Mensageiro' } },
  { id: 3, autorId: 3, autorNome: 'Carlos Menezes', texto: 'Combinado. E consigo levar minha esposa no sábado para ver de novo? Pode ser às 10h?', criadoEm: em(0, 8, 48) },
];

const ANEXOS = [
  { rotulo: 'Imóvel', icone: 'fa-solid fa-house' },
  { rotulo: 'Seleção', icone: 'fa-solid fa-share-nodes' },
  { rotulo: 'Visita', icone: 'fa-regular fa-calendar' },
  { rotulo: 'Proposta', icone: 'fa-solid fa-file-signature' },
];

/** As mensagens, a fileira de anexos e o campo de escrever (o `urbi-redator` fora do chat, para a fileira ficar entre os dois). */
const conversa = () => html`
  ${cabecalhoDaConversa()}
  <urbi-chat expandir sem-redator separar-por-dia .usuarioAtualId=${DAQUI} .itens=${MENSAGENS}></urbi-chat>
  <urbi-linha quebrar>
    ${ANEXOS.map((a) => html`<urbi-botao pequeno variante="secundario" icone=${a.icone}>${a.rotulo}</urbi-botao>`)}
  </urbi-linha>
  <urbi-redator placeholder="Escreva para Carlos…" enter-envia></urbi-redator>`;

// ---------------------------------------------------------------- telas
// No celular a tela é a lista (tocar abre a conversa como página; a página da conversa não foi desenhada nesta rodada).
export const telas = [
  { id: 'Conversas', titulo: 'Conversas (futuro)', grupo: 'Conversas', arquivo: 'conversas.js',
    render: (ctx) => pagina({ titulo: 'Conversas', subtitulo: '6 conversas. 1 espera a sua resposta.',
      corpo: celular()
        ? html`<urbi-hospedeiro expandir>${avisoFuturo()}${listaDeConversas()}</urbi-hospedeiro>`
        : comTopo({ topo: avisoFuturo(), forma: 'lista-foco', rotulos: ['Conversas', 'Conversa'], esquerda: listaDeConversas(0), direita: conversa() }) }) },
];
