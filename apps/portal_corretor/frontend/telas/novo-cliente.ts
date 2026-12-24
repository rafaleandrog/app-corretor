import { html, nothing, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import type { UrbiVersoAPI } from '@urbiverso/sdk';
import { AVISO_RESTO_CADASTRO, observacoesDoCadastro } from '../../comum/conversa-colada';
import { abriuADuplicata, duplicataDeContato, enviar, gesto, mensagemDaRecusa, ROTULO_PAPEL, type Gesto } from '../apoio.js';
import { anunciarAtividade } from './agenda.js';

declare const urbiVerso: UrbiVersoAPI;

// Novo cliente (rodada 5, R5-15; roteiro § 3.5): um `urbi-modal` curto, montado uma vez pelo `index.ts`, por cima da
// tela em que o corretor está, sem mudar o endereço. Abre pelo Criar (e pela tecla C), por `/clientes?criar=cliente`
// e pelo vazio da Lista. Grava em `POST /contatos`; salvo, a janela mostra quem foi cadastrado com o caminho para a ficha.
//
// A janela é um gesto da conta em que abriu: trocada a conta, ela fecha em silêncio e nada é enviado. Recusado pelo
// servidor, fica aberta com tudo o que foi digitado e a frase do erro. Clicar fora não fecha.

/** Disparado na `window` depois de um cadastro: a Lista, o Funil e a frase de Clientes relêem só os dados. */
export const CLIENTE_CRIADO = 'pc:cliente-criado';

export const OPCOES_ORIGEM_NOVO = [
  { valor: 'indicacao', rotulo: 'Indicação' }, { valor: 'whatsapp', rotulo: 'WhatsApp' },
  { valor: 'instagram', rotulo: 'Instagram' }, { valor: 'portal', rotulo: 'Portal imobiliário' },
  { valor: 'placa', rotulo: 'Placa' }, { valor: 'evento', rotulo: 'Evento' }, { valor: 'outro', rotulo: 'Outro' },
];
const PAPEIS_DO_NOVO = (['comprador', 'proprietario'] as const).map((id) => ({ id, rotulo: ROTULO_PAPEL[id] }));
export const DICA_LGPD = 'Você só guarda o contato de quem sabe disso (LGPD).';

/** O corpo de `POST /contatos`: o que procura e a anotação entram em `observacoes`. */
export function corpoDoNovoCliente(v: Record<string, unknown>): Record<string, unknown> {
  const t = (k: string) => (typeof v[k] === 'string' && (v[k] as string).trim() ? (v[k] as string).trim() : null);
  const { interesse: _i, anotacao: _a, email: _e, ...resto } = v;
  return {
    ...resto,
    ...(t('email') ? { email: t('email') } : {}),
    papeis: t('papeis') ?? 'comprador',
    observacoes: observacoesDoCadastro(t('interesse'), t('anotacao')),
    consentimento: v.consentimento === true,
  };
}

interface Formulario {
  vida: Gesto;
  /** Muda a cada formulário vazio: os campos guardam o que foi digitado, e só recriados eles voltam em branco. */
  serie: number;
  nome: string;
  telefone: string;
  email: string;
  interesse: string;
  anotacao: string;
  origem_canal: string;
  papeis: string;
  consentimento: boolean;
  outro: boolean;
  erros: { nome?: string; telefone?: string };
  falha: string | null;
  salvando: boolean;
  colando: boolean;
  /** Quem acabou de ser cadastrado: com "Criar outro", um aviso no alto; sem, o corpo da janela. */
  salvo: { id: number; nome: string } | null;
  terminou: boolean;
}

let aberto: Formulario | null = null;
let atualizar: () => void = () => {};
let colarConversa: () => Promise<number | null> = async () => null;

/** O `index.ts` se registra para redesenhar a janela. */
export function aoMudarNovoCliente(fn: () => void) {
  atualizar = fn;
}

/** `clientes.ts` entrega o "Colar uma conversa" (o import direto faria um ciclo). */
export function registrarColarConversa(fn: () => Promise<number | null>) {
  colarConversa = fn;
}

/** Com a janela aberta, os atalhos de teclado não agem na tela de baixo (`atalhos.ts`). */
export const novoClienteAberto = () => !!aberto?.vida.vivo();

const vazio = (serie: number) => ({
  serie, nome: '', telefone: '', email: '', interesse: '', anotacao: '', origem_canal: 'indicacao', papeis: 'comprador',
  consentimento: false, erros: {}, falha: null, salvando: false, colando: false,
});

/** Abre a janela. Uma já aberta fica como está, com o que foi digitado. */
export function abrirNovoCliente() {
  if (novoClienteAberto()) return;
  aberto = { ...vazio(1), vida: gesto(), outro: false, salvo: null, terminou: false };
  atualizar();
}

function fechar() {
  aberto = null;
  atualizar();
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

/** O texto digitado, sem redesenhar a cada tecla: o campo já o mostra. */
const digitar = (campos: Partial<Formulario>) => void (aberto && Object.assign(aberto, campos));

/** Lista, Funil, Início, Agenda: quem está aberto relê os dados, sem navegar. */
function anunciarCliente(id: number) {
  window.dispatchEvent(new CustomEvent(CLIENTE_CRIADO, { detail: { id } }));
  anunciarAtividade({ contato_id: id } as Parameters<typeof anunciarAtividade>[0]);
}

function abrirFicha(id: number) {
  fechar();
  urbiVerso.navegarSub(`/clientes/${id}`);
}

async function salvar() {
  const f = aberto;
  if (!f || f.salvando || f.colando || f.terminou || !f.vida.vivo()) return;
  f.erros = {};
  if (!f.nome.trim()) f.erros.nome = 'Escreva o nome.';
  if (!f.telefone.trim()) f.erros.telefone = 'Escreva o WhatsApp ou telefone.';
  if (f.erros.nome || f.erros.telefone) return atualizar();
  f.falha = null;
  // O aviso do anterior sai: o "Abrir a ficha" dele fecharia a janela com este envio em voo.
  f.salvo = null;
  f.salvando = true;
  atualizar();
  const { nome, telefone, email, interesse, anotacao, origem_canal, papeis, consentimento } = f;
  try {
    const criado = await f.vida.esperar(
      enviar('POST', '/contatos', corpoDoNovoCliente({ nome, telefone, email, interesse, anotacao, origem_canal, papeis, consentimento })),
    );
    if (aberto !== f) return;
    const salvo = { id: Number(criado?.id), nome: nome.trim() };
    if (f.outro) Object.assign(f, vazio(f.serie + 1), { salvo });
    else Object.assign(f, { salvando: false, terminou: true, salvo });
    atualizar();
    if (salvo.id) anunciarCliente(salvo.id);
  } catch (e) {
    if (aberto !== f) return;
    if (f.vida.encerrado(e)) return fechar();
    const r = await abriuADuplicata(f.vida, e, duplicataDeContato(abrirFicha));
    if (r === 'conta_trocada') return fechar();
    if (r === 'abriu' || aberto !== f) return;
    f.salvando = false;
    f.falha = mensagemDaRecusa(e);
    atualizar();
  }
}

/** Colar uma conversa: os diálogos abrem por cima da janela, que guarda o que já foi digitado. */
async function colar() {
  const f = aberto;
  if (!f || f.salvando || f.colando || !f.vida.vivo()) return;
  mudar({ colando: true });
  const id = await colarConversa().catch(() => null);
  if (!f.vida.vivo()) return;
  if (id) anunciarCliente(id);
  if (aberto !== f) {
    // A janela que pediu já fechou: o cadastro confirmado tem o retorno dele, sem navegar.
    if (id) urbiVerso.notificar(quemFoiSalvo({ nome: '' }), 'sucesso');
    return;
  }
  mudar(id ? { colando: false, terminou: true, salvo: { id, nome: '' } } : { colando: false });
}

/** Enter num campo de uma linha salva, como nos diálogos da plataforma. */
function aoTeclar(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.isComposing || (e.target as Element).localName !== 'urbi-input') return;
  e.preventDefault();
  void salvar();
}

type Campo = 'nome' | 'telefone' | 'email' | 'interesse';

function campos(f: Formulario): TemplateResult {
  const texto = (campo: Campo, label: string, op: { obrigatorio?: boolean; tipo?: string; placeholder?: string } = {}) =>
    html`<urbi-input label=${label} tipo=${op.tipo ?? 'text'} placeholder=${op.placeholder ?? ''} ?obrigatorio=${!!op.obrigatorio}
      valor=${f[campo]} erro=${f.erros[campo as 'nome' | 'telefone'] ?? ''} @urbi:input-change=${(e: CustomEvent) => digitar({ [campo]: e.detail.valor })}></urbi-input>`;
  return html`${texto('nome', 'Nome', { obrigatorio: true })}
    <urbi-grid min="180px" sem-expandir>
      ${texto('telefone', 'WhatsApp ou telefone', { obrigatorio: true, tipo: 'tel', placeholder: '(61) 99999-9999' })}
      ${texto('email', 'E-mail', { tipo: 'email', placeholder: 'nome@exemplo.com' })}
    </urbi-grid>
    ${texto('interesse', 'O que procura (opcional)', { placeholder: 'Ex.: casa de 4 quartos no Jardim Botânico' })}
    <urbi-textarea label="Anotação (opcional)" rows="2" valor=${f.anotacao} @urbi:input-change=${(e: CustomEvent) => digitar({ anotacao: e.detail.valor })}></urbi-textarea>
    <urbi-select label="Como chegou" valor=${f.origem_canal} .opcoes=${OPCOES_ORIGEM_NOVO}
      @urbi:select-change=${(e: CustomEvent) => digitar({ origem_canal: e.detail.valor })}></urbi-select>
    <urbi-chips-atalho aria-label="Papel" .opcoes=${PAPEIS_DO_NOVO} .ativo=${live(f.papeis)}
      @urbi:chip-atalho:click=${(e: CustomEvent) => mudar({ papeis: e.detail.id })}></urbi-chips-atalho>
    <urbi-checkbox label="A pessoa aceitou receber mensagens" .marcado=${live(f.consentimento)}
      @urbi:checkbox-change=${(e: CustomEvent) => digitar({ consentimento: e.detail.marcado === true })}></urbi-checkbox>
    <urbi-prosa papel="dica">${DICA_LGPD}</urbi-prosa>
    <urbi-linha justificar="entre" alinhar="centro" quebrar>
      <urbi-checkbox label="Criar outro em seguida" .marcado=${live(f.outro)}
        @urbi:checkbox-change=${(e: CustomEvent) => digitar({ outro: e.detail.marcado === true })}></urbi-checkbox>
      <urbi-linha justificar="fim">
        <urbi-botao variante="fantasma" ?desabilitado=${f.salvando} @click=${cancelar}>Cancelar</urbi-botao>
        <urbi-botao variante="primario" ?carregando=${f.salvando} ?desabilitado=${f.colando} @click=${() => void salvar()}>Salvar cliente</urbi-botao>
      </urbi-linha>
    </urbi-linha>
    <urbi-botao variante="texto" icone="fa-solid fa-paste" ?carregando=${f.colando} ?desabilitado=${f.salvando}
      @click=${() => void colar()}>Colar uma conversa e deixar o Mensageiro cadastrar</urbi-botao>
    <urbi-prosa papel="dica">${f.colando ? 'O Mensageiro está lendo a conversa…' : AVISO_RESTO_CADASTRO}</urbi-prosa>`;
}

const quemFoiSalvo = (s: { nome: string }) => (s.nome ? `${s.nome}: cadastro salvo.` : 'Cadastro salvo.');

/** A janela aberta, ou nada. */
export function modalNovoCliente(): TemplateResult | typeof nothing {
  if (aberto && !aberto.vida.vivo()) aberto = null;
  const f = aberto;
  if (!f) return nothing;
  const salvo = f.salvo;
  return html`<urbi-modal title="Novo cliente" maxWidth="560px" .closeOnBackdrop=${false} @urbi-modal:close=${cancelar}>
    ${f.terminou && salvo
      ? html`<urbi-stack>
          <urbi-banner variante="sucesso">${quemFoiSalvo(salvo)}</urbi-banner>
          <urbi-linha justificar="fim">
            <urbi-botao variante="secundario" icone="fa-solid fa-address-card" @click=${() => abrirFicha(salvo.id)}>Abrir a ficha</urbi-botao>
            <urbi-botao variante="primario" @click=${fechar}>Fechar</urbi-botao>
          </urbi-linha>
        </urbi-stack>`
      : html`<urbi-stack @keydown=${aoTeclar}>
          ${salvo
            ? html`<urbi-banner variante="sucesso">${quemFoiSalvo(salvo)}</urbi-banner>
                <urbi-botao variante="texto" icone="fa-solid fa-address-card" @click=${() => abrirFicha(salvo.id)}>Abrir a ficha</urbi-botao>`
            : nothing}
          ${f.falha ? html`<urbi-banner variante="erro">${f.falha}</urbi-banner>` : nothing}
          ${keyed(f.serie, html`<urbi-stack>${campos(f)}</urbi-stack>`)}
        </urbi-stack>`}
  </urbi-modal>`;
}
