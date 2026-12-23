import { html, nothing } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { ROTULO_BLOCO, type Bloco } from '../../comum/pagina';
import { acoesComMais, avisoCreci, chamarApi, contaDeTrabalho, ehContaTrocada, enviar, formularioQueSalva, gesto, itemDaUrl, itemNaUrl, mensagemDeErro, noGesto, type Gesto } from '../apoio';
import { estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { moldura } from '../moldura.js';
import type { PreviaPagina } from '../publico/pagina-publica.js';
import { abrirAssistente } from './assistente.js';
import './escolha-tema.js';
import type { OpcaoTema } from './escolha-tema.js';

declare const urbiVerso: UrbiVersoAPI;

interface Visao {
  pagina: { endereco: string; nome_exibicao: string; blocos: Bloco[]; tema_visual?: string; publicada_em: string | null; gerada_por_ia: boolean };
  salva: boolean;
  /** Os quatro temas prontos (#290), para a escolha em Aparência. */
  temas?: OpcaoTema[];
  url: string;
  marcados_para_pagina: number;
  /** Conta sem CRECI: só o aviso discreto no editor (D-93); a página publica sem ele. */
  sem_creci?: boolean;
  /** WhatsApp e CRECI do perfil do corretor, só para mostrar (a edição é em Ajustes › Perfil). */
  contato?: { whatsapp: string | null; creci: string | null };
  /** Últimos 30 dias (#292): visitas e cliques no WhatsApp (`null` sem a medição ligada) e contatos do formulário. */
  numeros?: { contatos_30d: number; visitas_30d: number | null; cliques_whatsapp_30d?: number | null; medindo_desde?: string | null };
}

// Página (P09, spec 11.1) na moldura do Padrão B:
// Duas colunas (D-155, `duasColunas` em moldura.ts): a lista à esquerda e, no foco à direita, o centro e
// embaixo o contexto.
// - esquerda (`colunaBlocos`): endereço e estado com [Publicar], "Quem é você", "O que aparece" (a chave
//   de cada bloco e o atalho do Atendente do site) e [Refazer a página com IA];
// - foco, em cima (`colunaPrevia`): Celular | Computador e a prévia — a própria página pública
//   (`pc-pagina-publica`, CSS próprio, spec 11.3) com os dados de `GET /pagina/previa` e o bloco
//   selecionado contornado;
// - foco, embaixo (`colunaAjustes`): ajustes do bloco selecionado, a marca (de Ajustes › Conta e marca,
//   D-85), contatos e visitas da página e [Copiar link].
// Os dados vivem no módulo (as colunas leem o mesmo estado); `aoAbrirPagina` os relê a cada
// entrada e na troca de conta. O bloco selecionado fica em `?item=<tipo>`.
//
// Cada gesto (editar, mover, nome e endereço, publicar, tirar do ar, refazer com IA) roda num `gesto` da
// conta em que começou (apoio.ts): trocada a conta em qualquer await (diálogo aberto, carga dos imóveis,
// envio em voo), ele termina em silêncio, sem gravar, avisar nem mexer em `salvando`/`ocupado`, que a
// troca zera para a conta nova.
//
// Ordem dos blocos: sem arrastar; Subir e Descer ficam nos "Ajustes do bloco" (coluna da direita), no
// bloco selecionado, e gravam a nova ordem na hora. "O que aparece" (esquerda) liga e desliga cada bloco.
// Ajustes do bloco na própria coluna da direita, com os campos do bloco (não em diálogo). Exceção de UI nomeada (spec 11.9): a prévia é a página pública
// dentro do editor, que tem CSS próprio por ser página pública, numa largura de celular
// (`pc-previa-pagina`); `urbi-hospedeiro` e `urbi-moldura` não mostram uma página com estilo próprio
// nem limitam a largura.

const estado = {
  visao: null as Visao | null,
  previa: null as Omit<PreviaPagina, 'destacar'> | null,
  falha: null as unknown,
  carregando: false,
  salvando: false,
  ocupado: false,
  dispositivo: 'celular' as 'celular' | 'computador',
  /** Rascunho dos campos do bloco selecionado (coluna da direita); some ao trocar de bloco ou salvar. */
  rascunho: null as (Partial<Bloco> & { tipo: Bloco['tipo'] }) | null,
  /** Imóveis marcados para a página, para escolher os destaques. */
  publicaveis: null as { codigo: string; titulo: string | null; tipo: string }[] | null,
  conta: null as number | null,
  geracao: 0,
  /** Tema escolhido e ainda sendo gravado: a prévia já o mostra (#290). */
  temaEmEscolha: null as string | null,
  /** Recusa ao gravar o tema (422), no topo do cartão Aparência. */
  erroTema: null as string | null,
  /** Rascunho de "Quem é você" (nome e frase): só vai ao servidor no Salvar. */
  quem: null as { nome?: string; frase?: string } | null,
};
let redesenhar: () => void = () => {};

/** Cada entrada em Página (e cada troca de conta) relê a página e a prévia. */
export function aoAbrirPagina() {
  if (estado.conta !== contaDeTrabalho()) {
    estado.visao = null;
    estado.previa = null;
    estado.rascunho = null;
    estado.publicaveis = null;
    estado.temaEmEscolha = null;
    estado.erroTema = null;
    estado.quem = null;
    // As travas são do gesto da conta anterior, que termina em silêncio e não as solta: a nova começa livre.
    estado.salvando = false;
    estado.ocupado = false;
  }
  estado.conta = contaDeTrabalho();
  void carregar();
}

async function carregar() {
  const geracao = ++estado.geracao;
  estado.falha = null;
  estado.carregando = true;
  redesenhar();
  try {
    const visao = await chamarApi('/pagina');
    if (geracao !== estado.geracao) return;
    estado.visao = visao;
  } catch (e) {
    // Conta trocada com a carga em voo (guarda do envio): nem aviso, nem falha, nem a prévia, que sairia
    // já com o `X-Conta` da conta nova. A conta nova relê tudo na próxima entrada (`aoAbrirPagina`).
    if (ehContaTrocada(e)) return;
    if (geracao === estado.geracao) {
      estado.falha = e;
      // Com a página já carregada, o editor segue com a última leitura; o aviso diz que ela pode estar velha.
      if (estado.visao) urbiVerso.notificar('Não foi possível atualizar a página. Mostrando a última leitura.', 'erro');
    }
  } finally {
    if (geracao === estado.geracao) estado.carregando = false;
  }
  redesenhar();
  await carregarPrevia(geracao);
}

/** A prévia falhando não derruba o editor: o centro mostra o aviso e o resto continua. */
async function carregarPrevia(geracao = estado.geracao) {
  try {
    const r = await chamarApi('/pagina/previa');
    if (geracao === estado.geracao) estado.previa = r;
  } catch {
    if (geracao === estado.geracao) estado.previa = null;
  }
  redesenhar();
}

/** URL completa: sem URL pública configurada na instância, a rota volta relativa. */
function urlCompleta() {
  const u = estado.visao?.url ?? '';
  return u.startsWith('/') ? `${window.location.origin}${u}` : u;
}

function selecionado(): number {
  const blocos = estado.visao?.pagina.blocos ?? [];
  const i = blocos.findIndex((b) => b.tipo === itemDaUrl());
  return i >= 0 ? i : 0;
}

function selecionar(tipo: string) {
  if (estado.rascunho && estado.rascunho.tipo !== tipo) estado.rascunho = null;
  itemNaUrl(tipo);
  redesenhar();
}

/**
 * Grava a página com `mudancas`, no gesto `g` de quem chamou. A conta mudou antes (o gesto já não vive)
 * ou com o PUT em voo: nada é enviado, ou a resposta é descartada, sem aviso e sem tocar em `salvando`.
 */
async function salvar(g: Gesto, mudancas: Partial<Visao['pagina']>, extra: Record<string, unknown> = {}, opcoes: { lancar?: boolean } = {}) {
  if (!g.vivo() || !estado.visao) return false;
  if (estado.salvando) {
    // Dentro de um formulário (`lancar`), o aviso volta nele, com o digitado (#187).
    if (opcoes.lancar) throw new Error('Aguarde: a mudança anterior ainda está sendo salva.');
    urbiVerso.notificar('Aguarde: a mudança anterior ainda está sendo salva.', 'info');
    return false;
  }
  const p = { ...estado.visao.pagina, ...mudancas };
  estado.salvando = true;
  redesenhar();
  try {
    const visao = await g.esperar(enviar('PUT', '/pagina', { endereco: p.endereco, nome_exibicao: p.nome_exibicao, blocos: p.blocos, ...(p.tema_visual ? { tema_visual: p.tema_visual } : {}), ...extra }));
    estado.visao = visao;
    urbiVerso.notificar('Salvo.', 'sucesso');
    void carregarPrevia();
    return true;
  } catch (e) {
    // `lancar`: o erro vai a quem chamou (o formulário reabre com ele; conta trocada, em silêncio).
    if (opcoes.lancar) throw e;
    if (g.encerrado(e)) return false;
    await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    return false;
  } finally {
    // A trava é desta conta: com a conta trocada, a nova já começou livre e pode estar salvando.
    if (g.vivo()) {
      estado.salvando = false;
      redesenhar();
    }
  }
}

// Recusado (#187: endereço em uso, fora do formato): o formulário reabre com o digitado e a frase do erro.
const nomeEEndereco = () => noGesto(async (g) => {
  const p = estado.visao!.pagina;
  await formularioQueSalva({
    titulo: 'Nome e endereço',
    campos: [
      { nome: 'nome_exibicao', tipo: 'texto', rotulo: 'Nome que aparece na página', obrigatorio: true, valor: p.nome_exibicao },
      { nome: 'endereco', tipo: 'texto', rotulo: 'Endereço (letras minúsculas, números e hífen)', obrigatorio: true, valor: p.endereco },
    ],
    gesto: g,
    aviso: null,
    salvar: (v) => salvar(g, { nome_exibicao: String(v.nome_exibicao), endereco: String(v.endereco).trim().toLowerCase() }, {}, { lancar: true }),
  });
});

async function mover(i: number, passo: number) {
  const blocos = [...estado.visao!.pagina.blocos];
  const j = i + passo;
  if (j < 0 || j >= blocos.length) return;
  // A seleção vive na URL por tipo; sem `?item` ela cai no primeiro bloco, que após mover seria outro:
  // fixa o tipo do bloco movido para os ajustes seguirem mostrando o mesmo bloco na nova posição.
  itemNaUrl(blocos[i].tipo);
  [blocos[i], blocos[j]] = [blocos[j], blocos[i]];
  await salvar(gesto(), { blocos });
}

async function alternar(i: number, ativo?: boolean) {
  const blocos = estado.visao!.pagina.blocos.map((b, k) => (k === i ? { ...b, ativo: ativo ?? !b.ativo } : b));
  if (blocos[i].ativo === estado.visao!.pagina.blocos[i].ativo) return;
  await salvar(gesto(), { blocos });
}

/** O tema que a tela mostra: o que está sendo gravado ou o salvo. */
function temaNaTela(): string {
  return estado.temaEmEscolha ?? estado.visao?.pagina.tema_visual ?? 'miami';
}

/**
 * Aparência (#290): escolher um tema muda a prévia na hora e grava, como mostrar, ocultar e mover
 * blocos (a tela não tem um "Salvar" geral). Página no ar: o PUT já leva o tema à página publicada.
 * Recusado (422), a mensagem fica no topo do cartão e a prévia volta ao tema salvo.
 */
const escolherTema = (id: string) => noGesto(async (g) => {
  if (!estado.visao || id === temaNaTela()) return;
  estado.erroTema = null;
  estado.temaEmEscolha = id;
  redesenhar();
  try {
    await salvar(g, { tema_visual: id }, {}, { lancar: true });
  } catch (e) {
    if (g.encerrado(e)) return;
    estado.erroTema = mensagemDeErro(e);
  } finally {
    if (g.vivo()) {
      estado.temaEmEscolha = null;
      redesenhar();
    }
  }
});

/** Os imóveis marcados para a página, lidos uma vez por entrada (para os destaques). */
let carregandoPublicaveis = false;
async function carregarPublicaveis() {
  if (estado.publicaveis || carregandoPublicaveis) return;
  carregandoPublicaveis = true;
  // Conta trocada com a leitura em voo: a lista de A não aparece em B (a conta nova lê a dela).
  const conta = estado.conta;
  try {
    const r = await chamarApi('/imoveis?publicado_pagina=true&por_pagina=50');
    if (conta !== estado.conta) return;
    estado.publicaveis = (r.dados ?? []).filter((i: any) => i.publicado_pagina).map((i: any) => ({ codigo: i.codigo, titulo: i.titulo ?? null, tipo: i.tipo }));
  } catch (e) {
    if (ehContaTrocada(e) || conta !== estado.conta) return;
    estado.publicaveis = [];
  } finally {
    carregandoPublicaveis = false;
  }
  redesenhar();
}

/** O bloco como está na tela: o salvo com o rascunho por cima. */
function blocoEditado(b: Bloco): Bloco {
  return estado.rascunho?.tipo === b.tipo ? { ...b, ...estado.rascunho } : b;
}

function mudar(b: Bloco, campos: Partial<Bloco>) {
  estado.rascunho = { ...(estado.rascunho?.tipo === b.tipo ? estado.rascunho : { tipo: b.tipo }), ...campos };
  redesenhar();
}

/** Salva os campos do bloco selecionado (coluna da direita). */
const salvarBloco = (i: number) => noGesto(async (g) => {
  const b = estado.visao!.pagina.blocos[i];
  if (estado.rascunho?.tipo !== b.tipo) return;
  const novo = blocoEditado(b);
  if (novo.tipo === 'destaques') novo.codigos = (novo.codigos ?? []).slice(0, 6);
  const blocos = estado.visao!.pagina.blocos.map((x, k) => (k === i ? novo : x));
  if (await salvar(g, { blocos })) estado.rascunho = null;
  redesenhar();
});

/** [Refazer a página com IA]: a mesma escrita de `POST /pagina/sugerir-textos`; o corretor revisa antes de usar. */
const refazerComIa = () => noGesto(async (g) => {
  // A IA falhou (503 IA_INDISPONIVEL, a rede): o formulário reabre com o que o corretor contou (#187). A
  // rota só sugere (não grava nada), então pedir de novo não repete efeito nenhum.
  const r = await formularioQueSalva<{ apresentacao: string; sobre: string }>({
    titulo: 'Refazer a página com IA',
    mensagem: 'A IA escreve a apresentação e o "sobre mim" com o que você contar aqui e com os imóveis da página. Você revisa antes de usar.',
    campos: [{ nome: 'observacoes', tipo: 'texto_longo', rotulo: 'Conte um pouco sobre você (opcional)', placeholder: 'Ex.: atendo famílias que buscam casa no Lago Sul há 8 anos.' }],
    rotuloConfirmar: 'Escrever',
    gesto: g,
    aviso: null,
    salvar: async (v) => {
      estado.ocupado = true;
      redesenhar();
      try {
        // Os textos são da conta em que foram pedidos: com a conta trocada, não se oferecem nem se gravam na outra.
        return await g.esperar(enviar('POST', '/pagina/sugerir-textos', { observacoes: v.observacoes, nome_exibicao: estado.visao!.pagina.nome_exibicao }));
      } finally {
        if (g.vivo()) {
          estado.ocupado = false;
          redesenhar();
        }
      }
    },
  });
  if (!r) return;
  estado.ocupado = true;
  redesenhar();
  try {
    const ok = await g.esperar(urbiVerso.confirmar({
      titulo: 'Usar estes textos?',
      mensagem: `Apresentação:\n${r.apresentacao}\n\nSobre mim:\n${r.sobre}`,
      rotuloConfirmar: 'Usar e ligar os blocos',
    }));
    if (!ok) return;
    const blocos = estado.visao!.pagina.blocos.map((b) =>
      b.tipo === 'apresentacao' ? { ...b, texto: r.apresentacao, ativo: true } : b.tipo === 'sobre' ? { ...b, texto: r.sobre, ativo: true } : b,
    );
    await salvar(g, { blocos }, { gerada_por_ia: true });
  } catch (e) {
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível escrever agora', mensagem: mensagemDeErro(e), tipo: 'alerta' });
  } finally {
    if (g.vivo()) {
      estado.ocupado = false;
      redesenhar();
    }
  }
});

/** Publicar, atualizar e tirar do ar: um POST e a releitura, no gesto `g` de quem chamou. */
async function acaoNoGesto(g: Gesto, rota: string, sucesso: string) {
  if (!g.vivo()) return;
  estado.ocupado = true;
  redesenhar();
  try {
    const r = await g.esperar(enviar('POST', rota));
    urbiVerso.notificar(sucesso + (typeof r?.imoveis_publicados === 'number' ? ` ${r.imoveis_publicados} imóvel(is) na página.` : ''), 'sucesso');
    await carregar();
  } catch (e) {
    if (g.encerrado(e)) return;
    await urbiVerso.alertar({ titulo: 'Não foi possível concluir', mensagem: mensagemDeErro(e), tipo: 'erro' });
  } finally {
    if (g.vivo()) {
      estado.ocupado = false;
      redesenhar();
    }
  }
}

const acao = (rota: string, sucesso: string) => noGesto((g) => acaoNoGesto(g, rota, sucesso));

/** Confirmado depois de a conta mudar, não tira nada do ar: a confirmação era da página da conta anterior. */
const despublicar = () => noGesto(async (g) => {
  const ok = await g.esperar(urbiVerso.confirmar({ titulo: 'Tirar a página do ar', mensagem: 'A página e as fichas públicas deixam de abrir. Você pode publicar de novo quando quiser.', rotuloConfirmar: 'Tirar do ar', perigo: true }));
  if (ok) await acaoNoGesto(g, '/pagina/despublicar', 'Página fora do ar.');
});

async function copiar() {
  try {
    await navigator.clipboard.writeText(urlCompleta());
    urbiVerso.notificar('Link copiado.', 'sucesso');
  } catch {
    await urbiVerso.alertar({ titulo: 'Link da sua página', mensagem: urlCompleta() });
  }
}

/** O que cada bloco faz, no diálogo e nos ajustes da direita. */
const DICA_BLOCO: Partial<Record<Bloco['tipo'], string>> = {
  apresentacao: 'O primeiro bloco abaixo da capa (foto, nome, CRECI se houver e WhatsApp): o título e o texto de apresentação.',
  imoveis: 'Mostra todos os imóveis marcados para a página, anunciados e com autorização vigente.',
  formulario: 'O contato chega em Clientes, com negócio novo no funil; o consentimento fica como declarado até você confirmar.',
  contato: 'O cartão no fim da página: foto, nome, CRECI se houver e os botões WhatsApp, Instagram e Enviar mensagem. Desligado, o WhatsApp também sai da capa e dos imóveis.',
};

// ── Esquerda ──────────────────────────────────────────────────────────────────

/** Para cada bloco, o texto de apoio da linha em "O que aparece" (R4DPagina). */
const APOIO_BLOCO: Record<Bloco['tipo'], (v: Visao) => string> = {
  apresentacao: () => 'O título e o texto de apresentação, logo abaixo da capa',
  destaques: (v) => `${v.marcados_para_pagina} ${v.marcados_para_pagina === 1 ? 'imóvel publicado' : 'imóveis publicados'}`,
  imoveis: () => 'A busca por bairro, código ou palavra, com todos os imóveis',
  sobre: () => 'Um texto seu sobre o seu trabalho',
  bairros: () => 'Onde você atende',
  formulario: () => 'Vira cliente novo e aviso para você',
  contato: () => 'O cartão do corretor, com WhatsApp e Instagram',
};

/** Rascunho de "Quem é você": o nome e a frase só vão ao servidor no Salvar. */
const quem = () => {
  const p = estado.visao!.pagina;
  const frase = p.blocos.find((b) => b.tipo === 'apresentacao')?.texto ?? '';
  return { nome: estado.quem?.nome ?? p.nome_exibicao, frase: estado.quem?.frase ?? frase, sujo: !!estado.quem };
};

/** Salva o nome e a frase de apresentação (o texto do bloco Apresentação) numa gravação só. */
const salvarQuem = () => noGesto(async (g) => {
  if (!estado.quem || !estado.visao) return;
  const q = quem();
  // Cada digitação troca o objeto do rascunho: se ainda é este quando o salvar volta, nada foi digitado no voo.
  const enviado = estado.quem;
  const blocos = estado.visao.pagina.blocos.map((b) => (b.tipo === 'apresentacao' ? { ...b, texto: q.frase.trim() || null } : b));
  if (await salvar(g, { nome_exibicao: q.nome.trim() || estado.visao.pagina.nome_exibicao, blocos }) && estado.quem === enviado) estado.quem = null;
  redesenhar();
});

function cartaoQuemEVoce(v: Visao) {
  const q = quem();
  const c = v.contato;
  return html`<urbi-card titulo="Quem é você" icone="fa-solid fa-id-card">
    <urbi-stack>
      <urbi-input label="Seu nome" valor=${q.nome} @urbi:input-change=${(e: CustomEvent) => { estado.quem = { ...estado.quem, nome: String(e.detail.valor ?? '') }; redesenhar(); }}></urbi-input>
      <urbi-textarea label="Frase de apresentação" rows="2" valor=${q.frase} @urbi:input-change=${(e: CustomEvent) => { estado.quem = { ...estado.quem, frase: String(e.detail.valor ?? '') }; redesenhar(); }}></urbi-textarea>
      <urbi-linha quebrar>
        <urbi-prosa papel="secundario">WhatsApp: ${c?.whatsapp || 'não informado'}</urbi-prosa>
        <urbi-prosa papel="secundario">CRECI (opcional): ${c?.creci || 'sem CRECI'}</urbi-prosa>
      </urbi-linha>
      <urbi-linha><urbi-botao variante="texto" href=${urbiVerso.href('/ajustes?aba=conta')}>Editar WhatsApp e CRECI em Ajustes › Conta e marca</urbi-botao></urbi-linha>
      ${v.sem_creci ? avisoCreci() : nothing}
    </urbi-stack>
  </urbi-card>`;
}

/** "O que aparece": uma linha por bloco, com a chave que liga e desliga; tocar no nome abre os ajustes do bloco. */
function cartaoOQueAparece(v: Visao) {
  const sel = selecionado();
  return html`<urbi-card titulo="O que aparece" icone="fa-solid fa-toggle-on">
    <urbi-stack>
      ${v.pagina.blocos.map(
        (b, i) => html`<urbi-linha justificar="entre" alinhar="centro" data-bloco=${b.tipo}>
          <urbi-stack>
            <urbi-botao variante="texto" @click=${() => selecionar(b.tipo)} ariaLabel=${`Ajustar ${ROTULO_BLOCO[b.tipo]}`}>${i === sel ? '› ' : ''}${ROTULO_BLOCO[b.tipo]}</urbi-botao>
            <urbi-prosa papel="dica">${APOIO_BLOCO[b.tipo](v)}</urbi-prosa>
          </urbi-stack>
          <urbi-toggle ?checked=${b.ativo} ?disabled=${estado.salvando} .ariaLabel=${`Mostrar ${ROTULO_BLOCO[b.tipo]}`}
            @urbi-toggle:change=${(e: CustomEvent<boolean>) => void alternar(i, e.detail)}></urbi-toggle>
        </urbi-linha>`,
      )}
      <urbi-linha justificar="entre" alinhar="centro" data-bloco="atendente">
        <urbi-stack>
          <urbi-prosa>Atendente do site</urbi-prosa>
          <urbi-prosa papel="dica">Responde o visitante com o que você liberou</urbi-prosa>
        </urbi-stack>
        <urbi-botao variante="texto" href=${urbiVerso.href('/ajustes/agentes')}>Em Agentes</urbi-botao>
      </urbi-linha>
    </urbi-stack>
  </urbi-card>`;
}

function colunaBlocos() {
  const v = estado.visao!;
  const p = v.pagina;
  const noAr = !!p.publicada_em;
  return html`<urbi-stack>
    ${noAr
      ? html`<urbi-banner variante="sucesso">
          <urbi-prosa truncar title=${urlCompleta()}>Sua Página está no ar em <a class="link-pagina" href=${urlCompleta()} target="_blank" rel="noopener">${urlCompleta()}</a></urbi-prosa>
          <urbi-botao slot="acao" variante="secundario" @click=${() => void copiar()}>Copiar link</urbi-botao></urbi-banner>`
      : html`<urbi-banner variante="info">
          <urbi-prosa truncar title=${urlCompleta()}>Sua Página ainda não está no ar: ${urlCompleta()}</urbi-prosa>
          <urbi-botao slot="acao" icone="fa-solid fa-rocket" ?carregando=${estado.ocupado} ?desabilitado=${!v.salva} @click=${() => void acao('/pagina/publicar', 'Página publicada.')}>Publicar</urbi-botao></urbi-banner>`}
    ${!v.salva ? html`<urbi-prosa papel="dica">Esta é uma sugestão de página: ela é salva na primeira mudança, e aí dá para publicar.</urbi-prosa>` : nothing}
    ${v.marcados_para_pagina === 0
      ? html`<urbi-banner variante="alerta">Nenhum imóvel marcado para a página. Na ficha do imóvel, ligue "Aparece na minha página" (precisa estar anunciado e com autorização vigente).</urbi-banner>`
      : nothing}
    ${cartaoQuemEVoce(v)}
    ${cartaoOQueAparece(v)}
    <urbi-linha quebrar>
      <urbi-botao variante="texto" @click=${() => void nomeEEndereco()}>Nome e endereço</urbi-botao>
      <urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${estado.ocupado}
        @click=${() => void refazerComIa()}>Refazer a página com IA</urbi-botao>
    </urbi-linha>
  </urbi-stack>`;
}

// ── Centro ────────────────────────────────────────────────────────────────────

function colunaPrevia() {
  const v = estado.visao!;
  const b = v.pagina.blocos[selecionado()];
  // Par exclusivo: o primitivo inverte o próprio `ligado` ao clique e emite o novo estado; clicar no que
  // já está ligado o apagaria sem mudar a prévia (o lit não reaplica um valor igual). Por isso o `ligado`
  // do botão clicado é reposto à força: ele fica ligado se, e só se, a prévia está nesse modo.
  const dispositivo = (d: 'celular' | 'computador', e: Event) => {
    estado.dispositivo = d;
    (e.currentTarget as HTMLElement & { ligado: boolean }).ligado = true;
    redesenhar();
  };
  return html`<urbi-stack>
    <urbi-linha justificar="entre" quebrar>
      <urbi-prosa papel="secao">Pré-visualização</urbi-prosa>
      <urbi-linha>
        <urbi-botao-alternar icone="fa-solid fa-mobile-screen" .ligado=${estado.dispositivo === 'celular'}
          @urbi:botao-alternar-change=${(e: Event) => dispositivo('celular', e)}>Celular</urbi-botao-alternar>
        <urbi-botao-alternar icone="fa-solid fa-desktop" .ligado=${estado.dispositivo === 'computador'}
          @urbi:botao-alternar-change=${(e: Event) => dispositivo('computador', e)}>Computador</urbi-botao-alternar>
      </urbi-linha>
    </urbi-linha>
    ${estado.visao?.pagina.publicada_em
      ? nothing
      : estadoTela('vazio', {
          icone: 'fa-solid fa-globe',
          mensagem: 'Sua página ainda não está no ar',
          submensagem: 'Publicada, ela vira o endereço que você põe na bio e manda ao cliente, com seus imóveis e um formulário de contato.',
          exemplo: ['Capa com seu nome, sua foto e seus imóveis em destaque'],
          acoes: [{ rotulo: 'Editar a página', icone: 'fa-solid fa-pen', aoEscolher: () => void nomeEEndereco() }],
        })}
    ${b && !b.ativo ? html`<urbi-prosa papel="dica">O bloco ${ROTULO_BLOCO[b.tipo]} está oculto: ligue "Mostrar" para ele aparecer na página.</urbi-prosa>` : nothing}
    ${estado.previa
      ? html`<pc-previa-pagina .previa=${{ ...estado.previa, pagina: { ...estado.previa.pagina, tema_visual: temaNaTela() }, destacar: b?.tipo ?? null }} .dispositivo=${estado.dispositivo}></pc-previa-pagina>`
      : estado.carregando
        ? estadoTela('carregando', { mensagem: 'Montando a prévia…' })
        : estadoTela('erro', { mensagem: 'Não foi possível montar a prévia agora.', aoTentar: () => void carregarPrevia() })}
  </urbi-stack>`;
}

// ── Direita ───────────────────────────────────────────────────────────────────

/** Os campos do bloco selecionado, na própria coluna (P09, direita). */
function camposDoBloco(i: number) {
  const salvo = estado.visao!.pagina.blocos[i];
  const b = blocoEditado(salvo);
  const sujo = estado.rascunho?.tipo === salvo.tipo;
  if (b.tipo === 'destaques' && !estado.publicaveis) void carregarPublicaveis();
  const escolhidos = b.codigos ?? [];
  return html`<urbi-stack>
    ${DICA_BLOCO[b.tipo] ? html`<urbi-prosa papel="dica">${DICA_BLOCO[b.tipo]}</urbi-prosa>` : nothing}
    ${b.tipo !== 'contato'
      ? html`<urbi-input label="Título do bloco" valor=${b.titulo ?? ''} placeholder=${ROTULO_BLOCO[b.tipo]} @urbi:input-change=${(e: CustomEvent) => mudar(salvo, { titulo: e.detail.valor })}></urbi-input>`
      : nothing}
    ${b.tipo === 'apresentacao' || b.tipo === 'sobre'
      ? html`<urbi-textarea label="Texto" rows="5" valor=${b.texto ?? ''} @urbi:input-change=${(e: CustomEvent) => mudar(salvo, { texto: e.detail.valor })}></urbi-textarea>`
      : nothing}
    ${b.tipo === 'bairros'
      ? html`<urbi-textarea label="Um bairro ou região por linha" rows="5" valor=${(b.lista ?? []).join('\n')}
          @urbi:input-change=${(e: CustomEvent) => mudar(salvo, { lista: String(e.detail.valor ?? '').split('\n').map((x) => x.trim()).filter(Boolean) })}></urbi-textarea>`
      : nothing}
    ${b.tipo === 'contato'
      ? html`<urbi-checkbox label="Mostrar botão do WhatsApp" ?marcado=${b.whatsapp !== false} @urbi:checkbox-change=${() => mudar(salvo, { whatsapp: b.whatsapp === false })}></urbi-checkbox>
          <urbi-input label="Instagram (só o usuário)" valor=${b.instagram ?? ''} placeholder="seu.usuario" @urbi:input-change=${(e: CustomEvent) => mudar(salvo, { instagram: e.detail.valor })}></urbi-input>
          <urbi-checkbox label="Botão fixo de WhatsApp na página" ?marcado=${b.whatsapp_fixo !== false} @urbi:checkbox-change=${() => mudar(salvo, { whatsapp_fixo: b.whatsapp_fixo === false })}></urbi-checkbox>`
      : nothing}
    ${b.tipo === 'destaques'
      ? !estado.publicaveis
        ? estadoTela('carregando', { mensagem: 'Carregando os imóveis…' })
        : estado.publicaveis.length
          ? html`<urbi-prosa papel="secundario">Escolha até 6 imóveis. Só aparecem os que estiverem publicados.</urbi-prosa>
              ${estado.publicaveis.map(
                (im) => html`<urbi-checkbox label=${`${im.codigo} · ${im.titulo ?? im.tipo}`} ?marcado=${escolhidos.includes(im.codigo)}
                  ?desabilitado=${!escolhidos.includes(im.codigo) && escolhidos.length >= 6}
                  @urbi:checkbox-change=${() => mudar(salvo, { codigos: escolhidos.includes(im.codigo) ? escolhidos.filter((c) => c !== im.codigo) : [...escolhidos, im.codigo] })}></urbi-checkbox>`,
              )}`
          : html`<urbi-prosa papel="dica">Marque imóveis para a página (na ficha do imóvel) para escolher os destaques.</urbi-prosa>`
      : nothing}
    <urbi-linha quebrar>
      <urbi-botao variante="fantasma" icone="fa-solid fa-arrow-up" ariaLabel=${`Subir ${ROTULO_BLOCO[b.tipo]}`} title="Subir o bloco"
        ?desabilitado=${i === 0 || estado.salvando} @click=${() => void mover(i, -1)}>Subir</urbi-botao>
      <urbi-botao variante="fantasma" icone="fa-solid fa-arrow-down" ariaLabel=${`Descer ${ROTULO_BLOCO[b.tipo]}`} title="Descer o bloco"
        ?desabilitado=${i === estado.visao!.pagina.blocos.length - 1 || estado.salvando} @click=${() => void mover(i, 1)}>Descer</urbi-botao>
    </urbi-linha>
    <urbi-linha>
      <urbi-botao icone="fa-solid fa-check" ?desabilitado=${!sujo} ?carregando=${estado.salvando} @click=${() => void salvarBloco(i)}>Salvar bloco</urbi-botao>
      ${sujo ? html`<urbi-botao variante="texto" @click=${() => { estado.rascunho = null; redesenhar(); }}>Descartar</urbi-botao>` : nothing}
    </urbi-linha>
  </urbi-stack>`;
}

/**
 * Aparência (P09b, #290; antes "Marca"): os quatro temas em miniatura (`pc-escolha-tema`, exceção
 * nomeada), o em uso marcado, a cor e a foto da marca (Ajustes › Conta e marca, D-85) e o aviso de CRECI.
 */
function aparencia() {
  const v = estado.visao!;
  const temas = v.temas ?? [];
  const tema = temaNaTela();
  const emUso = temas.find((t) => t.id === tema);
  const cor = estado.previa?.pagina.cor ?? '';
  return html`<urbi-card titulo="Aparência" icone="fa-solid fa-palette">
    <urbi-stack>
      ${estado.erroTema ? html`<urbi-banner variante="erro">${estado.erroTema}</urbi-banner>` : nothing}
      ${temas.length
        ? html`<pc-escolha-tema .temas=${temas} valor=${tema} cor=${cor} ?desabilitado=${estado.salvando}
            @pc:tema-escolhido=${(e: CustomEvent) => void escolherTema(e.detail.id)}></pc-escolha-tema>`
        : nothing}
      ${emUso
        ? html`<urbi-linha quebrar alinhar="centro"><urbi-badge cor="sucesso">Em uso</urbi-badge><urbi-prosa papel="secundario">${emUso.rotulo}: ${emUso.descricao}.</urbi-prosa></urbi-linha>`
        : nothing}
      <urbi-linha>
        <urbi-avatar nome=${v.pagina.nome_exibicao} foto=${estado.previa?.pagina.foto_url ?? ''} tamanho="48"></urbi-avatar>
        <urbi-prosa papel="secundario">${/^#[0-9a-fA-F]{6}$/.test(cor) ? `Cor: ${cor.toUpperCase()}. ` : ''}A cor, a foto e o nome vêm da sua marca, os mesmos do Estúdio, das seleções e do portal.</urbi-prosa>
      </urbi-linha>
      <urbi-linha><urbi-botao variante="texto" href=${urbiVerso.href('/ajustes?aba=conta')}>Editar em Ajustes › Conta e marca</urbi-botao></urbi-linha>
      ${v.sem_creci ? avisoCreci() : nothing}
    </urbi-stack>
  </urbi-card>`;
}

/** Uma linha do cartão "Últimos 30 dias" (P09b): o rótulo à esquerda, o número à direita. */
const linhaNumero = (rotulo: string, valor: number) =>
  html`<urbi-linha justificar="entre" alinhar="centro" data-numero=${rotulo}><urbi-prosa inline>${rotulo}</urbi-prosa><urbi-prosa papel="titulo" inline>${valor.toLocaleString('pt-BR')}</urbi-prosa></urbi-linha>`;

/**
 * Últimos 30 dias (P09b, #292): visitas, cliques no WhatsApp e contatos pelo formulário. Fora do ar, só o
 * convite a publicar; no ar sem a medição ligada (publicada antes da 0.1.72), o convite a "Atualizar agora".
 * Zero é zero quando a medição está ligada.
 */
export function cartaoNumeros(n: Visao['numeros'], noAr: boolean) {
  const medindo = typeof n?.visitas_30d === 'number';
  const desde = n?.medindo_desde ? new Date(n.medindo_desde) : null;
  const recente = desde && Date.now() - desde.getTime() < 30 * 86400e3;
  let corpo;
  if (!noAr) corpo = html`<urbi-prosa papel="secundario">Publique a página para começar a medir.</urbi-prosa>`;
  else
    corpo = html`<urbi-stack>
      ${medindo
        ? html`${linhaNumero('Visitas à página', n!.visitas_30d!)}${linhaNumero('Cliques no WhatsApp', n!.cliques_whatsapp_30d ?? 0)}`
        : html`<urbi-prosa papel="secundario">Toque em Atualizar agora para começar a medir visitas e cliques.</urbi-prosa>`}
      ${linhaNumero('Contatos pelo formulário', n?.contatos_30d ?? 0)}
      ${medindo ? html`<urbi-prosa papel="dica">Contagem aproximada: não conta robôs nem a mesma visita duas vezes no dia.</urbi-prosa>` : nothing}
      ${medindo && recente ? html`<urbi-prosa papel="dica">Medindo desde ${desde!.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}.</urbi-prosa>` : nothing}
    </urbi-stack>`;
  return html`<urbi-card titulo="Últimos 30 dias" icone="fa-solid fa-chart-simple">${corpo}</urbi-card>`;
}

function colunaAjustes() {
  const v = estado.visao!;
  const i = selecionado();
  const b = v.pagina.blocos[i];
  const n = v.numeros;
  const noAr = !!v.pagina.publicada_em;
  return html`<urbi-stack>
    ${b
      ? html`<urbi-card titulo=${`Bloco: ${ROTULO_BLOCO[b.tipo]}`} icone="fa-solid fa-sliders">${camposDoBloco(i)}</urbi-card>`
      : nothing}
    ${aparencia()}
    ${cartaoNumeros(n, noAr)}
    ${noAr
      ? acoesComMais({ rotulo: 'Copiar link', icone: 'fa-solid fa-copy', aoEscolher: () => void copiar() }, [
          { rotulo: 'Abrir minha página', icone: 'fa-solid fa-arrow-up-right-from-square', aoEscolher: () => window.open(urlCompleta(), '_blank', 'noopener') },
          { rotulo: 'Atualizar agora', icone: 'fa-solid fa-rotate', aoEscolher: () => void acao('/pagina/atualizar', 'Página atualizada.') },
          { rotulo: 'Tirar do ar', icone: 'fa-solid fa-power-off', perigo: true, aoEscolher: () => void despublicar() },
        ])
      : html`<urbi-prosa papel="dica">Depois de publicar, aqui ficam Copiar link, Abrir minha página e Atualizar agora.</urbi-prosa>`}
    <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-comments" @click=${() => abrirAssistente()}>Perguntar ao Assistente</urbi-botao></urbi-linha>
  </urbi-stack>`;
}

/** O cabeçalho (cabecalho.ts): Abrir a Página (no ar) e Salvar o nome e a frase, depois de a página carregar. */
export function cabecalhoPagina(): Cabecalho {
  const base = { titulo: 'Página', subtitulo: 'O que o visitante vê quando abre o seu link' };
  if (!estado.visao) return base;
  return {
    ...base,
    acoes: [
      ...(estado.visao.pagina.publicada_em
        ? [{ rotulo: 'Abrir a Página', icone: 'fa-solid fa-arrow-up-right-from-square', aoEscolher: () => window.open(urlCompleta(), '_blank', 'noopener') }]
        : []),
      { rotulo: 'Salvar', variante: 'primario', botaoNoCelular: true, desabilitado: !quem().sujo || estado.salvando, carregando: estado.salvando, aoEscolher: () => void salvarQuem() },
    ],
  };
}

export function renderPagina(atualizar: () => void) {
  redesenhar = atualizar;
  const rotulos = { lista: 'Página', centro: 'Prévia', contexto: 'Ajustes' };
  if (!estado.visao) {
    const centro = estado.falha ? estadoDaFalha(estado.falha, () => void carregar()) : estadoTela('carregando', { mensagem: 'Carregando a página…' });
    return moldura({ menu: '/pagina', forma: 'principal-lateral', lista: nothing, centro, contexto: nothing, rotulos }, atualizar);
  }
  return moldura({ menu: '/pagina', forma: 'principal-lateral', lista: colunaBlocos(), centro: colunaPrevia(), contexto: colunaAjustes(), rotulos }, atualizar);
}
