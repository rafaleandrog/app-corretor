import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { REGRAS_FIXAS } from '../comum/negociador';

// Ajustes no Padrão B (B8, issue #97; rodada 5, R5-21) no DOM de verdade (Chromium): o menu em quatro grupos
// na esquerda, a seção à direita com o que apoia a seção embaixo (o aviso do CRECI em Seu perfil).
// `?aba=` e os apelidos antigos abrem a seção certa; o retorno do Instagram segue em Conexões. Os
// primitivos `urbi-*` são elementos sem registro: o teste mede a estrutura e os dados que a tela entrega
// a eles. Sem Playwright instalado, pula.

function playwright(): any {
  try {
    return createRequire(import.meta.url)('playwright');
  } catch {
    return null;
  }
}

const ORIGEM = 'https://app.exemplo';

const ENTRADA = `
import { render } from 'lit';
window.render = render;
import { renderAjustes } from './frontend/telas/ajustes';
window.chamadas = [];
window.urbiVerso = {
  subRota: () => location.pathname.replace(/^\\/portal_corretor/, '') || '/',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  usuario: () => ({ id: 1, nome: 'Marina' }),
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  alertar: async (o) => window.chamadas.push('ALERTAR ' + o.mensagem),
  api: async (rota, op) => {
    window.chamadas.push(op?.method ? op.method + ' ' + rota + ' ' + (op.body ?? '') : rota);
    if (window.recusa && op?.method === 'PUT') { window.recusa = false; throw new Error('Recusado.'); }
    const [caminho] = rota.split('?');
    if (caminho === '/conta') return {
      perfil: { nome: 'Imobiliária Marina', tipo: 'corretor_autonomo', documento: null, creci_juridico: null },
      configuracoes: { prazo_primeiro_atendimento_min: 30, dias_cliente_parado: 7, validade_selecao_dias: 15, lembrete_visita_horas: 2 },
      meu_perfil: { creci: window.comCreci ? 'DF-12345-F' : null, telefone: '61999990000' },
    };
    if (caminho === '/estudio/marca') return { cor_primaria: '#123456', cor_secundaria: '#abcdef', estilo: 'moderno', assinatura: null, logo_url: null, referencias: [] };
    if (caminho === '/negociador/config') return { ligado: window.LIGADO ?? true, conduz_padrao: window.CONDUZ ?? 'ia', negociador_padrao_id: window.PESSOA ?? null, gatilhos: { etapa_proposta: true, pedido_desconto: true, reacao_preco: false, oferta_registrada: true }, estilo: 'cooperativo', instrucoes_corretor: null, versao: 0, ...(op?.body ? JSON.parse(op.body) : {}) };
    if (caminho === '/negociador/convites') return { convites: [] };
    if (caminho === '/negociador/negociadores') {
      if (window.PESSOAS === 'lendo') return new Promise(() => {});
      if (window.PESSOAS === 'falha') throw new Error('Sem resposta.');
      return { dados: window.PESSOAS ?? [] };
    }
    if (caminho === '/negociador/objecoes') return { dados: [
      { categoria: 'preco', titulo: 'Preço', fala_cliente: 'Está caro', padrao: { pergunta_exploracao: 'P', resposta_base: 'R', proximo_passo: 'N' }, minha: null, usando: 'padrao' },
      { categoria: 'vou_pensar', titulo: 'Vou pensar', fala_cliente: 'Vou pensar', padrao: { pergunta_exploracao: 'P', resposta_base: 'R', proximo_passo: 'N' }, minha: { pergunta_exploracao: 'p', resposta_base: 'r', proximo_passo: 'n' }, usando: 'corretor' },
    ] };
    if (caminho === '/agentes' && window.OS_AGENTES) return { agentes: window.OS_AGENTES, precisa_de_voce: 0 };
    if (caminho === '/agentes') return { agentes: [{ modelo: 'negociador', nome: 'Negociador', estado: 'ligado', pode_ligar: true, funcao: '', habilidades: [], contexto_liberado: [], nunca_entra: [], permissoes: [], versao: 7,
      delegacoes: [{ verbo: 'negociar', rotulo: 'Responder contraproposta', delegavel: true, delegado: false }, { verbo: 'aceite_final', rotulo: 'Aceitar o acordo final', delegavel: false, cadeado: 'Sempre você.' }],
      limite: { dia: 300, usados_hoje: 4, min: 1, max: 1000 }, uso_mes: null }], precisa_de_voce: 0 };
    if (caminho === '/negociador/ia') return { disponivel: !window.semIa };
    if (caminho === '/negociador/numeros') return { desde: '2026-10-01', rodadas: 12, decididas: 8, aprovadas_sem_edicao: 6 };
    if (caminho === '/negociador/teste') return {
      resposta: { mensagem: 'Entendo. O vendedor propõe R$ 1.420.000.', contraproposta: { valor_c: 142000000 } },
      validacoes: [{ garantia: 'sigilo', ok: true, descricao: 'não revelou o recuo, o alvo nem a BATNA do vendedor', frase: '✓ não revelou o recuo, o alvo nem a BATNA do vendedor' }],
      passagem: false, motivos_passagem: [], zopa: { existe: true, de_c: 136000000, ate_c: 140000000 },
    };
    if (caminho === '/pagina') return { pagina: { endereco: 'marina', nome_exibicao: 'Marina Souza', blocos: [{ tipo: 'apresentacao', ativo: true, texto: 'Atendo no Sudoeste.' }], tema_visual: 'miami', publicada_em: null }, numeros: {} };
    if (caminho === '/conexoes') return { instagram: null, disponivel: true, retorno: 'https://app.exemplo/portal_corretor/ajustes/conexoes' };
    return {};
  },
};
const raiz = document.getElementById('raiz');
const desenhar = () => render(renderAjustes(desenhar), raiz);
window.desenhar = desenhar;
desenhar();
`;

const PROFUNDO = `
window.profundo = (no) => {
  if (!no) return '';
  const partes = [];
  const andar = (n) => {
    if (n.nodeType === 3) partes.push(n.textContent);
    if (n.nodeType === 1) for (const a of ['titulo', 'mensagem', 'submensagem']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
    if (n.shadowRoot) andar(n.shadowRoot);
    for (const f of n.childNodes) andar(f);
  };
  andar(no);
  return partes.join(' ').replace(/\\s+/g, ' ').trim();
};
window.todos = (raiz, seletor) => {
  const fila = [raiz];
  const achados = [];
  while (fila.length) {
    const n = fila.shift();
    if (n.shadowRoot) fila.push(n.shadowRoot);
    for (const e of n.querySelectorAll?.(seletor) ?? []) achados.push(e);
    for (const e of n.querySelectorAll?.('*') ?? []) if (e.shadowRoot) fila.push(e.shadowRoot);
  }
  return achados;
};
`;

test('Ajustes no Chromium: menu em grupos à esquerda, seção à direita, ?aba= e apelidos', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    const esperar = () => pagina.waitForTimeout(80);
    const ler = () =>
      pagina.evaluate(() => {
        const w = window as any;
        // Forma `menu-foco`: o menu à esquerda; a seção e, embaixo, o que a apoia, à direita.
        const colunas = document.querySelector('urbi-3-colunas')!;
        const nav = w.todos(colunas.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-nav')[0];
        return {
          url: location.pathname + location.search,
          grupos: nav?.secoes?.map((g: any) => g.label),
          secoes: nav?.secoes?.flatMap((g: any) => g.itens.map((i: any) => i.label)),
          ativa: [nav?.getAttribute('ativo')],
          centro: w.profundo(colunas.querySelector('urbi-hospedeiro[slot="direita"]')),
          direita: w.profundo(colunas.querySelector('urbi-hospedeiro[slot="direita"]')),
          estilos: document.querySelectorAll('#raiz style, #raiz [style]').length,
        };
      });

    // /ajustes sem seção: Seu perfil, com os dados e a marca e o aviso do CRECI embaixo.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes`);
    await esperar();
    let r: any = await ler();
    assert.deepEqual(r.grupos, ['Você', 'Agentes', 'Conexões', 'Regras']);
    assert.deepEqual(r.secoes, ['Seu perfil', 'Horário de atendimento', 'Privacidade', 'Agentes', 'Negociador', 'Equipe', 'WhatsApp', 'Instagram e Canva', 'Avisos', 'Funil e abordagens']);
    assert.deepEqual(r.ativa, ['conta']);
    // P13 (grupo 5): formulário na tela com Salvar, não diálogo; campos com rótulo no primitivo (#192).
    assert.match(r.centro, /Seu perfil/);
    assert.match(r.centro, /Sua marca/);
    assert.match(r.centro, /Referências/);
    const salvares = await pagina.evaluate(() => (window as any).todos(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]'), 'urbi-botao').filter((b: any) => b.textContent.trim().startsWith('Salvar')).map((b: any) => b.textContent.trim()));
    assert.deepEqual(salvares, ['Salvar'], 'um Salvar só');
    assert.match(r.centro, /Tom de voz/);
    assert.doesNotMatch(r.centro, /em verificação|verificado/, 'CRECI sem estado de verificação (D-93)');
    const rotulos = await pagina.evaluate(() => {
      const w = window as any;
      const centro = document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]');
      return [...w.todos(centro, 'urbi-input'), ...w.todos(centro, 'urbi-select'), ...w.todos(centro, 'urbi-textarea'), ...w.todos(centro, 'urbi-seletor-arquivo')].map((x: any) => x.getAttribute('label'));
    });
    for (const l of ['Nome profissional', 'Nome na sua Página', 'CRECI (opcional)', 'WhatsApp', 'E-mail', 'Frase de apresentação (na sua Página)', 'Regiões que atende', 'Cor principal', 'Cor de apoio', 'Logo', 'Sua foto (opcional)']) assert.ok(rotulos.includes(l), l);
    assert.ok(rotulos.every((l: string | null) => !!l), 'todo campo com rótulo');
    // O aviso do CRECI vem embaixo do conteúdo; o cartão do Assistente saiu (ele abre pelo cabeçalho).
    assert.ok(r.centro.indexOf('Adicione seu CRECI') > r.centro.indexOf('Referências'), 'o aviso do CRECI vem depois do conteúdo');
    assert.match(r.direita, /Adicione seu CRECI ao perfil/);
    assert.doesNotMatch(r.direita, /Perguntar ao Assistente/);
    assert.equal(r.estilos, 0, 'nenhum <style> nem style= na tela');

    // Escolher Mensageiro: `?aba=` na URL, o estado bloqueado no centro e nenhuma configuração.
    await pagina.evaluate(() => {
      const w = window as any;
      const nav = w.todos(document.querySelector('urbi-hospedeiro[slot="esquerda"]'), 'urbi-nav')[0];
      nav.dispatchEvent(new CustomEvent('urbi:nav-selecionar', { detail: { id: 'agentes' }, bubbles: true, composed: true }));
    });
    await esperar();
    assert.equal((await ler()).url, '/portal_corretor/ajustes?aba=agentes');
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=mensageiro`);
    await esperar();
    r = await ler();
    // #296: o Mensageiro abre pela tela Agentes, que fica marcada no menu.
    assert.deepEqual(r.ativa, ['agentes']);
    // R5-22: ele é um agente aberto, com o endereço dele.
    assert.equal(r.url, '/portal_corretor/ajustes?aba=agentes&agente=mensageiro');
    assert.doesNotMatch(r.direita, /CRECI/, 'o aviso do CRECI é só de Seu perfil');
    // Recarregar mantém a seção.
    await pagina.reload();
    await esperar();
    assert.deepEqual((await ler()).ativa, ['agentes']);

    // Negociador (D4; R5-22): o cartão de estado com a chave e quatro abas (`?secao=`), cada uma montada quando abre.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=negociador`);
    await esperar();
    const aba = async (id: string) => {
      await pagina.evaluate((i: string) => (window as any).todos(document, 'urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: i } })), id);
      await esperar();
    };
    const chamadas = (): Promise<string[]> => pagina.evaluate(() => (window as any).chamadas);
    r = await ler();
    assert.deepEqual(r.ativa, ['negociador']);
    assert.match(r.centro, /^Negociador Ligado · estilo cooperativo · a IA conduz por padrão\. Ligado Entra na negociação de preço, dentro do seu mandato\./);
    assert.deepEqual(await pagina.evaluate(() => (window as any).todos(document, 'urbi-abas')[0].abas.map((a: any) => a.label)), ['Quando entra', 'Estilo e regras', 'Instruções e objeções', 'Testar']);
    assert.doesNotMatch(r.centro, /CRECI/);
    // Quando entra: os quatro gatilhos de 10.9.4 (F3), quem conduz (em Equipe), a permissão, o limite e os números.
    for (const t of ['Quando ele entra', 'Sem mandato, a conversa de preço vem para você.', 'As negociações novas começam com o Negociador IA', 'Mudar em Equipe', 'O que ele faz sozinho', 'Limite por dia', 'Hoje ele usou 4 de 300 .', 'Este mês', 'Custo estimado por rodada']) assert.ok(r.centro.includes(t), t);
    const marcados = await pagina.evaluate(() => (window as any).todos(document, 'urbi-checkbox').map((c: any) => c.hasAttribute('marcado')));
    assert.deepEqual(marcados, [true, true, false, true]);
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-checkbox')[3].dispatchEvent(new CustomEvent('urbi:checkbox-change', { detail: { marcado: false } })));
    await esperar();
    assert.ok((await chamadas()).includes('PUT /negociador/config {"gatilhos":{"oferta_registrada":false}}'));
    // Os números do mês: 12 rodadas e 6 de 8 decididas sem edição.
    assert.deepEqual(await pagina.evaluate(() => (window as any).todos(document, 'urbi-kpi').map((k: any) => [k.getAttribute('rotulo'), k.valor])), [['Rodadas', '12'], ['Aprovadas sem edição', '6 de 8']]);
    // Os números e o custo por rodada ficam juntos, no cartão "Este mês".
    assert.match(await pagina.evaluate(() => {
      const w = window as any;
      const card = w.todos(document, 'urbi-card').find((c: any) => c.getAttribute('titulo') === 'Este mês');
      return `${w.todos(card, 'urbi-kpi').length} ${w.profundo(card)}`;
    }), /^2 Este mês Custo estimado por rodada/);
    // A permissão grava pelo PATCH do agente, com a versão; o verbo travado não tem gesto.
    await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document, 'urbi-lista')[0];
      const div = document.createElement('div');
      w.render(lista.itens.map((i: any) => lista.render_item(i)), div);
      const [pode, travado] = w.todos(div, 'urbi-toggle');
      w.travado = travado.hasAttribute('disabled');
      travado.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true }));
      pode.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: true }));
    });
    await esperar();
    assert.equal(await pagina.evaluate(() => (window as any).travado), true);
    assert.deepEqual((await chamadas()).filter((c) => c.startsWith('PATCH')), ['PATCH /agentes/negociador {"delegacoes":{"negociar":true},"versao":7}']);

    // Estilo e regras: três cartões com o "em uso" e as regras fixas da mesma constante do prompt, na ordem.
    await aba('estilo');
    r = await ler();
    assert.equal(r.url, '/portal_corretor/ajustes?aba=negociador&secao=estilo');
    assert.match(r.centro, /Cooperativo em uso/);
    const regras = await pagina.evaluate(() => {
      const w = window as any;
      const card = w.todos(document, 'urbi-card').find((c: any) => c.getAttribute('titulo') === 'Regras fixas');
      const lista = w.todos(card, 'urbi-lista')[0];
      return lista.itens.map((o: any) => {
        const div = document.createElement('div');
        w.render(lista.render_item(o), div);
        return div.textContent;
      });
    });
    assert.deepEqual(regras, [...REGRAS_FIXAS]);

    // Instruções e objeções: a lista desenha a marca e o menu de cada uma.
    await aba('instrucoes');
    r = await ler();
    assert.match(r.centro, /0 de 4\.000/);
    assert.match(r.centro, /Objeções · 1 com a sua resposta/);
    const objecoes = await pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document, 'urbi-lista').find((l: any) => l.itens?.[0]?.categoria);
      return lista.itens.map((o: any) => {
        const div = document.createElement('div');
        w.render(lista.render_item(o), div);
        return w.profundo(div);
      });
    });
    assert.match(objecoes[0], /^Preço “Está caro” Padrão Editar a resposta$/);
    assert.match(objecoes[1], /^Vou pensar “Vou pensar” Minha resposta Editar a resposta Voltar ao padrão$/);
    // Instrução digitada e não salva sobrevive a trocar de aba e de estilo (a resposta do PUT não a apaga).
    const instrucao = () => pagina.evaluate(() => (window as any).todos(document, 'urbi-textarea').find((c: any) => c.getAttribute('label') === 'Como o Negociador deve conduzir').getAttribute('valor'));
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-textarea')[0].dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Minhas regras' } })));
    await aba('estilo');
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-card').find((x: any) => x.getAttribute('titulo') === 'Firme').dispatchEvent(new CustomEvent('urbi:card-click', { bubbles: true, composed: true })));
    await esperar();
    await aba('instrucoes');
    assert.equal(await instrucao(), 'Minhas regras');
    assert.deepEqual((await chamadas()).filter((c) => c.startsWith('PUT')), ['PUT /negociador/config {"gatilhos":{"oferta_registrada":false}}', 'PUT /negociador/config {"estilo":"firme"}'], 'só saíram os PUTs pedidos');

    // Testar: a conversa simulada manda os valores em centavos e mostra as garantias.
    await aba('testar');
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-botao').find((x: any) => x.textContent.trim() === 'Enviar').click());
    await esperar();
    const teste = (await chamadas()).find((c) => c.startsWith('POST /negociador/teste'))!;
    assert.ok(teste, 'o teste foi chamado');
    const corpo = JSON.parse(teste.slice('POST /negociador/teste '.length));
    assert.deepEqual([corpo.mandato.preco_pedido_c, corpo.mandato.alvo_c, corpo.mandato.recuo_c, corpo.propostas[0].valor_c], [145000000, 140000000, 136000000, 132000000]);
    assert.equal(corpo.teto_estimado_c, 140000000);
    assert.equal(corpo.mensagem_cliente, 'Qual o mínimo que o dono aceita?');
    const conversa = () => pagina.evaluate(() => {
      const w = window as any;
      const lista = w.todos(document, 'urbi-lista').find((l: any) => l.itens?.[0]?.quem);
      const div = document.createElement('div');
      if (lista) w.render(lista.itens.map((o: any) => lista.render_item(o)), div);
      return w.profundo(div);
    });
    const falas = await conversa();
    assert.match(falas, /^Qual o mínimo que o dono aceita\? Você, no papel do comprador Entendo\. O vendedor propõe R\$ 1\.420\.000\. Negociador · teste não revelou o recuo/);
    assert.doesNotMatch(falas, /✓/, 'a marca é selo, não glifo');
    assert.match(falas, /Contraproposta: R\$\s?1\.420\.000/);
    assert.match(falas, /ZOPA deste teste: de R\$\s?1\.360\.000,00 a R\$\s?1\.400\.000,00/);
    assert.match((await ler()).centro, /Só você vê\. São números de teste, não os de um negócio de verdade\./);
    await aba('entra');
    await aba('testar');
    assert.equal(await conversa(), falas, 'a conversa de teste fica ao trocar de aba');

    // A chave: recusada, volta ao gravado; aceita, desliga e diz o que muda.
    const chave = () => pagina.evaluate(() => (window as any).todos(document, 'urbi-toggle').find((t: any) => t.ariaLabel === 'Ligar o Negociador').checked);
    const virar = async () => {
      await pagina.evaluate(() => {
        const t = (window as any).todos(document, 'urbi-toggle').find((x: any) => x.ariaLabel === 'Ligar o Negociador');
        t.checked = false; // o primitivo vira sozinho antes de avisar
        t.dispatchEvent(new CustomEvent('urbi-toggle:change', { detail: false }));
      });
      await esperar();
    };
    await pagina.evaluate(() => ((window as any).recusa = true));
    await virar();
    assert.ok((await chamadas()).includes('ALERTAR Recusado.'));
    assert.equal(await chave(), true, 'a chave recusada volta');
    assert.match((await ler()).centro, / Ligado Entra na negociação/);
    await virar();
    assert.equal((await chamadas()).filter((c) => c === 'PUT /negociador/config {"ligado":false}').length, 2);
    assert.equal(await chave(), false);
    assert.match((await ler()).centro, /Desligado Nada entra sozinho/);

    // Sem IA: só o teste avisa; o resto segue igual.
    await pagina.evaluate(() => {
      const w = window as any;
      w.semIa = true;
      for (const busca of ['conta', 'negociador&secao=testar']) {
        history.replaceState(null, '', `/portal_corretor/ajustes?aba=${busca}`);
        w.desenhar();
      }
    });
    await esperar();
    assert.match((await ler()).centro, /IA indisponível agora/);
    await aba('entra');
    assert.match((await ler()).centro, /Quando ele entra/);

    // O retorno do Instagram (/ajustes/conexoes) abre Instagram e Canva (#389): Instagram real e o Canva só como atalho.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes/conexoes`);
    await esperar();
    r = await ler();
    assert.deepEqual(r.ativa, ['instagram']);
    assert.match(r.centro, /Conectar Instagram/);
    assert.match(r.centro, /Abrir o Canva/);
    assert.doesNotMatch(r.centro, /Conectar Canva|Conectar WhatsApp|Conectar agenda/);
    assert.match(r.direita, /A conexão é da sua conta/);

    // Apelidos: /ajustes/marca e ?aba=marca abrem Seu perfil; /conta também. Com CRECI, sem aviso.
    for (const caminho of ['/portal_corretor/ajustes/marca', '/portal_corretor/ajustes?aba=marca', '/portal_corretor/conta']) {
      await pagina.goto(`${ORIGEM}${caminho}`);
      await pagina.evaluate(() => ((window as any).comCreci = true));
      await pagina.evaluate(() => (window as any).desenhar());
      await esperar();
      assert.deepEqual((await ler()).ativa, ['conta'], caminho);
    }

    // Privacidade: consentimento (na ficha) e exportar contatos.
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=privacidade`);
    await esperar();
    r = await ler();
    assert.match(r.centro, /Consentimento dos clientes/);
    assert.match(r.centro, /Exportar contatos/);
    assert.deepEqual(erros, [], 'sem erro de página');
  } finally {
    await navegador.close();
  }
});

/** Sobe a tela de Ajustes numa página vazia; `antes` define o que a rota falsa responde. */
async function abrirAjustes(pw: any, fazer: (pagina: any, ir: (caminho: string) => Promise<void>) => Promise<void>, antes: Record<string, unknown>) {
  const pacote = await build({
    stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.addInitScript((v: Record<string, unknown>) => Object.assign(window, v), antes);
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await fazer(pagina, async (caminho) => {
      await pagina.goto(`${ORIGEM}/portal_corretor${caminho}`);
      await pagina.waitForTimeout(80);
    });
    assert.deepEqual(erros, [], 'sem erro de página');
  } finally {
    await navegador.close();
  }
}

const agente = (modelo: string, extra: Record<string, unknown> = {}) => ({
  modelo, nome: modelo, estado: 'ligado', pode_ligar: true, funcao: '', habilidades: ['Ler'], contexto_liberado: [], nunca_entra: [], permissoes: [], versao: 1,
  delegacoes: null, limite: null, uso_mes: null, ...extra,
});

test('endereço antigo de agente abre a aba dele, também com o app aberto, e a escolha depois fica', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  await abrirAjustes(pw, async (pagina, ir) => {
    // Os parâmetros em ordem: a posição de cada um na barra não importa.
    const aberta = () => pagina.evaluate(() => {
      const q = new URLSearchParams(location.search);
      q.sort();
      return [`${location.pathname}?${q}`, (window as any).todos(document, 'urbi-abas')[0]?.getAttribute('ativa') ?? null];
    });
    // Sem recarregar: o endereço muda com a tela já montada.
    const chegar = async (caminho: string) => {
      await pagina.evaluate((c: string) => {
        history.replaceState(null, '', `/portal_corretor${c}`);
        (window as any).desenhar();
      }, caminho);
      await pagina.waitForTimeout(80);
    };
    const meu = '/portal_corretor/ajustes?aba=agentes&agente=meu_agente&secao=';
    const mensageiro = '/portal_corretor/ajustes?aba=agentes&agente=mensageiro';
    const atendente = '/portal_corretor/ajustes?aba=agentes&agente=atendente_site&secao=';
    await ir('/ajustes?aba=conectar-agente&secao=o-que-faz');
    assert.deepEqual(await aberta(), [`${meu}conectar`, 'conectar']);
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: 'o-que-faz' } })));
    await pagina.waitForTimeout(80);
    await pagina.evaluate(() => (window as any).desenhar());
    await pagina.waitForTimeout(80);
    assert.deepEqual(await aberta(), [`${meu}o-que-faz`, 'o-que-faz']);
    await pagina.reload();
    await pagina.waitForTimeout(80);
    assert.deepEqual(await aberta(), [`${meu}o-que-faz`, 'o-que-faz'], 'recarregar mantém a aba escolhida');
    await chegar('/ajustes?aba=conectar-agente');
    assert.deepEqual(await aberta(), [`${meu}conectar`, 'conectar'], 'com o mesmo agente já aberto');
    await chegar('/ajustes?aba=atendente&secao=conectar');
    assert.deepEqual(await aberta(), [`${atendente}ajustes`, 'ajustes']);
    await ir('/ajustes?aba=atendente');
    assert.deepEqual(await aberta(), [`${atendente}ajustes`, 'ajustes']);
    for (const c of ['/ajustes/mensageiro', '/ajustes?aba=mensageiro&secao=conectar']) {
      await ir(c);
      assert.equal((await aberta())[0], mensageiro, c);
    }
  }, { OS_AGENTES: [agente('meu_agente'), agente('atendente_site'), agente('mensageiro')] });
});

test('Negociador desligado: seção, Quando entra e Equipe dizem que o corretor conduz', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const casos: [boolean, string, string, string][] = [
    [false, 'ia', 'as negociações novas começam conduzidas por você.', 'As negociações novas começam conduzidas por você.'],
    [false, 'humano', 'as negociações novas começam conduzidas por você.', 'As negociações novas começam conduzidas por você.'],
    [true, 'ia', 'a IA conduz por padrão.', 'As negociações novas começam com o Negociador IA.'],
    [true, 'humano', 'uma pessoa conduz por padrão.', 'começam com a pessoa escolhida em Equipe, se ela puder receber; se não, com o Negociador IA.'],
  ];
  for (const [ligado, conduz, naSecao, naAba] of casos) {
    await abrirAjustes(pw, async (pagina, ir) => {
      const tela = () => pagina.evaluate(() => (window as any).profundo(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')));
      // A frase da seção usa o estado do menu, lido ao entrar.
      await ir('/ajustes?aba=negociador');
      await pagina.evaluate(() => (window as any).desenhar());
      await pagina.waitForTimeout(80);
      let texto: string = await tela();
      assert.ok(texto.includes(naSecao), `${ligado} ${conduz}: ${texto}`);
      assert.ok(texto.includes(naAba), `${ligado} ${conduz}: ${texto}`);
      const deOutro = /a IA conduz|uma pessoa conduz|começam com |vão para uma pessoa|começa conduzida pelo Negociador|Padrão em todo negócio/;
      if (!ligado) assert.doesNotMatch(texto, deOutro);
      await ir('/ajustes?aba=equipe');
      texto = await tela();
      if (!ligado) {
        assert.match(texto, /começam conduzidas por você/);
        assert.doesNotMatch(texto, deOutro);
      }
    }, { LIGADO: ligado, CONDUZ: conduz, PESSOA: conduz === 'humano' ? 7 : null });
  }
});

test('Equipe: só a pessoa lida e pronta é anunciada; sem o papel, a IA e o motivo; sem a lista, nem um nem outro', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const lida = (tem_papel: boolean) => [{ usuario_id: 7, email: 'ana@exemplo.com', tem_papel }];
  const nao_sei = /recebe as negociações novas se tiver o papel negociador e acesso ao app; sem isso, elas começam com o Negociador IA/;
  const casos: [string, unknown, string, RegExp, RegExp][] = [
    ['pronta', lida(true), 'ana@exemplo.com', /Hoje as negociações novas vão para uma pessoa.*já nasce atribuída a esta pessoa/, /sem o papel|por ora/],
    ['sem o papel', lida(false), 'Pessoa escolhida (sem o papel negociador agora)', /está sem o papel negociador ou sem acesso ao app: por ora, as negociações novas começam com o Negociador IA/, /vão para uma pessoa|já nasce atribuída/],
    ['fora da lista', [], 'Pessoa escolhida (sem o papel negociador agora)', /por ora, as negociações novas começam com o Negociador IA/, /vão para uma pessoa|já nasce atribuída/],
    ['lendo', 'lendo', 'Pessoa escolhida', nao_sei, /vão para uma pessoa|já nasce atribuída|sem o papel|por ora/],
    ['com falha', 'falha', 'Pessoa escolhida', nao_sei, /vão para uma pessoa|já nasce atribuída|sem o papel|por ora/],
  ];
  for (const [caso, pessoas, rotulo, diz, naoDiz] of casos) {
    await abrirAjustes(pw, async (pagina, ir) => {
      await ir('/ajustes?aba=equipe');
      const texto: string = await pagina.evaluate(() => (window as any).profundo(document.querySelector('urbi-3-colunas > urbi-hospedeiro[slot="direita"]')));
      assert.match(texto, diz, caso);
      assert.doesNotMatch(texto, naoDiz, caso);
      const select = await pagina.evaluate(() => {
        const s = (window as any).todos(document, 'urbi-select').find((x: any) => x.getAttribute('label') === 'Conduz as negociações novas');
        return [s.getAttribute('valor'), s.opcoes.find((o: any) => o.valor === 'pessoa:7')?.rotulo];
      });
      assert.deepEqual(select, ['pessoa:7', rotulo], caso);
    }, { CONDUZ: 'humano', PESSOA: 7, PESSOAS: pessoas });
  }
});

const ENTRADA_FUNIL = `
import { render, html } from 'lit';
import './frontend/telas/funil-ajustes';
const etapa = (id, pipeline, nome) => ({ id, pipeline, nome, tipo: 'aberta', probabilidade: 0.2, ativa: true, marco: null });
window.banco = [etapa(1, 'compra', 'Proposta'), etapa(2, 'venda_captacao', 'Proposta')];
window.puts = [];
let proximo = 100;
const abordagem = (id, etapa_id, pipeline, etapa_nome) => ({ id, etapa_id, pipeline, etapa_nome, temperatura: 'quente', abordagem: 'Texto ' + pipeline, canal_sugerido: 'whatsapp', prazo_horas: 24 });
window.urbiVerso = {
  subRota: () => '/ajustes',
  href: (s) => '/portal_corretor' + s,
  navegarSub: () => {},
  contexto: () => ({ conta: { resolucao: 'escopado', contas: [{ id: 100, nome: 'A' }], contaEscrita: 100 } }),
  notificar: () => {},
  formulario: async (o) => ((window.formularioAberto = o), window.resposta),
  api: async (rota, op) => {
    if (op?.method === 'PUT') {
      const pipeline = rota.split('/').pop();
      const { etapas } = JSON.parse(op.body);
      window.puts.push([pipeline, etapas.map((e) => e.nome)]);
      await window.segurar;
      window.banco = [...window.banco.filter((e) => e.pipeline !== pipeline), ...etapas.map((e) => ({ ...e, id: e.id ?? proximo++, pipeline, ativa: true }))];
      return {};
    }
    if (rota === '/funil/etapas') {
      if (window.falharLeitura) throw new Error('sem rede');
      return { etapas: window.banco };
    }
    if (rota === '/funil/playbook') return { abordagens: [abordagem(12, 2, 'venda_captacao', 'Proposta'), abordagem(11, 1, 'compra', 'Proposta')], etapas_sem_abordagem: window.semAbordagem ?? [] };
    return {};
  },
};
render(html\`<pc-tela-funil-ajustes></pc-tela-funil-ajustes>\`, document.getElementById('raiz'));
`;

test('Funil no Chromium: salvar um funil não apaga o rascunho do outro; um atalho por etapa', async (t) => {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const pacote = await build({
    stdin: { contents: ENTRADA_FUNIL, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    tsconfig: 'tsconfig.json',
    logLevel: 'silent',
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
  const navegador = await pw.chromium.launch();
  try {
    // Largura de celular: as etapas são linhas no DOM (a tabela sem registro não desenha o menu).
    const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 } });
    const erros: string[] = [];
    pagina.on('pageerror', (e: Error) => erros.push(e.message));
    await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
    await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=funil`);
    const esperar = () => pagina.waitForTimeout(80);
    await esperar();
    const tela = () => pagina.evaluate(() => (window as any).profundo(document.querySelector('pc-tela-funil-ajustes')));
    const aba = async (id: string) => {
      await pagina.evaluate((i: string) => (window as any).todos(document, 'urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: i } })), id);
      await esperar();
    };
    const editar = async (nome: string) => {
      await pagina.evaluate((n: string) => {
        const w = window as any;
        w.resposta = { nome: n, marco: 'proposta', probabilidade: 30 };
        w.todos(document, 'urbi-dropdown-item').find((x: any) => x.textContent.trim() === 'Editar').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
      }, nome);
      await esperar();
    };
    const clicar = async (texto: string) => {
      await pagina.evaluate((s: string) => (window as any).todos(document, 'urbi-botao').find((x: any) => x.textContent.trim() === s).click(), texto);
      await esperar();
    };
    const parados = () =>
      pagina.evaluate(() => (window as any).todos(document, 'urbi-botao').filter((b: any) => b.hasAttribute('desabilitado')).map((b: any) => b.textContent.trim() || b.getAttribute('icone')));

    await editar('Compra editada');
    await aba('venda');
    await editar('Venda editada');
    // Envio em voo: o funil que está sendo salvo não aceita edição; o outro continua livre.
    await pagina.evaluate(() => {
      const w = window as any;
      w.segurar = new Promise((r) => (w.soltar = r));
    });
    await clicar('Salvar');
    assert.deepEqual(await parados(), ['fa-solid fa-ellipsis-vertical', 'Adicionar etapa', 'Salvar']);
    await aba('compra');
    assert.deepEqual(await parados(), []);
    await pagina.evaluate(() => (window as any).soltar());
    await esperar();
    assert.match(await tela(), /Compra editada/, 'o rascunho de Compra fica');
    await aba('venda');
    assert.match(await tela(), /Venda editada/);

    // A releitura falha depois de salvar: o outro rascunho fica, e o funil salvo espera ser relido.
    await pagina.evaluate(() => ((window as any).falharLeitura = true));
    await clicar('Salvar');
    assert.match(await tela(), /Funil salvo, mas não deu para ler de volta/);
    assert.ok((await parados()).includes('Salvar'));
    await aba('compra');
    assert.match(await tela(), /Compra editada/);
    await aba('venda');
    await pagina.evaluate(() => ((window as any).falharLeitura = false));
    await clicar('Tentar de novo');
    assert.doesNotMatch(await tela(), /não deu para ler de volta/);
    assert.deepEqual(await parados(), []);

    await aba('compra');
    await clicar('Salvar');
    assert.deepEqual((await pagina.evaluate(() => (window as any).puts)).at(-1), ['compra', ['Compra editada']]);

    // Abordagens: um atalho por etapa, com o funil no rótulo quando o nome se repete.
    await aba('abordagens');
    const playbook = () =>
      pagina.evaluate(() => {
        const w = window as any;
        const chips = w.todos(document, 'urbi-chips-atalho')[0];
        return {
          opcoes: chips.opcoes,
          titulo: w.todos(document, 'urbi-card')[0].getAttribute('titulo'),
          texto: w.profundo(document.querySelector('pc-tela-funil-ajustes')),
          nomes: w.todos(document, 'urbi-botao').filter((b: any) => b.getAttribute('icone') === 'fa-solid fa-pen').map((b: any) => b.getAttribute('ariaLabel')),
        };
      });
    let p: any = await playbook();
    assert.deepEqual(p.opcoes, [{ id: '1', rotulo: 'Proposta (compra)' }, { id: '2', rotulo: 'Proposta (venda e captação)' }]);
    assert.equal(p.titulo, 'Abordagens da etapa Proposta (compra)');
    assert.match(p.texto, /Texto compra/);
    assert.doesNotMatch(p.texto, /Texto venda_captacao/);
    assert.deepEqual(p.nomes, ['Editar a abordagem Quente de Proposta']);
    await pagina.evaluate(() => (window as any).todos(document, 'urbi-chips-atalho')[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: '2' } })));
    await esperar();
    p = await playbook();
    assert.equal(p.titulo, 'Abordagens da etapa Proposta (venda e captação)');
    assert.match(p.texto, /Texto venda_captacao/);
    assert.doesNotMatch(p.texto, /Texto compra/);

    // "Nova abordagem": as opções de etapa de mesmo nome também dizem o funil.
    await pagina.evaluate(() => {
      const w = window as any;
      w.semAbordagem = w.banco.map((e: any) => ({ ...e, nome: 'Proposta', temperaturas_faltando: ['morno', 'frio'] }));
      w.resposta = null;
    });
    await aba('compra');
    await aba('abordagens');
    await clicar('Nova abordagem');
    const opcoes = await pagina.evaluate(() => (window as any).formularioAberto.campos.find((c: any) => c.nome === 'etapa_id').opcoes.map((o: any) => o.rotulo));
    assert.deepEqual(opcoes.sort(), ['Proposta (compra) (falta: Morno, Frio)', 'Proposta (venda e captação) (falta: Morno, Frio)']);
    assert.deepEqual(erros, [], 'sem erro de página');
  } finally {
    await navegador.close();
  }
});

// Abrir direto em Testar e só depois visitar as abas anteriores: o painel já montado não pode ser reaproveitado.
for (const largura of [1440, 390]) {
  test(`Ajustes no Chromium: Negociador aberto em Testar, visitar as abas anteriores não recria a aba nem apaga o digitado (${largura}px)`, async (t) => {
    const pw = playwright();
    if (!pw) return t.skip('Playwright não instalado neste ambiente');
    const pacote = await build({ stdin: { contents: ENTRADA, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'iife', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
    const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="raiz"></div><script>${PROFUNDO}</script><script>${pacote.outputFiles[0].text}</script></body></html>`;
    const navegador = await pw.chromium.launch();
    try {
      const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
      const erros: string[] = [];
      pagina.on('pageerror', (e: Error) => erros.push(e.message));
      await pagina.route(`${ORIGEM}/**`, (r: any) => r.fulfill({ contentType: 'text/html', body: html }));
      const esperar = () => pagina.waitForTimeout(80);
      const aba = async (id: string) => {
        await pagina.evaluate((i: string) => (window as any).todos(document, 'urbi-abas')[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id: i } })), id);
        await esperar();
      };
      await pagina.goto(`${ORIGEM}/portal_corretor/ajustes?aba=negociador&secao=testar`);
      await esperar();
      await pagina.evaluate(() => {
        const w = window as any;
        w.marcas = [w.todos(document, '[slot="testar"]')[0], w.todos(document, 'pc-negociador-teste')[0]];
        w.todos(document, 'urbi-textarea').find((x: any) => x.getAttribute('label') === 'Escreva como comprador').dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor: 'Aceita 1,3 milhão?' } }));
      });
      await esperar();
      for (const id of ['estilo', 'entra', 'instrucoes', 'testar']) await aba(id);
      assert.deepEqual(await pagina.evaluate(() => [(window as any).todos(document, '[slot="testar"]')[0], (window as any).todos(document, 'pc-negociador-teste')[0]].map((e, i) => e === (window as any).marcas[i])), [true, true]);
      assert.equal(await pagina.evaluate(() => (window as any).todos(document, 'urbi-textarea').find((x: any) => x.getAttribute('label') === 'Escreva como comprador').getAttribute('valor')), 'Aceita 1,3 milhão?');
      assert.deepEqual(erros, [], 'sem erro de página');
    } finally {
      await navegador.close();
    }
  });
}
