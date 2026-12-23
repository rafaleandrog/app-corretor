// Rodada 5 — Ficha do cliente: as abas Atividade, Imóveis, Negócio, Conversa e Dados.
// Destino: frontend/telas/ficha-contato.ts (abas), frontend/telas/selecoes-cliente.ts (Seleções e Portal do cliente)
// e frontend/telas/conversa-painel.ts (Conversa). O cabeçalho, a faixa de resumo e a lateral são os de cliente.js.
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista, par, mais, miniatura, verTudo, avatarAgente, seloAgente, CLIENTES, IMOVEIS, CORRETOR, celular } from './_comum.js';
import { ABAS_CLIENTE, ACOES_CLIENTE, faixaResumo, proximoPasso, lateralCliente } from './cliente.js';

const ANA = CLIENTES[0];

/** A moldura da ficha, igual em toda aba: só mudam a aba ativa e o conteúdo dela. */
const ficha = (aba, conteudo) => pagina({
  titulo: ANA.nome, subtitulo: 'Quente · em negociação · chegou pelo Instagram · último contato há 2 h', voltar: 'Clientes', acoes: ACOES_CLIENTE(),
  corpo: duas({ destaque: proximoPasso(), esquerda: html`${celular() ? '' : faixaResumo()}${abas(ABAS_CLIENTE, aba, conteudo)}`, direita: lateralCliente() }),
});

/** Atalhos de uma aba (um só ativo), sem busca nem botão Filtros. */
const atalhos = (opcoes, ativo) => html`<urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>`;
/** Pares rótulo e valor lado a lado (viram uma coluna no celular). */
const pares = (itens) => html`<urbi-grid min="180px" sem-expandir>${itens.map(([r, v]) => par(r, v))}</urbi-grid>`;
/** Ícone de linha para o que não é pessoa nem imóvel (visita, documento, link). */
const icone = (i) => html`<urbi-avatar nome="" icone=${i} tamanho="32"></urbi-avatar>`;

// ---------------------------------------------------------------- Atividade
/** Quem fez: agente (ícone e cor fixos), você, ou o cliente (as iniciais). É aqui que a trilha dos agentes chega à ficha (bloco B8). */
const quemFez = (q) => (q === ANA.nome ? html`<urbi-avatar nome=${q} tamanho="32"></urbi-avatar>` : avatarAgente(q));

const LINHA_DO_TEMPO = [
  { dia: 'Hoje', itens: [
    { quem: 'Negociador', hora: '08:13', oque: 'Sugeriu aceitar R$ 1.390.000 e parou para você decidir' },
    { quem: 'Porteiro', hora: '08:12', oque: 'Leu a mensagem do portal e passou ao Negociador', nota: 'falou de preço' },
    { quem: ANA.nome, hora: '08:12', oque: 'Fez uma contraproposta de R$ 1.390.000', nota: 'pelo portal' },
  ] },
  { dia: 'Segunda, 21 de dezembro', itens: [
    { quem: 'Mensageiro', hora: '17:40', oque: 'Enviou a seleção com três imóveis' },
    { quem: 'Você', hora: '15:05', oque: 'Anotação: quer fechar antes do fim do ano' },
  ] },
  { dia: 'Sábado, 19 de dezembro', itens: [
    { quem: 'Você', hora: '11:30', oque: 'Registrou o retorno da visita: gostou do quintal' },
    { quem: 'Você', hora: '10:00', oque: 'Visita à Casa 4 quartos · Jardim Botânico' },
  ] },
];

/** A linha do tempo: registrar com Enter, uma fileira de tipos e os dias, do mais novo para o mais antigo. */
const atividade = () => html`<urbi-hospedeiro slot="Atividade" expandir>
  <urbi-input icone="fa-solid fa-pen" placeholder="Registrar um contato, e Enter"></urbi-input>
  ${atalhos(['Tudo', 'Mensagens', 'Visitas', 'Propostas', 'Anotações'], 'Tudo')}
  ${LINHA_DO_TEMPO.map((d) => html`<urbi-card titulo=${d.dia}>
    ${lista(d.itens.map((a) => linha({ inicio: quemFez(a.quem), titulo: a.oque, apoio: [a.quem, a.hora, a.nota].filter(Boolean).join(' · ') })))}
  </urbi-card>`)}
  ${verTudo('Mostrar atividades mais antigas')}
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- Imóveis
/**
 * A lista inteira dos imóveis que combinam (N1). A regra é a `combina` de comum/imoveis.ts: todo critério do perfil
 * precisa bater, então o motivo é um só para a lista e vai numa frase no alto. O que já foi enviado não repete o botão.
 */
// Só entra o que bate com o que a Ana procura (casa, 4 quartos ou mais, até R$ 1,5 mi): a regra é a `combina` de hoje.
const COMBINAM = [
  { imovel: IMOVEIS[0], motivos: 'tipo, quartos, região e preço', enviado: true },
  { imovel: { nome: 'Casa 4 quartos · Lago Sul', preco: 'R$ 1.480.000', area: '290 m²' }, motivos: 'tipo, quartos, região e preço' },
  { imovel: { nome: 'Casa 5 quartos · Park Way', preco: 'R$ 1.390.000', area: '410 m²' }, motivos: 'tipo, quartos e preço' },
];
const ENVIADOS = [
  { imovel: IMOVEIS[0].nome, quando: '5 de dezembro · pelo WhatsApp', reacao: 'Gostou', cor: 'sucesso' },
  { imovel: IMOVEIS[1].nome, quando: '3 de dezembro · numa seleção', reacao: 'Clicou', cor: 'info' },
  { imovel: 'Lote 450 m² · Reserva do Colorado', quando: '3 de dezembro · numa seleção', reacao: 'Viu', cor: 'padrao' },
];
const SELECOES = [
  { nome: 'Casas e apartamentos · 3 imóveis', apoio: '3 de dezembro · aberta 4 vezes', selo: 'vale até 2 de janeiro', cor: 'sucesso', copiar: true },
  { nome: 'Primeiras opções · 2 imóveis', apoio: '2 de dezembro · aberta 1 vez', selo: 'vencida', cor: 'alerta' },
];

const imoveis = () => html`<urbi-hospedeiro slot="Imóveis" expandir>
  <urbi-card titulo="Combinam com o que procura" icone="fa-solid fa-wand-magic-sparkles">
    <urbi-prosa papel="secundario">3 imóveis seus batem com o que ela procura. Quanto mais critérios batem, mais acima.</urbi-prosa>
    ${lista(COMBINAM.map((c) => linha({
      inicio: miniatura(), titulo: c.imovel.nome, apoio: `${c.imovel.preco} · ${c.imovel.area} · combina em ${c.motivos}`,
      fim: c.enviado ? html`<urbi-prosa papel="apoio">enviado em 5/12</urbi-prosa>` : html`<urbi-botao pequeno variante="secundario">Enviar</urbi-botao>`,
    })))}
  </urbi-card>
  <urbi-card titulo="Enviados" icone="fa-solid fa-paper-plane">
    ${lista(ENVIADOS.map((e) => linha({ inicio: miniatura(), titulo: e.imovel, apoio: e.quando, fim: html`<urbi-badge cor=${e.cor}>${e.reacao}</urbi-badge>` })))}
  </urbi-card>
  <urbi-card titulo="Seleções" icone="fa-solid fa-share-nodes">
    ${lista(SELECOES.map((s) => linha({
      inicio: icone('fa-solid fa-link'), titulo: s.nome, apoio: s.apoio,
      fim: html`<urbi-badge cor=${s.cor}>${s.selo}</urbi-badge>${s.copiar ? html`<urbi-botao pequeno variante="secundario">Copiar link</urbi-botao>` : nothing}`,
    })))}
    ${verTudo('Nova seleção')}
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- Negócio
/** As visitas deste cliente, da próxima para as feitas; a feita mostra o retorno que o corretor registrou. */
const VISITAS = [
  { quando: 'Sábado, 26 de dezembro, 10h', apoio: IMOVEIS[0].nome, selo: 'Marcada', cor: 'info' },
  { quando: 'Sábado, 19 de dezembro, 10h', apoio: `${IMOVEIS[0].nome} · gostou do quintal`, selo: 'Feita', cor: 'sucesso' },
  { quando: 'Sábado, 12 de dezembro, 11h', apoio: `${IMOVEIS[0].nome} · primeira visita`, selo: 'Feita', cor: 'sucesso' },
];
/**
 * Os documentos do negócio (bloco B7; rotas `/negocios/:id/documentos`, que hoje nenhuma tela usa): cada um tem só o
 * nome e a data em que foi marcado como recebido. Não há anexo nem pedido ao cliente por aqui: a tela marca, acrescenta
 * e remove.
 */
const DOCUMENTOS = [
  { nome: 'RG e CPF', apoio: 'Recebido em 15 de dezembro', recebido: true },
  { nome: 'Comprovante de renda', apoio: 'Recebido em 15 de dezembro', recebido: true },
  { nome: 'Carta de crédito do financiamento', apoio: 'Recebido em 18 de dezembro', recebido: true },
  { nome: 'Certidão de casamento', apoio: 'Ainda não recebido' },
  { nome: 'Comprovante de residência', apoio: 'Ainda não recebido' },
];

const negocio = () => html`<urbi-hospedeiro slot="Negócio" expandir>
  <urbi-card titulo="Negócio" icone="fa-solid fa-handshake">
    ${pares([['Etapa', 'Proposta'], ['Valor', 'R$ 1.390.000'], ['Comissão deste negócio', 'R$ 69.500 prevista · 5%']])}
    <urbi-linha alinhar="centro" justificar="entre" quebrar>
      <urbi-linha alinhar="centro"><urbi-badge>Qualificado</urbi-badge><urbi-badge>Visitou</urbi-badge></urbi-linha>
      <urbi-linha alinhar="centro">
        <urbi-botao pequeno variante="secundario">Mudar etapa</urbi-botao>
        <urbi-botao pequeno variante="fantasma">Editar valores</urbi-botao>
      </urbi-linha>
    </urbi-linha>
    ${verTudo('Novo negócio')}
  </urbi-card>
  <urbi-card titulo="Negociação" icone="fa-solid fa-scale-balanced">
    ${pares([['Última oferta', 'R$ 1.390.000 · rodada 3'], ['A vez é de', 'Você · vence hoje, 18h'], ['Quem negocia', 'Negociador']])}
    ${verTudo('Abrir a negociação')}
  </urbi-card>
  <urbi-card titulo="Visitas" icone="fa-regular fa-calendar-check">
    ${lista(VISITAS.map((v) => linha({ inicio: icone('fa-regular fa-calendar'), titulo: v.quando, apoio: v.apoio, fim: html`<urbi-badge cor=${v.cor}>${v.selo}</urbi-badge>` })))}
  </urbi-card>
  <urbi-card titulo="Documentos" icone="fa-regular fa-folder-open">
    <urbi-prosa papel="secundario">3 de 5 recebidos.</urbi-prosa>
    ${lista(DOCUMENTOS.map((d) => linha({
      inicio: icone(d.recebido ? 'fa-solid fa-check' : 'fa-regular fa-file-lines'), titulo: d.nome, apoio: d.apoio,
      fim: d.recebido
        ? html`<urbi-badge cor="sucesso">Recebido</urbi-badge>`
        : html`<urbi-badge cor="alerta">Falta</urbi-badge><urbi-botao pequeno variante="secundario">Marcar recebido</urbi-botao>`,
    })))}
    ${verTudo('Acrescentar documento')}
  </urbi-card>
</urbi-hospedeiro>`;

// ---------------------------------------------------------------- Conversa
/** Data de exemplo relativa ao dia da captura, para o separador do feed dizer "Hoje" e "Ontem" em qualquer dia. */
const quando = (diasAtras, hora) => {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  const [h, m] = hora.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const AUTOR = { cliente: { autorId: 101, autorNome: ANA.nome }, voce: { autorId: 1, autorNome: CORRETOR.primeiro }, mensageiro: { autorId: 201, autorNome: 'Mensageiro', autorIcone: 'fa-solid fa-paper-plane' } };
const MENSAGENS = [
  { ...AUTOR.mensageiro, criadoEm: quando(2, '17:40'), texto: 'Oi, Ana! Confirmada a visita de sábado, às 10h, na casa do Jardim Botânico. Qualquer mudança, é só avisar por aqui.' },
  { ...AUTOR.cliente, criadoEm: quando(2, '17:52'), texto: 'Combinado! Meu marido vai junto desta vez.' },
  { ...AUTOR.voce, criadoEm: quando(1, '16:05'), texto: 'Ana, levei a sua proposta ao proprietário. Ele pede R$ 1.420.000 e deixa os armários planejados.' },
  { ...AUTOR.cliente, criadoEm: quando(1, '16:31'), texto: 'Vou conversar em casa e respondo amanhã cedo.' },
  { ...AUTOR.cliente, criadoEm: quando(0, '08:12'), texto: 'Bom dia! Pensamos bem e chegamos a R$ 1.390.000, à vista. É o nosso limite.' },
].map((m, i) => ({ id: i + 1, ...m }));

/**
 * A conversa: o aviso de canal, quem atende, as mensagens (`urbi-feed`: todas à esquerda, com o nome de quem falou,
 * porque aqui falam o cliente, você e os agentes) e o campo de escrever (`urbi-redator`), irmãos no slot da aba.
 */
const conversa = () => html`
  <urbi-hospedeiro slot="Conversa">
    <urbi-banner variante="info" icone="fa-brands fa-whatsapp">Sem WhatsApp conectado: o que você escreve abre no WhatsApp do seu celular e fica registrado aqui.</urbi-banner>
    <urbi-linha alinhar="centro" justificar="entre">
      <urbi-linha alinhar="centro">${seloAgente('Mensageiro')}<urbi-prosa papel="secundario" inline>atende esta conversa.</urbi-prosa></urbi-linha>
      <urbi-botao pequeno variante="secundario">Assumir</urbi-botao>
    </urbi-linha>
  </urbi-hospedeiro>
  <urbi-feed slot="Conversa" expandir separar-por-dia usuario-atual-id="1" somente-leitura .itens=${MENSAGENS}></urbi-feed>
  <urbi-hospedeiro slot="Conversa"><urbi-redator placeholder=${`Escreva como ${CORRETOR.primeiro}…`} enter-envia permitir-anexo></urbi-redator></urbi-hospedeiro>`;

// ---------------------------------------------------------------- Dados
const dados = () => html`<urbi-hospedeiro slot="Dados" expandir>
  <urbi-card titulo="Cadastro" icone="fa-regular fa-id-card">
    ${pares([['Nome', 'Ana Ribeiro'], ['WhatsApp', '(61) 99999-0101'], ['E-mail', 'ana.ribeiro@exemplo.com'], ['Origem', 'Anúncio no Instagram'], ['Papel', 'Compradora']])}
    ${verTudo('Editar o cadastro')}
  </urbi-card>
  <urbi-card titulo="O que procura" icone="fa-solid fa-magnifying-glass-location">
    ${pares([['Tipo', 'Casa'], ['Regiões', 'Jardim Botânico, Lago Sul'], ['Preço', 'até R$ 1.500.000'], ['Quartos', '4 ou mais'], ['Vagas', '2 ou mais'], ['Área', 'a partir de 250 m²']])}
    ${verTudo('Editar')}
  </urbi-card>
  <urbi-card titulo="Portal do cliente" icone="fa-solid fa-door-open">
    ${linha({ inicio: icone('fa-solid fa-link'), titulo: 'Link ativo até 20 de janeiro', apoio: 'Aberto pela última vez hoje, 08:10',
      fim: html`<urbi-botao pequeno variante="secundario">Copiar link</urbi-botao>${mais([{ rotulo: 'Liberar um item no portal', icone: 'fa-solid fa-plus' }, { rotulo: 'Revogar o link', icone: 'fa-solid fa-ban', perigo: true }], 'Mais ações do portal')}` })}
    <urbi-prosa papel="secao">O que falta do cliente</urbi-prosa>
    ${lista([
      linha({ inicio: icone('fa-regular fa-file-lines'), titulo: 'Enviar o comprovante de residência', apoio: 'Pedido em 18 de dezembro', fim: html`<urbi-badge cor="alerta">Falta</urbi-badge>` }),
      linha({ inicio: icone('fa-solid fa-check'), titulo: 'Enviar a carta de crédito do financiamento', apoio: 'Feito em 18 de dezembro', fim: html`<urbi-badge cor="sucesso">Feito</urbi-badge>` }),
    ])}
    ${verTudo('Pedir algo ao cliente')}
  </urbi-card>
  <urbi-card titulo="Privacidade" icone="fa-solid fa-user-shield">
    ${linha({ inicio: icone('fa-solid fa-check'), titulo: 'Aceitou receber mensagens', apoio: 'Em 2 de dezembro, pelo formulário do anúncio',
      fim: html`<urbi-botao pequeno variante="fantasma">Retirar o consentimento</urbi-botao>` })}
    <urbi-linha quebrar>
      <urbi-botao variante="secundario" icone="fa-solid fa-file-export">Exportar os dados</urbi-botao>
      <urbi-botao variante="perigo" icone="fa-solid fa-trash">Remover o cliente</urbi-botao>
    </urbi-linha>
  </urbi-card>
</urbi-hospedeiro>`;

export const telas = [
  { id: 'Cliente-atividade', titulo: 'Ficha do cliente · Atividade', grupo: 'Clientes', arquivo: 'cliente2.js', render: (ctx) => ficha('Atividade', atividade()) },
  { id: 'Cliente-imoveis', titulo: 'Ficha do cliente · Imóveis', grupo: 'Clientes', arquivo: 'cliente2.js', render: (ctx) => ficha('Imóveis', imoveis()) },
  { id: 'Cliente-negocio', titulo: 'Ficha do cliente · Negócio', grupo: 'Clientes', arquivo: 'cliente2.js', render: (ctx) => ficha('Negócio', negocio()) },
  { id: 'Cliente-conversa', titulo: 'Ficha do cliente · Conversa', grupo: 'Clientes', arquivo: 'cliente2.js', render: (ctx) => ficha('Conversa', conversa()) },
  { id: 'Cliente-dados', titulo: 'Ficha do cliente · Dados', grupo: 'Clientes', arquivo: 'cliente2.js', render: (ctx) => ficha('Dados', dados()) },
];
