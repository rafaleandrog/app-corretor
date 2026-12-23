// Rodada 5 — Início (aba Hoje). Destino: frontend/telas/inicio.ts.
import { html, nothing } from 'lit';
import { pagina, duas, linha, lista, abas, avatarAgente, verTudo, CORRETOR, HOJE } from './_comum.js';

export const ABAS_INICIO = ['Hoje', 'Tarefas e agenda', 'Conversão'];

/** A lista única "Para você": decisões que os agentes trouxeram e o que é seu de hoje, por urgência e prazo (fluxo § 8.1). */
export const PARA_VOCE = [
  { agente: 'Negociador', titulo: 'Contraproposta de Ana Ribeiro: R$ 1.390.000', apoio: 'Casa 4 quartos · Jardim Botânico. Está dentro do que o proprietário aceita.', prazo: 'vence hoje, 18h', acao: 'Decidir', urgente: true },
  { agente: 'Mensageiro', titulo: 'Responder Carlos Menezes sobre a visita de sábado', apoio: 'Ele perguntou se pode ser às 10h. A resposta está pronta para você ver.', prazo: 'há 12 min', acao: 'Ver e enviar' },
  { agente: 'Porteiro', titulo: 'Contato novo pela Página: Fernanda Souza', apoio: 'Quer lote até R$ 450 mil. Três imóveis seus combinam.', prazo: 'há 40 min', acao: 'Ver' },
  { agente: 'Você', titulo: 'Levar a proposta de Juliana Prado ao proprietário', apoio: 'Apartamento 3 quartos · Sudoeste. Proposta de R$ 920.000.', prazo: 'hoje', acao: 'Abrir' },
  { agente: 'Rotina', titulo: 'Roberto Lima está sem resposta há 9 dias', apoio: 'A mensagem de retomada está escrita. Enviar ou deixar para depois?', prazo: 'atrasado', acao: 'Ver e enviar' },
];

export const AGENDA = [
  { hora: '09:30', titulo: 'Ligar para Marcos Teixeira', apoio: 'Perguntar o que achou do lote', tipo: 'Ligação' },
  { hora: '11:00', titulo: 'Visita · Apartamento 3 quartos · Sudoeste', apoio: 'Carlos Menezes', tipo: 'Visita' },
  { hora: '15:00', titulo: 'Fotos da Cobertura · Noroeste', apoio: 'Faltam 8 fotos para publicar', tipo: 'Tarefa' },
  { hora: '18:00', titulo: 'Prazo da contraproposta de Ana Ribeiro', apoio: 'Negociação', tipo: 'Prazo' },
];

export const itemParaVoce = (i) => linha({
  inicio: avatarAgente(i.agente),
  titulo: i.titulo, apoio: `${i.agente === 'Você' ? '' : i.agente + ' · '}${i.apoio}`,
  fim: html`<urbi-prosa papel=${i.urgente || i.prazo === 'atrasado' ? 'alerta' : 'fraco'}>${i.prazo}</urbi-prosa>
    <urbi-botao pequeno variante=${i.urgente ? 'primario' : 'secundario'}>${i.acao}</urbi-botao>`,
});

export const cartaoParaVoce = (itens = PARA_VOCE, total = 8) => html`<urbi-card titulo="Para você" icone="fa-solid fa-inbox">
  ${lista(itens.map(itemParaVoce))}
  ${verTudo(`Ver as ${total} pendências`)}
</urbi-card>`;

/** Agenda do dia com a tarefa rápida embaixo: escrever e Enter cria a tarefa para hoje (novidade de fluxo N3). */
export const cartaoAgenda = () => html`<urbi-card titulo="Hoje na agenda" icone="fa-regular fa-calendar">
  ${lista(AGENDA.map((a) => linha({
    inicio: html`<urbi-prosa papel="mono">${a.hora}</urbi-prosa>`, titulo: a.titulo, apoio: a.apoio,
  })))}
  <urbi-input icone="fa-solid fa-plus" placeholder="Nova tarefa para hoje, e Enter"></urbi-input>
</urbi-card>`;

/** O que os agentes fizeram hoje sem parar para perguntar, com o Desfazer na tela Para você (fluxo § 8.2). */
export const cartaoAgentesHoje = () => html`<urbi-card titulo="Seus agentes hoje" icone="fa-solid fa-robot">
  <urbi-stack>
    <urbi-prosa papel="secundario">Porteiro classificou 6 contatos.</urbi-prosa>
    <urbi-prosa papel="secundario">Mensageiro enviou 4 mensagens.</urbi-prosa>
    <urbi-prosa papel="secundario">Negociador respondeu 1 contraproposta.</urbi-prosa>
  </urbi-stack>
  ${verTudo('Ver e desfazer')}
</urbi-card>`;

export const tresNumeros = () => html`<urbi-grid min="220px" sem-expandir>
  <urbi-kpi rotulo="Clientes novos · 7 dias" valor="5"></urbi-kpi>
  <urbi-kpi rotulo="Visitas à Página · 7 dias" valor="285"></urbi-kpi>
  <urbi-kpi rotulo="Comissão prevista" valor="R$ 71.400" formato="texto"></urbi-kpi>
</urbi-grid>`;

export const subtituloInicio = `Bom dia, ${CORRETOR.primeiro}. Hoje é ${HOJE}: 3 decisões e 4 compromissos esperam você.`;

function hoje() {
  return duas({ slot: 'Hoje',
    esquerda: html`${tresNumeros()}${cartaoParaVoce()}`,
    direita: html`${cartaoAgenda()}${cartaoAgentesHoje()}` });
}

export const telas = [
  { id: 'Inicio', titulo: 'Início · Hoje', grupo: 'Início', arquivo: 'inicio.js',
    render: (ctx) => pagina({ titulo: 'Início', subtitulo: subtituloInicio, corpo: abas(ABAS_INICIO, 'Hoje', hoje()) }) },
];
