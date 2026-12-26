import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { UrbiColunaTabela, UrbiVersoAPI } from '@urbiverso/sdk';
import { enviar, gesto, mensagemDeErro, lerPreparandoFunil } from '../apoio.js';
import { abaDaUrl, abaNaUrl, fecharMenu } from '../visual.js';
import { celular } from '../moldura.js';
import { ABERTAS_MAX, ABERTAS_MIN, MENSAGEM_LIMITE_ABERTAS, PIPELINE_COM_LIMITE } from '../../comum/crm';
import { MARCO_PADRAO } from '../../comum/funil';
import './agentes.js';
import './playbook.js';

declare const urbiVerso: UrbiVersoAPI;

interface Etapa {
  id?: number;
  pipeline: string;
  nome: string;
  tipo: 'aberta' | 'ganha' | 'perdida';
  probabilidade: number;
  ativa?: boolean;
  marco?: string | null;
}

const PIPELINES = [
  { id: 'compra', secao: 'compra', aba: 'Compra', titulo: 'Etapas do funil de compra' },
  { id: 'venda_captacao', secao: 'venda', aba: 'Venda e captação', titulo: 'Etapas do funil de venda e captação' },
];
/** As três abas da seção (rodada 5, R5-21), no parâmetro `?secao=`. */
const ABAS = [...PIPELINES.map((p) => ({ id: p.secao, label: p.aba })), { id: 'abordagens', label: 'Abordagens' }];
const IDS_ABAS = ABAS.map((a) => a.id);

/** "Conta como" (#281): o ponto do caminho de cada funil. Marco antigo fora destes aparece na etapa que o tem. */
const CONTA_COMO: Record<string, { valor: string; rotulo: string }[]> = {
  compra: [
    { valor: 'novo', rotulo: 'Novo' },
    { valor: 'atendimento', rotulo: 'Atendimento' },
    { valor: 'visitou', rotulo: 'Visita' },
    { valor: 'proposta', rotulo: 'Proposta' },
  ],
  venda_captacao: [
    { valor: 'contato', rotulo: 'Contato' },
    { valor: 'avaliacao', rotulo: 'Avaliação' },
    { valor: 'autorizacao', rotulo: 'Autorização' },
    { valor: 'anunciado', rotulo: 'Anunciado' },
    { valor: 'proposta', rotulo: 'Proposta' },
  ],
};
const ROTULO_MARCO: Record<string, string> = {
  novo: 'Novo', atendimento: 'Atendimento', qualificado: 'Qualificado', visita: 'Visita marcada', visitou: 'Visita',
  proposta: 'Proposta', documentacao: 'Documentação', contato: 'Contato', avaliacao: 'Avaliação', autorizacao: 'Autorização', anunciado: 'Anunciado',
};
const marcoDa = (e: Etapa) => e.marco ?? MARCO_PADRAO[e.nome] ?? null;
/** As opções de "Conta como" da etapa: as do funil, mais o marco que ela já tem, e "Não conta" quando ela não tem nenhum. */
function opcoesContaComo(pipeline: string, atual: string | null) {
  const base = CONTA_COMO[pipeline] ?? [];
  const extra = atual && !base.some((o) => o.valor === atual) ? [{ valor: atual, rotulo: ROTULO_MARCO[atual] ?? atual }] : [];
  return [...base, ...extra, ...(atual ? [] : [{ valor: '', rotulo: 'Não conta' }])];
}
const abertas = (lista: Etapa[] | undefined) => (lista ?? []).filter((e) => e.tipo === 'aberta').length;

// Ajustes › Funil e abordagens: as etapas de cada funil, na ordem, com a probabilidade usada na previsão,
// e as abordagens (`pc-playbook`), cada coisa numa aba. Editar é em rascunho local, que continua ao trocar
// de aba; "Salvar" manda a lista inteira do funil e o backend valida as regras.
@customElement('pc-tela-funil-ajustes')
export class PcTelaFunilAjustes extends LitElement {
  @state() private rascunho: Record<string, Etapa[]> = {};
  @state() private aba = abaDaUrl(IDS_ABAS, { chave: 'secao' });
  /** Funis com o salvamento (PUT e releitura) em voo. */
  @state() private salvando: Record<string, boolean> = {};
  /** Funil gravado que não deu para reler: o texto do erro, até a releitura dar certo. */
  @state() private semReleitura: Record<string, string> = {};
  @state() private falha: string | null = null;
  /** O texto da API quando o PUT de um funil é recusado, por funil; some ao editar aquele funil ou salvar com sucesso. */
  @state() private recusas: Record<string, string> = {};
  /**
   * A conta em que a tela nasceu (a troca de conta a recria). Toda continuação passa por `vida.esperar`:
   * trocada a conta com o formulário aberto ou o PUT em voo, o rascunho de A não vai para B, nem há aviso.
   */
  private readonly vida = gesto();

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  private async lerAtivas(): Promise<Etapa[]> {
    const r = await this.vida.esperar(lerPreparandoFunil('/funil/etapas'));
    return (r.etapas as Etapa[]).filter((e) => e.ativa !== false);
  }

  /** A primeira carga e o "Tentar de novo" da tela: os dois funis. */
  private async carregar() {
    this.falha = null;
    try {
      const ativas = await this.lerAtivas();
      this.rascunho = Object.fromEntries(PIPELINES.map((p) => [p.id, ativas.filter((e) => e.pipeline === p.id)]));
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.falha = mensagemDeErro(e);
    }
  }

  /** Depois de salvar: troca só o rascunho do funil salvo; o do outro, com o que não foi salvo, fica. */
  private async reler(pipeline: string) {
    try {
      const ativas = await this.lerAtivas();
      this.rascunho = { ...this.rascunho, [pipeline]: ativas.filter((e) => e.pipeline === pipeline) };
      const { [pipeline]: _lida, ...resto } = this.semReleitura;
      this.semReleitura = resto;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.semReleitura = { ...this.semReleitura, [pipeline]: mensagemDeErro(e) };
    }
  }

  /**
   * Funil sem edição: a releitura troca o rascunho dele, então o que se mexesse durante o envio sumiria;
   * sem a releitura, a etapa nova ainda não tem `id` e um segundo "Salvar" a criaria de novo.
   */
  private bloqueado(pipeline: string): boolean {
    return !!this.salvando[pipeline] || pipeline in this.semReleitura;
  }

  private alterar(pipeline: string, lista: Etapa[]) {
    this.rascunho = { ...this.rascunho, [pipeline]: lista };
    this.limparRecusa(pipeline);
  }

  private limparRecusa(pipeline: string) {
    if (!(pipeline in this.recusas)) return;
    const { [pipeline]: _tirada, ...resto } = this.recusas;
    this.recusas = resto;
  }

  private mover(pipeline: string, i: number, delta: number) {
    const lista = [...this.rascunho[pipeline]];
    const j = i + delta;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    this.alterar(pipeline, lista);
  }

  private async editar(pipeline: string, i: number | null) {
    if (!this.vida.vivo()) return;
    const atual = i === null ? null : this.rascunho[pipeline][i];
    let v: Record<string, unknown> | null;
    try {
      v = await this.vida.esperar(urbiVerso.formulario({
        titulo: atual ? 'Editar etapa' : 'Nova etapa',
        campos: [
          // Etapa final (ganho/perdido) mantém o nome: só a chance muda.
          ...(atual && atual.tipo !== 'aberta'
            ? []
            : [{ nome: 'nome', tipo: 'texto' as const, rotulo: 'Nome', obrigatorio: true, valor: atual?.nome ?? '' }]),
          // Etapa nova é sempre em andamento; Ganho e Perdido são fixos e ficam no fim (P20).
          ...(atual && atual.tipo !== 'aberta'
            ? []
            : [{ nome: 'marco', tipo: 'selecao' as const, rotulo: 'Conta como', valor: (atual ? marcoDa(atual) : null) ?? (pipeline === PIPELINE_COM_LIMITE ? 'atendimento' : ''), opcoes: opcoesContaComo(pipeline, atual ? marcoDa(atual) : pipeline === PIPELINE_COM_LIMITE ? 'atendimento' : null) }]),
          { nome: 'probabilidade', tipo: 'numero', rotulo: 'Chance de fechar (%)', min: 0, max: 100, valor: Math.round((atual?.probabilidade ?? 0.15) * 100) },
        ],
      }));
    } catch (e) {
      // Conta trocada com o formulário aberto: a etapa não entra em rascunho nenhum.
      if (this.vida.encerrado(e)) return;
      throw e;
    }
    if (!v) return;
    const tipo: Etapa['tipo'] = atual?.tipo ?? 'aberta';
    const marco = tipo === 'aberta' ? (v.marco ? String(v.marco) : null) : null;
    const etapa: Etapa = { ...atual, pipeline, nome: atual && atual.tipo !== 'aberta' ? atual.nome : String(v.nome), tipo, marco, probabilidade: Number(v.probabilidade ?? 0) / 100 };
    const lista = [...this.rascunho[pipeline]];
    // Etapa nova entra antes das finais (ganho/perdido), que ficam no fim do funil.
    const fim = lista.findIndex((e) => e.tipo !== 'aberta');
    if (i === null) lista.splice(fim < 0 ? lista.length : fim, 0, etapa);
    else lista[i] = etapa;
    this.alterar(pipeline, lista);
  }

  private async salvar(pipeline: string) {
    if (!this.vida.vivo()) return;
    this.salvando = { ...this.salvando, [pipeline]: true };
    this.limparRecusa(pipeline);
    try {
      const etapas = this.rascunho[pipeline].map((e) => ({ id: e.id, nome: e.nome, tipo: e.tipo, probabilidade: e.probabilidade, marco: e.tipo === 'aberta' ? marcoDa(e) : null }));
      await this.vida.esperar(enviar('PUT', `/funil/etapas/${pipeline}`, { etapas }));
      urbiVerso.notificar('Funil salvo.', 'sucesso');
      // Falha da releitura não é recusa do PUT: `reler` a guarda à parte.
      await this.reler(pipeline);
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      this.recusas = { ...this.recusas, [pipeline]: mensagemDeErro(e) };
    } finally {
      this.salvando = { ...this.salvando, [pipeline]: false };
    }
  }

  private colunas(pipeline: string): UrbiColunaTabela[] {
    return [
      { id: 'nome', label: 'Etapa' },
      {
        id: 'marco',
        label: 'Conta como',
        render: (l) => {
          const e = l as Etapa;
          if (e.tipo !== 'aberta') return html`<urbi-badge cor=${e.tipo === 'ganha' ? 'sucesso' : 'padrao'}>final</urbi-badge>`;
          const m = marcoDa(e);
          return m ? html`${ROTULO_MARCO[m] ?? m}` : html`<urbi-prosa papel="dica" inline>Não conta</urbi-prosa>`;
        },
      },
      { id: 'probabilidade', label: 'Chance', alinhamento: 'direita', valor: (l) => `${Math.round((l as Etapa).probabilidade * 100)}%` },
      { id: 'acoes', label: '', semRotuloMobile: true, render: (l) => this.acoes(pipeline, l as Etapa) },
    ];
  }

  /** O menu "mais" da etapa. Ganho e Perdido são fixos e ficam no fim: só a chance muda. */
  private acoes(pipeline: string, etapa: Etapa) {
    const lista = this.rascunho[pipeline];
    const i = lista.indexOf(etapa);
    const item = (rotulo: string, icone: string, fazer: () => void) =>
      html`<urbi-dropdown-item icone=${icone} @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), fazer())}>${rotulo}</urbi-dropdown-item>`;
    const ultimaAberta = i === abertas(lista) - 1;
    const parado = this.bloqueado(pipeline);
    return html`<urbi-dropdown flutuante ?desabilitado=${parado}>
      <urbi-botao slot="trigger" variante="fantasma" pequeno ?desabilitado=${parado} icone="fa-solid fa-ellipsis-vertical" ariaLabel=${`Ações da etapa ${etapa.nome}`}></urbi-botao>
      <urbi-stack slot="menu">
        ${etapa.tipo !== 'aberta'
          ? item('Editar a chance', 'fa-solid fa-pen', () => void this.editar(pipeline, i))
          : html`${i === 0 ? nothing : item('Subir', 'fa-solid fa-arrow-up', () => this.mover(pipeline, i, -1))}
              ${ultimaAberta ? nothing : item('Descer', 'fa-solid fa-arrow-down', () => this.mover(pipeline, i, 1))}
              ${item('Editar', 'fa-solid fa-pen', () => void this.editar(pipeline, i))}
              ${item('Tirar do funil', 'fa-solid fa-xmark', () => this.alterar(pipeline, lista.filter((_, k) => k !== i)))}`}
      </urbi-stack>
    </urbi-dropdown>`;
  }

  /** No celular, uma linha por etapa: a tabela empilharia cada coluna. */
  private linhaEtapa(pipeline: string, e: Etapa) {
    const marco = marcoDa(e);
    const conta = e.tipo !== 'aberta' ? 'Etapa final' : marco ? `Conta como ${ROTULO_MARCO[marco] ?? marco}` : 'Não conta';
    return html`<urbi-linha justificar="entre" alinhar="centro">
      <urbi-stack expandir>
        <urbi-prosa>${e.nome}</urbi-prosa>
        <urbi-prosa papel="dica">${conta} · chance de ${Math.round(e.probabilidade * 100)}%</urbi-prosa>
      </urbi-stack>
      ${this.acoes(pipeline, e)}
    </urbi-linha>`;
  }

  private trocarAba(id: string) {
    this.aba = id;
    abaNaUrl(id, { chave: 'secao' });
  }

  private cartaoDoFunil(p: (typeof PIPELINES)[number]) {
    const n = abertas(this.rascunho[p.id]);
    // Limite de 3 a 5 etapas em andamento só no funil de compra (#281); a conta que já tem mais mantém e reduz quando quiser.
    const comLimite = p.id === PIPELINE_COM_LIMITE;
    const dentro = n >= ABERTAS_MIN && n <= ABERTAS_MAX;
    return html`<urbi-card titulo=${p.titulo} icone="fa-solid fa-filter">
      <urbi-stack>
        ${comLimite
          ? html`<urbi-linha quebrar>
              <urbi-badge cor=${dentro ? 'sucesso' : 'alerta'}>${n} de ${ABERTAS_MIN} a ${ABERTAS_MAX} abertas</urbi-badge>
              ${n > ABERTAS_MAX ? html`<urbi-prosa papel="dica" inline>Você tem ${n} etapas; nada muda sozinho, reduza quando quiser.</urbi-prosa>` : ''}
              ${n < ABERTAS_MIN ? html`<urbi-prosa papel="dica" inline>${MENSAGEM_LIMITE_ABERTAS}</urbi-prosa>` : ''}
            </urbi-linha>`
          : ''}
        ${this.recusas[p.id] ? html`<urbi-banner variante="erro">${this.recusas[p.id]}</urbi-banner>` : ''}
        ${p.id in this.semReleitura
          ? html`<urbi-banner variante="erro">
              Funil salvo, mas não deu para ler de volta. ${this.semReleitura[p.id]}
              <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.reler(p.id)}>Tentar de novo</urbi-botao>
            </urbi-banner>`
          : ''}
        ${celular()
          ? this.rascunho[p.id].map((e) => this.linhaEtapa(p.id, e))
          : html`<urbi-tabela responsivo="multiline" .colunas=${this.colunas(p.id)} .linhas=${this.rascunho[p.id]}></urbi-tabela>`}
        <urbi-prosa papel="dica">Etapa tirada do funil não some dos negócios que estão nela: fica inativa e deixa de aparecer para os novos.</urbi-prosa>
        <urbi-linha justificar="entre" quebrar>
          <urbi-linha quebrar>
            <urbi-botao variante="secundario" icone="fa-solid fa-plus" ?desabilitado=${this.bloqueado(p.id) || (comLimite && n >= ABERTAS_MAX)} @click=${() => this.editar(p.id, null)}>Adicionar etapa</urbi-botao>
            ${comLimite ? html`<urbi-prosa papel="dica" inline>até ${ABERTAS_MAX} etapas abertas</urbi-prosa>` : ''}
          </urbi-linha>
          <urbi-botao ?carregando=${!!this.salvando[p.id]} ?desabilitado=${this.bloqueado(p.id)} @click=${() => this.salvar(p.id)}>Salvar</urbi-botao>
        </urbi-linha>
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    if (this.falha) {
      return html`<urbi-banner variante="erro">
        ${this.falha}
        <urbi-botao slot="acao" pequeno variante="secundario" @click=${() => this.carregar()}>Tentar de novo</urbi-botao>
      </urbi-banner>`;
    }
    if (!Object.keys(this.rascunho).length) return html`<urbi-loading></urbi-loading>`;
    return html`<urbi-abas .abas=${ABAS} ativa=${this.aba} @urbi:aba-selecionar=${(e: CustomEvent) => this.trocarAba(String(e.detail.id))}>
      ${PIPELINES.map((p) => html`<pc-aba-ajustes slot=${p.secao}>${this.aba === p.secao ? this.cartaoDoFunil(p) : nothing}</pc-aba-ajustes>`)}
      <pc-aba-ajustes slot="abordagens">${this.aba === 'abordagens' ? html`<pc-playbook></pc-playbook>` : nothing}</pc-aba-ajustes>
    </urbi-abas>`;
  }
}
