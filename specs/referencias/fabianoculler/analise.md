# fabianoculler.com.br — análise (rascunho de estudo, 03/12/2026)

Fonte: 4 prints enviados pelo dono (não commitados: mostram favoritos do navegador e dados da conta). Site público de corretor, **landing/vitrine**, não é CRM. Só vimos o que os prints mostram; o que não aparece fica como "a confirmar".

## 1. O que o site faz (visto nos prints)
- Busca no topo com filtros (finalidade, tipo, bairro, faixa de preço, quartos).
- Cartões de imóvel com etiqueta (ex.: destaque/novo), preço, preço antigo riscado, foto, atributos.
- Ficha do imóvel com migalha de pão (breadcrumb), endereço amigável (slug), favoritar, compartilhar, imprimir.
- Simulador de financiamento na ficha (tabela Price; conta conferida).
- Botão flutuante de WhatsApp; cartão do corretor (foto, nome, CRECI, contato).
- Seção de empreendimentos; tema claro/escuro; idioma.

## 2. Bom, melhor e diferente frente a Verta e Neutto
| Tema | Verta (CRM) | Neutto (site+CRM) | Fabiano (vitrine) | Leitura |
|---|---|---|---|---|
| Foco | Funil e conversa | Operação + site + estúdio | Só a vitrine que converte visita em contato | Ele é o "lado de fora" que alimenta o CRM |
| Busca e filtros | — | Site do corretor | Forte, no topo | Copiar (essencial) |
| Cartão do imóvel | — | Padrão | Etiqueta + preço antigo | Copiar etiqueta e "de/por" |
| Simulador | — | — | Sim | Diferencial barato e útil |
| Favoritar/compartilhar/imprimir | — | — | Sim | Compartilhar = link rastreado nosso (já temos); favoritar liga à Seleção |
| WhatsApp flutuante | — | Sim | Sim | Já temos bloco WhatsApp; falta o botão fixo |
| Medição | — | Métricas do site | Não vimos | Nosso "visitas —" precisa virar número |

## 3. Separação pedida (útil · alinhado ao plano/EdA · implementável no UrbiVerso)
Certeza: A = já existe no app · B = documentado no SDK com padrão já usado · C = precisa de spike ou pedido ao shell.

| Item | Útil | Alinhado | UrbiVerso | Faixa |
|---|---|---|---|---|
| Botão fixo de WhatsApp na página (link rastreado) | alta | sim (P09) | página pública própria | MVP · B |
| Formulário que vira cliente no funil | alta | sim | já existe | MVP · A |
| Cor/foto da marca e ordem dos blocos | alta | sim | já existe | MVP · A |
| "Refazer a página com IA" | média | sim | já existe | MVP · A |
| Busca e filtros simples na lista de imóveis | alta | sim (vitrine) | tela pública lê `vitrine_publica` | MVP · B |
| Etiqueta (novo/destaque) e preço antigo nos cartões | média | sim | campo do imóvel + cartão | Onda 2 · B |
| Cartão do corretor (foto, CRECI se houver) | média | sim (D-93) | já existe | MVP · A |
| Medir visitas da página | alta (indicador) | sim (P09 "—") | sinal via `wh` + evento + listener | Spike S2 · C |
| Simulador de financiamento (Price) | média | não citado | só cálculo no navegador | Onda 2 · B |
| Favoritar imóvel | média | liga a Seleção | exige estado do visitante | Onda 3 · C |
| Imprimir ficha / PDF | baixa | não | CSS de impressão | Onda 2 · B |
| Endereço amigável (slug) por imóvel | média | parcial (query D-71) | rota por query; slug depende da plataforma | Pedido ao shell · C |
| SEO: título e prévia (OG) por imóvel | alta | não citado | `titulo` é fixo por página; prévia dinâmica não documentada | Pedido ao shell · C |
| Domínio próprio do corretor | alta | não | é do operador da instância | Pedido ao shell · C |
| Tema claro/escuro, idioma | baixa | não | — | Backlog |

## 4. Itens essenciais padrão de uma landing de corretor
MVP: capa (nome, foto, cor), imóveis em destaque, lista com busca simples, ficha com fotos e "Quero saber mais", formulário, WhatsApp, sobre mim, bairros, rodapé com aviso de privacidade (LGPD). Tudo isso já é bloco ou ficha do app, exceto a busca com filtros e o botão fixo.

## 5. Landing personalizada pelo corretor (pedido do dono)
- **Cabe hoje, dentro do app:** o corretor escolhe blocos, ordem, textos, cor e foto; a IA escreve a página; imóveis vêm do cadastro. Para "escolher interfaces", dá para oferecer 3 a 4 **temas prontos** (estilo de capa e cartão) como dado, sem código novo por corretor.
- **Não cabe:** HTML/JS livre gerado por corretor (P-30; perde formulário e medição). Domínio próprio, endereço amigável e prévia de rede social por imóvel dependem da plataforma → pedido ao shell.
- **Subir contexto e informação:** o corretor sobe texto e fotos; a IA usa como fonte da página e do Atendente. É a mesma fonte liberada ("nunca entra" para o que não deve aparecer).
