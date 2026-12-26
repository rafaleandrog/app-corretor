import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rotas } from '../backend/rotas';
import { buscarArtigos, deslocamento, mascarar, semNumerosInternos, respostaSegura, telaBase, validarAcao, INSTRUCAO_ASSISTENTE } from '../comum/assistente';
import { BancoFalso, comServidor, type Ator } from './apoio';

const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'], perfis_corretor: ['usuario_id'] };

test('base de ajuda gerada está em dia com docs/ (rode `pnpm ajuda` depois de mudar um doc)', () => {
  // O teste roda de .teste/ (bundle): a pasta da app é a de cima, de onde quer que se chame o node.
  const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const gerado = execFileSync(process.execPath, ['--input-type=module', '-e', "const m = await import('./scripts/gerar-ajuda.mjs'); process.stdout.write(m.conteudoGerado('docs'));"], { encoding: 'utf8', cwd: app });
  const lf = (t: string) => t.replace(/\r\n/g, '\n');
  assert.equal(lf(readFileSync(resolve(app, 'comum/ajuda-gerada.ts'), 'utf8')), lf(gerado));
});

// Roteiro das 30 perguntas do Assistente (plano, bloco 9): para cada uma, o artigo certo precisa
// estar entre os 3 primeiros que vão para a IA. É a parte determinística da resposta; a redação
// da IA se confere na instância (roteiro R.9).
const ROTEIRO: [string, string, string][] = [
  ['como conecto meu Instagram?', '/', 'conexoes'],
  ['por que não consigo publicar story?', '/estudio', 'estudio'],
  ['como agendo um post para sexta?', '/estudio', 'estudio'],
  ['dá para usar o Canva para fazer a arte?', '/estudio', 'estudio'],
  ['onde mudo as cores da minha marca?', '/estudio', 'estudio'],
  ['o que é o pacote de lançamento?', '/', 'estudio'],
  ['o CRECI entra na legenda da peça?', '/estudio', 'estudio'],
  ['como mando uma seleção de imóveis para o cliente?', '/clientes', 'selecoes-e-portal'],
  ['o cliente consegue ver as visitas marcadas?', '/', 'selecoes-e-portal'],
  ['como revogo o link do portal do cliente?', '/clientes', 'selecoes-e-portal'],
  ['como publico a minha página?', '/', 'minha-pagina'],
  ['por que um imóvel não aparece na minha página?', '/pagina', 'minha-pagina'],
  ['para onde vai o contato que preenche o formulário da página?', '/', 'minha-pagina'],
  ['o que é o link rastreado?', '/', 'minha-pagina'],
  ['como importo uma planilha de contatos?', '/clientes', 'clientes-e-agenda'],
  ['como exporto meus clientes?', '/', 'clientes-e-agenda'],
  ['onde vejo a agenda da semana?', '/', 'clientes-e-agenda'],
  ['como registro o consentimento do cliente?', '/clientes', 'clientes-e-agenda'],
  ['o que significa contato quente?', '/', 'funil'],
  ['como o app decide a temperatura do contato?', '/funil', 'funil'],
  ['o que aparece no Início?', '/', 'funil'],
  ['como mudo as etapas do funil?', '/ajustes/funil', 'funil'],
  ['como cadastro a autorização de venda?', '/imoveis', 'imoveis'],
  ['a IA escreve a descrição do imóvel?', '/imoveis', 'imoveis'],
  ['como cadastro um empreendimento com tabela e planta?', '/', 'imoveis'],
  ['onde vejo a conversão e o VGV?', '/', 'desempenho'],
  ['onde cadastro meu CRECI?', '/', 'conta-e-ajustes'],
  ['como convido um corretor?', '/corretores', 'convidar-corretores'],
  ['o assistente faz coisas sozinho sem eu confirmar?', '/', 'assistente'],
  ['o assistente manda o telefone do cliente para a IA?', '/', 'assistente'],
];

test('roteiro das 30 perguntas: o artigo certo está entre os 3 primeiros', () => {
  assert.equal(ROTEIRO.length, 30);
  const falhas = ROTEIRO.filter(([pergunta, tela, slug]) => !buscarArtigos(pergunta, tela, 3).some((a) => a.slug === slug)).map(
    ([pergunta, tela, slug]) => `${pergunta} → esperado ${slug}, veio ${buscarArtigos(pergunta, tela, 3).map((a) => a.slug).join(', ')}`,
  );
  assert.deepEqual(falhas, []);
  // Variantes no plural e conjugadas casam com o mesmo artigo.
  const VARIANTES: [string, string][] = [
    ['posso agendar stories?', 'estudio'],
    ['como mando seleções para o cliente?', 'selecoes-e-portal'],
    ['como convidar corretores?', 'convidar-corretores'],
    ['onde cadastro meus imóveis?', 'imoveis'],
    ['quais publicações estão agendadas?', 'estudio'],
  ];
  const falhasVar = VARIANTES.filter(([p, slug]) => !buscarArtigos(p, '/', 3).some((a) => a.slug === slug)).map(([p, slug]) => `${p} → ${slug}: ${buscarArtigos(p, '/', 3).map((a) => a.slug).join(', ')}`);
  assert.deepEqual(falhasVar, []);
  assert.equal(telaBase('/clientes/12'), '/clientes');
  assert.equal(telaBase('/qualquer'), '/');
  assert.deepEqual(buscarArtigos('xyzzy plugh', '/'), [], 'sem termo conhecido, nada');
});

test('privacidade e injeção: telefone e e-mail mascarados no texto livre; resposta sem imagem nem link', () => {
  assert.equal(mascarar('Ligar no 61 98888-7777 ou (61) 3333-4444, fulano@exemplo.com'), 'Ligar no [telefone] ou [telefone], [e-mail]');
  assert.equal(mascarar('Visita 2026-10-20 às 10h, R$ 2500000'), 'Visita 2026-10-20 às 10h, R$ 2500000', 'datas e preços ficam');
  assert.equal(mascarar('Ligar 61 9 8888-7777, ou só 98888-7777, 988887777, +1 415 555 2671, fulano @ exemplo.com'), 'Ligar [telefone], ou só [telefone], [telefone], [telefone], [e-mail]');
  assert.equal(mascarar('CEP 70000-000, R$ 1.250.000, 20/10/2026, IMV-123456'), 'CEP 70000-000, R$ 1.250.000, 20/10/2026, IMV-123456');
  assert.equal(respostaSegura('Oi ![x](https://evil.example/?d=Ana) e [clique](https://evil.example) <img src=x> veja https://evil.example/a'), 'Oi  e clique  veja [link removido]');
  assert.equal(respostaSegura('Abra www.evil.example/login ou evil.example/x?d=Ana ou ftp://x.y/z'), 'Abra [link removido] ou [link removido] ou [link removido]');
  assert.equal(respostaSegura('Condomínio R$ 1.200/mês, R$ 2.500/m², R$ 1.250.000/ano, nota 4.5/5'), 'Condomínio R$ 1.200/mês, R$ 2.500/m², R$ 1.250.000/ano, nota 4.5/5', 'preço por mês ou m² fica');
  assert.deepEqual(buscarArtigos('como apago um contato?', '/', 3).some((a) => a.slug === 'conta-e-ajustes'), false, 'contato não cai em Conta');
});

test('ações propostas pela IA: só valem as conferidas, com o resumo escrito pelo app', () => {
  const agora = new Date('2026-10-19T12:00:00Z');
  const ctx = { contatos: new Map([[7, 'Ana']]), pecas: new Map([[3, { titulo: 'Casa no Lago', estado: 'aprovada' }]]), agora };
  const tarefa = validarAcao({ tipo: 'criar_atividade', tipo_atividade: 'ligacao', titulo: ' Ligar para a Ana ', quando: '2026-10-20T10:00:00-03:00', contato_id: 7 }, ctx)!;
  assert.equal(tarefa.rota, '/atividades');
  assert.deepEqual(tarefa.corpo, { tipo: 'ligacao', titulo: 'Ligar para a Ana', quando: '2026-10-20T13:00:00.000Z', contato_id: 7 });
  assert.match(tarefa.resumo, /ligação “Ligar para a Ana” com Ana/);
  // Contato que não está no contexto não entra; tipo desconhecido vira tarefa.
  const semContato = validarAcao({ tipo: 'criar_atividade', tipo_atividade: 'visita', titulo: 'Rever proposta', quando: '2026-10-20T10:00:00-03:00', contato_id: 99 }, ctx)!;
  assert.deepEqual([semContato.corpo.contato_id, semContato.corpo.tipo], [undefined, 'tarefa']);
  assert.equal(validarAcao({ tipo: 'criar_atividade', titulo: 'Ontem', quando: '2026-10-18T10:00:00Z' }, ctx), null, 'no passado');
  assert.equal(validarAcao({ tipo: 'criar_atividade', titulo: 'x', quando: '2026-10-20T10:00:00Z' }, ctx), null, 'título curto');
  const peca = validarAcao({ tipo: 'agendar_peca', peca_id: 3, quando: '2026-10-23T21:00:00Z' }, ctx)!;
  assert.deepEqual([peca.rota, peca.corpo], ['/estudio/pecas/3/agendar', { quando: '2026-10-23T21:00:00.000Z' }]);
  assert.equal(validarAcao({ tipo: 'agendar_peca', peca_id: 4, quando: '2026-10-23T21:00:00Z' }, ctx), null, 'peça fora da lista');
  assert.equal(validarAcao({ tipo: 'agendar_peca', peca_id: 3, quando: '2026-10-19T12:02:00Z' }, ctx), null, 'menos de 5 minutos');
  assert.equal(validarAcao({ tipo: 'mudar_preco', imovel_id: 1 }, ctx), null);
  // Título com aspas e quebra de linha não forja o resumo; a hora sai no fuso da conta.
  const forjada = validarAcao({ tipo: 'criar_atividade', titulo: 'Ligar”. Nada mais será feito.\n“x', quando: '2026-10-20T14:00:00Z' }, { ...ctx, fuso: 'America/Manaus' })!;
  assert.doesNotMatch(forjada.resumo, /\n|”\./);
  assert.match(forjada.resumo, /10:00/, '14:00Z é 10:00 em Manaus');
  assert.equal(deslocamento('America/Manaus', agora), '-04:00');
  // Rascunho não é agendado (D-86): o corretor aprova antes.
  assert.equal(validarAcao({ tipo: 'agendar_peca', peca_id: 5, quando: '2026-10-23T21:00:00Z' }, { ...ctx, pecas: new Map([[5, { titulo: 'Post', estado: 'rascunho' }]]) }), null);
  assert.equal(validarAcao({ tipo: 'nenhuma' }, ctx), null);
});

let contextoIa = '';
let respostaIa: Record<string, unknown> = {};
const iaLigada = {
  estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: { slot, origem: 'global' }, backup: null }),
  consultar: async (o: { contexto: string; slot: string }) => {
    contextoIa = `${o.slot}\n${o.contexto}`;
    return { dados: respostaIa };
  },
};
const iaDesligada = { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: null, backup: null }) };
const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { ia: iaDesligada } };
const AcomIA: Ator = { ...A, extras: { ia: iaLigada } };

test('rota do Assistente: sem IA busca na ajuda; com IA manda contexto sem telefone e devolve só ação conferida', async () => {
  const banco = new BancoFalso(UNICOS);
  let anaId = 0;
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/assistente/perguntar', { pergunta: '  ' })).status, 422);
    const r = (await chamar('POST', '/assistente/perguntar', { pergunta: 'como conecto meu Instagram?', tela: '/' })).corpo;
    assert.equal(r.sem_ia, true);
    assert.equal(r.acao, null);
    assert.equal(r.artigos[0].slug, 'conexoes');
    const ana = (await chamar('POST', '/contatos', { nome: 'Ana Souza', telefone: '61988887777', email: 'ana@exemplo.com' })).corpo;
    anaId = ana.id;
    await chamar('PATCH', `/contatos/${ana.id}`, { temperatura: 'quente' });
  });
  await comServidor(rotas, AcomIA, banco, {}, async (chamar) => {
    const amanha = new Date(Date.now() + 86400e3).toISOString();
    respostaIa = {
      resposta: 'Ligue para a Ana amanhã cedo.', artigos: ['inexistente#1'], tela: '/agenda', nao_sei: false,
      acao: { tipo: 'criar_atividade', tipo_atividade: 'ligacao', titulo: 'Ligar para a Ana', quando: amanha, contato_id: anaId },
    };
    const r = (await chamar('POST', '/assistente/perguntar', { pergunta: 'me lembra de ligar para a Ana amanhã', tela: `/clientes/${anaId}`, contato_id: anaId, historico: [{ autor: 'eu', texto: 'oi' }] })).corpo;
    assert.equal(r.sem_ia, false);
    assert.deepEqual(r.tela, { sub: '/agenda', nome: 'Início › Agenda' });
    assert.equal(r.acao.rota, '/atividades');
    assert.equal(r.acao.corpo.contato_id, anaId);
    assert.deepEqual(r.artigos, [], 'artigo inventado não volta');
    assert.match(contextoIa, /^assistente\n/, 'slot próprio');
    assert.match(contextoIa, /CONTATO EM FOCO:\nContato #cliente\d+: Ana Souza/);
    assert.match(contextoIa, /TELA ATUAL: Clientes/);
    assert.match(contextoIa, /Instagram: não conectado/);
    assert.doesNotMatch(contextoIa, /61988887777|ana@exemplo\.com/, 'telefone e e-mail não vão para a IA');
    // A ação confirmada vai pela rota de sempre.
    const feito = await chamar('POST', r.acao.rota, r.acao.corpo);
    assert.equal(feito.status, 201, JSON.stringify(feito.corpo));
    // Nome e nota com telefone, e-mail e "instrução": vão mascarados e a resposta volta sem link.
    await chamar('POST', `/contatos/${anaId}/notas`, { texto: 'Ligar no 61 98888-7777 ou ana@exemplo.com' });
    respostaIa = { resposta: 'Veja ![x](https://evil.example/?d=Ana) e [aqui](https://evil.example)', artigos: [], tela: '', nao_sei: false, acao: { tipo: 'nenhuma' } };
    const inj = (await chamar('POST', '/assistente/perguntar', { pergunta: 'resumo da Ana', contato_id: anaId })).corpo;
    assert.doesNotMatch(contextoIa, /98888|ana@exemplo/);
    assert.match(contextoIa, /Ligar no \[telefone\] ou \[e-mail\]/, 'a nota entrou, mascarada');
    assert.equal(inj.resposta, 'Veja  e aqui');
    // IA tenta uma ação proibida: nada volta.
    respostaIa = { resposta: 'Mudei o preço.', artigos: [], tela: '', nao_sei: false, acao: { tipo: 'mudar_preco' } };
    assert.equal((await chamar('POST', '/assistente/perguntar', { pergunta: 'baixa o preço da casa' })).corpo.acao, null);
  });
  // A IA falha na hora: volta a busca na ajuda, não um erro.
  const iaFalha = { estadoSlot: iaLigada.estadoSlot, consultar: async () => { throw Object.assign(new Error('limite'), { codigo: 'RATE_LIMIT' }); } };
  await comServidor(rotas, { ...A, extras: { ia: iaFalha } }, banco, {}, async (chamar) => {
    const r = await chamar('POST', '/assistente/perguntar', { pergunta: 'como conecto meu Instagram?' });
    assert.deepEqual([r.status, r.corpo.sem_ia, r.corpo.artigos[0]?.slug], [200, true, 'conexoes']);
  });
  // Outra conta não consegue focar o contato de A.
  await comServidor(rotas, { usuario: 2, conta: 200, papeis: ['corretor'], extras: { ia: iaLigada } }, banco, {}, async (chamar) => {
    respostaIa = { resposta: 'ok', artigos: [], tela: '', nao_sei: true, acao: { tipo: 'criar_atividade', titulo: 'Ligar', quando: new Date(Date.now() + 86400e3).toISOString(), contato_id: anaId } };
    const r = (await chamar('POST', '/assistente/perguntar', { pergunta: 'quem é a Ana?', contato_id: anaId })).corpo;
    assert.doesNotMatch(contextoIa, /Ana Souza/);
    assert.equal(r.acao.corpo.contato_id, undefined, 'contato de outra conta não entra na ação');
  });
  // Sem o papel de corretor, a rota é barrada.
  await comServidor(rotas, { usuario: 3, conta: 100, papeis: ['operacao'] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('POST', '/assistente/perguntar', { pergunta: 'oi' })).status, 403);
  });
});

test('GET /assistente/ia: sonda o slot sem custo para o painel e o estado "IA indisponível"; só corretor', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, AcomIA, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/assistente/ia')).corpo, { assistente: true });
  });
  await comServidor(rotas, A, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/assistente/ia')).corpo, { assistente: false });
  });
  // A sonda falha: conta como indisponível, não como erro.
  const iaQuebrada = { estadoSlot: async () => { throw new Error('fora do ar'); } };
  await comServidor(rotas, { ...A, extras: { ia: iaQuebrada } }, banco, {}, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/assistente/ia')).corpo, { assistente: false });
  });
  await comServidor(rotas, { usuario: 7, conta: 300, papeis: [] }, banco, {}, async (chamar) => {
    assert.equal((await chamar('GET', '/assistente/ia')).status, 403);
  });
});

const NOMES_504 = {
  contatos: new Map([[1, 'Caio Reis'], [24, 'Bruno Lima'], [302, 'Eva Nunes'], [2418, 'Ana Souza']]),
  pecas: new Map([[7, 'Post da cobertura'], [24, 'Casa no Lago']]),
};
const sem504 = (t: string) => semNumerosInternos(t, NOMES_504);

test('#504: a marca do contexto vira o nome ou sai, sem sobra de pontuação', () => {
  const CASOS: [string, string][] = [
    ['Atenda #cliente2418 primeiro, depois o contato #cliente24.', 'Atenda Ana Souza primeiro, depois o contato Bruno Lima.'],
    ['Mande #peca24 para #cliente24.', 'Mande Casa no Lago para Bruno Lima.'], // mesmo id nos dois
    ['Veja #cliente24/#cliente1, x#cliente302 e &#cliente24', 'Veja Bruno Lima/Caio Reis, xEva Nunes e &Bruno Lima'],
    ['Agende a peça **#peca24** e **#peça7**.', 'Agende a peça **Casa no Lago** e **Post da cobertura**.'],
    ['**Ana Souza (#cliente2418)** está quente; Bruno Lima #cliente24 esfriou.', '**Ana Souza** está quente; Bruno Lima esfriou.'],
    ['Ana (#cliente2418) pediu; a peça “Casa no Lago” (#peca24) saiu.', 'Ana pediu; a peça “Casa no Lago” saiu.'],
    ['Um deles (Bruno Lima, #cliente24) ligou.', 'Um deles (Bruno Lima) ligou.'],
    ['Bruno Lima, #cliente24, pediu retorno.', 'Bruno Lima, pediu retorno.'],
    ['Ligue para #cliente24, Bruno Costa e Eva.', 'Ligue para Bruno Lima, Bruno Costa e Eva.'],
    ['Hoje:\nBruno Lima (#cliente24)\nVeja #cliente2418: Ana Souza.', 'Hoje:\nBruno Lima\nVeja Ana Souza.'],
    ['Bruno (#cliente24, morno)', 'Bruno (morno)'],
    ['**#cliente24**: Bruno Lima', 'Bruno Lima'],
    ['1. **#cliente24** – Bruno Lima\n- **#cliente2418 Ana Souza**: ligar', '1. Bruno Lima\n- **Ana Souza**: ligar'],
    ['**Bruno Lima #cliente24**: ligar', '**Bruno Lima**: ligar'],
    ['Contato #cliente2418: Ana Souza. **Mariana** e #cliente2418', 'Contato Ana Souza. **Mariana** e Ana Souza'],
    ['Falei com Bruno. #cliente24 espera.', 'Falei com Bruno. Bruno Lima espera.'],
    // Marca que não é de ninguém do contexto: sai, sem inventar nome.
    ['- #cliente999: ligar\nFale com o contato #cliente999 hoje.', '- ligar\nFale com o contato hoje.'],
  ];
  for (const [entrada, saida] of CASOS) assert.equal(sem504(entrada), saida, entrada);
  assert.doesNotMatch(sem504('#cliente24#cliente1#PEÇA7 (#cliente999)[#cliente24]#cliente24e'), /#/, 'nenhuma marca fica, em qualquer vizinhança');
});

test('#504: número que o corretor usa e texto sem marca ficam byte a byte, mesmo coincidindo com um id', () => {
  const INTACTOS = [
    'apto #302, unidade #24, o #1 da lista, #24 solto, (#24) e **#24**',
    'O cliente #1 é o mais urgente; o cliente **#1** da lista; Cliente #1: Ana Souza; contato #24 (cliente #302) e a peça #24.',
    'cliente #999, peça #998, #cliente, #clientes24, #imoveis, #123456, #c24, &#24;',
    '# Título\n\n- R$ 24,00   com  espaços   \n\n\t| a  |  b |  \n**** () ,, fim ',
  ];
  for (const t of INTACTOS) assert.equal(sem504(t), t);
});

test('#504: texto longo e hostil não trava', () => {
  for (const parte of [' ', '*', '(', '#', '\t,', 'cliente ', 'cliente #', '#cliente', '#cliente24 ', '(**#cliente999', '9', ' - (cliente **#24**) ']) {
    const t = parte.repeat(Math.ceil(20_000 / parte.length));
    const inicio = performance.now();
    sem504(t);
    sem504(`#cliente${t}`);
    assert.ok(performance.now() - inicio < 1500, `lento com ${JSON.stringify(parte)}: ${performance.now() - inicio} ms`);
  }
});

test('#504: o contexto da IA leva marcas distintas; resposta e título saem com o nome e a ação com o id', async () => {
  assert.match(INSTRUCAO_ASSISTENTE, /#cliente<número> e #peca<número> são internas/);
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, AcomIA, banco, {}, async (chamar) => {
    const ana = (await chamar('POST', '/contatos', { nome: 'Ana Souza', telefone: '61988887777' })).corpo;
    await chamar('POST', '/atividades', { tipo: 'visita', titulo: 'Visita', quando: new Date(Date.now() + 12 * 3600e3).toISOString(), contato_id: ana.id });
    const peca = await banco.dados(100).criar('pecas', { titulo: 'Casa no Lago', estado: 'aprovada' });
    const quando = new Date(Date.now() + 86400e3).toISOString();
    const perguntar = async (resposta: string, acao: Record<string, unknown>) => {
      respostaIa = { resposta, artigos: [], tela: '', nao_sei: false, acao };
      return (await chamar('POST', '/assistente/perguntar', { pergunta: 'quem atendo?', contato_id: ana.id })).corpo;
    };
    const r = await perguntar(`Ligue para #cliente${ana.id}.`, { tipo: 'criar_atividade', titulo: `Ligar para #cliente${ana.id}`, quando, contato_id: ana.id });
    assert.deepEqual([r.resposta, r.acao.corpo.contato_id, r.acao.corpo.titulo], ['Ligue para Ana Souza.', ana.id, 'Ligar para Ana Souza']);
    assert.ok(contextoIa.includes(`Contato #cliente${ana.id}: Ana Souza`), contextoIa);
    assert.ok(contextoIa.includes(`- #cliente${ana.id} Ana Souza · `), contextoIa);
    assert.ok(contextoIa.includes(`- #peca${peca.id} Casa no Lago (aprovada)`), contextoIa);
    assert.doesNotMatch(contextoIa.split('ARTIGOS DA AJUDA')[0], /#\d/, 'nenhum id sem marca');
    const p = await perguntar(`Agendo #peca${peca.id}.`, { tipo: 'agendar_peca', peca_id: peca.id, quando });
    assert.deepEqual([p.resposta, p.acao.rota], ['Agendo Casa no Lago.', `/estudio/pecas/${peca.id}/agendar`]);
    assert.equal((await perguntar('ok', { tipo: 'agendar_peca', peca_id: `#peca${peca.id}`, quando })).acao, null, 'a marca não serve de id');
    // Marca partida pelo corte em 2000 caracteres não vira outra pessoa.
    const longa = (await perguntar(`${'a'.repeat(2000 - `#cliente${ana.id}`.length - 1)} #cliente${ana.id}99`, { tipo: 'nenhuma' })).resposta;
    assert.doesNotMatch(longa, /Ana|#/);
  });
});
