# RELATÓRIO FINAL — PROJETO 1
## Matriz de Riscos de Segurança da Informação

**Empresa fictícia:** TechSecure  
**Área:** Governança, Riscos e Conformidade (GRC)  
**Projeto:** Identificação, Avaliação e Tratamento de Riscos de Segurança da Informação  
**Data de consolidação:** 18 de novembro de 2026  
**Natureza:** Projeto educacional e simulado  
**Status:** Concluído educacionalmente

---

## 1. Resumo executivo

O Projeto 1 — Matriz de Riscos de Segurança da Informação foi desenvolvido utilizando o ambiente corporativo fictício da TechSecure, uma organização simulada com aproximadamente 250 colaboradores e ativos tecnológicos relacionados a sistemas financeiros, CRM, gestão documental, bancos de dados, serviços de e-mail, infraestrutura e aplicações corporativas.

O objetivo foi desenvolver competências práticas de identificação, análise, classificação, tratamento e acompanhamento de riscos, aplicando conceitos de Governança, Riscos e Conformidade.

Durante o projeto, foram catalogados **dez riscos**, classificados pela metodologia de probabilidade e impacto, com a elaboração de dez planos de tratamento.

A distribuição das classificações atuais é:

- **1 risco crítico:** R-02 — Acesso Não Autorizado sem MFA.
- **9 riscos altos:** R-01 e R-03 a R-10.
- **0 riscos moderados ou baixos.**

Foram conduzidos exercícios educacionais de avaliação de evidências, indicadores KPI e KRI, testes de controles, exceções, constatações, ações corretivas e análise de risco residual.

O projeto foi concluído no âmbito educacional. **Não há comprovação de que os planos tenham sido efetivamente implementados em uma organização real**, nem de que os riscos tenham sido reduzidos.

## 2. Objetivos

### Objetivo geral

Desenvolver uma matriz corporativa de riscos de segurança da informação, acompanhada de planos de tratamento e documentação de governança, com foco nas atividades de um Analista de GRC Júnior.

### Objetivos específicos

1. Identificar ativos, ameaças, vulnerabilidades e consequências.
2. Avaliar probabilidade e impacto.
3. Classificar os riscos segundo sua criticidade.
4. Definir e documentar propostas de tratamento.
5. Identificar responsáveis e critérios de acompanhamento.
6. Utilizar indicadores de risco e desempenho.
7. Avaliar suficiência, confiabilidade e eficácia de evidências.
8. Documentar constatações e planos de ações corretivas.
9. Distinguir riscos atuais de simulações e avaliações residuais.
10. Apresentar informações de risco à gestão.

## 3. Metodologia

A metodologia didática utilizada considera:

**Nível do risco = Probabilidade × Impacto**

Ambos os fatores são avaliados em uma escala de 1 a 5.

| Pontuação | Classificação |
|---|---|
| 1 a 4 | Baixo |
| 5 a 9 | Moderado |
| 10 a 16 | Alto |
| 17 a 25 | Crítico |

A classificação reflete o nível de risco registrado no exercício. A atribuição de uma pontuação residual dependeria de avaliação fundamentada das condições existentes após o tratamento.

Os materiais foram desenvolvidos com base em conceitos de gestão de riscos, controles de segurança, governança e documentação de evidências, com referências conceituais a ISO/IEC 27001, ISO/IEC 27005 e práticas de GRC.

O desenvolvimento educacional não constitui auditoria certificadora ou demonstração formal de conformidade com essas normas.

## 4. Matriz consolidada dos dez riscos

| ID | Risco identificado | Nível atual | Classificação |
|---|---|---:|---|
| R-01 | Permissões excessivas em documentos corporativos | 12/25 | Alto |
| R-02 | Acesso não autorizado por ausência ou insuficiência de MFA | 20/25 | Crítico |
| R-03 | Ransomware e indisponibilidade de informações | 12/25 | Alto |
| R-04 | Vazamento acidental de dados pessoais | 16/25 | Alto |
| R-05 | Indisponibilidade de serviços e conectividade | 12/25 | Alto |
| R-06 | Permanência de acessos de ex-funcionários | 16/25 | Alto |
| R-07 | Vulnerabilidades decorrentes de falhas no Patch Management | 12/25 | Alto |
| R-08 | Fragilidades na gestão de fornecedores e terceiros | 16/25 | Alto |
| R-09 | Engenharia social e phishing | 16/25 | Alto |
| R-10 | Insuficiência de monitoramento e resposta a incidentes | 16/25 | Alto |

**Observação:** as pontuações correspondem aos registros consolidados do exercício. A pontuação residual dos riscos não foi determinada por meio de comprovação de implementação e eficácia dos respectivos tratamentos.

## 5. Planos de tratamento

Foram elaborados dez planos de tratamento no projeto educacional.

Cinco planos foram elaborados pelo autor e avaliados individualmente. Os outros cinco reúnem conteúdo de referência.

### R-01 — Permissões excessivas

**Situação analisada:** usuários com permissões abrangentes de leitura, edição ou exclusão de documentos, associadas à ausência de revisão periódica.

**Tratamento proposto:** aplicação do princípio do menor privilégio, segregação de funções, revisão de permissões e procedimentos de gestão de acessos.

**Situação:** plano-modelo elaborado. Implementação não comprovada.

### R-02 — Acesso Não Autorizado sem MFA

**Situação analisada:** possibilidade de utilização indevida de credenciais em sistemas corporativos sem exigência adequada de autenticação multifator.

**Tratamento proposto:** implementação de MFA nos acessos abrangidos, revisão de caminhos de autenticação, governança de exceções, testes de eficácia e monitoramento.

**Situação:** plano de tratamento elaborado; implementação integral e eficácia geral não comprovadas.


### R-03 — Ransomware

**Situação analisada:** exposição de servidores e informações corporativas a ransomware, com ausência de testes adequados de restauração.

**Tratamento proposto:** fortalecimento dos backups, testes periódicos de recuperação, proteção de endpoints, conscientização e revisão dos procedimentos de resposta.

**Situação:** plano-modelo elaborado. Implementação não comprovada.

### R-04 — Vazamento acidental de dados pessoais

**Situação analisada:** possibilidade de compartilhamento incorreto de planilhas ou documentos com informações pessoais e confidenciais.

**Tratamento proposto:** classificação da informação, conferência de destinatários, compartilhamento seguro, treinamento e avaliação da necessidade de controles de prevenção de perda de dados.

**Situação:** plano elaborado e avaliado.


### R-05 — Indisponibilidade de serviços

**Situação analisada:** dependência de conectividade sem redundância adequada e ausência de planejamento formal de recuperação.

**Tratamento proposto:** redundância de conectividade, mecanismos de contingência, planejamento de recuperação e testes de continuidade.

**Situação:** plano-modelo elaborado. Implementação não comprovada.

### R-06 — Acessos de ex-funcionários

**Situação analisada:** contas que podem permanecer ativas após desligamentos, relacionadas a falhas de comunicação entre áreas e ausência de procedimento formal de offboarding.

**Tratamento proposto:** processo de revogação de acessos, integração entre RH e TI, revisões periódicas e automação dos controles de desligamento.

**Situação:** plano elaborado e avaliado.


### R-07 — Patch Management

**Situação analisada:** equipamentos e servidores com atualizações pendentes, controles manuais e ausência de inventário e cronograma suficientemente definidos.

**Tratamento proposto:** política de gerenciamento de atualizações, inventário de ativos, priorização de correções, automatização e verificação periódica.

**Situação:** plano-modelo elaborado. Implementação não comprovada.

### R-08 — Gestão de fornecedores e terceiros

**Situação analisada:** exposição relacionada a relações com fornecedores e terceiros e à necessidade de governança de seus riscos.

**Diretrizes de tratamento do modelo:** avaliação de riscos de terceiros, critérios de contratação, requisitos de segurança, acompanhamento de obrigações e revisões periódicas.

**Situação:** plano-modelo elaborado. Implementação não comprovada.

### R-09 — Engenharia social e phishing

**Situação analisada:** possibilidade de comprometimento de contas e informações por técnicas de engenharia social.

**Diretrizes de tratamento:** conscientização, treinamento, proteção dos canais corporativos, mecanismos adicionais de autenticação e processos de comunicação de eventos suspeitos.

**Situação:** plano elaborado e avaliado.


### R-10 — Monitoramento e resposta a incidentes

**Situação analisada:** insuficiência de mecanismos de identificação, acompanhamento e resposta a eventos relevantes de segurança.

**Diretrizes de tratamento:** centralização de registros pertinentes, definição de alertas, procedimentos de resposta, responsabilidades, escalonamento e exercícios de validação.

**Situação:** plano elaborado e avaliado.


**Limite documental:** os controles descritos sintetizam as propostas e diretrizes conhecidas do projeto. Não constituem comprovação de que todas as medidas foram adotadas.

## 6. Indicadores de acompanhamento

Foram estudados indicadores de desempenho (KPIs) e indicadores de risco (KRIs), com aplicação educacional especialmente ao R-02.

| Indicador proposto | Tipo | Finalidade |
|---|---|---|
| Percentual de contas do escopo com MFA obrigatório | KPI | Acompanhar cobertura de autenticação |
| Percentual de caminhos de autenticação avaliados | KPI | Acompanhar abrangência dos testes |
| Percentual de ações concluídas dentro do prazo | KPI | Acompanhar execução do tratamento |
| Contas privilegiadas sem MFA exigido | KRI | Identificar exposição relevante |
| Exceções vencidas ou sem aprovação adequada | KRI | Identificar fragilidades de governança |
| Autenticações sem MFA identificadas em caminhos sujeitos ao requisito | KRI | Identificar condições incompatíveis com o controle esperado |

**Observação:** os indicadores constituem propostas de acompanhamento. Metas, fontes, periodicidade, responsáveis e valores operacionais não foram estabelecidos como medições reais da organização.

## 7. Avaliação simulada de evidências — R-02

A análise educacional de evidências foi concentrada no R-02.

### 7.1 Evidências EV-01 a EV-04

| Evidência | Conteúdo simulado | Limitação principal |
|---|---|---|
| EV-01 | Política de autenticação | Aprovação independente não comprovada |
| EV-02 | Captura de tela indicando MFA habilitado | Escopo, origem e data não suficientemente demonstrados |
| EV-03 | Planilha de cobertura, com 80 de 100 contas marcadas como MFA habilitado | Inventário completo e exigência efetiva de MFA não comprovados |
| EV-04 | Teste laboratorial de autenticação | Abrangência limitada |

A análise identificou que evidências pontuais não são suficientes para demonstrar implementação integral de um controle corporativo.

No caso da EV-03, a proporção registrada na planilha não deve ser apresentada como cobertura oficial do MFA, pois a população abrangida e a obrigatoriedade efetiva não foram validadas.

### 7.2 Relatório RT-02

O relatório fictício RT-02 apresentou seis cenários laboratoriais de autenticação:

| Teste | Resultado descrito |
|---|---|
| T-01 | MFA exigido no portal web |
| T-02 | MFA exigido no painel administrativo |
| T-03 | MFA exigido na VPN |
| T-04 | Autenticação concluída sem MFA em cliente legado de e-mail |
| T-05 | Acesso sem MFA durante exceção temporária |
| T-06 | MFA exigido após recuperação de acesso |

Os resultados demonstram comportamentos observados nos cenários testados, sem comprovar abrangência completa do ambiente corporativo.

### 7.3 Constatação preliminar C-04

O teste T-04 registrou autenticação sem MFA por meio de cliente legado de e-mail, utilizando conta corporativa de laboratório.

A constatação foi classificada educacionalmente como **preliminar**, pois não estavam confirmados integralmente o escopo da política, os recursos acessíveis, a extensão do comportamento ou a existência de exceção aplicável.

Não foi caracterizada não conformidade definitiva nem incidente de segurança.

### 7.4 Exceção EXC-MFA-005

A exceção temporária analisada apresentava informações de solicitação e aprovação, mas permaneciam lacunas sobre a autoridade competente para aceitar o risco, os controles compensatórios, o monitoramento e as condições de encerramento.

O exercício reforçou a necessidade de governança das exceções, sem presumir sua regularidade definitiva.

### 7.5 Plano de Ações Corretivas PAC-C04

Foi elaborado um plano educacional contemplando:

- Validação da constatação.
- Contenção proporcional da exposição.
- Correção condicionada ao diagnóstico.
- Análise de causa raiz e prevenção de recorrência.
- Definição de responsabilidades e prazos.
- Verificação de implementação e eficácia.

**Status:** elaborado e avaliado, sem comprovação de execução.


## 8. Análise do risco residual e simulação H-02

O R-02 possui a seguinte classificação atual:

| Campo | Registro |
|---|---|
| Probabilidade | 4/5 |
| Impacto | 5/5 |
| Nível atual | 20/25 |
| Classificação | Crítico |
| Risco residual oficial | Não avaliado |

As evidências disponibilizadas não permitem atribuir uma nova pontuação residual fundamentada.

### Simulação hipotética H-02

Para estudar a possível influência de controles, foi desenvolvido o cenário H-02, que pressupõe implementação e funcionamento de medidas de MFA, avaliação dos caminhos de autenticação, correção do T-04 e governança de exceções.

Foi calculada uma estimativa exclusivamente didática:

- Probabilidade hipotética: 2/5.
- Impacto hipotético: 5/5.
- Pontuação simulada: 10/25 — Alto.

**A pontuação de 10/25 não constitui risco residual oficial e não comprova redução efetiva do R-02.**

O R-02 permanece em 20/25 — Crítico, com risco residual não avaliado.

## 9. Governança e responsabilidades

O exercício abordou a necessidade de definição formal das responsabilidades pelo tratamento e acompanhamento dos riscos.

| Função | Responsabilidade proposta |
|---|---|
| Proprietário do risco | Responder pelo risco conforme a governança da organização |
| Segurança da Informação | Apoiar critérios técnicos e avaliação de controles |
| Equipes técnicas | Executar medidas aprovadas |
| GRC | Acompanhar riscos, indicadores, planos e evidências |
| Validação independente | Verificar, quando aplicável, a eficácia das medidas |
| Autoridade competente | Aprovar decisões de tratamento, exceções e eventual aceitação de risco |

A organização fictícia não teve designações formais de responsáveis comprovadas.

O projeto também diferenciou a conclusão de um plano, o encerramento de uma constatação e a aceitação formal de risco, que representam decisões e processos distintos.

## 10. Competências desenvolvidas

A conclusão educacional do projeto permitiu exercitar:

- Identificação e documentação de riscos corporativos.
- Avaliação qualitativa de probabilidade e impacto.
- Priorização de riscos.
- Elaboração de planos de tratamento.
- Identificação de controles preventivos, detectivos e de resposta.
- Utilização de KPIs e KRIs.
- Avaliação de suficiência e confiabilidade de evidências.
- Análise da eficácia e abrangência dos controles.
- Gestão de exceções.
- Documentação de constatações e ações corretivas.
- Avaliação conceitual de risco residual.
- Elaboração de cenários hipotéticos.
- Comunicação executiva.
- Governança e responsabilidades.

## 11. Limitações do projeto

Este relatório descreve um ambiente empresarial fictício e atividades simuladas.

As principais limitações são:

1. Ausência de ambiente produtivo corporativo efetivamente auditado.
2. Ausência de comprovação de implementação dos dez planos.
3. Evidências e testes fictícios, com abrangência delimitada.
4. Ausência de avaliações residuais fundamentadas por resultados reais.
5. Ausência de aprovação corporativa formal das decisões e dos tratamentos.
6. Ausência de comprovação de aceitação de riscos.
7. Parte dos planos foi elaborada como conteúdo de referência.

Essas limitações não invalidam os objetivos de aprendizagem, mas precisam ser declaradas em qualquer apresentação profissional do portfólio.

## 12. Conclusão final

O Projeto 1 — Matriz de Riscos de Segurança da Informação da TechSecure foi **concluído no âmbito educacional**.

Foram catalogados dez riscos, elaborados dez planos de tratamento e desenvolvidas atividades práticas de acompanhamento, avaliação de evidências, análise de controles, elaboração de constatações e comunicação executiva.


O projeto demonstrou a importância de diferenciar risco identificado, plano elaborado, controle implementado e redução efetivamente comprovada.

O R-02, principal risco do cenário, permanece formalmente registrado em 20/25 — Crítico, com risco residual não avaliado.

A conclusão educacional não representa execução operacional dos tratamentos nem certificação de conformidade corporativa.

**Status final:** Projeto 1 concluído educacionalmente, apto à apresentação como estudo de caso simulado em portfólio de Analista de GRC Júnior.

---

**Encerramento do relatório — TechSecure, Projeto 1.**
