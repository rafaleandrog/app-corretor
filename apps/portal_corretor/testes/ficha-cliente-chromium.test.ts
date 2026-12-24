import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montar, ORIGEM, playwright } from './apoio-app-chromium';
import { diaPorExtenso, grupoDoRegistro, hora, porDia, procuraCurta, quemFez, tituloDoDia } from '../frontend/telas/ficha-contato-pecas';

// Ficha do cliente (rodada 5, #458) no app inteiro, no Chromium: as seis abas e os cartões do roteiro § 3.4, o
// Próximo passo uma vez só, o cabeçalho, cada cartão com a própria falha, a tarefa rápida, os documentos, o envio de
// um imóvel que combina, os endereços antigos e, o principal, nada de um cliente na ficha de outro.
// Os primitivos não estão registrados aqui: o teste mede a estrutura e os dados entregues a eles. Sem Playwright, pula.

const PREPARO = () => {
  const w = window as any;
  w.espera = (ms = 90) => new Promise((ok) => setTimeout(ok, ms));
  /** Espera a condição valer; não valendo, o teste falha dizendo qual. */
  w.ate = async (condicao: () => unknown) => {
    // `performance`, e não `Date`: o relógio da página é fixo.
    for (const fim = performance.now() + 4000; performance.now() < fim; await w.espera(15)) if (condicao()) return;
    throw new Error(`não aconteceu: ${condicao}`);
  };
  /** O que a rota nunca deveria devolver: se um dia devolver, a ficha não mostra. */
  w.MANDATO = { recuo_c: 111100000, alvo_c: 122200000, batna: 'Outro comprador à espera' };
  w.CLIENTES = { 101: 'Ana', 102: 'Bruno' };
  w.FALHAR = [];
  w.PRESAS = {};
  w.escritas = [];
  w.lidas = [];
  // Tudo diferente por cliente e por negócio, para um vazamento aparecer. O teste troca o que precisar.
  w.CADASTRO = {};
  w.NEGOCIOS = {};
  w.NEGOCIACOES = {};
  w.SELECOES = {};
  w.NAO_LIDAS = {};
  w.FICHA = {};
  w.DOCUMENTOS = {};
  w.PRENDER = () => null;
  w.documentosDe = (nid: string) => (w.DOCUMENTOS[nid] ??= [{ id: 1, nome: `RG do ${nid}`, feito: true, feito_em: '2026-12-05T12:00:00Z' }, { id: 2, nome: `Renda do ${nid}`, feito: false, feito_em: null }]);
  w.avisos = [];
  w.alertas = [];
  w.copias = [];
  w.abertas = [];
  w.open = (url: string) => (w.abertas.push(url), null);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x: string) => void w.copias.push(x) } });
  const base = w.urbiVerso.api;
  const ficha = (id: number) => {
    const n = w.CLIENTES[id];
    const dia = (d: string) => `2026-12-${d}:00:00Z`;
    return {
      contato: { id, nome: `${n} Souza`, telefone: '+5561999990001', email: `${n.toLowerCase()}@exemplo.com`, papeis: 'comprador', temperatura: 'quente', temperatura_motivo: `motivo ${n}`,
        origem_canal: 'instagram', origem_campanha: null, primeiro_contato_em: dia('01T12'), criado_em: dia('01T12'), ultimo_contato_em: new Date().toISOString(), proximo_passo: null, proximo_passo_em: null,
        observacoes: `observações ${n}`, perfil_busca: { tipos: ['casa'], quartos: 4, regioes: ['Lago Norte'] }, ...w.CADASTRO[id] },
      negocios: w.NEGOCIOS[id] ?? [{ id: id * 10, titulo: `Compra ${n}`, pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta', valor_estimado_c: 145000000, imovel_id: 7, imovel_codigo: `IM-${n}` }],
      atividades: [
        { id: id * 10 + 1, tipo: 'tarefa', titulo: `Tarefa ${n}`, quando: dia('30T12'), status: 'pendente', criada_por_agente: false },
        { id: id * 10 + 2, tipo: 'visita', titulo: 'Visita', quando: dia('10T12'), status: 'pendente' },
      ],
      visitas: [{ id: 1, atividade_id: id * 10 + 2, imovel_id: 7, imovel_codigo: `IM-${n}`, imovel_titulo: `Casa ${n}`, feedback_nota: null, feedback_texto: null }],
      linha_do_tempo: [
        { id: 3, tipo: 'contato.nota', resumo: `Nota ${n}`, ocorrido_em: dia('05T15'), autor_papel: 'corretor', autor_id: 1 },
        { id: 2, tipo: 'atividade.criada', resumo: `Lembrete ${n}`, ocorrido_em: dia('05T12'), autor_papel: 'mensageiro' },
        { id: 1, tipo: 'lead.recebido', resumo: `Chegou ${n}`, ocorrido_em: dia('01T12'), autor_papel: 'sistema' },
      ],
      consentimento: null, consentimento_declarado: null, classificacoes: [], estado: 'proposta',
      abordagem: { abordagem: `Ligar para ${n}`, canal_sugerido: 'whatsapp', vence_em: null, prazo_horas: 24, negocio_id: id * 10, vencida: false, etapa_nome: 'Proposta' },
      ...w.FICHA[id],
    };
  };
  const responder = (metodo: string, caminho: string, corpo: any, cid: number): unknown => {
    const quem = w.CLIENTES[cid];
    const m = /^\/contatos\/(\d+)(\/.*)?$/.exec(caminho);
    if (m) {
      const id = Number(m[1]);
      const n = w.CLIENTES[id];
      if (!m[2] && metodo === 'GET') return ficha(id);
      if (m[2] === '/ia') return { resumo: !!w.IA, mensagem: false };
      if (m[2] === '/resumo-ia' || m[2] === '/resumo') return { resumo: `Resumo ${n}` };
      if (m[2] === '/portal') return { ativo: true, link: `/c?t=${n}`, criado_em: '2026-12-01T12:00:00Z', ultimo_acesso_em: null };
      if (m[2] === '/mensagem-sugerida') return { mensagem: `Mensagem para ${n}`, ia: false };
      if (m[2] === '/tarefas-cliente') return { dados: [{ id: 1, texto: `Pendência ${n}`, feita_em: null }] };
      if (m[2] === '/imoveis-que-combinam') {
        return w.SEM_PERFIL ? { itens: [], perfil_vazio: true, truncado: false }
          : { itens: [1, 2, 3, 4].map((i) => ({ id: i, codigo: `C-${i}`, titulo: `Combina ${n} ${i}`, bairro: null, preco_c: 100000000, area_m2: 200, motivos: ['tipo'], enviado_em: null })), perfil_vazio: false, truncado: false };
      }
      return { id };
    }
    if (caminho === '/envios') return metodo === 'POST' ? { id: 1, mensagem: w.MENSAGEM_ENVIO ?? null } : { dados: [{ id: 1, tipo: 'imovel', canal: 'whatsapp', imovel_id: 7, imovel_codigo: `EN-${quem}`, imovel_titulo: `Enviado ${quem}`, enviado_em: '2026-12-04T12:00:00Z', cliques: 0 }] };
    if (caminho === '/selecoes' && metodo === 'POST') return { selecao: { id: 2 }, link: '/s?t=2' };
    if (caminho === '/imoveis') return { dados: [{ id: 1, codigo: 'C-1', titulo: 'Casa', tipo: 'casa', autorizacao_vigente: true }], total: 1, paginas: 1 };
    if (caminho === '/conversas') return { conversa: w.NAO_LIDAS[cid] ? { id: cid, nao_lidas: w.NAO_LIDAS[cid] } : null };
    if (caminho === '/selecoes') return { dados: w.SELECOES[cid] ?? [{ id: 1, titulo: `Imóveis para ${quem}`, enviada_em: '2026-12-04T12:00:00Z', expira_em: '2026-12-29T12:00:00Z', valida: true, link: '/s?t=1', itens: [{ imovel_id: 7, imovel_codigo: 'IM-7', reacao: 'gostei' }] }] };
    if (caminho === '/negociacoes') return { dados: w.NEGOCIACOES[cid] ?? [{ id: 9, contato_nome: 'X', imovel_titulo: `Casa em negociação ${quem}`, estado: 'aguardando_corretor', conduzida_por: 'ia', ultima_oferta_c: 132000000, preco_pedido_c: 145000000, rodadas: 2, ...w.MANDATO }], total: 1 };
    if (caminho === '/funil/etapas') return { etapas: [{ id: 1, pipeline: 'compra', nome: 'Proposta', tipo: 'aberta', ordem: 1, ativa: true, probabilidade: 0.6 }, { id: 2, pipeline: 'compra', nome: 'Perdida', tipo: 'perdida', ordem: 2, ativa: true }] };
    const d = /^\/negocios\/(\d+)\/documentos(?:\/(\d+)(\/remover)?)?$/.exec(caminho);
    if (d) {
      const lista = w.documentosDe(d[1]);
      if (metodo === 'POST') lista.push({ id: 3, nome: corpo.nome, feito: false, feito_em: null });
      if (metodo === 'PATCH') {
        w.DOCUMENTOS[d[1]] = d[3] ? lista.filter((x: any) => x.id !== Number(d[2]))
          : lista.map((x: any) => (x.id === Number(d[2]) ? { ...x, feito: corpo.feito, feito_em: corpo.feito ? '2026-12-20T12:00:00Z' : null } : x));
      }
      const itens = w.documentosDe(d[1]);
      return { feitos: itens.filter((x: any) => x.feito).length, total: itens.length, texto: '', itens };
    }
    if (/^\/negocios\/\d+$/.test(caminho) && metodo === 'PATCH') return w.aoMudarNegocio?.(Number(caminho.split('/')[2]), corpo) ?? { id: 1 };
    return undefined;
  };
  w.urbiVerso.api = async (rota: string, opcoes?: any) => {
    const [caminho, busca] = rota.split('?');
    const metodo = opcoes?.method ?? 'GET';
    const corpo = opcoes?.body ? JSON.parse(opcoes.body) : null;
    const cid = Number(new URLSearchParams(busca).get('contato_id')) || corpo?.contato_id;
    if (metodo === 'GET') w.lidas.push(rota);
    if (metodo !== 'GET') w.escritas.push([metodo, caminho, corpo]);
    if (w.PRESAS[`${metodo} ${caminho}`]) await w.PRESAS[`${metodo} ${caminho}`];
    await w.PRENDER(metodo, rota);
    if (w.FALHAR.includes(`${metodo} ${caminho}`)) throw Object.assign(new Error('Recusado pelo servidor.'), { status: 502 });
    return responder(metodo, caminho, corpo, cid) ?? base(rota, opcoes);
  };
  // O texto da ficha: o que está nas sombras, nos atributos de título e nas linhas que o `urbi-lista` desenharia.
  w.texto = (raiz: any) => {
    const partes: string[] = [];
    const andar = (n: any) => {
      if (n.nodeType === 3) partes.push(n.textContent);
      if (n.nodeType === 1) for (const a of ['titulo', 'rotulo', 'valor', 'label', 'mensagem', 'nome']) if (n.getAttribute(a)) partes.push(n.getAttribute(a));
      if (n.localName === 'urbi-lista') for (const i of n.itens ?? []) andar(w.desenhada(n, i));
      if (n.shadowRoot) andar(n.shadowRoot);
      for (const f of n.childNodes) andar(f);
    };
    if (raiz) andar(raiz);
    return partes.join(' ').replace(/\s+/g, ' ').trim();
  };
  // Uma linha da lista no DOM: o template do lit já traz o `render` dele em `render_item`.
  w.desenhada = (lista: any, item: any) => {
    const d = document.createElement('div');
    w.lit(lista.render_item(item), d);
    return d;
  };
  w.foco = () => w.achar('pc-ficha-contato-foco');
  w.passo = () => w.achar('pc-ficha-contato-passo');
  w.lado = () => w.achar('pc-ficha-contato-contexto');
  w.tudoDaFicha = () => [w.foco(), w.passo(), w.lado()].map(w.texto).join(' ');
  w.fundo = (sel: string, n: any = w.app.shadowRoot): any[] => [...n.querySelectorAll('*')].flatMap((e: any) => [...(e.matches(sel) ? [e] : []), ...(e.shadowRoot ? w.fundo(sel, e.shadowRoot) : [])]);
  w.cartoes = (raiz: any) => w.fundo('urbi-card', raiz.shadowRoot).map((c: any) => c.getAttribute('titulo'));
  w.aba = async (id: string) => {
    w.fundo('urbi-abas', w.foco().shadowRoot)[0].dispatchEvent(new CustomEvent('urbi:aba-selecionar', { detail: { id }, bubbles: true, composed: true }));
    await w.espera();
  };
  w.digitar = async (raiz: any, rotulo: string, valor: string, enter = true) => {
    const c = w.fundo(`urbi-input[label="${rotulo}"]`, raiz.shadowRoot)[0];
    c.dispatchEvent(new CustomEvent('urbi:input-change', { detail: { valor } }));
    if (enter) c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await w.espera();
    return c;
  };
  // Botões e itens de menu de um cartão (inclusive os das linhas), pelo rótulo.
  w.cartao = (titulo: string) => w.fundo('urbi-card').find((c: any) => c.getAttribute('titulo') === titulo);
  w.controles = (c: any) => {
    const linhas = [...c.querySelectorAll('urbi-lista')].flatMap((l: any) => (l.itens ?? []).map((i: any) => w.desenhada(l, i)));
    return [c, ...linhas].flatMap((n: any) => [...n.querySelectorAll('urbi-botao:not([slot="trigger"]), urbi-dropdown-item')]);
  };
  w.rotulos = (c: any, sel: string) => w.controles(c).filter((e: any) => e.matches(sel)).map((e: any) => e.textContent.trim());
  w.tocar = async (c: any, rotulo: string, ms?: number) => {
    const e = w.controles(c).find((x: any) => x.textContent.trim() === rotulo);
    if (!e) throw new Error(`não achei "${rotulo}"`);
    e.dispatchEvent(e.localName === 'urbi-botao' ? new MouseEvent('click', { bubbles: true, composed: true }) : new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
    await w.espera(ms);
  };
  // Prende os pedidos escolhidos até o teste soltar.
  w.prender = (quais: (metodo: string, rota: string) => boolean) => {
    let soltar = () => {};
    const presa = new Promise<void>((ok) => (soltar = ok));
    w.PRENDER = (m: string, r: string) => (quais(m, r) ? presa : null);
    return () => ((w.PRENDER = () => null), soltar());
  };
  w.daAna = (_m: string, r: string) => /^\/contatos\/101\b|contato_id=101\b|^\/negocios\/1010\b/.test(r);
};

/** As datas das fixtures são fixas: com o relógio solto, "Hoje", "Ontem" e o ano mudam conforme o dia da execução. */
const AGORA = '2026-12-23T15:00:00Z';

type Caso = (pagina: any, ir: (sub: string) => Promise<void>) => Promise<void>;
/** `relogio`: o fuso da conta (`GET /conta`) e o do navegador. */
async function naFicha(t: any, caso: Caso, viewport = { width: 1440, height: 900 }, relogio?: { conta: string; navegador: string }) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.setViewportSize(viewport);
    await pagina.clock.setFixedTime(AGORA);
    if (relogio) {
      await (await pagina.context().newCDPSession(pagina)).send('Emulation.setTimezoneOverride', { timezoneId: relogio.navegador });
      // O app lê `GET /conta` ao nascer, antes do PREPARO.
      await pagina.addInitScript((fuso: string) => {
        let shell: any;
        Object.defineProperty(window, 'urbiVerso', { configurable: true, get: () => shell, set: (v) => {
          const api = v.api;
          v.api = async (rota: string, o?: unknown) => (rota === '/conta' ? { ...(await api(rota, o)), fuso } : api(rota, o));
          shell = v;
        } });
      }, relogio.conta);
    }
    await pagina.goto(`${ORIGEM}/portal_corretor/imoveis`);
    await pagina.waitForTimeout(100);
    await pagina.evaluate(PREPARO);
    await caso(pagina, async (sub) => {
      await pagina.evaluate((s: string) => (window as any).urbiVerso.navegarSub(s), sub);
      await pagina.waitForTimeout(200);
    });
    assert.deepEqual(erros, [], 'nenhum erro na página');
  } finally {
    await navegador.close();
  }
}

const ABAS = ['Visão geral', 'Atividade', 'Imóveis', 'Negócio', 'Conversa', 'Dados'];
const CARTOES: Record<string, string[]> = {
  geral: ['Resumo', 'Imóveis que combinam', 'Últimas atividades'],
  imoveis: ['Combinam com o que procura', 'Enviados', 'Seleções'],
  negocio: ['Negócio', 'Negociação', 'Visitas', 'Documentos'],
  dados: ['Cadastro', 'O que procura', 'Portal do cliente', 'Privacidade'],
};
const MANDATO = /recuo|batna|\balvo\b|1\.111\.000|1\.222\.000|1,11 mi|1,22 mi|Outro comprador/i;

test('Ficha: seis abas com os cartões do roteiro, nenhum cartão fora delas, e "Próximo passo" uma vez só', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = { abas: {} };
      const abas = () => w.fundo('urbi-abas', w.foco().shadowRoot)[0];
      saida.rotulos = abas().abas.map((a: any) => a.label);
      saida.ativa = abas().getAttribute('ativa');
      saida.faixa = w.fundo('urbi-kpi', w.foco().shadowRoot).map((k: any) => [k.getAttribute('rotulo'), k.getAttribute('valor')]);
      saida.lateral = [...w.cartoes(w.passo()), ...w.cartoes(w.lado())];
      const app = w.app.shadowRoot;
      for (const id of ['geral', 'atividade', 'imoveis', 'negocio', 'dados']) {
        await w.aba(id);
        const dentro = w.fundo('urbi-card', w.foco().shadowRoot);
        saida.abas[id] = {
          cartoes: w.cartoes(w.foco()),
          fora: dentro.filter((c: any) => !c.closest('urbi-abas') && !['PC-FICHA-COMBINAM', 'PC-FICHA-NEGOCIACAO', 'PC-FICHA-DOCUMENTOS', 'PC-SELECOES-CLIENTE'].includes(c.getRootNode().host?.tagName)).length,
          passos: (w.tudoDaFicha().match(/Próximo passo/g) ?? []).length,
          fileiras: w.fundo('urbi-chips-atalho', w.foco().shadowRoot).length,
          primarias: w.fundo('urbi-botao:not([variante])', w.foco().shadowRoot).length,
          estilos: w.fundo('[style]', app).filter((e: any) => /^pc-(ficha|selecoes)/.test(e.localName) || /^PC-(FICHA|SELECOES)/.test(e.getRootNode().host?.tagName ?? '')).length,
        };
      }
      return saida;
    });
    assert.deepEqual([r.rotulos, r.ativa], [ABAS, 'geral']);
    assert.deepEqual(r.faixa.map((c: string[]) => c[0]), ['Etapa', 'O que procura', 'Imóvel em foco', 'Próxima visita']);
    assert.deepEqual(r.faixa.slice(0, 3).map((c: string[]) => c[1]), ['Proposta', 'Casa 4 quartos', 'Casa Ana']);
    assert.deepEqual(r.lateral, ['Próximo passo', 'Tarefas', 'Contato']);
    for (const [aba, cartoes] of Object.entries(CARTOES)) assert.deepEqual(r.abas[aba].cartoes, cartoes, aba);
    assert.deepEqual(r.abas.atividade.cartoes, ['Sábado, 5 de dezembro', 'Terça, 1 de dezembro'], 'um cartão por dia');
    for (const [aba, a] of Object.entries<any>(r.abas)) {
      assert.deepEqual([a.fora, a.passos, a.primarias, a.estilos], [0, 1, 0, 0], `${aba}: cartão fora das abas, "Próximo passo", primária na principal, style=`);
      assert.equal(a.fileiras, aba === 'atividade' ? 1 : 0, `${aba}: fileiras de filtros`);
    }
  });
});

test('Ficha: o cabeçalho traz o nome, a frase e as ações; "Marcar como perdido" pede o motivo e grava a etapa de perda', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const c = w.foco().ficha.cabecalho();
      w.urbiVerso.formulario = async (a: any) => ((w.pedido = [a.titulo, a.campos.map((x: any) => x.nome)]), { motivo: a.campos[0].opcoes[0].valor });
      c.acoes.find((a: any) => a.rotulo === 'Marcar como perdido').aoEscolher();
      await w.espera(200);
      return { titulo: c.titulo, sub: c.subtitulo, acoes: c.acoes.map((a: any) => [a.rotulo, !!a.noMenu]), naTela: w.tudo().includes('Ana Souza'), pedido: w.pedido, escritas: w.escritas };
    });
    assert.equal(r.titulo, 'Ana Souza');
    assert.match(r.sub, /^Quente · .+ · chegou pelo Instagram · último contato /);
    assert.deepEqual(r.acoes, [['Mensagem', false], ...['Ligar', 'Abrir o WhatsApp', 'Mandar um e-mail', 'Marcar visita', 'Enviar uma seleção de imóveis', 'Mudar de etapa', 'Editar o cadastro', 'Marcar como perdido'].map((x) => [x, true])]);
    assert.equal(r.naTela, true, 'o app redesenha o cabeçalho quando a ficha carrega');
    assert.deepEqual(r.pedido, ['Por que perdeu?', ['motivo']]);
    assert.equal(r.escritas.length, 1);
    assert.deepEqual([r.escritas[0][0], r.escritas[0][1], r.escritas[0][2].etapa_id, !!r.escritas[0][2].motivo_perda], ['PATCH', '/negocios/1010', 2, true]);
  });
});

test('Ficha: trocar rápido de cliente, com tudo do anterior ainda em voo, não mostra nada dele em nenhuma aba', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    for (const secao of ['geral', 'atividade', 'imoveis', 'negocio', 'dados']) {
      await ir('/imoveis');
      const r = await pagina.evaluate(async (s: string) => {
        const w = window as any;
        w.NAO_LIDAS = { 101: 7 };
        const abas = () => w.fundo('urbi-abas', w.foco().shadowRoot).flatMap((x: any) => x.abas.map((a: any) => a.label)).join(' ');
        const ler = () => `${w.tudoDaFicha()} ${abas()}`;
        // Na primeira volta a ficha da Ana abre inteira e pede de novo; na segunda, nada dela chegou ainda.
        const voltas: any[] = [];
        for (const aberta of [true, false]) {
          w.urbiVerso.navegarSub('/imoveis');
          await w.espera(30);
          let soltar = aberta ? () => {} : w.prender(w.daAna);
          w.lidas = [];
          w.urbiVerso.navegarSub(`/clientes?item=101&secao=${s}`);
          await w.espera();
          const viuAna = /Ana/.test(ler());
          if (aberta) {
            soltar = w.prender(w.daAna);
            void w.foco().ficha.carregar();
          }
          const pedidas = w.lidas.map((x: string) => x.split('&')[0]);
          w.urbiVerso.navegarSub(`/clientes?item=102&secao=${s}`);
          await new Promise((ok) => setTimeout(ok));
          const logo = ler();
          await w.espera();
          soltar();
          await w.espera(150);
          voltas.push({ aberta, viuAna, pedidas, logo, depois: ler(), titulo: w.foco().ficha.cabecalho().titulo });
        }
        return voltas;
      }, secao);
      for (const v of r) {
        const onde = `${secao}, Ana ${v.aberta ? 'já aberta' : 'presa desde a abertura'}`;
        assert.equal(v.viuAna, v.aberta, `${onde}: o teste viu (ou não) a ficha da Ana`);
        for (const rota of ['/contatos/101', '/envios?contato_id=101', '/conversas?contato_id=101', '/negociacoes?contato_id=101']) assert.ok(v.pedidas.includes(rota), `${onde}: pediu ${rota}`);
        assert.doesNotMatch(v.logo, /Ana|ana@|1010|Conversa 7/, `${onde}: logo depois da troca`);
        assert.doesNotMatch(v.depois, /Ana|ana@|1010|Conversa 7/, `${onde}: depois da resposta atrasada`);
        assert.match(v.depois, /Bruno/, onde);
        assert.equal(v.titulo, 'Bruno Souza');
      }
    }
  });
});

test('Ficha: um cartão que falha mostra "Tentar de novo" e não derruba os outros', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => ((window as any).FALHAR = ['GET /negociacoes', 'GET /envios', 'GET /selecoes', 'GET /contatos/101/portal', 'GET /contatos/101/imoveis-que-combinam', 'GET /negocios/1010/documentos', 'GET /funil/etapas']));
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const comErro = () => w.fundo('urbi-card', w.foco().shadowRoot).filter((c: any) => c.querySelector('urbi-estado-vazio, urbi-banner, urbi-erro, urbi-estado-erro') || /Não foi possível/.test(w.texto(c))).map((c: any) => c.getAttribute('titulo'));
      for (const id of ['geral', 'imoveis', 'negocio', 'dados']) {
        await w.aba(id);
        saida[id] = [w.cartoes(w.foco()), comErro()];
      }
      // Tentar de novo, com o servidor de volta: só o cartão relê.
      await w.aba('negocio');
      w.FALHAR = [];
      await w.tocar(w.cartao('Documentos'), 'Tentar de novo');
      await w.ate(() => !comErro().includes('Documentos'));
      saida.depois = comErro();
      return saida;
    });
    for (const [aba, cartoes] of Object.entries(CARTOES)) assert.deepEqual(r[aba][0], cartoes, `${aba}: todos os cartões seguem lá`);
    assert.deepEqual(r.geral[1], ['Imóveis que combinam']);
    assert.deepEqual(r.imoveis[1], ['Combinam com o que procura', 'Enviados', 'Seleções']);
    assert.deepEqual(r.negocio[1], ['Negociação', 'Documentos']);
    assert.deepEqual(r.dados[1], ['Portal do cliente']);
    assert.deepEqual(r.depois, ['Negociação'], 'o cartão que voltou a responder sai do erro');
  });
});

test('Ficha: o "Tentar de novo" de cada cartão relê o que ele mostra e só ele sai do erro', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const CASOS: [string, string, string, RegExp][] = [
      ['geral', 'Imóveis que combinam', 'GET /contatos/101/imoveis-que-combinam', /Combina Ana 1/],
      ['imoveis', 'Combinam com o que procura', 'GET /contatos/101/imoveis-que-combinam', /Combina Ana 1/],
      ['imoveis', 'Enviados', 'GET /envios', /Enviado Ana/],
      ['imoveis', 'Seleções', 'GET /selecoes', /Imóveis para Ana/],
      ['negocio', 'Negociação', 'GET /negociacoes', /Casa em negociação Ana/],
      ['negocio', 'Documentos', 'GET /negocios/1010/documentos', /RG do 1010/],
      ['dados', 'Portal do cliente', 'GET /contatos/101/portal', /Pendência Ana/],
    ];
    const rotas = [...new Set(CASOS.map((c) => c[2]))];
    for (const [aba, cartao, rota, mostra] of CASOS) {
      const r = await pagina.evaluate(async ([aba, cartao, rota, rotas]: any) => {
        const w = window as any;
        const comErro = () => w.fundo('urbi-card', w.foco().shadowRoot).filter((c: any) => c.querySelector('urbi-banner[variante="erro"]')).map((c: any) => c.getAttribute('titulo'));
        w.FALHAR = rotas;
        await w.aba('atividade');
        await w.foco().ficha.carregar();
        await w.aba(aba);
        await w.ate(() => comErro().includes(cartao));
        const antes = comErro();
        w.FALHAR = rotas.filter((x: string) => x !== rota);
        await w.tocar(w.cartao(cartao), 'Tentar de novo');
        await w.ate(() => !comErro().includes(cartao) && !w.cartao(cartao).querySelector('urbi-loading'));
        return { antes, depois: comErro(), texto: w.texto(w.cartao(cartao)) };
      }, [aba, cartao, rota, rotas]);
      assert.deepEqual(r.depois, r.antes.filter((x: string) => x !== cartao), `${cartao}: os outros seguem no erro`);
      assert.match(r.texto, mostra, cartao);
    }
  });
});

test('Ficha: tarefa rápida e "Registrar um contato" gravam com Enter; vazio não envia; recusado, o texto fica', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=atividade');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      w.avisos = [];
      await w.digitar(w.lado(), 'Nova tarefa', '   ');
      await w.digitar(w.foco(), 'Registrar um contato', '');
      saida.vazio = w.escritas.length;
      const lidas = () => w.foco().ficha.s;
      w.respondeTarefa = { id: 9, contato_id: 101 };
      const api = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => (rota === '/atividades' && !w.FALHAR.includes('POST /atividades') ? (await api(rota, o), w.respondeTarefa) : api(rota, o));
      await w.digitar(w.lado(), 'Nova tarefa', ' Ligar para o banco ');
      saida.tarefa = [w.escritas.at(-1), lidas().tarefa, [...w.avisos]];
      await w.digitar(w.foco(), 'Registrar um contato', 'Conversamos por telefone');
      saida.nota = [w.escritas.at(-1), lidas().nota];
      w.FALHAR = ['POST /atividades', 'POST /contatos/101/notas'];
      await w.digitar(w.lado(), 'Nova tarefa', 'Outra');
      await w.digitar(w.foco(), 'Registrar um contato', 'Mais uma');
      saida.recusado = [lidas().tarefa, lidas().erroTarefa, lidas().nota, lidas().erroNota];
      // Marcar conclui; recusado, a caixa volta a ficar aberta.
      w.FALHAR = ['PATCH /atividades/1011'];
      const caixa = () => w.fundo('urbi-checkbox', w.lado().shadowRoot)[0];
      saida.caixa = caixa().getAttribute('label');
      caixa().dispatchEvent(new CustomEvent('urbi:checkbox-change', { detail: { marcado: true } }));
      await w.espera();
      saida.concluir = [w.escritas.at(-1).slice(0, 2), caixa().hasAttribute('marcado')];
      return saida;
    });
    assert.equal(r.vazio, 0);
    const [[metodo, rota, corpo], campo, avisos] = r.tarefa;
    assert.deepEqual([metodo, rota, corpo.tipo, corpo.titulo, corpo.contato_id, campo], ['POST', '/atividades', 'tarefa', 'Ligar para o banco', 101, '']);
    assert.match(avisos[0], /^Tarefa criada para (hoje|amanhã)/);
    assert.deepEqual(r.nota, [['POST', '/contatos/101/notas', { texto: 'Conversamos por telefone' }], '']);
    assert.deepEqual([r.recusado[0], r.recusado[2]], ['Outra', 'Mais uma']);
    assert.ok(r.recusado[1] && r.recusado[3], 'o erro aparece no campo');
    assert.match(r.caixa, /^Tarefa Ana/);
    assert.equal(r.concluir[1], false);
    assert.match(r.concluir[0][1], /^\/atividades\/1011/);
  });
});

test('Ficha: Imóveis que combinam envia com um toque, mostra três na Visão geral e, sem perfil, diz o que falta', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const cartao = () => w.fundo('pc-ficha-combinam', w.foco().shadowRoot)[0];
      const itens = () => cartao().shadowRoot.querySelector('urbi-lista')?.itens.length ?? 0;
      const saida: any = { resumido: itens() };
      const l = cartao().shadowRoot.querySelector('urbi-lista');
      w.desenhada(l, l.itens[0]).querySelector('urbi-botao').click();
      await w.espera();
      saida.envio = w.escritas;
      await w.aba('imoveis');
      saida.inteiro = itens();
      w.SEM_PERFIL = true;
      await cartao().carregar();
      await w.espera();
      saida.semPerfil = w.texto(cartao());
      return saida;
    });
    assert.deepEqual([r.resumido, r.inteiro], [3, 4]);
    assert.deepEqual(r.envio, [['POST', '/envios', { contato_id: 101, tipo: 'imovel', imovel_id: 1, canal: 'whatsapp' }]]);
    assert.match(r.semPerfil, /Diga o que a pessoa procura para ver os imóveis que combinam\. Editar o que procura/);
  });
});

test('Ficha: documentos do negócio marcam, desmarcam e contam; a negociação e as visitas não mostram o mandato', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const docs = () => w.fundo('pc-ficha-documentos', w.foco().shadowRoot)[0];
      const saida: any = { antes: w.texto(docs()) };
      const l = docs().shadowRoot.querySelector('urbi-lista');
      w.desenhada(l, l.itens[1]).querySelector('urbi-botao[variante="secundario"]').click();
      await w.espera();
      saida.depois = w.texto(docs());
      saida.escritas = w.escritas;
      saida.aba = w.texto(w.foco());
      return saida;
    });
    assert.match(r.antes, /1 de 2 recebidos\./);
    assert.match(r.depois, /2 de 2 recebidos\./);
    assert.deepEqual(r.escritas, [['PATCH', '/negocios/1010/documentos/2', { feito: true }]]);
    for (const p of [/Casa em negociação/, /R\$ 1,32 mi|R\$ 1\.320\.000/, /rodada 2 · .*%.* A vez é de/, /Registrar o retorno/, /Comissão deste negócio/, /60%/]) assert.match(r.aba, p);
    assert.doesNotMatch(r.aba, MANDATO);
  });
});

test('Ficha: os endereços de antes abrem a aba que ficou com o assunto', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    const casos = { resumo: 'geral', linha: 'atividade', enviados: 'imoveis', negocios: 'negocio', negociacao: 'negocio', conversa: 'conversa', dados: 'dados', xyz: 'geral' };
    for (const [antiga, nova] of Object.entries(casos)) {
      await ir('/imoveis');
      await ir(`/clientes?item=101&secao=${antiga}`);
      assert.equal(await pagina.evaluate(() => (window as any).fundo('urbi-abas', (window as any).foco().shadowRoot)[0].getAttribute('ativa')), nova, antiga);
    }
  });
});

test('Ficha no celular: o Próximo passo abre a tela, a faixa só aparece na Visão geral e a lateral fecha', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const faixa = () => w.fundo('urbi-kpi', w.foco().shadowRoot).length;
      const antes = (a: any, b: any) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const saida: any = { geral: faixa(), ordem: [antes(w.passo(), w.foco()), antes(w.foco(), w.lado())] };
      await w.aba('dados');
      saida.dados = faixa();
      return saida;
    });
    assert.deepEqual(r, { geral: 4, ordem: [true, true], dados: 0 });
  }, { width: 390, height: 844 });
});

/** Dois negócios da Ana em andamento; "Mudar etapa" põe o mexido na frente, e a perda tira o negócio de andamento. */
const DOIS_NEGOCIOS = () => {
  const w = window as any;
  const n = (id: number, titulo: string, desde: string) => ({ id, titulo, pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta', etapa_desde: desde, valor_estimado_c: 100000000, imovel_codigo: null });
  w.NEGOCIOS[101] = [n(1010, 'Casa', '2026-12-02T12:00:00Z'), n(1011, 'Lote', '2026-12-01T12:00:00Z')];
  w.aoMudarNegocio = (id: number, corpo: any) => {
    w.NEGOCIOS[101] = w.NEGOCIOS[101].map((x: any) => (x.id !== id ? x : corpo.etapa_id === 2 ? { ...x, etapa_id: 2, etapa_nome: 'Perdida', etapa_tipo: 'perdida' } : { ...x, etapa_desde: new Date().toISOString() }));
    return { id };
  };
};

test('Ficha: cada cartão de documentos mostra e grava só no negócio do título, com negócio reordenado, perdido e de volta', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(DOIS_NEGOCIOS);
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const docs = () => w.fundo('pc-ficha-documentos', w.foco().shadowRoot).map((e: any) => [e.shadowRoot.querySelector('urbi-card').getAttribute('titulo'), [...new Set(w.texto(e).match(/do \d+/g))].join()]);
      const saida: any = { antes: docs() };
      w.urbiVerso.formulario = async () => ({ etapa_id: '1' });
      await w.tocar(w.cartao('Negócio · Lote'), 'Mudar etapa', 200);
      saida.reordenado = docs();
      const l = w.cartao('Documentos · Lote').querySelector('urbi-lista');
      w.desenhada(l, l.itens[1]).querySelector('urbi-botao[variante="secundario"]').click();
      await w.espera();
      saida.gravou = w.escritas.at(-1);
      // Sai o da frente, e o que fica segue com os dele; volta, e cada um com os seus.
      w.urbiVerso.formulario = async (a: any) => ({ motivo: a.campos[0].opcoes[0].valor });
      await w.tocar(w.cartao('Negócio · Lote'), 'Marcar como perdido', 200);
      saida.perdido = [w.escritas.at(-1), docs()];
      saida.semPerder = w.rotulos(w.cartao('Negócio · Lote'), 'urbi-dropdown-item');
      w.NEGOCIOS[101] = w.NEGOCIOS[101].map((x: any) => ({ ...x, etapa_tipo: 'aberta', etapa_id: 1 })).reverse();
      await w.foco().ficha.carregar();
      await w.espera();
      saida.volta = docs();
      return saida;
    });
    const casa = ['Documentos · Casa', 'do 1010'];
    const lote = ['Documentos · Lote', 'do 1011'];
    assert.deepEqual(r.antes, [casa, lote]);
    assert.deepEqual(r.reordenado, [lote, casa], 'reordenados, cada um com os seus');
    assert.deepEqual(r.gravou, ['PATCH', '/negocios/1011/documentos/2', { feito: true }]);
    assert.deepEqual(r.perdido[0].slice(0, 2), ['PATCH', '/negocios/1011']);
    assert.equal(r.perdido[0][2].etapa_id, 2);
    assert.deepEqual(r.perdido[1], [['Documentos', 'do 1010']]);
    assert.deepEqual(r.semPerder, [], 'perdido não se perde de novo');
    assert.deepEqual(r.volta, [lote, casa]);
  });
});

test('Ficha: com dois negócios, "Mudar de etapa" e "Marcar como perdido" do cabeçalho abrem a aba Negócio e dizem onde escolher', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(DOIS_NEGOCIOS);
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const acao = (x: string) => w.foco().ficha.cabecalho().acoes.find((a: any) => a.rotulo === x).aoEscolher();
      acao('Mudar de etapa');
      await w.espera();
      const aba = w.foco().ficha.s.aba;
      acao('Marcar como perdido');
      await w.espera();
      return { aba, avisos: w.avisos, escritas: w.escritas, cartoes: ['Negócio · Casa', 'Negócio · Lote'].map((c) => w.rotulos(w.cartao(c), 'urbi-botao, urbi-dropdown-item')) };
    });
    assert.equal(r.aba, 'negocio');
    assert.equal(r.avisos.length, 2, 'com a aba já aberta, também avisa');
    assert.match(r.avisos[0], /2 negócios em andamento.*"Mudar etapa"/);
    assert.match(r.avisos[1], /2 negócios em andamento.*"Marcar como perdido", no menu ⋯/);
    assert.deepEqual(r.escritas, []);
    for (const c of r.cartoes) for (const x of ['Mudar etapa', 'Marcar como perdido']) assert.ok(c.includes(x), x);
  });
});

test('Ficha: a ação já entregue ao cabeçalho usa o telefone e o e-mail de agora, mesmo sem o cabeçalho mudar de texto', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const c = w.foco().ficha.cabecalho();
      const antiga = (x: string) => c.acoes.find((a: any) => a.rotulo === x).aoEscolher();
      const naTela = (x: string) => w.fundo('urbi-dropdown-item').find((e: any) => e.textContent.trim() === x).dispatchEvent(new CustomEvent('urbi:dropdown-select', { bubbles: true, composed: true }));
      const acionar = (x: string) => {
        w.abertas = [];
        antiga(x);
        naTela(x);
        return w.abertas;
      };
      w.CADASTRO[101] = { telefone: '+5561988887777' };
      await w.foco().ficha.carregar();
      await w.espera();
      const saida: any = { ligar: acionar('Ligar'), whats: acionar('Abrir o WhatsApp') };
      w.CADASTRO[101] = { ...w.CADASTRO[101], email: 'nova@exemplo.com' };
      await w.foco().ficha.carregar();
      await w.espera();
      saida.email = acionar('Mandar um e-mail');
      const d = w.foco().ficha.cabecalho();
      saida.mesmo = d.titulo === c.titulo && d.subtitulo === c.subtitulo;
      // Editar abre com o cadastro de agora.
      w.urbiVerso.formulario = async (a: any) => ((w.campos = Object.fromEntries(a.campos.map((f: any) => [f.nome, f.valor]))), null);
      antiga('Editar o cadastro');
      await w.espera();
      saida.editar = [w.campos.telefone, w.campos.email];
      return saida;
    });
    assert.equal(r.mesmo, true, 'nada no cabeçalho mudou de texto');
    assert.deepEqual(r.ligar, ['tel:+5561988887777', 'tel:+5561988887777']);
    assert.equal(r.whats.length, 2);
    for (const l of r.whats) assert.match(l, /5561988887777/);
    assert.deepEqual(r.email, ['mailto:nova@exemplo.com', 'mailto:nova@exemplo.com']);
    assert.deepEqual(r.editar, ['+5561988887777', 'nova@exemplo.com']);
  });
});

test('Ficha: o Próximo passo põe a decisão da negociação na frente, sem perder nenhuma ação, e volta ao de sempre sem ela', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    const ler = () =>
      pagina.evaluate(async () => {
        const w = window as any;
        await w.foco().ficha.carregar();
        await w.espera();
        const c = w.cartao('Próximo passo');
        return { texto: w.texto(w.passo()), botoes: w.rotulos(c, 'urbi-botao'), primarias: w.rotulos(c, 'urbi-botao:not([variante])'), menu: w.rotulos(c, 'urbi-dropdown-item') };
      });
    const por = (n: unknown[], ficha: unknown = {}) => pagina.evaluate(([a, b]: any) => ((window as any).NEGOCIACOES[101] = a, (window as any).FICHA[101] = b), [n, ficha]);
    const espera = { id: 9, imovel_titulo: 'Casa do Lago', estado: 'aguardando_corretor', conduzida_por: 'ia', ultima_oferta_c: 132000000, proposta_vale_ate: null, preco_pedido_c: 145000000, recuo_c: 111100000, alvo_c: 122200000, batna: 'Outro comprador à espera' };
    await ir('/clientes?item=101');

    // Com decisão e com abordagem.
    await por([{ ...espera, proposta_vale_ate: '2099-01-10T15:00:00Z' }]);
    const comAbordagem = await ler();
    assert.match(comAbordagem.texto, /A negociação de Casa do Lago espera a sua decisão ?, com a última oferta em R\$ 1\.320\.000 ?\. A última proposta vale até 10 jan 2099/);
    assert.match(comAbordagem.texto, /Abordagem ?: Ligar para Ana · por WhatsApp · etapa Proposta/);
    assert.deepEqual([comAbordagem.botoes, comAbordagem.primarias], [['Decidir'], ['Decidir']], 'nem "Adiar" ao lado');
    assert.deepEqual(comAbordagem.menu, ['Combinar próximo passo', 'Mensagem sugerida', 'Fiz', 'Virar tarefa', 'Adiar']);
    assert.doesNotMatch(comAbordagem.texto, /aceita\b|contraproposta|recuo|alvo/i);
    assert.doesNotMatch(comAbordagem.texto, MANDATO);

    // Com decisão e sem abordagem: sem oferta e sem prazo, nada é inventado; o combinado segue legível.
    await por([{ ...espera, ultima_oferta_c: null }], { abordagem: null });
    const semAbordagem = await ler();
    assert.match(semAbordagem.texto, /espera a sua decisão ?\./);
    assert.doesNotMatch(semAbordagem.texto, /oferta|vale até|venceu|Nada combinado/);
    assert.deepEqual([semAbordagem.botoes, semAbordagem.menu], [['Decidir'], ['Combinar próximo passo', 'Mensagem sugerida']]);
    await pagina.evaluate(() => ((window as any).CADASTRO[101] = { proximo_passo: 'Levar a planta' }));
    assert.match((await ler()).texto, /Combinado ?: Levar a planta/);
    await pagina.evaluate(() => ((window as any).CADASTRO[101] = {}));

    // Sem decisão: a que o corretor conduz ('ativa') e a do cliente não são decisão pendente.
    await por([{ ...espera, estado: 'ativa', conduzida_por: 'corretor' }, { ...espera, id: 8, estado: 'aguardando_cliente' }]);
    const sem = await ler();
    assert.doesNotMatch(sem.texto, /decisão|negociação/i);
    assert.deepEqual([sem.botoes, sem.menu], [['Mensagem sugerida', 'Adiar'], ['Combinar próximo passo', 'Fiz', 'Virar tarefa']]);

    // A leitura falhou: como sem decisão (nem com a que já estava na tela), e o cartão Negociação diz a falha e tenta de novo.
    await por([espera]);
    await ler();
    await pagina.evaluate(() => ((window as any).FALHAR = ['GET /negociacoes']));
    const falhou = await ler();
    assert.equal(falhou.texto, `${sem.texto} Não deu para conferir se há negociação esperando a sua decisão. Tentar de novo`);
    assert.deepEqual([falhou.botoes, falhou.primarias, falhou.menu], [[...sem.botoes, 'Tentar de novo'], sem.primarias, sem.menu]);
    const cartao = await pagina.evaluate(async () => {
      const w = window as any;
      await w.aba('negocio');
      const el = w.fundo('pc-ficha-negociacao')[0];
      const saida: any = { falha: w.texto(el) };
      w.FALHAR = [];
      w.lidas = [];
      el.dispatchEvent(new CustomEvent('tentar'));
      await w.espera();
      return { ...saida, depois: w.texto(el), lidas: w.lidas, passo: w.rotulos(w.cartao('Próximo passo'), 'urbi-botao') };
    });
    assert.match(cartao.falha, /Não foi possível ler as negociações/);
    assert.match(cartao.depois, /Casa do Lago/);
    assert.equal(cartao.lidas.length, 1, 'só as negociações são relidas');
    assert.deepEqual(cartao.passo, ['Decidir']);

    // O "Tentar de novo" do próprio Próximo passo relê só as negociações.
    const doPasso = await pagina.evaluate(async () => {
      const w = window as any;
      const passo = () => w.cartao('Próximo passo');
      w.FALHAR = ['GET /negociacoes'];
      await w.foco().ficha.carregar();
      await w.ate(() => w.rotulos(passo(), 'urbi-botao').includes('Tentar de novo'));
      w.FALHAR = [];
      w.lidas = [];
      await w.tocar(passo(), 'Tentar de novo');
      await w.ate(() => w.rotulos(passo(), 'urbi-botao').includes('Decidir'));
      return [w.lidas.map((x: string) => x.split('?')[0]), w.rotulos(passo(), 'urbi-botao')];
    });
    assert.deepEqual(doPasso, [['/negociacoes'], ['Decidir']]);

    // Mais de uma esperando: a que vence antes; sem prazo, a mais recente (a primeira da rota).
    await por([{ ...espera, id: 1, imovel_titulo: 'Sem prazo' }, { ...espera, id: 2, imovel_titulo: 'Depois', proposta_vale_ate: '2099-03-01T12:00:00Z' }, { ...espera, id: 3, imovel_titulo: 'Antes', proposta_vale_ate: '2099-02-01T12:00:00Z' }]);
    assert.match((await ler()).texto, /A negociação de Antes espera/);
    await por([{ ...espera, id: 5, imovel_titulo: 'Recente' }, { ...espera, id: 4, imovel_titulo: 'Antiga' }]);
    assert.match((await ler()).texto, /A negociação de Recente espera/);
    assert.match(await pagina.evaluate(async () => {
      const w = window as any;
      await w.tocar(w.cartao('Próximo passo'), 'Decidir');
      return location.search;
    }), /visao=negociacoes&item=5$/, 'Decidir abre a negociação');
  });
});

test('Ficha: com a mensagem sugerida aberta (?sugerir=1), "Decidir" segue a principal e "Adiar" continua no menu', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    const ler = () => pagina.evaluate(() => {
      const w = window as any;
      const c = w.cartao('Próximo passo');
      return { texto: w.texto(w.passo()), primarias: w.rotulos(c, 'urbi-botao:not([variante])'), botoes: w.rotulos(c, 'urbi-botao'), menu: w.rotulos(c, 'urbi-dropdown-item') };
    });
    await ir('/clientes?item=101&sugerir=1');
    const com = await ler();
    assert.match(com.texto, /Mensagem para Ana/);
    assert.deepEqual([com.primarias, com.botoes], [['Decidir'], ['Decidir', 'Fazer agora', 'Copiar', 'Fechar']]);
    assert.ok(com.menu.includes('Adiar'));
    await ir('/imoveis');
    await pagina.evaluate(() => ((window as any).NEGOCIACOES[101] = []));
    await ir('/clientes?item=101&sugerir=1');
    const sem = await ler();
    assert.deepEqual(sem.primarias, ['Fazer agora']);
    assert.ok(sem.menu.includes('Adiar') && sem.menu.includes('Combinar próximo passo'));
    const escrita = await pagina.evaluate(async () => {
      const w = window as any;
      await w.tocar(w.cartao('Próximo passo'), 'Adiar');
      return [w.escritas.at(-1).slice(0, 2), w.foco().ficha.s.sugestao];
    });
    assert.deepEqual(escrita, [['POST', '/abordagens/101/adiar'], null]);
  });
});

test('Ficha: depois de uma ação, o cartão Negociação e o Próximo passo relêem juntos, numa leitura só, e a velha não cobre a nova', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => ((window as any).NEGOCIACOES[101] = []));
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const lidas = () => w.lidas.filter((x: string) => x.startsWith('/negociacoes?contato_id=101')).length;
      const ler = () => [/Nenhuma negociação/.test(w.texto(w.fundo('pc-ficha-negociacao')[0])), w.rotulos(w.cartao('Próximo passo'), 'urbi-botao').includes('Decidir')];
      const saida: any = { abriu: lidas(), antes: ler() };
      // O servidor abre a negociação quando o negócio muda de etapa.
      w.aoMudarNegocio = () => ((w.NEGOCIACOES[101] = undefined), { id: 1010 });
      w.urbiVerso.formulario = async () => ({ etapa_id: '1' });
      w.lidas = [];
      await w.tocar(w.cartao('Negócio'), 'Mudar etapa', 200);
      saida.etapa = [lidas(), ler()];
      // Uma leitura velha, presa, responde depois da nova.
      const api = w.urbiVerso.api;
      let soltar = () => {};
      const presa = new Promise<void>((ok) => (soltar = ok));
      w.urbiVerso.api = async (rota: string, o?: any) => {
        if (!rota.startsWith('/negociacoes')) return api(rota, o);
        w.urbiVerso.api = api;
        await presa;
        return { dados: [] };
      };
      void w.foco().ficha.carregar();
      w.lidas = [];
      // Atividade criada em outra janela: a ficha relê, e as negociações junto.
      window.dispatchEvent(new CustomEvent('pc:tarefa-criada', { detail: { contato_id: 101 } }));
      await w.espera();
      saida.atividade = lidas();
      soltar();
      await w.espera(150);
      saida.velha = ler();
      return saida;
    });
    assert.deepEqual([r.abriu, r.antes], [1, [true, false]], 'uma leitura só ao abrir');
    assert.deepEqual(r.etapa, [1, [false, true]]);
    assert.equal(r.atividade, 1);
    assert.deepEqual(r.velha, [false, true]);
  });
});

test('Ficha: seleção criada pelo cabeçalho ou pelo cartão relê os imóveis que combinam, e o cabeçalho aceita um pedido por vez', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const lidas = () => w.lidas.filter((x: string) => x.endsWith('/imoveis-que-combinam')).length;
      const pedir = () => w.foco().ficha.cabecalho().acoes.find((a: any) => a.rotulo === 'Enviar uma seleção de imóveis').aoEscolher();
      w.urbiVerso.formulario = async () => ((w.formularios = (w.formularios ?? 0) + 1), { titulo: 'X', im_1: true });
      const soltar = w.prender((_m: string, rota: string) => rota.startsWith('/imoveis'));
      w.lidas = [];
      pedir();
      pedir();
      await w.espera();
      soltar();
      await w.espera(200);
      const saida: any = { cabecalho: [w.formularios, w.escritas.length, lidas() > 0, w.copias.length] };
      w.lidas = [];
      await w.tocar(w.cartao('Seleções'), 'Nova seleção', 200);
      saida.cartao = [w.escritas.length, lidas() > 0];
      return saida;
    });
    assert.deepEqual(r.cabecalho, [1, 1, true, 1]);
    assert.deepEqual(r.cartao, [2, true]);
  });
});

test('Ficha: trocado o cliente com a ação em voo, a escrita vale e nada é copiado, avisado, aberto nem navegado na ficha nova', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    const casos: [string, string, string, boolean][] = [
      ['imoveis', 'cabecalho:Enviar uma seleção de imóveis', 'POST /selecoes', false],
      ['imoveis', 'Combinam com o que procura:Enviar', 'POST /envios', false],
      ['imoveis', 'Combinam com o que procura:Enviar', 'POST /envios', true],
      ['imoveis', 'Enviados:Registrar envio', 'POST /envios', false],
      ['negocio', 'Negócio:Mudar etapa', 'PATCH /negocios/1010', true],
      ['negocio', 'Documentos:Marcar recebido', 'PATCH /negocios/1010/documentos/2', true],
      ['negocio', 'Documentos:Acrescentar documento', 'POST /negocios/1010/documentos', true],
      ['dados', 'Privacidade:Registrar o consentimento', 'POST /contatos/101/consentimento', true],
      ['dados', 'Privacidade:Remover o cliente', 'PATCH /contatos/101/remover', false],
      ['geral', 'Resumo:Resumir com IA', 'POST /contatos/101/resumo', true],
      ['geral', 'Próximo passo:Fiz', 'POST /abordagens/101/feita', true],
      ['geral', 'Próximo passo:Virar tarefa', 'POST /atividades', false],
    ];
    await pagina.evaluate(() => {
      const w = window as any;
      w.IA = true;
      w.MENSAGEM_ENVIO = 'Olá, Ana! Veja este imóvel.';
      w.urbiVerso.formulario = async () => ((w.formularios = (w.formularios ?? 0) + 1), { titulo: 'X', im_1: true, tipo: 'imovel', etapa_id: '1', nome: 'IPTU', texto: 'ok' });
    });
    for (const [secao, acao, escrita, falha] of casos) {
      await ir('/imoveis');
      await ir(`/clientes?item=101&secao=${secao}`);
      const r = await pagina.evaluate(async ([a, e, f]: any) => {
        const w = window as any;
        w.escritas = [];
        const soltar = w.prender((m: string, rota: string) => m !== 'GET' && `${m} ${rota}` === e);
        w.FALHAR = f ? [e] : [];
        const [onde, rotulo] = a.split(':');
        if (onde === 'cabecalho') w.foco().ficha.cabecalho().acoes.find((x: any) => x.rotulo === rotulo).aoEscolher();
        else await w.tocar(w.cartao(onde), rotulo);
        await w.espera();
        const saiu = w.escritas.map((x: any) => `${x[0]} ${x[1]}`);
        w.urbiVerso.navegarSub('/clientes?item=102');
        await w.espera(200);
        [w.avisos, w.alertas, w.copias, w.abertas, w.formularios] = [[], [], [], [], 0];
        soltar();
        await w.espera(200);
        w.FALHAR = [];
        return { saiu, sobras: [w.avisos, w.alertas, w.copias, w.abertas, w.formularios], url: location.search, bruno: /Bruno/.test(w.tudoDaFicha()), ana: /Ana/.test(w.tudoDaFicha()) };
      }, [acao, escrita, falha]);
      const caso = `${acao}${falha ? ' (recusada)' : ''}`;
      assert.deepEqual(r.saiu, [escrita], `${caso}: a escrita saiu uma vez`);
      assert.deepEqual(r.sobras, [[], [], [], [], 0], `${caso}: aviso, alerta, cópia, janela ou formulário na ficha nova`);
      assert.deepEqual([r.url, r.bruno, r.ana], ['?item=102', true, false], caso);
    }
  });
});

test('Ficha: girar o celular com o envio em voo não o perde: a mensagem é copiada e o aviso aparece', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=imoveis');
    await pagina.evaluate(async () => {
      const w = window as any;
      w.MENSAGEM_ENVIO = 'Olá, Ana!';
      w.soltar = w.prender((m: string, rota: string) => m === 'POST' && rota === '/envios');
      w.antes = w.foco();
      await w.tocar(w.cartao('Combinam com o que procura'), 'Enviar');
    });
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.waitForTimeout(250);
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      w.soltar();
      await w.espera(200);
      return { outros: w.antes !== w.foco(), copias: w.copias, avisos: w.avisos.length };
    });
    assert.deepEqual(r, { outros: true, copias: ['Olá, Ana!'], avisos: 1 });
  });
});

test('Ficha: o selo em Enviados é a reação mais recente ao imóvel; o filtro Propostas vazio aponta a aba Negócio', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const item = (reacao: string | null, reacao_em: string | null) => ({ imovel_id: 7, imovel_codigo: 'IM-7', reacao, reacao_em });
      const s = (id: number, itens: unknown[]) => ({ id, titulo: 'S', enviada_em: '2026-12-04T12:00:00Z', valida: false, itens });
      // Da mais nova para a mais antiga; o cliente reagiu por último à antiga.
      (window as any).SELECOES[101] = [s(3, [item(null, null)]), s(2, [item('nao_gostei', '2026-12-10T12:00:00Z')]), s(1, [item('quero_visitar', '2026-12-12T12:00:00Z')])];
    });
    await ir('/clientes?item=101&secao=imoveis');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const l = w.cartao('Enviados').querySelector('urbi-lista');
      const selo = w.desenhada(l, l.itens[0]).querySelector('urbi-badge').textContent;
      await w.aba('atividade');
      w.fundo('urbi-chips-atalho', w.foco().shadowRoot)[0].dispatchEvent(new CustomEvent('urbi:chip-atalho:click', { detail: { id: 'propostas' } }));
      await w.espera();
      const vazio = w.texto(w.foco());
      w.fundo('urbi-botao', w.foco().shadowRoot).find((b: any) => b.textContent.trim() === 'Ver na aba Negócio').click();
      await w.espera();
      return { selo, vazio, aba: w.foco().ficha.s.aba };
    });
    assert.equal(r.selo, 'Quer visitar');
    assert.match(r.vazio, /As ofertas que você registra ficam na aba Negócio/);
    assert.equal(r.aba, 'negocio');
  });
});

test('Ficha: Enter repetido com o envio em voo grava uma vez; Fiz, Adiar e Virar tarefa gravam na rota certa', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=atividade');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const soltar = w.prender((m: string) => m === 'POST');
      for (const [raiz, campo] of [[w.lado(), 'Nova tarefa'], [w.foco(), 'Registrar um contato']]) {
        const c = await w.digitar(raiz, campo, 'Ligar amanhã');
        for (let i = 0; i < 3; i++) c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      }
      await w.espera();
      soltar();
      await w.espera(150);
      const saida: any = { enter: w.escritas.map((x: any) => x.slice(0, 2)) };
      w.NEGOCIACOES[101] = [];
      await w.foco().ficha.carregar();
      w.escritas = [];
      w.urbiVerso.formulario = async (a: any) => ({ texto: a.campos[0].valor });
      for (const x of ['Fiz', 'Adiar', 'Virar tarefa']) await w.tocar(w.cartao('Próximo passo'), x);
      return { ...saida, passo: w.escritas };
    });
    assert.deepEqual(r.enter, [['POST', '/atividades'], ['POST', '/contatos/101/notas']]);
    const [fiz, adiar, tarefa] = r.passo;
    assert.deepEqual(fiz, ['POST', '/abordagens/101/feita', { texto: 'Ligar para Ana' }]);
    assert.deepEqual(adiar, ['POST', '/abordagens/101/adiar', {}]);
    assert.deepEqual([tarefa[0], tarefa[1], tarefa[2].titulo, tarefa[2].contato_id, tarefa[2].negocio_id], ['POST', '/atividades', 'Ligar para Ana', 101, 1010]);
    assert.equal(r.passo.length, 3);
  });
});

test('Ficha: documentos acrescentam, voltam para Falta e removem só com a confirmação; os valores do negócio são salvos', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      const texto = () => w.texto(w.cartao('Documentos'));
      await w.tocar(w.cartao('Documentos'), 'Voltar para "Falta"');
      saida.falta = [w.escritas.splice(0), texto()];
      w.urbiVerso.formulario = async () => ({ nome: 'IPTU' });
      await w.tocar(w.cartao('Documentos'), 'Acrescentar documento');
      saida.novo = [w.escritas.splice(0), texto()];
      w.urbiVerso.confirmar = async () => false;
      await w.tocar(w.cartao('Documentos'), 'Remover');
      saida.cancelado = [...w.escritas];
      w.urbiVerso.confirmar = async () => true;
      await w.tocar(w.cartao('Documentos'), 'Remover');
      saida.removido = [w.escritas.splice(0), texto()];
      await w.tocar(w.cartao('Negócio'), 'Editar valores');
      await w.digitar(w.foco(), 'Valor do negócio (R$)', '1.300.000,00', false);
      await w.tocar(w.cartao('Negócio'), 'Salvar', 150);
      saida.valores = [w.escritas.splice(0), w.foco().ficha.s.editando];
      return saida;
    });
    assert.deepEqual(r.falta[0], [['PATCH', '/negocios/1010/documentos/1', { feito: false }]]);
    assert.match(r.falta[1], /0 de 2 recebidos/);
    assert.deepEqual(r.novo[0], [['POST', '/negocios/1010/documentos', { nome: 'IPTU' }]]);
    assert.match(r.novo[1], /0 de 3 recebidos.*IPTU/);
    assert.deepEqual(r.cancelado, []);
    assert.deepEqual(r.removido[0].map((x: unknown[]) => x.slice(0, 2)), [['PATCH', '/negocios/1010/documentos/1/remover']]);
    assert.doesNotMatch(r.removido[1], /RG do 1010/);
    assert.deepEqual(r.valores, [[['PATCH', '/negocios/1010', { valor_estimado: '1.300.000,00' }]], null]);
  });
});

test('Ficha: "Resumir com IA" mostra o resumo e não grava em lugar nenhum; a recusa vira alerta', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => ((window as any).IA = true));
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      await w.tocar(w.cartao('Resumo'), 'Resumir com IA');
      const saida: any = { texto: w.texto(w.cartao('Resumo')), escritas: w.escritas.splice(0), alertas: [...w.alertas] };
      w.FALHAR = ['POST /contatos/101/resumo'];
      await w.tocar(w.cartao('Resumo'), 'Resumir com IA');
      return { ...saida, recusa: w.alertas, carregando: w.foco().ficha.s.resumindo };
    });
    assert.match(r.texto, /Resumo Ana.*não fica gravado/);
    assert.deepEqual(r.escritas, [['POST', '/contatos/101/resumo', {}]]);
    assert.deepEqual([r.alertas, r.recusa, r.carregando], [[], ['Não foi possível resumir'], false]);
  });
});

test('Ficha, aba Dados e seleções: consentimento, o que procura, exportar, portal, pendência e seleção pedem o que precisam e gravam na rota certa', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101&secao=dados');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const saida: any = {};
      let sim = false;
      w.urbiVerso.confirmar = async () => sim;
      const comConfirmacao = async (cartao: string, rotulo: string) => {
        sim = false;
        await w.tocar(w.cartao(cartao), rotulo);
        const cancelada = w.escritas.length;
        sim = true;
        await w.tocar(w.cartao(cartao), rotulo);
        return [cancelada, w.escritas.splice(0).map((x: any) => x.slice(0, 2).join(' '))];
      };
      saida.registrar = await comConfirmacao('Privacidade', 'Registrar o consentimento');
      w.FICHA[101] = { consentimento_declarado: { aceito_em: '2026-12-01T12:00:00Z' } };
      await w.foco().ficha.carregar();
      await w.ate(() => /Declarou o consentimento/.test(w.texto(w.cartao('Privacidade'))));
      saida.declarado = await comConfirmacao('Privacidade', 'Registrar o consentimento');
      w.FICHA[101] = { consentimento: { aceito_em: '2026-12-01T12:00:00Z', canal: 'presencial' } };
      await w.foco().ficha.carregar();
      saida.revogar = await comConfirmacao('Privacidade', 'Revogar o consentimento');
      saida.portal = await comConfirmacao('Portal do cliente', 'Revogar o link');
      saida.pendencia = await comConfirmacao('Portal do cliente', 'Remover pendência');
      await w.tocar(w.cartao('Portal do cliente'), 'Copiar link');
      saida.copiar = [w.escritas.splice(0).map((x: any) => x.slice(0, 2).join(' ')), w.copias];
      w.urbiVerso.formulario = async () => ({ finalidade: 'moradia', tipos: 'casa, lote', regioes: '', preco_max: 1000000, quartos: 3 });
      await w.tocar(w.cartao('O que procura'), 'Editar o que procura');
      saida.procura = w.escritas.splice(0);
      w.baixadas = [];
      w.urbiVerso.fetch = async (rota: string) => (w.baixadas.push(rota), new Response('nome'));
      await w.tocar(w.cartao('Privacidade'), 'Exportar os dados');
      saida.exportar = [w.baixadas, w.alertas, w.escritas.length];
      saida.dica = w.fundo('urbi-prosa[papel="dica"]', w.cartao('Privacidade')).map((p: any) => p.textContent);
      await w.aba('imoveis');
      saida.selecao = await comConfirmacao('Seleções', 'Revogar');
      return saida;
    });
    assert.deepEqual(r.registrar, [0, ['POST /contatos/101/consentimento']]);
    assert.deepEqual(r.declarado, [0, ['POST /contatos/101/consentimento']], 'declarado na página: o mesmo botão');
    assert.deepEqual(r.revogar, [0, ['POST /contatos/101/consentimento/revogar']]);
    assert.deepEqual(r.portal, [0, ['PATCH /contatos/101/portal/revogar']]);
    assert.deepEqual(r.pendencia, [0, ['PATCH /tarefas-cliente/1/remover']]);
    assert.deepEqual(r.copiar[0], ['POST /contatos/101/portal']);
    assert.match(r.copiar[1][0], /^Olá, Ana! .*\/c\?t=Ana$/);
    assert.deepEqual(r.procura[0].slice(0, 2), ['PATCH', '/contatos/101']);
    assert.deepEqual(r.procura[0][2].perfil_busca, { finalidade: 'moradia', tipos: ['casa', 'lote'], regioes: [], preco_min_c: null, preco_max_c: 100000000, quartos: 3, vagas: null, area_min_m2: null });
    assert.deepEqual(r.exportar, [['/contatos/exportar'], [], 0]);
    assert.equal(r.dica.length, 1);
    assert.equal(r.dica[0].match(/\./g).length, 1, 'a dica tem uma frase');
    assert.deepEqual(r.selecao, [0, ['PATCH /selecoes/1/revogar']]);
  });
});

test('Ficha: "Nova proposta" que abriu o negócio e parou no meio relê a ficha; registrada, abre a negociação; de outro cliente, nada', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const w = window as any;
      w.NEGOCIOS[101] = [];
      w.NEGOCIACOES[101] = [];
      const api = w.urbiVerso.api;
      // O servidor grava o negócio e recusa a negociação.
      w.urbiVerso.api = async (rota: string, o?: any) => {
        const r = await api(rota, o);
        if (rota !== '/negocios' || o?.method !== 'POST') return r;
        w.NEGOCIOS[101] = [{ id: 1500, titulo: 'Aberto pela proposta', pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta', imovel_id: 1, imovel_codigo: 'C-1' }];
        return { id: 1500 };
      };
    });
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const proposta = { contato_id: 101, imovel_id: 1, valor: '1.000.000' };
      const saida: any = {};
      let vezes = 0;
      w.FALHAR = ['POST /negociacoes'];
      // Recusada, o formulário reabre, e o corretor cancela.
      w.urbiVerso.formulario = async () => (++vezes === 1 ? proposta : null);
      await w.tocar(w.cartao('Negociação'), 'Nova proposta');
      await w.ate(() => vezes === 2);
      await w.ate(() => /Aberto pela proposta/.test(w.texto(w.cartao('Negócio'))));
      saida.recusada = [w.escritas.splice(0).map((x: any) => `${x[0]} ${x[1]}`), location.search];
      // Aberta a negociação deste imóvel, a oferta entra nela.
      w.FALHAR = [];
      w.NEGOCIACOES[101] = [{ id: 9, negocio_id: 1500, imovel_id: 1, imovel_titulo: 'Casa', estado: 'aguardando_cliente', conduzida_por: 'ia' }];
      w.lidas = [];
      w.urbiVerso.formulario = async () => proposta;
      await w.tocar(w.cartao('Negociação'), 'Nova proposta');
      await w.ate(() => /item=9$/.test(location.search));
      saida.registrada = [w.escritas.map((x: any) => `${x[0]} ${x[1]}`), location.search, w.lidas.includes('/contatos/101')];
      return saida;
    });
    assert.deepEqual(r.recusada, [['POST /negocios', 'POST /negociacoes'], '?item=101&secao=negocio']);
    assert.deepEqual(r.registrada, [['POST /negociacoes/9/propostas'], '?visao=negociacoes&item=9', true]);

    // Trocado o cliente com o formulário aberto, a ficha do anterior não é relida.
    await ir('/clientes?item=101&secao=negocio');
    const outro = await pagina.evaluate(async () => {
      const w = window as any;
      let fechar: (v: null) => void = () => {};
      w.urbiVerso.formulario = () => new Promise((ok) => (fechar = ok));
      await w.tocar(w.cartao('Negociação'), 'Nova proposta');
      w.urbiVerso.navegarSub('/clientes?item=102');
      await w.ate(() => /Bruno/.test(w.tudoDaFicha()));
      w.lidas = [];
      fechar(null);
      await w.espera();
      return [w.lidas, location.search];
    });
    assert.deepEqual(outro, [[], '?item=102']);
  });
});

/** A conta em Brasília e o navegador em Tóquio, 12 horas à frente: data que sai no fuso errado aparece. */
const OUTRO_FUSO = { conta: 'America/Sao_Paulo', navegador: 'Asia/Tokyo' };
const NO_COMPUTADOR = { width: 1440, height: 900 };

test('Ficha: sem nada combinado, o Próximo passo não mostra prazo e só nega negócio em andamento quando não há', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await ir('/clientes?item=101');
    const ler = (em: string | null, negocios?: unknown[]) => pagina.evaluate(async ([em, negocios]: any) => {
      const w = window as any;
      w.FICHA[101] = { abordagem: null };
      w.NEGOCIACOES[101] = [];
      w.NEGOCIOS[101] = negocios ?? undefined;
      w.CADASTRO[101] = { proximo_passo: '', proximo_passo_em: em };
      await w.foco().ficha.carregar();
      await w.ate(() => /Nada combinado/.test(w.texto(w.passo())));
      return w.texto(w.cartao('Próximo passo').querySelector('urbi-prosa').parentNode);
    }, [em, negocios]);
    for (const em of [null]) {
      const texto = await ler(em);
      assert.match(texto, /Nada combinado\. /, `${em}: há negócio aberto`);
      assert.doesNotMatch(texto, /nenhum negócio|atrasado|Até /i, String(em));
    }
    assert.match(await ler(null, []), /Nada combinado e nenhum negócio em andamento\./);
  });
});

test('Ficha: o prazo que passou diz quando era, no fuso da conta, na abordagem, no combinado e nas Tarefas', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const w = window as any;
      const era = '2025-12-03T12:00:00Z';
      w.NEGOCIACOES[101] = [];
      w.CADASTRO[101] = { proximo_passo: 'Levar a planta', proximo_passo_em: '2025-12-02T21:30:00Z' };
      w.FICHA[101] = {
        abordagem: { abordagem: 'Ligar', canal_sugerido: 'whatsapp', vence_em: era, vencida: true, etapa_nome: 'Proposta' },
        atividades: [{ id: 1, tipo: 'tarefa', titulo: 'Pedir o IPTU', quando: era, status: 'pendente' }, { id: 2, tipo: 'tarefa', titulo: 'Longe', quando: '2099-01-10T12:00:00Z', status: 'pendente' }],
      };
    });
    await ir('/clientes?item=101');
    const ler = () => pagina.evaluate(async () => {
      const w = window as any;
      await w.ate(() => w.fundo('urbi-checkbox', w.lado().shadowRoot).length === 2);
      return {
        passo: w.fundo('urbi-prosa', w.passo().shadowRoot).map((p: any) => [p.getAttribute('papel'), w.texto(p).replace(/ :/g, ':')]),
        tarefas: w.fundo('urbi-checkbox', w.lado().shadowRoot).map((c: any) => c.getAttribute('label')),
      };
    });
    const com = await ler();
    assert.deepEqual(com.passo.slice(1), [
      ['alerta', 'Atrasado, era 03/12, 9h · por WhatsApp · etapa Proposta'],
      ['secundario', 'Combinado: Levar a planta · atrasado, era 02/12, 18h30'],
    ]);
    assert.deepEqual(com.tarefas, ['Pedir o IPTU · atrasado, era 03/12, 9h', 'Longe · 10 jan 2099']);
    await pagina.evaluate(async () => {
      const w = window as any;
      w.FICHA[101] = { ...w.FICHA[101], abordagem: null };
      await w.foco().ficha.carregar();
      await w.ate(() => !/WhatsApp/.test(w.texto(w.passo())));
    });
    assert.deepEqual((await ler()).passo.slice(0, 2).map((p: string[]) => p[1]), ['Levar a planta', 'Atrasado, era 02/12, 18h30']);
  }, NO_COMPUTADOR, OUTRO_FUSO);
});

test('Ficha: "Combinar próximo passo" abre e grava no fuso da conta; hora que não é hora reabre com o digitado, sem gravar', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => ((window as any).CADASTRO[101] = { proximo_passo: 'Ligar', proximo_passo_em: '2099-01-10T01:00:00Z' }));
    await ir('/clientes?item=101');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const combinar = async (...respostas: any[]) => {
        const abertos: any[] = [];
        w.escritas = [];
        w.urbiVerso.formulario = async (a: any) => {
          const v = Object.fromEntries(a.campos.map((c: any) => [c.nome, c.valor]));
          abertos.push([v.dia, v.hora, a.mensagem ?? '']);
          const resposta = respostas.shift();
          return resposta ? { proximo_passo: 'Ligar', ...resposta } : null;
        };
        const n = respostas.length;
        await w.tocar(w.cartao('Próximo passo'), 'Combinar próximo passo');
        await w.ate(() => abertos.length === n && (respostas.length === 0));
        await w.espera();
        return { abertos, gravou: w.escritas.map((x: any) => x[2].proximo_passo_em) };
      };
      return {
        navegador: Intl.DateTimeFormat().resolvedOptions().timeZone,
        como: await combinar({ dia: '2099-01-09', hora: '22:00' }),
        curta: await combinar({ dia: '2099-01-09', hora: '22h30' }),
        soHora: await combinar({ dia: '2099-01-09', hora: '8h' }),
        semHora: await combinar({ dia: '2099-01-09', hora: '' }),
        semDia: await combinar({ dia: null, hora: '10:00' }),
        invalida: await combinar({ dia: '2099-01-09', hora: '25:00' }, null),
      };
    });
    assert.equal(r.navegador, 'Asia/Tokyo');
    assert.deepEqual(r.como, { abertos: [['2099-01-09', '22:00', '']], gravou: ['2099-01-10T01:00:00.000Z'] }, 'salvar sem mexer não muda a hora');
    assert.deepEqual(r.curta.gravou, ['2099-01-10T01:30:00.000Z']);
    assert.deepEqual(r.soHora.gravou, ['2099-01-09T11:00:00.000Z']);
    assert.deepEqual(r.semHora.gravou, ['2099-01-09T12:00:00.000Z'], 'sem hora, 9h da conta');
    assert.deepEqual(r.semDia.gravou, ['']);
    assert.deepEqual(r.invalida.gravou, []);
    assert.deepEqual(r.invalida.abertos[1].slice(0, 2), ['2099-01-09', '25:00']);
    assert.match(r.invalida.abertos[1][2], /Escreva a hora como 09:00/);
  }, NO_COMPUTADOR, OUTRO_FUSO);
});

test('Ficha: o retorno da visita, com e sem imóvel, e "Marcar como feita" gravam na rota certa, e cada linha tem nome próprio', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const w = window as any;
      const visita = (id: number, quando: string, status = 'pendente') => ({ id, tipo: 'visita', titulo: `Visita ${id}`, quando, status });
      w.FICHA[101] = {
        atividades: [visita(1, '2025-12-02T12:00:00Z'), visita(2, '2025-12-03T12:00:00Z'), visita(3, '2099-01-10T12:00:00Z'), visita(4, '2025-12-01T12:00:00Z', 'feita')],
        visitas: [{ id: 1, atividade_id: 1, imovel_id: 7, imovel_codigo: 'IM-7', imovel_titulo: 'Casa do Lago', feedback_nota: null, feedback_texto: null }],
      };
    });
    await ir('/clientes?item=101&secao=negocio');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const linhas = () => {
        const l = w.cartao('Visitas').querySelector('urbi-lista');
        return Object.fromEntries(l.itens.map((i: any) => [i.id, w.desenhada(l, i)]));
      };
      const texto = (e: any) => e.textContent.trim();
      const saida: any = { linhas: {} };
      for (const [id, d] of Object.entries<any>(linhas())) {
        saida.linhas[id] = {
          selo: texto(d.querySelector('urbi-badge')),
          botoes: [...d.querySelectorAll('urbi-botao:not([slot])')].map((b: any) => [texto(b), b.getAttribute('ariaLabel')]),
          menu: [d.querySelector('urbi-botao[slot="trigger"]')?.getAttribute('ariaLabel') ?? null, [...d.querySelectorAll('urbi-dropdown-item')].map(texto)],
        };
      }
      const retorno = async (id: number, valores: any) => {
        w.escritas = [];
        w.campos = null;
        w.urbiVerso.formulario = async (a: any) => ((w.campos = a.campos.map((c: any) => c.nome)), valores);
        linhas()[id].querySelector('urbi-botao:not([slot])').click();
        await w.ate(() => w.escritas.length);
        return [w.campos, w.escritas];
      };
      saida.com = await retorno(1, { nota: '5', texto: 'Adorou', compartilhar: true });
      saida.sem = await retorno(2, { nota: '4', texto: 'Gostou' });
      w.escritas = [];
      [...linhas()[1].querySelectorAll('urbi-dropdown-item')].find((x: any) => texto(x) === 'Marcar como feita').dispatchEvent(new CustomEvent('urbi:dropdown-select'));
      await w.ate(() => w.escritas.length);
      saida.feita = w.escritas;
      return saida;
    });
    const da = (dia: string) => `da visita de ${dia}, 9h`;
    assert.deepEqual(r.linhas, {
      1: { selo: 'Sem retorno', botoes: [['Registrar o retorno', `Registrar o retorno ${da('terça, 2 de dezembro de 2025')}`]], menu: [`Mais ações ${da('terça, 2 de dezembro de 2025')}`, ['Marcar como feita']] },
      2: { selo: 'Sem retorno', botoes: [['Registrar o retorno', `Registrar o retorno ${da('quarta, 3 de dezembro de 2025')}`]], menu: [`Mais ações ${da('quarta, 3 de dezembro de 2025')}`, ['Marcar como feita']] },
      3: { selo: 'Marcada', botoes: [], menu: [`Mais ações ${da('sábado, 10 de janeiro de 2099')}`, ['Marcar como feita']] },
      4: { selo: 'Feita', botoes: [], menu: [`Mais ações ${da('segunda, 1 de dezembro de 2025')}`, ['Registrar o retorno']] },
    });
    assert.deepEqual(r.com, [['nota', 'texto', 'compartilhar'], [['POST', '/visitas/1/feedback', { nota: 5, texto: 'Adorou', compartilhar: true }]]]);
    assert.deepEqual(r.sem, [['nota', 'texto'], [['POST', '/visitas/2/feedback', { nota: 4, texto: 'Gostou' }]]], 'sem imóvel não há proprietário');
    assert.deepEqual(r.feita, [['PATCH', '/atividades/1', { status: 'feita' }]]);
  }, NO_COMPUTADOR, OUTRO_FUSO);
});

test('Ficha: "Mostrar atividades mais antigas" traz o resto e sai; funil sem etapa de perda avisa e não grava', async (t) => {
  await naFicha(t, async (pagina, ir) => {
    await pagina.evaluate(() => {
      const w = window as any;
      w.FICHA[101] = { linha_do_tempo: Array.from({ length: 20 }, (_x, i) => ({ id: 20 - i, tipo: 'contato.nota', resumo: `Nota ${20 - i}`, ocorrido_em: new Date(Date.UTC(2025, 11, 20 - i, 12)).toISOString(), autor_papel: 'corretor', autor_id: 1 })) };
      const api = w.urbiVerso.api;
      w.urbiVerso.api = async (rota: string, o?: any) => (rota.startsWith('/funil/etapas') ? { etapas: [{ id: 1, pipeline: 'compra', nome: 'Proposta', tipo: 'aberta', ordem: 1, ativa: true }] } : api(rota, o));
      w.urbiVerso.formulario = async () => ((w.formularios = (w.formularios ?? 0) + 1), null);
    });
    await ir('/clientes?item=101&secao=atividade');
    const r = await pagina.evaluate(async () => {
      const w = window as any;
      const registros = () => w.fundo('urbi-lista', w.foco().shadowRoot).flatMap((l: any) => l.itens).length;
      const mais = () => w.fundo('urbi-botao', w.foco().shadowRoot).find((b: any) => b.textContent.trim() === 'Mostrar atividades mais antigas');
      const saida: any = { antes: registros() };
      mais().click();
      await w.ate(() => registros() > saida.antes);
      Object.assign(saida, { depois: registros(), sobrou: !!mais() });
      await w.aba('negocio');
      await w.tocar(w.cartao('Negócio'), 'Marcar como perdido');
      await w.ate(() => w.alertas.length);
      return { ...saida, alertas: w.alertas, formularios: w.formularios ?? 0, escritas: w.escritas };
    });
    assert.deepEqual(r, { antes: 15, depois: 20, sobrou: false, alertas: ['Este funil não tem etapa de perda'], formularios: 0, escritas: [] });
  });
});

// ---------- Regras puras ----------

test('Peças da ficha: datas no fuso, quem fez, tipo do registro, dias e o que procura', () => {
  const fuso = 'America/Sao_Paulo';
  const agora = new Date('2026-12-23T15:00:00Z');
  assert.equal(tituloDoDia('2026-12-23T10:00:00Z', fuso, agora), 'Hoje');
  assert.equal(tituloDoDia('2026-12-23T02:00:00Z', fuso, agora), 'Ontem', '23h de ontem em Brasília');
  assert.equal(tituloDoDia('2026-12-21T15:00:00Z', fuso, agora), 'Segunda, 21 de dezembro');
  assert.equal(diaPorExtenso('2025-12-05T15:00:00Z', fuso, agora), '5 de dezembro de 2025');
  assert.deepEqual([diaPorExtenso(null, fuso, agora), diaPorExtenso('x', fuso, agora)], ['', '']);
  assert.deepEqual([hora('2026-12-23T13:30:00Z', fuso), hora('2026-12-23T13:00:00Z', fuso)], ['10h30', '10h']);
  const ctx = { cliente: 'Ana', eu: 1, atividades: [{ id: 5, tipo: 'visita', criada_por_agente: true }] };
  assert.equal(quemFez({ tipo: 'atividade.criada', autor_papel: 'mensageiro' }, ctx).nome, 'Mensageiro');
  assert.equal(quemFez({ tipo: 'atividade.criada', autor_papel: 'sistema', alvo_tipo: 'atividade', alvo_id: 5 }, ctx).nome, 'Agente', 'a rota não diz qual');
  assert.equal(quemFez({ tipo: 'lead.recebido', autor_papel: 'sistema' }, ctx).nome, 'Ana');
  assert.equal(quemFez({ tipo: 'contato.nota', autor_papel: 'corretor', autor_id: 1 }, ctx).nome, 'Você');
  assert.equal(quemFez({ tipo: 'contato.nota', autor_papel: 'corretor', autor_id: 2, autor_nome: 'Nina' }, ctx).nome, 'Nina');
  assert.equal(quemFez({ tipo: 'negocio.etapa', autor_papel: 'sistema' }, ctx).nome, 'App');
  assert.deepEqual(['contato.nota', 'visita.feedback', 'portal.proposta_nova', 'envio.aberto', 'negocio.etapa'].map((tipo) => grupoDoRegistro({ tipo })), ['anotacoes', 'visitas', 'propostas', 'mensagens', null]);
  assert.equal(grupoDoRegistro({ tipo: 'atividade.criada', alvo_tipo: 'atividade', alvo_id: 5 }, ctx.atividades), 'visitas');
  assert.deepEqual(porDia([{ ocorrido_em: '2026-12-23T12:00:00Z' }, { ocorrido_em: '2026-12-23T04:00:00Z' }, { ocorrido_em: '2026-12-23T01:00:00Z' }], fuso).map((d) => [d.dia, d.itens.length]), [['2026-12-23', 2], ['2026-12-22', 1]]);
  assert.deepEqual([procuraCurta({ tipos: ['casa'], quartos: 4 }, []), procuraCurta({}, ['Moradia']), procuraCurta(null, [])], ['Casa 4 quartos', 'Moradia', '—']);
});
