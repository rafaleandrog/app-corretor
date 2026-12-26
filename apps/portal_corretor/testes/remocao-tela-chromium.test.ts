import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Unico } from './apoio';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// #493 na tela, com o app inteiro no Chromium e as respostas REAIS das rotas sobre o banco falso: remover o imóvel (ou o
// cliente) em negociação mostra a recusa com o atalho para a negociação, e a negociação que ficou órfã diz "Imóvel removido".

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;

async function cenario(imovelRemovido: boolean) {
  const banco = new BancoFalso({ negociacoes: [EM_ANDAMENTO, 'codigo'] });
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Ana Ribeiro', telefone: '+5561988887777', papeis: ['comprador'] });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1, ganho_em: '2026-12-01T12:00:00.000Z' });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0007', titulo: 'Casa do Lago', tipo: 'casa', situacao: 'ativo', preco_c: 145_000_000, ...(imovelRemovido ? { removido_em: '2026-12-20T12:00:00.000Z' } : {}) });
  const n = await d.criar('negociacoes', { codigo: 'NG-0001', negocio_id: negocio.id, imovel_id: imovel.id, contato_id: contato.id, estado: 'ativa', conduzida_por: 'corretor', rodadas: 0 });
  return { banco, contato: Number(contato.id), imovel: Number(imovel.id), negociacao: Number(n.id) };
}

async function comTela(largura: number, removido: boolean, fn: (p: { pagina: any; c: Awaited<ReturnType<typeof cenario>>; ir: (rota: string) => Promise<void>; titulo: () => Promise<string>; erros: string[] }) => Promise<void>) {
  const c = await cenario(removido);
  const { navegador, pagina, erros } = await montar(playwright(), { viewport: { width: largura, height: 844 } });
  try {
    await comServidor(rotas, { usuario: 1, conta: 100, papeis: ['corretor'] }, c.banco, {}, async (chamar) => {
      await pagina.exposeFunction('chamarRota', (metodo: string, rota: string, corpo: unknown) => chamar(metodo, rota, corpo));
      // A api do app simulado passa a ser a de verdade; o erro chega como o `urbiVerso.api` o entrega: status, codigo e detalhes.
      await pagina.addInitScript(() => {
        const w = window as any;
        let v: any;
        Object.defineProperty(w, 'urbiVerso', {
          get: () => v,
          set: (novo) => {
            v = novo;
            // Como o shell: o popstate também avisa a mudança de rota.
            const escutar = v.escutarRota;
            v.escutarRota = (cb: (r: string) => void) => (window.addEventListener('popstate', () => cb(v.subRota())), escutar(cb));
            v.api = async (rota: string, op?: any) => {
              const r = await w.chamarRota(op?.method ?? 'GET', rota, op?.body ? JSON.parse(op.body) : undefined);
              if (r.status >= 400) throw Object.assign(new Error(r.corpo?.mensagem ?? 'erro'), { status: r.status, codigo: r.corpo?.codigo, detalhes: r.corpo?.detalhes });
              return r.corpo;
            };
            v.confirmar = async (o: any) => ((w.perguntas ??= []).push(o), w.RESPOSTAS?.length ? w.RESPOSTAS.shift() : true);
            v.alertar = async (o: any) => void (w.alertas ??= []).push(o);
          },
        });
      });
      await fn({
        pagina, c, erros,
        ir: async (rota) => { await pagina.goto(`${ORIGEM}/portal_corretor${rota}`); await pagina.waitForTimeout(500); },
        titulo: () => pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page').getAttribute('titulo')),
      });
    });
  } finally {
    await navegador.close();
  }
}

/** O Remover do menu ⋯ da ficha que está aberta. */
const remover = async (pagina: any, tela: string) => {
  await pagina.evaluate((t: string) => { const el = (window as any).achar(t); return el.remover(); }, tela);
  await pagina.waitForTimeout(500);
};

for (const largura of [1289, 390]) {
  test(`Remover o imóvel em negociação (${largura} px): a recusa diz a negociação e abre a página dela`, async (t) => {
    if (!playwright()) return t.skip('Playwright não instalado neste ambiente');
    await comTela(largura, false, async ({ pagina, c, ir, titulo, erros }) => {
      await ir(`/imoveis?item=${c.imovel}`);
      // Confirma a remoção e recusa o atalho: a ficha fica onde está.
      await pagina.evaluate(() => ((window as any).RESPOSTAS = [true, false]));
      await remover(pagina, 'pc-tela-ficha-imovel');
      assert.match(await pagina.evaluate(() => location.search), new RegExp(`item=${c.imovel}`));
      await remover(pagina, 'pc-tela-ficha-imovel');
      const { perguntas, alertas, url } = await pagina.evaluate(() => ({ perguntas: (window as any).perguntas, alertas: (window as any).alertas ?? [], url: location.pathname + location.search }));
      assert.deepEqual([perguntas.length, alertas.length], [4, 0]);
      assert.deepEqual([perguntas[1].titulo, perguntas[1].mensagem, perguntas[1].rotuloConfirmar], ['Não foi possível remover', 'Encerre a negociação NG-0001 antes de remover o imóvel.', 'Abrir a negociação']);
      assert.equal(url, `/portal_corretor/clientes?visao=negociacoes&item=${c.negociacao}`);
      assert.match(await titulo(), /Ana Ribeiro/);
      assert.equal(c.banco.linhas('imoveis')[0].removido_em ?? null, null);
      assert.deepEqual(erros, []);
    });
  });

  test(`Negociação de imóvel removido (${largura} px): a lista e a página dizem "Imóvel removido"`, async (t) => {
    if (!playwright()) return t.skip('Playwright não instalado neste ambiente');
    await comTela(largura, true, async ({ pagina, c, ir, titulo, erros }) => {
      await ir('/clientes?visao=negociacoes');
      const texto = await pagina.evaluate(() => {
        // Os primitivos não estão registrados aqui: a tabela (ou a lista, no celular) é desenhada pela função que a tela lhe dá.
        const w = window as any;
        const lista = w.achar('pc-negociacoes-lista');
        const raiz = lista.shadowRoot ?? lista;
        const tabela = raiz.querySelector('urbi-tabela');
        const noCelular = raiz.querySelector('urbi-lista');
        const div = document.createElement('div');
        w.lit(tabela ? tabela.colunas[0].render(tabela.linhas[0]) : noCelular.render_item(noCelular.itens[0]), div);
        return div.textContent!.replace(/\s+/g, ' ');
      });
      assert.match(texto, /Ana Ribeiro.*Imóvel removido/);
      await ir(`/clientes?visao=negociacoes&item=${c.negociacao}`);
      const frase = await pagina.evaluate(() => (window as any).app.shadowRoot.querySelector('urbi-shell-page').getAttribute('subtitulo'));
      assert.match(`${await titulo()} ${frase}`, /Ana Ribeiro.*Imóvel removido/);
      assert.deepEqual(erros, []);
    });
  });
}

test('Remover o cliente em negociação: a mesma recusa, com o mesmo atalho', async (t) => {
  if (!playwright()) return t.skip('Playwright não instalado neste ambiente');
  await comTela(1289, false, async ({ pagina, c, ir }) => {
    await ir(`/clientes?item=${c.contato}&secao=dados`);
    await pagina.evaluate(() => {
      const w = window as any;
      const todos = (n: any): any[] => [...n.querySelectorAll('*')].flatMap((e: any) => [e, ...(e.shadowRoot ? todos(e.shadowRoot) : [])]);
      todos(w.app.shadowRoot).find((e: any) => e.localName === 'urbi-botao' && /Remover o cliente/.test(e.textContent)).click();
    });
    await pagina.waitForTimeout(500);
    const { perguntas, url } = await pagina.evaluate(() => ({ perguntas: (window as any).perguntas, url: location.pathname + location.search }));
    // A confirmação diz tudo o que a remoção fecha.
    assert.equal(perguntas[0].titulo, 'Remover contato');
    for (const parte of [/atividades por fazer são canceladas/, /conversa é arquivada/, /decisões pendentes.*encerradas/, /portal e as seleções.*param de abrir/, /histórico fica guardado/]) assert.match(perguntas[0].mensagem, parte);
    assert.equal(perguntas.at(-1).mensagem, 'Encerre a negociação NG-0001 antes de remover o contato.');
    assert.equal(url, `/portal_corretor/clientes?visao=negociacoes&item=${c.negociacao}`);
  });
});
