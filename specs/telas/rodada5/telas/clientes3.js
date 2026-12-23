// Rodada 5 — Importar clientes (página própria, com Voltar). Destino: frontend/telas/importar.ts.
import { html } from 'lit';
import { pagina, duas, linha, lista, celular } from './_comum.js';

/** Escolha única curta (de onde vêm; o que fazer com o repetido): os atalhos e, embaixo, a explicação da opção ativa. */
const escolha = (opcoes, ativo, explicacao) => html`
  <urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>
  <urbi-prosa papel="secundario">${explicacao}</urbi-prosa>`;

/** Os campos do app e a coluna da planilha ligada a cada um (vazio = "Não importar"). */
const COLUNAS_DO_ARQUIVO = ['Nome completo', 'Celular', 'E-mail', 'Cidade', 'Anotações'].map((c) => ({ valor: c, rotulo: c }));
const CAMPOS = [['Nome', 'Nome completo'], ['Telefone', 'Celular'], ['E-mail', 'E-mail'], ['Papel', ''], ['Observações', 'Anotações']];

/** As cinco primeiras linhas, já com o que vai acontecer com cada uma (a simulação de `POST /contatos/importar`). */
const PREVIA = [
  { nome: 'Beatriz Nunes', telefone: '(61) 99999-0201', email: 'beatriz.nunes@exemplo.com', nota: 'Procura apartamento no Sudoeste', acontece: 'Novo', cor: 'sucesso' },
  { nome: 'Diego Martins', telefone: '(61) 99999-0202', email: 'diego.martins@exemplo.com', nota: 'Quer vender a casa do Lago Norte', acontece: 'Novo', cor: 'sucesso' },
  { nome: 'Carlos Menezes', telefone: '(61) 99999-0103', email: 'carlos.menezes@exemplo.com', nota: 'Indicado pela Beatriz', acontece: 'Já existe: completa', cor: 'info' },
  { nome: 'Helena Castro', telefone: '(61) 99999-0204', email: 'Sem e-mail', nota: 'Visitou o plantão em novembro', acontece: 'Novo', cor: 'sucesso' },
  { nome: 'Paulo Andrade', telefone: '(61) 99999-0205', email: 'paulo.andrade@exemplo.com', nota: 'Sem observação', acontece: 'Novo', cor: 'sucesso' },
];
const selo = (p) => html`<urbi-badge cor=${p.cor}>${p.acontece}</urbi-badge>`;
const COLUNAS_PREVIA = [
  { id: 'contato', label: 'Contato', render: (p) => html`<urbi-linha alinhar="centro"><urbi-avatar nome=${p.nome} tamanho="32"></urbi-avatar><urbi-stack><urbi-prosa>${p.nome}</urbi-prosa><urbi-prosa papel="fraco">${p.email}</urbi-prosa></urbi-stack></urbi-linha>` },
  { id: 'telefone', label: 'Telefone', render: (p) => html`<urbi-prosa papel="secundario">${p.telefone}</urbi-prosa>` },
  { id: 'nota', label: 'Observações', render: (p) => html`<urbi-prosa papel="secundario">${p.nota}</urbi-prosa>` },
  { id: 'acontece', label: 'O que acontece', render: selo },
];

/** A coluna principal: de onde vêm, o arquivo, as colunas e a prévia, nesta ordem (a mesma do preenchimento). */
const principal = () => html`
  <urbi-card titulo="De onde vêm" icone="fa-solid fa-right-to-bracket">
    ${escolha(['Planilha ou CSV', 'Contatos do celular'], 'Planilha ou CSV', 'Planilha em CSV, com cabeçalho. No Excel: Salvar como › CSV. Até 2.000 linhas por vez.')}
  </urbi-card>
  <urbi-card titulo="Arquivo" icone="fa-solid fa-file-arrow-up">
    <urbi-seletor-arquivo drop texto="Trocar o arquivo" accept=".csv,text/csv" dica="Arquivo CSV com cabeçalho."></urbi-seletor-arquivo>
    ${linha({ inicio: html`<urbi-avatar nome="" icone="fa-solid fa-file-csv" tamanho="32"></urbi-avatar>`, titulo: 'clientes-dezembro.csv', apoio: '42 linhas · 5 colunas' })}
  </urbi-card>
  <urbi-card titulo="Colunas" icone="fa-solid fa-table-columns">
    <urbi-prosa papel="secundario">O app ligou as colunas da planilha aos campos. Confira e troque o que precisar.</urbi-prosa>
    <urbi-grid min="180px" sem-expandir>
      ${CAMPOS.map(([campo, coluna]) => html`<urbi-select label=${campo} valor=${coluna} placeholder="Não importar" .opcoes=${COLUNAS_DO_ARQUIVO}></urbi-select>`)}
    </urbi-grid>
  </urbi-card>
  <urbi-card titulo="Prévia" icone="fa-regular fa-eye">
    <urbi-prosa papel="secundario">As 5 primeiras de 42 linhas, já com o que acontece com cada uma.</urbi-prosa>
    ${celular()
      ? lista(PREVIA.map((p) => linha({ inicio: html`<urbi-avatar nome=${p.nome} tamanho="32"></urbi-avatar>`, titulo: p.nome, apoio: p.telefone, fim: selo(p) })))
      : html`<urbi-tabela .colunas=${COLUNAS_PREVIA} .linhas=${PREVIA}></urbi-tabela>`}
  </urbi-card>`;

/** A lateral: a regra do repetido, o aviso do consentimento e a única ação principal da página. */
const lateral = () => html`
  <urbi-card titulo="Se o contato já existir" icone="fa-solid fa-people-arrows">
    ${escolha(['Pular', 'Completar', 'Substituir'], 'Completar', 'Completar: preenche só os campos vazios do contato que já existe. Vale o mesmo telefone ou, sem telefone, o mesmo e-mail.')}
  </urbi-card>
  <urbi-card titulo="Depois de importar" icone="fa-solid fa-user-shield">
    <urbi-prosa papel="secundario">Quem entra por importação fica sem consentimento registrado. Confirme com cada pessoa antes de mandar mensagens e registre na ficha dela (LGPD).</urbi-prosa>
  </urbi-card>
  <urbi-stack>
    <urbi-prosa papel="secundario">39 contatos novos e 3 que já existem.</urbi-prosa>
    <urbi-botao variante="primario" bloco icone="fa-solid fa-file-import">Importar 42 contatos</urbi-botao>
  </urbi-stack>`;

export const telas = [
  { id: 'Importar', titulo: 'Importar clientes', grupo: 'Clientes', arquivo: 'clientes3.js',
    render: (ctx) => pagina({ titulo: 'Importar clientes', subtitulo: 'clientes-dezembro.csv: 42 contatos prontos para importar.', voltar: 'Clientes',
      corpo: duas({ esquerda: principal(), direita: lateral() }) }) },
];
