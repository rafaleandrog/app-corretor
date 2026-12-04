import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas } from '../backend/rotas';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// #337: `propostas.concessao` e `contrapartida` são colunas `json` (JSONB). A string crua ("Prazo de
// entrega") não é JSON e o PostgreSQL a recusa (`invalid input syntax for type json`), o 500 da
// instância. O banco falso imita essa regra do JSONB (apoio.ts, `comoJson`).

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = { negociacoes: [EM_ANDAMENTO, 'codigo'], mandatos_negociacao: ['negociacao_id+versao'] };

const RECUO = 136_000_000;
const ALVO = 141_250_000;
const BATNA = 'QAZETA-outra-oferta';
const MANDATO = {
  preco_pedido_c: 150_000_000,
  alvo_c: ALVO,
  recuo_c: RECUO,
  batna_vendedor: BATNA,
  concessoes: [{ item: 'Prazo de entrega', limite: 'ate 90 dias', contrapartida: 'sinal maior' }],
  validade: '2099-12-31',
  autonomia: 'pergunta_antes',
};

function eventosFalsos() {
  const publicados: { tipo: string; payload: Record<string, unknown> }[] = [];
  return { publicados, publicar: async (tipo: string, payload: Record<string, unknown>) => (publicados.push({ tipo, payload }), { id: publicados.length }) };
}

test('#337: proposta com concessão e contrapartida grava (201) e volta como texto, em registro e no Fazer agora', async () => {
  const banco = new BancoFalso(UNICOS);
  const ev = eventosFalsos();
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Cliente', telefone: '+5561991234567' });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Casa', preco_c: 150_000_000 });
  const ator: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { eventos: ev } };
  await comServidor(rotas, ator, banco, {}, async (chamar) => {
    const nid = (await chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id })).corpo.id;
    assert.equal((await chamar('PUT', `/negociacoes/${nid}/mandato`, MANDATO)).status, 200);

    // Registro do vendedor, com os dois campos e com cada um sozinho (os casos da issue).
    const ambos = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'vendedor', valor_c: 145_000_000, concessao: 'Prazo de entrega', contrapartida: 'sinal maior' });
    assert.equal(ambos.status, 201, JSON.stringify(ambos.corpo));
    assert.deepEqual([ambos.corpo.concessao, ambos.corpo.contrapartida], ['Prazo de entrega', 'sinal maior']);
    const comprador = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 131_000_000, concessao: 'X', contrapartida: 'Y' });
    assert.equal(comprador.status, 201, JSON.stringify(comprador.corpo));
    const soConcessao = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'comprador', valor_c: 132_000_000, concessao: 'X' });
    assert.equal(soConcessao.status, 201, JSON.stringify(soConcessao.corpo));
    assert.equal(soConcessao.corpo.contrapartida, null);

    // Envio pelo Fazer agora: passa pelas validações de 10.9.7 e grava.
    const envio = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'vendedor', valor_c: 144_000_000, canal: 'wa_me', concessao: 'Prazo de entrega', contrapartida: 'sinal maior' });
    assert.equal(envio.status, 201, JSON.stringify(envio.corpo));

    // No banco, o valor é JSON válido (string JSON), e a leitura devolve o mesmo texto.
    const gravadas = banco.linhas('propostas');
    assert.ok(gravadas.every((p) => p.concessao === null || typeof p.concessao === 'string'));
    const lista = (await chamar('GET', `/negociacoes/${nid}/propostas`)).corpo.dados;
    assert.deepEqual(
      lista.map((p: any) => [p.concessao, p.contrapartida]),
      [['Prazo de entrega', 'sinal maior'], ['X', 'Y'], ['X', null], ['Prazo de entrega', 'sinal maior']],
    );

    // As validações de 10.9.7 continuam: fora do mandato e sem contrapartida dão 422, nada gravado.
    const antes = banco.linhas('propostas').length;
    const fora = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'vendedor', valor_c: 143_000_000, canal: 'wa_me', concessao: 'Piscina grátis', contrapartida: 'sinal maior' });
    assert.equal(fora.status, 422, JSON.stringify(fora.corpo));
    assert.match(JSON.stringify(fora.corpo), /CONCESSAO_FORA_DO_MANDATO/);
    const semContra = await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'vendedor', valor_c: 143_000_000, canal: 'wa_me', concessao: 'Prazo de entrega' });
    assert.equal(semContra.status, 422, JSON.stringify(semContra.corpo));
    assert.equal(banco.linhas('propostas').length, antes);

    // Nada de recuo, alvo ou BATNA nos eventos.
    const payloads = JSON.stringify(ev.publicados);
    for (const v of [String(RECUO), String(ALVO), BATNA]) assert.ok(!payloads.includes(v), `evento vazou ${v}`);
  });
});
