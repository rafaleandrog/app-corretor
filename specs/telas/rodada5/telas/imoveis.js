// Rodada 5 — Imóveis (a carteira) e Novo imóvel. Destino: frontend/telas/imoveis.ts e frontend/telas/novo-imovel.ts.
import { html } from 'lit';
import { pagina, duas, filtros, linha, lista, miniatura, celular, IMOVEIS, COR_SITUACAO } from './_comum.js';
import { gradeFotos, linhaSoVoce, avisoDiscreto } from './imovel.js';

// ---------------------------------------------------------------- Imóveis · carteira
/** Contatos, visitas e propostas de cada imóvel numa frase só (eram três colunas). Vem de `numeros_90d`, em `GET /imoveis`. */
const INTERESSADOS = {
  1: '4 contatos · 2 visitas · 1 proposta',
  2: '3 contatos · 1 visita · 1 proposta',
  3: '2 contatos · 1 visita',
  4: 'Ainda não aparece na sua Página',
};

/** As cinco colunas da carteira (eram sete): o imóvel, onde está, quanto custa, quanta gente olhou e quem se interessou. */
export const COLUNAS_IMOVEIS = [
  { id: 'imovel', label: 'Imóvel', render: (i) => html`<urbi-linha alinhar="centro">${miniatura()}<urbi-stack><urbi-prosa>${i.nome}</urbi-prosa><urbi-prosa papel="fraco">${i.area}</urbi-prosa></urbi-stack></urbi-linha>` },
  { id: 'situacao', label: 'Situação', render: (i) => html`<urbi-linha alinhar="centro"><urbi-badge cor=${COR_SITUACAO[i.situacao]}>${i.situacao}</urbi-badge><urbi-prosa papel="fraco" inline>${i.qualidade} de 100</urbi-prosa></urbi-linha>` },
  { id: 'preco', label: 'Preço', alinhamento: 'direita', render: (i) => html`<urbi-prosa>${i.preco}</urbi-prosa>` },
  { id: 'visitas', label: 'Visitas à ficha · 30 dias', alinhamento: 'direita', render: (i) => html`<urbi-prosa>${i.visitas}</urbi-prosa>` },
  { id: 'interessados', label: 'Interessados', render: (i) => html`<urbi-prosa papel="secundario">${INTERESSADOS[i.id]}</urbi-prosa>` },
];

/** No celular a carteira é uma lista de duas linhas por imóvel: o nome; "preço · situação". */
const linhaImovel = (i) => linha({ inicio: miniatura(), titulo: i.nome, apoio: `${i.preco} · ${i.situacao.toLowerCase()}` });

/** A carteira ocupa a largura inteira: uma fileira de filtros e a tabela (no celular, a lista). Clicar abre a ficha como página. */
function carteira() {
  return html`<urbi-hospedeiro expandir>
    ${filtros({ busca: 'Buscar por nome, bairro ou código', opcoes: ['Todos', 'Publicados', 'Rascunhos', 'Vendidos'], ativo: 'Todos' })}
    ${celular()
      ? lista(IMOVEIS.map(linhaImovel), { clicavel: true })
      : html`<urbi-tabela .colunas=${COLUNAS_IMOVEIS} .linhas=${IMOVEIS} clicavel></urbi-tabela>`}
  </urbi-hospedeiro>`;
}

// ---------------------------------------------------------------- Novo imóvel
const opcoes = (itens) => itens.map((o) => ({ valor: o, rotulo: o }));
/** Rótulo de um campo que não é `urbi-input` (fileira de botões), no mesmo tom dos rótulos de campo. */
const campo = (rotulo, conteudo) => html`<urbi-stack><urbi-prosa papel="secao">${rotulo}</urbi-prosa>${conteudo}</urbi-stack>`;

/** N4, imóvel por link: colar o endereço do anúncio e a IA preenche os campos (`POST /imoveis/ia` com `{ url }`). Nada é gravado. */
const cartaoAnuncioPronto = () => html`<urbi-card titulo="Tem o anúncio pronto?" icone="fa-solid fa-link">
  <urbi-stack>
    <urbi-linha alinhar="centro">
      <urbi-input expandir icone="fa-solid fa-link" placeholder="Cole o link do anúncio"></urbi-input>
      <urbi-botao variante="secundario">Preencher</urbi-botao>
    </urbi-linha>
    <urbi-prosa papel="secundario">A IA lê o anúncio e preenche o que achar. Você confere tudo antes de publicar. As fotos você envia aqui.</urbi-prosa>
  </urbi-stack>
</urbi-card>`;

/** 1 · Fotos: a área de soltar e as fotos enviadas, com a capa marcada. Tocar numa foto abre o menu dela. */
const cartaoFotos = () => html`<urbi-card titulo="1 · Fotos" icone="fa-solid fa-camera">
  <urbi-stack>
    <urbi-seletor-arquivo drop multiplo icone="fa-solid fa-camera" texto="Escolher fotos" accept="image/jpeg,image/png,image/webp"
      dica="Solte aqui as fotos (JPG, PNG ou WEBP, até 25 MB cada). Com 8 ou mais, o anúncio ganha pontos."></urbi-seletor-arquivo>
    ${gradeFotos(['Fachada', 'Sala', 'Piscina'])}
    <urbi-prosa papel="secundario">3 fotos enviadas. A primeira é a capa: toque numa foto para trocar a capa, mudar a ordem ou apagar.</urbi-prosa>
  </urbi-stack>
</urbi-card>`;

/** 2 · O imóvel. "Ditar o resto" fecha o cartão: o corretor escreve ou dita o que falta e a IA passa para os campos ainda vazios. */
const cartaoOImovel = () => html`<urbi-card titulo="2 · O imóvel" icone="fa-solid fa-house">
  <urbi-stack>
    <urbi-grid min="180px" sem-expandir>
      <urbi-select label="Tipo" valor="Casa" .opcoes=${opcoes(['Casa', 'Apartamento', 'Cobertura', 'Lote', 'Sala comercial'])}></urbi-select>
      <urbi-select label="Finalidade" valor="Venda" .opcoes=${opcoes(['Venda', 'Venda e locação'])}></urbi-select>
      <urbi-input label="Bairro" valor="Jardim Botânico"></urbi-input>
      <urbi-input label="Cidade" obrigatorio valor="Brasília"></urbi-input>
      <urbi-input label="UF" valor="DF"></urbi-input>
      <urbi-input label="Endereço" placeholder="Rua, quadra e número"></urbi-input>
      <urbi-input-numero label="Quartos" .valor=${4}></urbi-input-numero>
      <urbi-input-numero label="Suítes" .valor=${2}></urbi-input-numero>
      <urbi-input-numero label="Banheiros" .valor=${4}></urbi-input-numero>
      <urbi-input-numero label="Vagas" .valor=${3}></urbi-input-numero>
      <urbi-input label="Área útil (m²)" valor="320"></urbi-input>
      <urbi-input label="Condomínio (R$, opcional)" placeholder="850"></urbi-input>
      <urbi-input label="Seu código (opcional)" placeholder="Ex.: JB-014"></urbi-input>
    </urbi-grid>
    <urbi-input label="Características" placeholder="Ex.: piscina, churrasqueira, quintal"></urbi-input>
    <urbi-input label="Título" placeholder="Ex.: Casa com piscina no Jardim Botânico"></urbi-input>
    <urbi-textarea label="Descrição" rows="3" placeholder="Conte o que torna este imóvel especial"></urbi-textarea>
    <urbi-linha alinhar="fim">
      <urbi-input expandir label="Ditar o resto" icone="fa-solid fa-microphone" placeholder="Ex.: casa térrea, piscina, condomínio de R$ 850, aceita financiamento"></urbi-input>
      <urbi-botao variante="secundario">Passar para os campos</urbi-botao>
    </urbi-linha>
  </urbi-stack>
</urbi-card>`;

/** 3 · Preço e quem vê. Quem vê tem só duas opções: Todos e Só você ("Só por link" saiu: gravava o mesmo que "Só você"). */
const cartaoPrecoEQuemVe = () => html`<urbi-card titulo="3 · Preço e quem vê" icone="fa-solid fa-tag">
  <urbi-stack>
    <urbi-grid min="220px" sem-expandir>
      <urbi-input label="Preço (R$)" placeholder="1.450.000"></urbi-input>
      ${campo('Quem vê', html`<urbi-linha>
        <urbi-botao-alternar icone="fa-solid fa-globe" ligado>Todos</urbi-botao-alternar>
        <urbi-botao-alternar icone="fa-solid fa-lock">Só você</urbi-botao-alternar>
      </urbi-linha>`)}
    </urbi-grid>
    <urbi-prosa papel="secundario">Todos: aparece na sua Página e nas seleções que você enviar. Dá para mudar depois, na ficha.</urbi-prosa>
  </urbi-stack>
</urbi-card>`;

/**
 * Reservado · opcional: sem autorização de venda o cartão avisa e dá o atalho. O rascunho salva sempre; Publicar
 * continua pedindo a autorização assinada e vigente (regra de hoje: `PATCH /imoveis/:id` responde 409 `SEM_AUTORIZACAO`).
 * Só o CRECI é aviso que nunca bloqueia. O documento assinado se anexa aqui, como hoje.
 */
const cartaoReservado = () => html`<urbi-card titulo="Reservado · opcional" icone="fa-solid fa-lock">
  <urbi-stack>
    ${linhaSoVoce('Proprietário e autorização de venda. Nunca vai para a Página.')}
    <urbi-select label="Proprietário" placeholder="Escolha entre os seus contatos" pesquisavel .opcoes=${opcoes(['Sérgio Almeida'])}></urbi-select>
    ${avisoDiscreto('Sem autorização de venda assinada e vigente. O rascunho salva; para publicar, registre a autorização.', 'Registrar')}
  </urbi-stack>
</urbi-card>`;

/** Um item de "Para publicar": feito ou falta, sempre numa linha só (também no celular). */
const itemPublicar = (rotulo, feito) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-linha alinhar="centro"><urbi-icone classe=${feito ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}></urbi-icone><urbi-prosa inline>${rotulo}</urbi-prosa></urbi-linha>
  <urbi-prosa papel=${feito ? 'sucesso' : 'alerta'} inline>${feito ? 'feito' : 'falta'}</urbi-prosa>
</urbi-linha>`;

/** "Para publicar" fica sempre ao lado do formulário, com os dois botões da tela. Publicar só acende com os quatro itens. */
const cartaoParaPublicar = () => html`<urbi-card titulo="Para publicar · 2 de 4" icone="fa-solid fa-list-check">
  <urbi-stack>
    <urbi-barra-progresso valor="0.5" rotulo="Para publicar: 2 de 4"></urbi-barra-progresso>
    ${itemPublicar('Fotos', true)}
    ${itemPublicar('Título e descrição', false)}
    ${itemPublicar('Bairro', true)}
    ${itemPublicar('Preço', false)}
    <urbi-linha>
      <urbi-botao variante="primario" desabilitado>Publicar</urbi-botao>
      <urbi-botao variante="secundario">Salvar rascunho</urbi-botao>
    </urbi-linha>
  </urbi-stack>
</urbi-card>`;

/** A prévia do cartão do imóvel como o visitante vê, com o que já foi preenchido (`cartaoImovel(comoFica())` de hoje). */
const cartaoComoFica = () => html`<urbi-card titulo="Como fica na sua Página" icone="fa-regular fa-eye">
  <urbi-stack>
    <urbi-linha alinhar="centro">
      <urbi-avatar nome="" icone="fa-solid fa-image" tamanho="72"></urbi-avatar>
      <urbi-stack expandir>
        <urbi-prosa>Casa · Jardim Botânico</urbi-prosa>
        <urbi-prosa papel="secundario">4 quartos · 2 suítes · 3 vagas · 320 m²</urbi-prosa>
        <urbi-prosa papel="alerta">Preço a definir</urbi-prosa>
      </urbi-stack>
    </urbi-linha>
    <urbi-prosa papel="fraco">Sem título, aparecem o tipo e o bairro.</urbi-prosa>
  </urbi-stack>
</urbi-card>`;

/** Novo imóvel: o formulário à esquerda (cinco cartões) e, ao lado, o que falta para publicar e a prévia. */
function novoImovel() {
  return duas({
    rotulos: ['Imóvel', 'Para publicar'],
    esquerda: html`${cartaoAnuncioPronto()}${cartaoFotos()}${cartaoOImovel()}${cartaoPrecoEQuemVe()}${cartaoReservado()}`,
    direita: html`${cartaoParaPublicar()}${cartaoComoFica()}`,
  });
}

export const telas = [
  { id: 'Imoveis', titulo: 'Imóveis · carteira', grupo: 'Imóveis', arquivo: 'imoveis.js',
    render: (ctx) => pagina({ titulo: 'Imóveis', subtitulo: '3 publicados. 1 rascunho.', corpo: carteira() }) },
  { id: 'Novo-imovel', titulo: 'Novo imóvel', grupo: 'Imóveis', arquivo: 'imoveis.js',
    render: (ctx) => pagina({ titulo: 'Novo imóvel', subtitulo: 'Rascunho salvo há 1 min', voltar: 'Imóveis', corpo: novoImovel() }) },
];
