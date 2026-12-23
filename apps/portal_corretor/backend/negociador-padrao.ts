import '@urbiverso/sdk/express';
import type { Request } from 'express';
import type { ConviteApp } from '@urbiverso/sdk';
import { avisoDeAtribuicao, conducaoPadrao, type ConfigEntrada, type Conducao } from '../comum/negociador-gatilhos';

// Negociador padrão da conta e aviso ao negociador humano (issue #135, F3; spec 11.6, D-94, D-108).
// Arquivo-folha: não importa as rotas da negociação, para elas e os listeners o usarem sem ciclo.

type Shell = Request['shell'];
type Notificacoes = Request['notificacoes'];

/**
 * Recusas do shell que, nas rotas do negociador, querem dizer a mesma coisa: quem chama não é titular da
 * conta ativa (sem titularidade nenhuma, `SEM_PAPEL`; titular só de outra conta, `CONTA_ALHEIA`; contas.md
 * § Códigos de erro). Saem como `CONVITE_SO_TITULAR`, código do app, porque a tela traduz os da plataforma
 * pela frase de Convidar corretores (`frontend/estados.ts`).
 */
const NAO_TITULAR = new Set(['PROVISIONA_SEM_PAPEL', 'PROVISIONA_CONTA_ALHEIA']);
export const recusaPorNaoTitular = (e: unknown) => NAO_TITULAR.has(String((e as { codigo?: string } | null)?.codigo));
export const MENSAGEM_SO_TITULAR = 'Só o titular da conta convida e gerencia negociadores. Peça à equipe da plataforma para tornar você titular desta conta. O Negociador IA continua funcionando.';

/** Convites desta conta para negociador (os de admitir em conta existente; o de criar a conta do corretor fica de fora). */
export async function convitesDaConta(shell: NonNullable<Shell>, conta: number, status?: ConviteApp['status']) {
  const r = await shell.externos.listarConvites({ contaAlvo: conta, limite: 200, ...(status ? { status } : {}) });
  return r.convites.filter((c) => c.intencao === 'admitir_existente');
}

/**
 * A pessoa ainda abre o app? `listarUsuariosPorRole` não considera o nível efetivo (permissoes.md): quem
 * perdeu o acesso continua com o papel gravado. Antes de referenciá-la numa negociação, o nível tem de
 * ser ao menos `leitura`. Sem como conferir, ou com a conferência falhando, a resposta é não.
 */
async function temAcesso(shell: NonNullable<Shell>, usuarioId: number) {
  if (typeof shell.nivelEfetivoUsuario !== 'function') return false;
  try {
    return (await shell.nivelEfetivoUsuario(usuarioId)) !== 'nenhuma';
  } catch (e) {
    console.warn(`[portal_corretor] nível do negociador ${usuarioId} não conferido: ${(e as Error).message}`);
    return false;
  }
}

/**
 * Quem pode receber negociações nesta conta: quem aceitou o convite da conta (o shell devolve a conta
 * no convite resgatado), tem o papel `negociador` no app e ainda tem acesso a ele (nível efetivo ao
 * menos `leitura`). Sem o papel ou sem o acesso, aparece com o aviso "falta o papel" (`tem_papel` falso).
 */
export async function negociadoresDaConta(shell: NonNullable<Shell>, conta: number) {
  const [resgatados, comPapel] = await Promise.all([convitesDaConta(shell, conta, 'resgatado'), shell.listarUsuariosPorRole('negociador')]);
  const papel = new Set(comPapel.map(Number));
  const vistos = new Map<number, { usuario_id: number; email: string; tem_papel: boolean }>();
  for (const c of resgatados) {
    const uid = Number(c.usuarioId);
    if (!uid || (c.contaId ?? c.contaAlvo) !== conta || vistos.has(uid)) continue;
    vistos.set(uid, { usuario_id: uid, email: c.credencial, tem_papel: papel.has(uid) });
  }
  const lista = [...vistos.values()];
  await Promise.all(lista.filter((n) => n.tem_papel).map(async (n) => (n.tem_papel = await temAcesso(shell, n.usuario_id))));
  return lista;
}

/** O shell sabe responder quem são os negociadores da conta? (rota com `req.shell`; o listener pode não ter os convites.) */
export const shellConfereNegociadores = (shell: Shell | null | undefined): shell is NonNullable<Shell> =>
  !!shell &&
  typeof shell.externos?.listarConvites === 'function' &&
  typeof shell.listarUsuariosPorRole === 'function' &&
  typeof shell.nivelEfetivoUsuario === 'function';

/**
 * Quem conduz a negociação nova desta conta (D-94). Com o padrão `humano`, a pessoa só recebe se ainda
 * é negociador desta conta com o papel e com acesso ao app (nível efetivo diferente de `nenhuma`):
 * - o shell confere tudo (convites, papel e nível): a pessoa tem de estar na lista da conta;
 * - sem os convites (o listener pode não tê-los, e o shell os recusa a quem não é titular da conta), o
 *   papel e o nível efetivo ainda são conferidos — a conta da pessoa foi conferida ao ser escolhida em
 *   Ajustes › Negociador;
 * - sem como conferir o nível (nem o papel), ou com a conferência falhando por outro motivo, a negociação nasce com o
 *   Negociador IA, o padrão (issue #157: o humano gravado não vale sem o nível efetivo).
 */
export async function conducaoNova(shell: Shell | null | undefined, conta: number, config: ConfigEntrada): Promise<Conducao> {
  const c = conducaoPadrao(config);
  if (c.conduzida_por !== 'humano') return c;
  const ia: Conducao = { conduzida_por: 'ia', negociador_usuario_id: null };
  try {
    if (shellConfereNegociadores(shell)) {
      try {
        const pessoa = (await negociadoresDaConta(shell, conta)).find((n) => n.usuario_id === c.negociador_usuario_id);
        return pessoa?.tem_papel ? c : ia;
      } catch (e) {
        // Quem cria a negociação não é titular: segue abaixo, pelo papel e pelo nível. Outra falha dá a IA.
        if (!recusaPorNaoTitular(e)) throw e;
      }
    }
    // O tipo promete os dois helpers; o objeto em tempo de execução pode não tê-los (sem eles, a IA).
    const s = shell as Partial<NonNullable<Shell>> | null | undefined;
    if (!s || typeof s.listarUsuariosPorRole !== 'function' || typeof s.nivelEfetivoUsuario !== 'function') return ia;
    const uid = Number(c.negociador_usuario_id);
    const comPapel = (await s.listarUsuariosPorRole('negociador')).map(Number);
    return comPapel.includes(uid) && (await temAcesso(s as NonNullable<Shell>, uid)) ? c : ia;
  } catch (e) {
    console.warn(`[portal_corretor] negociador padrão não conferido: ${(e as Error).message}`);
    return ia;
  }
}

/**
 * Aviso direto ao negociador humano que recebeu a negociação (notificação direta, `req.notificacoes` ou
 * `ctx.notificacoes`): um evento segregado chegaria a todos os membros da conta. O texto leva só o
 * código da negociação, nenhum dado do cliente. Melhor esforço: a atribuição já foi gravada.
 */
export async function avisarNegociador(notificacoes: Notificacoes | null | undefined, usuarioId: number, negociacao: { id?: unknown; codigo?: unknown }) {
  if (!notificacoes || typeof notificacoes.notificar !== 'function') return;
  try {
    const r = await notificacoes.notificar(usuarioId, avisoDeAtribuicao(negociacao.codigo as string | null), {
      // `tipo` é obrigatório desde o SDK 110 (barramento.md § Notificação direta); a lista dos tipos está em docs/eventos.md.
      tipo: 'negociacao_atribuida',
      // `rota` é opção aceita na notificação direta (barramento.md); a forma relativa ao slug é a do app (ROTA_AGENDA). O shell monta `/portal_corretor/negociacoes?item=<id>`,
      // o endereço do negociador humano (Clientes não abre para ele).
      rota: `negociacoes?item=${Number(negociacao.id)}`,
      payload: { negociacao_id: Number(negociacao.id) },
    });
    if (r && r.ok === false) console.warn(`[portal_corretor] aviso ao negociador ${usuarioId} não entregue: ${r.erro ?? 'sem motivo'}`);
  } catch (e) {
    console.warn(`[portal_corretor] aviso ao negociador ${usuarioId} não enviado: ${(e as Error).message}`);
  }
}
