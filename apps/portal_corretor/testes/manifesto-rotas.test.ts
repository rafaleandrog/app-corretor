import { test } from 'node:test';
import assert from 'node:assert/strict';
import manifesto from '../manifesto.json';
import { rotas } from '../backend/rotas';

// Issue #258: toda rota autenticada do app se declara no bloco `rotas` do manifesto (obsolescência
// `rota-nao-declarada` do SDK 107: o empacotamento reprova a partir de 11/01/2027). Este teste lê o router
// montado e confere as duas direções: toda declaração aponta para uma rota que existe, e toda rota existente
// está declarada, salvo os grupos que ainda esperam a vez (`PENDENTES`). Cada fatia da #258 tira os grupos dela
// da lista; a última a deixa vazia, e a partir daí uma rota nova sem declaração derruba o teste.
const PENDENTES = [
  '/estudio', '/imoveis', '/negociador', '/negociacoes', '/conversas', '/empreendimentos',
  '/pagina', '/conexoes', '/autorizacoes', '/envios', '/assistente', '/propostas',
];

type Camada = {
  route?: { path: string; methods: Record<string, boolean> };
  name?: string;
  regexp: RegExp;
  keys?: { name: string }[];
  handle: { stack?: Camada[] };
};

/** Caminho de montagem de um sub-router, de volta do regexp que o Express 4 gera (`/conta`, `/x/:id`). */
function prefixo(c: Camada): string {
  let i = 0;
  const src = c.regexp.source
    .replace(/^\^/, '')
    .replace(/\\\/\?\(\?=\\\/\|\$\)$/, '')
    .replace(/\(\?:\(\[\^\\\/\]\+\?\)\)/g, () => `:${c.keys?.[i++]?.name ?? 'p'}`)
    .replace(/\\\//g, '/');
  return src === '' || src === '\\/?' ? '' : src;
}

function listar(pilha: Camada[], base = ''): string[] {
  const achadas: string[] = [];
  for (const c of pilha) {
    if (c.route) {
      for (const metodo of Object.keys(c.route.methods)) achadas.push(`${metodo.toUpperCase()} ${base}${c.route.path === '/' ? '' : c.route.path}` || '/');
    } else if (c.name === 'router' && c.handle.stack) {
      achadas.push(...listar(c.handle.stack, base + prefixo(c)));
    }
  }
  return achadas;
}

const doRouter = [...new Set(listar((rotas as unknown as { stack: Camada[] }).stack))].map((r) => (r.endsWith(' ') ? `${r}/` : r));
const bloco = (manifesto as unknown as { rotas?: Record<string, { rota: string; classe?: string; descricao?: string; motivo?: string; categoria?: string }> }).rotas ?? {};
const declaradas = Object.values(bloco).map((d) => d.rota);
const pendente = (rota: string) => PENDENTES.some((g) => rota.split(' ')[1] === g || rota.split(' ')[1].startsWith(`${g}/`));

test('o teste enxerga o router: a lista não vem vazia', () => {
  assert.ok(doRouter.length >= 100, `rotas lidas: ${doRouter.length}`);
  assert.ok(doRouter.includes('GET /conta') && doRouter.includes('POST /equipe/convites/:id/revogar'));
});

test('toda declaração do manifesto aponta para uma rota que existe, sem repetição', () => {
  assert.equal(new Set(declaradas).size, declaradas.length, 'rota declarada duas vezes');
  const fantasmas = declaradas.filter((r) => !doRouter.includes(r));
  assert.deepEqual(fantasmas, [], 'declaração sem rota no router');
});

test('toda rota do router está declarada, fora dos grupos que ainda esperam a vez', () => {
  const faltam = doRouter.filter((r) => !declaradas.includes(r) && !pendente(r));
  assert.deepEqual(faltam, [], 'rota sem declaração no bloco `rotas` do manifesto');
});

test('um grupo pendente não é declarado pela metade escondida: sem declaração, o grupo continua na lista', () => {
  // Se um grupo ficou inteiro declarado, ele tem de sair de PENDENTES (para a lista ir encolhendo).
  for (const g of PENDENTES) {
    const doGrupo = doRouter.filter((r) => r.split(' ')[1] === g || r.split(' ')[1].startsWith(`${g}/`));
    assert.ok(doGrupo.length > 0, `${g} não tem rota no router: tire de PENDENTES`);
    assert.ok(doGrupo.some((r) => !declaradas.includes(r)), `${g} já está todo declarado: tire de PENDENTES`);
  }
});

test('forma das declarações: nome em snake_case, descrição de ferramenta com 40+ caracteres, motivo nas demais', () => {
  for (const [nome, d] of Object.entries(bloco)) {
    assert.match(nome, /^[a-z][a-z0-9_]{0,63}$/, nome);
    assert.ok(!/^(dados|config|docs)_/.test(nome), `${nome}: prefixo reservado`);
    if (!d.classe || d.classe === 'ferramenta') assert.ok((d.descricao ?? '').length >= 40, `${nome}: descrição curta`);
    else assert.ok((d.motivo ?? '').length >= 10, `${nome}: falta o motivo`);
  }
});

// Revisão do #264: o teste também guarda o que o contrato do bloco `rotas` pede e que a revisão conferia à mão.
const ferramentas = Object.entries(bloco).filter(([, d]) => !d.classe || d.classe === 'ferramenta') as [string, Record<string, any>][];

test('ferramenta: o `:parametro` do caminho é campo obrigatório inteiro, e `conta` nunca é campo', () => {
  for (const [nome, d] of ferramentas) {
    const caminho = String(d.rota).split(' ')[1];
    for (const [, param] of caminho.matchAll(/:([A-Za-z]+)/g)) {
      const campo = param.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
      assert.ok(d.campos?.[campo], `${nome}: falta o campo ${campo} do caminho`);
      assert.equal(d.campos[campo].obrigatorio, true, `${nome}: ${campo} é obrigatório`);
      assert.equal(d.campos[campo].tipo, 'inteiro', `${nome}: ${campo} é inteiro`);
    }
    assert.ok(!('conta' in (d.campos ?? {})), `${nome}: \`conta\` não pode ser campo (vai em X-Conta)`);
  }
});

test('ferramenta: remover é destrutiva, leitura não é, e GET só leva valor simples', () => {
  for (const [nome, d] of ferramentas) {
    const [metodo, caminho] = String(d.rota).split(' ');
    if (caminho.endsWith('/remover')) assert.equal(d.destrutiva, true, `${nome}: remover é destrutiva`);
    if (metodo === 'GET') {
      assert.ok(!d.destrutiva, `${nome}: GET não é destrutiva`);
      for (const [campo, def] of Object.entries<any>(d.campos ?? {})) assert.ok(['texto', 'inteiro', 'decimal', 'booleano', 'data', 'datahora'].includes(def.tipo), `${nome}.${campo}: GET só leva valor simples`);
    }
  }
});

test('sigilo: nenhuma rota de negociação, proposta ou Negociador é ferramenta', () => {
  for (const [nome, d] of ferramentas) {
    const caminho = String(d.rota).split(' ')[1];
    assert.ok(!/^\/(negociador|negociacoes|propostas)(\/|$)/.test(caminho), `${nome}: rota de negociação não vira ferramenta (recuo, alvo e BATNA)`);
  }
});
