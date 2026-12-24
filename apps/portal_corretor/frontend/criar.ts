import { html, type TemplateResult } from 'lit';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { gesto } from './apoio.js';
import { contatoDoEndereco } from './enderecos.js';
import { fecharMenu } from './visual.js';
import { contatoEmFoco } from './telas/assistente.js';
import { abrirNegociacao, novaProposta } from './telas/negociacoes.js';
import { abrirNovaTarefa, abrirNovaVisita } from './telas/nova-atividade.js';
import { abrirNovoCliente } from './telas/novo-cliente.js';

declare const urbiVerso: UrbiVersoAPI;

// Menu Criar (spec 11.0.1 e 11.7; rodada 5): Novo cliente · Novo imóvel · Nova tarefa · Nova visita · Nova
// proposta · Nova peça, no cabeçalho de toda tela do corretor. O Novo imóvel abre a tela de 4 passos (`/imoveis/novo`,
// P07); o Novo cliente, a tarefa e a visita abrem uma janela própria; as outras abrem a criação que já existe na tela
// dela, pedida por `?criar=<tipo>` (a tela consome o parâmetro: `pedidoDeCriar`), ou, na tarefa e na visita, a
// janela própria (`telas/nova-atividade.ts`) com o cliente em foco já escolhido. "Nova proposta" também abre um formulário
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
    case 'imovel':
      return '/imoveis/novo';
    case 'post':
      return '/estudio?criar=post';
    case 'cliente':
    case 'proposta':
    case 'tarefa':
    case 'visita':
      return null;
  }
}

/** Nova visita (11.7), com o cliente da ficha aberta já escolhido; marcada, abre a ficha dele, se ela já não é a tela aberta. */
export async function novaVisita() {
  // Um gesto da conta de agora: trocada com a janela aberta ou o envio em voo, nada é enviado nem aberto.
  const vida = gesto();
  const r = await abrirNovaVisita({ contato: contatoEmFoco() });
  if (!r?.id || !r.contato_id || !vida.vivo()) return;
  // A ficha dele já aberta (pela Lista ou pelo Funil) relê os dados pelo aviso da atividade: navegar a recriaria e
  // perderia a aba e o rascunho.
  if (contatoDoEndereco(urbiVerso.subRota(), window.location.search) !== Number(r.contato_id)) urbiVerso.navegarSub(`/clientes/${r.contato_id}`);
}

/** Nova tarefa, com o cliente da ficha aberta já escolhido. O corretor fica na tela em que está. */
export const novaTarefa = () => abrirNovaTarefa({ contato: contatoEmFoco() });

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
  // O Novo cliente é uma janela por cima da tela em que se está (`telas/novo-cliente.ts`).
  else if (opcao === 'cliente') abrirNovoCliente();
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
