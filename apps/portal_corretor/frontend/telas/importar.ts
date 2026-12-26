import { LitElement, html, nothing } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import { customElement } from 'lit/decorators.js';
import type { UrbiColunaTabela, UrbiVersoAPI } from '@urbiverso/sdk';
import { csvDasRejeitadas, dividirEmLotes, LIMITE_LINHAS_IMPORTACAO, lerCsv, mapearPorModelo, MODELOS_IMPORTACAO, somarRelatorios, sugerirMapeamento, type RelatorioImportacao } from '../../comum/csv.js';
import { ehVcard, lerVcard } from '../../comum/vcard.js';
import { ehContaTrocada, enviar, mensagemDeErro, ROTULO_PAPEL } from '../apoio.js';
import { informarFrase, soltarFrase, type Cabecalho } from '../cabecalho.js';
import { quemE } from '../listas.js';
import { moldura } from '../moldura.js';

declare const urbiVerso: UrbiVersoAPI;

const CAMPOS: { id: string; rotulo: string }[] = [
  { id: 'nome', rotulo: 'Nome' },
  { id: 'telefone', rotulo: 'Telefone' },
  { id: 'email', rotulo: 'E-mail' },
  { id: 'papeis', rotulo: 'Papel' },
  { id: 'observacoes', rotulo: 'Observações' },
];
const LIMITE = LIMITE_LINHAS_IMPORTACAO;
const LINHAS_PREVIA = 5;
/** De onde vêm (P14): planilha e vCard. Outro CRM direto não tem uso (spec 15.9): a dica manda exportar em CSV. */
export const FONTES = [
  { id: 'csv', rotulo: 'Planilha ou CSV' },
  { id: 'vcard', rotulo: 'Contatos do celular' },
] as const;
type Fonte = 'csv' | 'vcard';
/** "De onde vem a planilha?" só quando há o que escolher; com um modelo só, ele vale sozinho. */
const origens = () => [...MODELOS_IMPORTACAO.map((m) => ({ valor: m.id, rotulo: m.rotulo })), { valor: 'outra', rotulo: 'Outra' }];
const origemInicial = () => (MODELOS_IMPORTACAO.length > 1 ? 'outra' : MODELOS_IMPORTACAO[0]?.id ?? 'outra');
/** Regra para o contato que já existe (mesmo telefone ou e-mail), como a rota a recebe. */
export const REPETIDOS = [
  { id: 'pular', rotulo: 'Pular', explicacao: 'O contato que já existe fica como está.' },
  { id: 'atualizar_vazios', rotulo: 'Completar', explicacao: 'Preenche só os campos que estão vazios no contato que já existe.' },
  { id: 'sobrescrever', rotulo: 'Substituir', explicacao: 'Os dados da planilha substituem os do contato que já existe.' },
];
/** O que acontece com cada linha, como a prévia da rota devolve (`simular`). */
const ACAO: Record<string, string> = {
  nova: 'Novo contato',
  pulada: 'Já existe: fica como está',
  completada: 'Já existe: completa os vazios',
  substituida: 'Já existe: substituído',
  ignorada: 'Ignorada',
};
const COR_DA_ACAO: Record<string, string> = { nova: 'sucesso', completada: 'info', substituida: 'info', ignorada: 'alerta' };

type Relatorio = RelatorioImportacao;

// Estado da importação, dividido pelas duas colunas (rodada 5, roteiro § 3.6): a principal escolhe a fonte, lê o
// arquivo e mostra a prévia ou o relatório; a lateral tem a regra dos repetidos e o Importar. Toda escrita redesenha as duas.
// Recomeça a cada entrada na tela (`aoAbrirImportar`).
const estado = {
  fonte: 'csv' as Fonte,
  arquivo: null as string | null,
  /** Lotes enviados / total, durante a importação (#40). */
  progresso: null as { feitos: number; total: number } | null,
  cabecalho: [] as string[],
  linhas: [] as string[][],
  mapa: {} as Record<string, number | null>,
  origem: origemInicial(),
  modo: 'pular',
  enviando: false,
  relatorio: null as Relatorio | null,
  /** Um lote falhou: o relatório é só do que entrou. */
  parou: false,
  previa: null as { linha: number; acao: string; motivo: string | null }[] | null,
};
const ouvintes = new Set<() => void>();
let geracaoPrevia = 0;
// Cada arquivo escolhido é uma leitura nova: vale a última, não a que terminar por último (#495).
let leitura = 0;
// Cada entrada na tela é uma visita nova: resposta que chega depois dela (prévia ou importação) é da anterior.
let visita = 0;

function mudar(m: Partial<typeof estado>) {
  Object.assign(estado, m);
  ouvintes.forEach((f) => f());
}

export function aoAbrirImportar() {
  visita++;
  geracaoPrevia++; // a prévia em andamento não vale mais
  mudar({ fonte: 'csv', arquivo: null, cabecalho: [], linhas: [], mapa: {}, origem: origemInicial(), modo: 'pular', enviando: false, progresso: null, relatorio: null, parou: false, previa: null });
}

function convertidas(linhas = estado.linhas) {
  return linhas.map((l) =>
    Object.fromEntries(CAMPOS.map((c) => [c.id, estado.mapa[c.id] === null || estado.mapa[c.id] === undefined ? undefined : (l[estado.mapa[c.id]!] ?? '').trim()])),
  );
}

/**
 * Prévia do que acontece em cada uma das primeiras linhas, pela própria rota (`simular`): a mesma
 * validação e a mesma busca de repetidos da importação, sem gravar. Sem a coluna do nome, nada a prever.
 */
async function preverLinhas() {
  const g = ++geracaoPrevia;
  if (!estado.arquivo || estado.mapa.nome === null || estado.mapa.nome === undefined) return mudar({ previa: null });
  try {
    const r = await enviar('POST', '/contatos/importar', { linhas: convertidas(estado.linhas.slice(0, LINHAS_PREVIA)), modo: estado.modo, simular: true });
    if (g === geracaoPrevia) mudar({ previa: r.previa });
  } catch {
    // A prévia é ajuda: se falhar, a tabela mostra as linhas sem a coluna do que acontece.
    if (g === geracaoPrevia) mudar({ previa: null });
  }
}

/** Linhas que viram contato: as que têm nome na coluna escolhida (as outras a rota recusa). */
function importaveis() {
  const i = estado.mapa.nome;
  if (i === null || i === undefined) return 0;
  return estado.linhas.filter((l) => (l[i] ?? '').trim()).length;
}

const semNome = () => estado.mapa.nome === null || estado.mapa.nome === undefined;
const FALTA_NOME = 'Escolha qual coluna da planilha tem o nome do contato.';

/**
 * Importa em lotes (#40): cada lote cabe no teto de corpo do shell, sai com o número da sua primeira
 * linha na planilha (o relatório volta com a linha certa) e os relatórios somam. Um lote que falha
 * para a importação: o que já entrou fica, e o aviso diz até onde foi.
 */
async function importarArquivo() {
  // Clique duplo: o segundo encontra a importação em voo.
  if (estado.enviando) return;
  if (semNome()) {
    await urbiVerso.alertar({ titulo: 'Falta a coluna do nome', mensagem: FALTA_NOME, tipo: 'alerta' });
    return;
  }
  if (estado.linhas.length > LIMITE) {
    await urbiVerso.alertar({ titulo: 'Arquivo grande demais', mensagem: `Importe no máximo ${LIMITE} linhas por vez. Divida o arquivo.`, tipo: 'alerta' });
    return;
  }
  const v = visita;
  const lotes = dividirEmLotes(convertidas());
  const feitos: Relatorio[] = [];
  mudar({ enviando: true, progresso: { feitos: 0, total: lotes.length }, relatorio: null, parou: false });
  try {
    for (const lote of lotes) {
      const r = await enviar('POST', '/contatos/importar', { linhas: lote.linhas, modo: estado.modo, arquivo: estado.arquivo, primeira_linha: lote.inicio + 2 });
      if (v !== visita) return;
      feitos.push(r);
      mudar({ progresso: { feitos: feitos.length, total: lotes.length } });
    }
    mudar({ relatorio: somarRelatorios(feitos) });
  } catch (e) {
    // Conta trocada com a importação em voo (guarda do envio): o erro, ou o relatório, é da conta
    // anterior e não aparece na nova, esteja o usuário nesta tela ou em outra.
    if (ehContaTrocada(e)) return;
    if (v !== visita) return;
    if (feitos.length) mudar({ relatorio: somarRelatorios(feitos), parou: true });
    const parte = feitos.length ? ` As linhas até a ${lotes[feitos.length].inicio + 1} já foram importadas (veja o relatório); importe de novo a partir da linha ${lotes[feitos.length].inicio + 2}.` : '';
    await urbiVerso.alertar({ titulo: 'A importação parou', mensagem: `${mensagemDeErro(e)}${parte}`, tipo: 'erro' });
  } finally {
    // A visita nova já começou com `enviando: false`; só a desta visita desliga o próprio botão.
    if (v === visita) mudar({ enviando: false, progresso: null });
  }
}

/** Base das duas colunas: redesenha quando o estado muda. */
class ColunaImportar extends LitElement {
  private soltar?: () => void;
  connectedCallback() {
    super.connectedCallback();
    const f = () => this.requestUpdate();
    ouvintes.add(f);
    this.soltar = () => ouvintes.delete(f);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.soltar?.();
  }
}

/** O cabeçalho (cabecalho.ts), com o Voltar para Clientes. A frase do arquivo lido vem de `pc-tela-importar`. */
export const cabecalhoImportar = (): Cabecalho => ({
  titulo: 'Importar clientes',
  subtitulo: 'Seus contatos ficam só na sua conta.',
  voltar: { texto: 'Clientes', sub: '/clientes' },
});

/** Importar em `principal-lateral` (roteiro § 3.6): no celular, a principal e depois a lateral. */
export function renderImportar(atualizar: () => void) {
  return moldura(
    {
      menu: '/clientes',
      forma: 'principal-lateral',
      lista: html`<pc-tela-importar></pc-tela-importar>`,
      centro: html`<pc-importar-regras></pc-importar-regras>`,
      rotulos: { lista: 'Importar', centro: 'Regras' },
      painel: 'esquerda',
    },
    atualizar,
  );
}

// Principal: de onde vêm, o arquivo, as colunas e a prévia (ou, depois de importar, o relatório). O arquivo é lido no
// navegador, o corretor confere o mapeamento e a prévia do que acontece; o backend valida tudo de novo ao importar.
@customElement('pc-tela-importar')
export class PcTelaImportar extends ColunaImportar {
  private fonte(id: string) {
    if ((id !== 'csv' && id !== 'vcard') || id === estado.fonte) return;
    if (estado.enviando) return this.requestUpdate();
    geracaoPrevia++;
    leitura++;
    mudar({ fonte: id, arquivo: null, cabecalho: [], linhas: [], mapa: {}, previa: null, relatorio: null, parou: false });
  }

  private async escolher(e: CustomEvent) {
    // Com o envio em voo, o arquivo não muda: o relatório é do que foi mandado.
    if (estado.enviando) return;
    const f = e.detail.arquivo as File | null;
    const v = visita;
    const l = ++leitura;
    geracaoPrevia++;
    // O arquivo de antes sai já: enquanto o novo é lido, não há prévia nem Importar do anterior.
    mudar({ arquivo: null, cabecalho: [], linhas: [], mapa: {}, previa: null, relatorio: null, parou: false });
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (v !== visita || l !== leitura) return;
    // UTF-8 primeiro; se houver caractere inválido, o arquivo veio do Excel antigo em Latin-1.
    let texto = new TextDecoder('utf-8').decode(bytes);
    if (texto.includes('\uFFFD')) texto = new TextDecoder('windows-1252').decode(bytes);
    // vCard (contatos do celular): vira as mesmas linhas da planilha, com o cabeçalho do vCard.
    const vcard = estado.fonte === 'vcard' || ehVcard(f.name, texto);
    const tudo = vcard ? lerVcard(texto) : lerCsv(texto);
    if (tudo.length < 2) {
      const mensagem = vcard ? 'O arquivo não tem nenhum contato com nome ou telefone.' : 'A planilha precisa de um cabeçalho e ao menos uma linha.';
      await urbiVerso.alertar({ titulo: 'Arquivo vazio', mensagem, tipo: 'alerta' });
      return;
    }
    mudar({
      fonte: vcard ? 'vcard' : 'csv',
      arquivo: f.name,
      cabecalho: tudo[0],
      linhas: tudo.slice(1),
      mapa: vcard ? sugerirMapeamento(tudo[0]) : mapearPorModelo(tudo[0], estado.origem),
      previa: null,
    });
    void preverLinhas();
  }

  private escolherOrigem(valor: string) {
    mudar({ origem: valor });
    if (estado.arquivo) {
      mudar({ mapa: mapearPorModelo(estado.cabecalho, valor) });
      void preverLinhas();
    }
  }

  private mapear(campo: string, valor: string) {
    mudar({ mapa: { ...estado.mapa, [campo]: valor === '' ? null : Number(valor) } });
    void preverLinhas();
  }

  /** Baixar relatório (12.1): CSV das linhas rejeitadas, com o motivo e as células originais. */
  private baixarRelatorio() {
    const r = estado.relatorio;
    if (!r) return;
    const url = URL.createObjectURL(new Blob([csvDasRejeitadas(r.rejeitados, estado.cabecalho, estado.linhas)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `importacao-rejeitadas-${(estado.arquivo ?? 'contatos').replace(/\.[^.]+$/, '')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  protected updated() {
    const n = importaveis();
    if (estado.arquivo && !estado.relatorio && n) informarFrase(this, `${estado.arquivo}: ${n} ${n === 1 ? 'contato pronto' : 'contatos prontos'} para importar.`);
    else soltarFrase(this);
  }

  private deOndeVem() {
    const vcard = estado.fonte === 'vcard';
    return html`<urbi-card titulo="De onde vêm" icone="fa-solid fa-right-to-bracket">
      <urbi-stack>
        <urbi-chips-atalho aria-label="De onde vêm" .opcoes=${FONTES.map((f) => ({ id: f.id, rotulo: f.rotulo }))} .ativo=${live(estado.fonte)}
          @urbi:chip-atalho:click=${(e: CustomEvent) => this.fonte(String(e.detail.id))}></urbi-chips-atalho>
        <urbi-prosa papel="secundario">
          ${vcard
            ? 'Exporte os contatos do celular como vCard (.vcf): no iPhone, em iCloud › Contatos › Exportar vCard; no Android, em Contatos › Exportar. O arquivo é lido aqui no navegador.'
            : 'Serve planilha do Excel ou do Google Planilhas, salva em CSV (no Excel: Salvar como › CSV), com cabeçalho.'}
          Até ${LIMITE} linhas por vez; o app envia em partes, sem limite de colunas.
        </urbi-prosa>
        ${!vcard && MODELOS_IMPORTACAO.length > 1
          ? html`<urbi-select label="De onde vem a planilha?" valor=${estado.origem} .opcoes=${origens()}
              @urbi:select-change=${(e: CustomEvent) => this.escolherOrigem(e.detail.valor || 'outra')}></urbi-select>`
          : nothing}
        <urbi-prosa papel="dica">Vem de outro CRM? Exporte os clientes em CSV, escolha Planilha e confira as colunas.</urbi-prosa>
      </urbi-stack>
    </urbi-card>`;
  }

  private arquivo() {
    const vcard = estado.fonte === 'vcard';
    const n = estado.linhas.length;
    const colunas = estado.cabecalho.length;
    // Trocada a fonte, o seletor recomeça sem o arquivo de antes.
    return html`<urbi-card titulo="Arquivo" icone="fa-solid fa-file-arrow-up">
      <urbi-stack>
        ${keyed(`${visita}:${estado.fonte}`, html`<urbi-seletor-arquivo drop label=${vcard ? 'Arquivo vCard' : 'Arquivo da planilha'} accept=${vcard ? '.vcf,text/vcard,text/x-vcard' : '.csv,text/csv'}
          ?desabilitado=${estado.enviando} dica=${vcard ? 'Arquivo .vcf exportado do celular' : 'Arquivo CSV com cabeçalho'}
          @urbi:seletor-arquivo-change=${(e: CustomEvent) => this.escolher(e)}></urbi-seletor-arquivo>`)}
        ${estado.arquivo
          ? html`<urbi-prosa>${estado.arquivo} · ${n} ${n === 1 ? (vcard ? 'contato' : 'linha') : vcard ? 'contatos' : 'linhas'} · ${colunas} ${colunas === 1 ? 'coluna' : 'colunas'}</urbi-prosa>`
          : nothing}
        ${n > LIMITE ? html`<urbi-banner variante="alerta">O arquivo tem ${n} linhas e o limite é ${LIMITE} por vez: divida o arquivo.</urbi-banner>` : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  private colunasDoArquivo() {
    const vcard = estado.fonte === 'vcard';
    const colunas = estado.cabecalho.map((c, i) => ({ valor: String(i), rotulo: c || `Coluna ${i + 1}` }));
    return html`<urbi-card titulo="Colunas" icone="fa-solid fa-table-columns">
      <urbi-stack>
        <urbi-prosa papel="dica">${vcard ? 'O app ligou os campos do vCard aos campos do app. Confira.' : 'O app ligou as colunas da planilha aos campos. Confira e troque o que precisar.'}</urbi-prosa>
        ${semNome() ? html`<urbi-banner variante="alerta">${FALTA_NOME}</urbi-banner>` : nothing}
        <urbi-grid min="160px" sem-expandir>
          ${CAMPOS.map(
            (c) => html`<urbi-select label=${c.rotulo} placeholder="Não importar" .opcoes=${colunas} ?desabilitado=${estado.enviando}
              valor=${estado.mapa[c.id] === null || estado.mapa[c.id] === undefined ? '' : String(estado.mapa[c.id])}
              @urbi:select-change=${(e: CustomEvent) => this.mapear(c.id, e.detail.valor)}></urbi-select>`,
          )}
        </urbi-grid>
      </urbi-stack>
    </urbi-card>`;
  }

  /** As cinco primeiras linhas: quem é (nome, e-mail e papel), telefone, observações e o que acontece. */
  private previa() {
    const linhas = convertidas(estado.linhas.slice(0, LINHAS_PREVIA)).map((l, i) => ({ ...l, p: estado.previa?.[i] }));
    type Linha = (typeof linhas)[number] & Record<string, any>;
    const mapeada = (id: string) => estado.mapa[id] !== null && estado.mapa[id] !== undefined;
    const colunas: UrbiColunaTabela[] = [
      { id: 'contato', label: 'Contato', semRotuloMobile: true, render: (linha: unknown) => { const l = linha as Linha; return quemE(l.nome || 'Sem nome', [l.email, ROTULO_PAPEL[String(l.papeis ?? '').toLowerCase()] ?? l.papeis].filter(Boolean).join(' · ')); } },
      ...(mapeada('telefone') ? [{ id: 'telefone', label: 'Telefone' }] : []),
      ...(mapeada('observacoes') ? [{ id: 'observacoes', label: 'Observações' }] : []),
      ...(estado.previa
        ? [{
            id: 'acontece',
            label: 'O que acontece',
            semRotuloMobile: true,
            render: (linha: unknown) => { const l = linha as Linha; return (l.p ? html`<urbi-badge cor=${COR_DA_ACAO[l.p.acao] ?? 'padrao'}>${ACAO[l.p.acao] ?? l.p.acao}</urbi-badge>${l.p.motivo ? html`<urbi-prosa papel="dica">${l.p.motivo}</urbi-prosa>` : nothing}` : html``); },
          }]
        : []),
    ];
    const n = estado.linhas.length;
    return html`<urbi-card titulo="Prévia" icone="fa-solid fa-eye">
      <urbi-stack>
        <urbi-prosa papel="dica">${n > LINHAS_PREVIA ? `As ${LINHAS_PREVIA} primeiras de ${n} linhas` : n === 1 ? 'A única linha' : `As ${n} linhas`}${estado.previa ? ', já com o que acontece com cada uma.' : '.'}</urbi-prosa>
        <urbi-tabela responsivo="multiline" .colunas=${colunas} .linhas=${linhas}></urbi-tabela>
      </urbi-stack>
    </urbi-card>`;
  }

  private relatorio(r: Relatorio) {
    return html`<urbi-card titulo="Relatório da importação" icone="fa-solid fa-clipboard-check">
      <urbi-stack>
        <urbi-banner variante=${r.rejeitados.length || estado.parou ? 'alerta' : 'sucesso'}>
          ${estado.parou ? 'A importação parou no meio. Até aqui: ' : ''}${r.criados} criados · ${r.unidos} unidos a contatos existentes · ${r.pulados} pulados ·
          ${r.rejeitados.length} rejeitados
        </urbi-banner>
        ${r.rejeitados.length
          ? html`<urbi-tabela responsivo="multiline" .colunas=${[{ id: 'linha', label: 'Linha' }, { id: 'motivo', label: 'Motivo' }]}
                .linhas=${r.rejeitados}></urbi-tabela>
              <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-file-csv" @click=${() => this.baixarRelatorio()}>Baixar relatório</urbi-botao></urbi-linha>`
          : nothing}
      </urbi-stack>
    </urbi-card>`;
  }

  render() {
    return html`<urbi-stack>
      ${this.deOndeVem()}${this.arquivo()}
      ${estado.arquivo ? this.colunasDoArquivo() : nothing}
      ${estado.relatorio ? this.relatorio(estado.relatorio) : estado.arquivo ? this.previa() : nothing}
    </urbi-stack>`;
  }
}

// Lateral: a regra para o contato que já existe, a do consentimento (spec 12.1) e o Importar.
@customElement('pc-importar-regras')
export class PcImportarRegras extends ColunaImportar {
  private modo(id: string) {
    if (id === estado.modo) return;
    if (estado.enviando) return this.requestUpdate();
    mudar({ modo: id });
    void preverLinhas();
  }

  private acoes() {
    if (!estado.arquivo) return nothing;
    const n = importaveis();
    const lotes = dividirEmLotes(convertidas()).length;
    return html`${estado.progresso
        ? html`<urbi-prosa papel="secundario">Enviando a parte ${Math.min(estado.progresso.feitos + 1, estado.progresso.total)} de ${estado.progresso.total}…</urbi-prosa>`
        : nothing}
      <urbi-botao bloco variante="primario" icone="fa-solid fa-file-import" ?desabilitado=${!n || estado.linhas.length > LIMITE} ?carregando=${estado.enviando}
        @click=${() => void importarArquivo()}>Importar ${n} ${n === 1 ? 'contato' : 'contatos'}</urbi-botao>
      <urbi-botao bloco variante="fantasma" ?desabilitado=${estado.enviando} @click=${() => aoAbrirImportar()}>Cancelar</urbi-botao>
      ${lotes > 1 ? html`<urbi-prosa papel="dica">Vai em ${lotes} partes, uma depois da outra, por causa do tamanho máximo de cada envio.</urbi-prosa>` : nothing}`;
  }

  render() {
    const atual = REPETIDOS.find((r) => r.id === estado.modo) ?? REPETIDOS[0];
    return html`<urbi-stack>
      <urbi-card titulo="Se o contato já existir" icone="fa-solid fa-people-arrows">
        <urbi-stack>
          <urbi-chips-atalho aria-label="Se o contato já existir" .opcoes=${REPETIDOS.map((r) => ({ id: r.id, rotulo: r.rotulo }))} .ativo=${live(atual.id)}
            @urbi:chip-atalho:click=${(e: CustomEvent) => this.modo(String(e.detail.id))}></urbi-chips-atalho>
          <urbi-prosa papel="secundario">${atual.rotulo}: ${atual.explicacao.charAt(0).toLowerCase()}${atual.explicacao.slice(1)} Vale o mesmo telefone ou, sem telefone, o mesmo e-mail.</urbi-prosa>
        </urbi-stack>
      </urbi-card>
      <urbi-card titulo="Depois de importar" icone="fa-solid fa-user-shield">
        <urbi-prosa papel="secundario">
          Contatos importados entram sem autorização registrada; registre na ficha de cada um. Confirme com cada pessoa antes de
          mandar mensagens (LGPD).
        </urbi-prosa>
      </urbi-card>
      ${this.acoes()}
    </urbi-stack>`;
  }
}
