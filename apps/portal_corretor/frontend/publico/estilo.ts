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

// Os quatro temas da página (#290, M6b a M6e): cada um muda só a capa e o cartão do imóvel, por cima do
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
  @media (min-width: 720px) {
    :host([tema="moderno"]) header.topo h1 { font-size: 32px; line-height: 38px; }
    :host([tema="minimalista"]) header.topo h1 { font-size: 32px; line-height: 38px; }
    :host([tema="vitrine"]) header.topo h1 { font-size: 16px; line-height: 20px; }
  }
`;
