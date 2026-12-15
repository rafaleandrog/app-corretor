import { css } from 'lit';

// A página pública do corretor (Minha Página e a ficha do imóvel) no padrão Miami, o único modelo das páginas
// públicas (decisão do dono, 14 e 15/12/2026: specs/paginas_publicas.md e .claude/rules/paginas-publicas.md).
// Desenhada do zero sobre a skill Miami Design: barra no alto, capa (hero) com a foto do corretor como arte,
// uma fileira de cartões de número com dado real e os blocos da página em cartões, com rodapé de uma linha.
//
// Regras desta folha (as mesmas da paleta pública da spec 11.9, exceção nomeada, e do pedido ao shell 23):
// - nenhuma cor literal (hexadecimal ou rgb): cada cor é uma mistura de cores nomeadas por color-mix(), que é
//   o que o aviso [tokens] do empacotador procura; os valores aproximam os da skill;
// - nenhum token do tema da instância (o visitante é anônimo) e nenhuma cor vinda do corretor (a cor da marca
//   não pinta a página: o modelo é fixo);
// - nenhuma fonte de servidor de terceiros: Fraunces, JetBrains Mono e Inter quando instaladas, senão as do
//   sistema (o aviso de privacidade promete não guardar o IP do visitante);
// - a forma acompanha a largura do componente (container query), não a da janela: na prévia do editor, uma
//   caixa de 300 px numa janela larga, a página fica com a forma de celular.
export const estiloMiami = css`
  :host {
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
    --mi-rosa-suave: color-mix(in srgb, pink 65%, hotpink);
    /* A cor das ações (15/12/2026, no lugar do turquesa da skill, que o dono achou verde demais): lilás. */
    --mi-lilas: color-mix(in srgb, mediumslateblue 50%, plum);
    --mi-ambar: color-mix(in srgb, gold 69%, orchid);
    --mi-violeta: color-mix(in srgb, mediumpurple 70%, plum);
    --mi-lima: color-mix(in srgb, yellowgreen 55%, khaki);
    /* A ponta mais clara do degradê da capa fica numa variável própria: o teste mede o contraste da capa contra ela. */
    --mi-hero-fim: color-mix(in srgb, crimson 31%, midnightblue);
    --mi-hero: linear-gradient(90deg, color-mix(in srgb, black 72%, rebeccapurple) 0%, color-mix(in srgb, black 68%, blueviolet) 50%, var(--mi-hero-fim) 100%);
    /* A ponta mais clara do cartão rosa, idem. */
    --mi-rosa-meio: color-mix(in srgb, black 30%, mediumvioletred);
    --mi-grad-rosa: linear-gradient(135deg, color-mix(in srgb, black 62%, mediumvioletred) 0%, var(--mi-rosa-meio) 45%, color-mix(in srgb, black 58%, darkmagenta) 100%);
    --mi-grad-violeta: linear-gradient(135deg, color-mix(in srgb, black 63%, slateblue) 0%, color-mix(in srgb, black 50%, slateblue) 45%, color-mix(in srgb, black 72%, slateblue) 100%);
    --mi-serifa: 'Fraunces', 'Playfair Display', Georgia, 'Times New Roman', serif;
    --mi-mono: 'JetBrains Mono', 'DM Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --mi-corpo: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    /* Os nomes que o Atendente do site (pc-atendente-site, filho desta página) herda. */
    --acento: var(--mi-lilas);
    --fundo: var(--mi-bg);
    --papel: var(--mi-s1);
    --texto: var(--mi-t1);
    --suave: var(--mi-t2);
    --linha: var(--mi-borda);
    --borda-campo: var(--mi-borda-forte);
    --foto-vazia: var(--mi-s2);
    --sombra: transparent;
    --erro-fundo: color-mix(in srgb, var(--mi-rosa) 14%, transparent);
    --erro-texto: color-mix(in srgb, hotpink 77%, white);
    display: block;
    min-height: 100vh;
    background: var(--mi-bg);
    color: var(--mi-t1);
    font: 400 15px/1.5 var(--mi-corpo);
    container: pagina / inline-size;
  }
  :host([previa]) { min-height: 0; position: relative; }
  * { box-sizing: border-box; }
  a { color: var(--mi-lilas); }
  :focus-visible { outline: 2px solid var(--mi-lilas); outline-offset: 2px; }
  button, a, input, select, textarea { transition: color 0.15s ease-out, background-color 0.15s ease-out, border-color 0.15s ease-out; }
  .escondido { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
  .texto { white-space: pre-line; }

  /* As quatro vozes: serifada (títulos e números grandes), mono em maiúsculas (rótulos), sem serifa (corpo). */
  .rotulo { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); }
  .resumo { max-width: 520px; margin: 0; font: 400 11px/18px var(--mi-mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--mi-t2); }

  /* Moldura: uma coluna de cartões com 12 px entre eles no celular e 16 px no computador. */
  .moldura { max-width: 1200px; margin: 0 auto; padding: 0 16px 24px; display: flex; flex-direction: column; gap: 12px; }

  /* Barra do alto: o nome como logotipo (a segunda palavra em itálico lima), os atalhos e o WhatsApp. */
  .barra { display: flex; align-items: center; gap: 8px; min-height: 64px; }
  .logotipo { flex: 1; min-width: 0; margin: 0; font: 500 20px/24px var(--mi-serifa); color: var(--mi-t1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .logotipo i { font-style: italic; color: var(--mi-lima); }
  .barra .atalhos { display: none; gap: 4px; }
  .barra .atalhos button { min-height: 44px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: var(--mi-t2);
    font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; }
  .barra .atalhos button:hover { background: var(--mi-s2); color: var(--mi-t1); }
  .barra .icone-zap { flex: none; width: 44px; height: 44px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
    background: var(--mi-lilas); color: var(--mi-sobre); }
  .barra .icone-zap svg { width: 20px; height: 20px; }
  .barra .botao.primario { display: none; }

  /* Botões: pílulas. Primário lilás com texto escuro (nunca branco sobre acento); rápido com contorno. */
  .botao { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px; border-radius: 999px;
    border: 1px solid var(--mi-borda-forte); background: color-mix(in srgb, var(--mi-bg) 55%, transparent); color: var(--mi-t1);
    font: 500 13px/16px var(--mi-corpo); text-decoration: none; cursor: pointer; white-space: nowrap; }
  .botao:hover { background: var(--mi-s2); }
  .botao.primario { border: 0; background: var(--mi-lilas); color: var(--mi-sobre); font-weight: 600; }
  .botao.primario:hover { background: color-mix(in srgb, var(--mi-lilas) 88%, white); }
  .botao[disabled] { opacity: 0.4; cursor: default; }
  .mini { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 14px; border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--mi-lilas) 45%, transparent); background: transparent; color: var(--mi-lilas);
    font: 600 10px/12px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; text-decoration: none; cursor: pointer; white-space: nowrap; }
  .mini:hover { background: color-mix(in srgb, var(--mi-lilas) 14%, transparent); }

  /* Capa (hero): degradê, trilha mono, o nome em serifada itálica rosa com brilho (o único da página), a
     frase-resumo e as ações. No computador, a foto ocupa os 38% da direita e se dissolve no degradê; no
     celular, vira um avatar de 56 px. Sem foto, só o degradê (sem arte de terceiros). */
  header.topo { position: relative; overflow: hidden; background: var(--mi-hero); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 20px 16px; }
  header.topo .capa-arte { display: none; }
  header.topo .conteudo { position: relative; z-index: 1; display: flex; flex-direction: column; }
  header.topo .avatar { width: 56px; height: 56px; margin-bottom: 14px; }
  header.topo h1 { margin: 10px 0 12px; font: 400 28px/32px var(--mi-serifa); letter-spacing: -0.01em; color: var(--mi-t1); overflow-wrap: anywhere; }
  header.topo h1 em { font-style: italic; color: var(--mi-rosa); text-shadow: 0 0 18px color-mix(in srgb, var(--mi-rosa) 55%, transparent); }
  header.topo .intro { max-width: 560px; margin: 12px 0 0; font-size: 14px; line-height: 22px; color: var(--mi-t2); }
  header.topo .acoes { display: flex; gap: 8px; margin-top: 16px; overflow-x: auto; scrollbar-width: none; }
  header.topo .acoes .botao { flex: none; }
  

  .avatar { flex: none; width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 1px solid var(--mi-t1); background: var(--mi-s3); }
  span.avatar { display: inline-flex; align-items: center; justify-content: center; color: var(--mi-t1); font: 400 15px/1 var(--mi-serifa); }
  header.topo span.avatar { font-size: 21px; }

  /* Cartões: superfície plana, borda de 1 px, raio 16, nenhuma sombra; cabeçalho com o título serifado à
     esquerda e o período ou a ação à direita; rodapé de uma linha. No máximo dois tingidos por tela. */
  .cartao-mi { position: relative; min-width: 0; background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 16px; overflow: hidden; }
  .cartao-mi.rosa { background: var(--mi-grad-rosa); border-color: color-mix(in srgb, var(--mi-rosa) 40%, transparent); }
  .cartao-mi.violeta { background: var(--mi-grad-violeta); border-color: color-mix(in srgb, var(--mi-lilas) 45%, transparent); }
  .cabeca { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-width: 0; }
  .cabeca h2 { margin: 0; min-width: 0; font: 500 20px/24px var(--mi-serifa); color: var(--mi-t1); }
  .cabeca .rotulo { flex: none; }
  .pe { margin-top: auto; border-top: 1px solid color-mix(in srgb, white 10%, transparent); padding-top: 10px; font-size: 12px; line-height: 18px; color: var(--mi-t2); }
  .vazio { margin: 0; font-size: 13px; color: var(--mi-t2); }
  .corpo-texto { margin: 0; font-size: 15px; line-height: 24px; color: var(--mi-t2); }

  /* Fileira de números: no celular, uma coluna; com 800 px, duas (o estreito desce quando são três); com
     1200 px, 1,5fr 1,5fr 1fr. */
  .metricas { display: grid; grid-template-columns: 1fr; gap: 12px; }
  .heroi { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .heroi .numero { font: 400 32px/36px var(--mi-serifa); letter-spacing: -0.01em; color: var(--mi-t1); }
  .pares { display: flex; flex-wrap: wrap; gap: 8px 24px; }
  .pares .valor { font: 400 17px/22px var(--mi-serifa); color: var(--mi-t1); }
  .cartao-mi.rosa .rotulo, .cartao-mi.rosa .pe { color: var(--mi-rosa-suave); }
  .cartao-mi.rosa .pe { border-top-color: color-mix(in srgb, var(--mi-rosa-suave) 30%, transparent); }
  .estatisticas { display: grid; grid-template-columns: repeat(auto-fit, minmax(72px, 1fr)); gap: 12px; }
  .estatisticas .num { display: block; font: 700 16px/20px var(--mi-mono); color: var(--mi-t1); }
  .estatisticas .rotulo { display: inline-flex; align-items: center; gap: 6px; }
  .estatisticas .rotulo::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: var(--ponto, var(--mi-lilas)); }

  /* Chips: o acento a 14% no fundo, 40% na borda e 100% no texto. Âmbar = etiqueta (bairro, característica),
     violeta = estado (reservado). */
  .chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; list-style: none; }
  .chip { --c: var(--mi-ambar); display: inline-flex; align-items: center; max-width: 100%; min-height: 24px; padding: 3px 10px; border-radius: 999px; overflow-wrap: anywhere;
    color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
    font: 600 10px/14px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  .chip.estado { --c: var(--mi-rosa-suave); }
  .chip.tipo { --c: var(--mi-t1); }

  /* Cartão do corretor (bloco "Cartão do corretor"): avatar, nome, a linha do CRECI só se houver e as ações. */
  .cartao-corretor .quem { display: flex; gap: 12px; align-items: center; min-width: 0; }
  .cartao-corretor .quem .avatar { width: 48px; height: 48px; }
  .cartao-corretor .quem span.avatar { font-size: 19px; }
  .cartao-corretor .nome { font: 500 18px/22px var(--mi-serifa); color: var(--mi-t1); overflow-wrap: anywhere; }
  .cartao-corretor .acoes { display: grid; gap: 8px; }

  /* Imóveis: o cartão como nos sites de imobiliária, com a foto grande (4:3), o tipo e o estado sobre ela, o
     título, onde fica, os números em mono, o preço serifado e "Quero saber mais". O cartão inteiro abre a
     ficha. A foto do imóvel é o produto da página: é a exceção à regra da skill de não ter imagem fora da capa
     e dos avatares. */
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 12px; }
  .cartao { display: flex; flex-direction: column; min-width: 0; background: var(--mi-s2); border: 1px solid var(--mi-borda); border-radius: 10px; overflow: hidden; }
  .cartao:hover { border-color: var(--mi-borda-forte); }
  .cartao .ver { display: block; color: inherit; text-decoration: none; }
  .cartao .foto { position: relative; overflow: hidden; }
  .cartao img, .cartao .sem-foto { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; background: var(--mi-s3); transition: transform 0.3s ease-out; }
  .cartao:hover img { transform: scale(1.03); }
  .cartao .foto .chip { position: absolute; top: 10px; background: color-mix(in srgb, var(--mi-bg) 82%, transparent); }
  .cartao .foto .chip.tipo { left: 10px; }
  .cartao .foto .chip.estado { right: 10px; }
  .cartao .corpo { padding: 12px 14px 0; }
  .cartao .titulo { font: 600 15px/20px var(--mi-corpo); color: var(--mi-t1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cartao .local { margin-top: 2px; font-size: 13px; line-height: 18px; color: var(--mi-t2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cartao .dados { margin-top: 6px; font: 400 11px/16px var(--mi-mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--mi-t2); }
  .cartao .rodape { margin-top: auto; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 12px 14px 14px; }
  .cartao .rodape .preco { min-width: 0; font: 400 20px/24px var(--mi-serifa); letter-spacing: -0.01em; color: var(--mi-t1); }

  /* Busca da lista de imóveis (#291): o campo e "Filtros" numa linha (no celular, os quatro seletores em 2 × 2
     abaixo, abertos pelo botão); o contador e "Limpar filtros" à direita. Com a lista a partir de 868 px,
     tudo numa linha só. Campos de 44 px (toque). */
  .area-busca { container: busca / inline-size; }
  .busca { display: flex; flex-direction: column; gap: 8px; }
  .busca .linha-busca { display: flex; gap: 8px; }
  .busca .campo-busca { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; background: var(--mi-s2);
    border: 1px solid var(--mi-borda); border-radius: 10px; color: var(--mi-t2); }
  .busca .campo-busca:focus-within { border-color: var(--mi-lilas); }
  .busca .campo-busca input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: transparent; color: var(--mi-t1); font: 400 14px/20px var(--mi-corpo); outline: none; }
  .busca .campo-busca input::placeholder { color: var(--mi-t3); }
  .busca .botao-filtros { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 44px; padding: 0 14px; border-radius: 999px;
    border: 1px solid var(--mi-borda-forte); background: transparent; color: var(--mi-t1); font: 600 10px/12px var(--mi-mono); letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; }
  .busca .botao-filtros.ativo { background: var(--mi-s3); }
  .busca .seletores { display: none; grid-template-columns: 1fr 1fr; gap: 8px; }
  .busca.aberta .seletores { display: grid; }
  .busca select { min-width: 0; width: 100%; height: 44px; padding: 0 10px; background: var(--mi-s2); color: var(--mi-t1); border: 1px solid var(--mi-borda); border-radius: 10px; font: 400 14px/20px var(--mi-corpo); }
  .busca select:focus { border-color: var(--mi-lilas); outline: none; }
  .busca select.escolhido { border-color: color-mix(in srgb, var(--mi-lilas) 45%, transparent); }
  .busca .situacao { display: flex; align-items: center; justify-content: flex-end; gap: 12px; }
  .busca .contador { font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); }
  .busca button.link { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--mi-lilas); font: 600 13px/16px var(--mi-corpo); text-decoration: underline; cursor: pointer; }
  @container busca (min-width: 868px) {
    .busca { flex-direction: row; align-items: center; gap: 10px; }
    .busca .linha-busca { flex: 0 0 300px; min-width: 0; }
    .busca .botao-filtros { display: none; }
    .busca .seletores, .busca.aberta .seletores { display: flex; flex: 1 1 auto; min-width: 0; gap: 10px; }
    .busca select { flex: 1 1 0; }
    .busca .situacao { margin-left: auto; flex: none; }
  }
  .busca-vazia { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 28px 16px; border: 1px dashed var(--mi-borda-forte); border-radius: 10px; text-align: center; }
  .busca-vazia p { margin: 0; color: var(--mi-t2); }

  /* Formulário: campos na superfície 2, raio 10, foco lilás; rótulos mono acima, a 6 px. */
  form { display: grid; gap: 12px; }
  label { display: grid; gap: 6px; font: 500 10px/14px var(--mi-mono); letter-spacing: 0.12em; text-transform: uppercase; color: var(--mi-t2); }
  input:not([type="checkbox"]), textarea { width: 100%; min-height: 44px; padding: 10px 12px; background: var(--mi-s2); color: var(--mi-t1); border: 1px solid var(--mi-borda); border-radius: 10px;
    font: 400 14px/20px var(--mi-corpo); letter-spacing: 0; text-transform: none; }
  textarea { min-height: 96px; resize: vertical; }
  input:focus, textarea:focus { border-color: var(--mi-lilas); outline: none; }
  input::placeholder, textarea::placeholder { color: var(--mi-t3); }
  label.marcar { display: flex; gap: 10px; align-items: center; min-height: 44px; font: 400 13px/20px var(--mi-corpo); letter-spacing: 0; text-transform: none; cursor: pointer; }
  label.marcar input { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--mi-lilas); }
  .aviso { padding: 12px 14px; border-radius: 10px; border: 1px solid color-mix(in srgb, currentColor 40%, transparent); color: var(--mi-lilas); background: color-mix(in srgb, var(--mi-lilas) 14%, transparent); }
  .aviso.erro { color: var(--erro-texto); background: var(--erro-fundo); }

  /* Ficha do imóvel, como nos portais: o mosaico de fotos (a principal e mais quatro; no celular, a principal
     e uma fileira que rola), o cabeçalho com tipo, código, título, onde fica e os números, e as duas colunas. */
  .trilha-ficha { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .mosaico { position: relative; display: grid; gap: 8px; grid-template-columns: 1fr; border-radius: 16px; overflow: hidden; }
  .mosaico button { display: block; position: relative; padding: 0; border: 0; background: var(--mi-s3); cursor: zoom-in; overflow: hidden; }
  .mosaico img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .mosaico .principal { aspect-ratio: 4 / 3; }
  .mosaico .miniatura { display: none; }
  .mosaico .mais { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--mi-bg) 60%, transparent);
    color: var(--mi-t1); font: 400 24px/28px var(--mi-serifa); }
  .mosaico .ver-todas { position: absolute; left: 12px; bottom: 12px; cursor: pointer; background: color-mix(in srgb, var(--mi-bg) 80%, transparent); }
  .mosaico.vazio-foto { aspect-ratio: 16 / 7; background: var(--mi-hero); border: 1px solid var(--mi-borda); }
  .cabeca-ficha h1 { margin: 0; font: 400 26px/32px var(--mi-serifa); letter-spacing: -0.01em; color: var(--mi-t1); overflow-wrap: anywhere; }
  .cabeca-ficha .local { margin: -8px 0 0; font-size: 14px; line-height: 20px; color: var(--mi-t2); }
  .chips-ficha { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .numeros-ficha { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
  .numeros-ficha li { display: grid; gap: 2px; padding: 10px 12px; background: var(--mi-s2); border: 1px solid var(--mi-borda); border-radius: 10px; }
  .numeros-ficha .num { font: 700 16px/20px var(--mi-mono); color: var(--mi-t1); }
  .acoes-ficha { display: grid; gap: 8px; }
  .detalhe { display: grid; grid-template-columns: 1fr; gap: 12px; }
  .detalhe .coluna { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .icones { display: flex; flex-wrap: wrap; gap: 6px 16px; color: var(--mi-t2); font-size: 14px; }
  .icones span { display: inline-flex; align-items: center; gap: 6px; }
  /* Tela cheia: a foto, o contador, Fechar e as setas; Esc fecha, as setas do teclado passam. */
  .tela-cheia { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--mi-bg) 96%, transparent); }
  .tela-cheia img { max-width: 100%; max-height: 100%; object-fit: contain; }
  .tela-cheia .fechar { position: absolute; top: 12px; right: 12px; }
  .tela-cheia .contador-foto { position: absolute; top: 26px; left: 16px; color: var(--mi-t1); }
  .tela-cheia .seta { position: absolute; top: 50%; transform: translateY(-50%); width: 48px; height: 48px; border-radius: 50%; border: 1px solid var(--mi-borda-forte);
    background: color-mix(in srgb, var(--mi-bg) 70%, transparent); color: var(--mi-t1); font: 400 28px/1 var(--mi-serifa); cursor: pointer; }
  .tela-cheia .anterior { left: 12px; }
  .tela-cheia .proxima { right: 12px; }

  /* Rodapé (sempre, também na ficha): mono, uma linha, e o aviso de privacidade. */
  footer.rodape-pagina { border-top: 1px solid var(--mi-borda); padding: 16px 16px 28px; display: grid; gap: 4px; justify-items: center; text-align: center;
    font: 400 11px/18px var(--mi-mono); letter-spacing: 0.06em; color: var(--mi-t2); }
  footer.rodape-pagina button { min-height: 44px; padding: 0 8px; border: 0; background: none; color: var(--mi-t2); font: inherit; text-decoration: underline; cursor: pointer; }
  footer.rodape-pagina .aviso-privacidade { max-width: 640px; padding: 12px; background: var(--mi-s1); border: 1px solid var(--mi-borda); border-radius: 16px; text-align: left;
    font: 400 13px/20px var(--mi-corpo); letter-spacing: 0; }

  /* Botão fixo de WhatsApp (#291): círculo lilás de 56 px a 16 px do canto, com o brilho do acento; na
     prévia, preso ao quadro da prévia. */
  .zap-fixo { position: fixed; right: 16px; bottom: 16px; z-index: 5; width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
    background: var(--mi-lilas); color: var(--mi-sobre); box-shadow: 0 0 12px color-mix(in srgb, var(--mi-lilas) 60%, transparent); }
  :host([previa]) .zap-fixo { position: absolute; }
  .destacado { outline: 3px solid var(--mi-lilas); outline-offset: 4px; }
  .centro { text-align: center; padding: 64px 16px; }
  .centro h2 { font: 500 20px/24px var(--mi-serifa); }

  @media (max-width: 899px) {
    footer.rodape-pagina.com-zap-fixo, footer.rodape-pagina.com-atendente { padding-bottom: calc(28px + 88px); }
  }
  @container pagina (min-width: 800px) {
    .moldura { padding: 0 24px 24px; gap: 16px; }
    .barra .atalhos { display: flex; }
    .barra .icone-zap { display: none; }
    .barra .botao.primario { display: inline-flex; }
    header.topo { padding: 24px 28px; min-height: 190px; }
    header.topo h1 { font-size: 36px; line-height: 40px; }
    header.topo .capa-arte { display: block; position: absolute; inset: 0 0 0 62%; width: 38%; height: 100%; object-fit: cover;
      -webkit-mask-image: linear-gradient(90deg, transparent 0%, black 45%); mask-image: linear-gradient(90deg, transparent 0%, black 45%); }
    header.topo .com-arte .avatar { display: none; }
    header.topo .com-arte > * { max-width: min(560px, 56cqi); }
    .cartao-mi { padding: 20px; }
    .heroi .numero { font-size: 36px; line-height: 38px; }
    .metricas { gap: 16px; }
    .metricas.dois, .metricas.tres { grid-template-columns: 1fr 1fr; }
    .metricas.tres > .estreito { grid-column: 1 / -1; }
    .metricas.dois-estreito { grid-template-columns: 1.5fr 1fr; }
    .grade { gap: 16px; }
    /* Um só destaque: o cartão deitado, com a foto grande à esquerda (como o destaque dos sites de imobiliária). */
    .grade.um { grid-template-columns: 1fr; }
    .grade.um .cartao { display: grid; grid-template-columns: 3fr 2fr; grid-template-rows: 1fr auto; }
    .grade.um .ver { display: contents; }
    .grade.um .foto { grid-row: 1 / 3; }
    .grade.um .foto img, .grade.um .foto .sem-foto { height: 100%; min-height: 300px; aspect-ratio: auto; }
    .grade.um .corpo { padding: 24px 24px 0; }
    .grade.um .titulo { font-size: 20px; line-height: 26px; white-space: normal; }
    .grade.um .rodape { padding: 16px 24px 24px; }
    .grade.um .rodape .preco { font-size: 28px; line-height: 32px; }
    .detalhe { grid-template-columns: 2fr 1fr; gap: 16px; align-items: start; }
    .detalhe .coluna { gap: 16px; }
    .detalhe .lateral { position: sticky; top: 16px; }
    .cabeca-ficha h1 { font-size: 32px; line-height: 38px; }
    .mosaico.n2, .mosaico.n3, .mosaico.n4, .mosaico.n5 { grid-template-columns: 2fr 1fr 1fr; grid-template-rows: 210px 210px; }
    .mosaico .principal { grid-row: 1 / 3; aspect-ratio: auto; }
    .mosaico .miniatura { display: block; }
    .mosaico.n2 .principal { grid-column: 1 / 3; }
    .mosaico.n2 .miniatura { grid-row: 1 / 3; }
    .mosaico.n3 .miniatura { grid-column: 2 / 4; }
    .mosaico.n4 .miniatura:nth-of-type(4) { grid-column: 2 / 4; }
    form .dupla { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  }
  @container pagina (min-width: 1200px) {
    .metricas.tres { grid-template-columns: 1.5fr 1.5fr 1fr; }
    .metricas.tres > .estreito { grid-column: auto; }
  }
`;
