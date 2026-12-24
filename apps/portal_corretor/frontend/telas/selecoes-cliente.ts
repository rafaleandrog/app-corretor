import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { CampoFormulario, UrbiVersoAPI } from '@urbiverso/sdk';
import { chamarApi, enviar, formularioQueSalva, gesto, mensagemDeErro, type Gesto } from '../apoio.js';
import { estadoCarregando, estadoErro } from '../estados.js';
import { fusoDaConta } from '../recursos.js';
import { diaPorExtenso, hora, icone, linha, lista, menu, rodape } from './ficha-contato-pecas.js';

declare const urbiVerso: UrbiVersoAPI;

type Linha = Record<string, any>;
const ROTULO_REACAO: Record<string, string> = { gostei: 'gostou', nao_gostei: 'não gostou', quero_visitar: 'quer visitar', conversar_preco: 'quer conversar sobre o preço' };
const MAX_ITENS = 12;

/** Link completo: sem URL pública configurada na instância, o backend devolve o caminho. */
const completo = (link: string) => (link.startsWith('/') ? `${window.location.origin}${link}` : link);

const primeiroNome = (nome: string) => nome.split(' ')[0] || '';

const mensagemSelecao = (nome: string, link: string, n: number) =>
  `Olá, ${primeiroNome(nome)}! Separei ${n} imóve${n > 1 ? 'is' : 'l'} para você. Abra e me diga o que achou de cada um: ${completo(link)}`;

/** Copia a mensagem pronta; sem permissão de área de transferência, mostra para copiar à mão. */
async function copiar(g: Gesto, texto: string, sucesso: string) {
  try {
    await g.esperar(navigator.clipboard.writeText(texto));
    urbiVerso.notificar(sucesso, 'sucesso');
  } catch (e) {
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Mensagem pronta para colar', mensagem: texto, tipo: 'sucesso' });
  }
}

/** Um gesto com diálogo ou cadeia de awaits: conta ou cliente trocado no meio termina em silêncio. */
async function calado(g: Gesto, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    if (!g.encerrado(e)) throw e;
  }
}

/**
 * "Nova seleção" e "Enviar uma seleção de imóveis" (cabeçalho da ficha): escolher os imóveis, criar e copiar a mensagem
 * com o link. `criada` relê quem mostra as seleções, antes da cópia. Quem chama garante um fluxo por vez.
 */
export function novaSelecao(g: Gesto, contato: { id: number; nome: string }, op: { criada: () => Promise<unknown> }) {
  return calado(g, () => novaNaConta(g, contato, op));
}

async function novaNaConta(g: Gesto, contato: { id: number; nome: string }, op: { criada: () => Promise<unknown> }) {
  let anunciaveis: Linha[] = [];
  try {
    // Só ativos e reservados, todas as páginas (a lista vem de 50 em 50).
    for (const situacao of ['ativo', 'reservado']) {
      for (let pagina = 1; pagina <= 20; pagina++) {
        const r = await g.esperar(chamarApi(`/imoveis?situacao=${situacao}&pagina=${pagina}`));
        anunciaveis.push(...(r.dados ?? []).filter((i: Linha) => i.autorizacao_vigente));
        if (pagina >= (r.paginas ?? 1)) break;
      }
    }
  } catch (e) {
    // Conta ou cliente trocado com a carga em voo: o diálogo não abre sobre o outro.
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível carregar os imóveis', mensagem: mensagemDeErro(e), tipo: 'erro' });
    return;
  }
  if (!anunciaveis.length) {
    await urbiVerso.alertar({ titulo: 'Nenhum imóvel para enviar', mensagem: 'Só vão na seleção imóveis ativos ou reservados, com autorização de venda vigente.', tipo: 'alerta' });
    return;
  }
  const campos: CampoFormulario[] = [
    { nome: 'titulo', tipo: 'texto', rotulo: 'Título', obrigatorio: true, valor: 'Imóveis para você' },
    { nome: 'mensagem', tipo: 'texto_longo', rotulo: 'Mensagem (opcional)', placeholder: 'Separei estes imóveis pelo que conversamos.' },
    ...anunciaveis.map((i): CampoFormulario => ({ nome: `im_${i.id}`, tipo: 'booleano', rotulo: `${i.codigo} · ${i.titulo ?? i.tipo}${i.bairro ? ` · ${i.bairro}` : ''}` })),
  ];
  try {
    // Recusado (#187), pelo servidor ou pela conta de imóveis: o formulário reabre com o título, a
    // mensagem e os imóveis marcados, e a frase do erro.
    let ids: number[] = [];
    const r = await formularioQueSalva({
      titulo: 'Nova seleção',
      campos,
      mensagem: `Escolha até ${MAX_ITENS} imóveis. O cliente abre pelo link, sem login, e diz o que achou de cada um.`,
      rotuloConfirmar: 'Criar e enviar',
      gesto: g,
      aviso: null,
      salvar: (v) => {
        ids = Object.entries(v).filter(([k, x]) => k.startsWith('im_') && x === true).map(([k]) => Number(k.slice(3)));
        if (!ids.length || ids.length > MAX_ITENS) throw new Error(`Escolha de 1 a ${MAX_ITENS} imóveis.`);
        return enviar('POST', '/selecoes', { contato_id: contato.id, titulo: v.titulo, mensagem: v.mensagem, imovel_ids: ids });
      },
    });
    if (!r || !g.vivo()) return;
    await g.esperar(op.criada());
    await copiar(g, mensagemSelecao(contato.nome, r.link, ids.length), 'Seleção criada. A mensagem com o link foi copiada: é só colar no WhatsApp.');
  } catch (e) {
    // A seleção já foi criada: a falha aqui é da releitura, e o formulário não volta.
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível atualizar a lista', mensagem: mensagemDeErro(e), tipo: 'erro' });
  }
}

// Na ficha do cliente (bloco 5b): seleções enviadas com as reações, o link do portal do cliente e,
// desde o bloco 9, "o que falta do cliente" (pendências que ele marca como feitas no portal).
// Dispara `mudou` para a ficha recarregar o histórico de envios e a linha do tempo.
// Cada parte mora numa aba da ficha (rodada 5): as seleções em Imóveis (`parte="selecoes"`) e o portal com as
// pendências em Dados (`parte="portal"`); cada parte só carrega o que é dela.
@customElement('pc-selecoes-cliente')
export class PcSelecoesCliente extends LitElement {
  @property({ type: Number }) contatoId = 0;
  @property() nome = '';
  @property() parte: 'selecoes' | 'portal' = 'selecoes';
  /** Muda quando a ficha criou uma seleção pelo cabeçalho: relê. */
  @property({ type: Number }) versao = 0;
  @state() private selecoes: Linha[] | null = null;
  @state() private portal: { ativo: boolean; link: string | null; criado_em?: string | null; ultimo_acesso_em?: string | null } | null = null;
  @state() private tarefas: Linha[] = [];
  @state() private falha: string | null = null;
  @state() private ocupado = false;
  /**
   * O gesto da visita, que a ficha entrega: toda continuação passa por `vida.esperar`. Trocada a conta (issue #144) ou
   * o cliente em qualquer await (diálogo aberto, carga, envio em voo), termina em silêncio, sem nova escrita, estado,
   * aviso nem cópia: o link do portal de um não vai para a área de transferência com outro na tela. O já gravado fica.
   */
  @property({ attribute: false }) vida: Gesto = gesto();

  private calado(fn: () => Promise<unknown>) {
    return calado(this.vida, fn);
  }

  /** Recarrega e lança `ContaTrocada` se a conta ou o cliente mudou (o `carregar` sozinho termina calado e a cadeia seguiria). */
  private reler() {
    return this.vida.esperar(this.carregar());
  }

  connectedCallback() {
    super.connectedCallback();
    void this.carregar();
  }

  // A ficha pode reaproveitar o elemento ao trocar de cliente: recarrega com o novo.
  updated(mudou: Map<string, unknown>) {
    if (['contatoId', 'versao'].some((p) => mudou.has(p) && mudou.get(p) !== undefined)) void this.carregar();
  }

  private pedido = 0;

  private async carregar() {
    this.falha = null;
    // Troca rápida de cliente: só a resposta do último pedido vale.
    const meu = ++this.pedido;
    try {
      if (this.parte === 'selecoes') {
        const s = await this.vida.esperar(chamarApi(`/selecoes?contato_id=${this.contatoId}`));
        if (meu !== this.pedido) return;
        this.selecoes = s.dados;
        // A ficha mostra em Enviados o que o cliente achou de cada imóvel.
        this.dispatchEvent(new CustomEvent('selecoes-lidas', { detail: s.dados }));
        return;
      }
      const [p, t] = await this.vida.esperar(Promise.all([chamarApi(`/contatos/${this.contatoId}/portal`), chamarApi(`/contatos/${this.contatoId}/tarefas-cliente`)]));
      if (meu !== this.pedido) return;
      this.portal = p;
      this.tarefas = t.dados;
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      if (meu === this.pedido) this.falha = mensagemDeErro(e);
    }
  }

  private mudou() {
    this.dispatchEvent(new CustomEvent('mudou', { bubbles: true, composed: true }));
  }

  /** Um fluxo por vez, com o botão ocupado desde o clique (a carga dos imóveis vem antes do diálogo). */
  private async nova() {
    if (this.ocupado || !this.vida.vivo()) return;
    this.ocupado = true;
    try {
      await novaSelecao(this.vida, { id: this.contatoId, nome: this.nome }, {
        criada: async () => {
          await this.reler();
          this.mudou();
        },
      });
    } finally {
      this.ocupado = false;
    }
  }

  private revogar(s: Linha) {
    return this.calado(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Revogar seleção', mensagem: 'O link deixa de abrir e o cliente não consegue mais reagir.', rotuloConfirmar: 'Revogar', perigo: true }));
      if (!ok) return;
      await this.revogarNaConta(s);
    });
  }

  private async revogarNaConta(s: Linha) {
    try {
      await this.vida.esperar(enviar('PATCH', `/selecoes/${s.id}/revogar`));
      urbiVerso.notificar('Seleção revogada.', 'sucesso');
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível revogar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private async gerarPortal() {
    if (this.ocupado || !this.vida.vivo()) return;
    this.ocupado = true;
    try {
      const r = await this.vida.esperar(enviar('POST', `/contatos/${this.contatoId}/portal`));
      await this.reler();
      if (r.novo) this.mudou();
      await copiar(
        this.vida,
        `Olá, ${primeiroNome(this.nome)}! Este é o seu portal: os imóveis que separei para você, as visitas marcadas e um espaço para falar comigo. ${completo(r.link)}`,
        'Link do portal copiado: é só colar no WhatsApp.',
      );
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível gerar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      if (this.vida.vivo()) this.ocupado = false;
    }
  }

  private revogarPortal() {
    return this.calado(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Revogar o portal', mensagem: 'O link atual deixa de abrir. Você pode gerar um novo depois.', rotuloConfirmar: 'Revogar', perigo: true }));
      if (!ok) return;
      await this.revogarPortalNaConta();
    });
  }

  private async revogarPortalNaConta() {
    try {
      await this.vida.esperar(enviar('PATCH', `/contatos/${this.contatoId}/portal/revogar`));
      urbiVerso.notificar('Portal revogado.', 'sucesso');
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível revogar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private novaTarefa() {
    return this.calado(() => this.novaTarefaNaConta());
  }

  private async novaTarefaNaConta() {
    // Recusado (#187): o formulário reabre com o texto e a frase do erro.
    const r = await formularioQueSalva({
      titulo: 'Pedir ao cliente',
      mensagem: 'Aparece no portal em "O que falta de você". Quando o cliente marcar como feito, você vê aqui e na linha do tempo.',
      campos: [{ nome: 'texto', tipo: 'texto', rotulo: 'O que falta', obrigatorio: true, placeholder: 'Ex.: enviar a documentação' }],
      rotuloConfirmar: 'Pedir',
      gesto: this.vida,
      aviso: null,
      salvar: (v) => enviar('POST', `/contatos/${this.contatoId}/tarefas-cliente`, { texto: v.texto }),
    });
    if (!r || !this.vida.vivo()) return;
    try {
      await this.reler();
      this.mudou();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível atualizar a lista', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  private removerTarefa(t: Linha) {
    return this.calado(async () => {
      const ok = await this.vida.esperar(urbiVerso.confirmar({ titulo: 'Remover pendência', mensagem: `"${t.texto}" sai do portal do cliente.`, rotuloConfirmar: 'Remover', perigo: true }));
      if (!ok) return;
      await this.removerTarefaNaConta(t);
    });
  }

  private async removerTarefaNaConta(t: Linha) {
    try {
      await this.vida.esperar(enviar('PATCH', `/tarefas-cliente/${t.id}/remover`));
      await this.carregar();
    } catch (e) {
      if (this.vida.encerrado(e)) return;
      await urbiVerso.alertar({ titulo: 'Não foi possível remover', mensagem: mensagemDeErro(e), tipo: 'erro' });
    }
  }

  /** Uma linha por seleção: quando saiu, os imóveis que foram nela e o que o cliente achou; o link e a validade à direita. */
  private selecao(s: Linha) {
    const fuso = fusoDaConta();
    const situacao = s.revogada_em ? { cor: 'padrao', rotulo: 'revogada' } : s.valida ? { cor: 'sucesso', rotulo: `vale até ${diaPorExtenso(s.expira_em, fuso)}` } : { cor: 'alerta', rotulo: 'vencida' };
    const n = s.itens.length;
    const imoveis = s.itens.map((i: Linha) => `${i.imovel_codigo ?? `#${i.imovel_id}`}${i.reacao ? `: ${ROTULO_REACAO[i.reacao] ?? i.reacao}` : ''}`);
    if (!s.itens.some((i: Linha) => i.reacao)) imoveis.push('sem resposta ainda');
    return linha({
      inicio: icone('fa-solid fa-link'),
      titulo: `${s.titulo} · ${n} ${n === 1 ? 'imóvel' : 'imóveis'}`,
      apoio: `${diaPorExtenso(s.enviada_em, fuso)} · ${imoveis.join(' · ')}`,
      fim: html`<urbi-badge cor=${situacao.cor}>${situacao.rotulo}</urbi-badge>
        ${s.valida && s.link
          ? html`<urbi-botao variante="secundario" ariaLabel=${`Copiar o link de ${s.titulo}`} title="Copia a mensagem com o link" @click=${() => copiar(this.vida, mensagemSelecao(this.nome, s.link, n), 'Mensagem copiada.')}>Copiar link</urbi-botao>
              ${menu(`Mais ações de ${s.titulo}`, [{ rotulo: 'Revogar', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => void this.revogar(s) }])}`
          : nothing}`,
    });
  }

  private falhaNoCartao(titulo: string, icone: string) {
    return html`<urbi-card titulo=${titulo} icone=${icone}>${estadoErro({ mensagem: this.falha!, aoTentar: () => void this.carregar() })}</urbi-card>`;
  }

  /** Aba Imóveis: as seleções enviadas, com as reações, e a nova seleção no rodapé. */
  private renderSelecoes() {
    if (this.falha) return this.falhaNoCartao('Seleções', 'fa-solid fa-share-nodes');
    return html`<urbi-card titulo="Seleções" icone="fa-solid fa-share-nodes">
      ${!this.selecoes
        ? estadoCarregando('Carregando as seleções…')
        : this.selecoes.length
          ? lista(this.selecoes, (s) => this.selecao(s))
          : html`<urbi-prosa papel="secundario">Nenhuma seleção ainda. O cliente abre pelo link, sem login, e diz se gostou, não gostou ou quer visitar.</urbi-prosa>`}
      ${rodape('Nova seleção', () => void this.nova(), this.ocupado)}
    </urbi-card>`;
  }

  private pendencia(t: Linha) {
    return linha({
      inicio: icone(t.feita_em ? 'fa-solid fa-check' : 'fa-regular fa-file-lines'),
      titulo: t.texto,
      apoio: t.feita_em ? `Feito em ${diaPorExtenso(t.feita_em, fusoDaConta())}` : t.criado_em ? `Pedido em ${diaPorExtenso(t.criado_em, fusoDaConta())}` : '',
      fim: html`<urbi-badge cor=${t.feita_em ? 'sucesso' : 'alerta'}>${t.feita_em ? 'Feito' : 'Falta'}</urbi-badge>
        ${menu(`Mais ações de ${t.texto}`, [{ rotulo: 'Remover pendência', icone: 'fa-solid fa-trash', perigo: true, aoEscolher: () => void this.removerTarefa(t) }])}`,
    });
  }

  /**
   * Aba Dados: o portal do cliente por link com token (D-56, D-73, D-104), sem login, com o último acesso (a última
   * ação do cliente pelo portal). **Liberar um item** monta uma seleção nova, que entra no portal; **Copiar link**
   * copia a mensagem com o mesmo link; **Revogar o link** corta o acesso.
   */
  private renderPortal() {
    if (this.falha) return this.falhaNoCartao('Portal do cliente', 'fa-solid fa-door-open');
    if (!this.portal) return html`<urbi-card titulo="Portal do cliente" icone="fa-solid fa-door-open">${estadoCarregando('Carregando o portal…')}</urbi-card>`;
    const fuso = fusoDaConta();
    const { ativo, criado_em, ultimo_acesso_em: acesso } = this.portal;
    return html`<urbi-card titulo="Portal do cliente" icone="fa-solid fa-door-open">
      ${ativo
        ? linha({
            inicio: icone('fa-solid fa-link'),
            titulo: criado_em ? `Link ativo desde ${diaPorExtenso(criado_em, fuso)}` : 'Link ativo',
            apoio: acesso ? `Usado pela última vez em ${diaPorExtenso(acesso, fuso)}, ${hora(acesso, fuso)}` : 'O cliente ainda não usou o portal',
            fim: html`<urbi-botao variante="secundario" title="Copia a mensagem com o link" ?carregando=${this.ocupado} @click=${() => this.gerarPortal()}>Copiar link</urbi-botao>
              ${menu('Mais ações do portal', [
                { rotulo: 'Liberar um item no portal', icone: 'fa-solid fa-plus', aoEscolher: () => void this.nova() },
                { rotulo: 'Revogar o link', icone: 'fa-solid fa-ban', perigo: true, aoEscolher: () => void this.revogarPortal() },
              ])}`,
          })
        : linha({
            inicio: icone('fa-solid fa-link-slash'),
            titulo: 'Sem link ativo',
            apoio: 'O portal mostra as seleções, as visitas, o próximo passo e o que falta do cliente.',
            fim: html`<urbi-botao variante="secundario" ?carregando=${this.ocupado} @click=${() => this.gerarPortal()}>Gerar link do portal</urbi-botao>`,
          })}
      <urbi-prosa papel="secao">O que falta do cliente</urbi-prosa>
      ${this.tarefas.length ? lista(this.tarefas, (t) => this.pendencia(t)) : html`<urbi-prosa papel="secundario">Nada pedido. Ex.: "confirmar a visita", "enviar a documentação".</urbi-prosa>`}
      ${rodape('Pedir algo ao cliente', () => void this.novaTarefa())}
    </urbi-card>`;
  }

  render() {
    return this.parte === 'portal' ? this.renderPortal() : this.renderSelecoes();
  }
}
