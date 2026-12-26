import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Router } from 'express';

// Banco falso em memória que imita a Segregação por Conta: cada request enxerga só as linhas da
// sua conta e grava carimbando a conta ativa — como o RLS faz na instância. Escrever `conta_id`
// no corpo lança, como o `422 DADOS_CAMPO_RESERVADO` do framework. Não substitui o roteiro na
// instância (o RLS de verdade só se prova lá); prova que o código depende só de `req.dados`.
import schema from '../schema.json';

/** Colunas `datahora` por tabela (mais as automáticas): no banco real chegam como `Date` (banco-de-dados.md). */
const DATAHORA: Record<string, Set<string>> = Object.fromEntries(
  Object.entries((schema as { tabelas: Record<string, { colunas: Record<string, { tipo: string }> }> }).tabelas).map(([t, def]) => [
    t,
    new Set(['criado_em', 'atualizado_em', 'removido_em', ...Object.entries(def.colunas).filter(([, c]) => c.tipo === 'datahora').map(([n]) => n)]),
  ]),
);
/** Tabelas fora da segregação (D-55): sem RLS, sem carimbo de conta. */
const GLOBAIS = new Set(
  Object.entries((schema as { tabelas: Record<string, { segregada_por_conta?: boolean }> }).tabelas).filter(([, d]) => d.segregada_por_conta === false).map(([t]) => t),
);
/** Colunas `segredo` por tabela: toda leitura devolve a máscara; só `revelar` dá o valor. */
const SEGREDOS: Record<string, Set<string>> = Object.fromEntries(
  Object.entries((schema as { tabelas: Record<string, { colunas: Record<string, { tipo: string }> }> }).tabelas).map(([t, def]) => [
    t,
    new Set(Object.entries(def.colunas).filter(([, c]) => c.tipo === 'segredo').map(([n]) => n)),
  ]),
);
/** Colunas `json` por tabela: no banco real são `JSONB` (banco-de-dados.md). */
const JSONS: Record<string, Set<string>> = Object.fromEntries(
  Object.entries((schema as { tabelas: Record<string, { colunas: Record<string, { tipo: string }> }> }).tabelas).map(([t, def]) => [
    t,
    new Set(Object.entries(def.colunas).filter(([, c]) => c.tipo === 'json').map(([n]) => n)),
  ]),
);
/**
 * `imoveis.endereco` foi texto antes de virar `{logradouro, numero, …}` (`enderecoEmTexto` ainda lê o
 * texto antigo) e a rota sempre grava objeto; fixtures antigas gravam texto direto no banco falso.
 */
const JSON_TEXTO_LEGADO = new Set(['imoveis.endereco']);
/**
 * Coluna `json` como o PostgreSQL a recebe (#337): string chega ao `JSONB` como texto a interpretar,
 * e texto que não é JSON lança `invalid input syntax for type json` (o 500 da instância). O que
 * entra é lido de volta já interpretado, como o `JSONB` devolve.
 */
function comoJson(tabela: string, coluna: string, v: unknown) {
  if (typeof v !== 'string' || JSON_TEXTO_LEGADO.has(`${tabela}.${coluna}`)) return v;
  try {
    return JSON.parse(v);
  } catch {
    // Sem o `code` 22P02: na instância o erro chega à rota sem ele e vira 500 ERRO_INTERNO (#337).
    throw new Error(`invalid input syntax for type json (${tabela}.${coluna})`);
  }
}
/** Gravação como o framework faz: `Date` vira ISO; coluna `json` passa pela regra do `JSONB`. */
const comoGravado = (tabela: string, d: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(d).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : JSONS[tabela]?.has(k) ? comoJson(tabela, k, v) : v]),
  );

function comoLido(tabela: string, l: Record<string, any>) {
  const cols = DATAHORA[tabela];
  const r: Record<string, any> = { ...l };
  if (cols) for (const c of cols) if (typeof r[c] === 'string') r[c] = new Date(r[c]);
  for (const c of SEGREDOS[tabela] ?? []) if (c in r) r[c] = { configurado: r[c] !== null && r[c] !== undefined && r[c] !== '' };
  return r;
}

export type Linha = Record<string, any> & { id: number; conta_id: number };

/** Condição de um único parcial (banco-de-dados.md § Único parcial): só `AND`, operadores fechados. */
export interface CondicaoUnico {
  coluna: string;
  operador: 'igual' | 'diferente' | 'nulo' | 'nao_nulo';
  valor?: string | number | boolean;
}
/** Único: `'a+b'` (forma antiga, entre as linhas vivas) ou o grupo com predicado `onde`, como no schema.json. */
export type Unico = string | { colunas: string[]; onde: CondicaoUnico[] };

/** A linha entra no índice parcial? Como no PostgreSQL, `coluna <> valor` com coluna nula não casa. */
function satisfaz(l: Record<string, any>, onde: CondicaoUnico[]) {
  return onde.every(({ coluna, operador, valor }) => {
    const v = l[coluna];
    const nulo = v === null || v === undefined;
    if (operador === 'nulo') return nulo;
    if (operador === 'nao_nulo') return !nulo;
    if (nulo) return false;
    return operador === 'igual' ? String(v) === String(valor) : String(v) !== String(valor);
  });
}

export class BancoFalso {
  private seq = 0;
  readonly tabelas = new Map<string, Linha[]>();
  // Únicos por tabela, compostos com a conta (como no schema segregado). Composto: 'pipeline+nome'.
  // Valem no criar e no atualizar, entre as linhas vivas (como o único parcial em removido_em nulo).
  // O grupo com `onde` vale só entre as linhas que satisfazem o predicado — e o predicado é inteiro
  // do autor: nada de `removido_em` implícito, como no framework.
  constructor(private unicos: Record<string, Unico[]> = {}) {}
  /** Travas de linha (`buscar(…, { travar: true })`): chave `tabela:id` → fila de quem espera. */
  private travas = new Map<string, (() => void)[]>();

  /** Pega a trava da linha; resolve quando ela é sua. Solta-se no fim da transação. */
  private async travar(chave: string, minhas: Set<string>) {
    if (minhas.has(chave)) return;
    if (this.travas.has(chave)) await new Promise<void>((ok) => this.travas.get(chave)!.push(ok));
    else this.travas.set(chave, []);
    minhas.add(chave);
  }

  /** Quantos esperam a trava da linha (`tabela:id`): o teste de corrida confere que alguém esperou. */
  esperando(chave: string) {
    return this.travas.get(chave)?.length ?? 0;
  }

  /**
   * Pausa opcional DENTRO de uma transação, depois de cada `varrerTudo` (recebe a tabela) e de cada
   * `buscar(…, { travar: true })` (recebe `tabela:travada`), com o resultado já lido: o teste
   * de corrida segura aí a primeira transação, com o que ela travou, enquanto a outra disputa a trava.
   * Sem ela (o padrão), nada muda.
   */
  pausaNaTransacao: ((tabela: string) => Promise<void>) | null = null;
  /** Quem criou cada linha (`tabela:id`) dentro de uma transação: o ROLLBACK de uma não apaga a linha da outra. */
  donoDaLinha = new Map<string, object>();

  private soltar(minhas: Set<string>) {
    for (const chave of minhas) {
      const fila = this.travas.get(chave)!;
      const proximo = fila.shift();
      if (proximo) proximo();
      else this.travas.delete(chave);
    }
    minhas.clear();
  }

  linhas(tabela: string): Linha[] {
    if (!this.tabelas.has(tabela)) this.tabelas.set(tabela, []);
    return this.tabelas.get(tabela)!;
  }

  /**
   * Helper `req.dados` de uma conta (null = resolução NEGAR: lê vazio, escrita negada). Tabela não
   * segregada é vista inteira e gravada sem conta. `leituraGlobal` imita o SISTEMA dentro do
   * `comConta`: lê todas as contas e grava na conta do bloco.
   */
  dados(conta: number | null, leituraGlobal = false): any {
    const banco = this;
    const visiveis = (tabela: string, removidos = false) =>
      GLOBAIS.has(tabela) || leituraGlobal
        ? banco.linhas(tabela).filter((l) => removidos || !l.removido_em)
        : conta === null
          ? []
          : banco.linhas(tabela).filter((l) => Number(l.conta_id) === conta && (removidos || !l.removido_em));
    // Escrita é sempre endereçada: mesmo com leitura global (SISTEMA), só a linha da conta do bloco.
    const gravaveis = (tabela: string) => (GLOBAIS.has(tabela) || !leituraGlobal ? visiveis(tabela) : visiveis(tabela).filter((l) => Number(l.conta_id) === conta));
    let tabelaAtual = '';
    const exigirConta = () => {
      if (GLOBAIS.has(tabelaAtual)) return;
      if (conta === null) throw Object.assign(new Error('CONTA_ACESSO_NEGADO'), { codigo: 'CONTA_ACESSO_NEGADO' });
    };
    const semReservado = (d: Record<string, unknown>) => {
      if ('conta_id' in d) throw new Error('DADOS_CAMPO_RESERVADO: conta_id');
    };
    const consultar = (tabela: string, op: OpcoesFalsas = {}) => {
      // `removidos` (banco-de-dados.md § soft-delete): 'excluir' (padrão), 'incluir' ou 'apenas'.
      const base = op.removidos === 'incluir' ? visiveis(tabela, true) : op.removidos === 'apenas' ? visiveis(tabela, true).filter((l) => l.removido_em) : visiveis(tabela);
      let r = base.filter((l) => casa(l, op.filtros));
      if (op.busca_ou?.termo) {
        const t = semAcento(op.busca_ou.termo);
        r = r.filter((l) => op.busca_ou!.colunas.some((c) => semAcento(String(l[c] ?? '')).includes(t)));
      }
      if (op.ordenar) {
        const dir = op.ordem === 'desc' ? -1 : 1;
        const k = op.ordenar;
        r = [...r].sort((a, b) => (a[k] ?? '') > (b[k] ?? '') ? dir : (a[k] ?? '') < (b[k] ?? '') ? -dir : 0);
      }
      return r;
    };
    const colide = (tabela: string, linha: Linha) => {
      for (const unico of banco.unicos[tabela] ?? []) {
        const cols = typeof unico === 'string' ? unico.split('+') : unico.colunas;
        const noIndice = (l: Record<string, any>) => (typeof unico === 'string' ? !l.removido_em : satisfaz(l, unico.onde));
        if (cols.some((c) => linha[c] === null || linha[c] === undefined) || !noIndice(linha)) continue;
        const daConta = GLOBAIS.has(tabela) ? banco.linhas(tabela) : banco.linhas(tabela).filter((l) => l.conta_id === linha.conta_id);
        if (daConta.some((l) => l.id !== linha.id && noIndice(l) && cols.every((c) => l[c] === linha[c]))) {
          throw Object.assign(new Error(`unico ${tabela}.${cols.join('+')}`), { code: '23505' });
        }
      }
    };
    const helper = {
      async listar(tabela: string, op: OpcoesFalsas = {}) {
        const r = consultar(tabela, op);
        const por = op.por_pagina ?? 20;
        const ini = ((op.pagina ?? 1) - 1) * por;
        return { dados: r.slice(ini, ini + por).map((l) => comoLido(tabela, l)), total: r.length, pagina: op.pagina ?? 1, por_pagina: por, paginas: Math.ceil(r.length / por) };
      },
      async varrerTudo(tabela: string, op: OpcoesFalsas = {}) {
        const r = consultar(tabela, op);
        verificarMaximo(tabela, r.length, op.maximo);
        return r.map((l) => comoLido(tabela, l));
      },
      async buscar(tabela: string, id: number, op: { travar?: boolean } = {}) {
        // Como o framework: a trava só vale dentro de transaction() (a `buscar` dela trava de verdade).
        if (op.travar) throw Object.assign(new Error('travar só vale dentro de transaction()'), { codigo: 'VOCABULARIO_INVALIDO' });
        const l = visiveis(tabela).find((x) => x.id === id);
        return l ? comoLido(tabela, l) : null;
      },
      /** A única porta do segredo (banco-de-dados.md § revelar); outra conta ou vazio → null. */
      async revelar(tabela: string, id: number, coluna: string) {
        if (!SEGREDOS[tabela]?.has(coluna)) throw new Error(`VOCABULARIO_INVALIDO: ${tabela}.${coluna} não é segredo`);
        const l = (leituraGlobal ? banco.linhas(tabela).filter((x) => Number(x.conta_id) === conta) : visiveis(tabela)).find((x) => x.id === id && !x.removido_em);
        const v = l?.[coluna];
        return typeof v === 'string' && v ? v : null;
      },
      async remover(tabela: string, id: number, por?: number) {
        tabelaAtual = tabela;
        exigirConta();
        const alvo = gravaveis(tabela).find((l) => l.id === id);
        return alvo ? Object.assign(alvo, { removido_em: new Date().toISOString(), removido_por_id: por ?? null }) : null;
      },
      async deletar(tabela: string, id: number) {
        tabelaAtual = tabela;
        exigirConta();
        const linhas = banco.linhas(tabela);
        const i = linhas.findIndex((l) => l.id === id && (GLOBAIS.has(tabela) || Number(l.conta_id) === conta));
        if (i < 0) return false;
        linhas.splice(i, 1);
        return true;
      },
      /** Transação: se `fn` lança, desfaz tudo o que ela gravou (no lugar, mantendo as referências). */
      // `buscar(…, { travar: true })` dentro dela serializa quem trava a mesma linha até o fim (o
      // `SELECT … FOR UPDATE`): o segundo espera o primeiro terminar e lê o que ele gravou.
      async transaction(fn: (trx: any) => Promise<unknown>) {
        const minhas = new Set<string>();
        const trx = {
          ...helper,
          async buscar(tabela: string, id: number, op: { travar?: boolean } = {}) {
            if (!op.travar) return helper.buscar(tabela, id);
            await banco.travar(`${tabela}:${id}`, minhas);
            const r = await helper.buscar(tabela, id);
            if (banco.pausaNaTransacao) await banco.pausaNaTransacao(`${tabela}:travada`);
            return r;
          },
          async criar(tabela: string, d: Record<string, unknown>) {
            const r = await helper.criar(tabela, d);
            banco.donoDaLinha.set(`${tabela}:${r.id}`, minhas);
            return r;
          },
          async varrerTudo(tabela: string, op: OpcoesFalsas = {}) {
            const r = await helper.varrerTudo(tabela, op);
            if (banco.pausaNaTransacao) await banco.pausaNaTransacao(tabela);
            return r;
          },
        };
        const foto = [...banco.tabelas].map(([t, ls]) => ({ t, ls: ls.slice(), copias: ls.map((l) => ({ ...l })) }));
        try {
          return await fn(trx);
        } catch (e) {
          const vistas = new Set(foto.map((f) => f.t));
          const antes = new Set(foto.flatMap((f) => f.ls));
          const deOutra = (t: string) => (l: Linha) => !antes.has(l) && (banco.donoDaLinha.get(`${t}:${l.id}`) ?? minhas) !== minhas;
          for (const [t, ls] of banco.tabelas) if (!vistas.has(t)) ls.splice(0, ls.length, ...ls.filter(deOutra(t)));
          for (const { t, ls, copias } of foto) {
            const atual = banco.linhas(t);
            const ficam = atual.filter(deOutra(t));
            atual.length = 0;
            ls.forEach((l, i) => {
              for (const k of Object.keys(l)) delete (l as Record<string, unknown>)[k];
              atual.push(Object.assign(l, copias[i]));
            });
            atual.push(...ficam);
          }
          throw e;
        } finally {
          banco.soltar(minhas);
        }
      },
      async existe(tabela: string, filtros: Record<string, unknown>) {
        return visiveis(tabela).some((l) => casa(l, filtros));
      },
      async criar(tabela: string, d: Record<string, unknown>) {
        tabelaAtual = tabela;
        exigirConta();
        semReservado(d);
        const agora = new Date().toISOString();
        const linha = { criado_em: agora, atualizado_em: agora, ...comoGravado(tabela, d), id: banco.seq + 1, ...(GLOBAIS.has(tabela) ? {} : { conta_id: conta! }) } as Linha;
        colide(tabela, linha);
        banco.seq++;
        banco.linhas(tabela).push(linha);
        return comoLido(tabela, linha);
      },
      async atualizar(tabela: string, id: number, d: Record<string, unknown>) {
        tabelaAtual = tabela;
        exigirConta();
        semReservado(d);
        const alvo = gravaveis(tabela).find((l) => l.id === id);
        if (!alvo) return null;
        colide(tabela, { ...alvo, ...comoGravado(tabela, d) });
        return comoLido(tabela, Object.assign(alvo, comoGravado(tabela, d), { atualizado_em: new Date().toISOString() }));
      },
      /** Contador atômico (banco-de-dados.md § incrementar): soma na linha, NULL conta como 0; só inteiro sem opções. */
      async incrementar(tabela: string, id: number, inc: Record<string, number>) {
        tabelaAtual = tabela;
        exigirConta();
        const alvo = gravaveis(tabela).find((l) => l.id === id);
        if (!alvo) return null;
        for (const [c, n] of Object.entries(inc)) {
          if (!Number.isSafeInteger(n)) throw Object.assign(new Error(`incremento inválido em ${tabela}.${c}`), { codigo: 'DADOS_INCREMENTO_INVALIDO' });
          alvo[c] = Number(alvo[c] ?? 0) + n;
        }
        return comoLido(tabela, Object.assign(alvo, { atualizado_em: new Date().toISOString() }));
      },
      /** Escrita condicionada (banco-de-dados.md): grava só se a linha casa com `condicoes`; senão null. */
      async atualizarSe(tabela: string, id: number, d: Record<string, unknown>, condicoes: Record<string, unknown>) {
        tabelaAtual = tabela;
        exigirConta();
        // DSL estrito (banco-de-dados.md): condição sem valor (null, undefined) lança, não vira IS NULL.
        for (const [k, v] of Object.entries(condicoes)) if (v === null || v === undefined) throw Object.assign(new Error(`condição sem valor: ${k}`), { codigo: 'VOCABULARIO_INVALIDO' });
        const alvo = gravaveis(tabela).find((l) => l.id === id);
        if (!alvo || !casa(alvo, condicoes)) return null;
        return helper.atualizar(tabela, id, d);
      },
      async criarOuAtualizar(tabela: string, chave: string[], d: Record<string, unknown>) {
        tabelaAtual = tabela;
        exigirConta();
        semReservado(d);
        const alvo = gravaveis(tabela).find((l) => chave.every((c) => l[c] === d[c]));
        if (alvo) return Object.assign(alvo, d);
        return helper.criar(tabela, d);
      },
    };
    return helper;
  }

  /** Contexto SISTEMA do hook: `comConta` aponta a escrita; a leitura enxerga tudo. */
  ctxSistema(contas: { id: number; nome: string }[]): any {
    const banco = this;
    const todas = (tabela: string) => banco.linhas(tabela);
    return {
      contas: { listarAtivas: async () => contas },
      dados: {
        // Leitura SISTEMA enxerga todas as contas (contas.md).
        async varrerTudo(tabela: string, op: OpcoesFalsas = {}) {
          const r = todas(tabela).filter((l) => (op.removidos === 'incluir' ? true : op.removidos === 'apenas' ? !!l.removido_em : !l.removido_em) && casa(l, op.filtros));
          verificarMaximo(tabela, r.length, op.maximo);
          return r.map((l) => comoLido(tabela, l));
        },
        // `comConta` roda numa transação (contas.md): desfaz tudo se o bloco lança e, no regime
        // segregado, aceita `buscar(…, { travar: true })` (banco-de-dados.md § Trava de linha).
        async comConta(id: number, fn: (trx: any) => Promise<unknown>) {
          if (!contas.some((c) => c.id === id)) throw Object.assign(new Error('conta inativa'), { codigo: 'CONTA_INVALIDA' });
          const base = banco.dados(id, true);
          base.existe = async (tabela: string, filtros: Record<string, unknown>) =>
            todas(tabela).some((l) => !l.removido_em && casa(l, filtros));
          return base.transaction(fn);
        },
      },
    };
  }
}

interface OpcoesFalsas {
  filtros?: Record<string, unknown>;
  busca_ou?: { colunas: string[]; termo: string };
  ordenar?: string;
  ordem?: 'asc' | 'desc';
  pagina?: number;
  por_pagina?: number;
  /** Só do `varrerTudo`: teto em linhas (default 100 000). Estourado, lança — não corta. */
  maximo?: number;
  removidos?: 'excluir' | 'incluir' | 'apenas';
}

/** `varrerTudo` devolve tudo ou lança (banco-de-dados.md): acima de `maximo`, diz o tamanho real. */
function verificarMaximo(tabela: string, total: number, maximo = 100_000) {
  if (total > maximo) throw new Error(`varrerTudo(${tabela}): a tabela tem ${total} linhas, acima do maximo (${maximo})`);
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Os operadores de filtro do framework (banco-de-dados.md § Filtros: "Operadores: `gt`, `gte`, `lt`,
 * `lte`, `neq`"), mais igualdade, [busca] e [nulo]. Comparação é a do SQL: `gte`/`lte` incluem a borda e
 * coluna nula nunca passa (nem no `neq`: `NULL <> x` não é verdadeiro).
 */
function casa(l: Linha, filtros: Record<string, unknown> = {}) {
  return Object.entries(filtros).every(([chave, v]) => {
    const m = chave.match(/^(.+)\[(busca|nulo|gt|gte|lt|lte|neq)\]$/);
    // Igualdade com vírgula é lista (IN), como no framework: a vírgula sempre separa.
    if (!m) return String(v).split(',').includes(String(l[chave]));
    const [, col, op] = m;
    const atual = l[col];
    if (op === 'nulo') return (atual === null || atual === undefined) === (String(v) === 'true');
    if (op === 'busca') return semAcento(String(atual ?? '')).includes(semAcento(String(v)));
    if (atual === null || atual === undefined) return false;
    const alvo = v as string;
    if (op === 'gt') return atual > alvo;
    if (op === 'gte') return atual >= alvo;
    if (op === 'lt') return atual < alvo;
    if (op === 'lte') return atual <= alvo;
    return String(atual) !== String(alvo); // neq
  });
}

export interface Ator {
  usuario: number;
  conta: number | null;
  papeis: string[];
  /** Nível do usuário na app; padrão `escrita`. */
  nivel?: string;
  /** Contas visíveis de quem atende várias (leitura do conjunto); `conta` vira a de escrita (`X-Conta`). */
  contas?: number[];
  /** Força o estado da resolução (ex.: `escopado` com `contas: []`, quem é da equipe sem conta). */
  resolucao?: string;
  /** Outros helpers do request (`arquivos`, `ia`), quando o teste precisa deles. */
  extras?: Record<string, unknown>;
}

/** Sobe o router com o contexto de um ator e devolve uma função de chamada HTTP. */
export async function comServidor<T>(
  router: Router,
  ator: Ator,
  banco: BancoFalso,
  shell: Record<string, unknown>,
  fn: (chamar: (metodo: string, caminho: string, corpo?: unknown) => Promise<{ status: number; corpo: any }>) => Promise<T>,
): Promise<T> {
  const app = express();
  // Como o shell (banco-de-dados.md): `coluna[op]` chega a `req.query` como chave plana.
  app.set('query parser', 'simple');
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).contexto = {
      usuario: { id: ator.usuario, nome: `Usuário ${ator.usuario}`, tipo: 'nao_informado', natureza: 'nao_informado', avatar_url: null },
      nivelApp: ator.nivel ?? 'escrita',
      rolesApp: ator.papeis,
      permissoesApps: {},
      resolucao: ator.resolucao ?? (ator.conta === null && !ator.contas ? 'negar' : 'escopado'),
      contas: ator.contas ?? (ator.conta === null ? [] : [ator.conta]),
      contaEscrita: ator.conta ?? undefined,
    };
    (req as any).dados = banco.dados(ator.conta, !!ator.contas);
    (req as any).shell = shell;
    Object.assign(req, ator.extras ?? {});
    next();
  });
  app.use(router);
  const servidor = app.listen(0);
  try {
    const { port } = servidor.address() as AddressInfo;
    return await fn(async (metodo, caminho, corpo) => {
      const r = await fetch(`http://127.0.0.1:${port}${caminho}`, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
      const texto = await r.text();
      // Corpo que não é JSON (o CSV das exportações) volta como texto.
      const tipo = r.headers.get('content-type') ?? '';
      return { status: r.status, corpo: !texto ? null : tipo.includes('json') || !tipo ? JSON.parse(texto) : texto };
    });
  } finally {
    servidor.close();
  }
}
