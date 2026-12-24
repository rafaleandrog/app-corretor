import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADOS_PECA, FERRAMENTA, FERRAMENTAS, FERRAMENTAS_NA_TELA, ferramentaValida } from '../comum/estudio';
import {
  acaoPrincipal,
  agruparPedidos,
  arquivosParaBaixar,
  corpoNovaPeca,
  ETAPAS,
  etapasVisiveis,
  etapaValida,
  FORMATOS_NOVA_PECA,
  MOTIVOS_NOVA_PECA,
  nomeArquivoArte,
  pedidosNaEtapa,
  paraFerramenta,
  proximoPasso,
  textoLegenda,
  type PecaTela,
} from '../comum/estudio-pedidos';

// Estúdio simplificado (#299, M6): as quatro etapas, a ação principal pela conexão do Instagram, o
// corpo do "Nova peça" e o que "Baixar" entrega. Sem DOM.

const T0 = Date.parse('2026-12-01T12:00:00Z');
const em = (ms: number) => new Date(T0 + ms).toISOString();
const peca = (id: number, extra: Partial<PecaTela> = {}): PecaTela => ({ id, pedido: null, imovel_id: 5, objetivo: 'novo_imovel', formato: 'post_4x5', estado: 'rascunho', criado_em: em(id * 1000), arquivos: [], ...extra });
const arte = { arquivos: [{ url: '/a.jpg' }] };

test('etapas: quatro, sem "Todas", e cada estado de peça cai em exatamente uma', () => {
  assert.deepEqual(ETAPAS.map((e) => e.rotulo), ['Em andamento', 'Prontas', 'Agendadas', 'Publicadas']);
  const esperado: Record<string, string> = {
    'rascunho sem arte': 'andamento',
    'rascunho com arte': 'andamento',
    'rejeitada sem arte': 'andamento',
    'rejeitada com arte': 'andamento',
    'aprovada sem arte': 'andamento', // sobra de versões antigas: a ação principal é enviar a arte
    'aprovada com arte': 'prontas',
    'agendada sem arte': 'agendadas',
    'agendada com arte': 'agendadas',
    'publicando sem arte': 'agendadas',
    'publicando com arte': 'agendadas',
    'publicada sem arte': 'publicadas',
    'publicada com arte': 'publicadas',
    'erro sem arte': 'andamento',
    'erro com arte': 'andamento', // erro sem aprovação: volta a "Aprovar"
  };
  for (const estado of ESTADOS_PECA) {
    for (const comArte of [false, true]) {
      const nome = `${estado} ${comArte ? 'com' : 'sem'} arte`;
      const p = peca(1, { estado, ...(comArte ? arte : {}) });
      assert.deepEqual(ETAPAS.filter((e) => e.casa(p)).map((e) => e.id), [esperado[nome]], nome);
    }
  }
  // Erro de publicação (aprovada antes): "Prontas", para baixar ou tentar de novo.
  assert.deepEqual(ETAPAS.filter((e) => e.casa(peca(1, { estado: 'erro', aprovada_em: em(0), ...arte }))).map((e) => e.id), ['prontas']);
});

test('etapas: links antigos continuam abrindo; desconhecida ou vazia é a lista inteira', () => {
  assert.equal(etapaValida('arte')?.id, 'andamento');
  assert.equal(etapaValida('aprovar')?.id, 'andamento');
  assert.equal(etapaValida('prontas')?.id, 'prontas');
  assert.equal(etapaValida('todas'), null);
  assert.equal(etapaValida(''), null);
  assert.equal(etapaValida(null), null);
  assert.equal(etapaValida('qualquer'), null);
});

test('etapas: "Agendadas" só aparece com peça agendada (ou escolhida); a lista segue a última atualização', () => {
  const sem = [peca(1), peca(2, { estado: 'publicada', ...arte })];
  assert.deepEqual(etapasVisiveis(sem, null).map((e) => e.id), ['andamento', 'prontas', 'publicadas']);
  assert.deepEqual(etapasVisiveis(sem, 'agendadas').map((e) => e.id), ['andamento', 'prontas', 'agendadas', 'publicadas'], 'escolhida, fica para poder sair dela');
  assert.deepEqual(etapasVisiveis([...sem, peca(3, { estado: 'publicando', ...arte })], null).map((e) => e.id), ['andamento', 'prontas', 'agendadas', 'publicadas']);
  // Sem filtro, todos os pedidos, o atualizado por último primeiro (não o criado por último).
  const pedidos = agruparPedidos([
    peca(1, { pedido: 'a', atualizado_em: em(50e3) }),
    peca(2, { pedido: 'b', atualizado_em: em(10e3) }),
    peca(3, { pedido: 'c', atualizado_em: em(30e3), estado: 'aprovada', ...arte }),
  ]);
  assert.deepEqual(pedidosNaEtapa(pedidos, null).map((x) => x.id), [1, 3, 2]);
  assert.deepEqual(pedidosNaEtapa(pedidos, 'prontas').map((x) => x.id), [3]);
  assert.deepEqual(pedidosNaEtapa(pedidos, 'andamento').map((x) => x.id), [1, 2]);
});

test('ação principal pela conexão: sem Instagram, Baixar no lugar de Publicar e de Tentar de novo', () => {
  const aprovada = peca(1, { estado: 'aprovada', aprovada_em: em(0), ...arte });
  const erro = peca(1, { estado: 'erro', aprovada_em: em(0), ...arte });
  assert.equal(acaoPrincipal(aprovada, true), 'publicar');
  assert.equal(acaoPrincipal(aprovada, false), 'baixar');
  assert.equal(acaoPrincipal(erro, true), 'tentar_de_novo');
  assert.equal(acaoPrincipal(erro, false), 'baixar');
  // O resto não depende da conexão.
  for (const estado of ['rascunho', 'rejeitada', 'agendada', 'publicando', 'publicada']) {
    const p = peca(1, { estado, ...arte });
    assert.equal(acaoPrincipal(p, false), acaoPrincipal(p, true), estado);
  }
  assert.equal(proximoPasso(erro, 'Canva IA', false), 'A publicação falhou. Baixe e publique pelo Instagram, ou reconecte em Ajustes › Instagram e Canva.');
  assert.match(proximoPasso(aprovada, 'Canva IA', false)!, /baixe a arte e a legenda/);
  assert.doesNotMatch(proximoPasso(aprovada, 'Canva IA', false)!, /publique agora|agende/);
});

test('o nome da ferramenta dentro da frase: "no Canva", "em outra ferramenta" (O35)', () => {
  const falta = peca(1);
  assert.equal(proximoPasso(falta, FERRAMENTA.canva.rotulo), 'Próximo passo: copie a descrição, gere a arte no Canva e envie aqui.');
  assert.equal(proximoPasso(falta, FERRAMENTA.outra.rotulo), 'Próximo passo: copie a descrição, gere a arte em outra ferramenta e envie aqui.');
  assert.deepEqual([paraFerramenta(FERRAMENTA.canva.rotulo), paraFerramenta(FERRAMENTA.outra.rotulo)], ['para o Canva', 'para outra ferramenta']);
});

test('Nova peça: formatos e motivos na ordem do pedido; o corpo é imóvel, um formato e o objetivo', () => {
  assert.deepEqual(FORMATOS_NOVA_PECA.map((f) => [f.valor, f.rotulo]), [['post_4x5', 'Post (4:5)'], ['post_1x1', 'Post quadrado'], ['story', 'Story'], ['carrossel', 'Carrossel']]);
  assert.deepEqual(MOTIVOS_NOVA_PECA.map((m) => [m.valor, m.rotulo]), [['novo_imovel', 'Imóvel novo'], ['baixou_preco', 'Baixou o preço'], ['vendido', 'Vendido'], ['visita_aberta', 'Visita aberta']]);
  assert.deepEqual(corpoNovaPeca({ imovel_id: '7', formato: 'carrossel', objetivo: 'vendido' }), { imovel_id: 7, formatos: ['carrossel'], objetivo: 'vendido' });
  assert.deepEqual(corpoNovaPeca({ imovel_id: '7', formato: 'xxx', objetivo: 'destaque' }), { imovel_id: 7, formatos: ['post_4x5'], objetivo: 'novo_imovel' }, 'fora da lista: o padrão');
});

test('ferramentas na tela: só Canva IA e Outra ferramenta; claude_design segue aceito no backend', () => {
  assert.deepEqual(FERRAMENTAS_NA_TELA.map((f) => f.rotulo), ['Canva IA', 'Outra ferramenta']);
  assert.ok(FERRAMENTAS.includes('claude_design'));
  assert.equal(ferramentaValida('claude_design'), 'claude_design');
});

test('Baixar: nomes {codigo}-{formato}-{n}.{ext} na ordem dos slides e a legenda com as hashtags', () => {
  assert.equal(nomeArquivoArte('IM-0005', 'post_4x5', 1, '/x/arte.PNG?sig=1'), 'IM-0005-post_4x5-1.png');
  assert.equal(nomeArquivoArte('IM-0005', 'story', 2, '/x/arte.jpeg'), 'IM-0005-story-2.jpg');
  assert.equal(nomeArquivoArte(null, 'story', 1, '/x/arte'), 'peca-story-1.jpg', 'sem código e sem extensão');
  assert.equal(nomeArquivoArte('AP 12/B', 'post_1x1', 1, '/a.webp'), 'AP-12-B-post_1x1-1.webp');
  assert.equal(textoLegenda({ legenda: 'Casa nova. ', hashtags: '#Lago' }), 'Casa nova.\n\n#Lago');
  assert.equal(textoLegenda({ legenda: 'Só legenda', hashtags: null }), 'Só legenda');
  const b = arquivosParaBaixar({
    ...peca(1, { formato: 'carrossel', imovel_codigo: 'IM-9' }),
    legenda: 'L',
    hashtags: '#H',
    arquivos: [{ ordem: 2, url: '/b.png' }, { ordem: 1, url: '/a.jpg' }, { ordem: 3, url: null }],
  });
  assert.deepEqual(b, { imagens: [{ url: '/a.jpg', nome: 'IM-9-carrossel-1.jpg' }, { url: '/b.png', nome: 'IM-9-carrossel-2.png' }], legenda: 'L\n\n#H' });
});
