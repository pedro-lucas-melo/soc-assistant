# Dicionário de campos do laboratório

Documento de exemplo para ingestão em uma base de apoio. Todos os nomes de agentes e regras dos exemplos são fictícios.

## Origem e período

O campo `timestamp` representa a data e hora do evento. O campo `agent.name` identifica o agente que enviou o alerta. Os nomes de teste são `lab-01` e `lab-02`.

## Serviço de colaboração

Para perguntas sobre o Google Workspace, procure o valor `google_workspace` no campo `rule.groups`. No simulador, use o parâmetro `fonte` com o valor `workspace`.

## Regras e criticidade

O código da regra está em `rule.id`, o texto em `rule.description` e o nível em `rule.level`. A convenção do laboratório considera crítico o nível 15 ou superior. Para consultar esse grupo, use `nivelMinimo` igual a 15.

## Referência para rankings

Agrupe por `rule.description` quando a pergunta for sobre descrições frequentes. Use `rule.id` quando precisar distinguir códigos que possam compartilhar a mesma descrição. Para distribuição por equipamento, use `agent.name`.
