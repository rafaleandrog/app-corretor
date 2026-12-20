import { css } from 'lit';

// Visual fixo das páginas públicas (paginas-publicas.md): sem tokens de tema, porque o visitante é
// anônimo e o SDK 100 ainda não tem vocabulário de marca. A paleta é escrita aqui, uma vez, e o resto
// do CSS usa `var(--nome)`. Nenhuma cor é literal (`#hex`, `rgb()`): cada uma é uma mistura de cores
// nomeadas do CSS por `color-mix()`, que é o que o aviso `[tokens]` do empacotador procura (heurística
// sem marcação de exceção). É a exceção nomeada "paleta das páginas públicas" da spec 11.9, com o
// pedido ao shell 23. Os valores aproximam a paleta anterior (até ~5 por canal; o azul padrão, ~13). A
// cor de destaque é dado da página do corretor, aplicada em `--acento` por cima do padrão abaixo.
export const estiloPublico = css`
  :host {
    --acento: color-mix(in srgb, mediumblue 35%, teal);
    --texto: color-mix(in srgb, black 75%, lightslategray);
    --suave: color-mix(in srgb, black 20%, slategray);
    --linha: color-mix(in srgb, aliceblue 55%, lightgray);
    --fundo: color-mix(in srgb, ghostwhite 35%, whitesmoke);
    --papel: white;
    --foto-vazia: color-mix(in srgb, aliceblue 85%, dimgray);
    --borda-campo: color-mix(in srgb, slategray 40%, white);
    --verde: color-mix(in srgb, darkgreen 65%, steelblue);
    --ok-fundo: color-mix(in srgb, lightcyan 55%, mistyrose);
    --ok-texto: color-mix(in srgb, darkslategray 65%, green);
    --erro-fundo: color-mix(in srgb, firebrick 5%, snow);
    --erro-texto: color-mix(in srgb, lightgray 15%, maroon);
    --veu: color-mix(in srgb, black 92%, transparent);
    --rodape: color-mix(in srgb, whitesmoke 70%, beige);
    --sombra: color-mix(in srgb, darkslategray 12%, transparent);
    /* Verde do WhatsApp (#25D366 = rgb(37, 211, 102)), do botão fixo da #291. */
    --zap: color-mix(in srgb, color-mix(in srgb, mediumseagreen 55%, springgreen) 75%, limegreen);
    display: block;
    min-height: 100vh;
    background: var(--fundo);
    color: var(--texto);
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    font-size: 16px;
    line-height: 1.5;
  }
  * { box-sizing: border-box; }
  a { color: var(--acento); }
  .conteudo { max-width: 960px; margin: 0 auto; padding: 0 16px 48px; }
  header.topo { background: var(--acento); color: var(--papel); padding: 32px 16px 28px; }
  header.topo .conteudo { padding-bottom: 0; }
  header.topo h1 { margin: 0 0 4px; font-size: 1.6rem; line-height: 1.2; }
  header.topo p { margin: 4px 0; opacity: 0.92; }
  header.topo a { color: var(--papel); }
  section { margin-top: 28px; }
  h2 { font-size: 1.25rem; margin: 0 0 12px; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
  .cartao { background: var(--papel); border: 1px solid var(--linha); border-radius: 12px; overflow: hidden; text-decoration: none; color: inherit; display: block; }
  .cartao img, .cartao .sem-foto { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; background: var(--foto-vazia); }
  .cartao .corpo .preco { font-size: 1.3rem; }
  .cartao .corpo { padding: 12px 14px 14px; }
  .preco { font-weight: 700; font-size: 1.15rem; }
  .suave { color: var(--suave); font-size: 0.92rem; }
  .icones { display: flex; flex-wrap: wrap; gap: 6px 16px; color: var(--suave); font-size: 0.95rem; margin-top: 8px; }
  .icones span { display: inline-flex; align-items: center; gap: 6px; }
  .icones .icone { flex: none; }
  .botao { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 10px 18px; border-radius: 10px;
    border: 0; background: var(--acento); color: var(--papel); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
  .botao.claro { background: var(--papel); color: var(--acento); }
  .botao.verde { background: var(--verde); }
  .botao[disabled] { opacity: 0.6; cursor: default; }
  .acoes { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
  .caixa { background: var(--papel); border: 1px solid var(--linha); border-radius: 12px; padding: 16px; }
  .texto { white-space: pre-line; }
  .etiquetas { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; list-style: none; }
  .etiquetas li { background: var(--papel); border: 1px solid var(--linha); border-radius: 999px; padding: 4px 12px; font-size: 0.92rem; }
  form { display: grid; gap: 12px; }
  label { display: grid; gap: 4px; font-size: 0.92rem; font-weight: 600; }
  input, textarea { font: inherit; padding: 10px 12px; border: 1px solid var(--borda-campo); border-radius: 8px; width: 100%; background: var(--papel); color: var(--texto); }
  textarea { min-height: 96px; resize: vertical; }
  label.marcar { display: flex; gap: 10px; align-items: flex-start; font-weight: 400; }
  label.marcar input { width: auto; margin-top: 4px; }
  .escondido { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
  .aviso { padding: 12px 14px; border-radius: 10px; background: var(--ok-fundo); color: var(--ok-texto); }
  .aviso.erro { background: var(--erro-fundo); color: var(--erro-texto); }
  .galeria { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; border-radius: 12px; }
  .galeria img { flex: 0 0 100%; max-width: 100%; aspect-ratio: 4 / 3; object-fit: cover; scroll-snap-align: start; border-radius: 12px; cursor: zoom-in; }
  .tela-cheia { position: fixed; inset: 0; background: var(--veu); display: flex; align-items: center; justify-content: center; z-index: 10; }
  .tela-cheia img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .tela-cheia button { position: absolute; top: 12px; right: 12px; }
  .centro { text-align: center; padding: 64px 16px; }
  @media (min-width: 720px) {
    header.topo h1 { font-size: 2rem; }
    .galeria img { flex-basis: 70%; }
  }
`;

// Os temas da página (#290, M6b a M6e, e o Miami): cada um muda só a capa e o cartão do imóvel, por cima do
// Clássico (o visual de antes, em `pagina-publica.ts`). Cor fixa e a `--acento` da marca, sem token de
// tema (paginas-publicas.md). O tema é atributo do hospedeiro, posto pelo componente a partir de um valor
// fechado da lista (P-30): nenhum CSS vem do corretor.
export const estiloTemas = css`
  /* Moderno (M6c): a foto grande ocupa a capa, o nome sobre ela e o WhatsApp abaixo, largo; cartões
     arredondados, sem borda, com sombra e o preço num selo sobre a foto. */
  :host([tema="moderno"]) header.topo { padding: 0; text-align: left; background: color-mix(in srgb, var(--acento) 75%, black); }
  :host([tema="moderno"]) .capa-foto { position: relative; height: 280px; overflow: hidden; }
  :host([tema="moderno"]) .capa-foto img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  :host([tema="moderno"]) .capa-foto::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 40%, color-mix(in srgb, black 70%, transparent) 100%); }
  :host([tema="moderno"]) .capa-texto { position: absolute; left: 20px; right: 20px; bottom: 20px; z-index: 1; }
  :host([tema="moderno"]) header.topo h1 { font-size: 26px; line-height: 31px; margin: 0; }
  :host([tema="moderno"]) header.topo p.linha { font-size: 14px; margin-top: 4px; opacity: 1; }
  :host([tema="moderno"]) .capa-acao { max-width: 960px; margin: 0 auto; padding: 16px 16px 0; }
  :host([tema="moderno"]) .capa-acao .botao { display: flex; min-height: 44px; border-radius: 12px; font-size: 15px; font-weight: 700; }
  :host([tema="moderno"]) .cartao { border: 0; border-radius: 16px; box-shadow: 0 4px 16px var(--sombra); }
  :host([tema="moderno"]) .cartao .selo-preco { display: inline-block; position: absolute; left: 12px; bottom: 12px; background: var(--papel); color: var(--acento); font-size: 15px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
  :host([tema="moderno"]) .cartao .corpo { padding: 14px 16px 0; }

  /* Minimalista (M6d): fundo branco, um filete da cor no alto, foto pequena ao lado do nome grande e o
     WhatsApp só com contorno; cartões de cantos retos e foto quadrada. */
  :host([tema="minimalista"]) { --fundo: white; }
  :host([tema="minimalista"]) header.topo { background: var(--papel); color: var(--texto); border-top: 4px solid var(--acento); padding: 24px 16px 20px; text-align: left; }
  :host([tema="minimalista"]) header.topo .quem { display: flex; gap: 14px; align-items: center; }
  :host([tema="minimalista"]) header.topo .foto-corretor, :host([tema="minimalista"]) header.topo .iniciais { width: 48px; height: 48px; margin: 0; flex: none; border: 0; }
  :host([tema="minimalista"]) header.topo .iniciais { background: color-mix(in srgb, var(--acento) 10%, white); font-size: 17px; }
  :host([tema="minimalista"]) header.topo h1 { font-size: 28px; line-height: 32px; margin: 0; }
  :host([tema="minimalista"]) header.topo p.linha { color: var(--suave); opacity: 1; margin-top: 2px; }
  :host([tema="minimalista"]) header.topo .acoes { justify-content: flex-start; margin-top: 16px; }
  :host([tema="minimalista"]) header.topo a.botao.contorno { color: var(--acento); }
  :host([tema="minimalista"]) .cartao { border-radius: 4px; }
  :host([tema="minimalista"]) .cartao img, :host([tema="minimalista"]) .cartao .sem-foto { height: auto; aspect-ratio: 1 / 1; }

  /* Vitrine (M6e): capa numa faixa de 64 px (foto, nome e WhatsApp) e cartões em linha, com a foto
     pequena à esquerda, para caber mais imóveis na tela. A busca (#291) entra logo abaixo da capa. */
  :host([tema="vitrine"]) header.topo { padding: 0 16px; text-align: left; }
  :host([tema="vitrine"]) header.topo .conteudo { display: flex; align-items: center; gap: 10px; min-height: 64px; }
  :host([tema="vitrine"]) header.topo .foto-corretor, :host([tema="vitrine"]) header.topo .iniciais { width: 36px; height: 36px; margin: 0; flex: none; border: 0; font-size: 13px; }
  :host([tema="vitrine"]) header.topo h1 { flex: 1; min-width: 0; margin: 0; font-size: 16px; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  :host([tema="vitrine"]) header.topo .botao { min-height: 30px; padding: 0 12px; border-radius: 8px; font-size: 13px; font-weight: 700; flex: none; }
  /* Colunas pela largura da grade, não pela janela (a prévia do editor é uma caixa de 300 px numa janela larga).
     O mínimo de 320 px é limitado a 100% da grade (min(320px, 100%)): numa grade mais estreita (a prévia do Celular
     tem 268 px, uma janela de 320 px tem 288 px) a trilha encolhe até a grade e o cartão não passa da borda.
     Com gap de 16 px, duas colunas cabem a partir de 656 px de grade e três só a partir de 992 px; a grade tem no
     máximo 928 px (960 do .conteudo menos 32 de padding), então a Vitrine fica em 1 coluna até 655 px e em 2 daí em diante. */
  :host([tema="vitrine"]) .grade { grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); }
  :host([tema="vitrine"]) .cartao .ver { display: flex; gap: 12px; align-items: flex-start; padding: 10px 10px 0; }
  :host([tema="vitrine"]) .cartao .foto { flex: none; width: 120px; }
  :host([tema="vitrine"]) .cartao img, :host([tema="vitrine"]) .cartao .sem-foto { width: 120px; height: 90px; border-radius: 8px; }
  :host([tema="vitrine"]) .cartao .corpo { flex: 1; min-width: 0; padding: 0; }
  /* A busca (#291) entra numa faixa branca logo abaixo da capa (M6e), com a largura do conteúdo. */
  :host([tema="vitrine"]) .faixa-busca { background: var(--papel); border-bottom: 1px solid var(--linha); padding: 12px 16px; }
  :host([tema="vitrine"]) .faixa-busca .area-busca { max-width: 928px; margin: 0 auto; }
  /* Miami (o modelo das páginas públicas, .claude/rules/paginas-publicas.md e specs/paginas_publicas.md): fundo
     roxo quase preto, cor só nos acentos (turquesa = ação, rosa = o nome e o preço), serifada nos títulos, mono
     em maiúsculas nos rótulos, bordas de 1 px e nenhuma sombra de elevação. A paleta aproxima a do sistema por
     misturas de cores nomeadas (sem cor literal, ver acima). A cor da marca não pinta este tema: o !important
     vence o --acento que o componente põe no hospedeiro. Fontes: as do sistema quando Fraunces, JetBrains
     Mono e Inter não estão instaladas (a página não chama servidor de fontes de terceiros: o aviso de
     privacidade promete não guardar o IP do visitante). */
  :host([tema="miami"]) {
    --mi-bg: color-mix(in srgb, black 85%, rebeccapurple);
    --mi-lateral: color-mix(in srgb, black 80%, rebeccapurple);
    --mi-s1: color-mix(in srgb, black 75%, rebeccapurple);
    --mi-s2: color-mix(in srgb, black 67%, rebeccapurple);
    --mi-s3: color-mix(in srgb, black 56%, rebeccapurple);
    --mi-borda: color-mix(in srgb, black 47%, darkslateblue);
    --mi-borda-forte: color-mix(in srgb, navy 75%, orange);
    --mi-t1: color-mix(in srgb, darkmagenta 4%, ghostwhite);
    --mi-t2: color-mix(in srgb, darkslateblue 38%, lavenderblush);
    --mi-t3: color-mix(in srgb, darkslateblue 48%, thistle);
    --mi-sobre: color-mix(in srgb, black 85%, rebeccapurple);
    --mi-rosa: color-mix(in srgb, gold 37%, magenta);
    --mi-turquesa: color-mix(in srgb, mediumspringgreen 25%, turquoise);
    --mi-ambar: color-mix(in srgb, gold 69%, orchid);
    /* A ponta mais clara do degradê da capa fica numa variável própria: o teste mede o contraste da capa contra ela. */
    --mi-hero-fim: color-mix(in srgb, crimson 31%, midnightblue);
    --mi-hero: linear-gradient(90deg, color-mix(in srgb, black 72%, rebeccapurple) 0%, color-mix(in srgb, black 68%, blueviolet) 50%, var(--mi-hero-fim) 100%);
    --mi-grad-turquesa: linear-gradient(160deg, color-mix(in srgb, black 78%, teal) 0%, color-mix(in srgb, black 82%, teal) 60%, color-mix(in srgb, black 84%, steelblue) 100%);
    --mi-serifa: 'Fraunces', 'Playfair Display', Georgia, 'Times New Roman', serif;
    --mi-mono: 'JetBrains Mono', 'DM Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --mi-corpo: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --acento: var(--mi-turquesa) !important;
    --fundo: var(--mi-bg);
    --papel: var(--mi-s1);
    --texto: var(--mi-t1);
    --suave: var(--mi-t2);
    --linha: var(--mi-borda);
    --borda-campo: var(--mi-borda-forte);
    --foto-vazia: var(--mi-s2);
    --rodape: var(--mi-lateral);
    --sombra: transparent;
    --veu: color-mix(in srgb, var(--mi-bg) 94%, transparent);
    --ok-fundo: color-mix(in srgb, var(--mi-turquesa) 14%, transparent);
    --ok-texto: var(--mi-turquesa);
    --erro-fundo: color-mix(in srgb, var(--mi-rosa) 14%, transparent);
    --erro-texto: color-mix(in srgb, hotpink 77%, white);
    --zap: var(--mi-turquesa);
    font-family: var(--mi-corpo);
    font-size: 15px;
    /* A capa se adapta à largura do componente, não da janela: na prévia do editor (300 px numa janela larga)
       ela fica com a forma de celular. */
    container-type: inline-size;
  }
  :host([tema="miami"]) a { color: var(--mi-turquesa); }
  :host([tema="miami"]) :focus-visible { outline: 2px solid var(--mi-turquesa); outline-offset: 2px; }
  :host([tema="miami"]) .rotulo-mi { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t3); }

  /* Capa (hero): gradiente, trilha mono, o nome em serifada itálica rosa com brilho (o único da página), a
     frase-resumo mono e as ações em pílula. No computador, a foto do corretor ocupa os 40% da direita e se
     dissolve no gradiente; no celular, vira o avatar de 56 px. */
  :host([tema="miami"]) header.topo { position: relative; overflow: hidden; background: var(--mi-hero); color: var(--mi-t1); border-bottom: 1px solid var(--mi-borda); padding: 28px 0 24px; text-align: left; }
  :host([tema="miami"]) header.topo .conteudo { position: relative; z-index: 1; padding: 0 16px; }
  :host([tema="miami"]) label.marcar input { accent-color: var(--mi-turquesa); width: 18px; height: 18px; flex: none; }
  :host([tema="miami"]) header.topo .capa-arte { display: none; }
  :host([tema="miami"]) header.topo .rotulo-mi { color: var(--mi-t2); }
  :host([tema="miami"]) header.topo .foto-corretor, :host([tema="miami"]) header.topo .iniciais { width: 56px; height: 56px; margin: 0 0 14px; border: 1px solid var(--mi-t1); }
  :host([tema="miami"]) header.topo .iniciais { background: var(--mi-s3); color: var(--mi-t1); font: 400 21px/1 var(--mi-serifa); }
  :host([tema="miami"]) header.topo h1 { margin: 10px 0 12px; font: 400 28px/32px var(--mi-serifa); letter-spacing: -0.01em; }
  :host([tema="miami"]) header.topo h1 em { font-style: italic; color: var(--mi-rosa); text-shadow: 0 0 18px color-mix(in srgb, var(--mi-rosa) 55%, transparent); }
  :host([tema="miami"]) header.topo .resumo { max-width: 520px; margin: 0; font: 400 11px/18px var(--mi-mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--mi-t2); opacity: 1; }
  :host([tema="miami"]) header.topo .acoes { justify-content: flex-start; gap: 8px; margin-top: 16px; }
  :host([tema="miami"]) header.topo a { color: inherit; }

  /* Botões: pílulas. Primário turquesa com texto escuro (nunca branco sobre acento); contorno na borda forte. */
  :host([tema="miami"]) .botao { min-height: 44px; padding: 0 18px; border-radius: 999px; background: var(--mi-turquesa); color: var(--mi-sobre); border: 0; font: 600 13px/16px var(--mi-corpo); }
  :host([tema="miami"]) header.topo a.botao { color: var(--mi-sobre); }
  :host([tema="miami"]) header.topo .acoes .botao { min-height: 44px; padding: 0 18px; border-radius: 999px; font-weight: 600; }
  :host([tema="miami"]) .botao.contorno, :host([tema="miami"]) header.topo a.botao.contorno { background: color-mix(in srgb, var(--mi-bg) 55%, transparent); color: var(--mi-t1); border: 1px solid var(--mi-borda-forte); }
  :host([tema="miami"]) .botao.contorno:hover { background: var(--mi-s2); }

  /* Seções e cartões: título serifado, superfície plana de 1 px de borda e raio 16, gap de 16. */
  :host([tema="miami"]) .conteudo > section:first-child { margin-top: 24px; }
  :host([tema="miami"]) section { margin-top: 32px; }
  :host([tema="miami"]) h2 { font: 500 20px/24px var(--mi-serifa); margin: 0 0 16px; color: var(--mi-t1); }
  :host([tema="miami"]) .texto.suave { font-size: 15px; line-height: 24px; color: var(--mi-t2); }
  :host([tema="miami"]) .grade { gap: 16px; }
  :host([tema="miami"]) .caixa { background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 20px; color: var(--mi-t2); line-height: 24px; }
  :host([tema="miami"]) .cartao { background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; box-shadow: none; }
  :host([tema="miami"]) .cartao:hover { border-color: var(--mi-borda-forte); }
  :host([tema="miami"]) .cartao .corpo { padding: 14px 16px 0; }
  :host([tema="miami"]) .cartao .titulo { font: 600 14px/20px var(--mi-corpo); color: var(--mi-t1); }
  :host([tema="miami"]) .cartao .dados { font: 400 12px/18px var(--mi-mono); letter-spacing: 0.04em; color: var(--mi-t2); }
  :host([tema="miami"]) .cartao .rodape { padding: 10px 16px 16px; }
  :host([tema="miami"]) .cartao .rodape .preco { font: 400 22px/26px var(--mi-serifa); letter-spacing: -0.01em; color: var(--mi-t1); }
  :host([tema="miami"]) .cartao .rodape .botao { min-height: 44px; padding: 0 14px; background: transparent; color: var(--mi-turquesa);
    border: 1px solid color-mix(in srgb, var(--mi-turquesa) 45%, transparent); font: 600 10px/12px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  :host([tema="miami"]) .cartao .rodape .botao:hover { background: color-mix(in srgb, var(--mi-turquesa) 14%, transparent); }
  :host([tema="miami"]) .preco { color: var(--mi-t1); font-family: var(--mi-serifa); font-weight: 400; }
  :host([tema="miami"]) .icones { color: var(--mi-t2); }

  /* Bairros: chips âmbar (etiqueta), mono em maiúsculas. */
  :host([tema="miami"]) .etiquetas li { background: color-mix(in srgb, var(--mi-ambar) 14%, transparent); border: 1px solid color-mix(in srgb, var(--mi-ambar) 40%, transparent);
    color: var(--mi-ambar); font: 600 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; padding: 6px 12px; max-width: 100%; overflow-wrap: anywhere; }

  /* Cartão do corretor: um dos dois cartões tingidos permitidos (turquesa). */
  :host([tema="miami"]) .cartao-corretor { background: var(--mi-grad-turquesa); border-color: color-mix(in srgb, var(--mi-turquesa) 45%, transparent); }
  :host([tema="miami"]) .cartao-corretor .nome { font: 500 20px/24px var(--mi-serifa); color: var(--mi-t1); }
  :host([tema="miami"]) .cartao-corretor .suave { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .cartao-corretor .quem .iniciais { background: var(--mi-s3); color: var(--mi-t1); font: 400 21px/1 var(--mi-serifa); }
  :host([tema="miami"]) .cartao-corretor .acoes .botao { min-height: 44px; font-size: 13px; }

  /* Formulário e busca: campos na superfície 2, raio 10, foco turquesa; rótulos mono. */
  :host([tema="miami"]) label { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); gap: 6px; }
  :host([tema="miami"]) label.marcar { min-height: 44px; align-items: center; font: 400 13px/20px var(--mi-corpo); letter-spacing: 0; text-transform: none; color: var(--mi-t2); cursor: pointer; }
  :host([tema="miami"]) input:not([type="checkbox"]), :host([tema="miami"]) textarea, :host([tema="miami"]) .busca select { min-height: 44px; background: var(--mi-s2); color: var(--mi-t1);
    border: 1px solid var(--mi-borda); border-radius: 10px; font: 400 14px/20px var(--mi-corpo); letter-spacing: 0; text-transform: none; }
  :host([tema="miami"]) input:focus, :host([tema="miami"]) textarea:focus, :host([tema="miami"]) .busca select:focus { border-color: var(--mi-turquesa); outline: none; }
  :host([tema="miami"]) input::placeholder, :host([tema="miami"]) textarea::placeholder { color: var(--mi-t3); }
  :host([tema="miami"]) .busca .campo-busca { height: 44px; background: var(--mi-s2); border-color: var(--mi-borda); color: var(--mi-t2); }
  :host([tema="miami"]) .busca .campo-busca input { min-height: 0; border: 0; background: transparent; }
  :host([tema="miami"]) .busca .botao-filtros { height: 44px; border-radius: 999px; background: transparent; color: var(--mi-t1); border-color: var(--mi-borda-forte);
    font: 600 10px/12px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  :host([tema="miami"]) .busca .botao-filtros.ativo { background: var(--mi-s3); }
  :host([tema="miami"]) .busca button.link { min-height: 44px; padding: 0 4px; }
  :host([tema="miami"]) .busca .contador { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .busca-vazia { background: var(--mi-s1); border-color: var(--mi-borda-forte); border-radius: 16px; }
  :host([tema="miami"]) .aviso { border: 1px solid color-mix(in srgb, currentColor 40%, transparent); }

  /* Rodapé mono e o botão fixo de WhatsApp em turquesa (ação primária), com o brilho do acento. */
  :host([tema="miami"]) footer.rodape-pagina { border-top-color: var(--mi-borda); color: var(--mi-t2); font: 400 11px/18px var(--mi-mono); letter-spacing: 0.06em; }
  :host([tema="miami"]) footer.rodape-pagina button { color: var(--mi-t2); min-height: 44px; padding: 0 8px; }
  :host([tema="miami"]) footer.rodape-pagina .aviso-privacidade { background: var(--mi-s1); border-color: var(--mi-borda); border-radius: 16px; font-family: var(--mi-corpo); letter-spacing: 0; }
  :host([tema="miami"]) .zap-fixo { color: var(--mi-sobre); box-shadow: 0 0 12px color-mix(in srgb, var(--mi-turquesa) 60%, transparent); }
  :host([tema="miami"]) .destacado { outline-color: var(--mi-turquesa); border-radius: 16px; }
  :host([tema="miami"]) .galeria, :host([tema="miami"]) .galeria img { border-radius: 16px; }
  @container (min-width: 720px) {
    :host([tema="miami"]) header.topo { padding: 40px 0 32px; min-height: 230px; }
    :host([tema="miami"]) header.topo h1 { font-size: 36px; line-height: 40px; }
    :host([tema="miami"]) header.topo .capa-arte { display: block; position: absolute; inset: 0 0 0 60%; width: 40%; height: 100%; object-fit: cover;
      -webkit-mask-image: linear-gradient(90deg, transparent 0%, black 45%); mask-image: linear-gradient(90deg, transparent 0%, black 45%); }
    :host([tema="miami"]) header.topo .com-arte .foto-corretor { display: none; }
    :host([tema="miami"]) header.topo .com-arte > * { max-width: min(560px, 52cqi); }
  }
  @media (min-width: 720px) {
    :host([tema="moderno"]) header.topo h1 { font-size: 32px; line-height: 38px; }
    :host([tema="minimalista"]) header.topo h1 { font-size: 32px; line-height: 38px; }
    :host([tema="vitrine"]) header.topo h1 { font-size: 16px; line-height: 20px; }
  }
`;

// Portal do Cliente e Seleção no padrão Miami (I9, #388; referências R4-Portal, R4-Portal-selecao e
// R4-Portal-proposta): uma coluna só, centralizada, com rótulo mono, título serifado (o único brilho da
// tela), cartões planos de 1 px e raio 16, pílulas de 44 px e o rodapé com o aviso de privacidade. Usa a
// paleta do bloco :host([tema="miami"]) acima (o componente põe o atributo); nada aqui muda a Página.
export const estiloPortalMiami = css`
  :host([tema="miami"]) main.portal { max-width: 560px; margin: 0 auto; padding: 20px 20px 24px; }
  :host([tema="miami"]) main.portal.com-compositor { padding-bottom: 112px; }
  :host([tema="miami"]) .portal h1 { margin: 8px 0 0; font: 600 26px/32px var(--mi-serifa); color: var(--mi-t1); letter-spacing: -0.01em; overflow-wrap: anywhere;
    text-shadow: 0 0 18px color-mix(in srgb, var(--mi-rosa) 45%, transparent); }
  :host([tema="miami"]) .portal .rotulo-mi { color: var(--mi-t2); font-size: 11px; letter-spacing: 0.1em; overflow-wrap: anywhere; }
  :host([tema="miami"]) .portal .sub { margin: 6px 0 0; color: var(--mi-t2); }
  :host([tema="miami"]) .portal .sub.mono { font: 500 11px/1.6 var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  :host([tema="miami"]) .portal h2 { font: 600 18px/24px var(--mi-serifa); margin: 0; color: var(--mi-t1); }
  :host([tema="miami"]) .portal h3 { font: 600 15px/20px var(--mi-corpo); margin: 0; color: var(--mi-t1); }
  :host([tema="miami"]) .portal .suave { color: var(--mi-t2); font-size: 14px; }
  :host([tema="miami"]) .portal .texto { color: var(--mi-t2); }
  :host([tema="miami"]) .voltar { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; margin: -12px 0 0 -4px; padding: 0 4px; border: 0; background: none;
    color: var(--mi-turquesa); font: 600 11px/14px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; }
  /* Cartão Miami: superfície 1, borda de 1 px, raio 16; o "Precisa de você" com a borda turquesa. */
  :host([tema="miami"]) .bloco { background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 16px; margin-top: 12px; color: var(--mi-t1); }
  :host([tema="miami"]) .bloco.precisa { border-color: var(--mi-turquesa); }
  :host([tema="miami"]) .bloco .etiqueta { font: 500 11px/14px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-ambar); }
  :host([tema="miami"]) .bloco .titulo-bloco { font: 600 18px/24px var(--mi-serifa); margin-top: 6px; color: var(--mi-t1); overflow-wrap: anywhere; }
  :host([tema="miami"]) .bloco .detalhe { color: var(--mi-t2); margin: 4px 0 12px; }
  :host([tema="miami"]) .bloco .nota { color: var(--mi-t2); font-size: 13px; line-height: 20px; margin: 12px 0 0; }
  /* Atalhos da entrada: linhas de 56 px separadas por filete, com o chevron turquesa. */
  :host([tema="miami"]) .atalhos { padding: 0 16px; }
  :host([tema="miami"]) .atalhos button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 0; border: 0; border-top: 1px solid var(--mi-borda);
    background: none; color: var(--mi-t1); font: inherit; text-align: left; cursor: pointer; }
  :host([tema="miami"]) .atalhos button:first-child { border-top: 0; }
  :host([tema="miami"]) .atalhos .nome { display: block; font: 700 15px/20px var(--mi-corpo); color: var(--mi-t1); }
  :host([tema="miami"]) .atalhos .estado { display: block; margin-top: 2px; font: 500 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .atalhos .texto-atalho { flex: 1; min-width: 0; }
  :host([tema="miami"]) .atalhos .seta { flex: none; color: var(--mi-turquesa); display: inline-flex; }
  /* Pílulas: a principal (turquesa, texto escuro) e as de contorno; nunca branco sobre o acento. */
  :host([tema="miami"]) .portal .botao { min-height: 44px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--mi-turquesa); background: var(--mi-turquesa); color: var(--mi-sobre);
    font: 700 14px/18px var(--mi-corpo); text-align: center; }
  :host([tema="miami"]) .portal .botao.contorno { background: var(--mi-s1); color: var(--mi-t1); border-color: var(--mi-borda-forte); }
  :host([tema="miami"]) .portal .botao.contorno:hover { background: var(--mi-s2); }
  :host([tema="miami"]) .portal .botao[aria-pressed="true"] { background: var(--mi-turquesa); color: var(--mi-sobre); border-color: var(--mi-turquesa); }
  :host([tema="miami"]) .pilulas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
  :host([tema="miami"]) .pilulas.coluna { flex-direction: column; }
  :host([tema="miami"]) .pilulas.coluna .botao { width: 100%; }
  /* Imóvel da seleção: foto de 120 px, nome, linha mono, preço serifado e as reações. */
  :host([tema="miami"]) .imovel { background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; overflow: hidden; margin-top: 12px; }
  :host([tema="miami"]) .imovel .galeria { border-radius: 0; gap: 0; }
  :host([tema="miami"]) .imovel .galeria img { border-radius: 0; flex-basis: 100%; height: 120px; aspect-ratio: auto; }
  :host([tema="miami"]) .imovel .sem-foto { height: 120px; background: var(--mi-s2); }
  :host([tema="miami"]) .imovel .corpo { padding: 14px 16px 16px; }
  :host([tema="miami"]) .imovel .cabeca { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  :host([tema="miami"]) .imovel .titulo { font: 700 15px/20px var(--mi-corpo); color: var(--mi-t1); overflow-wrap: anywhere; }
  :host([tema="miami"]) .imovel .dados { margin-top: 4px; font: 500 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .imovel .preco { margin-top: 8px; font: 600 20px/26px var(--mi-serifa); color: var(--mi-t1); }
  :host([tema="miami"]) .imovel details { margin-top: 8px; }
  :host([tema="miami"]) .imovel summary { display: flex; align-items: center; min-height: 44px; color: var(--mi-turquesa); font-size: 14px; cursor: pointer; }
  :host([tema="miami"]) .chip { display: inline-block; padding: 4px 10px; border-radius: 999px; background: color-mix(in srgb, var(--mi-ambar) 14%, transparent);
    border: 1px solid color-mix(in srgb, var(--mi-ambar) 40%, transparent); color: var(--mi-ambar); font: 600 11px/14px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  /* Proposta: as ofertas em ordem (quem, quando, quanto); a última que vale em âmbar e turquesa. */
  :host([tema="miami"]) .ofertas { list-style: none; margin: 0; padding: 0; }
  :host([tema="miami"]) .ofertas li { padding: 12px 0; border-bottom: 1px solid var(--mi-borda); }
  :host([tema="miami"]) .ofertas li:first-child { padding-top: 0; }
  :host([tema="miami"]) .ofertas li:last-child { border-bottom: 0; padding-bottom: 0; }
  :host([tema="miami"]) .ofertas .quem { font: 500 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .ofertas .valor { margin-top: 4px; font: 600 20px/26px var(--mi-serifa); color: var(--mi-t1); }
  :host([tema="miami"]) .ofertas li.vale .quem { color: var(--mi-ambar); }
  :host([tema="miami"]) .ofertas li.vale .valor { color: var(--mi-turquesa); }
  :host([tema="miami"]) .ofertas .texto { margin-top: 4px; font-size: 14px; line-height: 20px; white-space: pre-line; overflow-wrap: anywhere; }
  :host([tema="miami"]) .portal form { margin-top: 12px; }
  :host([tema="miami"]) .portal .aviso { margin-top: 12px; font-size: 14px; }
  /* Visitas, pendências e jornada na mesma superfície. */
  :host([tema="miami"]) .lista-mi { list-style: none; margin: 0; padding: 0; }
  :host([tema="miami"]) .lista-mi > li { background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 16px; margin-top: 12px; color: var(--mi-t1); }
  :host([tema="miami"]) .lista-mi > li.parada { display: grid; grid-template-columns: 32px 1fr; column-gap: 12px; }
  :host([tema="miami"]) .lista-mi > li.parada > * { grid-column: 2; }
  :host([tema="miami"]) .lista-mi .numero { grid-column: 1; grid-row: 1 / span 3; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--mi-turquesa); color: var(--mi-turquesa);
    font: 600 13px/1 var(--mi-mono); display: flex; align-items: center; justify-content: center; }
  :host([tema="miami"]) .dia-roteiro { margin: 20px 0 0; }
  :host([tema="miami"]) .dia-roteiro a { display: inline-flex; align-items: center; min-height: 44px; }
  :host([tema="miami"]) .pendencia { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  :host([tema="miami"]) .pendencia + .pendencia { border-top: 1px solid var(--mi-borda); padding-top: 12px; margin-top: 12px; }
  :host([tema="miami"]) .jornada { list-style: none; margin: 12px 0 0; padding: 0 0 0 22px; border-left: 1px solid var(--mi-borda); }
  :host([tema="miami"]) .jornada li { position: relative; padding: 0 0 16px; color: var(--mi-t1); }
  :host([tema="miami"]) .jornada li::before { content: ''; position: absolute; left: -28px; top: 6px; width: 10px; height: 10px; border-radius: 50%; background: var(--mi-turquesa); border: 1px solid var(--mi-bg); }
  :host([tema="miami"]) .jornada li.inicio::before { background: var(--mi-bg); border-color: var(--mi-turquesa); }
  :host([tema="miami"]) .secao { margin-top: 28px; }
  :host([tema="miami"]) .portal .sem-margem { margin: 0; }
  :host([tema="miami"]) .portal .depois-titulo { margin: 6px 0 0; }
  :host([tema="miami"]) .portal .depois-etiqueta { margin: 12px 0 0; }
  :host([tema="miami"]) .bloco .etiqueta + .pendencia { margin-top: 12px; }
  /* Conversa: a mesma estrutura de antes (balões e o compositor fixo), só com a paleta. */
  :host([tema="miami"]) .chat { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  :host([tema="miami"]) .balao { max-width: 82%; padding: 10px 12px; border-radius: 16px; background: var(--mi-s1); border: 1px solid var(--mi-borda); font-size: 14px; line-height: 20px; color: var(--mi-t1); }
  :host([tema="miami"]) .balao .texto-balao { white-space: pre-line; overflow-wrap: anywhere; }
  :host([tema="miami"]) .balao.voce { align-self: flex-end; background: var(--mi-s3); border-color: var(--mi-borda-forte); }
  :host([tema="miami"]) .balao .autor { font: 500 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-turquesa); }
  :host([tema="miami"]) .balao .hora { display: block; margin-top: 4px; font: 400 11px/15px var(--mi-mono); color: var(--mi-t2); text-align: right; }
  :host([tema="miami"]) .balao .botao { margin-top: 8px; }
  :host([tema="miami"]) .balao.cartao-chat { padding: 0; overflow: hidden; max-width: 270px; }
  :host([tema="miami"]) .cartao-chat img, :host([tema="miami"]) .cartao-chat .sem-foto { display: block; width: 100%; height: 120px; object-fit: cover; background: var(--mi-s2); }
  :host([tema="miami"]) .cartao-chat .corpo { padding: 10px 12px; }
  :host([tema="miami"]) .cartao-chat .titulo { font: 700 15px/20px var(--mi-corpo); }
  :host([tema="miami"]) .cartao-chat .dados { font: 500 11px/16px var(--mi-mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--mi-t2); }
  :host([tema="miami"]) .cartao-chat .preco { font: 600 17px/22px var(--mi-serifa); }
  :host([tema="miami"]) .cartao-chat .botoes { display: flex; border-top: 1px solid var(--mi-borda); }
  :host([tema="miami"]) .cartao-chat .botoes button { flex: 1; min-height: 44px; border: 0; background: none; color: var(--mi-turquesa); font: 700 13px/16px var(--mi-corpo); cursor: pointer; }
  :host([tema="miami"]) .cartao-chat .botoes button + button { border-left: 1px solid var(--mi-borda); }
  :host([tema="miami"]) .cartao-chat .botoes button[aria-pressed="true"] { background: var(--mi-turquesa); color: var(--mi-sobre); }
  :host([tema="miami"]) .compositor { position: fixed; left: 0; right: 0; bottom: 0; z-index: 3; background: var(--mi-lateral); border-top: 1px solid var(--mi-borda); }
  :host([tema="miami"]) .compositor form { max-width: 560px; margin: 0 auto; padding: 10px 20px 16px; display: flex; align-items: center; gap: 8px; }
  :host([tema="miami"]) .compositor input { flex: 1; min-width: 0; border-radius: 999px; padding: 0 16px; }
  :host([tema="miami"]) .compositor button { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--mi-turquesa); color: var(--mi-sobre);
    display: flex; align-items: center; justify-content: center; cursor: pointer; }
  :host([tema="miami"]) .compositor .aviso { margin: 10px 20px 0; }
  /* Rodapé: o nome em mono e o aviso de privacidade (botão de 44 px que abre o texto). */
  :host([tema="miami"]) footer.rodape-portal { margin-top: 28px; padding-top: 16px; border-top: 1px solid var(--mi-borda); text-align: center; }
  :host([tema="miami"]) footer.rodape-portal .assinatura { font: 500 11px/16px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--mi-t2); overflow-wrap: anywhere; }
  :host([tema="miami"]) footer.rodape-portal .zap { margin-top: 12px; }
  :host([tema="miami"]) footer.rodape-portal button.link { min-height: 44px; margin-top: 4px; padding: 0 8px; border: 0; background: none; color: var(--mi-t2); font: 400 13px/18px var(--mi-corpo);
    text-decoration: underline; cursor: pointer; }
  :host([tema="miami"]) footer.rodape-portal .aviso-privacidade { margin-top: 8px; text-align: left; background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 12px 14px;
    font-size: 13px; line-height: 20px; color: var(--mi-t2); }
  :host([tema="miami"]) .centro h2 { font: 600 22px/28px var(--mi-serifa); color: var(--mi-t1); }
`;
