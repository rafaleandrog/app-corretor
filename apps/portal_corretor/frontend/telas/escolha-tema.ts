import { html, nothing } from 'lit';

export interface OpcaoTema {
  id: string;
  rotulo: string;
  descricao: string;
}

// Os modelos da Página como cartões de escolha (rodada 5, R5-20; P09b, #290): um `urbi-card selecionavel` por
// modelo, o em uso marcado e com a etiqueta "Em uso". Só primitivos, sem CSS próprio: quem mostra como cada modelo
// fica é a prévia, que é a própria página pública. Quem usa decide o que fazer com a escolha (a tela grava).
export function modelosDaPagina(temas: OpcaoTema[], valor: string, desabilitado: boolean, aoEscolher: (id: string) => void) {
  return html`<urbi-grid min="170px" sem-expandir>
    ${temas.map(
      (t) => html`<urbi-card expandir selecionavel data-modelo=${t.id} titulo=${t.rotulo} ?selecionado=${t.id === valor} ?desabilitado=${desabilitado}
        @urbi:card-click=${() => aoEscolher(t.id)}>
        <urbi-stack>
          <urbi-prosa papel="secundario">${t.descricao}</urbi-prosa>
          ${t.id === valor ? html`<urbi-linha><urbi-badge cor="sucesso">Em uso</urbi-badge></urbi-linha>` : nothing}
        </urbi-stack>
      </urbi-card>`,
    )}
  </urbi-grid>`;
}
