import { html, nothing, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, contaDeTrabalho, enviar, filtrosDaUrl, filtrosNaUrl, gesto, mensagemDeErro, noCelular, ROTULO_TIPO_ATIVIDADE } from '../apoio.js';
import { diaCivil, horaNoFuso, instanteNoDia, somarDias } from '../../comum/fuso.js';
import { fusoDaConta } from '../recursos.js';
import { estadoCarregando, estadoErro, estadoVazio } from '../estados.js';
import { moldura } from '../moldura.js';
import { novaVisita } from '../criar.js';
import { fecharMenu, filtros } from '../visual.js';

declare const urbiVerso: UrbiVersoAPI;

type Atividade = Record<string, any>;

/**
 * Evento da janela: uma atividade (tarefa ou visita) foi criada pelo Criar, pelo Agendar da ficha ou pelo Assistente
 * (ou mudou nesta tela). Quem a mostra relê os próprios dados: o Início (`index.ts`), esta aba e a ficha do cliente
 * de `detail.contato_id`.
 */
export const TAREFA_CRIADA = 'pc:tarefa-criada';

/** Anuncia a atividade que o servidor gravou, com o cliente dela (`null`: sem cliente). */
export function anunciarAtividade(criada: Atividade | null | undefined) {
  window.dispatchEvent(new CustomEvent<{ contato_id: number | null }>(TAREFA_CRIADA, { detail: { contato_id: Number(criada?.contato_id) || null } }));
}

// Início, aba Tarefas e agenda (rodada 5, roteiro § 1.3): a tarefa rápida, uma fileira de filtros por tipo, um
// cartão por grupo de dia (no fuso da conta) e, ao lado, "Próximos 7 dias". Mostra o que está pendente nos
// próximos 14 dias, mais o atrasado (D-82). Na URL: `?atividade=` (o tipo) e `?dia=` (um dia da semana ao lado).

// ---------- Grupos ----------

export const GRUPOS = [
  { id: 'atrasadas', titulo: 'Atrasadas', icone: 'fa-solid fa-triangle-exclamation' },
  { id: 'hoje', titulo: 'Hoje', icone: 'fa-solid fa-calendar-day' },
  { id: 'amanha', titulo: 'Amanhã', icone: 'fa-regular fa-calendar' },
  { id: 'semana', titulo: 'Esta semana', icone: 'fa-regular fa-calendar' },
  { id: 'depois', titulo: 'Depois', icone: 'fa-regular fa-calendar' },
] as const;
export type Grupo = (typeof GRUPOS)[number]['id'];

/** O dia da semana de um dia civil (0 = domingo). */
const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** Em que grupo cai um instante, no fuso da conta. A semana vai de segunda a domingo. */
export function grupoDe(quando: string, agora: Date, fuso?: string): Grupo {
  const d = diaCivil(quando, fuso);
  const hoje = diaCivil(agora, fuso);
  if (d < hoje) return 'atrasadas';
  if (d === hoje) return 'hoje';
  if (d === somarDias(hoje, 1)) return 'amanha';
  return d <= somarDias(hoje, (7 - diaDaSemana(hoje)) % 7) ? 'semana' : 'depois';
}

/** O nome de um dia civil, sem "-feira". */
const nomeDoDia = (dia: string, opcoes: Intl.DateTimeFormatOptions) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('pt-BR', { ...opcoes, timeZone: 'UTC' }).replace('-feira', '').replace('.', '');

/** A hora da linha: só a hora em Hoje e Amanhã; nos outros grupos, com o dia. */
function quandoNaLinha(quando: string, grupo: Grupo, fuso?: string): string {
  const hora = horaNoFuso(quando, fuso);
  if (grupo === 'hoje' || grupo === 'amanha') return hora;
  const dia = diaCivil(quando, fuso);
  const data = `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  if (grupo === 'semana') return `${nomeDoDia(dia, { weekday: 'short' })} ${hora}`;
  return `${nomeDoDia(dia, { weekday: 'short' })} ${data} ${hora}`;
}

// ---------- Dados ----------

const estado = {
  conta: null as number | null,
  atividades: null as Atividade[] | null,
  total: 0,
  falha: null as string | null,
  /** O que está na página ficou velho (entrada na aba, atividade criada): o próximo desenho relê. */
  velho: true,
  geracao: 0,
  /** As atividades com um envio em voo, para o botão não sair duas vezes. */
  agindo: new Set<number>(),
};
let redesenhar: () => void = () => {};

/** Invalida o que há e o que está em voo: uma resposta antiga nunca cobre o que veio depois. */
function envelhecer() {
  estado.velho = true;
  estado.geracao++;
}

if (typeof window !== 'undefined') window.addEventListener?.(TAREFA_CRIADA, () => {
  envelhecer();
  redesenhar();
});

/** Cada entrada na aba relê; a lista que já está na tela fica até a resposta. */
export const aoAbrirAgenda = envelhecer;

async function carregar() {
  estado.falha = null;
  const geracao = ++estado.geracao;
  const ate = new Date(Date.now() + 14 * 86400e3);
  const g = gesto();
  try {
    const r = await g.esperar(chamarApi(`/atividades?status=pendente&ate=${encodeURIComponent(ate.toISOString())}`));
    if (geracao !== estado.geracao) return;
    estado.atividades = r.dados;
    estado.total = r.total ?? r.dados.length;
  } catch (e) {
    if (g.encerrado(e) || geracao !== estado.geracao) return;
    estado.falha = mensagemDeErro(e);
  }
  redesenhar();
}

/** Todo envio confere a conta: o que está na tela pode ser da anterior, e então nada sai. */
async function alterar(a: Atividade, corpo: Record<string, unknown>) {
  if (estado.conta !== contaDeTrabalho()) return redesenhar();
  const g = gesto();
  if (!g.vivo() || estado.agindo.has(a.id)) return;
  estado.agindo.add(a.id);
  redesenhar();
  try {
    await g.esperar(enviar('PATCH', `/atividades/${a.id}`, corpo));
    anunciarAtividade(a);
  } catch (e) {
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível atualizar', mensagem: mensagemDeErro(e), tipo: 'erro' });
  } finally {
    estado.agindo.delete(a.id);
    redesenhar();
  }
}

/** Amanhã (a partir de hoje), na mesma hora de antes, no fuso da conta. */
export function amanhaNaMesmaHora(quando: string, agora: Date, fuso?: string): Date {
  const [h, min] = horaNoFuso(quando, fuso).split(':').map(Number);
  return new Date(instanteNoDia(somarDias(diaCivil(agora, fuso), 1), h, fuso).getTime() + min * 60_000);
}

// ---------- Desenho ----------

const TIPOS_DO_FILTRO = [
  { id: 'tudo', rotulo: 'Tudo', valor: '' },
  { id: 'tarefa', rotulo: 'Tarefas' },
  { id: 'visita', rotulo: 'Visitas' },
  { id: 'ligacao', rotulo: 'Ligações' },
  { id: 'retorno', rotulo: 'Retornos' },
];

const item = (rotulo: string, icone: string, aoEscolher: () => void, perigo = false) =>
  html`<urbi-dropdown-item icone=${icone} ?perigo=${perigo} @urbi:dropdown-select=${(e: Event) => (fecharMenu(e), aoEscolher())}>${rotulo}</urbi-dropdown-item>`;

/** A linha: a hora, o que é, "cliente · imóvel · local", o botão Feito e o menu. */
export function linhaDaAgenda(a: Atividade, grupo: Grupo): TemplateResult {
  const fuso = fusoDaConta();
  const quando = quandoNaLinha(a.quando, grupo, fuso);
  const apoio = [a.tipo === 'tarefa' ? '' : ROTULO_TIPO_ATIVIDADE[a.tipo], a.contato_nome ?? 'sem cliente', a.imovel_codigo, a.local].filter(Boolean).join(' · ');
  const hora = html`<urbi-prosa papel=${grupo === 'atrasadas' ? 'alerta' : 'mono'}>${quando}</urbi-prosa>`;
  const botoes = html`<urbi-botao variante="secundario" icone="fa-solid fa-check" ?carregando=${estado.agindo.has(a.id)} @click=${() => void alterar(a, { status: 'feita' })}>Feito</urbi-botao>
    <urbi-dropdown flutuante>
      <urbi-botao slot="trigger" variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel="Mais ações da tarefa" title="Mais"></urbi-botao>
      <div slot="menu">
        ${a.contato_id ? item('Abrir o cliente', 'fa-solid fa-user', () => urbiVerso.navegarSub(`/clientes/${a.contato_id}`)) : nothing}
        ${grupo === 'atrasadas' || grupo === 'hoje'
          ? item('Adiar para amanhã', 'fa-solid fa-clock-rotate-left', () => void alterar(a, { quando: amanhaNaMesmaHora(a.quando, new Date(), fusoDaConta()).toISOString() }))
          : nothing}
        ${a.tipo === 'visita' ? item('Não veio', 'fa-solid fa-user-xmark', () => void alterar(a, { status: 'nao_compareceu' })) : nothing}
        ${item('Cancelar', 'fa-solid fa-xmark', () => void alterar(a, { status: 'cancelada' }), true)}
      </div>
    </urbi-dropdown>`;
  // No celular o texto quebra, inteiro, e os botões vão para baixo: ao lado deles o título saía em cinco letras.
  if (noCelular()) {
    return html`<urbi-stack>
      <urbi-linha alinhar="centro">
        ${hora}
        <urbi-stack expandir>
          <urbi-prosa>${a.titulo}</urbi-prosa>
          <urbi-prosa papel="secundario">${apoio}</urbi-prosa>
        </urbi-stack>
      </urbi-linha>
      <urbi-linha justificar="fim" alinhar="centro">${botoes}</urbi-linha>
    </urbi-stack>`;
  }
  // `truncar` nas duas linhas e `expandir` no stack (#180): sem isso o título longo era cortado sem "…".
  return html`<urbi-linha justificar="entre" alinhar="centro">
    ${hora}
    <urbi-stack expandir>
      <urbi-prosa truncar title=${a.titulo}>${a.titulo}</urbi-prosa>
      <urbi-prosa papel="secundario" truncar title=${apoio}>${apoio}</urbi-prosa>
    </urbi-stack>
    ${botoes}
  </urbi-linha>`;
}

/** Os sete dias a partir de hoje, cada um com a contagem de pendências. */
function semana(atividades: Atividade[], agora: Date, fuso: string | undefined) {
  const hoje = diaCivil(agora, fuso);
  return Array.from({ length: 7 }, (_, i) => {
    const dia = somarDias(hoje, i);
    const nome = nomeDoDia(dia, { weekday: 'long' });
    const rotulo = i === 0 ? `Hoje, ${nome} ${Number(dia.slice(8))}` : `${nome[0].toUpperCase()}${nome.slice(1)}, ${Number(dia.slice(8))}`;
    return { dia, rotulo, quantos: atividades.filter((a) => diaCivil(a.quando, fuso) === dia).length };
  });
}

type DiaDaSemana = ReturnType<typeof semana>[number];

const escolherDia = (dia: string | null) => {
  filtrosNaUrl(filtrosDaUrl(), { dia });
  redesenhar();
};

function cartaoSemana(dias: DiaDaSemana[], escolhido: string) {
  return html`<urbi-card titulo="Próximos 7 dias" icone="fa-regular fa-calendar-days">
    <urbi-stack>
      <urbi-lista clicavel separador .itens=${dias} .itemAtivo=${(d: DiaDaSemana) => d.dia === escolhido}
        .render_item=${(d: DiaDaSemana) => html`<urbi-linha justificar="entre" alinhar="centro">
          <urbi-prosa>${d.rotulo}</urbi-prosa>
          <urbi-prosa papel="dica">${d.quantos === 0 ? 'livre' : d.quantos === 1 ? '1 compromisso' : `${d.quantos} compromissos`}</urbi-prosa>
        </urbi-linha>`}
        @urbi:lista-click=${(e: CustomEvent) => {
          const { dia } = e.detail.item as DiaDaSemana;
          escolherDia(dia === escolhido ? null : dia);
        }}></urbi-lista>
      <urbi-botao variante="secundario" icone="fa-solid fa-calendar-plus" bloco @click=${() => void novaVisita()}>Nova visita</urbi-botao>
    </urbi-stack>
  </urbi-card>`;
}

function grupos(visiveis: Atividade[], agora: Date, fuso: string | undefined) {
  return GRUPOS.map((g) => {
    const itens = visiveis.filter((a) => grupoDe(a.quando, agora, fuso) === g.id);
    return itens.length
      ? html`<urbi-card titulo=${`${g.titulo} · ${itens.length}`} icone=${g.icone}>
          <urbi-lista separador .itens=${itens} .render_item=${(a: Atividade) => linhaDaAgenda(a, g.id)}></urbi-lista>
        </urbi-card>`
      : nothing;
  });
}

function lista(atualizar: () => void, dia: string, agora: Date) {
  const todas = estado.atividades;
  const falha = estado.falha
    ? estadoErro({ mensagem: estado.falha, aoTentar: () => (envelhecer(), atualizar()) })
    : nothing;
  // Falha ao recarregar mantém a lista que já estava na tela.
  if (!todas) return estado.falha ? falha : estadoCarregando('Carregando a agenda…');
  if (!todas.length) {
    return html`${falha}${estadoVazio({
      icone: 'fa-solid fa-calendar-check',
      mensagem: 'Nada pendente nos próximos 14 dias',
      dica: 'Agende ligações, visitas e reuniões pela ficha de cada cliente.',
      acoes: [{ rotulo: 'Abrir Clientes', icone: 'fa-solid fa-users', aoEscolher: () => urbiVerso.navegarSub('/clientes') }],
    })}`;
  }
  const fuso = fusoDaConta();
  const tipo = filtrosDaUrl().get('atividade');
  const visiveis = todas.filter((a) =>
    (!TIPOS_DO_FILTRO.some((t) => t.id === tipo && t.valor !== '') || a.tipo === tipo) && (!dia || diaCivil(a.quando, fuso) === dia));
  return html`${falha}
    ${estado.total > todas.length
      ? html`<urbi-banner variante="alerta">Mostrando ${todas.length} de ${estado.total} pendências. Conclua ou cancele as atrasadas para ver as demais.</urbi-banner>`
      : nothing}
    ${dia
      ? html`<urbi-linha alinhar="centro" quebrar>
          <urbi-prosa papel="secundario">Mostrando só ${nomeDoDia(dia, { weekday: 'long', day: 'numeric', month: 'long' })}.</urbi-prosa>
          <urbi-botao variante="texto" @click=${() => escolherDia(null)}>Ver todos os dias</urbi-botao>
        </urbi-linha>`
      : nothing}
    ${visiveis.length ? grupos(visiveis, agora, fuso) : html`<urbi-prosa papel="dica">Nada pendente neste filtro.</urbi-prosa>`}
    <urbi-prosa papel="dica">As atrasadas e os próximos 14 dias.</urbi-prosa>`;
}

/**
 * O conteúdo da aba, com o `slot` dela. `topo` é o que o Início põe acima da lista (a tarefa rápida e os avisos);
 * `vigia`, o redesenho ao cruzar o corte do celular.
 */
export function renderAgenda(atualizar: () => void, { slot, topo = nothing, vigia = nothing }: { slot: string; topo?: unknown; vigia?: unknown }): TemplateResult {
  redesenhar = atualizar;
  if (estado.conta !== contaDeTrabalho()) {
    estado.conta = contaDeTrabalho();
    estado.atividades = null;
    estado.falha = null;
    envelhecer();
  }
  if (estado.velho) {
    estado.velho = false;
    queueMicrotask(() => void carregar());
  }
  const agora = new Date();
  const fuso = fusoDaConta();
  const dias = estado.atividades ? semana(estado.atividades, agora, fuso) : null;
  const pedido = filtrosDaUrl().get('dia') ?? '';
  // Dia que já saiu da janela dos sete (link antigo, virada do dia) não filtra.
  const dia = dias?.some((d) => d.dia === pedido) ? pedido : '';
  return moldura(
    {
      menu: '/',
      slot,
      forma: 'principal-lateral',
      lista: html`${vigia}<urbi-stack>
        ${topo}
        ${filtros({ chave: 'atividade', opcoes: TIPOS_DO_FILTRO, aoMudar: () => atualizar() })}
        ${lista(atualizar, dia, agora)}
      </urbi-stack>`,
      centro: dias ? cartaoSemana(dias, dia) : nothing,
      rotulos: { lista: 'Tarefas', centro: 'Próximos 7 dias' },
      painel: 'esquerda',
    },
    atualizar,
  );
}
