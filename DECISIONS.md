# Decisões arquiteturais

## 1. Persistência e origem dos dados

O PostgreSQL foi escolhido como banco de dados relacional
pela necessidade de integridade referencial, consistência
transacional e rastreabilidade das informações contratuais.

   - As cinco tabelas de origem são representadas por dados
    sintéticos em JSON, preservando a estrutura fornecida
    no desafio.

   - A aplicação utilizará uma modelagem própria para armazenar
     e consolidar essas informações, mantendo as fontes de
     origem imutáveis.

O Docker Compose permite reproduzir o ambiente local
de desenvolvimento e avaliação.