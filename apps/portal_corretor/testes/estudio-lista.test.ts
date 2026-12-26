import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PecaTela } from '../comum/estudio-pedidos';
import { corpoNovaPeca } from '../comum/estudio-pedidos';
import {
  campanhaDoLink,
  chipsDaLista,
  diaCurto,
  filtroValido,
  formatoDaPeca,
  numerosDaPeca,
  fraseDoEstudio,
  numerosDoAlto,
  pecaAberta,
  pecasDoFiltro,
  quandoCurto,
  recusaDoHorario,
  situacaoDaPeca,
  tituloDaPeca,
} from '../comum/estudio-lista';

// Estúdio da rodada 4 (I7, #386): a lógica da lista de peças, da Peça e dos números, sem DOM.

const arte = [{ url: '/a1.jpg' }, { url: '/a2.jpg' }];
const peca = (id: number, extra: Record<string, unknown> = {}): PecaTela => ({ id, objetivo: 'novo_imovel', formato: 'carrossel', estado: 'rascunho', criado_em: '2026-12-01T12:00:00Z', arquivos: arte, ...extra });

test('filtros: cada peça cai em exatamente um de Esperam você, Agendadas e Publicadas; as contagens vão nos chips', () => {
  const pecas = [
    peca(1),
    peca(2, { estado: 'aprovada' }),
    peca(3, { estado: 'erro' }),
    peca(4, { estado: 'rascunho', arquivos: [] }),
    peca(5, { estado: 'agendada', agendada_para: '2026-12-19T21:00:00Z' }),
    peca(6, { estado: 'publicando' }),
    peca(7, { estado: 'publicada' }),
  ];
  assert.deepEqual(chipsDaLista(pecas), [
    { id: 'todos', rotulo: 'Todas' },
    { id: 'esperam', rotulo: 'Esperam você 4' },
    { id: 'agendados', rotulo: 'Agendadas 2' },
    { id: 'publicados', rotulo: 'Publicadas 1' },
  ]);
  assert.deepEqual(pecasDoFiltro(pecas, filtroValido('esperam')).map((p) => p.id), [1, 2, 3, 4]);
  assert.deepEqual(pecasDoFiltro(pecas, filtroValido('agendados')).map((p) => p.id), [5, 6]);
  assert.deepEqual(pecasDoFiltro(pecas, filtroValido('publicados')).map((p) => p.id), [7]);
  assert.equal(pecasDoFiltro(pecas, filtroValido('todos')).length, 7);
  // Valor desconhecido na URL: Todos. O `?etapa=` de antes ainda abre o filtro novo.
  assert.equal(filtroValido('lixo').id, 'todos');
  assert.equal(filtroValido(null).id, 'todos');
  assert.equal(filtroValido(null, 'andamento').id, 'esperam');
  assert.equal(filtroValido(null, 'agendadas').id, 'agendados');
  assert.equal(filtroValido(null, 'publicadas').id, 'publicados');
  assert.equal(filtroValido('publicados', 'andamento').id, 'publicados', 'o filtro novo vale mais que o antigo');
});

test('peça aberta: ?item=, o ?pedido= antigo abre a primeira peça do pedido, id de outra conta é "não encontrado"', () => {
  const pecas = [peca(1), peca(2)];
  assert.deepEqual(pecaAberta(pecas, {}), { peca: null, naoEncontrado: false });
  assert.equal(pecaAberta(pecas, { item: '2' }).peca?.id, 2);
  assert.equal(pecaAberta(pecas, { pedido: '1' }).peca?.id, 1);
  assert.equal(pecaAberta(pecas, { item: '2', pedido: '1' }).peca?.id, 2, '?item= vale mais');
  assert.equal(pecaAberta(pecas, { item: '99' }).naoEncontrado, true);
  assert.equal(pecaAberta(pecas, { item: 'abc' }).naoEncontrado, false, 'lixo na URL é "nada escolhido"');
});

test('o texto de cada linha: título, formato com imagens e legenda, situação com a data', () => {
  assert.equal(formatoDaPeca(peca(1, { legenda: 'Legenda pronta.' })), 'Carrossel · 2 imagens · legenda pronta');
  assert.equal(formatoDaPeca(peca(1, { formato: 'post_1x1', arquivos: [{ url: '/a' }], legenda: '' })), 'Post quadrado · 1 imagem');
  assert.equal(formatoDaPeca(peca(1, { formato: 'story', arquivos: [] })), 'Story');
  assert.equal(tituloDaPeca(peca(1, { titulo: ' Casa no Lago ' })), 'Casa no Lago');
  assert.equal(tituloDaPeca(peca(9, { titulo: '', imovel_titulo: 'Apto Sudoeste' })), 'Apto Sudoeste');
  assert.equal(tituloDaPeca(peca(9)), 'Peça 9');
  assert.deepEqual(situacaoDaPeca(peca(1)), { rotulo: 'Espera você', cor: 'alerta' });
  assert.equal(situacaoDaPeca(peca(1, { arquivos: [] })).rotulo, 'Falta a arte · espera você');
  const agendada = situacaoDaPeca(peca(1, { estado: 'agendada', agendada_para: '2026-12-19T21:00:00Z' }), 'America/Sao_Paulo');
  assert.equal(agendada.rotulo, 'Agendada · sáb 19 dez, 18 h');
  assert.equal(situacaoDaPeca(peca(1, { estado: 'publicada', publicada_em: '2026-12-12T15:00:00Z' }), 'America/Sao_Paulo').rotulo, 'Publicada · 12 dez');
  assert.equal(quandoCurto(null), '—');
  assert.equal(quandoCurto('lixo'), '—');
  assert.equal(diaCurto(null), '—');
});

test('números por peça: só na publicada e só com a rota; a legenda é "pelo link da peça"', () => {
  const numeros = { visitas_pagina: 214, contatos: 3, legenda: 'pelo link da peça' };
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros })), 'Pelo link da peça: 214 visitas · 3 contatos');
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros: { ...numeros, visitas_pagina: 1, contatos: 1 } })), 'Pelo link da peça: 1 visita · 1 contato');
  // Zero medido é zero (a rota mediu); sem a rota, nenhuma frase e nenhum zero inventado.
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros: { ...numeros, visitas_pagina: 0, contatos: 0 } })), 'Pelo link da peça: 0 visitas · 0 contatos');
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada' })), null);
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros: null })), null);
  for (const pela of [{}, { visitas_pagina: 214 }, { contatos: 3 }, { visitas_pagina: 214, contatos: null }]) assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros: pela })), null, 'número pela metade não vira zero');
  assert.equal(numerosDaPeca(peca(1, { estado: 'agendada', numeros })), null, 'só a peça publicada tem número');
  assert.equal(numerosDaPeca(peca(1, { estado: 'publicada', numeros: { ...numeros, legenda: '' } }))?.startsWith('Pelo link da peça'), true, 'sem legenda da rota, a nossa: nunca "do Instagram"');
  assert.doesNotMatch(numerosDaPeca(peca(1, { estado: 'publicada', numeros }))!, /Instagram/);
});

test('dois números do alto: publicados no mês e contatos pelo link, com a fração; sem a rota, nada', () => {
  assert.deepEqual(numerosDoAlto(null), { publicados: null, contatos: null, legendaContatos: 'Contatos pelo link das peças' });
  assert.equal(numerosDoAlto({ publicadas: 6 }).publicados, 6);
  assert.equal(numerosDoAlto({ publicadas: 6 }).contatos, null, 'sem os contatos da rota, o segundo número não aparece');
  const f = { num: 11, den: 38, texto: '28,9% · 11 de 38' };
  assert.deepEqual(numerosDoAlto({ publicadas: 6, contatos_das_pecas: f }), { publicados: 6, contatos: '28,9% · 11 de 38', legendaContatos: 'Contatos pelo link das peças' });
  // Poucos casos: só a fração, como a rota entrega.
  assert.equal(numerosDoAlto({ publicadas: 2, contatos_das_pecas: { num: 2, den: 6, texto: '2 de 6 · poucos casos' } }).contatos, '2 de 6 · poucos casos');
  assert.equal(numerosDoAlto({ publicadas: 0 }).publicados, 0, 'zero publicado é zero');
});

test('a campanha do link é lida do link que a rota entrega; a tela não monta link', () => {
  assert.equal(campanhaDoLink('https://pagina.exemplo/corretor?utm_source=instagram&utm_medium=estudio&utm_campaign=peca-12'), 'peca-12');
  assert.equal(campanhaDoLink('https://pagina.exemplo/corretor'), null);
  assert.equal(campanhaDoLink(null), null);
});

test('Nova peça: o "O que destacar" vai como pedido; vazio, sem a chave; o resto segue padrão', () => {
  assert.deepEqual(corpoNovaPeca({ imovel_id: 5, formato: 'carrossel', destaque: '  a varanda gourmet ' }), { imovel_id: 5, formatos: ['carrossel'], objetivo: 'novo_imovel', pedido: 'a varanda gourmet' });
  assert.deepEqual(corpoNovaPeca({ imovel_id: '5', formato: 'story', destaque: '   ' }), { imovel_id: 5, formatos: ['story'], objetivo: 'novo_imovel' });
  assert.equal(corpoNovaPeca({ imovel_id: 5, formato: 'xx' }).formatos[0], 'post_4x5');
  assert.equal(corpoNovaPeca({ imovel_id: 5, destaque: 'x'.repeat(2000) }).pedido?.length, 2000); // #501: não corta; a rota recusa
});

test('Nova peça de um tema livre: sem imóvel, objetivo "destaque", o tema e o destaque no pedido', () => {
  assert.deepEqual(corpoNovaPeca({ tema: ' Dicas para financiar. ', destaque: 'FGTS', formato: 'story', imovel_id: 5 }), { formatos: ['story'], objetivo: 'destaque', pedido: 'Dicas para financiar. FGTS' });
  assert.equal(corpoNovaPeca({ tema: 'x'.repeat(2000) }).pedido?.length, 2000); // #501: não corta; a rota recusa
});

test('a frase do cabeçalho: quem espera, o que saiu no mês e os contatos; sem o resumo da rota, nunca um zero inventado', () => {
  assert.equal(fraseDoEstudio([peca(1), peca(2)], null), '2 peças esperam você.');
  assert.equal(fraseDoEstudio([], undefined), 'Nenhuma peça espera você.');
  assert.equal(
    fraseDoEstudio([peca(1)], { publicadas: 1, contatos_das_pecas: { num: 2, den: 6, texto: '2 de 6 · poucos casos' } }),
    '1 peça espera você. 1 publicada este mês. Contatos pelo link das peças: 2 de 6 · poucos casos.',
  );
  assert.equal(fraseDoEstudio([], { publicadas: 0 }), 'Nenhuma peça espera você. Nenhuma publicada este mês.');
});

test('datas no fuso dado: a noite em que o dia civil da conta é outro', () => {
  const noite = '2026-12-19T01:30:00Z';
  assert.equal(quandoCurto(noite, 'America/Sao_Paulo'), 'sex 18 dez, 22:30 h');
  assert.equal(quandoCurto(noite, 'UTC'), 'sáb 19 dez, 1:30 h');
  assert.equal(quandoCurto('2027-01-01T02:00:00Z', 'America/Sao_Paulo'), 'qui 31 dez, 23 h');
  assert.equal(diaCurto(noite, 'America/Sao_Paulo'), '18 dez');
  assert.equal(situacaoDaPeca(peca(1, { estado: 'agendada', agendada_para: noite }), 'America/Sao_Paulo').rotulo, 'Agendada · sex 18 dez, 22:30 h');
  assert.equal(situacaoDaPeca(peca(1, { estado: 'publicada', publicada_em: noite }), 'America/Sao_Paulo').rotulo, 'Publicada · 18 dez');
});

test('o horário que a rota de agendar recusa: vazio, menos de 5 minutos, mais de 90 dias', () => {
  const agora = new Date('2026-12-20T12:00:00Z');
  const daqui = (min: number) => new Date(agora.getTime() + min * 60_000);
  assert.equal(recusaDoHorario(null, agora), 'Escolha o dia e a hora.');
  assert.match(recusaDoHorario(daqui(-60), agora)!, /5 minutos/);
  assert.match(recusaDoHorario(daqui(4), agora)!, /5 minutos/);
  assert.equal(recusaDoHorario(daqui(5), agora), null);
  assert.equal(recusaDoHorario(daqui(90 * 24 * 60), agora), null);
  assert.match(recusaDoHorario(daqui(90 * 24 * 60 + 1), agora)!, /90 dias/);
});
