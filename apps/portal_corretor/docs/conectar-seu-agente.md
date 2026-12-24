---
titulo: Conectar seu agente
descricao: Como ligar o seu Claude ou ChatGPT ao Portal do Corretor pelo servidor MCP, e o roteiro da equipe da plataforma para ativar o agente de um corretor.
---

# Conectar seu agente

## Para o corretor

Em **Ajustes › Agentes › Meu agente** (também em `/ajustes?aba=conectar-agente`), aba **Conectar**, está o passo a passo.
Conecte o seu Claude ou ChatGPT ao Portal do Corretor. Ele consulta seus clientes, imóveis e agenda
conversando com você, como se fosse você. Com acesso de escrita, ele também grava, mas só o que está nas listas
do que ele pode; cada uma dessas ações é uma requisição a uma rota do próprio app, com o seu acesso. Com o acesso
só de leitura, não grava nada. Ele nunca vê o mandato das negociações e alcança só as
contas a que você mesmo tem acesso.

### O que ele pode e o que não pode

- **Pode, com acesso só de leitura (o padrão):**
  - procurar e abrir clientes e imóveis;
  - buscar no app;
  - ver o funil, o Início e os números;
  - ver as atividades e a agenda;
  - ver as peças do Estúdio, a sua Página e os envios;
  - ver as conversas;
  - ver as regras de automação da conta;
  - ler a ajuda do app.
- **Pode também, se você pedir acesso de escrita:**
  - cadastrar e editar clientes;
  - cadastrar e editar negócios;
  - agendar e editar atividades e registrar o retorno de visita;
  - cadastrar e editar imóveis;
  - registrar abordagem feita e nota na linha do tempo do cliente, ou pular a abordagem de hoje;
  - remover clientes, negócios, atividades e imóveis.
- **Nunca pode:**
  - ver o mandato das negociações: o ponto de recuo, o alvo e a BATNA do vendedor;
  - entrar numa conta a que você não tem acesso;
  - gravar qualquer coisa com o acesso só de leitura.

**Se você atende mais de uma conta**, o token age como você em todas elas: o agente alcança cada conta a
que você tem acesso. Em cada pedido ele tem de dizer qual conta usar; sem isso, o app recusa. Confira se é a
conta certa.

### Endereço do seu agente

O endereço termina em `/mcp/apps/portal_corretor` (a tela mostra o completo, com **Copiar**). É o mesmo
para todos os corretores: quem diz que é você é o acesso (token) que a equipe da plataforma te entrega.

**Empreendimentos ficam num endereço à parte:** `/mcp/apps/portal_corretor/empreendimentos`. Se o seu agente
precisa ver, cadastrar, editar ou remover empreendimentos, acrescente no seu cliente de IA mais um servidor com
esse endereço e o mesmo acesso (token). As regras são as mesmas: conta, e gravar só com acesso de escrita. O
endereço principal não os traz porque a plataforma recomenda no máximo 35 ferramentas por endereço.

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

## Porteiro, Mensageiro e Negociador

Além do Meu agente (o seu Claude ou ChatGPT, que age como você), a sua conta pode ter três agentes que
trabalham para você: o **Porteiro**, o **Mensageiro** e o **Negociador** (o que cada um faz está em
[Agentes](agentes.md#os-agentes-como-usuarios-de-servico)). Cada um roda na sua conta de IA, fora do app, e
conecta como um usuário de serviço da sua conta, com o token dele.

### Para a equipe da plataforma: conectar as três personas

1. **Pré-requisitos:** os do Meu agente (servidor MCP ligado e URL pública) e a política "permite contas
   multi-usuário" ligada na instância (são três usuários a mais na conta do corretor).
2. **Crie três usuários externos na conta do corretor** (alçadas Usuários e Contas), um por persona, e dê a
   cada um o papel dele no Portal do Corretor, nível escrita: `porteiro`, `mensageiro` ou `negociador_ia`.
   Nunca dê `corretor` nem `negociador` a um agente: o papel `negociador` é da pessoa.
3. **Emita um token por persona**, com **Gerar novo token**, em Admin › Acesso › Tokens ou na aba Tokens do
   usuário da persona, em Admin › Acesso › Usuários (é o mesmo componente; não há fluxo à parte para MCP), com
   escrita (sem a opção somente leitura). O token é o mesmo para todos os endereços do servidor MCP; a persona
   usa o endereço dela no cliente:

   | Persona | Endereço MCP | Ferramentas |
   |---|---|---|
   | Porteiro | `/mcp/apps/portal_corretor/agentes/porteiro` | `agentes_porteiro_fila_ler`, `agentes_envelope_classificar` |
   | Mensageiro | `/mcp/apps/portal_corretor/agentes/mensageiro` | `agentes_mensageiro_fila_ler`, `agentes_envelope_contexto_ler`, `agentes_imoveis_buscar`, `agentes_envelope_planejar` |
   | Negociador | `/mcp/apps/portal_corretor/agentes/negociador` | `agentes_negociador_fila_ler`, `agentes_negociacao_ler`, `agentes_negociacao_movimento` |

   As ferramentas que gravam, `agentes_envelope_classificar` (a classificação) e `agentes_envelope_planejar` (o
   plano), vão marcadas como **destrutivas** no MCP: o cliente do agente pode pedir confirmação antes de
   executá-las. Elas mudam o estado do registro e não têm volta pela mesma ferramenta.

   `/mcp/apps/portal_corretor/agentes` traz as nove. A lista não é cortada por papel: uma persona vê a
   ferramenta da outra, mas a rota responde 403.
4. **Aviso de trabalho novo:** cada registro novo publica `entrada_recebida` (só o número). A persona pode se
   inscrever nele; a fila (`agentes_*_fila_ler`) é a reserva, consultada de tempos em tempos.
5. **Mande a configuração ao corretor por canal seguro** e registre, fora do app, quem recebeu e o prazo.
   Revogar é na mesma tela de Tokens. Até o agente se conectar, o app segue com a regra fixa.
6. **Prazo e limite:** a persona tem 10 minutos para tratar cada item; depois disso a entrada vai ao corretor
   pela regra e a resposta atrasada recebe 409. Cada persona tem um limite de respostas por dia (Porteiro 1.000,
   Mensageiro 300, Negociador 300); no limite, a rota responde **429 `LIMITE_DIA`** e a entrada vai ao
   corretor. Toda chamada às rotas da persona conta como sinal de que ela está no ar
   ([Agente parado e limite do dia](agentes.md#agente-parado-e-limite-do-dia)).

### O que cada rota recebe e devolve

Todas exigem o papel da persona e a conta; o que não é da conta da persona, ou não foi destinado a ela, responde
404. O que vem fora do formato responde 422 com `detalhes` e não muda o item (a chamada, porém, já conta como sinal de que a persona está no ar). O mesmo envio repetido responde
200 com `repetida` ou `repetido`; outro envio para o mesmo item já tratado responde 409.

As filas (`/agentes/porteiro/fila` e `/agentes/mensageiro/fila`, `/agentes/negociador/fila`) e a busca de
imóveis (`/agentes/imoveis`) são paginadas: `limite` (padrão 100, de 1 a 500) e `cursor` (o `proximo_cursor` da
página anterior, sem alterar). A resposta mantém as chaves e acrescenta `proximo_cursor` (`null` na última
página). `limite` fora de 1 a 500 responde 400 `LIMITE_INVALIDO`; `cursor` sem a forma de um `proximo_cursor` responde 400
`CURSOR_INVALIDO`. O cursor não é assinado: só a forma é conferida, então alterá-lo sem quebrar a forma não é
detectado. Não o altere. As filas vêm da mais antiga para a mais nova; os imóveis, do mais recente na Página.

- **Porteiro**
  - `GET /agentes/porteiro/fila?limite=20` → `{ persona, total, itens: [{ id, recebido_em, canal, remetente: { papel }, evento, entrada: { texto, de_terceiro: true, aviso } (se citar o mandato do cliente: `{ texto: null, de_terceiro: true, retida: true, aviso }`), imovel_citado: { codigo, titulo } }], proximo_cursor }`.
  - `PATCH /agentes/envelopes/:id/classificacao` com `{ intencao, tipo_acao, urgencia, sensibilidade, destino, certeza, resumo }`
    (o JSON Schema da classificação, sem campo a mais) → `{ id, estado, destino }`: `a_planejar` (Mensageiro ou
    Negociador), `escalada` (você) ou `executada` (registrar, lembrar, avisar, ignorar; ignorar vira registrar
    quando o cliente tem negócio aberto).
- **Mensageiro**
  - `GET /agentes/mensageiro/fila` → os registros com `estado` `a_planejar` e `destino` `mensageiro`: `{ id, recebido_em, canal, remetente, intencao, tipo_acao, urgencia, sensibilidade, certeza, resumo, prazo_ate }`.
  - `GET /agentes/envelopes/:id/contexto` (em `conversa`, no máximo as 30 últimas mensagens que o cliente viu
    ou mandou, no portal ou no WhatsApp, da mais antiga para a mais nova; avisos internos, links do Portal,
    mensagens do sistema e envios que falharam ficam de fora. Mensagem que cita recuo, alvo ou BATNA de uma
    negociação do cliente vem retida: `{ texto: null, retida: true, aviso }`) → `{ envelope, entrada, contato: { nome, papeis, temperatura, temperatura_motivo, perfil_busca, etiquetas, proximo_passo, ultimo_contato_em, consentimento }, conversa: [{ direcao, quem, texto, em }], negociacao_em_andamento: { quem_conduz } | null, imovel_citado, fontes_liberadas }`.
  - `GET /agentes/imoveis?q=&tipo=&bairro=&quartos_min=&preco_max_c=` → `{ total, itens, so_publicados: true, proximo_cursor }`: os imóveis publicados na Página, só com o que o visitante já vê.
  - `POST /agentes/envelopes/:id/plano` com `{ passos: [{ tipo_acao, parametros: { texto?, campo?, valor?, quando?, imovel_codigos?, tipo_envio?, instrucao_negociador?, cadastro? }, fontes_citadas? }], precisa_aprovacao, motivo, certeza? }` (1 a 3 passos, sem `publicar`). Numa entrada de conversa colada pelo corretor (canal `app`, texto em `entrada`), o plano traz, como **primeiro** passo, um `cadastrar` com `parametros.cadastro = { nome?, telefone?, interesse?, origem?, anotacao? }`; o app limpa o cadastro, nunca o executa (vira cadastro sugerido, que o corretor confirma) e, sem `cadastro`, devolve a entrada ao corretor
    → `{ id, estado, passos: [{ tipo_acao, estado, por_que_parou }] }`. `estado`: `executada` (delegado e
    seguro: a resposta saiu pelo Portal), `proposta` (texto pronto em Para você), `escalada` (com você) ou
    `a_planejar` (`negociar`: passou ao Negociador, que conduz a negociação do cliente). Hoje o app executa
    sozinho responder, perguntar (`qualificar`) e retomar (`reativar`), além dos automáticos; cadastrar,
    atualizar, agendar e enviar delegados, e `pesquisar`, `avaliar` e `resumir`, vão a você com o conteúdo que
    você trouxe, em vez de executar. `lembrar` usa o `quando` pedido quando é uma hora no futuro; senão, o prazo da urgência.
    Se gravar a mensagem da resposta falhar (qualquer erro lançado, de banco ou não), a rota responde 503
    `ENVIO_FALHOU`, nada do plano é gravado e o envelope continua a planejar: reenvie o plano. Só a sincronia da
    mensagem com o portal, quando falha sem lançar erro, fica no log do app e não desfaz nada: a
    mensagem e o plano continuam gravados. O `resumo` do envelope que citar o mandato do cliente vem
    `null` com `resumo_retido: true`.
- **Negociador**
  - `GET /agentes/negociador/fila` → os registros com `estado` `a_planejar` e `destino` `negociador`, com `negociacao_id`.
  - `GET /agentes/negociacoes/:id?envelope_id=` → só negociação aberta conduzida pela IA e que não esteja
    `pausada`, `aguardando_proprietario`, `ganha` nem `perdida` (as outras respondem 404): `{ negociacao, passagem: { envelope, negociacao_id, motivo_entrada, trecho_cliente, valor_citado_c, instrucao, perfil_comprador }, mandato: { sigiloso: true, aviso, preco_pedido_c, alvo_c, recuo_c, batna_vendedor, concessoes, passo_max_pct, rodadas_max, validade, validade_contraproposta_horas, autonomia }, propostas, mensagens, objecoes, imovel, comprador }`.
    O mandato é sigiloso: alvo, recuo e BATNA nunca vão ao comprador.
  - `POST /agentes/negociacoes/:id/movimento` com `{ envelope_id, movimento, contraproposta?, mensagem?, passar_ao_corretor?, motivo?, ... }`
    (o JSON da resposta do Negociador) → `{ id, estado: "executada", enviado: true }` quando a contraproposta
    sai pelo Portal, ou `{ id, estado: "escalada", enviado: false, motivo }` quando vai a Para você.
    Só sai a contraproposta que traz `valor_c`, com **Negociar** delegado, mandato vigente em "Faz sozinho" com a
    autorização do proprietário e as 7 garantias do mandato aprovadas (as mesmas do Negociador do app); ao
    cliente vai só o texto montado pelo app, nunca a `mensagem` do agente. Aceite, mudança de mandato e envio
    abaixo do recuo não existem nesta rota. O `motivo` nunca cita recuo, alvo nem BATNA. O mesmo
    corpo reenviado (comparado inteiro, inclusive o teto estimado do comprador) responde 200 `repetido`; corpo
    diferente para o item já tratado, 409 `JA_TRATADO`.
