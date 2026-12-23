// Rodada 5 — Clientes (aba Lista). Destino: frontend/telas/clientes.ts.
import { html } from 'lit';
import { pagina, abas, filtros, mais, linha, lista, celular, CLIENTES, COR_TEMPERATURA } from './_comum.js';

export const ABAS_CLIENTES = ['Lista', 'Funil', 'Negociações'];
export const ACOES_CLIENTES = () => mais([
  { rotulo: 'Importar clientes', icone: 'fa-solid fa-file-import' },
  { rotulo: 'Exportar a lista', icone: 'fa-solid fa-file-export' },
], 'Mais ações de Clientes');

const prazo = (q) => html`<urbi-prosa papel=${q === 'atrasado' ? 'alerta' : 'fraco'} inline>${q}</urbi-prosa>`;

/** As cinco colunas da lista (eram sete): quem é, em que etapa está, o que procura, o que fazer agora e há quanto tempo não se falam. */
export const COLUNAS_CLIENTES = [
  { id: 'nome', label: 'Cliente', render: (c) => html`<urbi-linha alinhar="centro"><urbi-avatar nome=${c.nome} tamanho="32"></urbi-avatar><urbi-stack><urbi-prosa>${c.nome}</urbi-prosa><urbi-prosa papel="fraco">${c.origem}</urbi-prosa></urbi-stack></urbi-linha>` },
  { id: 'etapa', label: 'Etapa', render: (c) => html`<urbi-linha alinhar="centro"><urbi-prosa inline>${c.etapa}</urbi-prosa><urbi-badge cor=${COR_TEMPERATURA[c.temperatura]}>${c.temperatura}</urbi-badge></urbi-linha>` },
  { id: 'procura', label: 'O que procura', render: (c) => html`<urbi-prosa papel="secundario">${c.procura}</urbi-prosa>` },
  { id: 'passo', label: 'Próximo passo', render: (c) => html`<urbi-stack><urbi-prosa>${c.passo}</urbi-prosa>${prazo(c.quando)}</urbi-stack>` },
  { id: 'ultimo', label: 'Último contato', alinhamento: 'direita', render: (c) => html`<urbi-prosa papel="fraco">${c.ultimo}</urbi-prosa>` },
];

/** No celular a lista é uma `urbi-lista` de duas linhas por cliente (a tabela empilhada fica longa demais). */
const linhaCliente = (c) => linha({
  inicio: html`<urbi-avatar nome=${c.nome} tamanho="32"></urbi-avatar>`,
  titulo: c.nome, apoio: `${c.etapa} · ${c.passo}`,
  fim: html`${prazo(c.quando)}<urbi-badge cor=${COR_TEMPERATURA[c.temperatura]}>${c.temperatura}</urbi-badge>`,
});

function listaClientes() {
  return html`<urbi-hospedeiro slot="Lista" expandir>
    ${filtros({ busca: 'Buscar por nome, telefone ou imóvel', opcoes: ['Todos', 'Novos', 'Sem contato', 'Quentes', 'Retorno vencido'], ativo: 'Todos' })}
    ${celular()
      ? lista(CLIENTES.map(linhaCliente), { clicavel: true })
      : html`<urbi-tabela .colunas=${COLUNAS_CLIENTES} .linhas=${CLIENTES} clicavel></urbi-tabela>`}
  </urbi-hospedeiro>`;
}

export const telas = [
  { id: 'Clientes', titulo: 'Clientes · Lista', grupo: 'Clientes', arquivo: 'clientes.js',
    render: (ctx) => pagina({ titulo: 'Clientes', subtitulo: '6 clientes. 1 com retorno vencido.', acoes: ACOES_CLIENTES(), corpo: abas(ABAS_CLIENTES, 'Lista', listaClientes()) }) },
];
