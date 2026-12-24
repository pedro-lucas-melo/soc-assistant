# Assistente de SOC para consultar o Wazuh em português

**n8n · LangChain · Groq · Wazuh Indexer · OpenSearch · Qdrant · Ollama · Redis**

> **Analista** — Quantos alertas críticos tivemos hoje?  
> **Assistente** — Hoje foram 2 alertas críticos.  
> **Analista** — E ontem?  
> **Assistente** — Ontem houve 1 alerta crítico.

Esses números vêm da [amostra fictícia](exemplos/laboratorio.json). A segunda pergunta ilustra a principal decisão do projeto. A conversa preserva o filtro de criticidade, muda a janela de tempo e solicita uma nova contagem.

## O projeto original

Desenvolvi um portal de consulta para que analistas pudessem investigar alertas em linguagem natural. O agente do n8n, com componentes LangChain e um modelo servido pela Groq, escolhia entre três ferramentas. O acesso ao Wazuh Indexer era de leitura.

| Ferramenta | Pergunta que ela resolve | Fonte |
| --- | --- | --- |
| `base_apoio` | Qual campo identifica essa fonte de dados? | Dicionário de campos recuperado do Qdrant |
| `consultar_alertas` | Quantos eventos ocorreram? Quais foram as regras mais frequentes? | Totais e agregações do Indexer |
| `listar_alertas` | Quais foram os últimos eventos de um agente? | Documentos do Indexer, ordenados por horário |

### De onde vem cada resposta

```mermaid
flowchart TD
  P["Portal autenticado"] --> A["Agente no n8n"]
  A <--> M["Redis · contexto por usuário e conversa"]
  A <--> L["Groq · interpretação da pergunta"]
  A --> D{"Precisa entender um campo?"}
  D -->|Sim| R["Base de apoio no Qdrant"]
  R --> F["Selecionar filtros e período"]
  D -->|Não| F
  F --> T{"Tipo de resposta"}
  T -->|Total ou ranking| C["Consultar alertas"]
  T -->|Eventos recentes| E["Listar alertas"]
  C --> W["Wazuh Indexer · somente leitura"]
  E --> W
  W --> S["Conferir o retorno e responder"]
```

### Como entra o RAG

Um fluxo de ingestão recebia o dicionário de campos por formulário. O carregador dividia o documento em trechos e preservava o nome da fonte como metadado. O Ollama gerava embeddings com `nomic-embed-text`. O Qdrant armazenava os vetores e recuperava os trechos relevantes para a pergunta.

Por exemplo, uma consulta sobre o Google Workspace podia recuperar a associação entre essa fonte e o grupo `google_workspace`. Com o campo identificado, a ferramenta estruturada consultava o período solicitado. A contagem vinha do Indexer. A base vetorial guardava documentação de apoio.

### Como o portal evoluiu

O chat inicial permitia conversar e retomar o contexto no mesmo navegador. A versão seguinte incluiu login individual, criação administrativa de contas, lista de conversas e retomada do histórico. O Redis mantinha a memória com expiração configurada. O portal associava a sessão ao usuário autenticado.

Testei com duas contas distintas. A segunda conta conseguia abrir a própria conversa. Ao informar o identificador de uma conversa da primeira, as tentativas de ler o histórico e de continuar a conversa foram recusadas. Esse teste cobriu as duas operações diretamente pela API, além da separação visual na página.

## O que aprendi durante a implementação

| Problema observado | Decisão |
| --- | --- |
| O modelo às vezes produzia JSON inválido ao listar eventos. | Separei contagem e listagem em ferramentas com corpos de consulta definidos no n8n e parâmetros simples. |
| A consulta usava meia-noite, mas a resposta dizia “últimas 24 horas”. | Conferi a expressão de data renderizada e comparei a janela enviada com o texto exibido. A demonstração deriva o rótulo da própria janela. |
| Uma pergunta repetida podia reutilizar números do histórico. | Passei a pedir uma nova consulta a cada pergunta sobre alertas. A memória serve para recuperar os filtros da conversa. |
| O chat do editor reutilizou um identificador durante os testes. | Conferi os identificadores de sessão e repeti o teste no chat hospedado. Depois validei a autorização no portal com contas diferentes. |
| O ranking mostrava apenas os grupos mais frequentes. | Separei o total informado pelo Indexer da soma das linhas exibidas e mantive a distinção entre contagens exatas e limites informados pela busca. |

## O que dá para executar aqui

Este repositório contém uma **reconstrução da camada de consultas**. O portal original e suas integrações externas estão documentados acima. A demonstração substitui a interpretação do modelo por parâmetros predefinidos e o Indexer por uma amostra local. A recuperação vetorial, o login e o Redis ficam fora da simulação.

**Com Node.js 20 ou superior**

```sh
node validar.mjs
node validar.mjs --detalhes
```

O segundo comando mostra a pergunta, o corpo da consulta e a resposta simulada. O [módulo de consultas](consultas.mjs) aceita parâmetros estruturados, limita a listagem e permite fim exclusivo também nas listas. Essa última opção é uma melhoria da demonstração. O fluxo original de listagem descrito no projeto recebia apenas o início.

**Com n8n em laboratório**

Importe [laboratorio.json](workflows/laboratorio.json), mantenha o fluxo inativo e execute o gatilho manual. No nó final, compare os cinco itens com a tabela. O fluxo usa apenas o gatilho e dois nós de código, sem credenciais ou chamadas externas.

| Cenário da amostra | Resultado esperado |
| --- | --- |
| Críticos hoje | 2 |
| Continuação sobre ontem, mantendo o nível crítico | 1 |
| Google Workspace hoje | 3 |
| Três regras mais frequentes nas últimas 24 horas | 8 eventos, distribuídos em 3, 3 e 2 |
| Últimos dois eventos do agente de teste ontem | 2 exibidos de 3, do mais recente para o mais antigo |

O relógio da amostra é fixo para que os resultados sejam reproduzíveis. O simulador calcula os grupos localmente. Ele não reproduz a distribuição de dados entre nós de um cluster real.

## Materiais

- [Instruções do agente reescritas para o laboratório](instrucoes-agente.md)
- [Exemplo de dicionário para a base de apoio](dicionario.md)
- [Entradas e parâmetros dos cinco cenários](exemplos/laboratorio.json)
- [Testes da lógica e dos nós de código](validar.mjs)
