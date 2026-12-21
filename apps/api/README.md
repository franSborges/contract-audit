# API de auditoria

A [documentação de execução](../../README.md) reúne a instalação, os usuários de demonstração, as variáveis de ambiente e os testes. A API usa NestJS, Prisma e PostgreSQL. O login emite o token usado nas consultas. O perfil e a regional vêm do cadastro do usuário.

| Método | Caminho | Autorização |
| --- | --- | --- |
| GET | `/` | Status público |
| POST | `/auth/login` | Usuário e senha |
| GET | `/exceptions` | Leitor ou auditor da regional |
| GET | `/exceptions/:id` | Leitor ou auditor da regional |
| GET | `/contracts/:id/timeline?measurementId=B-101` | Contrato e boletim da regional |
| POST | `/contracts/:id/ask` | Contrato e boletim da regional |
| GET | `/exceptions/:id/draft` | Leitor ou auditor da regional |
| POST | `/exceptions/:id/decisions` | Auditor da regional |

A pergunta recebe `measurementId` e `question`. A confirmação recebe `{"action":"CONFIRM"}`. A rejeição exige código e comentário, por exemplo `{"action":"REJECT","reasonCode":"OUTRO","comment":"Conferir a medição assinada."}`.

O NestJS responde com 400 para dados inválidos, 401 para sessão inválida, 403 quando um leitor tenta decidir, 404 para um recurso indisponível na regional e 409 para uma segunda decisão. A minuta usa texto UTF-8 em trechos. A indisponibilidade do provedor afeta somente a operação de IA.
