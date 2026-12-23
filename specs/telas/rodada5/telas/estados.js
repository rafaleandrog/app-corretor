// Rodada 5 — os estados de uma tela (roteiro § 10, REGRAS § 9), desenhados sobre Clientes · Lista.
// Destino no app: frontend/estados.ts (`estadoTela`) e frontend/telas/clientes.ts.
import { html } from 'lit';
import { pagina, abas, filtros } from './_comum.js';
import { ABAS_CLIENTES, ACOES_CLIENTES } from './clientes.js';

/** A fileira de filtros da Lista (a mesma de clientes.js): fica na tela enquanto carrega, para nada pular quando os dados chegam. */
const filtrosClientes = () => filtros({ busca: 'Buscar por nome, telefone ou imóvel', opcoes: ['Todos', 'Novos', 'Sem contato', 'Quentes', 'Retorno vencido'], ativo: 'Todos' });

/** Clientes com o cabeçalho e as abas de sempre; só o conteúdo da aba Lista muda com o estado. */
const clientes = (subtitulo, conteudo) => pagina({ titulo: 'Clientes', subtitulo, acoes: ACOES_CLIENTES(),
  corpo: abas(ABAS_CLIENTES, 'Lista', html`<urbi-hospedeiro slot="Lista" expandir>${conteudo}</urbi-hospedeiro>`) });

/** Carregando: o indicador no lugar da tabela; a frase de estado do cabeçalho só aparece quando os dados chegam. */
const carregando = () => clientes('', html`${filtrosClientes()}<urbi-loading mensagem="Carregando clientes…"></urbi-loading>`);

/** Vazio (conta sem nenhum cliente): o que aparece ali, uma dica e duas ações; sem filtros, porque não há o que filtrar. */
const vazio = () => clientes('Nenhum cliente ainda.', html`<urbi-stack>
  <urbi-estado-vazio icone="fa-regular fa-address-book" mensagem="Seus clientes aparecem aqui" submensagem="Cadastre o primeiro ou traga a sua planilha."></urbi-estado-vazio>
  <urbi-linha justificar="centro" quebrar>
    <urbi-botao variante="primario" icone="fa-solid fa-user-plus">Novo cliente</urbi-botao>
    <urbi-botao variante="secundario" icone="fa-solid fa-file-import">Importar clientes</urbi-botao>
  </urbi-linha>
</urbi-stack>`);

/** Erro: a faixa no topo do conteúdo, com o que aconteceu em uma frase e "Tentar de novo". */
const erro = () => clientes('', html`<urbi-banner variante="erro">
  Não foi possível carregar os clientes agora.
  <urbi-botao slot="acao" pequeno variante="secundario">Tentar de novo</urbi-botao>
</urbi-banner>`);

/** Telas sem sobreposição: a captura é só a área do app, até o fim do conteúdo. */
const tela = (id, titulo, render) => ({ id, titulo, grupo: 'Estados', arquivo: 'estados.js', render });

export const telas = [
  tela('Estado-carregando', 'Estado · carregando', carregando),
  tela('Estado-vazio', 'Estado · vazio', vazio),
  tela('Estado-erro', 'Estado · erro', erro),
];
