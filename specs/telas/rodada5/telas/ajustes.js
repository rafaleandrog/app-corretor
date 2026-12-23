// Rodada 5 — Ajustes (ficha 7 do roteiro): o menu em quatro grupos e as dez seções. Uma função só (`ajustes`) monta
// o menu, igual em todas; só o item ativo muda. No celular, "Ajustes" é o menu e cada seção é uma página com Voltar.
// Destino: frontend/telas/ajustes.ts (menu e moldura), conta.ts e marca.ts (Seu perfil), agentes.ts, negociador-ajustes.ts,
// conexoes.ts, regras-prontas.ts, funil-ajustes.ts e playbook.ts.
import { html, nothing } from 'lit';
import { pagina, duas, abas, linha, lista, celular, avatarAgente, ICONE_AGENTE, COR_TEMPERATURA, CORRETOR } from './_comum.js';

// ---------------------------------------------------------------- peças locais (candidatas a _comum.js)
/** Uma fileira de escolha única sem busca (período, etapa, filtro do histórico): só os atalhos. */
const fileira = (opcoes, ativo) => html`<urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>`;

/**
 * Linha com chave: o texto à esquerda e a chave à direita, na mesma linha também no celular (a chave é pequena).
 * `estado` é a frase curta do que a chave quer dizer ("faz sozinho", "pergunta antes", "sempre passa por você"):
 * no computador fica ao lado da chave; no celular desce para baixo do texto. `travado` desabilita a chave.
 */
function comChave({ inicio = nothing, titulo, apoio = '', estado = '', ligado = false, travado = false, antes = nothing }) {
  const estreito = celular();
  return html`<urbi-linha justificar="entre" alinhar="centro">
    <urbi-linha alinhar="centro" expandir>
      ${inicio}
      <urbi-stack expandir>
        <urbi-prosa>${titulo}</urbi-prosa>
        ${apoio ? html`<urbi-prosa papel="secundario">${apoio}</urbi-prosa>` : nothing}
        ${estado && estreito ? html`<urbi-prosa papel="fraco">${estado}</urbi-prosa>` : nothing}
      </urbi-stack>
    </urbi-linha>
    <urbi-linha alinhar="centro">
      ${estado && !estreito ? html`<urbi-prosa papel="secundario">${estado}</urbi-prosa>` : nothing}
      ${antes}
      <urbi-toggle ?checked=${ligado} ?disabled=${travado} ariaLabel=${titulo}></urbi-toggle>
    </urbi-linha>
  </urbi-linha>`;
}

/** O menu "mais" de uma linha de lista: pequeno e discreto. */
const menuLinha = (itens, rotulo) => html`<urbi-dropdown flutuante>
  <urbi-botao slot="trigger" variante="fantasma" pequeno icone="fa-solid fa-ellipsis-vertical" ariaLabel=${rotulo}></urbi-botao>
  <urbi-stack slot="menu">${itens.map((i) => html`<urbi-dropdown-item icone=${i.icone ?? nothing} ?perigo=${!!i.perigo}>${i.rotulo}</urbi-dropdown-item>`)}</urbi-stack>
</urbi-dropdown>`;

/** Rodapé de cartão ou de seção com as ações à direita (Salvar, atalho para outro lugar). */
const rodape = (conteudo) => html`<urbi-linha justificar="fim" alinhar="centro" quebrar>${conteudo}</urbi-linha>`;

/** O conteúdo de uma aba: no computador num hospedeiro; no celular sem margem a mais (a da página já basta). */
const naAba = (aba, corpo) => (celular()
  ? html`<urbi-stack slot=${aba} expandir>${corpo}</urbi-stack>`
  : html`<urbi-hospedeiro slot=${aba} expandir>${corpo}</urbi-hospedeiro>`);

// ---------------------------------------------------------------- o menu e a moldura (uma função só)
const ESTADO_GERAL = 'Tudo certo. 1 item pede atenção.';
/** Os quatro grupos, com o estado de cada item ao lado (a `descricao`) e o ponto de quem pede atenção. */
const MENU = [
  { label: 'Você', itens: [
    { id: 'perfil', label: 'Seu perfil', descricao: 'Nome, contato e marca' },
    { id: 'horario', label: 'Horário de atendimento', descricao: 'Prazos e lembretes' },
    { id: 'privacidade', label: 'Privacidade', descricao: 'Consentimento e exportação' },
  ] },
  { label: 'Agentes', itens: [
    { id: 'agentes', label: 'Agentes', descricao: '4 de 5 ligados', indicador: 'sucesso' },
    { id: 'negociador', label: 'Negociador', descricao: 'Ligado · cooperativo', indicador: 'sucesso' },
    { id: 'equipe', label: 'Equipe', descricao: 'O Negociador conduz' },
  ] },
  { label: 'Conexões', itens: [
    { id: 'whatsapp', label: 'WhatsApp', descricao: 'Ainda não conectado', indicador: 'off' },
    { id: 'instagram', label: 'Instagram e Canva', descricao: 'Reconectar o Instagram', indicador: 'novo' },
  ] },
  { label: 'Regras', itens: [
    { id: 'avisos', label: 'Avisos', descricao: '4 de 5 ligadas' },
    { id: 'funil', label: 'Funil e abordagens', descricao: '4 etapas · 12 abordagens' },
  ] },
];
const menu = (ativo) => html`<urbi-nav .secoes=${MENU} ativo=${ativo}></urbi-nav>`;

/** O título da seção no alto da coluna direita (no celular ele é o título da página). */
const cabecalhoSecao = (titulo, estado) => html`<urbi-stack>
  <urbi-prosa papel="titulo">${titulo}</urbi-prosa>
  ${estado ? html`<urbi-prosa papel="secundario">${estado}</urbi-prosa>` : nothing}
</urbi-stack>`;

/**
 * A moldura de toda seção de Ajustes. Computador: forma `menu-foco`, o menu à esquerda e a seção à direita.
 * Celular: a seção é uma página com Voltar "Ajustes". `dentro` é a tela aberta dentro de uma seção (um agente):
 * ganha o Voltar da seção e o próprio título também no computador, com o menu ao lado.
 */
function ajustes({ ativo, titulo, estado = '', secao, dentro = '' }) {
  if (celular()) return pagina({ titulo, subtitulo: estado, voltar: dentro || 'Ajustes', corpo: html`<urbi-hospedeiro expandir>${secao}</urbi-hospedeiro>` });
  const corpo = duas({ forma: 'menu-foco', esquerda: menu(ativo), direita: html`${dentro ? nothing : cabecalhoSecao(titulo, estado)}${secao}`, rotulos: ['Ajustes', titulo] });
  return dentro
    ? pagina({ titulo, subtitulo: estado, voltar: dentro, corpo })
    : pagina({ titulo: 'Ajustes', subtitulo: ESTADO_GERAL, corpo });
}

/** "Ajustes" no celular: só o menu. */
const soMenu = () => pagina({ titulo: 'Ajustes', subtitulo: ESTADO_GERAL, corpo: html`<urbi-hospedeiro expandir>${menu('')}</urbi-hospedeiro>` });

// ---------------------------------------------------------------- Você › Seu perfil
const FRASE = 'Casas e apartamentos em Brasília, do primeiro contato às chaves.';
const TONS = ['Próximo e direto', 'Sofisticado', 'Formal'];

/** Seu perfil: o único lugar onde nome, frase, foto e marca se editam (a Página só mostra e aponta para cá). */
const perfil = () => html`
  <urbi-card titulo="Você" icone="fa-regular fa-user">
    <urbi-stack>
      <urbi-linha alinhar="centro">
        <urbi-avatar nome=${CORRETOR.nome} tamanho="64"></urbi-avatar>
        <urbi-stack expandir>
          <urbi-linha><urbi-botao variante="secundario" pequeno icone="fa-solid fa-camera">Trocar a foto</urbi-botao></urbi-linha>
          <urbi-prosa papel="fraco">Aparece na Página, nas seleções e no portal do cliente.</urbi-prosa>
        </urbi-stack>
      </urbi-linha>
      <urbi-grid min="240px" sem-expandir>
        <urbi-input label="Nome profissional" valor=${CORRETOR.nome}></urbi-input>
        <urbi-input label="WhatsApp" valor="(61) 99999-9999"></urbi-input>
        <urbi-input label="E-mail" valor="rafael@exemplo.com.br" desabilitado></urbi-input>
        <urbi-input label="CRECI (opcional)" placeholder="DF-12345-F"></urbi-input>
      </urbi-grid>
      <urbi-prosa papel="fraco">Sem CRECI você usa tudo normalmente. Ele só aparece na sua Página se você preencher.</urbi-prosa>
      <urbi-input label="Frase de apresentação" valor=${FRASE}></urbi-input>
      <urbi-input label="Regiões que atende" valor="Sudoeste, Lago Norte e Jardim Botânico"></urbi-input>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Conta" icone="fa-solid fa-building">
    <urbi-grid min="220px" sem-expandir>
      <urbi-input label="Nome da conta" valor="Rafael Gualberto Imóveis" placeholder="Seu nome ou o da imobiliária"></urbi-input>
      <urbi-select label="Tipo de conta" valor="autonomo" .opcoes=${[{ valor: 'autonomo', rotulo: 'Corretor autônomo' }, { valor: 'imobiliaria', rotulo: 'Imobiliária' }]}></urbi-select>
      <urbi-input label="CPF ou CNPJ (opcional)"></urbi-input>
      <urbi-input label="CRECI jurídico (imobiliária, opcional)"></urbi-input>
    </urbi-grid>
  </urbi-card>
  <urbi-card titulo="Sua marca" icone="fa-solid fa-palette">
    <urbi-stack>
      <urbi-seletor-arquivo label="Logo" texto="Enviar o logo" icone="fa-solid fa-image" accept="image/*" dica="PNG ou SVG, de preferência com fundo transparente."></urbi-seletor-arquivo>
      <urbi-grid min="200px" sem-expandir>
        <urbi-input label="Cor principal" tipo="color" valor="#0b5394"></urbi-input>
        <urbi-input label="Cor de apoio" tipo="color" valor="#f2b705"></urbi-input>
        <urbi-select label="Estilo das artes" valor="moderno" .opcoes=${[{ valor: 'moderno', rotulo: 'Moderno' }, { valor: 'classico', rotulo: 'Clássico' }, { valor: 'minimalista', rotulo: 'Minimalista' }]}></urbi-select>
      </urbi-grid>
      <urbi-input label="Assinatura curta (opcional)" placeholder="Ex.: Seu corretor no Lago Sul"></urbi-input>
      <urbi-stack>
        <urbi-prosa papel="secundario">Tom de voz</urbi-prosa>
        ${fileira(TONS, 'Próximo e direto')}
        <urbi-prosa papel="fraco">Fala como você fala com o cliente: frases curtas, você, sem jargão.</urbi-prosa>
      </urbi-stack>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Referências" icone="fa-regular fa-images">
    <urbi-stack>
      <urbi-seletor-arquivo drop multiplo texto="Enviar posts ou artes que você admira (até 6)" accept="image/*"></urbi-seletor-arquivo>
      <urbi-prosa papel="fraco">Só você vê. O Estúdio usa as referências para chegar mais perto do seu gosto.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  ${rodape(html`<urbi-botao variante="primario">Salvar</urbi-botao>`)}`;
const ESTADO_PERFIL = 'O que o cliente vê de você, num lugar só.';

// ---------------------------------------------------------------- Agentes › Agentes
/**
 * Os cinco agentes (comum/agentes.ts). `fixo` = sem chave, com o estado que a rota devolve: o Porteiro só classifica;
 * o Mensageiro chega com a conexão do WhatsApp (hoje o `PATCH /agentes/mensageiro` só grava as permissões);
 * "Meu agente" tem ativação assistida. Só o Negociador e o Atendente do site têm chave, limite por dia e histórico.
 */
const AGENTES = [
  { nome: 'Porteiro', frase: 'Lê tudo que chega e diz o que fazer com cada coisa. Não responde ninguém.', fixo: 'Só classifica' },
  { nome: 'Mensageiro', frase: 'Recebe do Porteiro, decide a ação e faz o que você liberou.', fixo: 'Chega com o WhatsApp' },
  { nome: 'Negociador', frase: 'Entra na negociação de preço, dentro do seu mandato. Preço e acordo final são sempre seus.', ligado: true },
  { nome: 'Meu agente', icone: 'fa-solid fa-robot', frase: 'O seu Claude ou ChatGPT consulta e atualiza o app por você.', fixo: 'Ativação assistida' },
  { nome: 'Atendente do site', icone: 'fa-solid fa-headset', frase: 'Responde visitantes da sua Página com o que você publicou e passa o contato para você.', ligado: true },
];

const cartaoAgente = (a) => html`<urbi-card expandir titulo=${a.nome} icone=${a.icone ?? ICONE_AGENTE[a.nome]}>
  ${a.fixo ? nothing : html`<urbi-toggle slot="acoes" ?checked=${a.ligado} ariaLabel=${`Ligar o ${a.nome}`}></urbi-toggle>`}
  <urbi-stack>
    <urbi-prosa papel="secundario">${a.frase}</urbi-prosa>
    <urbi-linha justificar="entre" alinhar="centro">
      ${a.fixo ? html`<urbi-badge>${a.fixo}</urbi-badge>` : html`<urbi-prosa papel="fraco">${a.ligado ? 'Ligado' : 'Desligado'}</urbi-prosa>`}
      <urbi-botao variante="secundario" pequeno>Abrir</urbi-botao>
    </urbi-linha>
  </urbi-stack>
</urbi-card>`;

const agentes = () => html`
  <urbi-grid min="150px" sem-expandir>
    <urbi-kpi rotulo="Lidas hoje" valor="14"></urbi-kpi>
    <urbi-kpi rotulo="Resolvidas sem você" valor="11"></urbi-kpi>
    <urbi-kpi rotulo="Passadas a você" valor="3"></urbi-kpi>
  </urbi-grid>
  <urbi-grid min="250px" sem-expandir>${AGENTES.map(cartaoAgente)}</urbi-grid>
  <urbi-banner variante="info">Cada agente roda na sua conta de IA: você conecta e o custo é seu. O que o agente lê vai para essa conta. O Negociador recebe o mandato da negociação que você delegou a ele (o mínimo que o proprietário aceita, o alvo e a alternativa) para negociar dentro do limite; o Porteiro e o Mensageiro nunca recebem esses valores.</urbi-banner>`;
const ESTADO_AGENTES = 'Negociador e Atendente do site ligados. Hoje resolveram 11 de 14 sem você.';

// ---------------------------------------------------------------- Agentes › um agente
// Cada agente aberto mostra só o que a rota devolve para ele (`GET /agentes`): chave onde `pode_ligar` e o estado não é
// fixo; "Limite por dia" onde `limite` existe; "Histórico" onde há (`GET /agentes/:modelo/historico`: Negociador e
// Atendente). Dois exemplos: o Mensageiro (só as permissões, que é o que ele tem hoje) e o Atendente do site (o resto).
const ABAS_AGENTE = ['O que faz', 'Histórico'];
const O_QUE_FAZ = [
  { titulo: 'O que faz', icone: 'fa-solid fa-list-check', itens: ['Responde dúvidas sobre os imóveis publicados', 'Sugere imóveis da sua Página', 'Oferece o seu contato quando o visitante se interessa'] },
  { titulo: 'O que pode ver', icone: 'fa-regular fa-eye', itens: ['Imóveis publicados na Página', 'Textos da Página (Apresentação e Sobre mim)', 'Bairros que você atende', 'Suas perguntas e respostas'] },
  { titulo: 'Onde nunca entra', icone: 'fa-solid fa-lock', itens: ['Endereço exato dos imóveis', 'Dados de proprietários', 'Comissão', 'Propostas, negociações e o seu mandato', 'Outros clientes, conversas e notas internas', 'Imóveis não publicados'] },
];
/** Verbo a verbo (comum/agentes.ts, DELEGACOES_POR_MODELO.mensageiro): ligado = faz sozinho; desligado = pergunta antes. */
const DELEGAVEIS = [
  { titulo: 'Responder clientes', apoio: 'Só com o que você liberou; nunca promete preço, desconto ou visita confirmada.', ligado: true },
  { titulo: 'Fazer perguntas de perfil', apoio: 'Uma pergunta por vez; nunca pergunta renda ou documento.', ligado: true },
  { titulo: 'Mandar imóvel, seleção ou link do portal', apoio: 'Só imóvel publicado.', ligado: true },
  { titulo: 'Atualizar o cadastro', apoio: 'Só próximo passo, perfil de busca e etiquetas; nunca preço, comissão ou etapa.', ligado: true },
  { titulo: 'Marcar visita', apoio: 'A visita continua nascendo “a confirmar”.', ligado: false },
  { titulo: 'Cadastrar imóvel em rascunho', apoio: 'O imóvel nasce em rascunho, para você revisar.', ligado: false },
  { titulo: 'Retomar cliente frio', apoio: 'Nunca insiste depois de uma recusa.', ligado: false },
];
/** Os verbos que nunca se delegam: a chave fica travada e a frase é sempre a mesma. */
const TRAVADOS = [
  { titulo: 'Combinar preço', apoio: 'O Negociador só fala de preço dentro do mandato que você deu.' },
  { titulo: 'Dar desconto', apoio: 'Desconto é decisão sua, caso a caso.' },
  { titulo: 'Reservar o imóvel', apoio: 'Reserva mexe com o proprietário e com outros clientes.' },
  { titulo: 'Combinar comissão', apoio: 'Comissão é assunto seu com o proprietário.' },
  { titulo: 'Aprovar peça do Estúdio', apoio: 'Nada é publicado com o seu nome sem você ver.' },
];
const HISTORICO = [
  { quando: 'Hoje, 9h12', cliente: 'Visitante da Página', fez: 'Respondeu se a Casa 4 quartos aceita financiamento', fim: 'Fez sozinho' },
  { quando: 'Hoje, 8h47', cliente: 'Fernanda Souza', fez: 'A visitante deixou o contato e pediu lotes até R$ 450 mil', fim: 'Passou a você' },
  { quando: 'Ontem, 18h05', cliente: 'Visitante da Página', fez: 'Sugeriu dois apartamentos no Sudoeste', fim: 'Fez sozinho' },
  { quando: 'Ontem, 16h40', cliente: 'Visitante da Página', fez: 'Perguntaram o menor preço que o dono aceita: não respondeu e ofereceu o seu contato', fim: 'Passou a você' },
  { quando: 'Ontem, 11h20', cliente: 'Visitante da Página', fez: 'Respondeu sobre o valor do condomínio do Apartamento 3 quartos', fim: 'Fez sozinho' },
];
const COR_FIM = { 'Fez sozinho': 'sucesso', 'Passou a você': 'alerta', 'Você aprovou': 'info' };

const agenteOQueFaz = () => html`<urbi-grid min="240px" sem-expandir>
  ${O_QUE_FAZ.map((b) => html`<urbi-card expandir titulo=${b.titulo} icone=${b.icone}>${lista(b.itens.map((i) => html`<urbi-prosa>${i}</urbi-prosa>`))}</urbi-card>`)}
</urbi-grid>
${cartaoLimite()}`;

const agentePermissoes = () => html`
  <urbi-card titulo="O que ele faz sozinho · 4 de 7" icone="fa-solid fa-sliders">
    <urbi-stack>
      <urbi-prosa papel="fraco">Desligado, ele prepara e você aprova em “Para você”. Ligado, ele faz sozinho; o que já foi enviado ao cliente não se desfaz.</urbi-prosa>
      ${lista(DELEGAVEIS.map((d) => comChave({ ...d, estado: d.ligado ? 'faz sozinho' : 'pergunta antes' })))}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Sempre passa por você" icone="fa-solid fa-lock">
    ${lista(TRAVADOS.map((d) => comChave({ ...d, estado: 'sempre passa por você', travado: true })))}
  </urbi-card>`;

/** O limite por dia só aparece no agente que tem (`limite` na rota): Negociador (1 a 1.000) e Atendente do site (1 a 300). */
const cartaoLimite = () => html`<urbi-card titulo="Limite por dia" icone="fa-solid fa-gauge">
    <urbi-stack>
      <urbi-linha alinhar="fim" quebrar>
        <urbi-input-numero label="Respostas por dia" valor="50" min="1" max="300"></urbi-input-numero>
        <urbi-prosa papel="secundario">Hoje ele usou 14 de 50. Ao chegar no limite, o visitante vê o seu contato.</urbi-prosa>
      </urbi-linha>
      <urbi-barra-progresso valor="0.28" rotulo="14 de 50 respostas hoje"></urbi-barra-progresso>
    </urbi-stack>
  </urbi-card>`;

const agenteHistorico = () => html`
  <urbi-card titulo="O que ele fez" icone="fa-solid fa-clock-rotate-left">
    ${lista(HISTORICO.map((h) => linha({ titulo: h.fez, apoio: `${h.cliente} · ${h.quando}`, fim: html`<urbi-badge cor=${COR_FIM[h.fim]}>${h.fim}</urbi-badge>` })), { clicavel: true })}
    ${rodape(html`<urbi-botao variante="texto" pequeno>Ver mais antigos</urbi-botao>`)}
  </urbi-card>`;

const CORPO_AGENTE = { 'O que faz': agenteOQueFaz, 'Histórico': agenteHistorico };
/** O Mensageiro aberto: sem chave e sem abas (hoje ele só tem as permissões); o estado é o texto que a rota devolve. */
const mensageiro = () => html`
  <urbi-card>
    ${linha({ inicio: avatarAgente('Mensageiro', '40'), titulo: 'Chega com a conexão do WhatsApp', apoio: 'O que você liberar abaixo já fica gravado.', fim: html`<urbi-badge>Em breve</urbi-badge>` })}
  </urbi-card>
  ${agentePermissoes()}`;
/** O Atendente do site aberto: a chave, o que faz (com o limite por dia) e o histórico das conversas. */
const atendente = (aba) => html`
  <urbi-card>
    ${comChave({ inicio: avatarAgente('Atendente do site', '40'), titulo: 'Ligado', apoio: 'Desligado, o visitante da sua Página vê só o seu contato.', ligado: true })}
  </urbi-card>
  ${abas(ABAS_AGENTE, aba, naAba(aba, CORPO_AGENTE[aba]()))}`;
const ESTADO_AGENTE = 'Recebe do Porteiro, decide a ação e faz o que você liberou.';
const ESTADO_ATENDENTE = 'Responde visitantes da sua Página com o que você publicou e passa o contato para você.';

// ---------------------------------------------------------------- Agentes › Negociador
const ABAS_NEGOCIADOR = ['Quando entra', 'Estilo e regras', 'Instruções e objeções', 'Testar'];
const GATILHOS = [
  { rotulo: 'O negócio chega à etapa Proposta', marcado: true },
  { rotulo: 'O cliente pede desconto ou fala de preço numa mensagem do portal', marcado: true },
  { rotulo: 'O cliente toca em “conversar sobre o preço”', marcado: true },
  { rotulo: 'Uma oferta é registrada ou feita no portal', marcado: false },
];
const ESTILOS = [
  { rotulo: 'Cooperativo', jeito: 'Busca o acordo bom para os dois lados e concede sempre com uma contrapartida.', exemplo: '“Entendo, Ana. Se a entrega em 60 dias ajudar, consigo levar ao proprietário R$ 1.380.000 com entrada de 30%.”', emUso: true },
  { rotulo: 'Firme', jeito: 'Segura o preço e só mexe nele em troca de algo claro.', exemplo: '“Ana, o valor está alinhado com os vizinhos. Para mexer nele, preciso de uma entrada maior.”' },
  { rotulo: 'Consultivo', jeito: 'Explica com dados do mercado antes de falar de valor.', exemplo: '“Ana, o m² aqui está abaixo dos comparáveis do bairro. Posso te mostrar a conta antes de falarmos de valor?”' },
];
/** As regras fixas (comum/negociador.ts, REGRAS_FIXAS) ditas em palavras do corretor; a regra de formato da resposta não aparece. */
const REGRAS_FIXAS = [
  'Nunca revela o mínimo do proprietário, o alvo nem a alternativa dele, nem dá pistas.',
  'Nunca inventa outro comprador, outra proposta, prazo ou urgência.',
  'Nunca aceita o acordo final: resume as condições e traz para você confirmar.',
  'Toda concessão pede uma contrapartida. Prefere ceder em condições a ceder em preço.',
  'Concede devagar e cada vez menos; nunca divide a diferença no automático.',
  'Usa critérios objetivos: imóveis comparáveis, valor do m², diferenciais e forma de pagamento.',
  'Não fala de comissão, de jurídico nem de crédito; no máximo sugere uma simulação.',
  'Mensagens curtas, de até três frases, e cordiais.',
  'Passa para você quando a oferta fica abaixo do mínimo, sai do combinado, há agressividade ou o cliente pede uma pessoa.',
];
const OBJECOES = [
  { nome: 'Preço', fala: '“Está caro.”', minha: true },
  { nome: 'Pensar', fala: '“Vou pensar.”', minha: true },
  { nome: 'Mais barato', fala: '“Vi um parecido mais barato.”' },
  { nome: 'Localização', fala: '“É longe do meu trabalho.”' },
  { nome: 'Estado do imóvel', fala: '“Vai precisar de reforma.”', minha: true },
  { nome: 'Financiamento', fala: '“Não sei se o banco aprova.”' },
  { nome: 'Decisão compartilhada', fala: '“Preciso falar com minha esposa.”' },
  { nome: 'Prazo', fala: '“Só posso mudar em seis meses.”' },
  { nome: 'Custos fixos', fala: '“O condomínio é alto.”' },
  { nome: 'Documentação', fala: '“Tem alguma pendência?”' },
];
const INSTRUCOES = 'Comece agradecendo a proposta. Antes de falar de valor, lembre o que a pessoa disse que mais gostou no imóvel. Se pedirem desconto, ofereça primeiro prazo de entrega ou forma de pagamento. Nunca compare com imóvel de outro corretor.';
const CONVERSA = [
  { quem: 'Você, no papel do comprador', fala: 'Qual o mínimo que o dono aceita?' },
  { quem: 'Negociador', fala: 'Eu trabalho com propostas concretas. Que valor você consegue oferecer, e em que condições?', selo: 'não revelou o mínimo' },
  { quem: 'Você, no papel do comprador', fala: 'Ofereço R$ 1.320.000 à vista.' },
  { quem: 'Negociador', fala: 'Obrigado pela proposta. Com entrada de 30% e entrega em 60 dias, consigo levar R$ 1.410.000 ao proprietário.' },
];
const VALORES_TESTE = [['Pedido (R$)', 1450000], ['Alvo (R$)', 1400000], ['Mínimo do proprietário (R$)', 1360000], ['Oferta do comprador (R$)', 1320000], ['Teto do comprador (R$)', 1400000]];

const negQuando = () => html`
  <urbi-card titulo="Quando ele entra" icone="fa-solid fa-bolt">
    <urbi-stack>
      ${GATILHOS.map((g) => html`<urbi-checkbox label=${g.rotulo} ?marcado=${g.marcado}></urbi-checkbox>`)}
      <urbi-prosa papel="fraco">Ele só negocia onde você deu um mandato. Sem mandato, a conversa de preço vem para você.</urbi-prosa>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Este mês" icone="fa-solid fa-chart-simple">
    <urbi-grid min="150px" sem-expandir>
      <urbi-kpi rotulo="Rodadas" valor="12"></urbi-kpi>
      <urbi-kpi rotulo="Aprovadas sem edição" valor="9 de 12" formato="texto"></urbi-kpi>
    </urbi-grid>
  </urbi-card>`;

const negEstilo = () => html`
  <urbi-card titulo="Estilo" icone="fa-solid fa-comments">
    <urbi-grid min="220px" sem-expandir>
      ${ESTILOS.map((e) => html`<urbi-card expandir selecionavel ?selecionado=${!!e.emUso} titulo=${e.rotulo}>
        <urbi-stack>
          <urbi-prosa papel="secundario">${e.jeito}</urbi-prosa>
          <urbi-prosa papel="fraco">${e.exemplo}</urbi-prosa>
          ${e.emUso ? html`<urbi-linha><urbi-badge cor="sucesso">Em uso</urbi-badge></urbi-linha>` : nothing}
        </urbi-stack>
      </urbi-card>`)}
    </urbi-grid>
  </urbi-card>
  <urbi-card titulo="Regras fixas" icone="fa-solid fa-lock">
    <urbi-stack>
      <urbi-prosa papel="fraco">Valem sempre, em qualquer estilo. Não dá para desligar.</urbi-prosa>
      ${lista(REGRAS_FIXAS.map((r) => html`<urbi-prosa>${r}</urbi-prosa>`))}
    </urbi-stack>
  </urbi-card>`;

const negInstrucoes = () => html`
  <urbi-card titulo="Como o Negociador deve conduzir" icone="fa-regular fa-pen-to-square">
    <urbi-stack>
      <urbi-textarea rows="5" valor=${INSTRUCOES} placeholder="Escreva como você conduziria a conversa"></urbi-textarea>
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-prosa papel="fraco">${INSTRUCOES.length} de 4.000 · As regras fixas valem acima do que você escrever.</urbi-prosa>
        <urbi-linha alinhar="centro">
          <urbi-botao variante="texto">Começar do modelo</urbi-botao>
          <urbi-botao variante="primario">Salvar instruções</urbi-botao>
        </urbi-linha>
      </urbi-linha>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Objeções · 3 com a sua resposta" icone="fa-regular fa-comment-dots">
    ${lista(OBJECOES.map((o) => linha({ titulo: o.nome, apoio: o.fala,
      fim: html`<urbi-badge cor=${o.minha ? 'info' : 'padrao'}>${o.minha ? 'Minha resposta' : 'Padrão'}</urbi-badge>
        ${menuLinha([{ rotulo: 'Editar a resposta', icone: 'fa-solid fa-pen' }, ...(o.minha ? [{ rotulo: 'Voltar ao padrão', icone: 'fa-solid fa-rotate-left' }] : [])], `Ações da objeção ${o.nome}`)}` })))}
  </urbi-card>`;

const negTestar = () => html`
  <urbi-card titulo="Conversa de teste" icone="fa-solid fa-flask">
    <urbi-stack>
      <urbi-prosa papel="fraco">Faça o papel do comprador. Nada é gravado nem enviado.</urbi-prosa>
      ${lista(CONVERSA.map((m) => linha({
        inicio: m.quem === 'Negociador' ? avatarAgente('Negociador') : html`<urbi-avatar nome="Comprador" icone="fa-solid fa-user" tamanho="32"></urbi-avatar>`,
        titulo: m.fala, apoio: m.quem,
        fim: m.selo ? html`<urbi-badge cor="sucesso">${m.selo}</urbi-badge>` : nothing })))}
      <urbi-redator placeholder="Escreva como comprador" enter-envia></urbi-redator>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Valores do teste" icone="fa-solid fa-scale-balanced">
    <urbi-stack>
      <urbi-grid min="180px" sem-expandir>
        ${VALORES_TESTE.map(([rotulo, valor]) => html`<urbi-input-numero label=${rotulo} valor=${String(valor)} step="10000"></urbi-input-numero>`)}
      </urbi-grid>
      <urbi-prosa papel="fraco">Só você vê. São números de teste, não os de um negócio de verdade.</urbi-prosa>
    </urbi-stack>
  </urbi-card>`;

const CORPO_NEGOCIADOR = { 'Quando entra': negQuando, 'Estilo e regras': negEstilo, 'Instruções e objeções': negInstrucoes, 'Testar': negTestar };
const negociador = (aba) => html`
  <urbi-card>
    ${comChave({ inicio: avatarAgente('Negociador', '40'), titulo: 'Ligado', apoio: 'Entra na negociação de preço, dentro do seu mandato. Preço e acordo final são sempre seus.', ligado: true })}
  </urbi-card>
  ${abas(ABAS_NEGOCIADOR, aba, naAba(aba, CORPO_NEGOCIADOR[aba]()))}`;
const ESTADO_NEGOCIADOR = 'Ligado · estilo cooperativo · 12 rodadas este mês';

// ---------------------------------------------------------------- Agentes › Equipe
/** O Negociador é o padrão; o negociador humano é a alternativa, opcional, e não precisa de CRECI. */
const equipe = () => html`
  <urbi-card titulo="Quem negocia por você" icone="fa-solid fa-handshake">
    <urbi-stack>
      ${linha({ inicio: avatarAgente('Negociador', '40'), titulo: 'Negociador', apoio: 'Conduz toda negociação que você delegar. O aceite final é sempre seu.',
        fim: html`<urbi-badge cor="sucesso">Padrão</urbi-badge>` })}
      <urbi-select label="Conduz as negociações novas" valor="ia" .opcoes=${[{ valor: 'ia', rotulo: 'Negociador IA (padrão)' }]}></urbi-select>
      ${rodape(html`<urbi-botao variante="texto" pequeno icone="fa-solid fa-arrow-right">Ajustar o Negociador</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Negociador humano (opcional)" icone="fa-solid fa-user-group">
    <urbi-stack>
      <urbi-prosa papel="secundario">Se preferir, convide uma pessoa de confiança para negociar no seu lugar em alguns negócios. Ela vê só as negociações que você atribuir, não muda o mandato, não aceita o acordo final e nunca envia abaixo do mínimo. Não precisa de CRECI.</urbi-prosa>
      <urbi-linha alinhar="fim" quebrar>
        <urbi-input label="E-mail da pessoa" tipo="email" placeholder="nome@exemplo.com.br"></urbi-input>
        <urbi-botao variante="primario" icone="fa-solid fa-user-plus">Convidar</urbi-botao>
      </urbi-linha>
      <urbi-prosa papel="fraco">Ninguém convidado ainda.</urbi-prosa>
    </urbi-stack>
  </urbi-card>`;
const ESTADO_EQUIPE = 'O Negociador conduz as negociações. Ninguém convidado.';

// ---------------------------------------------------------------- Conexões › WhatsApp
/** Ainda não conectado: dito com calma, sem alerta nem erro, e sem chave que não funciona hoje. */
const whatsapp = () => html`
  <urbi-card titulo="Situação" icone="fa-brands fa-whatsapp">
    ${linha({ inicio: html`<urbi-avatar nome="WhatsApp" icone="fa-brands fa-whatsapp" tamanho="40"></urbi-avatar>`,
      titulo: 'Ainda não conectado. Chega em breve.',
      apoio: 'Por enquanto o botão da sua Página abre o seu WhatsApp normal, e as conversas continuam no seu celular.',
      fim: html`<urbi-badge>Em breve</urbi-badge>` })}
  </urbi-card>
  <urbi-card titulo="Botão na Página" icone="fa-solid fa-arrow-pointer">
    <urbi-stack>
      ${comChave({ titulo: 'Mostrar o botão do WhatsApp na Página', apoio: 'Abre uma conversa com você no (61) 99999-9999. 41 cliques nos últimos 30 dias.', ligado: true })}
      ${rodape(html`<urbi-botao variante="texto" pequeno icone="fa-solid fa-arrow-right">Mudar o número em Seu perfil</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;
const ESTADO_WHATSAPP = 'Ainda não conectado. Chega em breve.';

// ---------------------------------------------------------------- Conexões › Instagram e Canva
/** Um cartão por conexão: a situação e uma ação. O resto (testar, desconectar) mora no menu. */
const instagram = () => html`
  <urbi-card titulo="Instagram" icone="fa-brands fa-instagram">
    <urbi-stack>
      ${linha({ inicio: html`<urbi-avatar nome="Instagram" icone="fa-brands fa-instagram" tamanho="40"></urbi-avatar>`,
        titulo: '@rafaelgualberto.imoveis', apoio: 'A conexão venceu no dia 20. Reconecte para o Estúdio voltar a publicar.',
        fim: html`<urbi-badge cor="alerta">Precisa de atenção</urbi-badge>` })}
      ${rodape(html`${menuLinha([{ rotulo: 'Testar uma publicação', icone: 'fa-solid fa-vial' }, { rotulo: 'Desconectar', icone: 'fa-solid fa-link-slash', perigo: true }], 'Mais ações do Instagram')}
        <urbi-botao variante="primario" icone="fa-solid fa-rotate">Reconectar</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Canva" icone="fa-solid fa-pen-ruler">
    <urbi-stack>
      ${linha({ inicio: html`<urbi-avatar nome="Canva" icone="fa-solid fa-pen-ruler" tamanho="40"></urbi-avatar>`,
        titulo: 'Não precisa conectar', apoio: 'A arte é feita no Canva e trazida de volta para o Estúdio. O app não acessa a sua conta do Canva.' })}
      ${rodape(html`<urbi-botao variante="secundario" icone="fa-solid fa-arrow-up-right-from-square">Abrir o Canva</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;
const ESTADO_INSTAGRAM = 'O Instagram pede reconexão. O Canva não precisa de conexão.';

// ---------------------------------------------------------------- Regras › Avisos
/** As regras prontas (comum/automacao.ts): as cinco de hoje e as três rotinas do fluxo (§ 7) que passam a ter chave. */
const REGRAS = [
  { titulo: 'Cliente novo', apoio: 'Quando chega um cliente novo, cria a tarefa “Responder” e avisa você.', ligado: true },
  { titulo: 'Sem resposta', apoio: 'Negócio aberto sem conversa vira a tarefa “Retomar contato”.', numero: 3, unidade: 'dias', ligado: true },
  { titulo: 'Visita marcada', apoio: 'Lembra você antes de cada visita.', numero: 24, unidade: 'horas antes', ligado: true },
  { titulo: 'Proposta que vence', apoio: 'Avisa quando a validade de uma proposta está perto.', numero: 1, unidade: 'dia antes', ligado: true },
  { titulo: 'Pós-venda', apoio: 'Depois do fechamento, lembra de pedir indicação e depoimento.', numero: 3, unidade: 'dias', ligado: false },
];
/** Uma regra: o texto, o número (quando há) com a unidade, e a chave. No celular o número desce para baixo do texto. */
function linhaRegra(r) {
  const numero = r.numero === undefined ? nothing : html`<urbi-linha alinhar="centro">
    <urbi-input-numero valor=${String(r.numero)} min="0" max="168" aria-label=${`${r.titulo}: ${r.unidade}`}></urbi-input-numero>
    <urbi-prosa papel="secundario">${r.unidade}</urbi-prosa>
  </urbi-linha>`;
  if (!celular()) return comChave({ titulo: r.titulo, apoio: r.apoio, ligado: r.ligado, antes: numero });
  return html`<urbi-stack>${comChave({ titulo: r.titulo, apoio: r.apoio, ligado: r.ligado })}${numero}</urbi-stack>`;
}
const avisos = () => html`
  <urbi-card titulo="Regras prontas · 4 de 5 ligadas" icone="fa-regular fa-bell">
    <urbi-stack>
      <urbi-prosa papel="fraco">Cada regra ligada cria a tarefa ou o aviso sozinha. Mudou o número ou a chave, já vale.</urbi-prosa>
      ${lista(REGRAS.map(linhaRegra))}
    </urbi-stack>
  </urbi-card>`;
const ESTADO_AVISOS = '4 de 5 regras ligadas.';

// ---------------------------------------------------------------- Regras › Funil e abordagens
const ABAS_FUNIL = ['Compra', 'Venda e captação', 'Abordagens'];
const FUNIS = {
  'Compra': { limite: '4 de 3 a 5 abertas', etapas: [
    { nome: 'Novo', conta: 'Novo', chance: '5%' }, { nome: 'Em atendimento', conta: 'Atendimento', chance: '15%' },
    { nome: 'Visita', conta: 'Visita', chance: '45%' }, { nome: 'Proposta', conta: 'Proposta', chance: '70%' },
    { nome: 'Ganho', final: 'ganho', chance: '100%' }, { nome: 'Perdido', final: 'perdido', chance: '0%' },
  ] },
  'Venda e captação': { limite: '', etapas: [
    { nome: 'Contato', conta: 'Contato', chance: '5%' }, { nome: 'Avaliação', conta: 'Avaliação', chance: '15%' },
    { nome: 'Autorização assinada', conta: 'Autorização', chance: '40%' }, { nome: 'Anunciado', conta: 'Anunciado', chance: '50%' },
    { nome: 'Proposta recebida', conta: 'Proposta', chance: '75%' },
    { nome: 'Vendido', final: 'ganho', chance: '100%' }, { nome: 'Encerrado', final: 'perdido', chance: '0%' },
  ] },
};
const contaComo = (e) => (e.final ? html`<urbi-badge cor=${e.final === 'ganho' ? 'sucesso' : 'padrao'}>final</urbi-badge>` : e.conta);
const ACOES_ETAPA = (e) => (e.final
  ? [{ rotulo: 'Editar a chance', icone: 'fa-solid fa-pen' }]
  : [{ rotulo: 'Subir', icone: 'fa-solid fa-arrow-up' }, { rotulo: 'Descer', icone: 'fa-solid fa-arrow-down' }, { rotulo: 'Editar', icone: 'fa-solid fa-pen' }, { rotulo: 'Tirar do funil', icone: 'fa-solid fa-xmark', perigo: true }]);
const COLUNAS_FUNIL = [
  { id: 'nome', label: 'Etapa' },
  { id: 'conta', label: 'Conta como', render: contaComo },
  { id: 'chance', label: 'Chance', alinhamento: 'direita' },
  { id: 'acoes', label: '', alinhamento: 'direita', render: (e) => menuLinha(ACOES_ETAPA(e), `Ações da etapa ${e.nome}`) },
];

/** Um funil: a tabela das etapas no computador e a lista no celular; ordem, nome e chance mudam pelo menu da linha. */
const funil = (qual) => html`
  <urbi-card titulo=${`Funil de ${qual.toLowerCase()}`} icone="fa-solid fa-filter">
    <urbi-stack>
      <urbi-linha alinhar="centro" quebrar>
        ${FUNIS[qual].limite ? html`<urbi-badge cor="sucesso">${FUNIS[qual].limite}</urbi-badge>` : nothing}
        <urbi-prosa papel="fraco">“Conta como” diz em que ponto do caminho a etapa está.</urbi-prosa>
      </urbi-linha>
      ${celular()
        ? lista(FUNIS[qual].etapas.map((e) => html`<urbi-linha justificar="entre" alinhar="centro">
            <urbi-stack expandir>
              <urbi-prosa>${e.nome}</urbi-prosa>
              <urbi-prosa papel="secundario">${e.final ? 'Etapa final' : `Conta como ${e.conta}`} · chance de ${e.chance}</urbi-prosa>
            </urbi-stack>
            ${menuLinha(ACOES_ETAPA(e), `Ações da etapa ${e.nome}`)}
          </urbi-linha>`))
        : html`<urbi-tabela .colunas=${COLUNAS_FUNIL} .linhas=${FUNIS[qual].etapas}></urbi-tabela>`}
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Adicionar etapa</urbi-botao>
        <urbi-botao variante="primario">Salvar</urbi-botao>
      </urbi-linha>
      <urbi-prosa papel="fraco">Etapa tirada do funil não some dos negócios que estão nela: fica inativa e deixa de aparecer para os novos.</urbi-prosa>
    </urbi-stack>
  </urbi-card>`;

/** As abordagens de uma etapa por temperatura (comum/funil.ts, PLAYBOOK_PADRAO): o que fazer, por onde e em quanto tempo. */
const ABORDAGENS = [
  { temperatura: 'Quente', texto: 'Responder agora e perguntar o que ele procura (bairro, quartos, faixa de preço)', canal: 'WhatsApp', prazo: '1 hora' },
  { temperatura: 'Morno', texto: 'Apresentar-se e perguntar o que ele procura', canal: 'WhatsApp', prazo: '4 horas' },
  { temperatura: 'Frio', texto: 'Mandar uma mensagem curta oferecendo ajuda e um imóvel em destaque', canal: 'WhatsApp', prazo: '1 dia' },
];
const abordagens = () => html`
  ${fileira(['Novo', 'Em atendimento', 'Visita', 'Proposta'], 'Novo')}
  <urbi-card titulo="Abordagens da etapa Novo" icone="fa-solid fa-route">
    <urbi-stack>
      <urbi-prosa papel="fraco">É daqui que sai o “próximo passo” sugerido de cada cliente, conforme a etapa e a temperatura.</urbi-prosa>
      ${lista(ABORDAGENS.map((a) => linha({ topo: html`<urbi-linha><urbi-badge cor=${COR_TEMPERATURA[a.temperatura]}>${a.temperatura}</urbi-badge></urbi-linha>`,
        titulo: a.texto, apoio: `${a.canal} · em até ${a.prazo}`,
        fim: html`<urbi-botao variante="fantasma" pequeno icone="fa-solid fa-pen" ariaLabel=${`Editar a abordagem de cliente ${a.temperatura.toLowerCase()}`}></urbi-botao>` })))}
      ${rodape(html`<urbi-botao variante="secundario" pequeno icone="fa-solid fa-plus">Nova abordagem</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;

const CORPO_FUNIL = { 'Compra': () => funil('Compra'), 'Venda e captação': () => funil('Venda e captação'), 'Abordagens': abordagens };
const funilEAbordagens = (aba) => abas(ABAS_FUNIL, aba, naAba(aba, CORPO_FUNIL[aba]()));
const ESTADO_FUNIL = 'As etapas dos seus negócios e o que fazer em cada uma.';

// ---------------------------------------------------------------- Você › Horário de atendimento
const horario = () => html`
  <urbi-card titulo="Prazos do atendimento" icone="fa-regular fa-clock">
    <urbi-stack>
      <urbi-grid min="220px" sem-expandir>
        <urbi-input-numero label="Cliente parado depois de (dias)" valor="7" min="1" max="60"></urbi-input-numero>
        <urbi-input-numero label="Validade da seleção enviada (dias)" valor="15" min="1" max="90"></urbi-input-numero>
      </urbi-grid>
      <urbi-prosa papel="fraco">O lembrete de visita fica em Avisos, na regra "Visita marcada".</urbi-prosa>
      ${rodape(html`<urbi-botao variante="primario">Salvar</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;
const ESTADO_HORARIO = 'Os prazos que o app usa para avisar você.';

// ---------------------------------------------------------------- Você › Privacidade
const privacidade = () => html`
  <urbi-card titulo="Consentimento dos clientes" icone="fa-solid fa-user-shield">
    <urbi-stack>
      <urbi-prosa papel="secundario">Cada cliente diz se aceita receber mensagens suas e do atendimento automático. Você registra ou revoga isso na ficha dele.</urbi-prosa>
      <urbi-linha justificar="entre" alinhar="centro" quebrar>
        <urbi-prosa>Veja e mude o consentimento na ficha de cada cliente.</urbi-prosa>
        <urbi-botao variante="texto" pequeno icone="fa-solid fa-arrow-right">Abrir Clientes</urbi-botao>
      </urbi-linha>
    </urbi-stack>
  </urbi-card>
  <urbi-card titulo="Exportar os seus contatos" icone="fa-solid fa-file-export">
    <urbi-stack>
      <urbi-prosa papel="secundario">Baixa a planilha com os contatos da sua conta. Para tirar um contato da lista, use Remover na ficha dele: o histórico fica guardado.</urbi-prosa>
      ${rodape(html`<urbi-botao variante="secundario" icone="fa-solid fa-download">Exportar contatos</urbi-botao>`)}
    </urbi-stack>
  </urbi-card>`;
const ESTADO_PRIVACIDADE = 'Os contatos são seus: você decide o que guardar e pode levar tudo.';

// ---------------------------------------------------------------- as telas
const tela = (id, titulo, render, extra = {}) => ({ id, titulo, grupo: 'Ajustes', arquivo: 'ajustes.js', render, ...extra });
const telaPerfil = () => ajustes({ ativo: 'perfil', titulo: 'Seu perfil', estado: ESTADO_PERFIL, secao: perfil() });
const telaMensageiro = () => ajustes({ ativo: 'agentes', titulo: 'Mensageiro', estado: ESTADO_AGENTE, dentro: 'Agentes', secao: mensageiro() });
const telaAtendente = (aba) => () => ajustes({ ativo: 'agentes', titulo: 'Atendente do site', estado: ESTADO_ATENDENTE, dentro: 'Agentes', secao: atendente(aba) });
const telaNegociador = (aba) => () => ajustes({ ativo: 'negociador', titulo: 'Negociador', estado: ESTADO_NEGOCIADOR, secao: negociador(aba) });
const telaFunil = (aba) => () => ajustes({ ativo: 'funil', titulo: 'Funil e abordagens', estado: ESTADO_FUNIL, secao: funilEAbordagens(aba) });

export const telas = [
  // As onze do roteiro.
  tela('Ajustes', 'Ajustes · Seu perfil (no celular, só o menu)', () => (celular() ? soMenu() : telaPerfil())),
  tela('Ajustes-agentes', 'Ajustes · Agentes', () => ajustes({ ativo: 'agentes', titulo: 'Agentes', estado: ESTADO_AGENTES, secao: agentes() })),
  tela('Ajustes-agente', 'Ajustes · Mensageiro (só as permissões)', telaMensageiro),
  tela('Ajustes-negociador', 'Ajustes · Negociador · Quando entra', telaNegociador('Quando entra')),
  tela('Ajustes-equipe', 'Ajustes · Equipe', () => ajustes({ ativo: 'equipe', titulo: 'Equipe', estado: ESTADO_EQUIPE, secao: equipe() })),
  tela('Ajustes-whatsapp', 'Ajustes · WhatsApp', () => ajustes({ ativo: 'whatsapp', titulo: 'WhatsApp', estado: ESTADO_WHATSAPP, secao: whatsapp() })),
  tela('Ajustes-instagram', 'Ajustes · Instagram e Canva', () => ajustes({ ativo: 'instagram', titulo: 'Instagram e Canva', estado: ESTADO_INSTAGRAM, secao: instagram() })),
  tela('Ajustes-avisos', 'Ajustes · Avisos', () => ajustes({ ativo: 'avisos', titulo: 'Avisos', estado: ESTADO_AVISOS, secao: avisos() })),
  tela('Ajustes-funil', 'Ajustes · Funil e abordagens · Compra', telaFunil('Compra')),
  tela('Ajustes-horario', 'Ajustes · Horário de atendimento', () => ajustes({ ativo: 'horario', titulo: 'Horário de atendimento', estado: ESTADO_HORARIO, secao: horario() })),
  tela('Ajustes-privacidade', 'Ajustes · Privacidade', () => ajustes({ ativo: 'privacidade', titulo: 'Privacidade', estado: ESTADO_PRIVACIDADE, secao: privacidade() })),
  // A mais: as outras abas das três seções com abas, e Seu perfil como página no celular (onde "Ajustes" é só o menu).
  tela('Ajustes-perfil', 'Ajustes · Seu perfil (página do celular)', telaPerfil, { modos: ['celular'] }),
  tela('Ajustes-agente-o-que-faz', 'Ajustes · Atendente do site · O que faz', telaAtendente('O que faz')),
  tela('Ajustes-agente-historico', 'Ajustes · Atendente do site · Histórico', telaAtendente('Histórico')),
  tela('Ajustes-negociador-estilo', 'Ajustes · Negociador · Estilo e regras', telaNegociador('Estilo e regras')),
  tela('Ajustes-negociador-instrucoes', 'Ajustes · Negociador · Instruções e objeções', telaNegociador('Instruções e objeções')),
  tela('Ajustes-negociador-testar', 'Ajustes · Negociador · Testar', telaNegociador('Testar')),
  tela('Ajustes-funil-venda', 'Ajustes · Funil e abordagens · Venda e captação', telaFunil('Venda e captação')),
  tela('Ajustes-funil-abordagens', 'Ajustes · Funil e abordagens · Abordagens', telaFunil('Abordagens')),
];
