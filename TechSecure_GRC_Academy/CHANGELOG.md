# Histórico de versões

A versão da aplicação tem uma única fonte: o campo `version` do `package.json`. Ela aparece no rodapé, nas exportações e nos nomes dos arquivos para download.

## 2.0.0 · 2026-12-09

Primeira versão preparada para publicação como portfólio.

### Site público e publicação
- **Modo Público:** site estático, somente leitura, gerado dos dados de referência, com downloads prontos (Excel, PDF e DOCX), imagem de prévia, página 404 e caminho-base configurável.
- **Validação do build:** o build falha se encontrar dados pessoais, caminhos locais, tokens ou termos não permitidos.
- **Vínculos aprovados:** os vínculos de rastreabilidade aprovados no modo Privado vão para o site por meio do `public-links.json`.
- **Verificação:** `npm run check` roda sintaxe, termos e segredos, testes, links e build, também no GitHub Actions a cada push.

### Projetos
- **Projeto 1:** critério de aceitação de riscos por nível, sistemas críticos com RTO e RPO hipotéticos e reavaliação do residual sugerida depois de um plano concluído.
- **Projeto 2:** seções propostas complementares, controle documental, definições, matriz de responsabilidades, regras de exceção, fluxo de aprovação e visão de cobertura. Cláusulas com indicador sugerido e critério de auditoria relacionado.
- **Projeto 3:**
  - Declaração de Aplicabilidade (SoA), com justificativa montada pelos vínculos de cada controle;
  - prioridade sugerida pelo nível do risco;
  - ações corretivas com data-limite;
  - lista fixa de áreas responsáveis.
- **Projeto 4:** ações relacionadas entre projetos, com aviso quando as situações divergem.

### Integração entre projetos
- **Mapa de rastreabilidade:** cobre os dez riscos, com vínculos sugeridos que só valem depois de aprovados. Aprovação e revogação ficam registradas sem apagar nada.
- **Alertas de coerência:** aparecem quando um critério Conforme convive com risco Alto ou Crítico ou com prática NIST em nível inicial.
- **"O que fazer agora":** lista pendências reais, cada uma com o link para a lista já filtrada.
- **Evolução semanal:** retrato semanal dos indicadores no Dashboard.

### Estudo
- **Conceitos e entrevistas:** cada conceito mostra onde aparece nos projetos, e cada pergunta de entrevista aponta um exemplo nos projetos.
- **Próximo conceito:** sugerido a partir do último projeto aberto.
- **Glossário:** dois conceitos novos, critério de aceitação de riscos e rastreabilidade.

### Segurança
- **Login:**
  - mesma resposta e mesmo custo para usuário inexistente;
  - limite de tentativas por conta, além do limite por origem.
- **Cabeçalhos:** `Permissions-Policy` e `Cross-Origin-*`.
- **Documentação:** [Segurança da aplicação](docs/SEGURANCA_DA_APLICACAO.md).

### Alterado
- **Correção de atividades:** "Solicitar correção" envia a atividade para a fila de correção manual.
- **Ajustes de tela:** textos, nomes e números revisados para ficarem iguais em todas as telas, nas exportações e no site público.

## 1.4.0

Versão de estudo local anterior à preparação do portfólio: os quatro projetos, Dashboard, Central de Estudos, preparação para entrevistas, tour guiado e exportações.
