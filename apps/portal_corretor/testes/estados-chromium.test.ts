import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { ORIGEM, playwright } from './apoio-app-chromium';

// A tela de exemplo dos estados (`apoio-estados.ts`, referências `R5-Estado-*`) no Chromium, no computador e no
// celular: o cabeçalho e as abas já na tela, o estado no lugar do conteúdo e, carregando, a fileira única de
// filtros. Os primitivos não têm registro aqui: mede-se a estrutura; o desenho vai na conferência visual.

const ENTRADA = `
import { render } from 'lit';
import { telaDeExemplo } from './testes/apoio-estados';
window.mudou = [];
window.tentou = 0;
window.urbiVerso = {
  subRota: () => '/clientes',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  contexto: () => ({ carregado: true, roles: ['corretor'], conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  formulario: async () => ({ temperatura: 'quente', origem: null }),
};
window.desenhar = (estado) => {
  window.estado = estado;
  render(telaDeExemplo(estado, { aoMudar: (m) => { window.mudou.push(m); window.desenhar(window.estado); }, aoTentar: () => window.tentou++ }), document.getElementById('raiz'));
};
`;

const pw = playwright();

test('os três estados da tela de exemplo batem com a estrutura das referências', { skip: !pw }, async () => {
  const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const pagina = await navegador.newPage({ viewport });
      const erros: string[] = [];
      pagina.on('pageerror', (e: Error) => erros.push(e.message));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      await pagina.goto(`${ORIGEM}/portal_corretor/clientes`);
      const desenhar = (estado: string) =>
        pagina.evaluate((e: string) => {
          (window as any).desenhar(e);
          const p = document.querySelector('urbi-shell-page')!;
          const corpo = p.querySelector('urbi-hospedeiro[slot="Lista"]')!;
          return {
            titulo: p.getAttribute('titulo'),
            frase: p.getAttribute('subtitulo'),
            cabecalho: [...p.querySelectorAll(':scope > [slot="actions"] urbi-botao, :scope > [slot="actions"] urbi-dropdown-item')].map((b) => b.getAttribute('ariaLabel') || b.textContent!.trim()),
            abas: (p.querySelector('urbi-abas') as any).abas.map((a: any) => a.label),
            estilos: p.querySelectorAll('[style]').length,
            filtros: corpo.querySelectorAll('urbi-chips-atalho').length,
            atalhos: ((corpo.querySelector('urbi-chips-atalho') as any)?.opcoes ?? []).map((o: any) => o.rotulo),
            loading: corpo.querySelector('urbi-loading')?.getAttribute('mensagem') ?? null,
            vazio: corpo.querySelector('urbi-estado-vazio')?.getAttribute('mensagem') ?? null,
            erro: corpo.querySelector('urbi-banner[variante="erro"]')?.firstChild?.parentElement?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
            botoes: [...corpo.querySelectorAll('urbi-botao')].map((b) => `${b.getAttribute('variante')} ${b.textContent!.trim()}`),
          };
        }, estado);

      const carregando = await desenhar('carregando');
      assert.equal(carregando.titulo, 'Clientes');
      assert.equal(carregando.frase, '');
      for (const nome of ['Mais ações', 'Buscar', 'Abrir o Assistente', 'Criar']) assert.ok(carregando.cabecalho.includes(nome), `cabeçalho sem ${nome}: ${carregando.cabecalho}`);
      assert.deepEqual(carregando.abas, ['Lista', 'Funil', 'Negociações']);
      assert.equal(carregando.filtros, 1);
      assert.deepEqual(carregando.atalhos, ['Todos', 'Novos', 'Sem contato', 'Quentes', 'Retorno vencido']);
      assert.deepEqual(carregando.botoes, ['fantasma Filtros']);
      assert.equal(carregando.loading, 'Carregando clientes…');
      assert.equal(carregando.estilos, 0);

      // A fileira grava na URL e a tela redesenha com o novo valor: atalho, busca e o formulário de "Filtros".
      await pagina.evaluate(() => {
        document.querySelector('urbi-chips-atalho')!.dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'novos' } }));
        document.querySelector('urbi-input')!.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'ana' } }));
        (document.querySelector('urbi-hospedeiro urbi-botao') as HTMLElement).click();
      });
      await pagina.waitForFunction(() => (window as any).mudou.length === 3);
      const depois = await pagina.evaluate(() => ({
        busca: location.search,
        ativo: document.querySelector('urbi-chips-atalho')!.getAttribute('ativo'),
        valor: document.querySelector('urbi-input')!.getAttribute('valor'),
        botao: document.querySelector('urbi-hospedeiro urbi-botao')!.textContent!.trim(),
      }));
      assert.deepEqual(depois, { busca: '?pronto=novos&busca=ana&temperatura=quente', ativo: 'novos', valor: 'ana', botao: 'Filtros (1)' });

      const vazio = await desenhar('vazio');
      assert.equal(vazio.frase, 'Nenhum cliente ainda.');
      assert.equal(vazio.vazio, 'Seus clientes aparecem aqui');
      assert.equal(vazio.filtros, 0);
      assert.deepEqual(vazio.botoes, ['primario Novo cliente', 'secundario Importar clientes']);
      assert.equal(vazio.loading, null);

      const erro = await desenhar('erro');
      assert.equal(erro.erro, 'Não foi possível carregar os clientes agora. Tentar de novo');
      assert.deepEqual(erro.botoes, ['secundario Tentar de novo']);
      assert.equal(erro.filtros, 0);
      await pagina.evaluate(() => (document.querySelector('urbi-banner urbi-botao') as HTMLElement).click());
      assert.equal(await pagina.evaluate(() => (window as any).tentou), 1);

      assert.deepEqual(erros, []);
      await pagina.close();
    }
  } finally {
    await navegador.close();
  }
});
