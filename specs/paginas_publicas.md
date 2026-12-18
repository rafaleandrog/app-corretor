# Páginas públicas: o padrão Miami

Decisão do dono (14/12/2026): a área autenticada do app segue o visual da plataforma (Padrão B, primitivos
`urbi-*`; a identidade Miami do PR #353 foi revertida). **Toda página pública** (a que o visitante anônimo ou
o cliente abre por link: Minha Página, ficha do imóvel e as que vierem: Seleção, Portal do Cliente, landing de
empreendimento, página de captação) segue o **padrão Miami**, o sistema da skill `miami-design`, adaptado às
regras das páginas públicas abaixo. O primeiro modelo é o tema **Miami** da Minha Página
(`frontend/publico/estilo.ts`, bloco `:host([tema="miami"])`), que é o tema com que a página nova nasce
(`TEMA_INICIAL` em `comum/pagina.ts`). Outros modelos podem vir depois; os temas claros antigos (Clássico,
Moderno, Minimalista, Vitrine) ficam como escolha e não recebem evolução nova.

## O que um modelo de página pública precisa ter

| Parte | O que é | De onde vem |
|---|---|---|
| **Cor** | Paleta fixa do modelo, escrita uma vez no `:host`, em `var(--mi-*)` | O modelo. Nunca CSS, cor livre ou HTML do corretor (P-30); no Miami a cor da marca não pinta |
| **Conteúdo** | Capa (trilha, nome, frase-resumo, ações), blocos na ordem que o corretor escolheu, cartão do corretor, rodapé com o aviso de privacidade | Os blocos da página (`TIPOS_BLOCO`) e só dado real: a frase-resumo conta imóveis e bairros que existem; bloco vazio some |
| **Links** | WhatsApp com mensagem pronta e medido, Instagram, ficha do imóvel, "Enviar mensagem" que rola ao formulário | O cadastro do corretor no app |
| **Conexões com o app** | Formulário → webhook da conta → lead no funil; cliques e visitas → medição anônima; Atendente do site; imóveis publicados → vitrine | As rotas e eventos que já existem; nenhuma página pública lê o banco por outro caminho que não a vitrine e as rotas públicas |
| **Edição** | A escolha do modelo em Página › Aparência, com miniatura em `pc-escolha-tema` e a prévia ao lado | A tela autenticada (essa segue o Padrão B) |

## Regras do padrão (medidas pelo teste `pagina-miami-chromium`)

1. **Fundo escuro, cor pontual:** roxo quase preto; turquesa = ação, rosa = o nome, âmbar = etiqueta. No máximo dois cartões tingidos.
2. **Três vozes:** serifada nos títulos, nome e preço; mono em maiúsculas nos rótulos e metadados; sem serifa no corpo e nos campos.
3. **Um único itálico com brilho:** o nome do corretor na capa.
4. **Superfície plana:** borda de 1 px, raio 16 nos cartões, pílula nos botões e chips, nenhuma sombra de elevação (só o brilho do botão fixo).
5. **Leitura:** texto de leitura e rótulos com contraste ≥ 4,5:1, medido contra o fundo real (na capa, a ponta mais clara do degradê) (o `--text-3` da skill, 7C6B99, não passa: o modelo usa um tom mais claro); texto escuro sobre o acento preenchido, nunca branco.
6. **Tamanhos:** nenhum texto acima de 36 px; celular de 320 a 390 px sem rolagem lateral, também com o texto mais longo que a validação aceita (bairro de 60 caracteres); toque de 44 px em todo botão e campo, inclusive links em forma de botão e a caixa de consentimento (pelo rótulo).
7. **A forma segue o componente, não a janela:** a mudança celular → computador é por *container query* no hospedeiro, para a prévia do editor (300 px numa janela larga) mostrar a página de celular.
8. **Sem dado inventado** e sem emoji; estado vazio é uma linha discreta.

## Regras das páginas públicas que continuam valendo

- CSS próprio do componente, sem tokens do tema da instância (`--cor-*`, `--fonte`, `--raio-*`).
- **Sem cor literal** (`#hex`, `rgb()`): cada cor é uma mistura de cores nomeadas por `color-mix()`, por causa do aviso `[tokens]` do empacotador (exceção nomeada "paleta das páginas públicas", spec 11.9, pedido ao shell 23).
- **Sem fonte de terceiros:** Fraunces, JetBrains Mono e Inter entram na pilha de fontes e caem para as do sistema; a página não chama servidor de fontes (o aviso de privacidade promete não guardar o IP do visitante).
- O modelo é um valor fechado da lista (`TEMAS_VISUAIS`) posto como atributo do hospedeiro; trocar o padrão de uma página que já está no ar só por escolha do corretor.
- Sem crase dentro de comentário no `css\`\``: fecha o template e quebra o build.

## Pendências

- Referência visual (PNG e `.layout.json` em `specs/layout/`) do tema Miami para aprovação do dono; até lá, as capturas da sessão servem de conferência.
- Levar o padrão para o Atendente do site (`publico/atendente.ts`), que hoje continua claro. A Seleção e o Portal do Cliente (`publico/selecao.ts`) passaram ao padrão na I9 (#388), com o teste `testes/portal-miami-chromium.test.ts`.
