// Serve a tela de exemplo dos estados (`testes/apoio-estados.ts`) no lugar do app, para a conferência visual das
// referências `R5-Estado-*` com os primitivos reais do shell (os estados não se alcançam numa conta com dados).
// Uso, na pasta da app, um estado por vez (nada é instalado nem gravado; `--frontend` barra o que não é GET):
//   pnpm exec esbuild scripts/conferencia-visual/tela-de-estados.ts --bundle --format=esm --target=es2022 \
//     --tsconfig=tsconfig.json --external:@urbiverso/ui --define:ESTADO='"vazio"' --outfile=/tmp/estado.js
//   CONTA=<id da conta demo> node scripts/conferencia-visual/capturar.mjs pinguim <pasta> R5-Clientes= --frontend /tmp/estado.js
import { LitElement, css } from 'lit';
import { telaDeExemplo, type EstadoDeExemplo } from '../../testes/apoio-estados';

declare const ESTADO: EstadoDeExemplo;

class TelaDeEstados extends LitElement {
  static styles = css`:host { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden; }`;
  render() {
    return telaDeExemplo(ESTADO, { aoMudar: () => this.requestUpdate() });
  }
}
customElements.define('app-portal-corretor', TelaDeEstados);
