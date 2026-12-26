import { html } from 'lit';
import type { CampoFormulario } from '@urbiverso/sdk';
import { buscaDoGesto, type Gesto } from '../apoio.js';

// O campo de proprietário dos três lugares (Novo imóvel, autorização de venda e dados do imóvel na ficha), #500: a
// lista vem do servidor enquanto se digita (nome ou telefone), sem o corte dos 50 primeiros contatos. É a busca do
// primitivo (`urbi-seletor-objeto`, que o campo `busca` do formulário usa por baixo): resposta atrasada de um termo
// antigo é descartada por ele. O nome do já escolhido vem por fora, porque ele pode não estar na primeira página.

const PLACEHOLDER = 'Nome ou telefone';

/** A busca presa ao gesto: com a conta trocada, não lista nada (issue #157). */
export const buscarProprietarios = (g: Gesto) => buscaDoGesto(g, '/contatos?papel=proprietario', (c) => String(c.nome));

/** O nome a mostrar no campo para o proprietário gravado. */
const nomeDe = (id: number | null, nome: string | null | undefined) => (id ? (nome ?? `Atual (${id})`) : undefined);

/** O campo de um diálogo (`urbiVerso.formulario`). Responde o id, ou `null` quando vazio. */
export function campoProprietario(g: Gesto, op: { rotulo: string; obrigatorio?: boolean; id: number | null; nome?: string | null }): CampoFormulario {
  return {
    nome: 'proprietario_id',
    tipo: 'busca',
    rotulo: op.rotulo,
    obrigatorio: op.obrigatorio,
    placeholder: PLACEHOLDER,
    valor: op.id ?? null,
    rotuloValor: nomeDe(op.id, op.nome),
    buscar: buscarProprietarios(g),
  };
}

/** A busca na forma do `urbi-seletor-objeto` (`{ id, id_legivel }`). Criar uma vez por tela: a função é propriedade dele. */
export function buscaDoSeletor(g: Gesto) {
  const buscar = buscarProprietarios(g);
  return (termo: string, sinal: AbortSignal) => buscar(termo, sinal).then((l) => l.map((o) => ({ id: o.valor, id_legivel: o.rotulo })));
}

/** O campo dentro de uma tela. `mudar` recebe o id e o nome escolhidos, ou `null` quando o corretor limpa o campo. */
export function seletorProprietario(op: {
  buscar: ReturnType<typeof buscaDoSeletor>;
  id: number | null;
  nome: string | null | undefined;
  mudar: (escolhido: { id: number; nome: string } | null) => void;
}) {
  return html`<urbi-seletor-objeto rotulo="Proprietário" placeholder=${PLACEHOLDER} .buscar=${op.buscar} .valor=${op.id} .rotuloValor=${nomeDe(op.id, op.nome) ?? ''}
    @urbi:seletor-objeto-selecionou=${(e: CustomEvent) => op.mudar({ id: Number(e.detail.id), nome: String(e.detail.id_legivel ?? '') })}
    @urbi:seletor-objeto-limpou=${() => op.mudar(null)}></urbi-seletor-objeto>`;
}
