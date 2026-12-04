---
titulo: Conectar seu agente
descricao: Como ligar o seu Claude ou ChatGPT ao Portal do Corretor pelo servidor MCP, e o roteiro da equipe da plataforma para ativar o agente de um corretor.
---

# Conectar seu agente

## Para o corretor

Em **Ajustes › Agentes › Meu agente** (também em `/ajustes?aba=conectar-agente`) está o passo a passo.
Conecte o seu Claude ou ChatGPT ao Portal do Corretor. Ele consulta seus clientes, imóveis e agenda
conversando com você, como se fosse você. Com acesso de escrita, ele também grava, mas só o que está nas listas
do que ele pode; cada uma dessas ações é uma requisição a uma rota do próprio app, com o seu acesso, e passa pelas
mesmas regras e checagens de qualquer pedido seu. Com o acesso só de leitura, não grava nada. Ele nunca vê o mandato das negociações e alcança só as
contas a que você mesmo tem acesso.

### O que ele pode e o que não pode

O agente só faz o que está nas listas abaixo, e não tudo o que as telas fazem: enviar mensagem numa conversa
ou editar a sua Página, por exemplo, ficam só na tela. O que está nas listas é pedido a uma rota do próprio
app, com o seu acesso, e por isso passa pelas mesmas regras e checagens de qualquer pedido seu. Abrir uma conversa pelo agente
só lê: não a marca como lida, como a tela faz.

- **Pode, com acesso só de leitura (o padrão):**
  - procurar e abrir clientes, imóveis e empreendimentos;
  - buscar no app;
  - ver o funil, o Hoje e os números;
  - ver as atividades e a agenda;
  - ver as peças do Estúdio, a sua Página e os envios;
  - ver as conversas;
  - ver as regras de automação da conta;
  - ler a ajuda do app.
- **Pode também, se você pedir acesso de escrita:**
  - cadastrar e editar clientes;
  - cadastrar e editar negócios;
  - agendar e editar atividades e registrar o retorno de visita;
  - cadastrar e editar imóveis e empreendimentos;
  - registrar abordagem feita e nota na linha do tempo do cliente, ou pular a abordagem de hoje;
  - remover clientes, negócios, atividades, imóveis e empreendimentos.
- **Nunca pode:**
  - ver o mandato das negociações: o ponto de recuo, o alvo e a BATNA do vendedor;
  - entrar numa conta a que você não tem acesso, como a de outro corretor que você não atende;
  - gravar qualquer coisa com o acesso só de leitura.

**Se você atende mais de uma conta**, o token age como você em todas elas: o agente alcança cada conta a
que você tem acesso. Em cada pedido ele tem de dizer qual conta usar; sem isso, o app recusa. Confira se é a
conta certa.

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
- Atende mais de uma conta: o token age como você em todas as contas a que você tem acesso, e o agente
  alcança todas elas. Em cada pedido ele tem de dizer qual conta usar (sem isso o app recusa); confira se é
  a conta certa.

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
