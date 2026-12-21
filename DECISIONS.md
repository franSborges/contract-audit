# Decisões arquiteturais

## 1. Persistência e origem dos dados

- O PostgreSQL oferece integridade referencial e transações. O Docker Compose reproduz o banco local.
- A aplicação lê cinco origens sintéticas em JSON e mantém seu próprio modelo relacional. As origens permanecem imutáveis.

## 2. Modelagem contratual

- Cada contrato pertence a uma regional. Os identificadores das origens permitem rastrear a cobrança até o documento.
- Datas civis usam DATE. Valores monetários usam DECIMAL e chegam à interface em centavos.

## 3. Histórico contratual e resolução temporal

- Eventos jurídicos vinculam versões, documentos e preços. A data de execução determina a competência, mesmo com aprovação ou emissão posteriores.
- Entre vigências sobrepostas, prevalece o início aplicável mais recente. A maior versão desempata. A amostra cobre contrato original e reajuste.

## 4. Medições e movimentações financeiras

- Cada movimento SAP tem chave própria. Faturas sem boletim aguardam vínculo e estornos positivos são subtraídos do faturamento.
- O cálculo multiplica quantidade pelo preço vigente, com ROUND_HALF_UP em duas casas. O SLA é preservado. O enunciado não define uma fórmula de deflator.

## 5. Ingestão dos dados de demonstração

- A seed associa explicitamente as versões aos textos do GED. Uma transação com skipDuplicates permite repetir a carga. Mudanças nas origens exigiriam uma estratégia de atualização.

## 6. Usuários e autenticação

- O login compara a senha com o hash bcrypt e emite um JWT de uma hora com identidade, perfil e regional do banco. O Next.js mantém o token em cookie HttpOnly e encaminha as requisições ao NestJS.

## 7. Cockpit de auditoria

- O detalhe financeiro, a linha do tempo e a minuta têm requisições independentes. Uma falha na IA preserva o acesso à evidência e ao cálculo.

## 8. Autorização por perfil

- Guards globais validam a sessão e o perfil. Somente o login e o status são públicos. O servidor restringe cada consulta à regional autenticada antes de recuperar evidências ou usar a IA.

## 9. Fila de divergências por regional

- A fila calcula as cobranças a maior na consulta e mantém as já revisadas. A regra atual vale para ambas as categorias. A amostra usa boletins distintos como identificadores de alerta. Para volumes maiores, seria necessário paginar e avaliar a materialização dos resultados.

## 10. Transações registradas 

- Uma transação registra autor, instante, ação, versão, fonte e valores. A rejeição exige motivo e comentário. A chave composta por contrato e boletim impede duas decisões concorrentes. O status deriva do registro salvo.

## 11. Minuta e perguntas

- O modo local simula a latência. A opção Gemini recebe somente o contexto selecionado. O NestJS transmite texto em trechos e associa a fonte do boletim à resposta. A minuta exige revisão humana e não altera valores nem dispara mensagens.
