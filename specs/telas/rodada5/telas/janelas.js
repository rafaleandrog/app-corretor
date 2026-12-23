// Rodada 5 — janelas e criação rápida (roteiro § 8 e § 3.5): Assistente, Buscar, Criar, Nova tarefa, Nova visita e
// Novo cliente. Toda tela aqui é uma tela já aprovada (Início, Clientes ou a ficha do cliente) com uma janela por cima.
// Destino no app: frontend/telas/assistente.ts, frontend/atalhos.ts (Buscar), frontend/criar.ts e frontend/telas/clientes.ts.
import { html, nothing } from 'lit';
import { ref } from 'lit/directives/ref.js';
import { pagina, duas, abas, linha, lista, miniatura, celular, CORRETOR, IMOVEIS } from './_comum.js';
import { telas as telasInicio, ABAS_INICIO, subtituloInicio, tresNumeros, cartaoParaVoce, cartaoAgenda, cartaoAgentesHoje } from './inicio.js';
import { telas as telasClientes } from './clientes.js';
import { telas as telasCliente } from './cliente.js';

// ---------------------------------------------------------------- as telas que ficam por baixo
/** A tela já aprovada, tal como está no módulo dela (a janela abre por cima, sem mudar nada embaixo). */
const aprovada = (modulo, id) => (ctx) => modulo.find((t) => t.id === id).render(ctx);
const inicio = aprovada(telasInicio, 'Inicio');
const clientes = aprovada(telasClientes, 'Clientes');
const fichaDaAna = aprovada(telasCliente, 'Cliente');

/** O Início com o menu do Criar aberto: a mesma composição de inicio.js, repetida aqui só porque `criarAberto` é da `pagina()`. */
const inicioComCriarAberto = () => pagina({ titulo: 'Início', subtitulo: subtituloInicio, criarAberto: true,
  corpo: abas(ABAS_INICIO, 'Hoje', duas({ slot: 'Hoje',
    esquerda: html`${tresNumeros()}${cartaoParaVoce()}`,
    direita: html`${cartaoAgenda()}${cartaoAgentesHoje()}` })) });

/** Fileira de atalhos de escolha única (`urbi-chips-atalho`); `ativo` vazio = nenhum escolhido. */
const atalhos = (opcoes, ativo) => html`<urbi-chips-atalho .opcoes=${opcoes.map((o) => ({ id: o, rotulo: o }))} ativo=${ativo}></urbi-chips-atalho>`;

// ---------------------------------------------------------------- Assistente
const EU = 7, ASSISTENTE = -1;
/** A conversa de exemplo, no formato `ChatMensagem` do `urbi-chat` (o mesmo que assistente.ts já monta). */
const CONVERSA = [
  { id: 1, autorId: EU, autorNome: CORRETOR.nome, texto: 'O que falta para fechar com a Ana?', criadoEm: '2026-12-23T09:41:00' },
  { id: 2, autorId: ASSISTENTE, autorNome: 'Assistente', autorIcone: 'fa-solid fa-wand-magic-sparkles', texto: 'Falta a sua resposta à contraproposta de R$ 1.390.000, que vence hoje às 18h. Depois vêm a minuta do contrato e a certidão do imóvel.', criadoEm: '2026-12-23T09:41:08' },
  { id: 3, autorId: EU, autorNome: CORRETOR.nome, texto: 'Crie uma tarefa para pedir a certidão do imóvel amanhã às 9h.', criadoEm: '2026-12-23T09:42:00' },
];
/** As três perguntas da tela aberta (comum/assistente.ts, PERGUNTAS_SUGERIDAS['/clientes']); só com a conversa vazia. */
const PERGUNTAS = ['Como mando uma seleção de imóveis para o cliente?', 'Como registro o consentimento do cliente?', 'Como importo uma planilha de contatos?'];

/** O assunto da conversa vem da tela aberta (a ficha avisa quem é: `lembrarContato`); "Tirar" volta à conversa geral. */
const sobre = (nome) => html`<urbi-linha justificar="entre" alinhar="centro">
  <urbi-badge>Sobre: ${nome}</urbi-badge>
  <urbi-botao variante="texto" pequeno>Tirar</urbi-botao>
</urbi-linha>`;

/**
 * Só para a captura: mostra a conversa rolada até o fim, como o corretor a vê. No app, a cada mensagem nova, a tela
 * chama `scrollIntoView` no último elemento do corpo da janela (o `urbi-chat` ali não tem rolagem própria).
 */
const noFim = ref((el) => el && setTimeout(() => el.scrollIntoView({ block: 'end' }), 250));

/** O que o Assistente propõe fazer: nada é feito sem o corretor confirmar (spec 10.2). */
const vouFazerIsto = (resumo) => html`<urbi-card ${noFim} titulo="Vou fazer isto" icone="fa-solid fa-circle-question">
  <urbi-prosa>${resumo}</urbi-prosa>
  <urbi-prosa papel="secundario">Nada é feito sem a sua confirmação.</urbi-prosa>
  <urbi-linha><urbi-botao variante="primario" icone="fa-solid fa-check">Criar a tarefa</urbi-botao><urbi-botao variante="fantasma">Cancelar</urbi-botao></urbi-linha>
</urbi-card>`;

/** O campo de escrever fica no rodapé da janela, fora da rolagem; `audio` liga o microfone quando a instância tem o slot de áudio. */
const campoDoAssistente = () => html`<urbi-redator slot="rodape" expandir audio enter-envia chave-audio="portal_corretor:assistente" placeholder="Pergunte ou peça algo"></urbi-redator>`;

/**
 * A janela do Assistente (`painelAssistente` em assistente.ts deixa de ser coluna e passa a ser isto): flutua à direita,
 * não bloqueia a tela e, no celular, vira folha de baixo. A conversa é o `urbi-chat` sem o campo (`sem-redator`), com a
 * altura natural dele: quem rola é o corpo da janela.
 */
const janelaAssistente = ({ conversa = CONVERSA, proposta = '' } = {}) => html`<urbi-janela aberta titulo="Assistente" arrastavel>
  ${sobre('Ana Ribeiro')}
  ${conversa.length
    ? html`<urbi-chat sem-redator .itens=${conversa} .usuarioAtualId=${EU}></urbi-chat>`
    : html`<urbi-prosa papel="secundario">Pergunte sobre o app ou peça algo. Nada é feito sem a sua confirmação.</urbi-prosa>
      ${atalhos(PERGUNTAS, '')}`}
  ${proposta ? vouFazerIsto(proposta) : nothing}
  ${campoDoAssistente()}
</urbi-janela>`;

// ---------------------------------------------------------------- Buscar
/** Um grupo de resultados: o nome do grupo e as linhas (título e uma linha de apoio, só com o que `GET /busca` já devolve). */
const grupo = (titulo, itens) => html`<urbi-stack>
  <urbi-prosa papel="secao">${titulo}</urbi-prosa>
  ${lista(itens, { clicavel: true })}
</urbi-stack>`;

/**
 * A busca global (`abrirBusca` em atalhos.ts deixa de ser o formulário de um campo): o campo e os resultados de
 * `GET /busca?q=` em três grupos. A tecla `/` abre; Enter abre o primeiro resultado.
 */
const janelaBuscar = () => html`<urbi-janela aberta titulo="Buscar" ancora="centro" largura="560" focar-ao-abrir>
  <urbi-input icone="fa-solid fa-magnifying-glass" valor="ana" placeholder="Nome, telefone, e-mail, código ou bairro"></urbi-input>
  ${grupo('Clientes', [
    linha({ inicio: html`<urbi-avatar nome="Ana Ribeiro" tamanho="40"></urbi-avatar>`, titulo: 'Ana Ribeiro', apoio: '(61) 99999-0101 · ana.ribeiro@exemplo.com' }),
    linha({ inicio: html`<urbi-avatar nome="Juliana Prado" tamanho="40"></urbi-avatar>`, titulo: 'Juliana Prado', apoio: '(61) 99999-0102 · juliana.prado@exemplo.com' }),
  ])}
  ${grupo('Imóveis', [linha({ inicio: miniatura(), titulo: 'Casa 3 quartos · Vila Planalto', apoio: 'IM-0005 · Publicado' })])}
  ${grupo('Negociações', [
    linha({ inicio: miniatura('fa-solid fa-file-signature'), titulo: `Ana Ribeiro · ${IMOVEIS[0].nome}`, apoio: 'NG-0002 · Aguardando você' }),
    linha({ inicio: miniatura('fa-solid fa-file-signature'), titulo: `Juliana Prado · ${IMOVEIS[1].nome}`, apoio: 'NG-0001 · Aguardando proprietário' }),
  ])}
  ${celular() ? nothing : html`<urbi-prosa slot="rodape" papel="fraco">Enter abre o primeiro resultado</urbi-prosa>`}
</urbi-janela>`;

// ---------------------------------------------------------------- criação rápida (urbi-modal)
/** Campo de busca de cliente ou imóvel sem ir ao servidor (no app: `.buscar` chama `/contatos` ou `/imoveis`, como em criar.ts). */
const escolher = ({ rotulo, placeholder, id = null, nome = '', obrigatorio = false }) => html`<urbi-seletor-objeto rotulo=${rotulo} placeholder=${placeholder}
  .valor=${id} rotulo-valor=${nome} ?obrigatorio=${obrigatorio} .buscar=${async () => []}></urbi-seletor-objeto>`;

/** O rodapé de toda criação rápida: o que fica à esquerda (opcional), Cancelar e UMA ação principal. No celular, o da esquerda sobe uma linha. */
const rodapeModal = (acao, antes = nothing) => {
  const botoes = html`<urbi-linha justificar="fim"><urbi-botao variante="fantasma">Cancelar</urbi-botao><urbi-botao variante="primario">${acao}</urbi-botao></urbi-linha>`;
  if (antes === nothing) return botoes;
  return celular() ? html`${antes}${botoes}` : html`<urbi-linha justificar="entre" alinhar="centro">${antes}${botoes}</urbi-linha>`;
};

/** Nova tarefa (novidade de fluxo N3; opção nova do Criar em criar.ts). Grava em `POST /atividades`. */
const modalNovaTarefa = () => html`<urbi-modal title="Nova tarefa" maxWidth="480px">
  <urbi-stack>
    <urbi-input label="O que fazer" obrigatorio valor="Confirmar o fotógrafo da Cobertura"></urbi-input>
    <urbi-select label="Tipo" valor="Tarefa" .opcoes=${['Tarefa', 'Ligação', 'Reunião', 'Retorno'].map((t) => ({ valor: t, rotulo: t }))}></urbi-select>
    ${atalhos(['Hoje', 'Amanhã', 'Escolher o dia e a hora'], 'Hoje')}
    ${escolher({ rotulo: 'Cliente (opcional)', placeholder: 'Nome ou telefone' })}
    ${rodapeModal('Salvar tarefa')}
  </urbi-stack>
</urbi-modal>`;

/** Nova visita: os campos de hoje (`novaVisita` em criar.ts), agora numa janela própria. Grava em `POST /atividades`. */
const modalNovaVisita = () => html`<urbi-modal title="Nova visita" maxWidth="480px">
  <urbi-stack>
    ${escolher({ rotulo: 'Cliente', placeholder: 'Nome ou telefone', id: 4, nome: 'Fernanda Souza', obrigatorio: true })}
    ${escolher({ rotulo: 'Imóvel (opcional)', placeholder: 'Código, bairro ou título', id: 3, nome: 'Lote 450 m² · Reserva do Colorado' })}
    <urbi-grid min="140px" sem-expandir>
      <urbi-input-data label="Dia" obrigatorio valor="2026-12-26"></urbi-input-data>
      <urbi-input label="Hora" tipo="time" valor="15:00"></urbi-input>
    </urbi-grid>
    <urbi-input label="Local (opcional)" placeholder="Se for diferente do endereço do imóvel"></urbi-input>
    ${rodapeModal('Marcar visita')}
  </urbi-stack>
</urbi-modal>`;

/** As origens do cadastro à mão, as mesmas de hoje (`OPCOES_ORIGEM_NOVO` em clientes.ts). */
const ORIGENS = ['Indicação', 'WhatsApp', 'Instagram', 'Portal imobiliário', 'Placa', 'Evento', 'Outro'];

/** Novo cliente (roteiro § 3.5; `novoContato` em clientes.ts): cadastro numa janela, sem sair da tela. Grava em `POST /contatos`. */
const modalNovoCliente = () => html`<urbi-modal title="Novo cliente" maxWidth="560px">
  <urbi-stack>
    <urbi-input label="Nome" obrigatorio valor="Marcos Teles"></urbi-input>
    <urbi-grid min="200px" sem-expandir>
      <urbi-input label="WhatsApp ou telefone" tipo="tel" obrigatorio valor="(61) 9 9777-4321" placeholder="(61) 99999-9999"></urbi-input>
      <urbi-input label="E-mail" tipo="email" placeholder="nome@exemplo.com"></urbi-input>
    </urbi-grid>
    <urbi-input label="O que procura (opcional)" placeholder="Ex.: casa de 4 quartos no Jardim Botânico"></urbi-input>
    <urbi-textarea label="Anotação (opcional)" rows="2"></urbi-textarea>
    <urbi-select label="Como chegou" valor="Indicação" .opcoes=${ORIGENS.map((o) => ({ valor: o, rotulo: o }))}></urbi-select>
    ${atalhos(['Comprador', 'Proprietário'], 'Comprador')}
    <urbi-stack>
      <urbi-checkbox label="A pessoa aceitou receber mensagens"></urbi-checkbox>
      <urbi-prosa papel="dica">Você só guarda o contato de quem sabe disso (LGPD).</urbi-prosa>
    </urbi-stack>
    ${rodapeModal('Salvar cliente', html`<urbi-checkbox label="Criar outro em seguida"></urbi-checkbox>`)}
    <urbi-linha justificar="centro"><urbi-botao variante="texto" icone="fa-regular fa-paste">Colar uma conversa e deixar o Mensageiro cadastrar</urbi-botao></urbi-linha>
  </urbi-stack>
</urbi-modal>`;

// ---------------------------------------------------------------- telas
/** Toda tela deste arquivo tem janela, modal ou menu aberto: a captura pega a janela inteira do navegador. */
const tela = (id, titulo, render) => ({ id, titulo, grupo: 'Janelas', arquivo: 'janelas.js', sobreposta: true, render });

export const telas = [
  tela('Assistente', 'Assistente · conversa com ação proposta', (ctx) => html`${fichaDaAna(ctx)}${janelaAssistente({ proposta: 'Criar a tarefa “Pedir a certidão do imóvel” para amanhã, 9h, ligada a Ana Ribeiro.' })}`),
  tela('Assistente-vazio', 'Assistente · conversa vazia', (ctx) => html`${fichaDaAna(ctx)}${janelaAssistente({ conversa: [] })}`),
  tela('Buscar', 'Buscar', (ctx) => html`${inicio(ctx)}${janelaBuscar()}`),
  tela('Criar', 'Criar · menu aberto', () => inicioComCriarAberto()),
  tela('Nova-tarefa', 'Nova tarefa', (ctx) => html`${inicio(ctx)}${modalNovaTarefa()}`),
  tela('Nova-visita', 'Nova visita', (ctx) => html`${inicio(ctx)}${modalNovaVisita()}`),
  tela('Novo-cliente', 'Novo cliente', (ctx) => html`${clientes(ctx)}${modalNovoCliente()}`),
];
