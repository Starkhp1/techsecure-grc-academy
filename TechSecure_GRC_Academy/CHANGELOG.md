# Histórico de versões

A versão da aplicação tem uma única fonte: o campo `version` do `package.json`. Ela aparece no rodapé, nas exportações e nos nomes dos arquivos para download.

## 2.2.0 · 2026-12-11

Redesenho visual. Muda só a apresentação (CSS, marcação e textos da interface): cálculos, rotas, endpoints, esquema do banco e registros históricos continuam iguais, e nenhuma informação saiu da tela.

### Visual
- **Base unificada (V1):** tokens de cor, espaço, raio e sombra num único lugar, com o tema escuro correspondente. Escala tipográfica de 11 a 32 px, sem nenhum texto abaixo de 11 px. Algarismos tabulares nos números. Barra lateral com selos P1 a P4 e barra no item ativo. Botões com no mínimo 36 px (40 px no celular). Abas num controle segmentado.
- **Dashboard (V2):** postura de risco com os números na mesma linha de base. "O que fazer agora" mostra até 3 pendências, e as demais ficam em "Ver todas as pendências". As abas ficam fixas no topo ao rolar e cada aba traz mini-indicadores. Grade de 3 colunas (2 até 1180 px e 1 até 900 px).
- **Antes e depois do tratamento (V2):** cartão na aba Riscos do Dashboard com o inerente e o residual planejado por nível, em barras com links para a matriz filtrada. Traz a ressalva de que o residual depende dos planos ainda pendentes e uma tabela com os dados. O cartão só aparece quando há avaliação residual registrada.
- **Identidade do Projeto 1 (V3):** cabeçalho com faixa e selo na cor do projeto, ações principais e menu "Mais". A partir de 1024 px, nada no cabeçalho quebra linha. As abas Matriz, Riscos, Planos de tratamento, Critério e aceitação e Relatório final têm o sublinhado na cor do projeto. Abaixo do cabeçalho, 5 indicadores com link para o recorte filtrado.
- **Matriz (V3):** Inerente, Residual e Comparar no controle segmentado, com a legenda ao lado. Os filtros ficam numa barra recolhível com contador e chips removíveis, que abre sozinha quando o endereço traz filtro. A partir de 1180 px, o painel da célula selecionada fica fixo à direita. A dica da célula tem no máximo 260 px e fica fora da grade, sem cobrir células.
- **Abaixo da matriz (V3):** a distribuição de criticidade e os sistemas críticos ficam lado a lado. Os sistemas críticos estão num cartão recolhível, aberto, com o selo "Dado hipotético da simulação".
- **Celular:** o cabeçalho do Projeto 1 ocupa três linhas: título, ação principal com "Mais ações" e abas. O conteúdo começa na primeira metade da tela.

### Corrigido
- **Matriz com movimento reduzido:** a dica da célula ficava por um quadro sobre a célula e recebia o clique. A dica não tem mais transição.
- **Filtro de criticidade no modo residual:** passa a comparar com o nível residual, que é a cor da célula residual. Antes, o link "Residual planejado · Moderado" abria uma lista vazia.
- **"Baixar dados" no Dashboard:** em "Situação dos planos de tratamento", "Resultados da auditoria" e "Não conformidades por categoria", o botão descia para uma linha abaixo do título. Agora fica à direita, na altura da primeira linha, e o título longo quebra no próprio espaço.
- **Nomes das escalas da matriz:** "Insignificante" quebrava no meio da palavra na matriz estreita (a 1024 px e na demonstração). Os nomes passam a quebrar só entre palavras. No eixo do impacto, a palavra usa também o espaço entre as colunas e, se ainda não couber, a hifenização do pt-BR quebra na sílaba.

### Testes
- Novos testes: o cartão "Antes e depois do tratamento" (inerente 1/9/0/0, residual planejado 0/2/8/0 e ressalva) e a ausência dele sem residual; selo, abas e 5 indicadores do Projeto 1 com os recortes certos; barra de filtros aberta com `?process=`; nenhum texto abaixo de 11 px no Dashboard e na matriz; dica da matriz sem cobrir células, com o mesmo critério geométrico dos testes do tour.
- Ajuste visual: "Baixar dados" na linha do título e à direita nos cartões do Dashboard, a 1024 e 1440 px; "Insignificante" sem quebra no meio da palavra no Projeto 1 e no Dashboard, no modo Privado e na demonstração, a 1024 e 390 px.

## 2.1.0 · 2026-12-10

Modernização da interface, do desempenho e da engenharia. Os cálculos, os dados de referência e o banco local não mudaram.

### Portfólio e apresentação
- **Portfólio como vitrine:** a primeira tela traz nome, frase de posicionamento, aviso de simulação, quatro números calculados e os quatro projetos com o resultado principal.
- **Rastreabilidade em diagrama:** Risco → PSI → ISO → Auditoria → NIST → Ações, com "Sem vínculo" explícito e o motivo.
- **Modo apresentação:** sete slides em tela cheia, navegáveis pelo teclado, também no site público.
- **Início:** o subtítulo usa a mesma frase de posicionamento do Portfólio.

### Interface
- **Tema automático:** segue o sistema desde a primeira pintura; a matriz tem rampa de cores própria no tema escuro.
- **Celular:** cabeçalho compacto, ações secundárias em "Mais ações", barra inferior de navegação e Portfólio de 13,5 para 2,5 telas.
- **Dashboard em camadas:** faixa de indicadores, "O que fazer agora" e abas Riscos · Auditoria · NIST · Projetos, com a aba no endereço.
- **Carregamento e estados vazios:** esqueleto no lugar de "Carregando…", estados vazios padronizados e "Desfazer" só onde a regra permite (vínculos e estudo).
- **Histórico:** "Detalhes" mostra uma tabela Campo · Antes · Depois só com os campos alterados, com diferença palavra a palavra nos textos longos.

### Desempenho
- **Servidor local:** compressão brotli ou gzip; histórico paginado de 50 em 50, sem dividir um lote de alterações entre páginas; tour e Aula guiada carregados na primeira abertura.
- **Site público:** JS e CSS empacotados com hash no nome e cache imutável; os geradores de Excel, PDF e DOCX só carregam ao exportar.
- **Medida:** a primeira abertura do site público em 4G simulado caiu de 4,5 s (90 requisições, 379 KB) para 1,8 s (8 requisições, 214 KB).

### Site instalável (PWA)
- Manifesto, ícones e service worker: o site público pode ser instalado pelo navegador e abre sem internet depois da primeira visita, inclusive os downloads já baixados.
- A página principal usa a rede primeiro, com limite de 3 s; uma versão nova substitui a anterior na visita seguinte.

### Engenharia
- **Dependências de desenvolvimento** em versão exata, com `package-lock.json`: esbuild (empacotamento) e playwright-core (testes de navegador). O aplicativo continua sem dependências em execução.
- **GitHub Actions:** verificação completa em todo push e pull request; testes de navegador no push para `main` e por acionamento manual.
- **Dependabot:** atualizações semanais das ações do GitHub e das dependências de desenvolvimento.

### Corrigido
- **Tour rápido:** deixou de gerar erro no servidor ao salvar o ponto de retomada.

## 2.0.0 · 2026-12-09

Primeira versão preparada para publicação como portfólio.

### Site público e publicação
- **Modo Público:** site estático, somente leitura, gerado dos dados de referência, com downloads prontos (Excel, PDF e DOCX), imagem de prévia, página 404 e caminho-base configurável.
- **Validação do build:** o build falha se encontrar dados pessoais, caminhos locais ou tokens.
- **Vínculos aprovados:** os vínculos de rastreabilidade aprovados no modo Privado vão para o site por meio do `public-links.json`.
- **Verificação:** `npm run check` roda sintaxe, segredos, testes, links e build, também no GitHub Actions a cada push.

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
