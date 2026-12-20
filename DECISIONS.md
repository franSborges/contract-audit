# Decisões arquiteturais

## 1. Persistência e origem dos dados

- O PostgreSQL foi escolhido como banco de dados relacional
  pela necessidade de integridade referencial, consistência
  transacional e rastreabilidade das informações contratuais.

- As cinco tabelas de origem são representadas por dados
    sintéticos em JSON, preservando a estrutura fornecida
    no desafio.

- A aplicação utilizará uma modelagem própria para armazenar
     e consolidar essas informações, mantendo as fontes de
     origem imutáveis.

- O Docker Compose permite reproduzir o ambiente local
     de desenvolvimento e avaliação.


## 2. Modelagem Contratual

- Cada contrato pertence a uma regional, permitindo restringir o
  acesso ao dados conforme o contexto do usuário autenticado.

- Os identificadores de negócio das origens foram preservados
  para facilitar a rastreabilidade.

- Datas contratuais utilizam o tipo DATE e valores monetários 
  utilizam DECIMAL para preservar a precisão dos cálculos.

- As alterações contratuais serão armazenadas separadamente
  para  preservar o histórico de vigência.


## 3. Histórico contratual e resolução temporal

- Documentos, eventos jurídicos e preços unitários são
  armazenados separadamente para preservar a rastreabilidade 
  das alterações contratuais.

- A determinação do preço considera a data de execução
  do serviço, respeitando os limites de vigência.

- Quando existem vigências sobrepostas, prevalece o preço
  com início de vigência aplicável mais recente. Em caso
  de empate, prevalece a maior versão validada.

- A resolução temporal é determinística e independente de IA.


## 4. Medições e movimentações financeiras

- As movimentações financeiras possuem identificadores
  próprios, permitindo múltiplos lançamentos com o mesmo
  número de documento SAP.

- Faturas sem boletim permanecem armazenadas e pendentes
  de vinculação.

- Os cálculos utilizam precisão decimal, com arredondamento
  ROUND_HALF_UP para duas casas no valor esperado.
  Estornos são subtraídos durante a consolidação.

- A API representa valores monetários em centavos.
  O SLA é preservado para auditoria, sem aplicação de
  deflator devido à ausência de fórmula no enunciado.