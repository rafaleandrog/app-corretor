// Rodada 5 — Ficha do imóvel, em quatro abas. Destino: frontend/telas/ficha-imovel.ts (as abas) e o contexto de
// frontend/telas/imoveis.ts (`pc-imoveis-contexto`), que vira a lateral igual nas quatro abas.
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista, mais, par, miniatura, verTudo, celular, CLIENTES, IMOVEIS } from './_comum.js';

const CASA = IMOVEIS[0];
const [ANA, JULIANA, CARLOS, , ROBERTO, MARCOS] = CLIENTES;

/** As quatro abas da ficha. A aba Reservado leva o cadeado: tudo ali é "só você vê". */
export const ABAS_IMOVEL = ['Visão geral', 'Interessados', { id: 'Reservado', label: 'Reservado', icone: 'fa-solid fa-lock' }, 'Arquivos'];

/** Ações da ficha: no computador, "Criar peça" e o menu; no celular, tudo no menu, para o cabeçalho caber. */
export const ACOES_IMOVEL = () => {
  const resto = [
    { rotulo: 'Ver na Página', icone: 'fa-solid fa-arrow-up-right-from-square' },
    { rotulo: 'Editar', icone: 'fa-solid fa-pen' },
    { rotulo: 'Mudar a situação', icone: 'fa-solid fa-flag' },
    { rotulo: 'Copiar o link', icone: 'fa-solid fa-link' },
    { rotulo: 'Remover', icone: 'fa-solid fa-trash', perigo: true },
  ];
  const peca = { rotulo: 'Criar peça', icone: 'fa-solid fa-palette' };
  return celular()
    ? mais([peca, ...resto], 'Ações do imóvel')
    : html`<urbi-botao variante="secundario" icone=${peca.icone}>${peca.rotulo}</urbi-botao>${mais(resto, 'Mais ações do imóvel')}`;
};

// ---------------------------------------------------------------- peças comuns às telas de imóvel e ao Estúdio
/** O selo do que só o corretor vê (aba Reservado, cartão Reservado do Novo imóvel). Destino: frontend/visual.ts. */
export const seloSoVoce = () => html`<urbi-badge cor="alerta">só você vê</urbi-badge>`;

/** A linha que abre um bloco reservado: o selo e uma frase que diz para onde aquilo nunca vai. */
export const linhaSoVoce = (frase) => html`<urbi-linha alinhar="centro" quebrar>${seloSoVoce()}<urbi-prosa papel="secundario" inline>${frase}</urbi-prosa></urbi-linha>`;

/**
 * Foto (ou arte) com a legenda embaixo e, na primeira, o selo "Capa". A plataforma não tem miniatura nem galeria:
 * no lugar da imagem vai um `urbi-avatar` com ícone (pendência visual). No app o avatar recebe a `foto`.
 */
export const foto = (legenda, { capa = false, icone = 'fa-solid fa-image' } = {}) => html`<urbi-stack>
  <urbi-avatar nome="" icone=${icone} tamanho="72" title=${legenda}></urbi-avatar>
  <urbi-linha alinhar="centro" quebrar>
    <urbi-prosa papel="fraco" inline>${legenda}</urbi-prosa>
    ${capa ? html`<urbi-badge cor="info">Capa</urbi-badge>` : nothing}
  </urbi-linha>
</urbi-stack>`;

/** Grade de fotos: quantas couberem por fileira (três no celular). A primeira é a capa. */
export const gradeFotos = (legendas) => html`<urbi-grid min="96px" sem-expandir>${legendas.map((l, i) => foto(l, { capa: i === 0 }))}</urbi-grid>`;

/** Menu "mais" de uma linha de lista: discreto (fantasma e pequeno), para repetir em muitas linhas sem pesar. */
export const maisDaLinha = (itens, rotulo) => html`<urbi-dropdown flutuante>
  <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis" ariaLabel=${rotulo}></urbi-botao>
  <urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
</urbi-dropdown>`;

/** Aviso que não bloqueia (sem CRECI, sem autorização de venda): faixa discreta com um atalho; nunca erro (D-93). */
export const avisoDiscreto = (texto, atalho) => html`<urbi-banner variante="info">
  ${texto}
  <urbi-botao slot="acao" pequeno variante="secundario">${atalho}</urbi-botao>
</urbi-banner>`;
/** O texto único do CRECI que falta (`AVISO_CRECI`, comum/conta.ts); o atalho leva a Ajustes › Seu perfil. */
export const AVISO_CRECI = 'Adicione seu CRECI ao perfil para que ele apareça nos anúncios.';

// ---------------------------------------------------------------- aba Visão geral
const FOTOS = ['Fachada', 'Sala', 'Cozinha', 'Piscina', 'Suíte', 'Quintal', 'Quarto 2', 'Quarto 3', 'Quarto 4', 'Banheiro', 'Varanda', 'Garagem'];

/** Visão geral: as fotos (a capa e as primeiras), os dados em pares e a descrição. Editar fica no menu da ficha. */
const visaoGeral = () => html`<urbi-hospedeiro slot="Visão geral" expandir>
  <urbi-card titulo="Fotos" icone="fa-regular fa-images">
    <urbi-stack>
      ${gradeFotos(FOTOS.slice(0, 6))}
      ${verTudo(`Ver as ${FOTOS.length} fotos`)}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="O imóvel" icone="fa-solid fa-house">
    <urbi-stack>
      <urbi-grid min="170px" sem-expandir>
        ${par('Tipo', 'Casa')}
        ${par('Quartos', '4')}
        ${par('Suítes', '2')}
        ${par('Vagas', '3')}
        ${par('Área', CASA.area)}
        ${par('Bairro', 'Jardim Botânico')}
        ${par('Endereço', 'Condomínio Solar de Brasília, quadra 2')}
      </urbi-grid>
      <urbi-prosa papel="secundario">Na Página aparece só o bairro.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Descrição" icone="fa-solid fa-align-left">
    <urbi-stack>
      <urbi-prosa>Casa térrea de 320 m² em condomínio fechado no Jardim Botânico. Sala ampla integrada à varanda, piscina, quintal com churrasqueira, quatro quartos (duas suítes) e cozinha planejada. Três vagas cobertas.</urbi-prosa>
      <urbi-linha><urbi-botao variante="secundario" icone="fa-solid fa-wand-magic-sparkles">Melhorar com IA</urbi-botao></urbi-linha>
    </urbi-stack>
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- aba Interessados
const pessoa = (c) => html`<urbi-avatar nome=${c.nome} tamanho="32"></urbi-avatar>`;
const botaoPequeno = (rotulo) => html`<urbi-botao pequeno variante="secundario">${rotulo}</urbi-botao>`;

/** Interessados: quem combina (com Enviar), a quem já foi enviado, as visitas e os negócios ligados a este imóvel. */
const interessados = () => html`<urbi-hospedeiro slot="Interessados" expandir>
  <urbi-card titulo="Clientes que combinam" icone="fa-solid fa-user-check">
    ${lista([
      linha({ inicio: pessoa(ROBERTO), titulo: ROBERTO.nome, apoio: 'Frio · combina em preço e quartos', fim: botaoPequeno('Enviar') }),
      linha({ inicio: pessoa(CARLOS), titulo: CARLOS.nome, apoio: 'Morno · combina em região e vagas', fim: botaoPequeno('Enviar') }),
    ])}
  </urbi-card>
  <urbi-card titulo="Enviado a" icone="fa-solid fa-paper-plane">
    ${lista([
      linha({ inicio: pessoa(ANA), titulo: ANA.nome, apoio: 'Enviado em 2 de dezembro. Abriu o link 3 vezes e pediu visita.' }),
      linha({ inicio: pessoa(JULIANA), titulo: JULIANA.nome, apoio: 'Enviado em 10 de dezembro. Abriu o link 1 vez.' }),
      linha({ inicio: pessoa(MARCOS), titulo: MARCOS.nome, apoio: 'Enviado na segunda. Ainda não abriu.' }),
    ], { clicavel: true })}
  </urbi-card>
  <urbi-card titulo="Visitas" icone="fa-solid fa-door-open">
    ${lista([
      linha({ inicio: pessoa(ANA), titulo: 'Sábado, 26 de dezembro, 10h · Ana Ribeiro', apoio: 'Terceira visita, com o marido.', fim: html`<urbi-badge cor="info">Marcada</urbi-badge>` }),
      linha({ inicio: pessoa(ANA), titulo: 'Sábado, 19 de dezembro, 10h · Ana Ribeiro', apoio: 'Gostou do quintal e da suíte. Achou a cozinha pequena.', fim: html`<urbi-badge cor="sucesso">Feita</urbi-badge>` }),
      linha({ inicio: pessoa(ANA), titulo: 'Sábado, 12 de dezembro, 10h · Ana Ribeiro', apoio: 'Primeira visita. Pediu para ver de novo.', fim: html`<urbi-badge cor="sucesso">Feita</urbi-badge>` }),
    ])}
  </urbi-card>
  <urbi-card titulo="Negócios" icone="fa-solid fa-handshake">
    ${lista([
      linha({ inicio: pessoa(ANA), titulo: 'Ana Ribeiro · em negociação', apoio: 'Proposta de R$ 1.350.000. A contraproposta de R$ 1.390.000 vence hoje, 18h.', fim: botaoPequeno('Abrir') }),
    ])}
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- aba Reservado (só você vê)
/**
 * Reservado: proprietário, autorização de venda e o que o proprietário aceita. Alvo e mínimo aceito começam
 * escondidos (plano § 5.5). Sem autorização assinada a aba avisa e oferece o botão; o imóvel não é travado.
 */
const reservado = () => html`<urbi-hospedeiro slot="Reservado" expandir>
  ${linhaSoVoce('Nada desta aba vai para a Página, para as seleções nem para o cliente.')}
  <urbi-card titulo="Proprietário" icone="fa-solid fa-user-tie">
    <urbi-stack>
      <urbi-grid min="170px" sem-expandir>
        ${par('Nome', 'Sérgio Almeida')}
        ${par('Telefone', '(61) 99999-0202')}
        ${par('E-mail', 'sergio.almeida@exemplo.com')}
      </urbi-grid>
      ${verTudo('Abrir o contato')}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Autorização de venda" icone="fa-solid fa-file-signature">
    <urbi-stack>
      <urbi-linha alinhar="centro" quebrar>
        <urbi-badge cor="sucesso">Assinada</urbi-badge>
        <urbi-prosa papel="secundario" inline>Vigente até 30 de março de 2027.</urbi-prosa>
      </urbi-linha>
      <urbi-grid min="170px" sem-expandir>
        ${par('Vigência', '18 de dezembro de 2026 a 30 de março de 2027')}
        ${par('Exclusividade', 'Sim')}
        ${par('Comissão', '5% · R$ 72.500 prevista')}
      </urbi-grid>
      <urbi-linha alinhar="centro">
        <urbi-botao variante="secundario" icone="fa-regular fa-file-lines">Ver a autorização</urbi-botao>
        ${maisDaLinha([
          { rotulo: 'Anexar o documento assinado', icone: 'fa-solid fa-paperclip' },
          { rotulo: 'Ver as anteriores', icone: 'fa-solid fa-clock-rotate-left' },
          { rotulo: 'Revogar', icone: 'fa-solid fa-ban', perigo: true },
        ], 'Mais ações da autorização')}
      </urbi-linha>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="O que o proprietário aceita" icone="fa-solid fa-file-shield">
    <urbi-stack>
      <urbi-grid min="170px" sem-expandir>
        ${par('Preço pedido', CASA.preco)}
        ${par('Alvo', '••••••')}
        ${par('Mínimo aceito', '••••••')}
        ${par('Rodadas e passo', '4 rodadas · até 3%')}
      </urbi-grid>
      <urbi-prosa papel="secundario">Da negociação com Ana Ribeiro. Só você e o Negociador veem. O cliente nunca vê.</urbi-prosa>
      <urbi-linha>
        <urbi-botao variante="secundario" icone="fa-solid fa-arrow-right">Abrir o negócio</urbi-botao>
        <urbi-botao variante="fantasma" icone="fa-regular fa-eye">Mostrar os valores</urbi-botao>
      </urbi-linha>
    </urbi-stack>
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- aba Arquivos
/** Linha de arquivo: no celular o menu fica na mesma linha (são muitas linhas; o `linha()` comum desceria o menu). */
const linhaArquivo = ({ icone, titulo, apoio, selo = nothing, acoes }) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-linha alinhar="centro" expandir>
    ${miniatura(icone)}
    <urbi-stack expandir><urbi-prosa>${titulo}</urbi-prosa><urbi-prosa papel="secundario">${apoio}</urbi-prosa></urbi-stack>
  </urbi-linha>
  <urbi-linha alinhar="centro">${selo}${maisDaLinha(acoes, `Ações de ${titulo}`)}</urbi-linha>
</urbi-linha>`;

const ACOES_FOTO = [
  { rotulo: 'Editar (tipo, legenda, aparece no anúncio)', icone: 'fa-solid fa-pen' },
  { rotulo: 'Usar como capa', icone: 'fa-regular fa-star' },
  { rotulo: 'Subir', icone: 'fa-solid fa-arrow-up' },
  { rotulo: 'Descer', icone: 'fa-solid fa-arrow-down' },
  { rotulo: 'Apagar', icone: 'fa-solid fa-trash', perigo: true },
];
const ACOES_DOCUMENTO = [
  { rotulo: 'Ver', icone: 'fa-regular fa-eye' },
  { rotulo: 'Baixar', icone: 'fa-solid fa-download' },
  { rotulo: 'Apagar', icone: 'fa-solid fa-trash', perigo: true },
];
const DOCUMENTOS = [
  { titulo: 'Autorização de venda', apoio: 'PDF · 320 KB · enviado em 18 de dezembro' },
  { titulo: 'Matrícula do imóvel', apoio: 'PDF · 1,1 MB · enviado em 2 de dezembro' },
  { titulo: 'IPTU 2026', apoio: 'PDF · 210 KB · enviado em 2 de dezembro' },
];
/** Tamanho de exemplo de cada foto, só para a lista não repetir o mesmo número. */
const tamanho = (i) => `${(1.4 + ((i * 7) % 12) / 10).toFixed(1).replace('.', ',')} MB`;

/**
 * Arquivos: a área de soltar no alto, as fotos em lista (cada linha com o menu Usar como capa · Subir · Descer ·
 * Apagar, e "Ordem sugerida" no topo do cartão) e os documentos, que são só do corretor.
 */
const arquivos = () => html`<urbi-hospedeiro slot="Arquivos" expandir>
  <urbi-seletor-arquivo drop multiplo icone="fa-solid fa-upload" texto="Escolher arquivos" accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf"
    dica="Solte aqui fotos (JPG, PNG, WEBP), vídeo MP4 ou PDF, até 25 MB cada."></urbi-seletor-arquivo>
  <urbi-card titulo=${`Fotos · ${FOTOS.length}`} icone="fa-regular fa-images">
    <urbi-stack>
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-prosa papel="secundario">10 aparecem no anúncio. A primeira é a capa.</urbi-prosa>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-wand-magic-sparkles">Ordem sugerida</urbi-botao>
      </urbi-linha>
      ${lista(FOTOS.map((f, i) => linhaArquivo({
        icone: 'fa-solid fa-image', titulo: f, apoio: `${i < 10 ? 'No anúncio' : 'Fora do anúncio'} · JPG · ${tamanho(i)}`,
        selo: i === 0 ? html`<urbi-badge cor="info">Capa</urbi-badge>` : nothing, acoes: i === 0 ? ACOES_FOTO.slice(2) : ACOES_FOTO,
      })))}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo=${`Documentos · ${DOCUMENTOS.length}`} icone="fa-regular fa-file-lines">
    <urbi-stack>
      ${linhaSoVoce('Documento nunca aparece no anúncio.')}
      ${lista(DOCUMENTOS.map((d) => linhaArquivo({ icone: 'fa-regular fa-file-pdf', titulo: d.titulo, apoio: d.apoio, acoes: ACOES_DOCUMENTO })))}
    </urbi-stack>
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- lateral (a mesma nas quatro abas)
/** A lateral da ficha: onde o imóvel está, o que falta no anúncio e os números de um período só (30 dias, o que a rota devolve hoje). */
export const lateralImovel = () => html`
  <urbi-card titulo="Situação" icone="fa-solid fa-flag">
    <urbi-stack>
      <urbi-linha justificar="entre" alinhar="centro">
        <urbi-badge cor="sucesso">Publicado</urbi-badge>
        <urbi-botao variante="secundario" pequeno>Mudar</urbi-botao>
      </urbi-linha>
      <urbi-linha justificar="entre" alinhar="centro">
        <urbi-prosa>Aparece na sua Página</urbi-prosa>
        <urbi-toggle checked ariaLabel="Aparece na sua Página"></urbi-toggle>
      </urbi-linha>
      <urbi-prosa papel="secundario">Todos veem: está na sua Página e nas seleções que você enviar.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Qualidade do anúncio · 70 de 100" icone="fa-solid fa-list-check">
    <urbi-stack>
      <urbi-barra-progresso valor="0.7" cor="sucesso" rotulo="Qualidade do anúncio"></urbi-barra-progresso>
      <urbi-linha justificar="entre" alinhar="centro">
        <urbi-prosa>Pelo menos 8 fotos públicas (tem 6)</urbi-prosa>
        <urbi-botao variante="texto" pequeno>Resolver</urbi-botao>
      </urbi-linha>
      ${avisoDiscreto(AVISO_CRECI, 'Seu perfil')}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Números · 30 dias" icone="fa-solid fa-chart-simple">
    <urbi-grid min="170px" sem-expandir>
      <urbi-kpi rotulo="Visitas à ficha" valor=${CASA.visitas}></urbi-kpi>
      <urbi-kpi rotulo="Enviado a" valor="3"></urbi-kpi>
      <urbi-kpi rotulo="Cliques" valor="4"></urbi-kpi>
      <urbi-kpi rotulo="Contatos" valor=${CASA.interessados}></urbi-kpi>
    </urbi-grid>
  </urbi-card>`;

/** A página da ficha: Voltar "Imóveis", o nome do imóvel, a frase de estado, as abas à esquerda e a lateral à direita. */
export const fichaImovel = (ativa, conteudo) => pagina({
  titulo: CASA.nome, subtitulo: `${CASA.preco} · ${CASA.area} · publicado · todos veem`, voltar: 'Imóveis', acoes: ACOES_IMOVEL(),
  corpo: duas({ esquerda: abas(ABAS_IMOVEL, ativa, conteudo), direita: lateralImovel(), rotulos: ['Imóvel', 'Situação'] }),
});

export const telas = [
  { id: 'Imovel', titulo: 'Ficha do imóvel · Visão geral', grupo: 'Imóveis', arquivo: 'imovel.js', render: (ctx) => fichaImovel('Visão geral', visaoGeral()) },
  { id: 'Imovel-interessados', titulo: 'Ficha do imóvel · Interessados', grupo: 'Imóveis', arquivo: 'imovel.js', render: (ctx) => fichaImovel('Interessados', interessados()) },
  { id: 'Imovel-reservado', titulo: 'Ficha do imóvel · Reservado', grupo: 'Imóveis', arquivo: 'imovel.js', render: (ctx) => fichaImovel('Reservado', reservado()) },
  { id: 'Imovel-arquivos', titulo: 'Ficha do imóvel · Arquivos', grupo: 'Imóveis', arquivo: 'imovel.js', render: (ctx) => fichaImovel('Arquivos', arquivos()) },
];
