# Contract Audit

Aplicação de auditoria contratual da trilha Full Stack Pleno. O sistema compara o faturamento líquido com o valor devido pelo preço vigente **na data de execução do serviço**. Quando encontra uma cobrança a maior, mostra o cálculo e a cláusula que o fundamenta. Um auditor da regional pode confirmar a divergência ou rejeitar o alerta com justificativa.

O exemplo central é o boletim **B-101**. O serviço foi executado em 30/06, quando cada unidade custava R$ 100,00. A fatura usou o preço de R$ 120,00, vigente a partir de 01/07. Em 10 unidades, isso representa **R$ 200,00 de diferença**.

[Execução local](#execução-local) · [Variáveis de ambiente](#variáveis-de-ambiente) · [Telas e acessos](#telas-e-acessos) · [Testes automatizados](#testes-automatizados) · [Roteiro no navegador](#roteiro-no-navegador) · [Repetição dos testes](#repetição-dos-testes) · [Solução de problemas](#solução-de-problemas)

## Execução local

Use Node.js 24, npm 11 e Docker com Compose v2 ou superior. No Windows, inicie o Docker Desktop. Deixe as portas 3000, 3001 e 5433 disponíveis.

Execute os comandos a partir da **raiz do repositório**, onde estão `configurar.mjs` e `docker-compose.yml`. A API e o frontend têm arquivos `package-lock.json` próprios. O comando `npm ci` instala as versões registradas em cada um.

| Componente | Tecnologia | Endereço local |
| --- | --- | --- |
| Interface e encaminhamento HTTP | Next.js 16 e React 19 | [localhost:3000](http://localhost:3000) |
| API e acesso aos dados | NestJS 11 e Prisma 7 | [127.0.0.1:3001](http://127.0.0.1:3001/) |
| Banco de dados | PostgreSQL 16 | `127.0.0.1:5433` |

### 1. Preparar o ambiente e o banco

Em uma instalação nova, a configuração padrão permite executar o projeto inteiro sem chave de IA.

```sh
node configurar.mjs
npm --prefix apps/api ci
npm --prefix apps/web ci
docker compose up -d --wait
npm --prefix apps/api run db:setup
```

O Compose inicia o PostgreSQL 16. O comando `db:setup` gera o Prisma Client, aplica as migrations pendentes e executa a seed com [dados sintéticos](data/origens.json). Mantenha a pasta `data` na raiz.

Em uma base vazia, espere **5 migrations** e **22 registros inseridos**, incluindo três usuários. Para verificar a idempotência, execute `npm --prefix apps/api run db:setup` novamente. Com a mesma base e as mesmas origens, a seed informa `Registros inseridos: 0` e mantém os mesmos valores.

### 2. Iniciar a API no primeiro terminal

```sh
npm --prefix apps/api run start:dev
```

Abra [http://127.0.0.1:3001/](http://127.0.0.1:3001/). O status público deve responder com HTTP 200 e o seguinte JSON.

```json
{"service":"contract-audit","status":"ok"}
```

### 3. Iniciar o frontend no segundo terminal

```sh
npm --prefix apps/web run dev
```

Abra [http://localhost:3000](http://localhost:3000). O navegador chama as rotas `/api` do Next.js. O servidor Next.js guarda o JWT em um cookie HttpOnly e encaminha as requisições ao NestJS. Nas rotas protegidas, a API valida a sessão e restringe as consultas à regional do usuário.

### 4. Validar a instalação

Use um terceiro terminal para os [testes automatizados](#testes-automatizados). Depois, siga o [roteiro no navegador](#roteiro-no-navegador).

> **Ordem dos testes**
>
> Execute `test:aceite` com os alertas pendentes. Tanto o comando `test:decisoes` quanto as decisões no navegador gravam alterações definitivas. Para testar os dois fluxos completos, use [bases separadas](#repetição-dos-testes).

## Variáveis de ambiente

O script `node configurar.mjs` cria `.env` e `apps/api/.env` a partir dos exemplos, gera a senha do banco e uma chave JWT independente. Se os dois arquivos já existem, o script os preserva. Se apenas um existe, complete o outro manualmente com o exemplo correspondente.

### Banco de dados

O Docker Compose lê o arquivo `.env` da raiz. Veja o [modelo do banco](.env.example). O usuário é `audit` e o banco é `contract_audit`. A porta 5433 da máquina aponta para a porta 5432 do contêiner.

```dotenv
POSTGRES_PASSWORD=__POSTGRES_PASSWORD__
```

### API

O NestJS, o Prisma e os testes HTTP usam `apps/api/.env`. Veja o [modelo da API](apps/api/.env.example). Na configuração manual, substitua os dois marcadores entre sublinhados.

```dotenv
DATABASE_URL=postgresql://audit:__POSTGRES_PASSWORD__@127.0.0.1:5433/contract_audit?schema=public
PORT=3001
PASSWORD_DEMO=local-demo-123
JWT_SECRET=__JWT_SECRET__
AI_PROVIDER=mock
GEMINI_API_KEY=
GEMINI_MODEL=
```

## Configuração da Inteligência Artificial

O projeto possui dois modos de funcionamento para as
funcionalidades de Inteligência Artificial.

### Modo de demonstração (padrão)

Para executar e avaliar o projeto localmente, não é necessário
possuir uma chave de API ou realizar cadastro em serviços
externos.

Mantenha as seguintes configurações no arquivo `apps/api/.env`.

    AI_PROVIDER=mock
    GEMINI_API_KEY=
    GEMINI_MODEL=

Nesse modo, a aplicação utiliza uma implementação local
que simula o comportamento do provedor de IA, permitindo
avaliar as seguintes funcionalidades.

- Geração progressiva da minuta de notificação.
- Simulação de latência de aproximadamente 5,2 segundos.
- Carregamento independente dos dados financeiros.
- Respostas a perguntas sobre o contrato.
- Referenciamento das evidências documentais.
- Tratamento de perguntas fora do escopo disponível.

As respostas são determinísticas e construídas a partir
dos dados do boletim e das evidências contratuais.

A autenticação, autorização, consulta ao banco de dados,
cálculos financeiros e persistência das decisões permanecem
funcionando integralmente nesse modo.

### Integração com Google Gemini (opcional)

Para utilizar um modelo real de Inteligência Artificial,
configure as seguintes variáveis no arquivo `apps/api/.env`.

    AI_PROVIDER=gemini
    GEMINI_API_KEY=sua_chave_de_api
    GEMINI_MODEL=identificador_do_modelo

Após preencher as variáveis, reinicie a API.

A integração utiliza a API do Google Gemini para geração
de minutas e respostas contextualizadas com base nas
evidências contratuais disponíveis.

O uso do provedor externo está sujeito às condições,
limites e possíveis custos da conta utilizada.

### Execução dos testes

Todos os testes automatizados podem ser executados sem
credenciais externas.

Os testes unitários da integração com o Gemini utilizam
respostas HTTP simuladas para validar os cenários de
sucesso, falha e proteção das informações enviadas.

Para garantir a reprodutibilidade dos testes de aceite,
mantenha `AI_PROVIDER=mock`.

A configuração com credenciais reais é necessária apenas
para validar a comunicação efetiva com o Google Gemini.


| Variável | Como configurar |
| --- | --- |
| `POSTGRES_PASSWORD` e `DATABASE_URL` | Use a mesma senha nos dois arquivos. Se a senha contiver caracteres reservados de URL, codifique-os apenas na URL. |
| `PORT` | Porta HTTP da API. Os testes de aceite leem esse valor. |
| `PASSWORD_DEMO` | Senha usada para criar as três contas locais e executar os testes HTTP. A seed preserva o hash de contas existentes. |
| `JWT_SECRET` | Chave aleatória com pelo menos 32 caracteres. A API assina tokens com validade de uma hora. |
| `AI_PROVIDER` | Use `mock` para os testes reproduzíveis. A opção `gemini` habilita o provedor externo. |
| `GEMINI_API_KEY` e `GEMINI_MODEL` | Deixe vazios em `mock`. Em `gemini`, informe a chave e o identificador do modelo disponível na conta. |

Para gerar um valor aleatório manualmente, execute o comando abaixo uma vez para a senha do banco e outra para o segredo JWT. Use valores diferentes.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Frontend

Com a API na porta padrão, o Next.js já usa o endereço abaixo. Para alterá-lo, crie `apps/web/.env.local` conforme o [exemplo do frontend](apps/web/.env.example).

```dotenv
BFF_URL=http://127.0.0.1:3001
```

Se mudar `PORT`, atualize também `BFF_URL`. Reinicie os processos afetados após editar as variáveis. Mantenha os segredos no servidor e versione apenas os arquivos `.env.example`.

## Telas e acessos

| Tela | Caminho | Funcionalidades |
| --- | --- | --- |
| Login | `/` sem sessão | Autenticação por usuário e senha. Uma URL protegida também pede login antes de mostrar o conteúdo. |
| Fila de auditoria | `/` com sessão | Alertas da regional, busca, filtros de situação, contadores, atualização e paginação. |
| Detalhe do boletim | `/alertas/[id]` | Datas, linha do tempo, memória de cálculo, cláusula, minuta, perguntas e decisão. |

**Confirmar divergência** e **Rejeitar alerta** abrem duas janelas de diálogo no detalhe. Após a gravação, o registro da decisão ocupa o lugar das ações.

### Contas de demonstração

Em uma instalação nova, a senha local padrão é `local-demo-123`. Se a configuração foi personalizada, use o valor de `PASSWORD_DEMO` da primeira carga. A senha do PostgreSQL serve apenas para a conexão com o banco.

| Usuário | Perfil | Regional | Alerta e permissão |
| --- | --- | --- | --- |
| `leitor.norte` | READER | Norte | Consulta B-101, evidência, minuta e perguntas. |
| `auditor.norte` | AUDITOR | Norte | Consulta e decide sobre B-101. |
| `auditor.sul` | AUDITOR | Sul | Consulta e decide sobre B-201. |

### Valores para conferência

O valor devido é a quantidade medida multiplicada pelo preço vigente. O faturamento líquido soma as faturas vinculadas ao contrato e ao boletim e desconta os estornos. A diferença é o faturamento líquido menos o valor devido. A API retorna valores em centavos e a interface os exibe em reais.

| Boletim | Contrato | Execução | Versão e fonte | Cálculo do devido | Faturado | Diferença |
| --- | --- | --- | --- | ---: | ---: | ---: |
| B-101 | C-100 | 30/06/2026 | V1, G-101 | 10 × R$ 100,00 = R$ 1.000,00 | R$ 1.200,00 | R$ 200,00 |
| B-102 | C-100 | 01/07/2026 | V2, G-102 | 2 × R$ 120,00 = R$ 240,00 | R$ 240,00 | R$ 0,00 |
| B-201 | C-200 | 10/08/2026 | V1, G-201 | 4 × R$ 80,00 = R$ 320,00 | R$ 360,00 | R$ 40,00 |

A fila inclui apenas diferenças positivas e mantém os alertas revisados. B-102 comprova a mudança de preço no primeiro dia de vigência da V2. Sua diferença é zero, por isso ele fica fora da fila.

## Testes automatizados

### Sequência sem gravação de decisões

Com a instalação concluída, a API e o banco em execução, `AI_PROVIDER=mock` e os dois alertas pendentes, execute na raiz.

```sh
node data/aceite.mjs dados
npm --prefix apps/api test -- --runInBand
npm --prefix apps/api run test:e2e -- --runInBand
npm --prefix apps/web test
npm --prefix apps/web run typecheck
npm --prefix apps/api run test:aceite
```

| Verificação | Resultado esperado |
| --- | --- |
| Dados de origem | Três conferências com diferenças de R$ 200,00, R$ 0,00 e R$ 40,00, nessa ordem. Lê o JSON diretamente. |
| API com Jest | `5 passed, 5 total` em suítes e `24 passed, 24 total` em testes. |
| Integração do AppModule | Uma suíte com `3 passed, 3 total`. |
| Frontend | `pass 7` e `fail 0`. |
| TypeScript do frontend | `tsc --noEmit` termina sem erros. |
| Aceite HTTP | `pass 12` e `fail 0`, seguidos das verificações de API e IA. Aguarde o fim do comando. |

### API com Jest

Os testes de regras são unitários. A suíte de permissões também inicializa uma aplicação NestJS de teste em uma porta temporária. Nenhuma dessas cinco suítes exige uma chave real do Gemini.

| Arquivo | Casos | Resultados esperados |
| --- | ---: | --- |
| `app.controller.spec.ts` | 1 | O status retorna apenas o nome do serviço e `ok`. |
| `resolve-price.spec.ts` | 4 | R$ 100,00 em 30/06 e R$ 120,00 em 01/07. Retorna `null` antes da vigência ou se houver apenas preço de outro contrato. |
| `calculate-audit.spec.ts` | 6 | Apura R$ 200,00 a maior. Um estorno de R$ 200,00 zera a diferença. Retorna `null` sem vínculo, sem preço ou só com movimento de outro contrato. Soma dois lançamentos de R$ 600,00 com o mesmo número MIRO. |
| `access.guards.spec.ts` | 8 | Rota pública responde 200. Token ausente, inválido, expirado ou sem regional recebe 401. O leitor autenticado chega identificado ao controller, recebe 403 na rota de auditor e o auditor recebe 200. |
| `assistant.spec.ts` | 5 | Explica R$ 200,00 com G-101 sem rede, reconhece falta de evidência, envia ao provedor simulado apenas o contexto permitido, interrompe uma geração cancelada e trata a falha do provedor. |

Para investigar uma falha, execute só a suíte correspondente. A última opção gera o relatório de cobertura da mesma bateria de testes.

```sh
npm --prefix apps/api test -- resolve-price --runInBand
npm --prefix apps/api test -- calculate-audit --runInBand
npm --prefix apps/api test -- access.guards --runInBand
npm --prefix apps/api test -- assistant --runInBand
npm --prefix apps/api test -- app.controller --runInBand
npm --prefix apps/api run test:cov -- --runInBand
```

### Integração do NestJS

O arquivo [app.e2e-spec.ts](apps/api/test/app.e2e-spec.ts) carrega o AppModule com Supertest e substitui o Prisma por um objeto de teste. Os três casos devem terminar sem consultar contratos nem gravar decisões.

| Requisição | Condição | Resposta |
| --- | --- | --- |
| `GET /` | Sem token | 200 com o JSON de status |
| `GET /exceptions` | Sem token | 401 |
| `POST /exceptions/B-101/decisions` | Token de leitor | 403 |

### Contrato do frontend

Os [sete testes do Next.js](apps/web/test/contract.test.mjs) usam uma API HTTP em memória. Eles exercitam o encaminhamento das requisições e as funções de apresentação. A interação visual tem um roteiro próprio abaixo.

1. Formata datas e centavos em português do Brasil, inclusive zero e valor ausente.
2. Guarda a sessão em cookie HttpOnly, recusa uma sessão antiga com 401 e remove o cookie ao sair.
3. Recusa senha incorreta com 401, origem diferente com 403 e rota desconhecida com 404.
4. Restringe fila e detalhe à regional, com diferenças de 20.000 e 4.000 centavos.
5. Recebe V1 para B-101 e V2 para B-102 e recusa boletim de outro contrato.
6. Preserva os acentos e os trechos da minuta, recebe G-101 na resposta e bloqueia acesso cruzado.
7. Valida rejeição e leitura posterior, confirmação, campos obrigatórios e erros 403, 404 e 409.

### Aceite HTTP com PostgreSQL

O comando `test:aceite` usa o NestJS em execução e os dados persistidos. Ele lê `apps/api/.env` e não depende do frontend.

- **Login, 7 casos.** As três contas recebem um token válido por 3.600 segundos, com identidade, perfil e regional corretos, sem senha ou hash. Senha errada e usuário inexistente recebem o mesmo erro 401. Senha ausente, perfil imposto ou regional imposta recebem 400.
- **Fila, 5 casos.** A consulta sem token recebe 401. Os dois usuários do Norte veem apenas B-101 e o do Sul vê apenas B-201. Informar outra regional na URL não muda a sessão.
- **API.** O leitor consulta o cálculo e a cláusula literal G-101. A linha do tempo distingue V1 de V2. Acesso por ID de outra regional ou combinação inválida de contrato e boletim recebe 404 nas consultas verificadas.
- **IA simulada.** A resposta cita R$ 100,00 e G-101. O cálculo chega antes da minuta. O primeiro trecho deve chegar entre 4,8 e 7 segundos, com pelo menos dois trechos e intervalo superior a 50 ms entre o primeiro e o último. Os tempos exatos variam.

### Aceite com gravação

> Rode apenas em uma base local de teste com **B-101 e B-201 pendentes**. O comando grava as duas decisões. Para testar as mesmas ações à mão, reserve outra base para o navegador.

```sh
npm --prefix apps/api run test:decisoes
```

| Ação | Resultado esperado |
| --- | --- |
| Leitor tenta rejeitar B-101 | 403 |
| Auditor do Sul tenta rejeitar B-101 | 404 |
| Auditor do Norte rejeita sem motivo e comentário | 400 e B-101 permanece pendente |
| Auditor do Norte envia rejeição válida | 201 e `REJECTED` com motivo, comentário, autor e data |
| Nova decisão sobre B-101 | 409 e a primeira decisão é preservada |
| Auditor do Sul confirma B-201 | 201 e `CONFIRMED` |

### Compilação

Encerre os servidores de desenvolvimento com `Ctrl+C` antes dos builds. Ambos devem terminar sem erros. O NestJS gera `apps/api/dist` e o Next.js gera `apps/web/.next`.

```sh
npm --prefix apps/api run build
npm --prefix apps/web run build
```

## Roteiro no navegador

Use [http://localhost:3000](http://localhost:3000) com o frontend em `dev`, a API em `start:dev`, o PostgreSQL ativo e a IA em `mock`. Comece com os dois alertas pendentes. Para inspecionar os códigos HTTP, abra a aba **Rede** das ferramentas do desenvolvedor e filtre por `/api/`.

### 1. Login, sessão e fila

| Ação | Resultado esperado |
| --- | --- |
| Em uma janela privada, abra [B-101](http://localhost:3000/alertas/B-101) sem sessão. Depois abra a página inicial. | O login aparece antes de qualquer informação do boletim. |
| Tente entrar com campos vazios. Use **Mostrar senha** e **Ocultar senha**. | O formulário exige os dois campos e alterna a visibilidade da senha. |
| Teste uma senha incorreta e depois um usuário inexistente. | Nos dois casos aparece “Usuário ou senha inválidos.” e a fila continua protegida. |
| Entre como `leitor.norte` e recarregue a página. | A sessão permanece ativa. O cabeçalho identifica Leitor e Regional Norte. A fila mostra apenas C-100, B-101, R$ 200,00 e **Ver detalhes**. |
| Alterne **Todos**, **Pendentes** e **Revisados**. | Com a base inicial, os contadores são 1, 1 e 0. Em **Revisados** aparece “Nenhum resultado”. |
| Volte a **Todos**. Busque, separadamente, `C-100`, `b-101`, `limpeza` e `B-102`. | As três primeiras buscas encontram B-101. A última não encontra nenhum alerta. |
| Clique em **Limpar filtros**, limpe uma nova busca pelo botão de fechar e use **Atualizar**. | A tabela volta a mostrar o único alerta da regional, sem duplicá-lo. |

### 2. Conferência do boletim como leitor

Abra **Ver detalhes** no B-101.

| Ação | Resultado esperado |
| --- | --- |
| Confira o cabeçalho e a linha do tempo. | Item LIM-01, execução em 30/06/2026, aprovação em 02/07 e emissão em 05/07. A V1 de 01/01 está marcada como **Vigente na execução**. A V2 começa em 01/07. |
| Observe os painéis enquanto a minuta carrega. | A memória de cálculo e a cláusula já podem ser lidas enquanto aparece “Redigindo minuta…”. O texto começa a chegar em partes após cerca de 5,2 segundos. |
| Compare quantidade, preços e totais. | 10 unidades, R$ 100,00 vigentes e R$ 120,00 cobrados por unidade. Devido de R$ 1.000,00, faturado líquido de R$ 1.200,00 e diferença de R$ 200,00. |
| Leia a cláusula e use **Copiar cláusula**. Cole o texto em um editor. | O texto corresponde à cláusula 4.1 do G-101, inclusive o valor de R$ 100,00. Se a cópia for bloqueada, a tela orienta a seleção manual. |
| Confira a área de decisão. | Há um aviso de somente leitura. Os botões de confirmação e rejeição ficam ausentes. |
| Volte pela opção **Fila de auditoria** e tente abrir [B-102](http://localhost:3000/alertas/B-102) e [B-999](http://localhost:3000/alertas/B-999). | Ambos retornam 404 na consulta do alerta. B-102 não gerou divergência e B-999 não existe. |

### 3. Minuta e perguntas

Volte ao B-101. A minuta é um rascunho para revisão humana. Nenhuma ação envia uma notificação.

| Ação | Resultado esperado em modo `mock` |
| --- | --- |
| Aguarde a minuta completa e use **Copiar minuta**. | O texto cita C-100, B-101, G-101 e a diferença de R$ 200,00. |
| Clique em **Editar**, apague o texto e tente concluir. Depois clique em **Cancelar**. | O botão **Concluir edição** fica desabilitado para texto vazio. Cancelar recupera o texto anterior. |
| Edite novamente, conclua, copie a nova versão e recarregue. | A cópia contém a alteração. Ao recarregar, a minuta é gerada de novo. O cálculo e a decisão permanecem intactos. |
| Digite apenas espaços no campo de pergunta. | **Perguntar** fica desabilitado. O campo aceita até 1.200 caracteres. |
| Pergunte “Qual preço valia no dia da execução?”. | A resposta identifica V1, R$ 100,00, cláusula 4.1 e fonte G-101. |
| Pergunte “Qual é a diferença entre o devido e o faturado?”. | A resposta informa R$ 1.000,00 devidos, R$ 1.200,00 faturados e R$ 200,00 de diferença, com G-101. |
| Pergunte “Quem assinou a ata na sede da empresa?”. | O assistente informa que os dados disponíveis são insuficientes para responder. |
| Recarregue e volte à fila antes do fim da minuta. | É possível navegar sem aguardar o texto. Ao reabrir o detalhe, uma nova geração começa. |

### 4. Isolamento por regional

1. Ainda no Norte, abra [B-201](http://localhost:3000/alertas/B-201). A consulta deve responder 404 e mostrar “O registro não existe ou está fora da sua regional.”, sem valores ou cláusulas do Sul.
2. Clique em **Sair** e entre como `auditor.sul`. Confira que a fila mostra somente C-200, B-201 e R$ 40,00. Buscar B-101 deve retornar uma lista vazia.
3. Clique em **Analisar**. Confira o item MAN-01, a execução em 10/08/2026, a V1, a cláusula 3.2 do G-201 e quatro unidades a R$ 80,00. Foram cobrados R$ 90,00 por unidade. O devido é R$ 320,00 e o faturado é R$ 360,00.
4. Pergunte pelo preço vigente. A resposta deve citar R$ 80,00 e G-201. Tente abrir [B-101](http://localhost:3000/alertas/B-101) pelo endereço direto. O resultado deve ser o mesmo 404 genérico.
5. Saia e entre como `auditor.norte`. Abra B-101. Confira que a conta de auditor também recebe 404 ao tentar abrir B-201.

### 5. Rejeição, conflito e persistência

Esta etapa grava a decisão do Norte. Use a mesma sessão nas duas abas, sem fazer um segundo login.

**Falha de gravação, antes de decidir.** Para simular indisponibilidade, abra o diálogo de confirmação do B-101 como auditor do Norte e pare a API antes de enviar. Ao confirmar, a tela deve avisar que não conseguiu verificar a gravação. Reinicie a API e clique em **Consultar situação**. Neste cenário o servidor estava parado antes do envio, então o alerta segue pendente.

1. Como `auditor.norte`, abra B-101 em duas abas e deixe ambas no estado **Pendente**.
2. Na primeira aba, abra **Rejeitar alerta**. Teste apenas o motivo, apenas a justificativa e uma justificativa com espaços. **Registrar rejeição** deve continuar desabilitado. O campo aceita até 1.500 caracteres.
3. Escolha **Evidência insuficiente** e escreva “Solicitar a planilha de medição assinada.”. Clique em **Cancelar**. O alerta deve permanecer pendente. Ao reabrir o diálogo, os campos devem estar vazios.
4. Preencha novamente e clique em **Registrar rejeição**. Espere HTTP 201, situação **Rejeitado**, identificador do autor, data, motivo e justificativa. Os botões de decisão desaparecem.
5. Na segunda aba, sem atualizar a tela, clique em **Confirmar divergência** e em **Confirmar decisão**. A API deve responder 409. Use **Consultar situação** e confira que a primeira rejeição foi preservada.
6. Volte à fila. **Todos**, **Pendentes** e **Revisados** devem mostrar 1, 0 e 1. Reabra o boletim como `leitor.norte`. A decisão registrada deve estar visível, sem possibilidade de alteração.

### 6. Confirmação no Sul

1. Entre como `auditor.sul`, abra B-201 e clique em **Confirmar divergência**. Confira o contrato e o boletim no diálogo. Cancele e verifique que a situação continua pendente.
2. Abra novamente e clique em **Confirmar decisão**. Espere HTTP 201, situação **Confirmado**, autor e data, sem exigir justificativa e sem envio de mensagem.
3. Recarregue a página e confira **Revisados**. Reinicie a API, entre novamente se necessário e consulte os dois boletins com suas respectivas contas. B-101 deve seguir rejeitado e B-201 confirmado.

### 7. Sessão, erros e recuperação

Para estes cenários, entre novamente quando necessário. Ao simular falhas, restaure a configuração original antes de passar ao teste seguinte.

| Cenário | Como verificar | Resultado esperado |
| --- | --- | --- |
| Saída e troca de conta | Com duas abas autenticadas, use **Sair** em uma delas. Tente voltar pelo histórico e recarregue. | A sessão anterior deixa de dar acesso. Em navegadores com BroadcastChannel, a outra aba solicita novo login. |
| Sessão expirada | Deixe a sessão aberta até completar uma hora ou remova o cookie local `ca_session` e clique em **Atualizar** para simular a perda da sessão. | A aplicação volta ao login. Na perda do cookie, a consulta protegida recebe 401. |
| API indisponível | Pare apenas o NestJS, clique em **Atualizar**, reinicie a API e use **Tentar novamente**. | A fila exibe erro de conexão e volta a carregar após a recuperação. |
| IA indisponível | Em ambiente local, configure temporariamente `AI_PROVIDER=gemini` com chave e modelo vazios, reinicie a API e abra o detalhe. Tente perguntar. | A API responde 503 antes de chamar o provedor. A minuta e a pergunta indicam erro. Cálculo, cláusula e histórico continuam disponíveis. Restaure `mock`, reinicie a API e tente novamente. |
| Falha só na linha do tempo | Nas ferramentas do navegador, bloqueie temporariamente o padrão `*/api/contracts/*/timeline*` e abra o detalhe. Remova o bloqueio e tente novamente. | O erro fica no histórico. Os painéis financeiro e documental continuam disponíveis. |
| Página desconhecida | Com sessão ativa, acesse `/pagina-inexistente`. | A tela informa “Página não encontrada” e oferece retorno à fila. |
| Tela pequena e teclado | Reduza a largura da janela, navegue com Tab e Enter e feche um diálogo com Esc antes de gravar. | Confira se valores, evidências e ações permanecem legíveis e acessíveis. Fechar o diálogo mantém a situação anterior. |

A seed possui um alerta por regional. Com dados adicionais, confira a paginação a partir de 11 alertas na mesma regional, com 10 na primeira página, **Anterior** desabilitado na primeira e **Próxima** desabilitado na última. Uma regional sem cobranças a maior deve mostrar “Nenhum alerta na sua regional”.

## Repetição dos testes

### Preservar o banco e testar novas decisões

A seed mantém decisões e senhas existentes. Para repetir o fluxo completo sem apagar o banco atual, pare a API, mantenha o Compose ativo e crie um banco local separado com um nome ainda não utilizado.

```sh
docker compose exec -T db createdb -U audit contract_audit_testes
```

Em `apps/api/.env`, altere somente o nome do banco em `DATABASE_URL`, de `/contract_audit?schema=public` para `/contract_audit_testes?schema=public`. Preserve usuário, senha, host e porta. Em seguida, execute na raiz.

```sh
npm --prefix apps/api run db:setup
npm --prefix apps/api run start:dev
```

Saia da sessão anterior e entre novamente para usar os usuários do novo banco. Para retornar ao banco anterior, pare a API, restaure a URL original e reinicie a API. O outro banco continua disponível para consulta.

### Testar apenas o frontend

Para ensaiar os diálogos sem gravar no PostgreSQL, encerre o Next.js em modo `dev` e execute o comando abaixo.

```sh
npm --prefix apps/web run demo
```

Abra [http://127.0.0.1:3010](http://127.0.0.1:3010), escolha um perfil e clique em **Entrar**. Abra os boletins pela fila, pois essa demonstração usa identificadores próprios. A API em memória perde as decisões quando o processo termina. Para voltar ao fluxo integrado, encerre a demonstração e use `npm --prefix apps/web run dev`.

### Encerrar o projeto

Use `Ctrl+C` nos servidores e rode `docker compose stop`. Para retomar, execute `docker compose up -d --wait` e inicie a API e o frontend. O volume do PostgreSQL preserva os dados.

## Solução de problemas

| Sintoma | Como resolver |
| --- | --- |
| Prisma `P1000` | Confira a porta 5433, o usuário `audit` e a senha da URL. Um volume existente mantém a senha da primeira inicialização. Recuperar a credencial original evita perder os dados. |
| `EADDRINUSE` | Verifique se o serviço já está ativo. No Windows, use `netstat -ano \| findstr :3001` e identifique o processo. Se precisar trocar a porta da API, ajuste também `BFF_URL`. |
| `next` ou `tsx` não reconhecido | Rode `npm --prefix apps/web ci` ou `npm --prefix apps/api ci` conforme o serviço. Inclua as dependências de desenvolvimento. |
| Prisma Client ausente | Rode `npm --prefix apps/api run db:setup` antes dos testes. O cliente é gerado localmente. |
| `JWT_SECRET ausente ou inválido` | Confira `apps/api/.env`, substitua o marcador por uma chave de pelo menos 32 caracteres e reinicie a API. |
| Login falha mesmo com a senha do exemplo | Confira a senha usada na primeira seed e se o frontend aponta para a API correta. Alterar `PASSWORD_DEMO` depois da criação das contas não troca a senha salva. |
| Aceite recebe um estado diferente de `PENDING` ou erro 409 | Um alerta já foi revisado. Use uma nova base de teste e entre novamente. |
| Teste da minuta fora da janela esperada | Confirme `AI_PROVIDER=mock`, reinicie o NestJS e repita o aceite sem builds concorrentes. |

## Escopo e limites

- As cinco origens sintéticas representam contratos, preços, medições, movimentações financeiras e documentos com texto já extraído. A aplicação não acessa SAP ou GED externos.
- O cálculo considera preços históricos, faturas vinculadas e estornos. Sem preço aplicável ou movimento vinculado, não há cálculo para o boletim. A amostra cobre contrato original e reajuste. Suspensão, faturamento residual e deflator de SLA não têm regras específicas implementadas.
- O modo `mock` produz respostas locais e simula a latência da minuta. Com Gemini, o servidor envia a pergunta quando aplicável, dados do boletim, valores e evidência ao provedor externo. O parecer do auditor fica fora desse contexto. O NestJS divide a resposta pronta em trechos para a interface.
- A IA auxilia a revisão. O cálculo e a decisão independem dela. A edição da minuta fica na tela e nenhuma notificação é enviada.

Consulte também as [rotas da API](apps/api/README.md), a [documentação do frontend](apps/web/README.md), as [decisões técnicas](DECISIONS.md) e o [histórico de prompts](PROMPTS.md).
