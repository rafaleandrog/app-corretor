import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../schema.json';
import { rotas } from '../backend/rotas';
import { contarPassagens } from '../backend/funil';
import { negociacaoPublica } from '../comum/portal-cliente';
import { BancoFalso, comServidor, type Ator, type Unico } from './apoio';

// #497: a oferta do comprador registrada à mão devolve a vez ao corretor (`aguardando_corretor`), e o que o
// cliente vê no portal não muda por causa de um registro interno.

const EM_ANDAMENTO = (schema.tabelas.negociacoes.unicos as unknown[]).find((u) => !Array.isArray(u)) as Exclude<Unico, string>;
const UNICOS: Record<string, Unico[]> = { negociacoes: [EM_ANDAMENTO, 'codigo'], mandatos_negociacao: ['negociacao_id+versao'], config_negociador: ['chave'] };

const RECUO = 87_654_321;
const ALVO = 91_234_567;
const BATNA = 'Proposta-secreta-de-outro-comprador';
const MANDATO = { preco_pedido_c: 95_000_000, alvo_c: ALVO, recuo_c: RECUO, batna_vendedor: BATNA, passo_max_pct: 0.5, rodadas_max: 8, validade: '2099-12-31', autonomia: 'pergunta_antes' };

type Chamar = Parameters<Parameters<typeof comServidor>[4]>[0];
interface Cena {
  banco: BancoFalso;
  chamar: Chamar;
  nid: number;
  linha: () => Record<string, any>;
  oferta: (valor_c?: number) => Promise<any>;
  contra: (canal?: string, valor_c?: number) => Promise<any>;
}

async function cena(fn: (c: Cena) => Promise<void>, barreiras?: (banco: BancoFalso) => void) {
  const banco = new BancoFalso(UNICOS);
  const d = banco.dados(100);
  const contato = await d.criar('contatos', { nome: 'Ana Ribeiro', telefone: '+5561999990000' });
  const negocio = await d.criar('negocios', { contato_id: contato.id, titulo: 'Compra apto', pipeline: 'compra', etapa_id: 1, responsavel_id: 1 });
  const imovel = await d.criar('imoveis', { codigo: 'IM-0001', titulo: 'Apto Asa Sul', preco_c: 95_000_000 });
  const ator: Ator = { usuario: 1, conta: 100, papeis: ['corretor'], extras: { eventos: { publicar: async () => ({ id: 1 }) } } };
  await comServidor(rotas, ator, banco, {}, async (chamar) => {
    const nid = (await chamar('POST', '/negociacoes', { negocio_id: negocio.id, imovel_id: imovel.id })).corpo.id;
    assert.equal((await chamar('PUT', `/negociacoes/${nid}/mandato`, MANDATO)).status, 200);
    barreiras?.(banco);
    const linha = () => banco.linhas('negociacoes').find((n) => n.id === nid)!;
    const propor = async (corpo: Record<string, unknown>) => {
      const r = await chamar('POST', `/negociacoes/${nid}/propostas`, corpo);
      assert.equal(r.status, 201, JSON.stringify(r.corpo));
      return r.corpo;
    };
    await fn({
      banco,
      chamar,
      nid,
      linha,
      oferta: (valor_c = 90_000_000) => propor({ direcao: 'comprador', valor_c }),
      contra: (canal = 'portal', valor_c = 94_900_000) => propor({ direcao: 'vendedor', valor_c, canal }),
    });
  });
}

test('contraproposta enviada e depois oferta à mão: a vez é do corretor e entra em "Aguardando você"', () =>
  cena(async ({ banco, chamar, nid, linha, oferta, contra }) => {
    await contra();
    assert.equal(linha().estado, 'aguardando_cliente');
    await oferta();
    assert.equal(linha().estado, 'aguardando_corretor');
    // O recorte do filtro "Aguardando você" da lista e o "esperam você" do Início.
    const lista = (await chamar('GET', '/negociacoes?estado=aguardando_corretor,ativa')).corpo;
    assert.deepEqual(lista.dados.map((n: any) => [n.id, n.estado]), [[nid, 'aguardando_corretor']]);
    const texto = JSON.stringify(lista);
    for (const sigiloso of [String(RECUO), String(ALVO), BATNA]) assert.ok(!texto.includes(sigiloso), 'lista sem sigilo');
    assert.equal(await contarPassagens(banco.dados(100)), 1);
  }));

test('no portal, a passagem da vez ao corretor só muda `situacao`: as mesmas propostas, os mesmos botões, nada do mandato', () =>
  cena(async ({ banco, linha, oferta, contra }) => {
    await contra();
    await oferta();
    assert.equal(linha().estado, 'aguardando_corretor');
    const publicada = (estado: string) => negociacaoPublica({ ...linha(), estado }, banco.linhas('propostas'), null);
    const antes = publicada('aguardando_cliente');
    const depois = publicada(linha().estado);
    assert.deepEqual(antes.propostas.map((p) => [p.quem, p.valor_c]), [['vendedor', 94_900_000], ['voce', 90_000_000]]);
    assert.deepEqual({ ...depois, situacao: antes.situacao }, antes);
    // `situacao` só vira texto na página quando o cliente não pode agir (frontend/publico/selecao.ts).
    assert.equal(depois.pode_agir, true);
    for (const sigiloso of [String(RECUO), String(ALVO), BATNA]) assert.ok(!JSON.stringify([antes, depois]).includes(sigiloso), 'portal sem sigilo');
  }));

test('nova contraproposta enviada depois da oferta à mão: a vez volta ao cliente', () =>
  cena(async (c) => {
    await c.contra();
    await c.oferta();
    assert.equal(c.linha().estado, 'aguardando_corretor');
    await c.contra('portal', 94_800_000);
    assert.equal(c.linha().estado, 'aguardando_cliente');
  }));

test('os outros estados não mudam com a oferta à mão', async () => {
  for (const estado of ['ativa', 'aguardando_corretor', 'aguardando_proprietario', 'pausada']) {
    await cena(async ({ linha, oferta }) => {
      linha().estado = estado;
      await oferta();
      assert.equal(linha().estado, estado, estado);
    });
  }
});

test('resposta do vendedor registrada à mão não muda o estado', () =>
  cena(async ({ linha, oferta, contra }) => {
    await contra();
    await contra('registro', 94_000_000);
    assert.equal(linha().estado, 'aguardando_cliente');
    await oferta();
    await contra('registro', 93_900_000);
    assert.equal(linha().estado, 'aguardando_corretor');
  }));

test('resposta do proprietário pela rota de propostas não muda o estado', () =>
  cena(async ({ chamar, nid, linha, contra }) => {
    await contra();
    assert.equal((await chamar('POST', `/negociacoes/${nid}/propostas`, { direcao: 'proprietario', valor_c: 93_000_000 })).status, 201);
    assert.equal(linha().estado, 'aguardando_cliente');
  }));

test('o estado é o relido sob a trava: pausada no meio do caminho continua pausada', async () => {
  let armado = false;
  await cena(
    async ({ linha, oferta, contra }) => {
      await contra();
      armado = true;
      await oferta();
      assert.equal(linha().estado, 'pausada');
    },
    (banco) => {
      const original = banco.dados.bind(banco);
      (banco as any).dados = (conta: number | null, global = false) => {
        const h = original(conta, global);
        const buscar = h.buscar;
        h.buscar = async (t: string, id: number, op?: unknown) => {
          const r = await buscar(t, id, op);
          if (t === 'negociacoes' && armado) {
            armado = false;
            const copia = { ...r };
            banco.linhas('negociacoes').find((n) => n.id === id)!.estado = 'pausada';
            return copia;
          }
          return r;
        };
        return h;
      };
    },
  );
});

test('no Início, a oferta à mão numa negociação da IA não diz que o Negociador a passou', () =>
  cena(async ({ chamar, oferta, contra }) => {
    await contra();
    await oferta();
    const r = await chamar('GET', '/inicio');
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.match(r.corpo.passagens[0].motivo, /^Oferta de R\$\s?900\.000 esperando a sua resposta$/);
    assert.equal('agente' in r.corpo.passagens[0], false, 'sem o chip do Negociador');
  }));
