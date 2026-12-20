import { html, type TemplateResult } from 'lit';
import type { UrbiColunaTabela } from '@urbiverso/sdk';

// Peças de tela que o Início e a Conversão (I3, #382) dividem: as quatro taxas e a tabela "Da visita à
// Página até a venda". A tela NÃO calcula taxa: mostra numerador, denominador e o `texto` que a rota devolve
// (a regra de amostra mora em `comum/numeros.ts`, B1). Só primitivos `urbi-*`; nada de CSS próprio.

/** Uma taxa como a rota a devolve (`conversao.taxas.*`). */
export interface TaxaTela {
  num: number;
  den: number;
  pct: number | null;
  forma: 'porcentagem' | 'fracao' | 'frase';
  texto: string;
  coorte_dias?: number;
  anterior?: { num: number; den: number; pct: number } | null;
}

/** Um passo do funil como a rota o devolve (`conversao.funil`). */
export interface PassoTela {
  passo: string;
  contagem: number | null;
  passagem: TaxaTela | null;
}

/** As quatro taxas do Início e da Conversão, na ordem do mockup R4. */
export const TAXAS_DA_TELA = [
  { chave: 'contato_venda', rotulo: 'Contato vira venda' },
  { chave: 'anuncio_contato', rotulo: 'Visita à Página vira contato' },
  { chave: 'contato_visita', rotulo: 'Contato vira visita' },
  { chave: 'visita_venda', rotulo: 'Visita vira venda' },
] as const;

export const ROTULO_PASSO: Record<string, string> = {
  viram_anuncios: 'Visitaram sua Página',
  contato: 'Entraram em contato',
  marcaram_visita: 'Marcaram visita',
  visitaram: 'Visitaram',
  proposta: 'Fizeram proposta',
  compraram: 'Compraram',
};

/**
 * Uma taxa: o valor é o `texto` da rota ("5,3% · 2 de 38", "2 de 12 · poucos casos"), com a fração dentro do
 * próprio valor (o `urbi-kpi` não tem linha secundária). Sem casos, a frase da rota no lugar do número, nunca "0%".
 */
export function kpiTaxa(rotulo: string, t: TaxaTela | undefined): TemplateResult {
  if (!t) return html`<urbi-kpi rotulo=${rotulo} formato="texto" .valor=${'—'}></urbi-kpi>`;
  if (t.forma === 'frase') {
    return html`<urbi-card titulo=${rotulo}><urbi-prosa papel="dica">${t.texto}</urbi-prosa></urbi-card>`;
  }
  return html`<urbi-kpi rotulo=${rotulo} formato="texto" .valor=${t.texto}></urbi-kpi>`;
}

/** As quatro taxas numa grade de KPIs (piso de 140 px do contrato do `urbi-kpi`). */
export function gradeDeTaxas(taxas: Record<string, TaxaTela> | undefined): TemplateResult {
  return html`<urbi-grid min="140px">${TAXAS_DA_TELA.map((x) => kpiTaxa(x.rotulo, taxas?.[x.chave]))}</urbi-grid>`;
}

/**
 * "Da visita à Página até a venda" / "Etapa por etapa": etapa · quantos · da etapa anterior (o texto da
 * passagem como a rota devolve) e uma barra. A barra é só escala visual (cada etapa contra a maior), nunca
 * número: o valor da taxa está no texto.
 */
export function tabelaFunil(funil: PassoTela[]): TemplateResult {
  const maior = Math.max(1, ...funil.map((p) => p.contagem ?? 0));
  const colunas: UrbiColunaTabela[] = [
    { id: 'etapa', label: 'Etapa', valor: (l) => ROTULO_PASSO[(l as PassoTela).passo] ?? (l as PassoTela).passo },
    { id: 'quantos', label: 'Quantos', alinhamento: 'direita', // Visitas à Página sem medida (filtro por imóvel, origem...): "—", não zero.
      valor: (l) => ((l as PassoTela).contagem === null ? '—' : (l as PassoTela).contagem!.toLocaleString('pt-BR')) },
    { id: 'anterior', label: 'Da etapa anterior', valor: (l) => (l as PassoTela).passagem?.texto ?? '—' },
    {
      id: 'barra',
      label: '',
      largura: '120px',
      render: (l) => html`<urbi-barra-progresso valor=${String(((l as PassoTela).contagem ?? 0) / maior)} rotulo=${ROTULO_PASSO[(l as PassoTela).passo] ?? ''}></urbi-barra-progresso>`,
    },
  ];
  return html`<urbi-tabela responsivo="multiline" .colunas=${colunas} .linhas=${funil}></urbi-tabela>`;
}

/** "Ver a conversão por imóvel, origem e período": o atalho do Início para a Conversão. */
export const linkDaConversao = (dias: number) => `/numeros?relatorio=conversao&dias=${dias}`;
