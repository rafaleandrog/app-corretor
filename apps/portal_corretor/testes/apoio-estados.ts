import { html, nothing, type TemplateResult } from 'lit';
import { acoesDoCabecalho } from '../frontend/cabecalho';
import { estadoCarregando, estadoErro, estadoVazio } from '../frontend/estados';
import { filtros } from '../frontend/visual';

// A tela de exemplo dos estados (rodada 5, R5-05): as referências `R5-Estado-*`, montadas sobre Clientes · Lista
// com as peças do app. Não é tela do app: serve ao teste de Chromium e à conferência visual
// (`scripts/conferencia-visual/tela-de-estados.ts`). Nada aqui é teste.

export type EstadoDeExemplo = 'carregando' | 'vazio' | 'erro';

const FRASE: Record<EstadoDeExemplo, string> = { carregando: '', vazio: 'Nenhum cliente ainda.', erro: '' };

/** A fileira da Lista no roteiro § 3.1; fica na tela enquanto carrega, para nada pular quando os dados chegam. */
export const filtrosDeExemplo = (aoMudar: (m: Record<string, string>) => void) =>
  filtros({
    busca: { dica: 'Buscar por nome, telefone ou imóvel' },
    chave: 'pronto',
    opcoes: [
      { id: 'todos', rotulo: 'Todos', valor: '' },
      { id: 'novos', rotulo: 'Novos' },
      { id: 'sem_contato', rotulo: 'Sem contato' },
      { id: 'quentes', rotulo: 'Quentes' },
      { id: 'retorno_vencido', rotulo: 'Retorno vencido' },
    ],
    mais: {
      campos: [
        { nome: 'temperatura', tipo: 'selecao', rotulo: 'Temperatura', placeholder: 'Todas', opcoes: [{ valor: 'quente', rotulo: 'Quente' }] },
        { nome: 'origem', tipo: 'selecao', rotulo: 'Origem', placeholder: 'Todas', opcoes: [{ valor: 'pagina', rotulo: 'Minha página' }] },
      ],
    },
    aoMudar,
  });

export function telaDeExemplo(estado: EstadoDeExemplo, { aoMudar = () => {}, aoTentar = () => {} }: { aoMudar?: (m: Record<string, string>) => void; aoTentar?: () => void } = {}): TemplateResult {
  const nada = () => {};
  const cabecalho = {
    titulo: 'Clientes',
    acoes: [
      { rotulo: 'Importar clientes', icone: 'fa-solid fa-file-import', noMenu: true as const, aoEscolher: nada },
      { rotulo: 'Exportar a lista', icone: 'fa-solid fa-file-export', noMenu: true as const, aoEscolher: nada },
    ],
  };
  const conteudo =
    estado === 'carregando'
      ? html`<urbi-stack>${filtrosDeExemplo(aoMudar)}${estadoCarregando('Carregando clientes…')}</urbi-stack>`
      : estado === 'vazio'
        ? estadoVazio({
            icone: 'fa-regular fa-address-book',
            mensagem: 'Seus clientes aparecem aqui',
            dica: 'Cadastre o primeiro ou traga a sua planilha.',
            acoes: [
              { rotulo: 'Novo cliente', icone: 'fa-solid fa-user-plus', aoEscolher: nada },
              { rotulo: 'Importar clientes', icone: 'fa-solid fa-file-import', aoEscolher: nada },
            ],
          })
        : estadoErro({ mensagem: 'Não foi possível carregar os clientes agora.', aoTentar });
  return html`<urbi-shell-page titulo=${cabecalho.titulo} subtitulo=${FRASE[estado]} dashboard>
    ${acoesDoCabecalho(cabecalho, { comum: true, conta: nothing })}
    <urbi-abas .abas=${['Lista', 'Funil', 'Negociações'].map((a) => ({ id: a, label: a }))} ativa="Lista">
      <urbi-hospedeiro slot="Lista" expandir>${conteudo}</urbi-hospedeiro>
    </urbi-abas>
  </urbi-shell-page>`;
}
