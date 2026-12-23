import { html, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { PERIODOS_NUMEROS, ROTULO_BLOCO, SEM_FONTE, type Bloco, type NumerosDoPeriodo } from '../../comum/pagina';
import { abaDaUrl, abaNaUrl, avisoCreci, chamarApi, contaDeTrabalho, ehContaTrocada, enviar, fecharMenu, formularioQueSalva, gesto, itemDaUrl, itemNaUrl, mensagemDeErro, noGesto, ROTULO_ORIGEM, type Gesto } from '../apoio';
import { estadoDaFalha, estadoTela } from '../estados.js';
import type { Cabecalho } from '../cabecalho.js';
import { celular, moldura, telaInteira } from '../moldura.js';
import type { PreviaPagina } from '../publico/pagina-publica.js';
import { FRASE_ATENDENTE_SEM_IA, FRASE_ATENDENTE_SEM_PAGINA, type AgenteTela } from './agentes.js';
import { modelosDaPagina, type OpcaoTema } from './escolha-tema.js';

declare const urbiVerso: UrbiVersoAPI;

interface Visao {
  pagina: { endereco: string; nome_exibicao: string; blocos: Bloco[]; tema_visual?: string; publicada_em: string | null; gerada_por_ia: boolean };
  salva: boolean;
  /** Os modelos prontos (#290), para a escolha em Aparência. */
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

// Página (rodada 5, R5-20; `specs/telas/rodada5/ROTEIRO.md` § 6) na forma `meio` da moldura:
// - esquerda: quatro abas (`?aba=`). Conteúdo ("Quem é você", só para mostrar, e "O que aparece", com a chave,
//   as setas de ordem e o lápis de cada bloco, mais o Atendente do site); Aparência (os modelos como cartões de
//   escolha e "Sua marca"); Números (período, três números, mapa de horários e "De onde vêm", pela rota
//   `GET /pagina/numeros`); Endereço (endereço, Copiar, código QR e a chave "Página no ar");
// - direita: a prévia fixa (Celular · Computador), que é a própria página pública (`pc-pagina-publica`, CSS
//   próprio, spec 11.3) com os dados de `GET /pagina/previa`. No celular, a prévia é o botão "Ver a prévia" no
//   topo, numa janela.
// O lápis de um bloco abre os campos numa janela (`urbi-modal`); o bloco aberto fica em `?item=<tipo>` e
// contornado na prévia. O rascunho não salvo continua guardado ao fechar a janela e aparece na linha do bloco.
// Os dados vivem no módulo; `aoAbrirPagina` os relê a cada entrada e na troca de conta.
//
// Cada gesto (editar, mover, nome e endereço, publicar, tirar do ar, refazer com IA, ligar o Atendente) roda num
// `gesto` da conta em que começou (apoio.ts): trocada a conta em qualquer await (diálogo aberto, carga dos
// imóveis, envio em voo), ele termina em silêncio, sem gravar, avisar nem mexer em `salvando`/`ocupado`, que a
// troca zera para a conta nova.
//
// Exceção de UI nomeada (spec 11.9): a prévia é a página pública dentro do editor, que tem CSS próprio por ser
// página pública, numa largura de celular (`pc-previa-pagina`); `urbi-hospedeiro` e `urbi-moldura` não mostram
// uma página com estilo próprio nem limitam a largura.

const ABAS = ['conteudo', 'aparencia', 'numeros', 'endereco'];
const ROTULO_ABA: Record<string, string> = { conteudo: 'Conteúdo', aparencia: 'Aparência', numeros: 'Números', endereco: 'Endereço' };
/** Rótulos das linhas do mapa de horários, na ordem da rota (`DIAS_DO_MAPA`). */
const DIA_CURTO: Record<string, string> = { seg: 'Seg', ter: 'Ter', qua: 'Qua', qui: 'Qui', sex: 'Sex', sab: 'Sáb', dom: 'Dom' };

type Publicavel = { codigo: string; titulo: string | null; tipo: string };

const estado = {
  visao: null as Visao | null,
  previa: null as Omit<PreviaPagina, 'destacar'> | null,
  falha: null as unknown,
  carregando: false,
  salvando: false,
  ocupado: false,
  dispositivo: 'celular' as 'celular' | 'computador',
  /** O digitado e não salvo de cada bloco; some só ao salvar ou descartar aquele bloco e na troca de conta. */
  rascunhos: {} as Partial<Record<Bloco['tipo'], Partial<Bloco>>>,
  /** Imóveis marcados para a página, para escolher os destaques. */
  publicaveis: null as Publicavel[] | null,
  lendoPublicaveis: false,
  geracaoPublicaveis: 0,
  conta: null as number | null,
  geracao: 0,
  /** Período dos números da aba Números. */
  dias: 30 as NumerosDoPeriodo['dias'],
  numeros: null as NumerosDoPeriodo | null,
  falhaNumeros: false,
  lendoNumeros: false,
  geracaoNumeros: 0,
  /** O Atendente do site (`GET /agentes`); `null` enquanto não lido ou se a leitura falhar. */
  atendente: null as (AgenteTela & { pode_ligar?: boolean }) | null,
  gravandoAtendente: false,
  /** Avança a cada leitura do Atendente e a cada gravação concluída: só a leitura mais nova que as duas vale. */
  geracaoAtendente: 0,
  /** Janela "Ver a prévia" (celular). */
  previaAberta: false,
  /** Tema escolhido e ainda sendo gravado: a prévia já o mostra (#290). */
  temaEmEscolha: null as string | null,
  /** Recusa ao gravar o tema (422), no topo do cartão Aparência. */
  erroTema: null as string | null,
};
let redesenhar: () => void = () => {};

/** Cada entrada em Página (e cada troca de conta) relê a página e a prévia. */
export function aoAbrirPagina() {
  if (estado.conta !== contaDeTrabalho()) {
    estado.visao = null;
    estado.previa = null;
    estado.rascunhos = {};
    estado.temaEmEscolha = null;
    estado.erroTema = null;
    estado.atendente = null;
    estado.gravandoAtendente = false;
    // As travas são do gesto da conta anterior, que termina em silêncio e não as solta: a nova começa livre.
    estado.salvando = false;
    estado.ocupado = false;
  }
  estado.conta = contaDeTrabalho();
  estado.previaAberta = false;
  esquecerPublicaveis();
  // Os números são relidos a cada entrada, e o período volta ao do endereço (ou 30).
  esquecerNumeros();
  const dias = Number(new URLSearchParams(window.location.search).get('dias'));
  estado.dias = PERIODOS_NUMEROS.find((d) => d === dias) ?? 30;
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
  await Promise.all([carregarPrevia(geracao), carregarAtendente()]);
}

/** O Atendente do site: só para a chave de "O que aparece". Falhando, a linha fica sem chave, com o atalho. */
async function carregarAtendente() {
  const geracao = ++estado.geracaoAtendente;
  try {
    const r = await chamarApi('/agentes');
    if (geracao === estado.geracaoAtendente) estado.atendente = ((r?.agentes ?? []) as (AgenteTela & { pode_ligar?: boolean })[]).find((a) => a.modelo === 'atendente_site') ?? null;
  } catch {
    if (geracao === estado.geracaoAtendente) estado.atendente = null;
  }
  redesenhar();
}

/** A mesma gravação de Ajustes › Agentes (`PATCH /agentes/:modelo` com a versão lida). */
const alternarAtendente = (ligado: boolean) => noGesto(async (g) => {
  const a = estado.atendente;
  if (!a || estado.gravandoAtendente) return;
  estado.gravandoAtendente = true;
  redesenhar();
  try {
    const novo = (await g.esperar(enviar('PATCH', `/agentes/${a.modelo}`, { ligado, versao: a.versao }))) as AgenteTela & { pode_ligar?: boolean };
    // Uma leitura pedida antes desta gravação traria a chave e a versão de antes.
    estado.geracaoAtendente++;
    estado.atendente = novo;
    urbiVerso.notificar('Salvo.', 'sucesso');
  } catch (e) {
    if (g.encerrado(e)) return;
    if ((e as { codigo?: string })?.codigo === 'VERSAO_CONFLITO') urbiVerso.notificar('O ajuste mudou em outro lugar. Confira e tente de novo.', 'info');
    else await urbiVerso.alertar({ titulo: 'Não foi possível salvar', mensagem: mensagemDeErro(e), tipo: 'erro' });
    await carregarAtendente();
  } finally {
    if (g.vivo()) {
      estado.gravandoAtendente = false;
      redesenhar();
    }
  }
});

/** Os números lidos deixam de valer, com a leitura em voo: a próxima exibição da aba lê de novo. */
function esquecerNumeros() {
  estado.geracaoNumeros++;
  estado.numeros = null;
  estado.falhaNumeros = false;
  estado.lendoNumeros = false;
}

/** Os números do período (`GET /pagina/numeros`). Só a resposta do último pedido vale. */
async function carregarNumeros() {
  if (estado.lendoNumeros) return;
  const geracao = ++estado.geracaoNumeros;
  estado.lendoNumeros = true;
  estado.falhaNumeros = false;
  try {
    const r = await chamarApi(`/pagina/numeros?dias=${estado.dias}`);
    if (geracao !== estado.geracaoNumeros) return;
    estado.numeros = r;
  } catch (e) {
    if (ehContaTrocada(e) || geracao !== estado.geracaoNumeros) return;
    estado.falhaNumeros = true;
  }
  estado.lendoNumeros = false;
  redesenhar();
}

function escolherPeriodo(id: string) {
  const dias = PERIODOS_NUMEROS.find((d) => String(d) === id);
  if (!dias || dias === estado.dias) return;
  estado.dias = dias;
  esquecerNumeros();
  abaNaUrl(String(dias), { chave: 'dias' });
  redesenhar();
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

/** O bloco com a janela aberta (`?item=<tipo>`), ou -1. */
function emEdicao(): number {
  return (estado.visao?.pagina.blocos ?? []).findIndex((b) => b.tipo === itemDaUrl());
}

function editar(tipo: string) {
  itemNaUrl(tipo);
  redesenhar();
}

function fecharEditor() {
  itemNaUrl(null);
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

/** Os imóveis lidos deixam de valer, com a leitura em voo: a próxima escolha de destaques lê de novo. */
function esquecerPublicaveis() {
  estado.geracaoPublicaveis++;
  estado.publicaveis = null;
  estado.lendoPublicaveis = false;
}

/** Os imóveis marcados para a página, lidos uma vez por entrada (para os destaques). */
async function carregarPublicaveis() {
  if (estado.publicaveis || estado.lendoPublicaveis) return;
  // Só vale a leitura desta entrada: a de antes (ou a da outra conta) não aparece nem solta a trava da nova.
  const geracao = estado.geracaoPublicaveis;
  estado.lendoPublicaveis = true;
  let lidos: Publicavel[] = [];
  try {
    const r = await chamarApi('/imoveis?publicado_pagina=true&por_pagina=50');
    lidos = (r.dados ?? []).filter((i: any) => i.publicado_pagina).map((i: any) => ({ codigo: i.codigo, titulo: i.titulo ?? null, tipo: i.tipo }));
  } catch (e) {
    if (ehContaTrocada(e)) return;
  }
  if (geracao !== estado.geracaoPublicaveis) return;
  estado.lendoPublicaveis = false;
  estado.publicaveis = lidos;
  redesenhar();
}

/** O bloco como está na tela: o salvo com o rascunho por cima. */
function blocoEditado(b: Bloco): Bloco {
  return { ...b, ...estado.rascunhos[b.tipo] };
}

function mudar(b: Bloco, campos: Partial<Bloco>) {
  estado.rascunhos[b.tipo] = { ...estado.rascunhos[b.tipo], ...campos };
  redesenhar();
}

/** Salva os campos do bloco aberto na janela. O rascunho dos outros blocos não vai junto. */
const salvarBloco = (i: number) => noGesto(async (g) => {
  const b = estado.visao!.pagina.blocos[i];
  // Cada digitação troca o objeto do rascunho: se ainda é este quando o salvar volta, nada foi digitado no voo.
  const enviado = estado.rascunhos[b.tipo];
  if (!enviado) return;
  const novo = blocoEditado(b);
  if (novo.tipo === 'destaques') novo.codigos = (novo.codigos ?? []).slice(0, 6);
  const blocos = estado.visao!.pagina.blocos.map((x, k) => (k === i ? novo : x));
  if (await salvar(g, { blocos }) && estado.rascunhos[b.tipo] === enviado) {
    delete estado.rascunhos[b.tipo];
    // Com outro bloco aberto enquanto este salvava, a janela é do outro.
    if (itemDaUrl() === b.tipo) itemNaUrl(null);
  }
  redesenhar();
});

/** [Refazer os textos com IA]: a mesma escrita de `POST /pagina/sugerir-textos`; o corretor revisa antes de usar. */
const refazerComIa = () => noGesto(async (g) => {
  // A IA falhou (503 IA_INDISPONIVEL, a rede): o formulário reabre com o que o corretor contou (#187). A
  // rota só sugere (não grava nada), então pedir de novo não repete efeito nenhum.
  const r = await formularioQueSalva<{ apresentacao: string; sobre: string }>({
    titulo: 'Refazer os textos com IA',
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
    // Publicar e atualizar podem ligar a medição: os números lidos antes ficaram velhos.
    esquecerNumeros();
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

/** O que cada bloco faz, na janela dele. */
const DICA_BLOCO: Partial<Record<Bloco['tipo'], string>> = {
  apresentacao: 'O primeiro bloco abaixo da capa (foto, nome, CRECI se houver e WhatsApp): o título e o texto de apresentação.',
  imoveis: 'Mostra todos os imóveis marcados para a página, anunciados e com autorização vigente.',
  formulario: 'O contato chega em Clientes, com negócio novo no funil; o consentimento fica como declarado até você confirmar.',
  contato: 'O cartão no fim da página: foto, nome, CRECI se houver e os botões WhatsApp, Instagram e Enviar mensagem. Desligado, o WhatsApp também sai da capa e dos imóveis.',
};

// ── Peças ─────────────────────────────────────────────────────────────────────

/** Atalho de rodapé de um cartão para o lugar onde aquilo se edita. */
const rodape = (conteudo: unknown) => html`<urbi-linha justificar="fim">${conteudo}</urbi-linha>`;

const EDITAR_PERFIL = () => rodape(html`<urbi-botao variante="texto" icone="fa-solid fa-arrow-right" href=${urbiVerso.href('/ajustes?aba=conta')}>Editar em Ajustes › Seu perfil</urbi-botao>`);

/** Linha com chave: o texto à esquerda, os controles e a chave à direita. */
const linhaComControles = (chave: string, titulo: string, apoio: unknown, controles: unknown) => html`<urbi-linha justificar="entre" alinhar="centro" data-bloco=${chave}>
  <urbi-stack expandir>
    <urbi-prosa>${titulo}</urbi-prosa>
    <urbi-prosa papel="dica">${apoio}</urbi-prosa>
  </urbi-stack>
  <urbi-linha alinhar="centro">${controles}</urbi-linha>
</urbi-linha>`;

interface ItemMenu { rotulo: string; icone: string; desabilitado?: boolean; aoEscolher: () => void }

/** O menu de uma linha no celular: as setas e o lápis que no computador são botões. */
const menuDaLinha = (itens: ItemMenu[], rotulo: string) => html`<urbi-dropdown flutuante>
  <urbi-botao slot="trigger" variante="fantasma" icone="fa-solid fa-ellipsis-vertical" ariaLabel=${rotulo}></urbi-botao>
  <urbi-stack slot="menu">${itens.filter((i) => !i.desabilitado).map(
    (i) => html`<urbi-dropdown-item icone=${i.icone} @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), i.aoEscolher())}>${i.rotulo}</urbi-dropdown-item>`,
  )}</urbi-stack>
</urbi-dropdown>`;

const botaoIcone = (i: ItemMenu) => html`<urbi-botao variante="fantasma" icone=${i.icone} ariaLabel=${i.rotulo} title=${i.rotulo}
  ?desabilitado=${!!i.desabilitado} @click=${i.aoEscolher}></urbi-botao>`;

const controles = (itens: ItemMenu[], nome: string) => (celular() ? menuDaLinha(itens, `Mais ações de ${nome}`) : itens.map(botaoIcone));

// ── Conteúdo ──────────────────────────────────────────────────────────────────

/** Para cada bloco, o texto de apoio da linha em "O que aparece". */
const APOIO_BLOCO: Record<Bloco['tipo'], (v: Visao, b: Bloco) => string> = {
  apresentacao: () => 'O título e o texto logo abaixo da capa',
  destaques: (v, b) => {
    const escolhidos = b.codigos?.length ?? 0;
    return `${escolhidos} ${escolhidos === 1 ? 'imóvel escolhido' : 'imóveis escolhidos'} · ${imoveisMarcados(v.marcados_para_pagina)}`;
  },
  imoveis: () => 'A busca por bairro, código ou palavra, com todos os imóveis',
  sobre: () => 'Um texto seu sobre o seu trabalho',
  bairros: (_v, b) => (b.lista?.length ? new Intl.ListFormat('pt-BR').format(b.lista) : 'Onde você atende'),
  formulario: () => 'Vira cliente novo e aviso para você',
  contato: () => 'O cartão do corretor, com WhatsApp e Instagram',
};

/** "Quem é você": só mostra. O nome se muda na aba Endereço, a frase no bloco Apresentação, e o resto em Seu perfil. */
function cartaoQuemEVoce(v: Visao) {
  const frase = v.pagina.blocos.find((b) => b.tipo === 'apresentacao')?.texto ?? '';
  const c = v.contato;
  return html`<urbi-card titulo="Quem é você" icone="fa-regular fa-id-card">
    <urbi-stack>
      <urbi-linha alinhar="centro">
        <urbi-avatar nome=${v.pagina.nome_exibicao} foto=${estado.previa?.pagina.foto_url ?? ''} tamanho="48"></urbi-avatar>
        <urbi-stack expandir>
          <urbi-prosa>${v.pagina.nome_exibicao}</urbi-prosa>
          <urbi-prosa papel="secundario">${frase || 'Sem frase de apresentação.'}</urbi-prosa>
        </urbi-stack>
      </urbi-linha>
      <urbi-linha quebrar>
        <urbi-prosa papel="secundario">WhatsApp: ${c?.whatsapp || 'não informado'}</urbi-prosa>
        <urbi-prosa papel="secundario">CRECI (opcional): ${c?.creci || 'sem CRECI'}</urbi-prosa>
      </urbi-linha>
      <urbi-prosa papel="dica">O nome você muda na aba Endereço; a frase, no lápis do bloco Apresentação. WhatsApp, CRECI e foto ficam em Seu perfil.</urbi-prosa>
      ${v.sem_creci ? avisoCreci() : nothing}
      ${EDITAR_PERFIL()}
    </urbi-stack>
  </urbi-card>`;
}

function linhaBloco(v: Visao, b: Bloco, i: number) {
  const nome = ROTULO_BLOCO[b.tipo];
  const rascunho = !!estado.rascunhos[b.tipo];
  return linhaComControles(
    b.tipo,
    nome,
    html`${APOIO_BLOCO[b.tipo](v, b)}${rascunho ? html` <urbi-badge cor="alerta">Mudança não salva</urbi-badge>` : nothing}`,
    html`${controles([
      { rotulo: `Subir ${nome}`, icone: 'fa-solid fa-arrow-up', desabilitado: i === 0 || estado.salvando, aoEscolher: () => void mover(i, -1) },
      { rotulo: `Descer ${nome}`, icone: 'fa-solid fa-arrow-down', desabilitado: i === v.pagina.blocos.length - 1 || estado.salvando, aoEscolher: () => void mover(i, 1) },
      { rotulo: `Editar ${nome}`, icone: 'fa-solid fa-pen', aoEscolher: () => editar(b.tipo) },
    ], nome)}
    <urbi-toggle .checked=${live(b.ativo)} ?disabled=${estado.salvando} .ariaLabel=${`Mostrar ${nome}`}
      @urbi-toggle:change=${(e: CustomEvent<boolean>) => void alternar(i, e.detail)}></urbi-toggle>`,
  );
}

/** O Atendente flutua sobre a Página: sem posição (não tem setas); o lápis leva a Ajustes › Agentes. */
function linhaAtendente() {
  const a = estado.atendente;
  const rotulo = 'Ajustar em Agentes';
  const bloqueio = a?.bloqueio === 'pagina_fora_do_ar' ? FRASE_ATENDENTE_SEM_PAGINA : a?.bloqueio === 'ia_indisponivel' ? FRASE_ATENDENTE_SEM_IA : '';
  return linhaComControles(
    'atendente',
    'Atendente do site',
    `Responde o visitante com o que você publicou${bloqueio ? `. ${bloqueio}` : ''}`,
    html`<urbi-botao variante="fantasma" icone="fa-solid fa-pen" ariaLabel=${rotulo} title=${rotulo} href=${urbiVerso.href('/ajustes/agentes')}></urbi-botao>
      ${a?.pode_ligar
        ? html`<urbi-toggle .checked=${live(a.estado === 'ligado')} ?disabled=${estado.gravandoAtendente || (a.estado !== 'ligado' && !!a.bloqueio)} .ariaLabel=${'Ligar o Atendente do site'}
            @urbi-toggle:change=${(e: CustomEvent<boolean>) => void alternarAtendente(e.detail)}></urbi-toggle>`
        : nothing}`,
  );
}

function cartaoOQueAparece(v: Visao) {
  return html`<urbi-card titulo="O que aparece" icone="fa-solid fa-layer-group">
    <urbi-stack>
      <urbi-lista separador .itens=${[...v.pagina.blocos.map((b, i) => () => linhaBloco(v, b, i)), () => linhaAtendente()]}
        .render_item=${(linha: () => unknown) => linha()}></urbi-lista>
      ${rodape(html`<urbi-botao variante="texto" icone="fa-solid fa-wand-magic-sparkles" ?carregando=${estado.ocupado}
        @click=${() => void refazerComIa()}>Refazer os textos com IA</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;
}

function abaConteudo(v: Visao) {
  return html`<urbi-stack>
    ${v.pagina.publicada_em
      ? nothing
      : html`<urbi-banner variante="info">
          <urbi-prosa truncar title=${urlCompleta()}>Sua Página ainda não está no ar: ${urlCompleta()}</urbi-prosa>
          <urbi-botao slot="acao" icone="fa-solid fa-rocket" ?carregando=${estado.ocupado} ?desabilitado=${!v.salva} @click=${() => void acao('/pagina/publicar', 'Página publicada.')}>Publicar</urbi-botao></urbi-banner>`}
    ${!v.salva ? html`<urbi-prosa papel="dica">Esta é uma sugestão de página: ela é salva na primeira mudança, e aí dá para publicar.</urbi-prosa>` : nothing}
    ${v.marcados_para_pagina === 0
      ? html`<urbi-banner variante="alerta">Nenhum imóvel marcado para a página. Na ficha do imóvel, ligue "Aparece na minha página" (precisa estar anunciado e com autorização vigente).</urbi-banner>`
      : nothing}
    ${cartaoQuemEVoce(v)}
    ${cartaoOQueAparece(v)}
  </urbi-stack>`;
}

// ── Aparência ─────────────────────────────────────────────────────────────────

function abaAparencia(v: Visao) {
  const cor = estado.previa?.pagina.cor ?? '';
  return html`<urbi-stack>
    <urbi-card titulo="Modelo" icone="fa-solid fa-swatchbook">
      <urbi-stack>
        ${estado.erroTema ? html`<urbi-banner variante="erro">${estado.erroTema}</urbi-banner>` : nothing}
        ${v.temas?.length ? modelosDaPagina(v.temas, temaNaTela(), estado.salvando, (id) => void escolherTema(id)) : nothing}
        <urbi-prosa papel="dica">Escolher um modelo muda a prévia na hora e já vale na Página no ar.</urbi-prosa>
      </urbi-stack>
    </urbi-card>
    <urbi-card titulo="Sua marca" icone="fa-solid fa-palette">
      <urbi-stack>
        <urbi-linha alinhar="centro">
          <urbi-avatar nome=${v.pagina.nome_exibicao} foto=${estado.previa?.pagina.foto_url ?? ''} tamanho="48"></urbi-avatar>
          <urbi-stack expandir>
            <urbi-prosa>Logo, cores e tom de voz</urbi-prosa>
            <urbi-prosa papel="secundario">${/^#[0-9a-fA-F]{6}$/.test(cor) ? `Cor: ${cor.toUpperCase()}. ` : ''}A cor e a foto vêm da sua marca, as mesmas do Estúdio, das seleções e do portal.</urbi-prosa>
          </urbi-stack>
        </urbi-linha>
        <urbi-prosa papel="dica">No modelo Miami as cores são as do próprio modelo; nos outros, a Página usa a cor principal da sua marca.</urbi-prosa>
        ${v.sem_creci ? avisoCreci() : nothing}
        ${EDITAR_PERFIL()}
      </urbi-stack>
    </urbi-card>
  </urbi-stack>`;
}

// ── Números ───────────────────────────────────────────────────────────────────

const numero = (v: number | null) => (v === null ? '—' : v.toLocaleString('pt-BR'));
const rotuloDaFonte = (fonte: string) => (fonte === SEM_FONTE ? fonte : ROTULO_ORIGEM[fonte] ?? fonte);

/**
 * Os três números, o mapa de horários e "De onde vêm" no período (#451). Fora do ar, o convite a publicar; no ar
 * sem a medição ligada (publicada antes da 0.1.72), o convite a "Atualizar agora". Ausência é traço e frase, nunca zero.
 */
export function numerosDaPagina(n: NumerosDoPeriodo | null, noAr: boolean, op: { dias: number; falhou?: boolean; aoEscolher: (id: string) => void; aoTentar: () => void }) {
  if (!noAr) return html`<urbi-prosa papel="secundario">Publique a página para começar a medir.</urbi-prosa>`;
  const periodo = html`<urbi-chips-atalho .opcoes=${PERIODOS_NUMEROS.map((d) => ({ id: String(d), rotulo: `${d} dias` }))} ativo=${String(op.dias)}
    @urbi:chip-atalho:click=${(e: CustomEvent) => op.aoEscolher(e.detail.id)}></urbi-chips-atalho>`;
  if (!n) {
    return html`<urbi-stack>${periodo}${op.falhou
      ? estadoTela('erro', { mensagem: 'Não foi possível carregar os números agora.', aoTentar: op.aoTentar })
      : estadoTela('carregando', { mensagem: 'Carregando os números…' })}</urbi-stack>`;
  }
  const medindo = n.visitas !== null;
  const desde = n.medindo_desde ? new Date(n.medindo_desde) : null;
  const recente = desde && Date.now() - desde.getTime() < n.dias * 86400e3;
  const total = n.fontes.reduce((s, f) => s + f.visitas, 0);
  return html`<urbi-stack>
    ${periodo}
    <urbi-grid min="140px" sem-expandir>
      <urbi-kpi rotulo="Visitas" valor=${numero(n.visitas)} formato="texto"></urbi-kpi>
      <urbi-kpi rotulo="Contatos" valor=${numero(n.contatos)} formato="texto"></urbi-kpi>
      <urbi-kpi rotulo="Cliques no WhatsApp" valor=${numero(n.cliques_whatsapp)} formato="texto"></urbi-kpi>
    </urbi-grid>
    <urbi-prosa papel="dica">Contatos são os que chegaram pelo formulário da página.</urbi-prosa>
    <urbi-card titulo="Mapa de horários" icone="fa-regular fa-clock">
      <urbi-stack>
        ${medindo && n.horarios
          ? html`<urbi-prosa>${n.horarios.frase}</urbi-prosa>
              <urbi-mapa-de-calor .linhas=${n.horarios.linhas.map((d) => DIA_CURTO[d] ?? d)} .colunas=${n.horarios.colunas} .matriz=${n.horarios.matriz}
                escala-cor="sequencial-azul" altura-celula="28px"></urbi-mapa-de-calor>
              <urbi-prosa papel="dica">Cada quadro soma três horas a partir da hora indicada, no seu fuso. A madrugada não entra no mapa.</urbi-prosa>
              ${n.horarios.truncado ? html`<urbi-prosa papel="dica">Mostrando as visitas mais recentes.</urbi-prosa>` : nothing}`
          : html`<urbi-prosa papel="secundario">Toque em Atualizar agora para começar a medir visitas e cliques.</urbi-prosa>`}
      </urbi-stack>
    </urbi-card>
    <urbi-card titulo="De onde vêm" icone="fa-solid fa-arrow-right-to-bracket">
      <urbi-stack>
        ${n.fontes.length
          ? n.fontes.map(
              (f) => html`<urbi-stack data-fonte=${f.fonte}>
                <urbi-linha justificar="entre" alinhar="centro">
                  <urbi-prosa>${rotuloDaFonte(f.fonte)}</urbi-prosa>
                  <urbi-prosa papel="secundario">${numero(f.visitas)} ${f.visitas === 1 ? 'visita' : 'visitas'}</urbi-prosa>
                </urbi-linha>
                <urbi-barra-progresso valor=${String(f.visitas / total)} rotulo=${`${rotuloDaFonte(f.fonte)}: ${f.visitas} de ${total} visitas`}></urbi-barra-progresso>
              </urbi-stack>`,
            )
          : html`<urbi-prosa papel="secundario">${medindo ? 'Sem visitas no período.' : 'As visitas por fonte aparecem quando a medição estiver ligada.'}</urbi-prosa>`}
        ${medindo ? html`<urbi-prosa papel="dica">Contagem aproximada: não conta robôs nem a mesma visita duas vezes no dia.</urbi-prosa>` : nothing}
        ${medindo && recente ? html`<urbi-prosa papel="dica">Medindo desde ${desde!.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}.</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-card>
  </urbi-stack>`;
}

function abaNumeros(v: Visao) {
  const noAr = !!v.pagina.publicada_em;
  if (noAr && !estado.numeros && !estado.falhaNumeros && !estado.lendoNumeros) void carregarNumeros();
  return numerosDaPagina(estado.numeros, noAr, { dias: estado.dias, falhou: estado.falhaNumeros, aoEscolher: escolherPeriodo, aoTentar: () => (esquecerNumeros(), redesenhar()) });
}

// ── Endereço ──────────────────────────────────────────────────────────────────

const dataPorExtenso = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const imoveisMarcados = (n: number) => `${n} ${n === 1 ? 'imóvel marcado' : 'imóveis marcados'} para a página`;

function abaEndereco(v: Visao) {
  const noAr = !!v.pagina.publicada_em;
  const url = urlCompleta();
  const texto = html`<urbi-stack expandir>
    <urbi-prosa papel="mono" pre>${noAr ? html`<a href=${url} target="_blank" rel="noopener">${url}</a>` : url}</urbi-prosa>
    <urbi-prosa papel="secundario">É o link da sua bio e o que você manda ao cliente. O código abre o mesmo endereço.</urbi-prosa>
    <urbi-linha alinhar="centro" quebrar>
      <urbi-botao variante="secundario" icone="fa-solid fa-copy" @click=${() => void copiar()}>Copiar</urbi-botao>
      <urbi-botao variante="texto" @click=${() => void nomeEEndereco()}>Mudar o nome e o endereço</urbi-botao>
    </urbi-linha>
  </urbi-stack>`;
  const codigo = html`<urbi-qrcode conteudo=${url} tamanho="132" margem="2"></urbi-qrcode>`;
  return html`<urbi-stack>
    <urbi-card titulo="Endereço da Página" icone="fa-solid fa-link">
      ${celular()
        ? html`<urbi-stack><urbi-linha justificar="centro">${codigo}</urbi-linha>${texto}</urbi-stack>`
        : html`<urbi-linha alinhar="centro">${codigo}${texto}</urbi-linha>`}
    </urbi-card>
    <urbi-card titulo="No ar" icone="fa-solid fa-tower-broadcast">
      <urbi-stack>
        ${linhaComControles(
          'no-ar',
          'Página no ar',
          noAr
            ? `Publicada em ${dataPorExtenso(v.pagina.publicada_em!)}, com ${imoveisMarcados(v.marcados_para_pagina)}.`
            : v.salva ? 'Fora do ar.' : 'Fora do ar. A página é salva na primeira mudança, e aí dá para publicar.',
          html`<urbi-toggle .checked=${live(noAr)} ?disabled=${estado.ocupado || (!noAr && !v.salva)} .ariaLabel=${'Página no ar'}
            @urbi-toggle:change=${(e: CustomEvent<boolean>) => void (e.detail ? acao('/pagina/publicar', 'Página publicada.') : despublicar().then(redesenhar))}></urbi-toggle>`,
        )}
        ${linhaComControles(
          'atualizar',
          'Mudou um imóvel, a foto ou o telefone?',
          noAr ? 'Atualizar leva à Página o que está salvo agora.' : 'Depois de publicar, aqui se atualiza o que está no ar.',
          html`<urbi-botao variante="secundario" icone="fa-solid fa-rotate" ?desabilitado=${!noAr} ?carregando=${estado.ocupado}
            @click=${() => void acao('/pagina/atualizar', 'Página atualizada.')}>Atualizar agora</urbi-botao>`,
        )}
      </urbi-stack>
    </urbi-card>
  </urbi-stack>`;
}

// ── Prévia ────────────────────────────────────────────────────────────────────

/** A prévia (a própria página pública), com Celular · Computador. Não muda ao trocar de aba. */
function conteudoPrevia(v: Visao) {
  const i = emEdicao();
  const destacar = i >= 0 ? v.pagina.blocos[i].tipo : null;
  return html`<urbi-stack>
    <urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-chips-atalho .opcoes=${[{ id: 'celular', rotulo: 'Celular' }, { id: 'computador', rotulo: 'Computador' }]} ativo=${estado.dispositivo}
        @urbi:chip-atalho:click=${(e: CustomEvent) => ((estado.dispositivo = e.detail.id), redesenhar())}></urbi-chips-atalho>
      <urbi-prosa papel="dica">É a sua Página de verdade, com o que está salvo.</urbi-prosa>
    </urbi-linha>
    ${v.pagina.publicada_em
      ? nothing
      : estadoTela('vazio', {
          icone: 'fa-solid fa-globe',
          mensagem: 'Sua página ainda não está no ar',
          submensagem: 'Publicada, ela vira o endereço que você põe na bio e manda ao cliente, com seus imóveis e um formulário de contato.',
          exemplo: ['Capa com seu nome, sua foto e seus imóveis em destaque'],
          acoes: [{ rotulo: 'Editar a página', icone: 'fa-solid fa-pen', aoEscolher: () => void nomeEEndereco() }],
        })}
    ${estado.previa
      ? html`<pc-previa-pagina .previa=${{ ...estado.previa, pagina: { ...estado.previa.pagina, tema_visual: temaNaTela() }, destacar }} .dispositivo=${estado.dispositivo}></pc-previa-pagina>`
      : estado.carregando
        ? estadoTela('carregando', { mensagem: 'Montando a prévia…' })
        : estadoTela('erro', { mensagem: 'Não foi possível montar a prévia agora.', aoTentar: () => void carregarPrevia() })}
  </urbi-stack>`;
}

// ── Janela do bloco ───────────────────────────────────────────────────────────

/** Com uma gravação em voo, o PUT já leva o digitado: não há o que descartar até ela terminar. */
function descartar(tipo: Bloco['tipo']) {
  if (estado.salvando) return;
  delete estado.rascunhos[tipo];
  fecharEditor();
}

/** Os campos do bloco aberto. */
function camposDoBloco(i: number) {
  const salvo = estado.visao!.pagina.blocos[i];
  const b = blocoEditado(salvo);
  const sujo = !!estado.rascunhos[salvo.tipo];
  if (b.tipo === 'destaques' && !estado.publicaveis) void carregarPublicaveis();
  const escolhidos = b.codigos ?? [];
  return html`<urbi-stack>
    ${salvo.ativo ? nothing : html`<urbi-prosa papel="dica">O bloco ${ROTULO_BLOCO[salvo.tipo]} está oculto: ligue a chave dele para aparecer na página.</urbi-prosa>`}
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
    <urbi-linha justificar="fim">
      ${sujo ? html`<urbi-botao variante="texto" ?desabilitado=${estado.salvando} @click=${() => descartar(salvo.tipo)}>Descartar</urbi-botao>` : nothing}
      <urbi-botao icone="fa-solid fa-check" ?desabilitado=${!sujo} ?carregando=${estado.salvando} @click=${() => void salvarBloco(i)}>Salvar bloco</urbi-botao>
    </urbi-linha>
  </urbi-stack>`;
}

function janelas(v: Visao) {
  const i = emEdicao();
  return html`${i >= 0
      ? html`<urbi-modal data-janela="bloco" title=${`Bloco: ${ROTULO_BLOCO[v.pagina.blocos[i].tipo]}`} maxWidth="520px"
          .closeOnBackdrop=${!estado.rascunhos[v.pagina.blocos[i].tipo]} @urbi-modal:close=${fecharEditor}>${camposDoBloco(i)}</urbi-modal>`
      : nothing}
    ${estado.previaAberta && celular()
      ? html`<urbi-modal data-janela="previa" title="Prévia" @urbi-modal:close=${() => ((estado.previaAberta = false), redesenhar())}>${conteudoPrevia(v)}</urbi-modal>`
      : nothing}`;
}

// ── Cabeçalho e tela ──────────────────────────────────────────────────────────

/** O cabeçalho (cabecalho.ts): a frase de estado, Abrir a Página e, no ⋯, Copiar o link e Tirar do ar. */
export function cabecalhoPagina(): Cabecalho {
  const base = { titulo: 'Página', subtitulo: 'O que o visitante vê quando abre o seu link' };
  const p = estado.visao?.pagina;
  if (!p) return base;
  if (!p.publicada_em) return { ...base, subtitulo: 'Fora do ar.' };
  return {
    ...base,
    subtitulo: `No ar. Publicada em ${dataPorExtenso(p.publicada_em)}.`,
    acoes: [
      { rotulo: 'Abrir a Página', icone: 'fa-solid fa-arrow-up-right-from-square', aoEscolher: () => window.open(urlCompleta(), '_blank', 'noopener') },
      { rotulo: 'Copiar o link', icone: 'fa-solid fa-copy', noMenu: true, aoEscolher: () => void copiar() },
      { rotulo: 'Tirar do ar', icone: 'fa-solid fa-power-off', perigo: true, noMenu: true, aoEscolher: () => void despublicar() },
    ],
  };
}

const CONTEUDO_DA_ABA: Record<string, (v: Visao) => unknown> = { conteudo: abaConteudo, aparencia: abaAparencia, numeros: abaNumeros, endereco: abaEndereco };

function abas(v: Visao) {
  const ativa = abaDaUrl(ABAS);
  const conteudo = CONTEUDO_DA_ABA[ativa](v);
  return html`<urbi-abas .abas=${ABAS.map((id) => ({ id, label: ROTULO_ABA[id] }))} ativa=${ativa}
    @urbi:aba-selecionar=${(e: CustomEvent) => (abaNaUrl(e.detail.id), redesenhar())}>
    ${celular() ? html`<urbi-stack slot=${ativa}>${conteudo}</urbi-stack>` : html`<urbi-hospedeiro slot=${ativa} expandir>${conteudo}</urbi-hospedeiro>`}
  </urbi-abas>`;
}

export function renderPagina(atualizar: () => void) {
  redesenhar = atualizar;
  const rotulos = { lista: 'Página', centro: 'Prévia' };
  const v = estado.visao;
  if (!v) {
    const estadoAtual = estado.falha ? estadoDaFalha(estado.falha, () => void carregar()) : estadoTela('carregando', { mensagem: 'Carregando a página…' });
    return telaInteira(estadoAtual);
  }
  if (celular()) {
    return html`${telaInteira(html`<urbi-botao variante="secundario" bloco icone="fa-regular fa-eye" @click=${() => ((estado.previaAberta = true), redesenhar())}>Ver a prévia</urbi-botao>${abas(v)}`)}${janelas(v)}`;
  }
  const previa = html`<urbi-card titulo="Prévia" icone="fa-regular fa-eye">${conteudoPrevia(v)}</urbi-card>`;
  return html`${moldura({ menu: '/pagina', forma: 'meio', lista: abas(v), centro: previa, rotulos }, atualizar)}${janelas(v)}`;
}
