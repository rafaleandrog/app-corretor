// Rodada 5 — Ficha do cliente (aba Visão geral). Destino: frontend/telas/ficha-contato.ts.
import { html } from 'lit';
import { pagina, duas, abas, linha, lista, mais, par, miniatura, verTudo, avatarAgente, celular, CLIENTES, IMOVEIS } from './_comum.js';

export const ABAS_CLIENTE = ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados'];
const ANA = CLIENTES[0];

/** Ações da ficha: no computador, a principal (Mensagem) e o menu; no celular, tudo no menu, para o cabeçalho caber. */
export const ACOES_CLIENTE = () => {
  const resto = [
    { rotulo: 'Ligar', icone: 'fa-solid fa-phone' },
    { rotulo: 'Marcar visita', icone: 'fa-solid fa-calendar-plus' },
    { rotulo: 'Enviar uma seleção de imóveis', icone: 'fa-solid fa-share-nodes' },
    { rotulo: 'Mudar de etapa', icone: 'fa-solid fa-arrow-right-arrow-left' },
    { rotulo: 'Marcar como perdido', icone: 'fa-solid fa-ban', perigo: true },
  ];
  const mensagem = { rotulo: 'Mensagem', icone: 'fa-brands fa-whatsapp' };
  return celular()
    ? mais([mensagem, ...resto], 'Ações do cliente')
    : html`<urbi-botao variante="secundario" icone=${mensagem.icone}>${mensagem.rotulo}</urbi-botao>${mais(resto, 'Mais ações do cliente')}`;
};

/** A faixa de resumo: quatro células que respondem "onde está este cliente" sem rolar. */
export const faixaResumo = () => html`<urbi-grid min="180px" sem-expandir>
  <urbi-kpi rotulo="Etapa" valor="Proposta" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="O que procura" valor="Casa 4 quartos" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="Imóvel em foco" valor="Jardim Botânico" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="Próxima visita" valor="Sáb, 10h" formato="texto"></urbi-kpi>
</urbi-grid>`;

/** Imóveis que combinam com o que o cliente procura (novidade de fluxo N1; a regra é `combina`, comum/imoveis.ts). */
export const cartaoCombinam = () => html`<urbi-card titulo="Imóveis que combinam" icone="fa-solid fa-wand-magic-sparkles">
  ${lista([
    linha({ inicio: miniatura(), titulo: IMOVEIS[0].nome, apoio: `${IMOVEIS[0].preco} · ${IMOVEIS[0].area} · combina em tipo, quartos e preço`,
      fim: html`<urbi-prosa papel="apoio">enviado em 5/12</urbi-prosa>` }),
    linha({ inicio: miniatura(), titulo: 'Casa 4 quartos · Lago Sul', apoio: 'R$ 1.480.000 · 290 m² · combina em tipo, quartos e preço',
      fim: html`<urbi-botao pequeno variante="secundario">Enviar</urbi-botao>` }),
  ])}
  ${verTudo('Ver na aba Imóveis')}
</urbi-card>`;

const visaoGeral = () => html`<urbi-hospedeiro slot="Visão geral" expandir>
  <urbi-card titulo="Resumo" icone="fa-regular fa-note-sticky">
    <urbi-prosa>Quer casa de 4 quartos com quintal, perto de escola, até R$ 1,5 milhão. Financiamento aprovado. Visitou a casa do Jardim Botânico duas vezes e fez proposta de R$ 1.350.000.</urbi-prosa>
    <urbi-linha quebrar>
      <urbi-badge>Casa</urbi-badge><urbi-badge>4 quartos</urbi-badge><urbi-badge>Jardim Botânico</urbi-badge><urbi-badge>Lago Sul</urbi-badge><urbi-badge>até R$ 1,5 mi</urbi-badge><urbi-badge>Financiamento aprovado</urbi-badge>
    </urbi-linha>
    <urbi-linha><urbi-botao variante="texto" pequeno icone="fa-solid fa-wand-magic-sparkles">Resumir com IA</urbi-botao></urbi-linha>
  </urbi-card>
  ${cartaoCombinam()}
  <urbi-card titulo="Últimas atividades" icone="fa-solid fa-clock-rotate-left">
    ${lista([
      linha({ inicio: avatarAgente('Negociador'), titulo: 'Contraproposta recebida: R$ 1.390.000', apoio: 'Negociador · hoje, 08:12' }),
      linha({ inicio: avatarAgente('Mensageiro'), titulo: 'Seleção enviada com três imóveis', apoio: 'Mensageiro · segunda, 17:40' }),
      linha({ inicio: avatarAgente('Você'), titulo: 'Visita à Casa 4 quartos · Jardim Botânico', apoio: 'Você · sábado, 10:00' }),
    ])}
    ${verTudo('Ver toda a atividade')}
  </urbi-card>
</urbi-hospedeiro>`;

/** O cartão que pede ação agora: abre a lateral no computador e sobe para o topo no celular. */
export const proximoPasso = () => html`<urbi-card titulo="Próximo passo" icone="fa-solid fa-forward">
    <urbi-prosa>Responder a contraproposta de R$ 1.390.000.</urbi-prosa>
    <urbi-prosa papel="secundario">O Negociador passou a decisão a você: está dentro do que o proprietário aceita. Vence hoje, 18h.</urbi-prosa>
    <urbi-linha><urbi-botao variante="primario">Decidir</urbi-botao><urbi-botao variante="fantasma">Adiar</urbi-botao></urbi-linha>
  </urbi-card>`;

/** A lateral da ficha: as tarefas (com a tarefa rápida) e como falar com a pessoa. */
export const lateralCliente = () => html`
  <urbi-card titulo="Tarefas" icone="fa-solid fa-square-check">
    <urbi-stack>
      <urbi-checkbox label="Enviar a minuta do contrato · sexta"></urbi-checkbox>
      <urbi-checkbox label="Pedir a certidão do imóvel · hoje"></urbi-checkbox>
    </urbi-stack>
    <urbi-input icone="fa-solid fa-plus" placeholder="Nova tarefa, e Enter"></urbi-input>
  </urbi-card>
  <urbi-card titulo="Contato" icone="fa-regular fa-address-card">
    <urbi-stack>
      ${par('Telefone', '(61) 99999-0101')}
      ${par('E-mail', 'ana.ribeiro@exemplo.com')}
      ${par('Chegou por', 'Anúncio no Instagram · 2 de dezembro')}
      ${par('Consentimento', 'Aceitou receber mensagens em 2 de dezembro')}
    </urbi-stack>
  </urbi-card>`;

export const telas = [
  { id: 'Cliente', titulo: 'Ficha do cliente · Visão geral', grupo: 'Clientes', arquivo: 'cliente.js',
    render: (ctx) => pagina({ titulo: ANA.nome, subtitulo: 'Quente · em negociação · chegou pelo Instagram · último contato há 2 h', voltar: 'Clientes', acoes: ACOES_CLIENTE(),
      corpo: duas({ destaque: proximoPasso(),
        esquerda: html`${faixaResumo()}${abas(ABAS_CLIENTE, 'Visão geral', visaoGeral())}`,
        direita: lateralCliente() }) }) },
];
