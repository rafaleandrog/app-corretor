---
titulo: Conectar seu agente
descricao: Como ligar o seu Claude ou ChatGPT ao Portal do Corretor pelo servidor MCP, e o roteiro da equipe da plataforma para ativar o agente de um corretor.
---

# Conectar seu agente

## Para o corretor

Em **Ajustes › Agentes › Meu agente** (também em `/ajustes?aba=conectar-agente`) está o passo a passo.
Conecte o seu Claude ou ChatGPT ao Portal do Corretor. Ele passa a consultar e atualizar seus clientes, imóveis e
agenda conversando com você, como se fosse você. Ele só alcança o que está na lista abaixo: o mandato, o detalhe
das negociações e os ajustes do Negociador ficam de fora, e nada de outro corretor.

### O que ele pode e o que não pode

- **Pode, com acesso só de leitura (o padrão):**
  - procurar e abrir clientes, imóveis e empreendimentos (a ficha do cliente traz a linha do tempo, com as
    ofertas que ele fez pelo portal);
  - buscar no app, inclusive negociações (da negociação, só o código, o estado, o cliente e o imóvel);
  - ver o funil, o Hoje (inclusive as propostas do comprador que esperam resposta, com o valor oferecido) e os
    números;
  - ver as atividades e a agenda (inclusive as tarefas de responder a uma oferta do cliente, com o valor);
  - ver as peças do Estúdio, a sua Página e os envios;
  - ver as conversas e a negociação em andamento do cliente (só o código, o estado e quem conduz);
  - ver as regras de automação da conta;
  - ler a ajuda do app.
- **Pode também, se você pedir acesso de escrita** (cada ação tem o mesmo efeito de quando você a faz na tela):
  - cadastrar e editar clientes (o próximo passo para o cliente aparece no Portal do Cliente);
  - cadastrar e editar negócios: levar um negócio de compra com imóvel à etapa Proposta pode abrir uma
    negociação conduzida pelo Negociador, que aparece no Portal do Cliente, como na tela;
  - agendar e editar atividades e registrar o retorno de visita (a visita aparece na agenda do Portal do
    Cliente);
  - cadastrar e editar imóveis e empreendimentos (editar um imóvel que está na sua Página ou numa seleção
    enviada muda o que o visitante e o cliente veem);
  - registrar abordagem feita e nota na linha do tempo do cliente, ou pular a abordagem de hoje (a abordagem
    com texto pelo WhatsApp entra na conversa e aparece ao cliente no portal dele; o app não envia o WhatsApp);
  - remover (vai para a lixeira; a ferramenta vai marcada como arriscada para o agente). O que estava no
    Portal do Cliente, na sua Página ou numa seleção sai de lá também; remover um cliente encerra o portal dele.
- **Nunca pode:**
  - ver o mandato das negociações nem o ponto de recuo, o alvo e a BATNA do vendedor;
  - mudar mandatos, registrar ou responder propostas, aceitar o acordo, nem mudar os ajustes do Negociador;
  - enviar WhatsApp, e-mail ou mensagem pelo Instagram, nem publicar no Instagram;
  - ver qualquer coisa de outro corretor.

### Endereço do seu agente

O endereço termina em `/mcp/apps/portal_corretor` (a tela mostra o completo, com **Copiar**). É o mesmo
para todos os corretores: quem diz que é você é o acesso (token) que a equipe da plataforma te entrega.

### Como ativar

1. **Peça a ativação à equipe da plataforma.** O botão **Copiar pedido** copia o texto com o seu nome,
   e-mail, conta e o acesso escolhido (**Só leitura**, recomendado, ou **Leitura e escrita**). Campo que o app
   não sabe fica entre chaves, para você preencher.
2. **A equipe te manda, por um canal seguro, a configuração pronta com o seu acesso (token).** O token é
   como uma senha: não cole em conversas, e-mails abertos nem no app. **O app nunca pede o seu token.**
3. **Cole a configuração no seu agente.**
   - **Claude (aplicativo no computador ou Claude Code):** adicione um servidor MCP do tipo HTTP com o
     endereço acima e o cabeçalho `Authorization: Bearer <seu token>`. A equipe já manda isso pronto.
   - **ChatGPT:** em Configurações › Conectores, adicione um conector personalizado com o endereço acima. Se
     o ChatGPT da sua conta não aceitar o cabeçalho de acesso, use o Claude por enquanto; a equipe avisa.
4. **Teste:** pergunte ao agente "Quem esfriou esta semana?". Ele deve responder só com clientes seus.

### Se algo der errado

- O agente diz que não tem acesso: confira se colou a configuração inteira; o acesso pode ter vencido.
  Peça um novo à equipe.
- Ele não consegue cadastrar nada: seu acesso é só de leitura. Peça acesso de escrita, se quiser.
- Perdeu o celular ou o computador com o agente: peça à equipe para **revogar** o acesso na hora.
- Atende mais de uma conta: o agente precisa dizer qual conta usar; peça isso a ele.

O Meu agente não tem interruptor nem limite dentro do app: o controle é o token (só leitura, e a equipe
revoga quando você pedir).

## Para a equipe da plataforma: ativar o agente de um corretor

O corretor é usuário externo e **não emite o próprio token** (a plataforma devolve `403` a externo em
"Seus próprios tokens"). No piloto, a equipe emite (ativação assistida).

1. **Pré-requisitos da instância:**
   - servidor MCP ligado (Admin › MCP, alçada **Segurança**, variável `URBIVERSO_MCP_ATIVO`);
   - URL pública da instância configurada: sem ela o botão **+ Servidor MCP** não aparece.
2. **Confirme** que o corretor tem o papel `corretor` no app e está numa conta (Equipe da plataforma ›
   Corretores).
3. **Quem tem a alçada Usuários** abre o usuário do corretor em Admin › Usuários › Tokens e usa
   **+ Servidor MCP**:
   - endereço: Apps › Portal do Corretor;
   - **somente leitura ligado**, a menos que o corretor tenha pedido escrita;
   - prazo de **90 dias** (suposição do piloto);
   - escopo de alçadas vazio (externo não tem alçada).

   **Criar token** mostra a configuração pronta do cliente (Claude Code e outros).
4. **Mande a configuração ao corretor por canal seguro**, nunca por e-mail aberto, e não a guarde no app.
5. **Teste junto com o corretor:** "Quem esfriou esta semana?" deve listar só clientes dele.
6. **Revogar:** na mesma tela de Tokens, **Revogar**. O corte é imediato.
7. **Registro:** anote, fora do app, quem recebeu, quando, com que modo e o prazo.

Somente leitura é **imutável**: para passar à escrita, emita um token novo e revogue o antigo.
