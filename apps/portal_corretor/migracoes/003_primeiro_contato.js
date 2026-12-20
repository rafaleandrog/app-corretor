// #362 (B2): `contatos.primeiro_contato_em` nasce nesta versão. Para os contatos que já existiam, o
// passado se preenche uma vez pelo primeiro contato humano já registrado depois da criação do contato:
// a menor data entre atividade feita (`atividades.quando`), envio feito pelo corretor (`envios.enviado_em`,
// `autor_tipo` humano) e a primeira resposta humana na conversa (`conversas.primeira_resposta_humana_em`).
// As mesmas fontes que o Hoje já usava para o tempo de primeiro contato.
// Só helpers (upgrade-e-migracoes.md): o role da migração lê todas as contas, então cada fonte é casada pelo
// par (conta, contato), e um registro de uma conta nunca preenche contato de outra.
// Idempotente: só lê contatos ainda sem a data; na segunda execução não há o que mudar.
export default async function ({ dados, relato }) {
  const contatos = await dados.varrerTudo('contatos', { filtros: { 'primeiro_contato_em[nulo]': 'true' } });
  if (!contatos.length) return;
  const [atividades, envios, conversas] = await Promise.all([
    dados.varrerTudo('atividades', { filtros: { status: 'feita', 'contato_id[nulo]': 'false' } }),
    dados.varrerTudo('envios', { filtros: { autor_tipo: 'humano' } }),
    dados.varrerTudo('conversas', { filtros: { 'primeira_resposta_humana_em[nulo]': 'false' } }),
  ]);
  const ms = (v) => {
    if (v === null || v === undefined || v === '') return NaN;
    const t = v instanceof Date ? v.getTime() : new Date(v).getTime();
    return Number.isFinite(t) ? t : NaN;
  };
  const chave = (conta, contato) => `${conta}:${contato}`;
  const agora = Date.now();
  const porContato = new Map();
  const anotar = (conta, contato, v) => {
    const t = ms(v);
    if (!contato || !Number.isFinite(t) || t > agora) return;
    const k = chave(conta, contato);
    const lista = porContato.get(k) ?? [];
    lista.push(t);
    porContato.set(k, lista);
  };
  for (const a of atividades) anotar(a.conta_id, a.contato_id, a.quando);
  for (const e of envios) anotar(e.conta_id, e.contato_id, e.enviado_em);
  for (const c of conversas) anotar(c.conta_id, c.contato_id, c.primeira_resposta_humana_em);
  let preenchidos = 0;
  for (const c of contatos) {
    const criado = ms(c.criado_em);
    const depois = (porContato.get(chave(c.conta_id, c.id)) ?? []).filter((t) => !Number.isFinite(criado) || t >= criado);
    if (!depois.length) continue;
    await dados.atualizar('contatos', c.id, { primeiro_contato_em: new Date(Math.min(...depois)).toISOString() });
    preenchidos++;
  }
  if (preenchidos) relato?.avisar?.(`${preenchidos} contato(s) ganharam a data do primeiro contato a partir do que já estava registrado`);
}
