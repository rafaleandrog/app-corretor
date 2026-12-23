# Plano das duas frentes: fluxo de negócio e interface

> **Preparação, não execução (17/12/2026).** Pedido do dono: deixar tudo organizado para quando ele mandar começar.
> Nada aqui foi implementado; nenhum PR, merge, release ou `versao`. Este arquivo não é spec nem substitui
> `specs/plano_de_implementacao.md`: quando o dono der a ordem de início, os blocos entram lá.
> Item do Estado da Arte que avança: § 4 (estrutura e menu), § 5 (telas), § 6 (agentes), § 8 (automações), § 9 (resultados).

> **Rodada 5 (23/12/2026).** A interface ganhou uma proposta nova, sobre o que este plano entregou:
> `specs/plano_rodada5.md` (cabeçalho igual, listas e fichas, Início em abas, cores só da plataforma e quatro acréscimos de
> fluxo). Ela não muda a Frente A (fluxo) nem as páginas públicas; a Frente B deste arquivo continua valendo até o
> dono aprovar as referências R5.

## 1. Onde está cada coisa

| O quê | Onde |
|---|---|
| Mockup, rodada 4 (39 telas + mapa de telas e caminhos) | artifact "Portal do Corretor — mockup minimalista" (do dono); gerador na sessão coordenadora |
| Fluxo de negócio (estados, envelope, verbos, agentes, Página pública, 16 blocos B1 a B16, mudanças nos documentos) | `specs/fluxo_de_negocio.md` na branch `claude/fluxo-negocio-agentes` (sem PR) |
| Este plano | `specs/plano_fluxo_e_interface.md` na branch `claude/pensive-planck-aqj2fj` (sem PR) |
| Histórico e continuação | issue "Estado da Arte: painel" (#238) |

## 2. Decisões

**Fechadas pelo dono:** agentes com os nomes e usos dele (Porteiro só classifica; Mensageiro decide e age; Negociador
nos momentos críticos); agentes como usuários de serviço com token; sem portal do proprietário; comparação só com o
período anterior; comissão fechada e prevista; quem aprova é o corretor, com delegação por verbo; "qualificado" e
"documentação" continuam como etiqueta e pendência; toda taxa com a contagem; tela autenticada só com a UI do
UrbiVerso (o resto vira pendência visual); Página pública e Portal do Cliente no padrão Miami (M11); "Início" no
lugar de "Hoje" (F22); texto de conversa colada pode ir ao Mensageiro, com aviso (F20); lista de documentos padrão
por tipo de negócio, editável (F21); todas as telas do mapa desenhadas, menos Conversa (M10); "Conversas" vira o
sétimo item do menu quando o WhatsApp chegar (M12); três usuários de serviço por corretor, externos, na conta dele (F1); cada agente roda na conta de IA do próprio corretor, que liga por API e paga o custo — a plataforma só oferece as conexões (F2); isso vale para os três agentes, inclusive o mandato do Negociador (F5).

**A confirmar (o plano usa a recomendação até o dono dizer outra coisa):** M1 a M9; F3, F4, F6 a F19 e F23 (manter
o botão "Conversar sobre o preço" na seleção do Portal). **M6** não tem recomendação (as telas públicas estão como o
dono quer?). Em F9 a recomendação passou a ser avisar o corretor, já que o agente roda na conta dele.

## 3. Frente A — Fluxo de negócio

Os blocos são os B1 a B16 de `specs/fluxo_de_negocio.md` § 14. Um PR por bloco.

| Etapa | Blocos | O que o corretor ganha | Antes precisa de |
|---|---|---|---|
| A1 · Medir | B2 (primeiro contato), B3 (visita por imóvel e campanha no link) | números certos por imóvel e por anúncio | nada (muda esquema: `versao`) |
| A2 · Registrar | B8 (envelope e registro, sem agente) | "Para você" e "fizeram hoje" já com o que o app e as regras fazem, com Desfazer | F10, F11 |
| A3 · Captar | B9 ("quero vender" no formulário) | captação nasce como proprietário | F14 |
| A4 · Receber os agentes | B10 (delegação por verbo), B11 (rotas e papéis), B12 (agente parado e limites) | o app pronto para os três agentes | F3, F4, F7, F8, F9, F12 |
| A5 · Ligar os agentes | B13 (ativação numa conta de teste), B15 (colar conversa) | Porteiro e Mensageiro trabalhando, ligados pelo corretor à conta de IA dele | F19; tela de conexão em Ajustes › Agentes |
| A6 · Negociador de fora | B14 | Negociador como usuário de serviço, com as mesmas garantias | F4 |
| Depois | B7 (documentos do negócio), B16 (pedir visita pela Página, Onda 2) | — | F13 |

## 4. Frente B — Interface

Regra do repositório: toda tela nova ou alterada precisa de PNG e `.layout.json` aprovados em `specs/layout/` antes
do código, e de conferência visual no PR. Por isso a frente começa pelos documentos.

| Etapa | O que faz | Telas do mockup | Cruza com |
|---|---|---|---|
| I0 · Documentos | PR do Estado da Arte (o dono mergeia); decisões novas na spec (D-141 em diante; D-114 de três para duas colunas; menu); `CLAUDE.md`; subir o SDK de 111 para 118 em PR próprio (M9) | — | lista pronta em `fluxo_de_negocio.md` § 15 |
| I1 · Referências | transformar a rodada 4 aprovada em PNG e `.layout.json` de cada tela, para o dono aprovar | todas | — |
| I2 · Moldura | menu com "Início", duas colunas, botão Criar no cabeçalho | Início, menu, Criar | — |
| I3 · Números | Início e Conversão | Início, Conversão | B1 |
| I4 · Decisão | Para você, Agentes | Para você, Agentes | B8, B10 |
| I5 · Clientes | lista, ficha, Novo cliente rápido, Negócio | Clientes, Cliente, Novo cliente, Negócio | B6 (B7 para Documentos) |
| I6 · Imóveis | lista com números, ficha, Novo imóvel | Imóveis, Imóvel, Novo imóvel | B4 |
| I7 · Estúdio | lista, Peça, Nova peça | Estúdio, Peça, Nova peça | B5 |
| I8 · Página | configuração; ajustes na Página pública (Miami) | Página, Página pública | B3, B9 |
| I9 · Portal do Cliente | passa ao padrão Miami | Portal, Seleção, Proposta | teste Miami |
| I10 · Ajustes | perfil, WhatsApp, Instagram e Canva, Equipe, Avisos | as cinco | — |

**Pendências visuais** (o que a UI do UrbiVerso não tem; aceito o limite, salvo decisão em M4): miniatura das fotos
(usa a exceção já registrada na spec 11.9), campo de dinheiro com "R$", variação ao lado do número, passos
numerados, linha do tempo com trilho, funil em trapézios.

## 5. Ordem combinada

1. I0 e I1 (documentos e referências): tudo o mais depende deles.
2. Em paralelo: A1 e A2 (não mexem em tela) com I2 e I3.
3. I4 quando A2 estiver na `main`; I5 a I10 na ordem, cada uma depois do bloco que cruza.
4. A3, depois A4, A5 e A6, conforme as respostas e a equipe da plataforma.

## 6. Sessões

| Sessão | Papel |
|---|---|
| Coordenadora (esta) | guarda o mockup e este plano, abre e acompanha as outras, confere cada entrega, leva as dúvidas ao dono |
| Fluxo (`claude/fluxo-negocio-agentes`) | dona do `fluxo_de_negocio.md`; implementa a Frente A, um bloco por PR |
| Interface (a criar no início) | implementa a Frente B, um bloco por PR, com a conferência visual |
| Revisão e teste | skills `revisar-pr-apps` e `qa`, por PR |

Regras que continuam valendo: merge, release e `versao` só por ordem expressa do dono; Estado da Arte só por PR que
ele mergeia; blocos que mudam esquema ou manifesto pedem `versao`, logo pedem a ordem dele.

## 7. O que falta do dono para começar

1. Validar a rodada 4 do mockup (e responder M6).
2. Confirmar ou trocar as recomendações de M1 a M9, F3, F4, F6 a F19 e F23.
3. Dar a ordem de início, dizendo se as duas frentes começam juntas.

## 8. Riscos conhecidos

- WhatsApp pelo app segue bloqueado pela plataforma: Conversa e o Mensageiro no WhatsApp ficam fora.
- Pedidos à plataforma: criar usuários de serviço por conta, emitir e renovar o token deles (F19 confere um deles).
- Decidido (F2, F5): os agentes rodam na conta de IA do corretor. A regra "IA só por `req.ia`" do `CLAUDE.md` muda no PR de documentos (I0), e o preço mínimo do proprietário passa a ir ao provedor de IA que o corretor escolheu; a tela de Agentes precisa avisar isso.
- A UI foi lida no SDK 111; a 118 pode trazer componentes que resolvam pendências visuais (M9).
