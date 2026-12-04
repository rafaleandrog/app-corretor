// Recursos congelados (#287, decisão do dono de 03/12/2026: "congelar não é apagar"). A tela Conversas e a
// aba Empreendimentos de Imóveis saem das entradas do app, mas continuam no código, atrás do parâmetro
// `mostrar_recursos_congelados` do manifesto (por instância, editado pelo admin da instância na Config da
// app › Parâmetros). O gate é só de tela: rotas e ferramentas MCP seguem iguais. Puro, sem I/O.

/** Slug do parâmetro no manifesto (`parametros`). */
export const PARAMETRO_RECURSOS_CONGELADOS = 'mostrar_recursos_congelados';

/** O que a tela mostra dos recursos congelados. Os dois andam juntos hoje; separados para evoluir. */
export interface Recursos {
  conversas: boolean;
  empreendimentos: boolean;
}

/** Desligado é o padrão e o degrade: falha ao ler o parâmetro (ou a rota) esconde os congelados. */
export const RECURSOS_DESLIGADOS: Recursos = Object.freeze({ conversas: false, empreendimentos: false });

/** Do valor do parâmetro: só `true` liga (texto, número ou ausência ficam desligados). */
export const recursosDoParametro = (valor: unknown): Recursos =>
  valor === true ? { conversas: true, empreendimentos: true } : { ...RECURSOS_DESLIGADOS };

/** Da resposta de `GET /conta` (campo `recursos`): só `true` liga cada um; resposta sem o campo, desligado. */
export function recursosDaResposta(r: unknown): Recursos {
  const x = (r as { recursos?: Partial<Record<keyof Recursos, unknown>> } | null)?.recursos;
  return { conversas: x?.conversas === true, empreendimentos: x?.empreendimentos === true };
}
