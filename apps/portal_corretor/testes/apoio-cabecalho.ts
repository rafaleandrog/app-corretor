import { html, nothing, render } from 'lit';
import { acoesDoCabecalho, fraseDoCabecalho, voltarDoCabecalho, type Cabecalho } from '../frontend/cabecalho';

/**
 * Para o teste de Chromium que monta uma tela só, sem o `index.ts`: desenha em `#cabecalho`, antes de `#raiz`, o
 * título, a frase e as ações que a tela informa, como o app faz no `urbi-shell-page`.
 */
export function desenharCabecalho(c: Cabecalho) {
  let area = document.getElementById('cabecalho');
  if (!area) {
    area = document.createElement('div');
    area.id = 'cabecalho';
    document.getElementById('raiz')!.before(area);
  }
  render(html`<h1>${c.titulo}</h1><p>${fraseDoCabecalho(c)}</p>${voltarDoCabecalho(c)}${acoesDoCabecalho(c, { comum: false, conta: nothing })}`, area);
}
