import { html, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { buscaDoGesto, formularioEnviar, gesto, juntarDataHora, opcoes, ROTULO_TIPO_ATIVIDADE } from './apoio.js';
import { fecharMenu } from './visual.js';
import { resolverEndereco } from './enderecos.js';
import { contatoEmFoco } from './telas/assistente.js';
import { abrirNegociacao, novaProposta } from './telas/negociacoes.js';

declare const urbiVerso: UrbiVersoAPI;

// Menu Criar (spec 11.0.1 e 11.7; rodada 5): Novo cliente · Novo imóvel · Nova tarefa · Nova visita · Nova
// proposta · Nova peça, no cabeçalho de toda tela do corretor. O Novo imóvel abre a tela de 4 passos (`/imoveis/novo`,
// P07); as outras abrem a criação que já existe na tela
// dela, pedida por `?criar=<tipo>` (a tela consome o parâmetro: `pedidoDeCriar`), ou, na tarefa e na visita, um
// formulário próprio com o cliente em foco já escolhido. "Nova proposta" também abre um formulário
// (cliente, imóvel e a oferta) e depois a negociação em Clientes › Negociações (P15).

/** `post` é a Nova peça: o id segue o endereço `?criar=post`, que a ficha do imóvel e os links antigos usam. */
export type OpcaoCriar = 'cliente' | 'imovel' | 'tarefa' | 'visita' | 'proposta' | 'post';

export const OPCOES_CRIAR: { id: OpcaoCriar; rotulo: string; icone: string }[] = [
  { id: 'cliente', rotulo: 'Novo cliente', icone: 'fa-solid fa-user-plus' },
  { id: 'imovel', rotulo: 'Novo imóvel', icone: 'fa-solid fa-house-medical' },
  { id: 'tarefa', rotulo: 'Nova tarefa', icone: 'fa-solid fa-square-check' },
  { id: 'visita', rotulo: 'Nova visita', icone: 'fa-solid fa-calendar-plus' },
  { id: 'proposta', rotulo: 'Nova proposta', icone: 'fa-solid fa-file-signature' },
  { id: 'post', rotulo: 'Nova peça', icone: 'fa-solid fa-wand-magic-sparkles' },
];

/** Para onde cada opção leva, a partir da sub-rota e da query atuais (`null`: abre o formulário aqui mesmo). */
export function destinoDeCriar(opcao: OpcaoCriar, _sub: string, _busca = ''): string | null {
  switch (opcao) {
    case 'cliente':
      return '/clientes?criar=cliente';
    case 'imovel':
      return '/imoveis/novo';
    case 'post':
      return '/estudio?criar=post';
    case 'proposta':
    case 'tarefa':
    case 'visita':
      return null;
  }
}

/** Nova visita (11.7): cliente, imóvel e horário, com o cliente da ficha aberta já escolhido. */
export async function novaVisita() {
  // Um gesto da conta de agora: trocada com o formulário aberto ou o envio em voo, nada é enviado nem aberto.
  const vida = gesto();
  const foco = contatoEmFoco();
  const r = await formularioEnviar(
    'Nova visita',
    [
      { nome: 'contato_id', tipo: 'busca', rotulo: 'Cliente', obrigatorio: true, valor: foco?.id ?? null, rotuloValor: foco?.nome, placeholder: 'Nome ou telefone', buscar: buscaDoGesto(vida, '/contatos', (c) => c.nome) },
      { nome: 'imovel_id', tipo: 'busca', rotulo: 'Imóvel (opcional)', placeholder: 'Código, bairro ou título', buscar: buscaDoGesto(vida, '/imoveis', (i) => `${i.codigo} · ${i.titulo ?? i.bairro ?? ''}`) },
      { nome: 'dia', tipo: 'data', rotulo: 'Dia', obrigatorio: true },
      { nome: 'hora', tipo: 'texto', rotulo: 'Hora', valor: '10:00' },
      { nome: 'local', tipo: 'texto', rotulo: 'Local (opcional)' },
    ],
    'POST',
    '/atividades',
    (v) => ({ tipo: 'visita', titulo: 'Visita', quando: juntarDataHora(v.dia, v.hora), local: v.local, contato_id: v.contato_id, imovel_id: v.imovel_id ?? undefined }),
    { gesto: vida },
  );
  if (r?.id && r.contato_id && vida.vivo()) urbiVerso.navegarSub(`/clientes/${r.contato_id}`);
}

/** Os tipos da Nova tarefa: os da agenda, sem a visita, que tem a opção própria (com o imóvel). */
const TIPOS_TAREFA = Object.fromEntries(Object.entries(ROTULO_TIPO_ATIVIDADE).filter(([t]) => t !== 'visita'));

/**
 * Nova tarefa (rodada 5): o que fazer, quando e, se houver, com quem; o cliente da ficha aberta já vem escolhido.
 * É o formulário simples; a janela definitiva é da R5-04 (#448). Fica na tela em que o corretor está; no Início,
 * a tela é relida para a tarefa aparecer (nas outras, nada é recriado e os rascunhos ficam).
 */
export async function novaTarefa() {
  const vida = gesto();
  const foco = contatoEmFoco();
  const r = await formularioEnviar(
    'Nova tarefa',
    [
      { nome: 'titulo', tipo: 'texto', rotulo: 'O que fazer', obrigatorio: true },
      { nome: 'tipo', tipo: 'selecao', rotulo: 'Tipo', valor: 'tarefa', opcoes: opcoes(TIPOS_TAREFA) },
      { nome: 'dia', tipo: 'data', rotulo: 'Dia', obrigatorio: true },
      { nome: 'hora', tipo: 'texto', rotulo: 'Hora', valor: '09:00' },
      { nome: 'contato_id', tipo: 'busca', rotulo: 'Cliente (opcional)', valor: foco?.id ?? null, rotuloValor: foco?.nome, placeholder: 'Nome ou telefone', buscar: buscaDoGesto(vida, '/contatos', (c) => c.nome) },
    ],
    'POST',
    '/atividades',
    (v) => ({ tipo: v.tipo || 'tarefa', titulo: v.titulo, quando: juntarDataHora(v.dia, v.hora), contato_id: v.contato_id ?? undefined }),
    { gesto: vida },
  );
  if (!r?.id || !vida.vivo()) return;
  urbiVerso.notificar('Tarefa criada. Ela aparece na Agenda do Início.', 'sucesso');
  // Só o evento, sem empilhar histórico nem mexer no endereço: é ele que acorda o `escutarRota` (overview.md), e o
  // `index.ts` recria e relê o Início na mesma aba.
  if (resolverEndereco(urbiVerso.subRota()).chave === 'hoje') window.dispatchEvent(new PopStateEvent('popstate'));
}

/**
 * Vai para a sub-rota levando a query. `navegarSub` não promete preservá-la; o overview.md diz que `subRota()` deriva a
 * sub-rota do path, sem a query. Com query, monta-se a URL por `urbiVerso.href(sub)` e empilha-se com `pushState`
 * + `PopStateEvent('popstate')`: o doc diz que é isso que `navegarSub` faz e o que acorda o `escutarRota`.
 * Mesmo com o destino igual à tela atual, quem recria a tela é o `index.ts` (`visita++` no `escutarRota`), não o doc.
 */
export function irParaComQuery(destino: string) {
  const i = destino.indexOf('?');
  if (i < 0) return urbiVerso.navegarSub(destino);
  history.pushState(history.state, '', `${urbiVerso.href(destino.slice(0, i))}${destino.slice(i)}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function criar(opcao: OpcaoCriar) {
  const destino = destinoDeCriar(opcao, urbiVerso.subRota(), window.location.search);
  if (destino) irParaComQuery(destino);
  else if (opcao === 'proposta') {
    // A negociação criada é da conta em que o gesto começou: trocada no meio, ela não abre na outra.
    const vida = gesto();
    void novaProposta(contatoEmFoco()).then((n) => n && vida.vivo() && abrirNegociacao(n));
  }
  else if (opcao === 'tarefa') void novaTarefa();
  else void novaVisita();
}

function escolher(ev: Event, opcao: OpcaoCriar) {
  fecharMenu(ev);
  criar(opcao);
}

/** O botão Criar com o menu: o último do cabeçalho (`acoesDoCabecalho`, cabecalho.ts). */
export function menuCriar(): TemplateResult {
  return html`<urbi-dropdown flutuante>
    <urbi-botao slot="trigger" variante="primario" icone="fa-solid fa-plus">Criar</urbi-botao>
    <urbi-stack slot="menu">
      ${OPCOES_CRIAR.map(
        (o) => html`<urbi-dropdown-item icone=${o.icone} @urbi:dropdown-select=${(ev: Event) => escolher(ev, o.id)}>${o.rotulo}</urbi-dropdown-item>`,
      )}
    </urbi-stack>
  </urbi-dropdown>`;
}
