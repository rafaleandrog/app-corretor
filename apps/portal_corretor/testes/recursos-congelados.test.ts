import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { rotas } from '../backend/rotas';
import { PARAMETRO_RECURSOS_CONGELADOS, recursosDaResposta, recursosDoParametro, RECURSOS_DESLIGADOS } from '../comum/recursos';
import { destinoCongelado, enderecoDaConversaNaFicha, resolverEndereco } from '../frontend/enderecos';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Recursos congelados (#287, "congelar não é apagar"): o parâmetro `mostrar_recursos_congelados` (por
// instância, padrão desligado) governa só as entradas de tela da Conversas e da aba Empreendimentos. Rotas e
// ferramentas MCP seguem iguais. O comportamento no DOM está em recursos-congelados-chromium.test.ts.

const manifesto = JSON.parse(readFileSync(resolve(process.cwd(), 'manifesto.json'), 'utf8'));
const UNICOS = { contatos: ['telefone'], imoveis: ['codigo'], perfis_corretor: ['usuario_id'] };
const shell = { urlApp: (sub: string) => `https://corretor.exemplo/portal_corretor${sub}` };
const parametro = (valor: unknown) => ({ obter: async (slug: string) => (slug === PARAMETRO_RECURSOS_CONGELADOS ? valor : null) });
const ator = (conta: number, extras: Record<string, unknown>): Ator => ({ usuario: conta / 100, conta, papeis: ['corretor'], extras });

test('manifesto: parâmetro bool da instância, desligado por padrão', () => {
  const p = manifesto.parametros[PARAMETRO_RECURSOS_CONGELADOS];
  assert.equal(p.tipo, 'bool');
  assert.equal(p.padrao, false);
  assert.ok(!p.secret);
  assert.match(p.descricao, /^Mostrar recursos congelados\./);
  assert.match(p.descricao, /não são apagados/);
});

test('regras puras: só true liga; resposta sem o campo é desligado', () => {
  assert.deepEqual(recursosDoParametro(true), { conversas: true, empreendimentos: true });
  for (const v of [false, null, undefined, 'true', 1]) assert.deepEqual(recursosDoParametro(v), RECURSOS_DESLIGADOS, String(v));
  assert.deepEqual(recursosDaResposta({ recursos: { conversas: true, empreendimentos: false } }), { conversas: true, empreendimentos: false });
  assert.deepEqual(recursosDaResposta({}), RECURSOS_DESLIGADOS);
  assert.deepEqual(recursosDaResposta(null), RECURSOS_DESLIGADOS);
  assert.deepEqual(recursosDaResposta({ recursos: { conversas: 'sim' } }), RECURSOS_DESLIGADOS);
});

test('destinoCongelado: desligado redireciona Conversas e Empreendimentos; ligado e Números abrem', () => {
  const off = RECURSOS_DESLIGADOS;
  const on = { conversas: true, empreendimentos: true };
  assert.deepEqual(destinoCongelado('/conversas', '?item=5', off), { para: '/clientes', conversa: 5 });
  assert.deepEqual(destinoCongelado('/conversas/', '?item=5', off), { para: '/clientes', conversa: 5 });
  assert.deepEqual(destinoCongelado('/conversas', '', off), { para: '/clientes' });
  assert.deepEqual(destinoCongelado('/conversas', '?item=abc', off), { para: '/clientes' });
  assert.deepEqual(destinoCongelado('/conversas', '?item=0', off), { para: '/clientes' });
  for (const [sub, busca] of [['/empreendimentos', ''], ['/empreendimentos/3', ''], ['/imoveis', '?aba=empreendimentos&item=3']]) {
    assert.deepEqual(destinoCongelado(sub, busca, off), { para: '/imoveis', aviso: 'empreendimentos' }, sub + busca);
  }
  // Os demais endereços não são de recurso congelado: Números fica sempre (só saiu do menu).
  for (const [sub, busca] of [['/numeros', ''], ['/desempenho', ''], ['/imoveis', ''], ['/imoveis', '?item=9'], ['/imoveis/9', ''], ['/clientes', '?item=7'], ['/', '']]) {
    assert.equal(destinoCongelado(sub, busca, off), null, sub + busca);
  }
  // Ligado, nada redireciona.
  for (const [sub, busca] of [['/conversas', '?item=5'], ['/empreendimentos', ''], ['/empreendimentos/3', ''], ['/imoveis', '?aba=empreendimentos']]) {
    assert.equal(destinoCongelado(sub, busca, on), null, sub + busca);
  }
  // Cada um separado: um ligado não abre o outro.
  assert.equal(destinoCongelado('/conversas', '', { conversas: true, empreendimentos: false }), null);
  assert.ok(destinoCongelado('/empreendimentos', '', { conversas: true, empreendimentos: false }));
  // O destino da conversa é a aba Conversa da ficha (o mesmo endereço da #286), que abre a tela de Clientes.
  assert.equal(enderecoDaConversaNaFicha(7), '/clientes?item=7&secao=conversa');
  assert.equal(resolverEndereco('/clientes').chave, 'clientes');
});

test('GET /conta devolve recursos pelo parâmetro da instância; falha na leitura vale desligado', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, ator(100, { parametros: parametro(true) }), banco, shell, async (chamar) => {
    const r = await chamar('GET', '/conta');
    assert.equal(r.status, 200, JSON.stringify(r.corpo));
    assert.deepEqual(r.corpo.recursos, { conversas: true, empreendimentos: true });
  });
  await comServidor(rotas, ator(100, { parametros: parametro(false) }), banco, shell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/conta')).corpo.recursos, RECURSOS_DESLIGADOS);
  });
  const quebrado = { obter: async () => { throw new Error('banco fora'); } };
  await comServidor(rotas, ator(100, { parametros: quebrado }), banco, shell, async (chamar) => {
    const r = await chamar('GET', '/conta');
    assert.equal(r.status, 200, 'a tela não trava');
    assert.deepEqual(r.corpo.recursos, RECURSOS_DESLIGADOS);
  });
  // Sem o helper de parâmetros (shell antigo): desligado.
  await comServidor(rotas, ator(100, {}), banco, shell, async (chamar) => {
    assert.deepEqual((await chamar('GET', '/conta')).corpo.recursos, RECURSOS_DESLIGADOS);
  });
});

test('isolamento (spec 4.5): o interruptor é da instância e nada da conta B entra na resposta da conta A', async () => {
  const banco = new BancoFalso(UNICOS);
  const ligado = parametro(true);
  await comServidor(rotas, ator(200, { parametros: ligado }), banco, shell, async (chamar) => {
    assert.equal((await chamar('PUT', '/conta/perfil', { nome: 'Conta B', cidade: 'Goiânia' })).status, 200);
  });
  await comServidor(rotas, ator(100, { parametros: ligado }), banco, shell, async (chamar) => {
    const r = (await chamar('GET', '/conta')).corpo;
    assert.deepEqual(r.recursos, { conversas: true, empreendimentos: true });
    assert.equal(r.perfil, null, 'o perfil da conta B não aparece na A');
    assert.ok(!JSON.stringify(r).includes('Conta B'));
  });
  // Ler o interruptor não grava nada.
  assert.equal(banco.linhas('perfil_conta').filter((l) => l.conta_id === 100).length, 0);
});

test('gate só de tela: com o interruptor desligado, as rotas de conversas e empreendimentos seguem respondendo', async () => {
  const banco = new BancoFalso(UNICOS);
  await comServidor(rotas, ator(100, { parametros: parametro(false) }), banco, shell, async (chamar) => {
    const emp = await chamar('POST', '/empreendimentos', { nome: 'Residencial Sol', tipo: 'vertical', fase: 'lancamento', cidade: 'Brasília' });
    assert.ok([200, 201].includes(emp.status), JSON.stringify(emp.corpo));
    const lista = await chamar('GET', '/empreendimentos');
    assert.equal(lista.status, 200);
    assert.equal(lista.corpo.dados.length, 1);
    const contato = await chamar('POST', '/contatos', { nome: 'Ana', telefone: '+5561999990001', papeis: ['comprador'] });
    assert.ok([200, 201].includes(contato.status), JSON.stringify(contato.corpo));
    const conversa = await chamar('POST', '/conversas', { contato_id: (contato.corpo.contato ?? contato.corpo).id });
    assert.ok([200, 201].includes(conversa.status), JSON.stringify(conversa.corpo));
    assert.equal((await chamar('GET', '/conversas')).status, 200);
  });
});

test('gate só de tela: as ferramentas MCP de conversas e empreendimentos continuam no manifesto', () => {
  const nomes = Object.keys(manifesto.rotas ?? {}).length ? JSON.stringify(manifesto.rotas) : JSON.stringify(manifesto);
  for (const f of ['conversas_listar', 'empreendimentos_listar']) assert.ok(nomes.includes(`"${f}"`), f);
});

test('Hoje: o atalho Conversas do celular só aparece com os recursos ligados; nenhum outro atalho leva a tela congelada', () => {
  const fonte = readFileSync(resolve(process.cwd(), 'frontend/telas/inicio.ts'), 'utf8');
  const ini = fonte.indexOf('function atalhosDoDia()');
  const fim = fonte.indexOf('\n}\n', ini);
  const corpo = fonte.slice(ini, fim);
  assert.match(corpo, /recursosOuDesligado\(\)\.conversas\s*\?\s*html`<urbi-botao[^`]*href=\$\{urbiVerso\.href\('\/conversas'\)\}/);
  // Fora do atalho condicionado, o Hoje não tem link fixo para Conversas nem Empreendimentos.
  const resto = fonte.replace(corpo, '');
  assert.ok(!/href\(['`]\/conversas/.test(resto));
  assert.ok(!/['`]\/empreendimentos/.test(fonte));
  // Os destinos fixos da fila do Hoje (passos de começo) também não apontam para tela congelada.
  const hoje = readFileSync(resolve(process.cwd(), 'comum/hoje.ts'), 'utf8');
  for (const m of hoje.matchAll(/rota: '([^']+)'/g)) assert.equal(destinoCongelado(m[1], '', RECURSOS_DESLIGADOS), null, m[1]);
});
