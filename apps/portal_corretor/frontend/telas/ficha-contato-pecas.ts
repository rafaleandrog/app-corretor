import { html, nothing } from 'lit';
import { diaCivil, diaDaSemana, horaNoFuso, somarDias } from '../../comum/fuso';
import { ROTULO_AGENTE } from '../../comum/para-voce';
import { fecharMenu, noCelular, type Acao } from '../apoio.js';

// Peças da ficha do cliente (rodada 5, #458): a linha padrão, os pares e o rodapé dos cartões
// (`specs/telas/rodada5/REGRAS.md` §§ 5 e 6), e as regras puras da aba Atividade (quem fez, tipo e dia).
// Só primitivos `urbi-*`.

type Linha = Record<string, any>;

// ---------- Desenho ----------

/** Ícone de linha para o que não é pessoa (imóvel, visita, documento, link). */
export const icone = (i: string, tamanho = '32') => html`<urbi-avatar nome="" icone=${i} tamanho=${tamanho}></urbi-avatar>`;
export const miniatura = () => icone('fa-solid fa-house', '40');

/** Linha padrão: quem ou o quê, o texto em duas alturas e, à direita, o selo e a ação. No celular, o fim desce. */
export function linha(p: { inicio?: unknown; titulo: string; apoio?: string; alerta?: boolean; fim?: unknown }) {
  const texto = html`<urbi-linha alinhar="centro" expandir>
    ${p.inicio ?? nothing}
    <urbi-stack expandir>
      <urbi-prosa>${p.titulo}</urbi-prosa>
      ${p.apoio ? html`<urbi-prosa papel=${p.alerta ? 'alerta' : 'secundario'}>${p.apoio}</urbi-prosa>` : nothing}
    </urbi-stack>
  </urbi-linha>`;
  if (!p.fim || p.fim === nothing) return texto;
  return noCelular()
    ? html`<urbi-stack>${texto}<urbi-linha alinhar="centro" justificar="fim" quebrar>${p.fim}</urbi-linha></urbi-stack>`
    : html`<urbi-linha justificar="entre" alinhar="centro">${texto}<urbi-linha alinhar="centro">${p.fim}</urbi-linha></urbi-linha>`;
}

/** A lista de um cartão. A função nasce a cada desenho, para a linha acompanhar o estado (um botão carregando). */
export const lista = <T>(itens: T[], render: (item: T) => unknown) =>
  html`<urbi-lista separador .itens=${itens} .render_item=${(item: T) => render(item)}></urbi-lista>`;

export const par = (rotulo: string, valor: unknown) => html`<urbi-stack><urbi-prosa papel="dica">${rotulo}</urbi-prosa><urbi-prosa>${valor}</urbi-prosa></urbi-stack>`;
/** Pares rótulo e valor lado a lado (uma coluna no celular). */
export const pares = (itens: [string, unknown][]) => html`<urbi-grid min="180px" sem-expandir>${itens.map(([r, v]) => par(r, v))}</urbi-grid>`;

/** O rodapé do cartão, à direita: "Ver toda a atividade", "Nova seleção". */
export const rodape = (rotulo: string, aoEscolher: () => void, carregando = false) =>
  html`<urbi-linha justificar="fim"><urbi-botao variante="texto" ?carregando=${carregando} @click=${aoEscolher}>${rotulo}</urbi-botao></urbi-linha>`;

/** O menu ⋯ de um cartão ou de uma linha. */
export const menu = (rotulo: string, itens: Acao[]) =>
  itens.length
    ? html`<urbi-dropdown flutuante>
        <urbi-botao slot="trigger" variante="fantasma" icone="fa-solid fa-ellipsis" ariaLabel=${rotulo} title=${rotulo}></urbi-botao>
        <urbi-stack slot="menu">${itens.map(
          (a) => html`<urbi-dropdown-item icone=${a.icone ?? nothing} ?perigo=${!!a.perigo}
            @urbi:dropdown-select=${(ev: Event) => (fecharMenu(ev), a.aoEscolher?.())}>${a.rotulo}</urbi-dropdown-item>`,
        )}</urbi-stack>
      </urbi-dropdown>`
    : nothing;

/** Enter num `urbi-input` de uma linha (o Enter que só fecha a composição do teclado não conta). */
export const noEnter = (fn: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  fn();
};

// ---------- Datas, no fuso da conta ----------

const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "5 de dezembro"; com outro ano, "5 de dezembro de 2025". */
export function diaPorExtenso(iso: string | null | undefined, fuso?: string, agora: Date = new Date()): string {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '';
  const [ano, mes, dia] = diaCivil(iso, fuso).split('-').map(Number);
  return `${dia} de ${MESES[mes - 1]}${ano === Number(diaCivil(agora, fuso).slice(0, 4)) ? '' : ` de ${ano}`}`;
}

/** "Hoje", "Ontem" ou "Segunda, 21 de dezembro". */
export function tituloDoDia(iso: string, fuso?: string, agora: Date = new Date()): string {
  const dia = diaCivil(iso, fuso);
  const hoje = diaCivil(agora, fuso);
  if (dia === hoje) return 'Hoje';
  if (dia === somarDias(hoje, -1)) return 'Ontem';
  return `${SEMANA[diaDaSemana(dia)]}, ${diaPorExtenso(iso, fuso, agora)}`;
}

/** "10h", "10h30". */
export function hora(iso: string, fuso?: string): string {
  const [h, m] = horaNoFuso(iso, fuso).split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
}

// ---------- Aba Atividade ----------

/** "chegou pelo Instagram": o canal de origem dentro da frase do cabeçalho. */
export const CHEGOU: Record<string, string> = {
  pagina: 'pela sua página', whatsapp: 'pelo WhatsApp', instagram: 'pelo Instagram', facebook: 'pelo Facebook', tiktok: 'pelo TikTok',
  youtube: 'pelo YouTube', portal: 'por um portal imobiliário', indicacao: 'por indicação', rede: 'pela sua rede', incorporadora: 'pela incorporadora',
  placa: 'pela placa', evento: 'num evento', importacao: 'pela importação',
};

export const FILTROS_ATIVIDADE = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'mensagens', rotulo: 'Mensagens' },
  { id: 'visitas', rotulo: 'Visitas' },
  { id: 'propostas', rotulo: 'Propostas' },
  { id: 'anotacoes', rotulo: 'Anotações' },
] as const;
export type FiltroAtividade = (typeof FILTROS_ATIVIDADE)[number]['id'];

/** Em que filtro o registro entra, pelo `tipo` gravado; `null`: só aparece em Tudo. `atividades`: para saber se a atividade é visita. */
export function grupoDoRegistro(l: Linha, atividades: Linha[] = []): Exclude<FiltroAtividade, 'tudo'> | null {
  const tipo = String(l.tipo ?? '');
  if (tipo === 'contato.nota') return 'anotacoes';
  if (tipo.startsWith('visita.') || tipo === 'portal.remarcar') return 'visitas';
  if (tipo.includes('proposta')) return 'propostas';
  if (tipo.startsWith('atividade.')) {
    const a = l.alvo_tipo === 'atividade' ? atividades.find((x) => Number(x.id) === Number(l.alvo_id)) : null;
    return a?.tipo === 'visita' ? 'visitas' : a?.tipo === 'mensagem' ? 'mensagens' : null;
  }
  if (tipo.startsWith('envio.') || tipo.startsWith('selecao.') || tipo === 'portal.mensagem' || tipo === 'lead.recebido' || tipo === 'abordagem.feita') return 'mensagens';
  return null;
}

/** O que o próprio cliente fez: chega ao app como registro do sistema. */
const DO_CLIENTE = new Set(['lead.recebido', 'envio.aberto', 'selecao.reacao', 'portal.mensagem', 'portal.tarefa_feita', 'portal.proposta_nova', 'portal.proposta_aceite', 'portal.remarcar']);

const ICONE_AGENTE: Record<string, string> = {
  porteiro: 'fa-solid fa-door-open',
  mensageiro: 'fa-solid fa-paper-plane',
  negociador: 'fa-solid fa-handshake',
};

export interface Autor {
  nome: string;
  /** Sem ícone: a pessoa, com as iniciais. */
  icone: string | null;
}

/**
 * Quem fez, só com o que a rota devolve. O Porteiro grava o registro dele como `sistema` (só o Mensageiro vai no
 * `autor_papel`). Na tarefa, `criada_por_agente` não diz qual agente, então fica "Agente". `eu`: o usuário aberto,
 * para "Você".
 */
export function quemFez(l: Linha, ctx: { cliente: string; eu?: number | null; atividades?: Linha[] }): Autor {
  const gravado = String(l.autor_papel ?? '').replace(/_ia$/, '');
  const papel = l.tipo === 'agente.registro' && gravado === 'sistema' ? 'porteiro' : gravado;
  // O formulário é anônimo: com outro nome, o pedido não é da pessoa do cadastro (D-129).
  if (l.tipo === 'lead.recebido' && l.dados?.nome_diverge) {
    return l.dados.nome_enviado ? { nome: String(l.dados.nome_enviado).slice(0, 80), icone: null } : { nome: 'Formulário da página', icone: 'fa-solid fa-file-lines' };
  }
  if (ICONE_AGENTE[papel]) return { nome: ROTULO_AGENTE[papel], icone: ICONE_AGENTE[papel] };
  if (l.alvo_tipo === 'atividade' && ctx.atividades?.some((a) => Number(a.id) === Number(l.alvo_id) && a.criada_por_agente) && papel !== 'corretor') {
    return { nome: 'Agente', icone: 'fa-solid fa-robot' };
  }
  if (DO_CLIENTE.has(String(l.tipo))) return { nome: ctx.cliente, icone: null };
  if (papel && papel !== 'sistema') {
    const outro = l.autor_id && ctx.eu && Number(l.autor_id) !== ctx.eu ? l.autor_nome : null;
    return outro ? { nome: String(outro), icone: null } : { nome: 'Você', icone: 'fa-solid fa-user' };
  }
  return { nome: 'App', icone: 'fa-solid fa-clock-rotate-left' };
}

/** Os registros por dia, na ordem em que vieram (do mais novo para o mais antigo). */
export function porDia(registros: Linha[], fuso?: string): { dia: string; itens: Linha[] }[] {
  const dias: { dia: string; itens: Linha[] }[] = [];
  for (const l of registros) {
    const dia = diaCivil(l.ocorrido_em, fuso);
    const ultimo = dias.at(-1);
    if (ultimo?.dia === dia) ultimo.itens.push(l);
    else dias.push({ dia, itens: [l] });
  }
  return dias;
}

/**
 * O texto do registro: o longo mora em `dados.texto` (#233). No pedido de remarcar, `dados.texto` é só a frase do cliente
 * e o resumo diz qual visita, com a frase cortada: fica o começo do resumo com a frase inteira.
 */
export function textoDoRegistro(l: Linha): string {
  const resumo = String(l.resumo ?? '');
  const texto = typeof l.dados?.texto === 'string' ? l.dados.texto : '';
  if (!texto) return resumo;
  if (l.tipo !== 'portal.remarcar') return texto;
  // O dia sai como "05/12/2026, 10:00": o primeiro ": " é o que separa a frase.
  const fim = resumo.indexOf(': ');
  return fim < 0 ? resumo : resumo.slice(0, fim + 2) + texto;
}

/** Uma linha da atividade: o ícone de quem fez, o que aconteceu, quem e quando. */
export function linhaDaAtividade(l: Linha, autor: Autor, quando: string) {
  return linha({
    inicio: html`<urbi-avatar nome=${autor.icone ? '' : autor.nome} icone=${autor.icone ?? nothing} tamanho="32"></urbi-avatar>`,
    titulo: textoDoRegistro(l),
    apoio: `${autor.nome} · ${quando}`,
  });
}

/** "Casa 4 quartos": o começo do que procura, para a célula da faixa. */
export function procuraCurta(perfil: unknown, chips: string[]): string {
  const p = (perfil && typeof perfil === 'object' && !Array.isArray(perfil) ? perfil : {}) as Linha;
  const tipo = (Array.isArray(p.tipos) ? p.tipos : typeof p.tipos === 'string' ? p.tipos.split(',') : []).map((t: unknown) => String(t).trim()).find(Boolean) as string | undefined;
  const quartos = typeof p.quartos === 'number' && p.quartos > 0 ? `${p.quartos} quarto${p.quartos > 1 ? 's' : ''}` : '';
  const curto = [tipo ? tipo.charAt(0).toUpperCase() + tipo.slice(1).replace(/_/g, ' ') : '', quartos].filter(Boolean).join(' ');
  return curto || chips[0] || '—';
}
