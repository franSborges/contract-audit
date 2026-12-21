# Uso de Inteligência Artificial

Ferramenta utilizada: ChatGPT

## 01 - Planejamento do desafio

### Prompt (resumo)

Analisar a documentação do desafio técnico, considerando
a trilha Full Stack Pleno, e organizar a implementação
em etapas funcionais e testáveis, priorizando os
entregáveis obrigatórios.

### Aplicação
- Organização das etapas de desenvolvimento.
- Identificação dos requisitos funcionais.
- Definição dos cenários de teste.
- Geração de dados sintéticos para as tabelas de origem.

## 02 - Configuração do ambiente

### Prompt (resumo)

Conduzir a implementação em formato de pair programming,
priorizando soluções simples, explicando as decisões
técnicas e documentando cada etapa.

### Aplicação
- Configuração do PostgreSQL com Docker Compose.
- Organização das variáveis de ambiente.
- Preparação dos dados de origem.

## 03 - Configuração do backend e modelagem inicial

### Prompt (resumo)

Configurar NestJS e Prisma 7 com PostgresSQL e iniciar a modelagem das entidades responsáveis pelos contratos e pelo isolamento entre regionais.

### Aplicação
- Configuração do Prisma Client.
- Implementação do PrismaService e PrismaModule.
- Modelagem de Regional e Contract.
- Definição do relacionamento e índice por regional.


## 04 - Modelagem temporal e resolução de preços

### Prompt (resumo)

Modelar documentos, eventos jurídicos e histórico de
preços unitários, considerando vigências sobrepostas e
a competência da execução dos serviços.

### Aplicação
- Modelagem das entidades de histórico contratual.
- Implementação da função resolvePrice.
- Criação de testes unitários baseados nos dados sintéticos.


## 05 - Cálculo de divergências financeiras

### Prompt (resumo)

Modelar medições e movimentações financeiras e implementar
o cálculo determinístico de divergências, considerando
preços históricos, estornos e faturas sem boletim.

### Aplicação

- Modelagem de Measurement e InvoiceMovement.
- Implementação da função calculateAudit.
- Reutilização da resolução temporal de preços.
- Testes unitários das regras financeiras.


## 06 - Ingestão e persistência dos dados

### Prompt (resumo)

Importar os dados das cinco origens para o PostgreSQL e validar
os cálculos sem duplicar registros ao executar a seed novamente.

### Aplicação

- Mapeamento dos dados de `data/origens.json` para os modelos do Prisma.
- Importação em uma transação com `createMany` e `skipDuplicates`.
- Correção do escopo das variáveis da seed e instalação do `tsx`.
- Conferência das diferenças dos três boletins após duas execuções.

### Ajustes manuais

A preencher após revisão e validação local.