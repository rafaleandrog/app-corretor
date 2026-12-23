// Rodada 5 — Início: primeiro uso, aba "Tarefas e agenda" e aba "Conversão".
// Destino: frontend/telas/inicio.ts (primeiro uso e as abas), telas/agenda.ts (Tarefas e agenda) e
// telas/desempenho.ts + telas/conversao.ts (Conversão).
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista, par, verTudo, celular, CORRETOR } from './_comum.js';
import { ABAS_INICIO, AGENDA, subtituloInicio } from './inicio.js';

// ---------------------------------------------------------------- peças que faltavam no _comum.js
/**
 * Faixa de largura inteira acima das duas colunas (aviso, período, números de resumo). No computador, a faixa e as
 * duas colunas ficam alinhadas pela mesma margem; no celular, a faixa abre a coluna única.
 * Destino: `frontend/moldura.ts`, ao lado de `duasColunas`.
 */
export function comTopo({ slot = nothing, topo, ...colunas }) {
  if (celular()) return html`<urbi-hospedeiro slot=${slot} expandir>${topo}${duas(colunas)}</urbi-hospedeiro>`;
  return html`<urbi-stack slot=${slot} expandir><urbi-hospedeiro>${topo}</urbi-hospedeiro>${duas(colunas)}</urbi-stack>`;
}

/** Os itens de um menu "mais" (os três pontos). */
const itensDeMenu = (itens) => html`<urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>`;

/** Menu "mais" de uma LINHA de lista: o botão pequeno, do tamanho do botão da linha. Destino: `acoesComMais` (frontend/apoio.ts). */
export const maisPequeno = (itens, rotulo = 'Mais ações') => html`<urbi-dropdown flutuante>
  <urbi-botao slot="trigger" pequeno variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel=${rotulo}></urbi-botao>
  ${itensDeMenu(itens)}
</urbi-dropdown>`;

/** Menu "mais" na cabeça de um cartão (a vaga de 40 px do slot `acoes`). */
export const menuDoCartao = (itens, rotulo = 'Mais ações') => html`<urbi-dropdown slot="acoes" flutuante>
  <urbi-botao slot="trigger" pequeno variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel=${rotulo}></urbi-botao>
  ${itensDeMenu(itens)}
</urbi-dropdown>`;

// ---------------------------------------------------------------- 1.2 Início · primeiro uso
/** Os cinco passos de hoje (`PASSOS_INICIAIS`, comum/hoje.ts), na mesma ordem. O cartão some quando os cinco estão feitos. */
const PASSOS = [
  { rotulo: 'Dar nome à conta', feito: true },
  { rotulo: 'Informar o seu telefone', feito: true },
  { rotulo: 'Conectar o Instagram', acao: 'Conectar' },
  { rotulo: 'Cadastrar o primeiro imóvel' },
  { rotulo: 'Publicar a Página' },
];

/** Um passo: feito (riscado pelo ícone), o próximo (com o botão) ou os que vêm depois (a linha leva ao lugar). */
const passo = (p) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-linha alinhar="centro" expandir>
    <urbi-icone icone=${p.feito ? 'circle-check' : 'circle'} familia=${p.feito ? 'solid' : 'regular'} fw></urbi-icone>
    <urbi-prosa papel=${p.feito ? 'secundario' : 'corpo'}>${p.rotulo}</urbi-prosa>
  </urbi-linha>
  ${p.feito
    ? html`<urbi-badge cor="sucesso">Feito</urbi-badge>`
    : p.acao
      ? html`<urbi-botao pequeno variante="primario">${p.acao}</urbi-botao>`
      : html`<urbi-icone icone="chevron-right" fw></urbi-icone>`}
</urbi-linha>`;

/** Primeiros passos: o cartão que pede ação agora na conta vazia (abre a lateral; no celular sobe para o topo). */
const cartaoPrimeirosPassos = () => html`<urbi-card titulo="Primeiros passos · 2 de 5" icone="fa-solid fa-list-check">
  <urbi-barra-progresso valor="0.4" cor="sucesso" rotulo="2 de 5 passos feitos"></urbi-barra-progresso>
  ${lista(PASSOS.map(passo), { clicavel: true })}
</urbi-card>`;

/** Os três números da aba Hoje sem dado: ausência é traço e frase, nunca zero (Estado da Arte § 3). O `urbi-kpi` não tem linha de apoio: a frase vai embaixo da fileira. */
const numerosVazios = () => html`<urbi-grid min="220px" sem-expandir>
    <urbi-kpi rotulo="Clientes novos · 7 dias" valor="—" formato="texto"></urbi-kpi>
    <urbi-kpi rotulo="Visitas à Página · 7 dias" valor="—" formato="texto"></urbi-kpi>
    <urbi-kpi rotulo="Comissão prevista" valor="—" formato="texto"></urbi-kpi>
  </urbi-grid>
  <urbi-prosa papel="fraco">Ainda sem dados. Os números aparecem quando o primeiro cliente chegar.</urbi-prosa>`;

/** "Para você" sem nada: o estado vazio diz o que aparece ali e oferece os dois caminhos para o primeiro cliente. */
const paraVoceVazio = () => html`<urbi-card titulo="Para você" icone="fa-solid fa-inbox">
  <urbi-estado-vazio icone="fa-regular fa-circle-check" mensagem="Nada espera você agora"
    submensagem="Quando um cliente chegar ou um agente precisar de você, aparece aqui."></urbi-estado-vazio>
  <urbi-linha justificar="centro" quebrar>
    <urbi-botao variante="secundario" icone="fa-solid fa-user-plus">Cadastrar um cliente</urbi-botao>
    <urbi-botao variante="fantasma" icone="fa-solid fa-file-import">Importar planilha</urbi-botao>
  </urbi-linha>
</urbi-card>`;

const agendaVazia = () => html`<urbi-card titulo="Hoje na agenda" icone="fa-regular fa-calendar">
  <urbi-prosa papel="secundario">Nada marcado para hoje.</urbi-prosa>
  <urbi-input icone="fa-solid fa-plus" placeholder="Nova tarefa para hoje, e Enter"></urbi-input>
</urbi-card>`;

const agentesDesligados = () => html`<urbi-card titulo="Seus agentes hoje" icone="fa-solid fa-robot">
  <urbi-prosa papel="secundario">Os agentes ainda estão desligados. Depois de ligados, o que fizerem sozinhos aparece aqui.</urbi-prosa>
</urbi-card>`;

/** Só em conta de teste (`demo_disponivel` em GET /inicio): gera os dados de demonstração (POST /demo/semear). */
const avisoContaDeTeste = () => html`<urbi-banner variante="info">
  Esta é uma conta de teste.
  <urbi-botao slot="acao" pequeno variante="secundario">Gerar dados de demonstração</urbi-botao>
</urbi-banner>`;

function primeiroUso() {
  return comTopo({ slot: 'Hoje', topo: avisoContaDeTeste(),
    destaque: cartaoPrimeirosPassos(),
    esquerda: html`${numerosVazios()}${paraVoceVazio()}`,
    direita: html`${agendaVazia()}${agentesDesligados()}` });
}

// ---------------------------------------------------------------- 1.3 Início · Tarefas e agenda
const MENU_DA_TAREFA = [
  { rotulo: 'Abrir o cliente', icone: 'fa-solid fa-user' },
  { rotulo: 'Adiar para amanhã', icone: 'fa-solid fa-clock-rotate-left' },
  { rotulo: 'Não veio', icone: 'fa-solid fa-user-xmark' },
  { rotulo: 'Cancelar', icone: 'fa-solid fa-xmark', perigo: true },
];

/** O apoio de cada compromisso de hoje no formato da aba: "cliente · imóvel · local" (as horas e os títulos são os da aba Hoje). */
const APOIO_DE_HOJE = [
  'Marcos Teixeira · Lote 450 m² · Reserva do Colorado',
  'Carlos Menezes · SQSW 302, Bloco B',
  'Cobertura 3 quartos · Noroeste · faltam 8 fotos',
  'Ana Ribeiro · Casa 4 quartos · Jardim Botânico',
];

/** Os grupos de dia, na ordem fixa. Grupo vazio não aparece. */
const GRUPOS = [
  { titulo: 'Atrasadas', icone: 'fa-solid fa-triangle-exclamation', atrasado: true, itens: [
    { hora: 'seg, 14:00', titulo: 'Retomar o contato com Roberto Lima', apoio: 'Roberto Lima · Cobertura 3 quartos · Noroeste' },
    { hora: 'ter, 17:00', titulo: 'Pedir a certidão do imóvel', apoio: 'Ana Ribeiro · Casa 4 quartos · Jardim Botânico' },
  ] },
  { titulo: 'Hoje', icone: 'fa-solid fa-calendar-day', itens: AGENDA.map((a, i) => ({ ...a, apoio: APOIO_DE_HOJE[i] })) },
  { titulo: 'Amanhã', icone: 'fa-regular fa-calendar', itens: [
    { hora: '10:00', titulo: 'Enviar três lotes que combinam', apoio: 'Fernanda Souza' },
    { hora: '15:00', titulo: 'Ligar para o proprietário da cobertura', apoio: 'Cobertura 3 quartos · Noroeste' },
  ] },
  { titulo: 'Esta semana', icone: 'fa-regular fa-calendar', itens: [
    { hora: 'sex 09:00', titulo: 'Enviar a minuta do contrato', apoio: 'Ana Ribeiro · Casa 4 quartos · Jardim Botânico' },
    { hora: 'sáb 10:00', titulo: 'Visita · Apartamento 3 quartos · Sudoeste', apoio: 'Carlos Menezes · SQSW 302, Bloco B · a confirmar' },
  ] },
  { titulo: 'Depois', icone: 'fa-regular fa-calendar', itens: [
    { hora: 'seg 28/12', titulo: 'Cobrar a resposta do proprietário', apoio: 'Juliana Prado · Apartamento 3 quartos · Sudoeste' },
  ] },
];

/** Uma linha da agenda: hora, o que é, "cliente · imóvel · local", o botão Feito e o menu da linha. */
const linhaDaAgenda = (a, atrasado) => linha({
  inicio: html`<urbi-prosa papel=${atrasado ? 'alerta' : 'mono'}>${a.hora}</urbi-prosa>`,
  titulo: a.titulo, apoio: a.apoio,
  fim: html`<urbi-botao pequeno variante="secundario" icone="fa-solid fa-check">Feito</urbi-botao>${maisPequeno(MENU_DA_TAREFA, 'Mais ações da tarefa')}`,
});

const cartaoDoDia = (g) => html`<urbi-card titulo=${`${g.titulo} · ${g.itens.length}`} icone=${g.icone}>
  ${lista(g.itens.map((a) => linhaDaAgenda(a, g.atrasado)))}
</urbi-card>`;

/** Os próximos sete dias com a contagem de cada um (clicar num dia filtra a lista). */
const SEMANA = [['Hoje, quarta 23', 4], ['Quinta, 24', 2], ['Sexta, 25', 1], ['Sábado, 26', 1], ['Domingo, 27', 0], ['Segunda, 28', 1], ['Terça, 29', 0]];
const cartaoSemana = () => html`<urbi-card titulo="Próximos 7 dias" icone="fa-regular fa-calendar-days">
  ${lista(SEMANA.map(([dia, n]) => html`<urbi-linha justificar="entre" alinhar="centro">
    <urbi-prosa>${dia}</urbi-prosa>
    <urbi-prosa papel="fraco">${n === 0 ? 'livre' : n === 1 ? '1 compromisso' : `${n} compromissos`}</urbi-prosa>
  </urbi-linha>`), { clicavel: true })}
  <urbi-botao variante="secundario" icone="fa-solid fa-calendar-plus" bloco>Nova visita</urbi-botao>
</urbi-card>`;

function tarefasEAgenda() {
  return duas({ slot: 'Tarefas e agenda',
    esquerda: html`
      <urbi-input icone="fa-solid fa-plus" placeholder="Nova tarefa, e Enter"></urbi-input>
      <urbi-chips-atalho .opcoes=${['Tudo', 'Tarefas', 'Visitas', 'Ligações', 'Retornos'].map((o) => ({ id: o, rotulo: o }))} ativo="Tudo"></urbi-chips-atalho>
      ${GRUPOS.map(cartaoDoDia)}`,
    direita: cartaoSemana() });
}

// ---------------------------------------------------------------- 1.4 Início · Conversão
/** As quatro taxas, cada uma com a contagem no rótulo (regra A do fluxo § 3). Com menos de dez casos, "poucos dados" (§ 3.3). */
const quatroTaxas = () => html`<urbi-grid min="280px" sem-expandir>
  <urbi-kpi rotulo="Contato vira venda · 2 de 25" valor="8,0%" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="Visita à Página vira contato · 25 de 285" valor="8,8%" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="Contato vira visita · 9 de 25" valor="36,0%" formato="texto"></urbi-kpi>
  <urbi-kpi rotulo="Visita vira venda · 2 de 9" valor="poucos dados" formato="texto"></urbi-kpi>
</urbi-grid>`;

const periodo = () => html`<urbi-chips-atalho .opcoes=${['30 dias', '90 dias', '12 meses'].map((o) => ({ id: o, rotulo: o }))} ativo="90 dias"></urbi-chips-atalho>`;

/** O funil de seis passos (fluxo § 3.1): quantas pessoas em cada passo e quantas passaram ao seguinte. */
const FUNIL = [
  { passo: 'Visitaram sua Página', pessoas: '285', adiante: '8,8% · 25 de 285' },
  { passo: 'Entraram em contato', pessoas: '25', adiante: '36,0% · 9 de 25' },
  { passo: 'Marcaram visita', pessoas: '9', adiante: '9 de 9 · poucos dados' },
  { passo: 'Visitaram', pessoas: '9', adiante: '4 de 9 · poucos dados' },
  { passo: 'Fizeram proposta', pessoas: '4', adiante: '2 de 4 · poucos dados' },
  { passo: 'Compraram', pessoas: '2', adiante: '' },
];
const COLUNAS_FUNIL = [
  { id: 'passo', label: 'Passo', valor: (f) => f.passo },
  { id: 'pessoas', label: 'Pessoas', alinhamento: 'direita', valor: (f) => f.pessoas },
  { id: 'adiante', label: 'Passaram adiante', render: (f) => html`<urbi-prosa papel="secundario">${f.adiante || '—'}</urbi-prosa>` },
];

const ORIGENS = [
  { origem: 'Minha Página', contatos: 12, visitas: 4, vendas: 1 },
  { origem: 'Instagram', contatos: 8, visitas: 3, vendas: 0 },
  { origem: 'Indicação', contatos: 5, visitas: 2, vendas: 1 },
];
const COLUNAS_ORIGEM = [
  { id: 'origem', label: 'Origem', valor: (o) => o.origem },
  { id: 'contatos', label: 'Contatos', alinhamento: 'direita', valor: (o) => String(o.contatos) },
  { id: 'visitas', label: 'Visitas', alinhamento: 'direita', valor: (o) => String(o.visitas) },
  { id: 'vendas', label: 'Vendas', alinhamento: 'direita', valor: (o) => String(o.vendas) },
];
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const cartaoFunil = () => html`<urbi-card titulo="Da visita à Página até a venda" icone="fa-solid fa-filter">
  ${celular()
    ? lista(FUNIL.map((f) => linha({ titulo: `${f.passo} · ${f.pessoas}`, apoio: f.adiante ? `Passaram adiante: ${f.adiante}` : '' })))
    : html`<urbi-tabela .colunas=${COLUNAS_FUNIL} .linhas=${FUNIL}></urbi-tabela>`}
</urbi-card>`;

const cartaoOrigem = () => html`<urbi-card titulo="Por origem" icone="fa-solid fa-signs-post">
  ${celular()
    ? lista(ORIGENS.map((o) => linha({ titulo: o.origem, apoio: `${plural(o.contatos, 'contato', 'contatos')} · ${plural(o.visitas, 'visita', 'visitas')} · ${plural(o.vendas, 'venda', 'vendas')}` })))
    : html`<urbi-tabela .colunas=${COLUNAS_ORIGEM} .linhas=${ORIGENS}></urbi-tabela>`}
</urbi-card>`;

const cartaoDinheiro = () => html`<urbi-card titulo="Dinheiro" icone="fa-solid fa-sack-dollar">
  <urbi-stack>
    ${par('Vendido no mês', 'R$ 980.000 · 1 venda')}
    ${par('Comissão fechada no mês', 'R$ 49.000')}
    ${par('Comissão prevista', 'R$ 71.400 · 4 negócios abertos')}
  </urbi-stack>
</urbi-card>`;

/** Uma frase, a que `GET /numeros` já devolve em `o_que_melhorar` (comum/numeros.ts, `oQueMelhorar`), com o atalho dela. */
const MELHORAR = [
  { frase: 'O passo que mais perde é "contato vira visita": 16 contatos ainda não marcaram visita. O motivo mais citado nos perdidos é o preço.', atalho: 'Ver os 16 clientes' },
];
const cartaoMelhorar = () => html`<urbi-card titulo="O que melhorar" icone="fa-regular fa-lightbulb">
  ${lista(MELHORAR.map((m) => html`<urbi-stack>
    <urbi-prosa>${m.frase}</urbi-prosa>
    <urbi-linha><urbi-botao variante="texto" pequeno>${m.atalho}</urbi-botao></urbi-linha>
  </urbi-stack>`))}
  ${verTudo('Outros relatórios')}
</urbi-card>`;

function conversao() {
  return comTopo({ slot: 'Conversão', topo: html`${periodo()}${quatroTaxas()}`,
    esquerda: html`${cartaoFunil()}${cartaoOrigem()}`,
    direita: html`${cartaoDinheiro()}${cartaoMelhorar()}` });
}

// ---------------------------------------------------------------- telas
const inicio = (subtitulo, aba, conteudo) => pagina({ titulo: 'Início', subtitulo, corpo: abas(ABAS_INICIO, aba, conteudo) });

export const telas = [
  { id: 'Inicio-primeiro-uso', titulo: 'Início · primeiro uso', grupo: 'Início', arquivo: 'inicio2.js',
    render: (ctx) => inicio(`Boas-vindas, ${CORRETOR.primeiro}. Em cinco passos o seu escritório fica pronto.`, 'Hoje', primeiroUso()) },
  { id: 'Inicio-tarefas', titulo: 'Início · Tarefas e agenda', grupo: 'Início', arquivo: 'inicio2.js',
    render: (ctx) => inicio(subtituloInicio, 'Tarefas e agenda', tarefasEAgenda()) },
  { id: 'Inicio-conversao', titulo: 'Início · Conversão', grupo: 'Início', arquivo: 'inicio2.js',
    render: (ctx) => inicio(subtituloInicio, 'Conversão', conversao()) },
];
