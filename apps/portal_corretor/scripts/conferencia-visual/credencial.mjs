// A credencial de teste (e o `X-Conta`) vai SÓ para a instância (#503). `extraHTTPHeaders` vale para qualquer
// endereço (imagem, mapa, script de terceiro), e o cabeçalho posto com `route.continue` segue junto no
// redirecionamento. Por isso o pedido à instância é buscado sem seguir redirecionamento e devolvido ao navegador:
// quando ele sai para fora, o navegador faz o pedido novo sem cabeçalho nenhum nosso. Pedido de outra origem
// (cabeçalho `Origin` diferente, `null` inclusive) segue o caminho normal do navegador: sem credencial e sem `fulfill`.
// Limite: o corpo é lido inteiro antes de ir à página (EventSource não chega), e redirecionamento interno de POST ou
// de navegação segue sem a credencial.

const REDIRECIONA = new Set([301, 302, 303, 307, 308]);
const ESPERA = 60_000; // o mesmo da navegação do capturar.mjs; o padrão de 30 s abortaria antes
export const LEITURA = (metodo) => ['GET', 'HEAD'].includes(String(metodo).toUpperCase());

export function credencialDaInstancia(urlInstancia, cabecalhos) {
  const origem = new URL(urlInstancia).origin;
  const daInstancia = (url) => new URL(url, urlInstancia).origin === origem;
  const deOutraOrigem = (pedido) => ![undefined, origem].includes(pedido.headers().origin);

  /** Põe a credencial nos pedidos do navegador à instância. Registrar ANTES das outras rotas: no Playwright a última
   * registrada roda primeiro, e esta é a que sai para a rede (as outras chegam a ela por `route.fallback`). */
  async function ligar(ctx) {
    // O documento devolvido por `fulfill` perde o espaço de endereço dele; numa instância local, o navegador barraria
    // os recursos da própria máquina. Navegador sem a permissão segue sem ela.
    await ctx.grantPermissions(['local-network-access'], { origin: origem }).catch(() => {});
    await ctx.route((url) => url.origin === origem, async (route) => {
      const pedido = route.request();
      // Um `fallback` anterior pode ter trocado o endereço.
      if (!daInstancia(pedido.url()) || deOutraOrigem(pedido)) return route.fallback();
      try {
        const headers = { ...pedido.headers(), ...cabecalhos };
        let url = pedido.url();
        let resposta = await route.fetch({ headers, maxRedirects: 0, timeout: ESPERA });
        // Redirecionamento dentro da instância é seguido aqui (o pedido seguinte do navegador não passa por rota e
        // sairia sem a credencial). O de navegação vai ao navegador, para o endereço da página ficar certo.
        for (let i = 0; i < 10 && LEITURA(pedido.method()) && !pedido.isNavigationRequest(); i++) {
          const destino = REDIRECIONA.has(resposta.status()) && resposta.headers().location;
          if (!destino || !daInstancia(new URL(destino, url).href)) break;
          url = new URL(destino, url).href;
          resposta = await route.fetch({ url, headers, maxRedirects: 0, timeout: ESPERA });
        }
        await route.fulfill({ response: resposta });
      } catch {
        await route.abort().catch(() => {}); // rede caiu ou o contexto fechou no meio
      }
    });
  }

  /** GET direto na instância (sem navegador), sem seguir redirecionamento. */
  const ler = (ctx, caminho) => {
    const url = urlInstancia + caminho;
    if (!daInstancia(url)) throw new Error('leitura fora da instância');
    return ctx.request.get(url, { headers: cabecalhos, maxRedirects: 0, timeout: ESPERA });
  };

  /** O `ctx` que o SIMULAR recebe. `continue` vira `fallback`, que passa pelas rotas de baixo (a trava de escrita e a
   * credencial), e `fetch` só leva a credencial à instância. Com `semEscrita`, o `fetch` também só lê. `fulfill` fica
   * como está: o simulador responde o que quiser. */
  function simulador(ctx, { semEscrita = false } = {}) {
    const protegida = (route) => new Proxy(route, { get(alvo, chave) {
      if (chave === 'continue') return (mudancas) => alvo.fallback(mudancas);
      if (chave === 'fetch') return async (mudancas = {}) => {
        const metodo = mudancas.method ?? alvo.request().method();
        if (semEscrita && !LEITURA(metodo)) throw new Error(`SIMULAR: fetch de ${metodo} barrado pelo --frontend`);
        if (!daInstancia(mudancas.url ?? alvo.request().url()) || deOutraOrigem(alvo.request())) return alvo.fetch(mudancas);
        return alvo.fetch({ timeout: ESPERA, ...mudancas, headers: { ...(mudancas.headers ?? alvo.request().headers()), ...cabecalhos }, maxRedirects: 0 });
      };
      const v = Reflect.get(alvo, chave);
      return typeof v === 'function' ? v.bind(alvo) : v;
    } });
    return new Proxy(ctx, { get(alvo, chave) {
      if (chave === 'route') return (url, tratar, opcoes) => alvo.route(url, (route, pedido) => tratar(protegida(route), pedido), opcoes);
      const v = Reflect.get(alvo, chave);
      return typeof v === 'function' ? v.bind(alvo) : v;
    } });
  }

  return { ligar, ler, simulador };
}
