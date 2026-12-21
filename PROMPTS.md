# Uso de Inteligência Artificial

Ferramentas utilizadas — ChatGPT e Codex.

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

Configurar NestJS e Prisma 7 com PostgreSQL e iniciar a modelagem das entidades responsáveis pelos contratos e pelo isolamento entre regionais.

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
- Correção do escopo das variáveis da seed.
- Ajuste manual na instalação local do `tsx` e nova execução da seed.
- Conferência das diferenças dos três boletins após duas execuções.

## 07 - Modelagem de usuários e permissões

### Prompt (resumo)

Modelar usuários vinculados a uma regional e preparar contas
de auditor e leitor para os testes de acesso.

### Aplicação

- Criação do modelo `User` e do enum `UserRole`.
- Relacionamento entre `User` e `Regional`.
- Geração dos hashes de senha com `bcryptjs`.
- Inclusão de três usuários na seed e conferência no Prisma Studio.

## 08 - Autenticação com JWT

### Prompt (resumo)

Implementar o login da API e emitir um token com o perfil
e a regional cadastrados para cada usuário.

### Aplicação

- Criação do endpoint `POST /auth/login` e do `LoginDto`.
- Validação das credenciais e emissão do JWT com validade de uma hora.
- Rejeição de tentativas de definir o perfil ou a regional no login.
- Execução dos sete testes de aceite de autenticação.

## 09 - Cockpit de auditoria

### Prompt (resumo)

Implementar o frontend em Next.js, com a criação de 3 telas, seguindo os formatos de resposta
definidos para a API de auditoria.

### Aplicação

- Implementação do login e da fila de alertas por regional.
- Exibição da linha do tempo, do cálculo financeiro e da cláusula literal.
- Leitura progressiva da minuta e consulta ao assistente com fontes.
- Criação das ações de confirmação e rejeição com justificativa.
- Teste manual da interface em modo de demonstração com dados simulados.

## 10 - Autorização por perfil

### Prompt (resumo)

Proteger as rotas do NestJS com autenticação por JWT e restringir
as ações de auditoria conforme o perfil do usuário.

### Aplicação

- Implementação de `AuthGuard` e `RolesGuard`.
- Liberação do login com `@Public()` e definição de perfis com `@Roles()`.
- Definição da ordem de autenticação e autorização dos Guards.
- Criação de testes de acesso público, autenticação e autorização.
- Ajuste manual da configuração do Jest para transformar o pacote @nestjs/jwt.
- Execução local dos oito testes de acesso após a correção de compatibilidade.

## 11 - Listagem de divergências por regional

### Prompt (resumo)

Listar as cobranças acima do valor devido para a regional do usuário
autenticado, reutilizando o cálculo financeiro existente.

### Aplicação

- Criação do endpoint `GET /exceptions` para auditores e leitores.
- Restrição das consultas aos contratos da regional autenticada.
- Reutilização de `calculateAudit` para identificar cobranças a maior.
- Criação de testes de aceite para a fila e o isolamento entre regionais.

## 12 - Detalhe e linha do tempo

### Prompt (resumo)

Exibir o cálculo da divergência e o documento aplicável ao
boletim, destacando a versão vigente na data da execução.

### Aplicação

- Implementação do detalhe do alerta e da linha do tempo do contrato.
- Consulta à cláusula literal a partir do evento da versão vigente.
- Validação dos boletins de 30 de junho e 1º de julho e do acesso entre regionais.

## 13 - Decisão do auditor

### Prompt (resumo)

Permitir que o auditor confirme ou rejeite a divergência,
registrando o motivo da rejeição e evitando decisões duplicadas.

### Aplicação

- Criação da migration e do modelo AuditDecision.
- Registro da decisão, do autor, da data e dos valores em uma transação.
- Validação do perfil, da regional, do código de motivo e da justificativa.
- Verificação de duas decisões concorrentes para o mesmo boletim.

## 14 - Minuta e assistente do contrato

### Prompt (resumo)

Mostrar os valores enquanto a minuta é preparada e permitir
perguntas sobre a cobrança com referência à cláusula vigente.

### Aplicação

- Implementação do envio progressivo da minuta e da rota de perguntas.
- Uso de respostas simuladas localmente e integração opcional com Gemini.
- Orientação ao modelo para usar a evidência autorizada, citar a fonte,
  preservar os valores calculados e indicar quando faltarem informações.
- Testes de falha do provedor com resposta simulada e de cancelamento da minuta.

## 15 - Integração e validação da entrega

### Prompt (resumo)

Concluir a trilha Pleno a partir do projeto enviado, priorizando
um fluxo integrado que possa ser reproduzido e testado localmente.

### Aplicação

- Integração do frontend desenvolvido anteriormente com a API NestJS.
- Registro dos Guards globais no AppModule e uso do serviço exportado pelo PrismaModule.
- Padronização da senha de demonstração nos testes com PASSWORD_DEMO.
- Verificação automatizada do fluxo no navegador com os três perfis e PostgreSQL.
- Preparação das instruções de execução e revisão das decisões técnicas.
