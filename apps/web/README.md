# Contract Audit · Frontend

Cockpit de auditoria da Trilha B em Next.js App Router, React e TypeScript. A fila mostra os alertas da regional. Ao abrir um boletim, o auditor confere a competência, compara o cálculo com a cláusula e registra uma decisão. O leitor consulta o mesmo material sem decidir.

![Tela 1](public/Captura%20de%20tela%202026-12-21%20205801.png)

![Tela 2](public/Captura%20de%20tela%202026-12-21%20210144.png)

![Tela 3](public/Captura%20de%20tela%202026-12-21%20210220.png)


## Integração com a API

Use as [instruções da raiz](../../README.md) para iniciar a API, o PostgreSQL e o cockpit integrado. Os passos a seguir servem para testar o frontend isoladamente.

## Demonstração isolada

Use Node.js 22.14 ou superior e npm. O pacote foi testado com Node.js 24. A raiz de rotas fica em `src/app`.

A partir da raiz do repositório, execute os comandos em um terminal.

```sh
cd apps/web
npm ci
npm run demo
```

Abra [a demonstração local](http://127.0.0.1:3010). Selecione um perfil e clique em **Entrar**. Para usar outra porta, rode `npm run demo -- --port 3011`.

A demonstração inicia uma API HTTP de teste em memória com as amostras do kit. As respostas de IA são roteirizadas. Não há acesso ao PostgreSQL, ao SAP ou a um modelo externo. As decisões continuam visíveis ao recarregar a página e são apagadas ao encerrar o processo. Para restaurar os alertas, use Ctrl+C, reinicie a demonstração e entre de novo.

## Teste manual em cinco passos

1. Entre como **Leitor Norte**. A fila deve mostrar B-101 do contrato C-100. O B-102 tem diferença zero e fica fora da fila. Abra o boletim e confira que os botões de decisão estão ausentes.
2. Confira a execução em 30/06/2026, o destaque da V1 e o reajuste da V2 em 01/07. O cálculo mostra 10 unidades a R$ 100,00, R$ 1.000,00 devidos, R$ 1.200,00 faturados e R$ 200,00 de diferença. A cláusula 4.1 vem do G-101. Esses dados ficam disponíveis enquanto a minuta aguarda o primeiro trecho por cerca de 5,2 segundos.
3. Pergunte “Qual preço valia no dia da execução?” e confira a resposta de R$ 100,00 com a fonte G-101. Edite a minuta. A edição é local e se perde ao deixar a tela. Nenhuma notificação é enviada automaticamente.
4. Saia e entre como **Auditor Norte**. Abra B-101 e escolha **Rejeitar alerta**. O registro fica bloqueado até selecionar o motivo e preencher uma justificativa que contenha texto. Registre e recarregue a página. Confira a autoria, a data e o comentário e verifique que não há nova ação de decisão.
5. Entre como **Auditor Sul**. Confira B-201 com R$ 40,00 de diferença e confirme a divergência. Tente abrir o endereço do B-101 copiado no Norte. A página deve informar que o registro está indisponível sem exibir dados do Norte.

## Execução com o NestJS

Encerre a demonstração com Ctrl+C. Em outro terminal, inicie a API do projeto, já com migrações e seed aplicadas. O endereço padrão do NestJS é `http://127.0.0.1:3001`. Para alterá-lo, crie `.env.local` em `apps/web` com o valor de `BFF_URL` conforme `.env.example`. Reinicie o Next após alterar o arquivo. Não copie o arquivo de segredos da API.

Em `apps/web`, rode o comando abaixo.

```sh
npm run dev
```

Acesse [o frontend local](http://localhost:3000). Use uma conta da seed do NestJS e a respectiva senha local. O modo normal não ativa dados simulados quando falha uma requisição. Se apenas o login estiver implementado, a fila informará que a listagem ainda não está disponível.

### Rotas esperadas do NestJS

| Método e rota | Formato usado pela interface |
| --- | --- |
| `POST /auth/login` | Recebe `username` e `password`. Retorna `accessToken` com `sub`, `role` (AUDITOR ou READER), `regionalCode` e `exp`. |
| `GET /exceptions` | Array com `id`, `contractId` e `measurementId`. Os campos `status`, `executedAt`, `categoryCode` e `differenceCents` enriquecem a fila. |
| `GET /exceptions/:id` | Identificadores da fila, `executedAt`, `status`, `decision`, `calculation` e `clause`. Pode incluir `itemCode`, `approvedAt` e `issuedAt`. |
| `GET /contracts/:id/timeline?measurementId=B-101` | `activeVersion` e array `events` com `version`, `effectiveFrom` e opcionalmente `label`. |
| `GET /exceptions/:id/draft` | Texto UTF-8 em trechos com `Content-Type: text/plain`. |
| `POST /contracts/:id/ask` | Recebe `measurementId` e `question`. Retorna `answer` e `sourceIds` como lista de referências. |
| `POST /exceptions/:id/decisions` | Recebe `action` igual a `CONFIRM` ou `REJECT`. A rejeição inclui `reasonCode` e `comment`. Retorna 201 e JSON. O detalhe é consultado novamente. |

Em `calculation`, envie centavos inteiros em `expectedCents`, `billedCents` e `differenceCents`. Para a memória completa, envie também `quantity`, `unitPriceCents` e `billedUnitPriceCents`. A propriedade `clause` contém `sourceId` e o texto literal em `text`. Datas de competência usam o formato AAAA-MM-DD. O Next apenas formata os valores e destaca a versão indicada pelo servidor.

O estado inicial é `PENDING` com `decision: null`. Após a decisão, o status passa para `CONFIRMED` ou `REJECTED` e o objeto inclui `action`, `decidedBy`, `decidedAt` e o feedback de rejeição, se houver. Os motivos propostos para alinhar com a API são `EVIDENCIA_INSUFICIENTE`, `COBRANCA_CORRETA`, `DADOS_INCONSISTENTES` e `OUTRO`.

O navegador conversa com `/api` no próprio Next. O servidor guarda o token em cookie HttpOnly e o encaminha ao NestJS como Bearer. Os dados de perfil orientam a apresentação. O NestJS precisa validar o token e as permissões e restringir cada consulta, gravação e chamada de IA à regional autorizada. A interface trata sessão expirada (401), ação proibida (403), objeto indisponível (404) e decisão concorrente (409). Um conflito exige consultar a situação atual antes de prosseguir.

## Verificação

Em `apps/web`, execute os comandos abaixo.

```sh
npm test
npm run typecheck
npm run build
```

A suíte usa a API de teste para verificar a comunicação com o Next, a sessão, valores, vigência, escopo, streaming, perguntas e decisões. Para validar a integração real, repita o roteiro no modo normal com uma base descartável, use os testes do NestJS e confirme a persistência depois de reiniciar a API.

## Mapa do código

| Arquivo ou pasta | Responsabilidade |
| --- | --- |
| `src/components/session.tsx` | Login, expiração e troca de conta. |
| `src/app/page.tsx` | Fila com busca, filtros e paginação. |
| `src/app/alertas/[id]/page.tsx` | Detalhe financeiro e cláusula. |
| `src/components/timeline.tsx` | Histórico e versão vigente na execução. |
| `src/components/assistant.tsx` | Leitura progressiva da minuta e perguntas com fontes. |
| `src/components/decision.tsx` | Confirmação, rejeição e apresentação da decisão registrada. |
| `src/lib/types.ts`, `client.ts` e `gateway.ts` | Tipos das respostas, chamadas da UI e encaminhamento ao NestJS. |
| `test/` | Simulação isolada, inicialização da demonstração e testes de contrato. |
