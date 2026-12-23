import { lookup } from 'node:dns/promises';
import { enderecoPermitido, ipPublico, textoDaPagina } from '../comum/link-anuncio';

// Imóvel por link (R5-N4, D-169): busca a página de um anúncio com o endereço conferido antes de cada
// passo (o colado e cada redirecionamento), prazo e tamanho limitados. Não grava nada e não guarda a página.

/** Porta de saída: o DNS e o `fetch()` global (que segue o proxy de egresso da instância). Os testes trocam. */
export const rede = {
  fetch: (url: string, init: RequestInit): Promise<Response> => fetch(url, init),
  /** Todos os endereços do nome, pelo mesmo resolvedor do sistema que o `fetch()` usa. */
  resolver: async (nome: string): Promise<string[]> => (await lookup(nome, { all: true })).map((r) => r.address),
};

export const limites = { prazoMs: 8000, maxBytes: 1_500_000, redirecionamentos: 3, porHora: 20 };

/**
 * A página não pôde ser lida. Um erro só para todos os casos (nome interno, site que bloqueia, prazo,
 * tipo errado): dizer qual foi deixaria a rota servir para sondar a rede de dentro.
 */
export class PaginaIlegivel extends Error {}

const HORA = 3600_000;
const leituras = new Map<number, number[]>();
/** Vinte leituras por hora por conta, em memória (reinício zera). A que falha também conta. */
export function podeLerLink(conta: number, agora = Date.now()): boolean {
  for (const [c, v] of leituras) if (agora - v[v.length - 1] >= HORA) leituras.delete(c);
  const recentes = (leituras.get(conta) ?? []).filter((t) => agora - t < HORA);
  if (recentes.length >= limites.porHora) return false;
  leituras.set(conta, [...recentes, agora]);
  return true;
}
export const limparLeituras = () => leituras.clear();

/** Espera `p`, mas nunca além do prazo da leitura inteira. */
function comPrazo<T>(p: Promise<T>, sinal: AbortSignal): Promise<T> {
  return new Promise((ok, falha) => {
    const estourou = () => falha(new PaginaIlegivel('prazo'));
    if (sinal.aborted) estourou();
    sinal.addEventListener('abort', estourou, { once: true });
    p.then(ok, falha).finally(() => sinal.removeEventListener('abort', estourou));
  });
}

/** Larga o corpo que não interessa, para não segurar a conexão. */
const largar = (r: Response) => void r.body?.cancel().catch(() => undefined);

/** Lê no máximo `maxBytes` (já descomprimidos) e larga o resto. */
async function corpoAteOLimite(r: Response, sinal: AbortSignal): Promise<{ bytes: Uint8Array; cortada: boolean }> {
  if (!r.body) return { bytes: new Uint8Array(), cortada: false };
  const leitor = r.body.getReader();
  const pedacos: Uint8Array[] = [];
  let total = 0;
  let cortada = false;
  try {
    for (;;) {
      const { done, value } = await comPrazo(leitor.read(), sinal);
      if (done) break;
      const cabe = value.subarray(0, limites.maxBytes - total);
      pedacos.push(cabe);
      total += cabe.length;
      if (cabe.length < value.length) {
        cortada = true;
        break;
      }
    }
  } finally {
    void leitor.cancel().catch(() => undefined);
  }
  return { bytes: Buffer.concat(pedacos), cortada };
}

/** O texto na codificação que a página diz usar (cabeçalho ou `<meta>`); sem isso, UTF-8. */
function decodificar(bytes: Uint8Array, tipo: string): string {
  const inicio = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
  const nome = /charset\s*=\s*["']?([\w-]{1,40})/i.exec(tipo)?.[1] ?? /<meta[^>]{0,200}charset\s*=\s*["']?([\w-]{1,40})/i.exec(inicio)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(nome).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

/**
 * Lê a página do anúncio e devolve o texto dela. `inicio` já passou por `enderecoPermitido`. Cada
 * endereço, o primeiro e os redirecionados, só é buscado se o nome resolve apenas para IP público.
 *
 * Limite conhecido: o `fetch()` resolve o nome de novo ao conectar, e um DNS hostil pode responder
 * outra coisa nessa hora. Fixar o IP exigiria um cliente fora do `fetch()` (e do proxy de egresso da
 * instância). Ser só `https` reduz a brecha, não a fecha: a conexão e o início do TLS (com o nome)
 * ainda chegam ao IP interno; o pedido HTTP sai se ele apresentar um certificado aceito para o nome.
 */
export async function lerPagina(inicio: URL): Promise<{ texto: string; host: string; cortada: boolean }> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), limites.prazoMs);
  const sinal = controle.signal;
  try {
    let url = inicio;
    for (let saltos = 0; ; saltos++) {
      const ips = await comPrazo(rede.resolver(url.hostname), sinal);
      if (!ips.length || !ips.every(ipPublico)) throw new PaginaIlegivel('endereço');
      const r = await comPrazo(
        rede.fetch(url.href, {
          redirect: 'manual',
          signal: sinal,
          credentials: 'omit',
          // Identificação genérica: nada do corretor, da conta nem da instância.
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LeitorDePagina/1.0)', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9' },
        }),
        sinal,
      );
      if ([301, 302, 303, 307, 308].includes(r.status)) {
        largar(r);
        const proximo = enderecoPermitido(r.headers.get('location'), url);
        if (!proximo || saltos >= limites.redirecionamentos) throw new PaginaIlegivel('redirecionamento');
        url = proximo;
        continue;
      }
      const tipo = r.headers.get('content-type') ?? '';
      if (!r.ok || !/^\s*(text\/html|application\/xhtml\+xml)\s*(;|$)/i.test(tipo)) {
        largar(r);
        throw new PaginaIlegivel('resposta');
      }
      const { bytes, cortada } = await corpoAteOLimite(r, sinal);
      const texto = textoDaPagina(decodificar(bytes, tipo));
      if (!texto) throw new PaginaIlegivel('sem texto');
      return { texto, host: url.hostname, cortada };
    }
  } catch (e) {
    // Rede, DNS, certificado, prazo: tudo a mesma resposta para quem chamou.
    throw e instanceof PaginaIlegivel ? e : new PaginaIlegivel('rede');
  } finally {
    clearTimeout(relogio);
  }
}
