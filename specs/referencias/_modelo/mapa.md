# Mapa de referência — <PRODUTO>

> Mapeado em <data> na conta de <quem>, plano <plano/trial>. Só leitura. Dados pessoais mascarados.
> Prefixo dos ids: V (Verta), N (Neutto). Nada aqui é spec do nosso app: é insumo para o comparativo.

## 1. Visão geral
- **Posicionamento (1 frase) e público:**
- **Planos, preços e limites visíveis (trial, assinatura, o que é cobrado à parte):**
- **Módulos principais (lista):**
- **Primeira impressão: o que ele faz melhor que os outros (3 itens):**

## 2. Mapa de navegação (árvore completa)
```
Menu lateral / topo
├─ <Item> (<url>)
│  ├─ <aba/subitem>
```
Atalhos globais (busca ⌘K, botão Criar, caixa de entrada/notificações, ajuda, "primeiros passos"):

## 3. Telas
Um bloco por tela. Repita.

### <ID> · <Nome da tela> (`<caminho>`)
- **Para que serve (1 frase):**
- **Cabeçalho e ação principal:**
- **Layout:** colunas, painéis, o que rola e o que fica fixo.
- **Listas:** colunas, ordenação, filtros, busca, ações em lote, ação por linha, paginação, o que aparece em cada linha/cartão.
- **Abas e seções:**
- **Botões e menus (rótulo literal → o que faz):**
- **Campos de formulário (rótulo, tipo, obrigatório, valores/opções):**
- **Estados:** vazio (texto literal + ações), carregando, erro, com muitos dados.
- **IA nesta tela (botão, o que gera, onde aparece, como confirma):**
- **Celular (390 px):** o que muda.
- **Captura:** `png/<ID>-<nome>-desktop.png`, `...-celular.png`
- **Vale copiar? (copiar / adaptar / não copiar / fora do nosso destino) + por quê:**

## 4. Fluxos
### F-01 · <nome do fluxo> (ex.: cadastrar lead, ligar um portal, oferecer imóvel, convidar cliente)
Passos numerados com o rótulo literal de cada clique, o que aparece, quantos cliques e quanto tempo. Onde o fluxo trava, confunde ou encanta.

## 5. Textos de interface notáveis
Estados vazios, onboarding, "primeiros passos", avisos, mensagens de erro, confirmações, nomes de funcionalidades e CTAs. Literal e curto; indique a tela.

## 6. IA e automações
Cada recurso: onde está, gatilho, o que faz, se age sozinha ou pede confirmação, custo/créditos, limites, como degrada.

## 7. Integrações e canais
WhatsApp, Instagram, portais imobiliários, Canva, calendário, e-mail, telefonia, webhooks/API, importação e exportação. Para cada: como conecta (nº de passos) e o que sincroniza.

## 8. Padrões de interface
Componentes recorrentes, cores e tipografia (impressão geral, tema escuro/claro), densidade, atalhos de teclado, comandos, notificações, tratamento de "desfazer", acessibilidade percebida.

## 9. Parceria, rede e marketplace (se existir)
Regras de comissão, quem vê o quê, aceite, vitrine pública, reputação.

## 10. Conta, equipe e ajustes
Perfil, marca, usuários e papéis, permissões, cobrança, privacidade, exportar dados.

## 11. Achados
| # | Achado | Onde | Valor (1 a 3) | Esforço (P/M/G) | Copiar / adaptar / não copiar | Item do nosso Estado da Arte |
|---|---|---|---|---|---|---|

## 12. Lacunas deste mapeamento
O que não deu para ver (plano, permissão, dado vazio, ação irreversível) e como ver depois.

## Anexo · telas.json
Lista de telas para a captura automática (cole o JSON no `telas.json` do produto):
```json
{ "base": "", "telas": [ { "id": "", "nome": "", "caminho": "", "clicar": [] } ] }
```
