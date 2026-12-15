# Páginas públicas: o padrão Miami

Decisão do dono (14/12/2026): a área autenticada do app segue o visual da plataforma (Padrão B, primitivos
`urbi-*`; a identidade Miami do PR #353 foi revertida). **Toda página pública** (a que o visitante anônimo ou
o cliente abre por link: Minha Página, ficha do imóvel e as que vierem: Seleção, Portal do Cliente, landing de
empreendimento, página de captação) segue o **padrão Miami**, o sistema da skill `miami-design`, adaptado às
regras das páginas públicas abaixo.

**15/12/2026 (decisão do dono):** a Minha Página e a ficha do imóvel foram **redesenhadas do zero** sobre a
skill (`frontend/publico/estilo-miami.ts` e `pagina-publica.ts`): barra com o nome como logotipo, capa com a
foto como arte, fileira de números com dado real (À venda em rosa, Onde eu atendo em turquesa, cartão do
corretor estreito), os blocos em cartões e a ficha como página interna em duas colunas (2fr 1fr). O Miami é o
**único modelo**: os temas claros (Clássico, Moderno, Minimalista, Vitrine) saíram, toda página no ar abre no
Miami sem republicar (`temaValido` devolve sempre `miami`; a coluna `tema_visual` e as opções do schema ficam,
sem efeito) e a escolha de tema saiu de Página › Aparência. Outros modelos só por decisão do dono.

**15/12/2026, segunda rodada (decisão do dono):** o turquesa da skill (o dono achou verde demais) dá lugar ao
**lilás** nas ações, e o cartão dos bairros passa a violeta. A página segue o modelo dos sites de corretor e
de imobiliária: a capa com a apresentação, o resumo e logo os cartões dos imóveis (foto 4:3 com tipo e estado,
título, onde fica, números, preço; o cartão abre a ficha); a ficha como nos portais, com mosaico de fotos
(principal e mais quatro), tela cheia com anterior e próxima, todos os números preenchidos e a coluna do
valor que acompanha a rolagem.

## O que um modelo de página pública precisa ter

| Parte | O que é | De onde vem |
|---|---|---|
| **Cor** | Paleta fixa do modelo, escrita uma vez no `:host`, em `var(--mi-*)` | O modelo. Nunca CSS, cor livre ou HTML do corretor (P-30); no Miami a cor da marca não pinta |
| **Conteúdo** | Capa (trilha, nome, frase-resumo, ações), blocos na ordem que o corretor escolheu, cartão do corretor, rodapé com o aviso de privacidade | Os blocos da página (`TIPOS_BLOCO`) e só dado real: a frase-resumo conta imóveis e bairros que existem; bloco vazio some |
| **Links** | WhatsApp com mensagem pronta e medido, Instagram, ficha do imóvel, "Enviar mensagem" que rola ao formulário | O cadastro do corretor no app |
| **Conexões com o app** | Formulário → webhook da conta → lead no funil; cliques e visitas → medição anônima; Atendente do site; imóveis publicados → vitrine | As rotas e eventos que já existem; nenhuma página pública lê o banco por outro caminho que não a vitrine e as rotas públicas |
| **Edição** | Os blocos, a foto e o nome em Página e em Ajustes › Conta e marca, com a prévia ao lado; Aparência só diz que o modelo é o Miami | A tela autenticada (essa segue o Padrão B) |

## Regras do padrão (medidas pelo teste `pagina-miami-chromium`)

1. **Fundo escuro, cor pontual:** roxo quase preto; lilás = ação, rosa = o nome e o dinheiro (cartão À venda, preço da ficha), âmbar = etiqueta, rosa-claro = estado (Reservado), violeta = o cartão dos bairros, lima só no logotipo. No máximo dois cartões tingidos.
2. **Três vozes:** serifada nos títulos, nome e preço; mono em maiúsculas nos rótulos e metadados; sem serifa no corpo e nos campos.
3. **Um único itálico com brilho:** o nome do corretor na capa.
4. **Superfície plana:** borda de 1 px, raio 16 nos cartões (10 nos internos: cartão do imóvel, campos), pílula nos botões e chips, nenhuma sombra de elevação (só o brilho do botão fixo). A foto do imóvel no cartão e na ficha é a exceção à regra da skill de não ter imagem fora da capa e dos avatares: é o produto da página.
5. **Leitura:** texto de leitura e rótulos com contraste ≥ 4,5:1, medido contra o fundo real (na capa e no cartão rosa, a ponta mais clara do degradê) (o `--text-3` da skill, 7C6B99, não passa: o modelo usa um tom mais claro); texto escuro sobre o acento preenchido, nunca branco.
6. **Tamanhos:** nenhum texto acima de 36 px; celular de 320 a 390 px sem rolagem lateral, também com o texto mais longo que a validação aceita (bairro de 60 caracteres); toque de 44 px em todo botão e campo, inclusive links em forma de botão e a caixa de consentimento (pelo rótulo).
7. **A forma segue o componente, não a janela:** a mudança celular → computador é por *container query* no hospedeiro, para a prévia do editor (300 px numa janela larga) mostrar a página de celular.
8. **Sem dado inventado** e sem emoji; estado vazio é uma linha discreta.

## Regras das páginas públicas que continuam valendo

- CSS próprio do componente, sem tokens do tema da instância (`--cor-*`, `--fonte`, `--raio-*`).
- **Sem cor literal** (`#hex`, `rgb()`): cada cor é uma mistura de cores nomeadas por `color-mix()`, por causa do aviso `[tokens]` do empacotador (exceção nomeada "paleta das páginas públicas", spec 11.9, pedido ao shell 23).
- **Sem fonte de terceiros:** Fraunces, JetBrains Mono e Inter entram na pilha de fontes e caem para as do sistema; a página não chama servidor de fontes (o aviso de privacidade promete não guardar o IP do visitante).
- Nenhum CSS, cor ou HTML vem do corretor (P-30): o modelo é fixo no componente.
- Sem crase dentro de comentário no `css\`\``: fecha o template e quebra o build.

## Pendências

- Referência visual (PNG e `.layout.json` em `specs/layout/`) da página redesenhada para aprovação do dono; até lá, as capturas em `specs/prints/pagina-publica-miami-redesenho/` servem de conferência.
- **Fotos reais de imóveis para os testes:** a rede desta sessão não alcança bancos de imagens; as capturas usam fotos geradas. Com um banco liberado (ou fotos subidas pelo corretor na homolog), refazer as capturas.
- **Endereço curto** `/portal_corretor/p/<endereço>`: o SDK 111 só casa o caminho exato de `paginas_publicas` (a regra de prefixo é das `rotas_publicas`), conferido na homolog em 15/12/2026; depende do pedido ao shell 37. Até lá, `/portal_corretor/p?c=<endereço>`. Domínio próprio: pedido ao shell 36.
- Levar o padrão para a Seleção (`publico/selecao.ts`), o Portal do Cliente (`publico/link.ts`) e o Atendente do site (`publico/atendente.ts`), que hoje continuam claros.
