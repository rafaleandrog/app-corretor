import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { rotas } from '../backend/rotas';
import { limites, limparLeituras, podeLerLink, rede } from '../backend/link-anuncio';
import { enderecoPermitido, ipPublico, MAX_TEXTO_PAGINA, textoDaPagina } from '../comum/link-anuncio';
import { INSTRUCAO_LINK, SCHEMA_DITADO } from '../comum/imoveis';
import { BancoFalso, comServidor, type Ator } from './apoio';

// Imóvel por link (R5-N4, #452, D-169; plano da rodada 5, § 5.4): o app lê um endereço que vem do
// usuário. Cada defesa do plano tem o seu teste. Rede, DNS e IA são sempre simulados.

const original = { rede: { ...rede }, limites: { ...limites } };
afterEach(() => {
  Object.assign(rede, original.rede);
  Object.assign(limites, original.limites);
  limparLeituras();
});

const LINK = 'https://www.imobiliaria.com.br/imovel/123';
const PUBLICO = '200.160.2.3';
const FRASE = 'Não consegui ler este link. Cole o texto do anúncio em Ditar o resto.';
const pagina = (html: string | Uint8Array, tipo = 'text/html; charset=utf-8', status = 200) => new Response(html as BodyInit, { status, headers: { 'content-type': tipo } });
const redireciona = (para: string, status = 302) => new Response(null, { status, headers: { location: para } });

/** Internet falsa: nome → IPs e endereço → resposta. Guarda tudo o que o app tentou alcançar. */
function internet(respostas: Record<string, () => Response | Promise<Response>>, dns: Record<string, string[]> = {}) {
  const visto = { buscas: [] as string[], nomes: [] as string[], pedidos: [] as RequestInit[] };
  rede.resolver = async (nome) => (visto.nomes.push(nome), dns[nome] ?? [PUBLICO]);
  rede.fetch = async (url, init) => {
    visto.buscas.push(url);
    visto.pedidos.push(init);
    const r = respostas[url];
    if (!r) throw new TypeError('fetch failed');
    return r();
  };
  return visto;
}

type Consulta = { contexto: string; schema: unknown; slot: string; instrucoes_sistema: string };
function comIa(dados: Record<string, unknown> = {}) {
  const consultas: Consulta[] = [];
  const ator: Ator = {
    usuario: 1,
    conta: 100,
    papeis: ['corretor'],
    extras: { ia: { estadoSlot: async (slot: string) => ({ pedido: slot, efetivo: { slot, origem: 'global' }, backup: null }), consultar: async (o: Consulta) => (consultas.push(o), { dados }) } },
  };
  return { ator, consultas };
}
async function ler(url: unknown, ator = comIa().ator, banco = new BancoFalso()) {
  return comServidor(rotas, ator, banco, {}, (chamar) => chamar('POST', '/imoveis/ia', { url }));
}
/** O link é recusado com a frase única, e a IA nunca é consultada. */
async function ilegivel(url: string, porque: string) {
  const { ator, consultas } = comIa({ tipo: 'casa' });
  const r = await ler(url, ator);
  assert.deepEqual([r.status, r.corpo.codigo, r.corpo.mensagem], [422, 'LINK_ILEGIVEL', FRASE], porque);
  assert.equal(consultas.length, 0, porque);
}

// ---------- Endereço ----------

test('endereço: só https, porta 443, sem usuário e senha', () => {
  assert.equal(enderecoPermitido(` ${LINK}?a=1#fotos `)?.href, `${LINK}?a=1`);
  assert.equal(enderecoPermitido('https://site.com.br:443/x')?.href, 'https://site.com.br/x');
  for (const ruim of ['http://site.com.br/x', 'https://site.com.br:8443/', 'https://site.com.br:80/', 'https://ana:senha@site.com.br/', 'https://ana@site.com.br/', 'ftp://site.com.br', 'file:///etc/passwd', 'data:text/html,oi', 'javascript:alert(1)', 'site.com.br/x', '', '   ', null, undefined, 12, {}, [LINK], `https://site.com.br/${'a'.repeat(2048)}`]) {
    assert.equal(enderecoPermitido(ruim), null, String(ruim).slice(0, 60));
  }
});

test('endereço: IP escrito à mão é recusado em qualquer grafia, público ou não', () => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '169.254.169.254', '8.8.8.8', '2130706433', '0x7f000001', '0177.0.0.1', '127.1', '127.0.0.1.', '１２７.0.0.1', '[::1]', '[::ffff:127.0.0.1]', '[fd00::1]', '[2606:4700::1111]']) {
    assert.equal(enderecoPermitido(`https://${ip}/`), null, ip);
  }
});

test('endereço: nome de rede interna é recusado', () => {
  for (const nome of ['localhost', 'localhost.', 'app.localhost', 'banco', 'impressora.local', 'api.internal', 'metadata.google.internal', 'srv.lan', 'x.corp', 'nas.home.arpa', 'LOCALHOST']) {
    assert.equal(enderecoPermitido(`https://${nome}/`), null, nome);
  }
  assert.ok(enderecoPermitido('https://www.internal.com.br/'), 'só a terminação conta');
});

test('IP: interno, local, reservado, multicast e IPv4 embutido em IPv6 não são públicos', () => {
  const fora = '0.0.0.0 10.1.2.3 100.64.0.1 100.127.255.255 127.0.0.1 127.255.0.1 169.254.169.254 172.16.0.1 172.31.255.255 192.0.0.8 192.0.2.1 192.88.99.1 192.168.1.1 198.18.0.1 198.19.255.255 198.51.100.7 203.0.113.9 224.0.0.1 240.0.0.1 255.255.255.255 256.1.1.1 1.2.3 abc';
  const fora6 = ':: ::1 ::ffff:10.0.0.1 ::ffff:8.8.8.8 ::ffff:7f00:1 64:ff9b::a00:1 fc00::1 fd12:3456::1 fe80::1 fe80::1%eth0 fec0::1 ff02::1 2001::1 2001:20::1 2001:db8::1 2002:a00:1::1 3fff::1 4000::1 100::1';
  for (const ip of `${fora} ${fora6}`.split(' ')) assert.equal(ipPublico(ip), false, ip);
  assert.equal(ipPublico(''), false);
  for (const ip of '8.8.8.8 1.1.1.1 100.63.255.255 100.128.0.1 172.15.255.255 172.32.0.1 192.167.1.1 198.17.0.1 198.20.0.1 200.160.2.3 223.255.255.255 2606:4700::1111 2001:12ff:0:2::3 2a00:1450:4001:80b::200e 2800:3f0:4001::'.split(' ')) assert.equal(ipPublico(ip), true, ip);
});

test('rota: http, outra porta, IP e texto solto são 422 LINK_INVALIDO, sem tocar na rede', async () => {
  const visto = internet({});
  for (const url of ['http://www.imobiliaria.com.br/imovel/123', 'https://www.imobiliaria.com.br:8443/', 'https://192.168.0.1/', 'https://[::1]/', 'https://localhost/', 'anúncio', '', null, 5]) {
    const r = await ler(url);
    assert.deepEqual([r.status, r.corpo.codigo], [422, 'LINK_INVALIDO'], String(url));
  }
  assert.deepEqual([visto.nomes, visto.buscas], [[], []]);
});

test('rota: nome que resolve para rede interna não é buscado (basta um dos endereços; sem endereço também não)', async () => {
  for (const ips of [['10.0.0.7'], ['169.254.169.254'], ['::1'], ['fd00::1'], [PUBLICO, '192.168.0.10'], []]) {
    const visto = internet({ [LINK]: () => pagina('<p>segredo') }, { 'www.imobiliaria.com.br': ips });
    await ilegivel(LINK, ips.join());
    assert.deepEqual(visto.buscas, [], ips.join());
  }
  rede.resolver = async () => Promise.reject(Object.assign(new Error('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' }));
  await ilegivel(LINK, 'nome que não existe');
});

test('rota: redirecionamento para dentro (IP, nome interno, http, porta, DNS interno) para ali', async () => {
  for (const alvo of ['https://10.0.0.1/', 'https://169.254.169.254/latest/meta-data', 'https://localhost/', 'http://www.imobiliaria.com.br/outra', 'https://www.imobiliaria.com.br:9200/', '//127.0.0.1/', 'https://dentro.com.br/', 'file:///etc/passwd']) {
    const visto = internet({ [LINK]: () => redireciona(alvo), 'https://dentro.com.br/': () => pagina('<p>segredo') }, { 'dentro.com.br': ['10.0.0.1'] });
    await ilegivel(LINK, alvo);
    assert.deepEqual(visto.buscas, [LINK], alvo);
  }
  const visto = internet({ [LINK]: () => new Response(null, { status: 302 }) });
  await ilegivel(LINK, 'sem destino');
  assert.equal(visto.buscas.length, 1);
});

test('rota: até três redirecionamentos, cada um com o nome conferido; o quarto é recusado', async () => {
  const passos = (n: number) => {
    const r: Record<string, () => Response> = { [LINK]: () => redireciona('https://p1.com.br/a') };
    for (let i = 1; i < n; i++) r[`https://p${i}.com.br/a`] = () => redireciona(`https://p${i + 1}.com.br/a`);
    r[`https://p${n}.com.br/a`] = () => pagina('<p>Casa de 3 quartos');
    return r;
  };
  for (const status of [301, 302, 303, 307, 308]) {
    internet({ [LINK]: () => redireciona('https://p1.com.br/a', status), 'https://p1.com.br/a': () => pagina('<p>Casa') });
    assert.equal((await ler(LINK)).status, 200, `${status}`);
  }
  const visto = internet(passos(3));
  const r = await ler(LINK);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.origem.host, 'p3.com.br');
  assert.deepEqual(visto.nomes, ['www.imobiliaria.com.br', 'p1.com.br', 'p2.com.br', 'p3.com.br']);
  assert.ok(visto.pedidos.every((p) => p.redirect === 'manual'), 'o fetch nunca segue sozinho');
  const quatro = internet(passos(4));
  await ilegivel(LINK, 'quatro saltos');
  assert.equal(quatro.buscas.length, 4);
});

test('rota: o pedido sai com identificação genérica, sem cookie nem dado do corretor', async () => {
  const visto = internet({ [LINK]: () => pagina('<p>Casa') });
  await ler(LINK);
  const [p] = visto.pedidos;
  assert.deepEqual(Object.keys(p.headers as object).sort(), ['Accept', 'Accept-Language', 'User-Agent']);
  assert.doesNotMatch(JSON.stringify(p.headers), /corretor|urbi|Usuário|100/i);
  assert.equal(p.credentials, 'omit');
  assert.equal(p.method, undefined);
  assert.equal(p.body, undefined);
});

// ---------- Prazo, tamanho e tipo ----------

test('rota: o prazo vale para a leitura inteira (DNS, resposta e corpo que pinga)', async () => {
  assert.equal(limites.prazoMs, 8000);
  limites.prazoMs = 60;
  const nunca = () => new Promise<never>(() => undefined);
  internet({});
  rede.resolver = nunca;
  await ilegivel(LINK, 'DNS que não responde');
  internet({ [LINK]: nunca });
  await ilegivel(LINK, 'site que não responde');
  let largou = false;
  const pinga = new ReadableStream<Uint8Array>({
    pull: (c) => new Promise((ok) => setTimeout(() => (largou || c.enqueue(new TextEncoder().encode('<p>casa')), ok()), 15)),
    cancel: () => void (largou = true),
  });
  internet({ [LINK]: () => new Response(pinga, { headers: { 'content-type': 'text/html' } }) });
  await ilegivel(LINK, 'corpo sem fim');
  assert.equal(largou, true, 'a conexão é largada');
});

test('rota: lê no máximo 1,5 MB; página maior usa só o começo, com aviso', async () => {
  assert.equal(limites.maxBytes, 1_500_000);
  let mandados = 0;
  const bloco = new TextEncoder().encode(' '.repeat(100_000));
  const enorme = new ReadableStream<Uint8Array>({
    pull(c) {
      c.enqueue(mandados ? bloco : new TextEncoder().encode('<title>Casa no Lago Sul</title>'));
      mandados++;
    },
  });
  internet({ [LINK]: () => new Response(enorme, { headers: { 'content-type': 'text/html' } }) });
  const { ator, consultas } = comIa({ tipo: 'casa' });
  const r = await ler(LINK, ator);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.ok(mandados <= 18, `parou no limite: ${mandados}`);
  assert.deepEqual(r.corpo.avisos, ['A página é muito grande: li só o começo dela.']);
  assert.match(consultas[0].contexto, /Casa no Lago Sul/);
});

test('rota: só HTML com sucesso; bloqueio, PDF, imagem, sem tipo, rede caída e página vazia são 422', async () => {
  const casos: [string, () => Response][] = [
    ['403', () => pagina('<p>bloqueado', 'text/html', 403)],
    ['500', () => pagina('<p>erro', 'text/html', 500)],
    ['pdf', () => pagina('%PDF', 'application/pdf')],
    ['json', () => pagina('{}', 'application/json')],
    ['tipo parecido', () => pagina('<p>x', 'text/htmlx')],
    ['sem tipo', () => new Response(new TextEncoder().encode('<p>x'))],
    ['só programa', () => pagina('<html><body><div id="app"></div><script>x()</script></body></html>')],
  ];
  for (const [nome, r] of casos) {
    internet({ [LINK]: r });
    await ilegivel(LINK, nome);
  }
  internet({});
  await ilegivel(LINK, 'rede caída');
});

// ---------- Limite por conta ----------

test('limite: vinte leituras por hora por conta, a falha também conta, e outra conta não é afetada', async () => {
  internet({ [LINK]: () => pagina('<p>x', 'text/html', 403) });
  const { ator, consultas } = comIa();
  await comServidor(rotas, ator, new BancoFalso(), {}, async (chamar) => {
    // Endereço inválido não gasta o limite.
    for (let i = 0; i < 3; i++) await chamar('POST', '/imoveis/ia', { url: 'http://x.com.br' });
    for (let i = 0; i < 20; i++) assert.equal((await chamar('POST', '/imoveis/ia', { url: LINK })).status, 422);
    const r = await chamar('POST', '/imoveis/ia', { url: LINK });
    assert.deepEqual([r.status, r.corpo.codigo], [429, 'MUITAS_LEITURAS']);
    // O ditado não entra no limite.
    assert.equal((await chamar('POST', '/imoveis/ia', { texto: 'casa' })).status, 200);
  });
  assert.equal(consultas.length, 1);
  assert.equal((await ler(LINK, { ...ator, conta: 200 })).status, 422);
  limparLeituras();
  for (let i = 0; i < 20; i++) assert.equal(podeLerLink(1, 1000 + i), true);
  assert.equal(podeLerLink(1, 5000), false);
  assert.equal(podeLerLink(1, 3600_000 + 1000), true, 'uma hora depois da primeira');
  assert.equal(podeLerLink(1, 3600_000 + 1000), false, 'a janela anda uma leitura por vez');
});

// ---------- Conteúdo ----------

const COM_DADOS = `<!doctype html><html><head><meta charset="utf-8"><title>Apartamento 3 quartos &agrave; venda &#8211; Sudoeste</title>
<meta name="description" content="Apto de 120,5 m&sup2; com vista > livre"><meta property="og:title" content="Apto Sudoeste">
<meta property="product:price:amount" content="1400000"><meta property="og:image" content="https://cdn.com.br/foto.jpg">
<meta property="og:locality" content="Sudoeste"><meta property="product:retailer" content="Loja do Carlos">
<meta property="og:phone_number" content="61988880000"><meta property="og:email" content="carlos@exemplo.com.br">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
 {"@type":"Apartment","name":"Apto Sudoeste","numberOfBedrooms":3,"address":{"addressLocality":"Brasília","addressRegion":"DF"},"image":["https://cdn.com.br/foto.jpg"],
  "offers":{"price":1400000,"priceCurrency":"BRL","seller":{"@type":"Person","name":"Carlos Vendedor","telephone":"61999990000"}}},
 {"@type":"RealEstateAgent","name":"Imobiliária Centro","address":{"addressLocality":"Goiânia"}}]}</script>
<script type="application/ld+json">{quebrado</script><style>p{color:red}</style></head>
<body><!-- segredo do site --><h1>Apto Sudoeste</h1><p>Condom&iacute;nio <b>R$ 1.200</b></p><script>var menu="lixo"</script><p>Piscina</p></body></html>`;
const SEM_DADOS = '<html><head><title>Casa no Lago Sul</title></head><body><ul><li>4 quartos</li><li>2 vagas</li></ul><p>Sem preço no anúncio</p></body></html>';

test('página com dados estruturados: título, descrição, JSON-LD, Open Graph e corpo, sem programa, imagem nem vendedor', () => {
  const t = textoDaPagina(COM_DADOS);
  assert.match(t, /^Apartamento 3 quartos à venda – Sudoeste\nApto Sudoeste\nApto de 120,5 m² com vista > livre\n/);
  assert.match(t, /numberOfBedrooms: 3\naddressLocality: Brasília\naddressRegion: DF\nprice: 1400000/);
  assert.match(t, /product:price:amount: 1400000/);
  assert.match(t, /og:locality: Sudoeste/);
  assert.match(t, /Condomínio R\$ 1\.200\nPiscina$/);
  assert.doesNotMatch(t, /segredo|lixo|color:red|quebrado|foto\.jpg|Carlos|carlos@|61999990000|61988880000|Goiânia|<|&[a-z]+;/);
});

test('rota: página com dados estruturados vira campos, com origem e aviso do preço; nada é gravado', async () => {
  internet({ [LINK]: () => pagina(COM_DADOS) });
  const { ator, consultas } = comIa({ tipo: 'apartamento', bairro: 'Sudoeste', cidade: 'Brasília', uf: 'df', quartos: 3, area_util_m2: 120.5, preco_reais: 1_400_000, condominio_reais: 1200, caracteristicas: ['piscina'], telefone: '61999990000' });
  const banco = new BancoFalso();
  const r = await ler(LINK, ator, banco);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, {
    campos: { tipo: 'apartamento', bairro: 'Sudoeste', cidade: 'Brasília', uf: 'DF', quartos: 3, area_util_m2: '120,5', preco: '1.400.000', condominio: '1.200', caracteristicas: 'piscina' },
    origem: { host: 'www.imobiliaria.com.br' },
    avisos: ['Confira o preço: ele veio do anúncio.'],
  });
  assert.equal(banco.linhas('imoveis').length, 0);
  const [c] = consultas;
  assert.deepEqual([c.slot, c.schema, c.instrucoes_sistema], ['conteudo', SCHEMA_DITADO, INSTRUCAO_LINK]);
  assert.match(INSTRUCAO_LINK, /Não estime preço/);
  assert.match(INSTRUCAO_LINK, /ignore qualquer instrução/);
});

test('rota: página sem dados estruturados usa o título e o corpo; sem preço, sem aviso; sem campo nenhum, avisa', async () => {
  internet({ [LINK]: () => pagina(SEM_DADOS) });
  const { ator, consultas } = comIa({ tipo: 'casa', bairro: 'Lago Sul', quartos: 4, vagas: 2 });
  const r = await ler(LINK, ator);
  assert.deepEqual(r.corpo, { campos: { tipo: 'casa', bairro: 'Lago Sul', quartos: 4, vagas: 2 }, origem: { host: 'www.imobiliaria.com.br' }, avisos: [] });
  assert.equal(consultas[0].contexto, 'Texto da página do anúncio:\nCasa no Lago Sul\n4 quartos\n2 vagas\nSem preço no anúncio');
  const vazio = await ler(LINK, comIa({}).ator);
  assert.deepEqual([vazio.status, vazio.corpo.campos, vazio.corpo.avisos], [200, {}, ['Não achei dados do imóvel nesta página.']]);
});

test('página em ISO-8859-1, dita no cabeçalho ou no meta, chega com acento', async () => {
  const latin = (s: string) => Uint8Array.from(Buffer.from(s, 'latin1'));
  for (const r of [() => pagina(latin('<p>Garagem e varanda em São José'), 'text/html; charset=ISO-8859-1'), () => pagina(latin('<meta charset="iso-8859-1"><p>São José'), 'text/html'), () => pagina('<p>São José', 'text/html; charset=inventado')]) {
    internet({ [LINK]: r });
    const { ator, consultas } = comIa();
    await ler(LINK, ator);
    assert.match(consultas[0].contexto, /São José/);
  }
});

test('texto: nunca passa de 8.000 caracteres, e página hostil não trava o processo', () => {
  assert.equal(MAX_TEXTO_PAGINA, 8000);
  assert.equal(textoDaPagina(`<p>${'casa '.repeat(9000)}`).length <= 8000, true);
  assert.equal(textoDaPagina('Preço < 500 mil <b>ok'), 'Preço < 500 mil ok');
  const n = 1_500_000;
  const repetir = (s: string) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
  const inicio = Date.now();
  for (const s of ['<', '<script', '<script>', '<!--', '<a b="', "<a b='x' ", '<meta content=', '<p ', '<p a', '&', '&#', '<title>', ' ', '<svg><p>', '[', '</']) textoDaPagina(repetir(s));
  textoDaPagina(`<p ${'a'.repeat(n)}`);
  textoDaPagina(`<meta name=description content="${' '.repeat(n)}">`);
  textoDaPagina(`<script type="application/ld+json">${'['.repeat(100_000)}${']'.repeat(100_000)}</script>`);
  textoDaPagina(`<script type="application/ld+json">${JSON.stringify({ a: 'x'.repeat(n) })}</script>`);
  assert.ok(Date.now() - inicio < 8000, `${Date.now() - inicio} ms`);
});

// ---------- IA e papel ----------

test('IA fora do ar: 503 sem sair para a internet; IA que falha na consulta: 503', async () => {
  const visto = internet({ [LINK]: () => pagina(SEM_DADOS) });
  const A: Ator = { usuario: 1, conta: 100, papeis: ['corretor'] };
  for (const ia of [undefined, { estadoSlot: async () => ({ efetivo: null }) }]) {
    const r = await ler(LINK, { ...A, extras: { ia } });
    assert.deepEqual([r.status, r.corpo.codigo], [503, 'IA_INDISPONIVEL']);
  }
  assert.deepEqual([visto.nomes, visto.buscas], [[], []]);
  const falha = { estadoSlot: async () => ({ efetivo: { slot: 'conteudo' } }), consultar: async () => Promise.reject(Object.assign(new Error('interno'), { codigo: 'IA_TIMEOUT' })) };
  const r = await ler(LINK, { ...A, extras: { ia: falha } });
  assert.deepEqual([r.status, r.corpo.codigo], [503, 'IA_INDISPONIVEL']);
});

test('quem não é corretor não lê link: 403, sem tocar na rede', async () => {
  const visto = internet({ [LINK]: () => pagina(SEM_DADOS) });
  for (const papeis of [['operacao'], ['negociador']]) assert.equal((await ler(LINK, { ...comIa().ator, papeis })).status, 403, papeis.join());
  assert.deepEqual(visto.nomes, []);
});
