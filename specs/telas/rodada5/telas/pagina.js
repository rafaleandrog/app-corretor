// Rodada 5 — Página (configurar a Página pública): Conteúdo, Aparência, Números e Endereço.
// Destino: frontend/telas/pagina.ts (as abas), previa-pagina.ts (a prévia) e escolha-tema.ts (os modelos).
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista, mais, celular, CORRETOR } from './_comum.js';
// A prévia de verdade é a própria página pública (Miami, CSS próprio por ser pública). No mockup, a imagem da referência.
import previa from '../../../layout/png/R4-Pagina-publica.png';

export const ABAS_PAGINA = ['Conteúdo', 'Aparência', 'Números', 'Endereço'];
const ENDERECO = 'urbiverso.up.bsb.br/portal_corretor/p?c=rafael-gualberto';
const FRASE = 'Casas e apartamentos em Brasília, do primeiro contato às chaves.';

/** Ações da Página: no computador, "Abrir a Página" e o menu; no celular, tudo no menu, para o cabeçalho caber. */
export const ACOES_PAGINA = () => {
  const abrir = { rotulo: 'Abrir a Página', icone: 'fa-solid fa-arrow-up-right-from-square' };
  const resto = [
    { rotulo: 'Copiar o link', icone: 'fa-solid fa-copy' },
    { rotulo: 'Tirar do ar', icone: 'fa-solid fa-power-off', perigo: true },
  ];
  return celular()
    ? mais([abrir, ...resto], 'Ações da Página')
    : html`<urbi-botao variante="secundario" icone=${abrir.icone}>${abrir.rotulo}</urbi-botao>${mais(resto, 'Mais ações da Página')}`;
};

/** Uma fileira de escolha única sem busca (período, aparelho): só os atalhos. */
const fileira = (opcoes, ativo) => html`<urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>`;

/** Linha com chave: o texto à esquerda e a chave à direita, na mesma linha também no celular (a chave é pequena). */
const comChave = ({ titulo, apoio = '', ligado = false, antes = nothing }) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-stack expandir>
    <urbi-prosa>${titulo}</urbi-prosa>
    ${apoio ? html`<urbi-prosa papel="secundario">${apoio}</urbi-prosa>` : nothing}
  </urbi-stack>
  <urbi-linha alinhar="centro">${antes}<urbi-toggle ?checked=${ligado} ariaLabel=${titulo}></urbi-toggle></urbi-linha>
</urbi-linha>`;

/** O menu "mais" de uma linha de lista: pequeno e discreto, para não disputar com a chave ao lado. */
const menuLinha = (itens, rotulo) => html`<urbi-dropdown flutuante>
  <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis-vertical" ariaLabel=${rotulo}></urbi-botao>
  <urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
</urbi-dropdown>`;

/** O atalho de rodapé de um cartão para o lugar onde aquilo se edita (um lugar só: Ajustes › Seu perfil). */
const atalho = (rotulo, icone = 'fa-solid fa-arrow-right') => html`<urbi-linha justificar="fim"><urbi-botao variante="texto" pequeno icone=${icone}>${rotulo}</urbi-botao></urbi-linha>`;

// ---------------------------------------------------------------- a prévia (direita, igual nas quatro abas)
/** A prévia fixa: Celular · Computador e a página pública de verdade. Não some ao trocar de aba. */
export const cartaoPrevia = () => html`<urbi-card titulo="Prévia" icone="fa-regular fa-eye">
  <urbi-linha justificar="entre" alinhar="centro" quebrar>
    ${fileira(['Celular', 'Computador'], 'Celular')}
    <urbi-prosa papel="fraco">É a sua Página de verdade, com o que está salvo.</urbi-prosa>
  </urbi-linha>
  <urbi-linha justificar="centro"><img src=${previa} width="320" alt="Prévia da Página no celular" /></urbi-linha>
</urbi-card>`;

// ---------------------------------------------------------------- Conteúdo
/** Os blocos da Página, na ordem em que aparecem (comum/pagina.ts, ROTULO_BLOCO) e, no fim, o Atendente do site. */
const BLOCOS = [
  { rotulo: 'Apresentação', apoio: 'O título e o texto logo abaixo da capa', ativo: true },
  { rotulo: 'Imóveis em destaque', apoio: '3 imóveis escolhidos', ativo: true },
  { rotulo: 'Todos os imóveis', apoio: 'A busca por bairro, código ou palavra', ativo: true },
  { rotulo: 'Sobre mim', apoio: 'Um texto seu sobre o seu trabalho', ativo: false },
  { rotulo: 'Bairros que atendo', apoio: 'Sudoeste, Lago Norte e Jardim Botânico', ativo: true },
  { rotulo: 'Formulário de contato', apoio: 'Vira cliente novo e aviso para você', ativo: true },
  { rotulo: 'Cartão do corretor', apoio: 'Sua foto, WhatsApp e Instagram', ativo: true },
  // O Atendente flutua sobre a Página: não tem posição, então não tem setas; o lápis leva a Ajustes › Agentes.
  { rotulo: 'Atendente do site', apoio: 'Responde o visitante com o que você publicou', ativo: true, flutua: true },
];

/** Uma linha de "O que aparece": a chave de ligar, as setas de ordem e o lápis. No celular, setas e lápis vão para o menu da linha. */
function linhaBloco(b, i) {
  const ultimo = BLOCOS.filter((x) => !x.flutua).length - 1;
  const mover = b.flutua ? [] : [
    { rotulo: 'Subir', icone: 'fa-solid fa-arrow-up' },
    { rotulo: 'Descer', icone: 'fa-solid fa-arrow-down' },
  ];
  const editar = { rotulo: b.flutua ? 'Ajustar em Agentes' : 'Editar o bloco', icone: 'fa-solid fa-pen' };
  const antes = celular()
    ? menuLinha([...mover, editar], `Mais ações de ${b.rotulo}`)
    : html`${b.flutua ? nothing : html`
        <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-arrow-up" ariaLabel=${`Subir ${b.rotulo}`} ?desabilitado=${i === 0}></urbi-botao>
        <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-arrow-down" ariaLabel=${`Descer ${b.rotulo}`} ?desabilitado=${i === ultimo}></urbi-botao>`}
        <urbi-botao variante="fantasma" pequeno icone="fa-solid fa-pen" ariaLabel=${`${editar.rotulo}: ${b.rotulo}`}></urbi-botao>`;
  return comChave({ titulo: b.rotulo, apoio: b.apoio, ligado: b.ativo, antes });
}

const conteudo = () => html`
  <urbi-card titulo="Quem é você" icone="fa-regular fa-id-card">
    <urbi-stack>
      ${linha({ inicio: html`<urbi-avatar nome=${CORRETOR.nome} tamanho="48"></urbi-avatar>`, titulo: CORRETOR.nome, apoio: FRASE })}
      ${atalho('Editar em Ajustes › Seu perfil')}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="O que aparece" icone="fa-solid fa-layer-group">
    ${lista(BLOCOS.map(linhaBloco))}
    ${atalho('Refazer os textos com IA', 'fa-solid fa-wand-magic-sparkles')}
  </urbi-card>`;

// ---------------------------------------------------------------- Aparência
/** Os modelos prontos (comum/pagina.ts, TEMAS_VISUAIS) como cartões de escolha: sai o CSS próprio de escolha-tema.ts. */
const MODELOS = [
  { rotulo: 'Miami', descricao: 'Fundo escuro, letras de revista e detalhes em neon rosa e turquesa', emUso: true },
  { rotulo: 'Clássico', descricao: 'Capa na cor da marca e foto redonda ao centro' },
  { rotulo: 'Moderno', descricao: 'Sua foto grande na capa e cartões arredondados' },
  { rotulo: 'Minimalista', descricao: 'Fundo branco, letras grandes e cor só nos detalhes' },
  { rotulo: 'Vitrine', descricao: 'Capa compacta e busca de imóveis logo no topo' },
];

const aparencia = () => html`
  <urbi-card titulo="Modelo" icone="fa-solid fa-swatchbook">
    <urbi-stack>
    <urbi-grid min="170px" sem-expandir>
      ${MODELOS.map((m) => html`<urbi-card expandir selecionavel ?selecionado=${!!m.emUso} titulo=${m.rotulo}>
        <urbi-stack>
          <urbi-prosa papel="secundario">${m.descricao}</urbi-prosa>
          ${m.emUso ? html`<urbi-linha><urbi-badge cor="sucesso">Em uso</urbi-badge></urbi-linha>` : nothing}
        </urbi-stack>
      </urbi-card>`)}
    </urbi-grid>
    <urbi-prosa papel="fraco">Escolher um modelo muda a prévia na hora e já vale na Página no ar.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Sua marca" icone="fa-solid fa-palette">
    <urbi-stack>
    ${linha({ inicio: html`<urbi-avatar nome="Logo" icone="fa-solid fa-image" tamanho="48"></urbi-avatar>`,
      titulo: 'Logo, cores e tom de voz', apoio: 'A mesma marca vale na Página, no Estúdio, nas seleções e no portal do cliente.' })}
    <urbi-prosa papel="fraco">No modelo Miami as cores são as do próprio modelo; nos outros, a Página usa a cor principal da sua marca.</urbi-prosa>
    ${atalho('Editar em Ajustes › Seu perfil')}
    </urbi-stack>
  </urbi-card>`;

// ---------------------------------------------------------------- Números
/**
 * Mapa de horários (N2): dias da semana nas linhas e seis faixas de três horas nas colunas (o rótulo é o começo da
 * faixa: "19h" = das 19h às 22h). Seis é o que cabe no celular dentro de um cartão (cada coluna pede uns 42 px);
 * a mesma grade vale no computador. A madrugada (1h às 7h) fica de fora. 272 das 285 visitas dos 30 dias.
 */
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const FAIXAS = ['7h', '10h', '13h', '16h', '19h', '22h'];
const VISITAS = [
  [2, 4, 5, 7, 9, 3],
  [3, 6, 7, 9, 27, 8],
  [2, 4, 6, 7, 10, 3],
  [3, 6, 7, 9, 29, 7],
  [2, 4, 5, 6, 8, 3],
  [1, 7, 7, 6, 6, 2],
  [1, 6, 7, 7, 8, 3],
];
/** De onde vêm as visitas: a fonte que veio no link (`utm_source`), já gravada em cada visita. */
const ORIGENS = [
  { nome: 'Instagram', visitas: 142, contatos: 14 },
  { nome: 'WhatsApp', visitas: 61, contatos: 6 },
  { nome: 'Portais', visitas: 24, contatos: 2 },
  { nome: 'Sem origem no link', visitas: 58, contatos: 3 },
];

const numeros = () => html`
  ${fileira(['7 dias', '30 dias', '90 dias'], '30 dias')}
  <urbi-grid min="150px" sem-expandir>
    <urbi-kpi rotulo="Visitas" valor="285"></urbi-kpi>
    <urbi-kpi rotulo="Contatos" valor="25"></urbi-kpi>
    <urbi-kpi rotulo="Cliques no WhatsApp" valor="41"></urbi-kpi>
  </urbi-grid>
  <urbi-card titulo="Mapa de horários" icone="fa-regular fa-clock">
    <urbi-stack>
      <urbi-prosa>Suas visitas se concentram em terça e quinta, das 19h às 22h.</urbi-prosa>
      <urbi-mapa-de-calor .linhas=${DIAS} .colunas=${FAIXAS} .matriz=${VISITAS} escala-cor="sequencial-azul" altura-celula="28px"></urbi-mapa-de-calor>
      <urbi-prosa papel="fraco">Cada quadro soma três horas a partir da hora indicada, no seu fuso. Mais azul, mais visitas. A madrugada não entra.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="De onde vêm" icone="fa-solid fa-arrow-right-to-bracket">
    <urbi-stack>
      ${ORIGENS.map((o) => html`<urbi-stack>
        <urbi-linha justificar="entre" alinhar="centro">
          <urbi-prosa>${o.nome}</urbi-prosa>
          <urbi-prosa papel="secundario">${o.visitas} visitas · ${o.contatos} contatos</urbi-prosa>
        </urbi-linha>
        <urbi-barra-progresso valor=${String(o.visitas / 285)} rotulo=${`${o.nome}: ${o.visitas} de 285 visitas`}></urbi-barra-progresso>
      </urbi-stack>`)}
      <urbi-prosa papel="fraco">Contagem aproximada: não conta robôs nem a mesma visita duas vezes no dia.</urbi-prosa>
    </urbi-stack>
  </urbi-card>`;

// ---------------------------------------------------------------- Endereço
/** O endereço, o que ele é e as duas ações (copiar é a de todo dia; mudar o endereço é rara e abre uma confirmação). */
const textoEndereco = () => html`<urbi-stack expandir>
  <urbi-prosa papel="mono">${ENDERECO}</urbi-prosa>
  <urbi-prosa papel="secundario">É o link da sua bio e o que você manda ao cliente. O código abre o mesmo endereço.</urbi-prosa>
  <urbi-linha alinhar="centro" quebrar>
    <urbi-botao variante="secundario" icone="fa-solid fa-copy">Copiar</urbi-botao>
    <urbi-botao variante="texto">Mudar o endereço</urbi-botao>
  </urbi-linha>
</urbi-stack>`;
const codigo = () => html`<urbi-qrcode conteudo=${`https://${ENDERECO}`} tamanho="132" margem="2"></urbi-qrcode>`;

const endereco = () => html`
  <urbi-card titulo="Endereço da Página" icone="fa-solid fa-link">
    ${celular()
      ? html`<urbi-stack><urbi-linha justificar="centro">${codigo()}</urbi-linha>${textoEndereco()}</urbi-stack>`
      : html`<urbi-linha alinhar="centro">${codigo()}${textoEndereco()}</urbi-linha>`}
  </urbi-card>
  <urbi-card titulo="No ar" icone="fa-solid fa-tower-broadcast">
    ${lista([
      comChave({ titulo: 'Página no ar', apoio: 'Publicada em 3 de novembro, com 3 imóveis. Atualizada há 2 dias.', ligado: true }),
      linha({ titulo: 'Mudou um imóvel, a foto ou o telefone?', apoio: 'Atualizar leva à Página o que está salvo agora.',
        fim: html`<urbi-botao variante="secundario" pequeno icone="fa-solid fa-rotate">Atualizar agora</urbi-botao>` }),
    ])}
  </urbi-card>`;

// ---------------------------------------------------------------- a tela
const CONTEUDO = { 'Conteúdo': conteudo, 'Aparência': aparencia, 'Números': numeros, 'Endereço': endereco };

/** Forma `meio`: as abas à esquerda e a prévia fixa à direita. No celular, "Ver a prévia" no topo e as abas na tela toda. */
function telaPagina(aba) {
  // No celular o conteúdo da aba não ganha outro hospedeiro: o da página já dá a margem, e os 32 px a mais são o que
  // falta para as seis colunas do mapa de horários caberem inteiras.
  const guias = abas(ABAS_PAGINA, aba, celular()
    ? html`<urbi-stack slot=${aba} expandir>${CONTEUDO[aba]()}</urbi-stack>`
    : html`<urbi-hospedeiro slot=${aba} expandir>${CONTEUDO[aba]()}</urbi-hospedeiro>`);
  const corpo = celular()
    ? html`<urbi-hospedeiro expandir>
        <urbi-botao variante="secundario" bloco icone="fa-regular fa-eye">Ver a prévia</urbi-botao>
        ${guias}
      </urbi-hospedeiro>`
    : duas({ forma: 'meio', esquerda: guias, direita: cartaoPrevia(), rotulos: ['Página', 'Prévia'] });
  return pagina({ titulo: 'Página', subtitulo: 'No ar. Atualizada há 2 dias.', acoes: ACOES_PAGINA(), corpo });
}

const tela = (id, aba) => ({ id, titulo: `Página · ${aba}`, grupo: 'Página', arquivo: 'pagina.js', render: () => telaPagina(aba) });

export const telas = [
  tela('Pagina-conteudo', 'Conteúdo'),
  tela('Pagina-aparencia', 'Aparência'),
  tela('Pagina-numeros', 'Números'),
  tela('Pagina-endereco', 'Endereço'),
];
