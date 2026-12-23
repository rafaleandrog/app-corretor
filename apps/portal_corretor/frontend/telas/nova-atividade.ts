import { html, nothing, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { instanteEscolhido, passouDasDezoito, quandoCurto, quandoDaTarefa } from '../../comum/tarefa';
import { buscaDoGesto, enviar, gesto, mensagemDaRecusa, opcoes, ROTULO_TIPO_ATIVIDADE, type Gesto } from '../apoio.js';
import { fusoDaConta } from '../recursos.js';
import { anunciarAtividade } from './agenda.js';

declare const urbiVerso: UrbiVersoAPI;

// Nova tarefa e Nova visita (rodada 5, R5-04): um `urbi-modal` curto, montado uma vez pelo `index.ts`, por cima da tela em
// que o corretor está. As duas gravam em `POST /atividades`. O "Agendar" da ficha do cliente é a mesma Nova tarefa, com o
// cliente já escolhido e também com o tipo Visita, como sempre teve.
//
// O modal é um gesto da conta em que abriu: trocada a conta, ele fecha em silêncio e nada é enviado. Recusado pelo
// servidor, ele fica aberto com tudo o que foi digitado e a frase do erro.

export interface Escolhido {
  id: number;
  nome: string;
}

type Quando = 'hoje' | 'amanha' | 'escolher';

interface Formulario {
  qual: 'tarefa' | 'visita';
  titulo: string;
  vida: Gesto;
  /** Os tipos do campo Tipo; a Nova visita não tem o campo. */
  tipos: Record<string, string>;
  tipo: string;
  oQue: string;
  quando: Quando;
  dia: string;
  hora: string;
  local: string;
  contato: Escolhido | null;
  imovel: Escolhido | null;
  buscar: Record<'contato' | 'imovel', (termo: string, sinal: AbortSignal) => Promise<{ id: number; id_legivel: string }[]>>;
  erros: { oQue?: string; dia?: string; hora?: string; contato?: string };
  falha: string | null;
  salvando: boolean;
  terminar: (criada: Record<string, any> | null) => void;
}

let aberto: Formulario | null = null;
let atualizar: () => void = () => {};

/** O `index.ts` se registra para redesenhar o modal. */
export function aoMudarAtividade(fn: () => void) {
  atualizar = fn;
}

/** Com o modal aberto, os atalhos de teclado não agem na tela de baixo (`atalhos.ts`). */
export const atividadeAberta = () => !!aberto?.vida.vivo();

function fechar(criada: Record<string, any> | null = null) {
  const f = aberto;
  aberto = null;
  f?.terminar(criada);
  atualizar();
}

function abrir(op: Pick<Formulario, 'qual' | 'titulo' | 'tipos' | 'tipo' | 'quando' | 'hora' | 'contato'>): Promise<Record<string, any> | null> {
  // Uma já aberta fica com o que foi digitado; o pedido novo termina como cancelado. A da conta anterior dá lugar.
  if (atividadeAberta()) return Promise.resolve(null);
  fechar();
  const vida = gesto();
  // O `urbi-seletor-objeto` pede `{ id, id_legivel }`.
  const busca = (rota: string, rotulo: (l: Record<string, any>) => string) => {
    const buscar = buscaDoGesto(vida, rota, rotulo);
    return (termo: string, sinal: AbortSignal) => buscar(termo, sinal).then((l) => l.map((o) => ({ id: o.valor, id_legivel: o.rotulo })));
  };
  const buscar = { contato: busca('/contatos', (c) => c.nome), imovel: busca('/imoveis', (i) => `${i.codigo} · ${i.titulo ?? i.bairro ?? ''}`) };
  return new Promise((terminar) => {
    aberto = { ...op, vida, buscar, oQue: '', dia: '', local: '', imovel: null, erros: {}, falha: null, salvando: false, terminar };
    atualizar();
  });
}

/** Tarefa, Ligação, Reunião e Retorno, na ordem da referência; Mensagem, que já existia, vem depois delas. */
const TIPOS_TAREFA = Object.fromEntries(['tarefa', 'ligacao', 'reuniao', 'retorno', 'mensagem'].map((t) => [t, ROTULO_TIPO_ATIVIDADE[t]]));

/**
 * Abre a Nova tarefa. `naFicha`: o "Agendar" da ficha do cliente, que também marca visita. Devolve a atividade criada,
 * ou `null` se o corretor cancelou, a conta mudou ou outra janela destas já estava aberta.
 */
export function abrirNovaTarefa(op: { contato?: Escolhido | null; naFicha?: boolean } = {}) {
  return abrir({
    qual: 'tarefa',
    titulo: op.naFicha ? 'Agendar' : 'Nova tarefa',
    tipos: op.naFicha ? { ...TIPOS_TAREFA, visita: ROTULO_TIPO_ATIVIDADE.visita } : TIPOS_TAREFA,
    tipo: op.naFicha ? 'ligacao' : 'tarefa',
    quando: passouDasDezoito(new Date(), fusoDaConta()) ? 'amanha' : 'hoje',
    hora: '09:00',
    contato: op.contato ?? null,
  });
}

/** Abre a Nova visita: cliente, imóvel, dia, hora e local. */
export function abrirNovaVisita(op: { contato?: Escolhido | null } = {}) {
  return abrir({ qual: 'visita', titulo: 'Nova visita', tipos: {}, tipo: 'visita', quando: 'escolher', hora: '10:00', contato: op.contato ?? null });
}

/** O instante escolhido, ou `null` com os erros de cada campo anotados. */
function conferir(f: Formulario): Date | null {
  f.erros = {};
  if (f.qual === 'tarefa' && !f.oQue.trim()) f.erros.oQue = 'Escreva o que fazer.';
  if (f.tipo === 'visita' && !f.contato) f.erros.contato = 'Escolha o cliente.';
  const fuso = fusoDaConta();
  let quando: Date | null;
  if (f.quando === 'escolher') {
    if (!f.dia) f.erros.dia = 'Escolha o dia.';
    // Sem hora, 9h, como nos outros formulários do app.
    quando = instanteEscolhido(f.dia, f.hora || '09:00', fuso);
    if (f.dia && !quando) f.erros.hora = 'Confira a hora.';
  } else quando = quandoDaTarefa(f.quando, new Date(), fuso);
  return Object.keys(f.erros).length ? null : quando;
}

async function salvar() {
  const f = aberto;
  if (!f || f.salvando || !f.vida.vivo()) return;
  const quando = conferir(f);
  if (!quando) return atualizar();
  const visita = f.tipo === 'visita';
  const comLocal = visita || f.tipo === 'reuniao';
  f.falha = null;
  f.salvando = true;
  atualizar();
  try {
    const criada = await f.vida.esperar(
      enviar('POST', '/atividades', {
        tipo: f.tipo,
        titulo: f.qual === 'visita' ? 'Visita' : f.oQue.trim(),
        quando: quando.toISOString(),
        local: (comLocal && f.local.trim()) || undefined,
        contato_id: f.contato?.id,
        imovel_id: visita ? f.imovel?.id : undefined,
      }),
    );
    if (aberto !== f) return;
    const para = quandoCurto(quando, new Date(), fusoDaConta());
    urbiVerso.notificar(visita ? `Visita marcada para ${para}.` : `Tarefa criada para ${para}.`, 'sucesso');
    fechar(criada ?? {});
    // Só avisa, sem mexer no endereço nem recriar a tela: quem mostra a atividade relê os próprios dados. Os rascunhos
    // da tela e do Assistente ficam. Marcada pela Nova visita, o corretor vai à ficha do cliente, sem navegar quando
    // ela já está aberta na Lista (`criar.ts`).
    anunciarAtividade(criada);
  } catch (e) {
    if (aberto !== f) return;
    if (f.vida.encerrado(e)) return fechar();
    f.salvando = false;
    f.falha = mensagemDaRecusa(e);
    atualizar();
  }
}

/** Fecha sem salvar; com o envio em voo, espera a resposta. */
const cancelar = () => {
  if (!aberto?.salvando) fechar();
};

const mudar = (campos: Partial<Formulario>) => {
  if (!aberto) return;
  Object.assign(aberto, campos);
  atualizar();
};

/** O texto digitado, sem redesenhar a página a cada tecla: o campo já o mostra. */
const digitar = (campos: Partial<Formulario>) => void (aberto && Object.assign(aberto, campos));

/** Enter num campo de uma linha salva, como nos diálogos da plataforma. */
function aoTeclar(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.isComposing || (e.target as Element).localName !== 'urbi-input') return;
  e.preventDefault();
  void salvar();
}

function seletor(f: Formulario, campo: 'contato' | 'imovel', op: { rotulo: string; placeholder: string; obrigatorio?: boolean }) {
  // Só o cliente é cobrado, e só na visita: trocado o tipo, o erro dele sai.
  return html`<urbi-seletor-objeto rotulo=${op.rotulo} placeholder=${op.placeholder} ?obrigatorio=${!!op.obrigatorio}
    .valor=${f[campo]?.id ?? null} rotulo-valor=${f[campo]?.nome ?? ''} erro=${op.obrigatorio ? (f.erros.contato ?? '') : ''}
    .buscar=${f.buscar[campo]}
    @urbi:seletor-objeto-selecionou=${(e: CustomEvent) => mudar({ [campo]: { id: Number(e.detail.id), nome: String(e.detail.id_legivel ?? '') } })}
    @urbi:seletor-objeto-limpou=${() => mudar({ [campo]: null })}></urbi-seletor-objeto>`;
}

const diaEHora = (f: Formulario) => html`<urbi-grid min="140px" sem-expandir>
  <urbi-input-data label="Dia" obrigatorio valor=${f.dia} erro=${f.erros.dia ?? ''} @urbi:input-data-change=${(e: CustomEvent) => digitar({ dia: e.detail.valor })}></urbi-input-data>
  <urbi-input label="Hora" tipo="time" valor=${f.hora} erro=${f.erros.hora ?? ''} @urbi:input-change=${(e: CustomEvent) => digitar({ hora: e.detail.valor })}></urbi-input>
</urbi-grid>`;

const local = (f: Formulario, rotulo: string, placeholder = '') =>
  html`<urbi-input label=${rotulo} placeholder=${placeholder} valor=${f.local} @urbi:input-change=${(e: CustomEvent) => digitar({ local: e.detail.valor })}></urbi-input>`;

/** O cliente é obrigatório na visita, também na aberta pelo Agendar. */
const cliente = (f: Formulario) =>
  seletor(f, 'contato', { rotulo: f.tipo === 'visita' ? 'Cliente' : 'Cliente (opcional)', placeholder: 'Nome ou telefone', obrigatorio: f.tipo === 'visita' });
const IMOVEL = { rotulo: 'Imóvel (opcional)', placeholder: 'Código, bairro ou título' };
const LOCAL_DA_VISITA = 'Se for diferente do endereço do imóvel';
const QUANDO = [
  { id: 'hoje', rotulo: 'Hoje' },
  { id: 'amanha', rotulo: 'Amanhã' },
  { id: 'escolher', rotulo: 'Escolher o dia e a hora' },
];

function camposDaTarefa(f: Formulario) {
  return html`<urbi-input label="O que fazer" obrigatorio valor=${f.oQue} erro=${f.erros.oQue ?? ''} @urbi:input-change=${(e: CustomEvent) => digitar({ oQue: e.detail.valor })}></urbi-input>
    <urbi-select label="Tipo" valor=${f.tipo} .opcoes=${opcoes(f.tipos)} @urbi:select-change=${(e: CustomEvent) => mudar({ tipo: e.detail.valor })}></urbi-select>
    <urbi-chips-atalho aria-label="Quando" .opcoes=${QUANDO} ativo=${f.quando} @urbi:chip-atalho:click=${(e: CustomEvent) => mudar({ quando: e.detail.id })}></urbi-chips-atalho>
    ${f.quando === 'hoje' && passouDasDezoito(new Date(), fusoDaConta()) ? html`<urbi-prosa papel="dica">Já passa das 18h: fica para amanhã, 9h.</urbi-prosa>` : nothing}
    ${f.quando === 'escolher' ? diaEHora(f) : nothing}
    ${cliente(f)}
    ${f.tipo === 'visita' ? html`${seletor(f, 'imovel', IMOVEL)}${local(f, 'Local (opcional)', LOCAL_DA_VISITA)}` : nothing}
    ${f.tipo === 'reuniao' ? local(f, 'Local') : nothing}`;
}

const camposDaVisita = (f: Formulario) => html`${cliente(f)}
  ${seletor(f, 'imovel', IMOVEL)}
  ${diaEHora(f)}
  ${local(f, 'Local (opcional)', LOCAL_DA_VISITA)}`;

/** O modal aberto, ou nada. Clicar fora não fecha: o que foi digitado se perderia. */
export function modalAtividade(): TemplateResult | typeof nothing {
  if (aberto && !aberto.vida.vivo()) {
    const f = aberto;
    aberto = null;
    f.terminar(null);
  }
  const f = aberto;
  if (!f) return nothing;
  return html`<urbi-modal title=${f.titulo} maxWidth="480px" .closeOnBackdrop=${false} @urbi-modal:close=${cancelar}>
    <urbi-stack @keydown=${aoTeclar}>
      ${f.falha ? html`<urbi-banner variante="erro">${f.falha}</urbi-banner>` : nothing}
      ${f.qual === 'visita' ? camposDaVisita(f) : camposDaTarefa(f)}
      <urbi-linha justificar="fim">
        <urbi-botao variante="fantasma" ?desabilitado=${f.salvando} @click=${cancelar}>Cancelar</urbi-botao>
        <urbi-botao variante="primario" ?carregando=${f.salvando} @click=${() => void salvar()}>${f.tipo === 'visita' ? 'Marcar visita' : 'Salvar tarefa'}</urbi-botao>
      </urbi-linha>
    </urbi-stack>
  </urbi-modal>`;
}
