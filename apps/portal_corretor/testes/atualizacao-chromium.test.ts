import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';

// #505, parte 2, com o app inteiro montado: a visita marcada na Conversa atualiza quem está aberto, o Funil relê o
// último sinal, a etiqueta do cliente fica na linha dele e a escolha recusada na Equipe volta à gravada. Sem Playwright, pula.

const esperar = (p: any, ms = 250) => p.waitForTimeout(ms);

/** As rotas que só estes testes usam; `RECUSAR` faz a gravação da config do Negociador falhar. */
function servidor() {
  const w = window as any;
  const agora = new Date().toISOString();
  w.VARIAS = false;
  w.EXTRA = (caminho: string, conta: number, _rota: string, opcoes: any) => {
    if (caminho === '/contatos/101') return {
      contato: { id: 101, nome: 'Ana', telefone: null, email: null, papeis: 'comprador', temperatura: 'quente', origem_canal: 'pagina', criado_em: agora, primeiro_contato_em: agora },
      negocios: [], atividades: [], visitas: [], linha_do_tempo: [], consentimento: null, consentimento_declarado: null, classificacoes: [], estado: 'novo', abordagem: null,
    };
    const conversa = { id: 7, contato_id: 101, contato_nome: 'Ana', estado: 'aberta', atendido_por: 'corretor', nao_lidas: 0, ultima_mensagem_em: agora };
    if (caminho === '/conversas') return { conversa, dados: [conversa], contadores: {}, limite: { atingido: false, quantas: 1 } };
    if (/^\/conversas\/7/.test(caminho)) return { conversa, contato: { id: 101, nome: 'Ana', telefone: null, perfil_busca: null, proximo_passo: null }, mensagens: [], tem_mais: false, negociacao: null, whatsapp: { conectado: false } };
    if (caminho === '/envios' || caminho === '/selecoes' || caminho.endsWith('/tarefas-cliente')) return { dados: [] };
    if (caminho.endsWith('/imoveis-que-combinam')) return { itens: [], perfil_vazio: true, truncado: false };
    if (caminho === '/atividades' && opcoes?.method === 'POST') return w.RECUSAR ? Promise.reject(new Error('recusada')) : { id: 55, tipo: 'visita', titulo: 'Visita', contato_id: 101, quando: agora, status: 'pendente', confirmacao: { link: null, conversa_id: 7 } };
    if (caminho === '/negociador/negociadores') return { dados: [{ usuario_id: 9, email: 'pessoa@exemplo.invalid', tem_papel: true }] };
    if (caminho === '/negociador/config' && opcoes?.method === 'PUT') {
      return w.RECUSAR ? Promise.reject(new Error('sem o papel')) : { ligado: true, conduz_padrao: 'humano', negociador_padrao_id: 9, gatilhos: {}, estilo: 'cooperativo', instrucoes_corretor: null, versao: 1 };
    }
    return undefined;
  };
}

async function abrir(pw: any, endereco: string, viewport = { width: 1440, height: 900 }) {
  const m = await montar(pw, { viewport });
  await m.pagina.addInitScript(servidor);
  await m.pagina.goto(`${ORIGEM}/portal_corretor${endereco}`);
  await esperar(m.pagina, 350);
  return m;
}
const chamadas = (p: any, inicio: string): Promise<number> => p.evaluate((i: string) => (window as any).chamadas.filter((c: string) => c.startsWith(i)).length, inicio);

test('Visita marcada na aba Conversa: a ficha relê, a atividade é anunciada com o cliente, e o rascunho fica; recusada, nada é anunciado', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrir(pw, '/clientes?item=101&secao=conversa');
  try {
    await pagina.evaluate(() => {
      const w = window as any;
      w.anuncios = [];
      w.addEventListener('pc:tarefa-criada', (e: CustomEvent) => w.anuncios.push(e.detail));
      w.compositor = w.achar('pc-conversa-compositor');
    });
    const marcar = () => pagina.evaluate(async () => {
      const c = (window as any).compositor;
      c.horario = new Date(Date.now() + 86400e3).toISOString();
      await c.confirmarVisita();
    });
    await pagina.evaluate(() => ((window as any).RECUSAR = true));
    await marcar();
    assert.deepEqual(await pagina.evaluate(() => (window as any).anuncios), []);
    await pagina.evaluate(() => ((window as any).RECUSAR = false));
    const antes = await chamadas(pagina, 'GET /contatos/101 ');
    await marcar();
    await esperar(pagina);
    assert.deepEqual(await pagina.evaluate(() => (window as any).anuncios), [{ contato_id: 101 }]);
    assert.equal(await chamadas(pagina, 'GET /contatos/101 '), antes + 1, 'a ficha relê, uma vez');
    assert.equal(await pagina.evaluate(() => (window as any).compositor === (window as any).achar('pc-conversa-compositor')), true, 'a aba e o que se escreve nela ficam');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Funil aberto: a atividade criada e o cliente novo releem o quadro, uma vez cada; fora da tela, nada é lido', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrir(pw, '/clientes?visao=funil');
  try {
    const quadros = () => chamadas(pagina, 'GET /funil/quadro');
    let n = await quadros();
    assert.ok(n >= 1);
    await pagina.evaluate(() => window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } })));
    await esperar(pagina);
    assert.equal(await quadros(), ++n, 'o último sinal do cartão é relido');
    // O cadastro novo anuncia o cliente e a atividade dele, os dois.
    await pagina.evaluate(() => {
      window.dispatchEvent(new CustomEvent('pc:cliente-criado', { detail: { id: 102 } }));
      window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 102 } }));
    });
    await esperar(pagina);
    assert.equal(await quadros(), ++n, 'uma leitura só');
    await pagina.evaluate(() => (window as any).urbiVerso.navegarSub('/ajustes'));
    await esperar(pagina);
    await pagina.evaluate(() => window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } })));
    await esperar(pagina);
    assert.equal(await quadros(), n);
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});

test('Lista de clientes no celular: a etiqueta de temperatura está na mesma linha do nome do cliente dela', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  for (const width of [390, 320]) {
    const { navegador, pagina } = await abrir(pw, '/clientes', { width, height: 844 });
    try {
      const r = await pagina.evaluate(() => {
        const w = window as any;
        const lista = w.achar('urbi-lista');
        const c = document.createElement('div');
        w.lit(lista.render_item(lista.itens[0]), c);
        const etiqueta = [...c.querySelectorAll('urbi-badge')].find((b) => /quente/i.test(b.textContent ?? ''));
        const nome = [...c.querySelectorAll('urbi-prosa')].find((p) => p.textContent === lista.itens[0].nome);
        const junto = !!nome && !!etiqueta && nome.parentElement!.localName === 'urbi-linha' && nome.parentElement!.contains(etiqueta);
        // Sem caber, a linha do nome quebra: prazo e selo descem, ainda antes do apoio, sem espremer o nome.
        const quebra = junto && nome!.parentElement!.hasAttribute('quebrar') && nome!.parentElement!.nextElementSibling?.getAttribute('papel') === 'secundario';
        return { etiqueta: !!etiqueta, junto, quebra };
      });
      assert.deepEqual(r, { etiqueta: true, junto: true, quebra: true }, `${width}`);
    } finally {
      await navegador.close();
    }
  }
});

test('Equipe: escolha recusada pelo servidor volta à gravada; aceita, fica', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await abrir(pw, '/ajustes?aba=equipe');
  try {
    // Como o primitivo: a escolha muda a propriedade `valor` dele; o atributo só a define quando muda.
    const escolher = (v: string) => pagina.evaluate((x: string) => {
      const s = (window as any).achar('urbi-select[label="Conduz as negociações novas"]');
      s.valor = x;
      s.dispatchEvent(new CustomEvent('urbi:select-change', { detail: { valor: x }, bubbles: true, composed: true }));
    }, v);
    const valor = () => pagina.evaluate(() => (window as any).achar('urbi-select[label="Conduz as negociações novas"]').valor);
    await pagina.evaluate(() => ((window as any).RECUSAR = true));
    await escolher('pessoa:9');
    await esperar(pagina);
    assert.deepEqual(await pagina.evaluate(() => (window as any).alertas), ['Não foi possível salvar']);
    assert.equal(await valor(), 'ia');
    await pagina.evaluate(() => ((window as any).RECUSAR = false));
    await escolher('pessoa:9');
    await esperar(pagina);
    assert.equal(await valor(), 'pessoa:9');
    await pagina.evaluate(() => ((window as any).RECUSAR = true));
    await escolher('ia');
    await esperar(pagina);
    assert.equal(await valor(), 'pessoa:9', 'a recusada volta à pessoa gravada');
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
});
