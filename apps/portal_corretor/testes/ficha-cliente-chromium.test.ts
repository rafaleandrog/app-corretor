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
  w.CLIENTES = { 101: 'Ana', 102: 'Bruno' };
  w.FALHAR = [];
  w.PRESAS = {};
  w.envios = [];
  w.escritas = [];
  w.documentos = [{ id: 1, nome: 'RG e CPF', feito: true, feito_em: '2026-12-05T12:00:00Z' }, { id: 2, nome: 'Comprovante de renda', feito: false, feito_em: null }];
  const base = w.urbiVerso.api;
  const ficha = (id: number) => {
    const n = w.CLIENTES[id];
    const dia = (d: string) => `2026-12-${d}:00:00Z`;
    return {
      contato: { id, nome: `${n} Souza`, telefone: '+5561999990001', email: `${n.toLowerCase()}@exemplo.com`, papeis: 'comprador', temperatura: 'quente', temperatura_motivo: `motivo ${n}`,
        origem_canal: 'instagram', origem_campanha: null, primeiro_contato_em: dia('01T12'), criado_em: dia('01T12'), ultimo_contato_em: new Date().toISOString(), proximo_passo: null, proximo_passo_em: null,
        observacoes: `observações ${n}`, perfil_busca: { tipos: ['casa'], quartos: 4, regioes: ['Lago Norte'] } },
      negocios: [{ id: id * 10, titulo: `Compra ${n}`, pipeline: 'compra', etapa_id: 1, etapa_nome: 'Proposta', etapa_tipo: 'aberta', valor_estimado_c: 145000000, imovel_id: 7, imovel_codigo: `IM-${n}` }],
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
      abordagem: { abordagem: `Ligar para ${n}`, canal_sugerido: 'whatsapp', vence_em: null, vencida: false, etapa_nome: 'Proposta' },
    };
  };
  const responder = (metodo: string, caminho: string, corpo: any): unknown => {
    const m = /^\/contatos\/(\d+)(\/.*)?$/.exec(caminho);
    if (m) {
      const id = Number(m[1]);
      const n = w.CLIENTES[id];
      if (!m[2] && metodo === 'GET') return ficha(id);
      if (m[2] === '/ia') return { resumo: !!w.IA, mensagem: false };
      if (m[2] === '/resumo-ia' || m[2] === '/resumo') return { resumo: `Resumo ${n}` };
      if (m[2] === '/portal') return { ativo: true, link: `/c?t=${n}`, criado_em: '2026-12-01T12:00:00Z', ultimo_acesso_em: null };
      if (m[2] === '/tarefas-cliente') return { dados: [{ id: 1, texto: `Pendência ${n}`, feita_em: null }] };
      if (m[2] === '/imoveis-que-combinam') {
        return w.SEM_PERFIL ? { itens: [], perfil_vazio: true, truncado: false }
          : { itens: [1, 2, 3, 4].map((i) => ({ id: i, codigo: `C-${i}`, titulo: `Combina ${n} ${i}`, bairro: null, preco_c: 100000000, area_m2: 200, motivos: ['tipo'], enviado_em: null })), perfil_vazio: false, truncado: false };
      }
      return { id };
    }
    if (caminho === '/envios') return metodo === 'POST' ? { id: 1, mensagem: null } : { dados: w.envios };
    if (caminho === '/selecoes') return { dados: [{ id: 1, titulo: 'Imóveis para você', enviada_em: '2026-12-04T12:00:00Z', expira_em: '2026-12-29T12:00:00Z', valida: true, link: '/s?t=1', itens: [{ imovel_id: 7, imovel_codigo: 'IM-7', reacao: 'gostei' }] }] };
    if (caminho === '/negociacoes') return { dados: [{ id: 9, contato_nome: 'X', imovel_titulo: 'Casa em negociação', estado: 'aguardando_corretor', conduzida_por: 'ia', ultima_oferta_c: 132000000, preco_pedido_c: 145000000, rodadas: 2 }], total: 1 };
    if (caminho === '/funil/etapas') return { etapas: [{ id: 1, pipeline: 'compra', nome: 'Proposta', tipo: 'aberta', ordem: 1, ativa: true, probabilidade: 0.6 }, { id: 2, pipeline: 'compra', nome: 'Perdida', tipo: 'perdida', ordem: 2, ativa: true }] };
    if (/^\/negocios\/\d+\/documentos/.test(caminho)) {
      if (metodo === 'PATCH') w.documentos = w.documentos.map((d: any) => (caminho.endsWith(`/${d.id}`) ? { ...d, feito: corpo.feito, feito_em: corpo.feito ? '2026-12-20T12:00:00Z' : null } : d));
      return { feitos: w.documentos.filter((d: any) => d.feito).length, total: w.documentos.length, texto: '', itens: w.documentos };
    }
    return undefined;
  };
  w.urbiVerso.api = async (rota: string, opcoes?: any) => {
    const [caminho] = rota.split('?');
    const metodo = opcoes?.method ?? 'GET';
    const corpo = opcoes?.body ? JSON.parse(opcoes.body) : null;
    if (metodo !== 'GET') w.escritas.push([metodo, caminho, corpo]);
    if (w.PRESAS[`${metodo} ${caminho}`]) await w.PRESAS[`${metodo} ${caminho}`];
    if (w.FALHAR.includes(`${metodo} ${caminho}`)) throw Object.assign(new Error('Recusado pelo servidor.'), { status: 502 });
    return responder(metodo, caminho, corpo) ?? base(rota, opcoes);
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
};

type Caso = (pagina: any, ir: (sub: string) => Promise<void>) => Promise<void>;
async function naFicha(t: any, caso: Caso, viewport = { width: 1440, height: 900 }) {
  const pw = playwright();
  if (!pw) return t.skip('Playwright não instalado neste ambiente');
  const { navegador, pagina, erros } = await montar(pw);
  try {
    await pagina.setViewportSize(viewport);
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
        let soltar = () => {};
        const presa = new Promise<void>((ok) => (soltar = ok));
        // A ficha da Ana abre inteira e pede de novo; as leituras seguintes dela ficam presas.
        w.urbiVerso.navegarSub(`/clientes?item=101&secao=${s}`);
        await w.espera();
        const viuAna = /Ana/.test(w.tudoDaFicha());
        w.PRESAS = Object.fromEntries(['', '/ia', '/imoveis-que-combinam', '/portal', '/tarefas-cliente'].map((x) => [`GET /contatos/101${x}`, presa]));
        w.PRESAS['GET /negocios/1010/documentos'] = presa;
        void w.foco().ficha.carregar();
        w.urbiVerso.navegarSub(`/clientes?item=102&secao=${s}`);
        await new Promise((ok) => setTimeout(ok));
        const logo = w.tudoDaFicha();
        await w.espera();
        soltar();
        await w.espera(150);
        w.PRESAS = {};
        return { viuAna, logo, depois: w.tudoDaFicha(), titulo: w.foco().ficha.cabecalho().titulo };
      }, secao);
      assert.equal(r.viuAna, true, `${secao}: o teste viu a ficha da Ana`);
      assert.doesNotMatch(r.logo, /Ana|ana@/, `${secao}: logo depois da troca`);
      assert.doesNotMatch(r.depois, /Ana|ana@/, `${secao}: depois da resposta atrasada`);
      assert.match(r.depois, /Bruno/, secao);
      assert.equal(r.titulo, 'Bruno Souza');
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
      await w.fundo('pc-ficha-documentos', w.foco().shadowRoot)[0].carregar();
      await w.espera();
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
    assert.doesNotMatch(r.aba, /recuo|batna|\balvo\b/i);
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
