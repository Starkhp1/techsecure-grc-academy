# Aula guiada · TechSecure GRC Academy

Origem dos textos — Conteúdo de referência.

As expressões entre chaves recebem os valores do cenário exibido pela Academy durante a aula.

## Capítulo 1 — Começando do zero: o que é GRC

Tempo previsto — 3 min.

### Abertura

Você vai entender o que GRC faz, o que significa proteger informação e por onde começar na TechSecure.

### Passo 1 — Três perguntas que organizam o trabalho

**Bolha**

GRC significa Governança, Riscos e Compliance. Quem decide? O que pode dar errado? O combinado está sendo cumprido? Essas três perguntas guiam os projetos.

Tela — `#/portfolio`. Elemento — `css:.portfolio-overview`.

**Em palavras simples**

Pense nas regras de uma casa. Governança define quem decide e quem faz o quê. Risco é o que pode dar errado e o tamanho do efeito. Compliance é conferir se as regras combinadas e exigidas estão sendo cumpridas.

**Na TechSecure**

A TechSecure é uma empresa fictícia de tecnologia com cerca de {staff} colaboradores no cenário. Usa sistemas corporativos, trata dados pessoais e depende de fornecedores. Os casos e as evidências são hipotéticos.

**Como ler esta tela**

No portfólio, Contexto descreve a empresa. Nos cartões, cada projeto mostra uma etapa do trabalho. A aula usa esses registros para explicar as decisões de uma pessoa analista de GRC júnior.

**Por que isso importa**

Esse papel ajuda a organizar decisões, responsáveis, prazos e provas do que foi feito. A equipe técnica pode executar uma proteção, e GRC acompanha o motivo e como testar o resultado.

**Erro comum**

Uma tela bem preenchida é um exercício de documentação. Os projetos são educacionais e simulados. Eles não registram auditoria real, certificação nem experiência profissional.

**Em uma frase**

GRC ajuda a decidir, lidar com incertezas e verificar o cumprimento das regras.

Glossário do passo — `#/estudos/grc`, `#/estudos/governanca`, `#/estudos/risco`, `#/estudos/gestao-fornecedores`.

### Passo 2 — Proteger a informação em três sentidos

**Bolha**

Confidencialidade protege quem pode ler. Integridade protege a informação contra alterações indevidas. Disponibilidade permite usar a informação na hora em que ela faz falta.

Tela — `#/policy/PSI-01`. Elemento — `css:[data-policy-section="PSI-01"] summary`.

**Em palavras simples**

Imagine um caderno compartilhado. Só as pessoas autorizadas podem abrir: confidencialidade. As páginas precisam continuar completas e corretas: integridade. O caderno deve estar acessível quando alguém precisar: disponibilidade.

**Na TechSecure**

Na simulação, uma ficha de cliente tem leitura restrita à equipe autorizada. O endereço precisa manter a versão correta. O atendimento precisa conseguir consultar essa ficha no horário de trabalho.

**Como ler esta tela**

A seção Objetivo da política reúne os três nomes. Ao ler uma consequência na ficha de risco, pergunte qual deles ficaria prejudicado.

**Por que isso importa**

O efeito orienta a proteção escolhida. Uma regra de acesso restringe leitura. Uma cópia recuperável ajuda a retomar o serviço após uma falha.

**Erro comum**

Pensar só em sigilo deixa passar falhas importantes. Um documento indisponível ou corrigido sem autorização já pode prejudicar o trabalho.

**Em uma frase**

A informação deve ser acessível para quem pode usá-la, correta e disponível na hora certa.

Glossário do passo — `#/estudos/psi`, `#/estudos/ativo`, `#/estudos/impacto`.

### Passo 3 — Do risco ao plano de evolução

**Bolha**

A cadeia começa com um risco. A política registra a diretriz. A auditoria verifica o critério. O NIST organiza as melhorias. O menu lateral abre cada projeto.

Tela — `#/portfolio`. Elemento — `trace-R-02`.

**Em palavras simples**

Pense numa infiltração em casa. Você localiza o problema, combina uma regra para lidar com ele, verifica se foi atendida e organiza os reparos que faltam.

**Na TechSecure**

O mapa do portfólio reúne as referências da mesma exposição em projetos diferentes. R-02 é o identificador da ficha de acesso indevido.

**Como ler esta tela**

Leia a linha da esquerda para a direita. O menu lateral dá acesso aos quatro projetos. A Central de Estudos reúne definições para consultar durante o percurso.

**Por que isso importa**

A cadeia ajuda a encontrar por que uma regra existe e que trabalho foi planejado para colocar a proteção em prática.

**Em uma frase**

Ficha, política, auditoria e plano respondem a perguntas diferentes sobre o mesmo risco.

Glossário do passo — `#/estudos/grc`, `#/estudos/psi`, `#/estudos/planejamento-auditoria`, `#/estudos/nist-csf`.

**Registros relacionados**

- Abrir a Matriz de Riscos — `#/matriz`.
- Abrir a Central de Estudos — `#/estudos`.

### O que você aprendeu

- Governança define decisões e responsabilidades. Riscos avaliam o que pode dar errado. Compliance verifica o cumprimento das regras.
- Proteger informação inclui limitar a leitura, manter os dados corretos e permitir o uso quando necessário.
- Os quatro projetos ligam um risco a uma diretriz, a uma verificação e a um plano de evolução.

### Revisão

#### Pergunta 1

Qual atividade representa governança no exemplo da casa?

- A. Definir quem decide as regras de uso e quem cuida das chaves. **Resposta esperada.** Governança define decisões e responsabilidades.
- B. Imaginar o que aconteceria se uma chave fosse perdida. Isso examina um risco, pois descreve um evento possível e seu efeito.
- C. Checar se a regra acordada de guardar as chaves foi cumprida. Essa verificação é um exemplo de compliance.

#### Pergunta 2

Apenas pessoas autorizadas podem ler a ficha de um cliente. Qual proteção esse exemplo mostra diretamente?

- A. Disponibilidade. Disponibilidade é ter acesso quando necessário.
- B. Confidencialidade. **Resposta esperada.** Confidencialidade limita a leitura a quem tem autorização.
- C. Integridade. Integridade é manter os dados corretos, completos e protegidos contra alterações indevidas.

## Capítulo 2 — Projeto 1: Matriz de Riscos

Tempo previsto — 4 min.

### Abertura

Você vai desmontar um risco em partes, ler a matriz e entender o que muda quando uma proteção é planejada ou testada.

### Passo 1 — O que está em risco no R-02

**Bolha**

Ativo é o que protegemos. Ameaça é o que pode causar dano. Vulnerabilidade é a fragilidade. Consequência é o efeito do ocorrido. Veja essas partes na ficha de R-02.

Tela — `#/risk/R-02`. Elemento — `risk-vulnerability`.

**Em palavras simples**

Numa loja, um estoque tem valor. Uma tentativa de furto é ameaça, uma porta mal fechada é vulnerabilidade e a perda da mercadoria é consequência.

**Na TechSecure**

Na ficha de R-02, o ativo registrado é {riskAsset}. A ameaça é {riskThreat}. O ponto fraco descrito é {riskVulnerability}. O efeito registrado é {riskConsequence}.

**Como ler esta tela**

A ficha separa cenário, fragilidade e consequência. MFA é autenticação multifator: pede pelo menos duas categorias de prova de identidade, como algo que você sabe (senha) e algo que possui (um dispositivo).

**Por que isso importa**

Separar os blocos ajuda a escolher uma proteção que atue no ponto fraco e a prever o que precisa ser acompanhado.

**Erro comum**

A falta de MFA é uma fragilidade. A ameaça é o possível uso indevido da credencial que se aproveita dessa fragilidade.

**Em uma frase**

Descreva o que tem valor, o que pode acontecer, por onde e com que efeito.

Glossário do passo — `#/estudos/ativo`, `#/estudos/ameaca`, `#/estudos/vulnerabilidade`, `#/estudos/risco`, `#/estudos/mfa`.

### Passo 2 — Ler uma célula da matriz

**Bolha**

Probabilidade é a chance. Impacto é a gravidade do efeito. Na matriz, encontre a linha da probabilidade e a coluna do impacto. O nível é o produto dos dois.

Tela — `#/matriz`. Elemento — `risk-sample`.

**Em palavras simples**

Leia a grade como um mapa de assentos. A linha e a coluna localizam o lugar. Aqui, a linha mostra a chance numa escala de 1 a 5 e a coluna mostra o impacto, também de 1 a 5.

**Na TechSecure**

A posição registrada de R-02 é {riskCell}. Seu nível é {riskLevel}. A matriz tem {mapped} riscos posicionados pelos fatores disponíveis.

**Como ler esta tela**

O número pequeno no canto é o nível. O número grande conta os riscos daquela célula. Os chips mostram IDs das fichas e +N informa quantos IDs ainda podem ser vistos no painel.

**Por que isso importa**

A cor forte mostra ocupação. A cor suave mostra célula vazia. O símbolo diferencia a faixa: Baixo 1–{low}, Moderado {moderateStart}–{moderate}, Alto {highStart}–{high} e Crítico {criticalStart}–25.

**Erro comum**

A contagem de riscos e o nível do cruzamento têm significados diferentes. A cor suave pode aparecer numa faixa crítica quando não há risco naquela célula.

**Em uma frase**

Cruze os fatores, leia o nível no canto e use o número central para contar os riscos.

Glossário do passo — `#/estudos/probabilidade`, `#/estudos/impacto`, `#/estudos/matriz-5x5`.

**Textos da interação**

- `hint` — Passe o mouse ou toque na célula destacada.
- `label` — Inspecionar a célula
- `confirmation` — P{probability} × I{impact} = {score} · {classification} — {riskIds}.
- `unassessed` — Não avaliado. Sem os dois fatores, o risco fica fora da matriz.

### Passo 3 — E se a chance ou o impacto mudar?

**Bolha**

Mude probabilidade ou impacto no simulador. Repare no nível e na célula em destaque. Restaure os valores registrados quando terminar.

Tela — `#/matriz`. Elemento — `risks-matrix`.

**Em palavras simples**

Imagine ajustar os itens de uma lista de compras para comparar valores. O ensaio muda o resultado provisório, enquanto o registro de uma compra já feita fica no lugar.

**Na TechSecure**

O simulador parte dos fatores de R-02 disponíveis no sistema. Registro de origem: {riskCell}, {riskLevel}.

**Como ler esta tela**

Cada seletor altera um fator. A bolha mostra a conta e o destaque acompanha o cruzamento. Restaurar valores reais retorna aos fatores do registro.

**Por que isso importa**

Experimentar os dois fatores mostra quais mudanças pesam mais. Uma nova avaliação utiliza a evidência e a justificativa do caso.

**Erro comum**

Use a simulação para estudar hipóteses. Se faltar um fator no registro, mantenha o risco sem posição na grade até haver informação suficiente.

**Em uma frase**

O ensaio ensina o efeito das mudanças. A ficha continua com os fatores registrados.

Glossário do passo — `#/estudos/probabilidade`, `#/estudos/impacto`, `#/estudos/matriz-5x5`.

**Textos da interação**

- `label` — E se...?
- `restore` — Restaurar valores reais
- `simulation` — Simulação — sem gravação
- `formula` — Nível = Probabilidade × Impacto
- `probability` — Probabilidade
- `impact` — Impacto
- `unassessed` — Não avaliado

### Passo 4 — Risco antes e depois dos controles

**Bolha**

O risco inerente é o ponto de partida. O residual é o que sobra após considerar as proteções. A avaliação residual precisa de controles informados e justificativa manual.

Tela — `#/risk/R-02`. Elemento — `risk-residual`.

**Em palavras simples**

Numa casa, um cadeado ajuda a prevenir entrada. Um alarme ajuda a detectar a entrada. Consertar a porta e recuperar o acesso ajuda a corrigir o efeito. Ainda sobra algum risco mesmo com essas medidas.

**Na TechSecure**

Exemplos hipotéticos da TechSecure: exigir MFA antes da entrada é preventivo, gerar alerta de acesso incomum é detectivo e revogar uma sessão indevida com recuperação da conta é corretivo.

**Como ler esta tela**

Na ficha, a análise inerente vem antes da residual. Os fatores residuais, os controles considerados e a justificativa pertencem ao registro manual. A aba Residual da matriz usa apenas essas avaliações.

**Por que isso importa**

A avaliação manual registra por que o efeito esperado de um controle foi considerado. Isso permite revisar a decisão quando surgir nova informação.

**Erro comum**

Uma proposta de controle ou um plano encerrado não cria automaticamente um residual. Se faltam dados, a avaliação fica como Não avaliado.

**Em uma frase**

O residual depende de uma avaliação registrada do risco depois dos controles considerados.

Glossário do passo — `#/estudos/controles`, `#/estudos/risco-inerente`, `#/estudos/risco-residual`, `#/estudos/mfa`.

### Passo 5 — Escolher uma resposta e acompanhar o plano

**Bolha**

Evitar, mitigar, compartilhar ou transferir e aceitar são respostas possíveis. O plano torna a escolha acompanhável com responsável, prazo e status.

Tela — `#/plans`. Elemento — `css:[data-grid-id="tratamento"]`.

**Em palavras simples**

Se uma rua alaga, você pode mudar de caminho, preparar uma passagem mais segura, dividir custos de recuperação com um seguro ou aceitar o atraso de uma rota pouco usada. Cada escolha tem consequências.

**Na TechSecure**

Exemplos hipotéticos: desligar um serviço desnecessário é evitar. Propor MFA é mitigar. Um seguro pode compartilhar a perda financeira. Manter uma exposição baixa com justificativa é aceitar.

**Como ler esta tela**

Na tabela, o plano liga um risco a uma ação, uma pessoa ou equipe responsável, um prazo e um status. No conjunto inicial, as ações começam Pendentes. A tabela mostra a situação de cada registro agora.

**Por que isso importa**

Uma escolha explícita torna possível cobrar um prazo, revisar uma decisão de aceitação e conferir a execução.

**Erro comum**

Transferir parte do impacto financeiro não elimina a responsabilidade de cuidar do serviço. O status da ação descreve seu andamento, e a eficácia precisa de verificação.

**Em uma frase**

Registre a resposta, quem vai agir, até quando e como acompanhar.

Glossário do passo — `#/estudos/tratamento`, `#/estudos/plano-tratamento`, `#/estudos/responsavel-risco`.

### O que você aprendeu

- Separe o que está exposto, o que pode causar o dano, a fragilidade e o efeito para o negócio.
- A matriz usa a chance e o impacto registrados. Riscos com fatores faltantes aparecem fora da grade.
- Escolher uma resposta e concluir uma ação são decisões diferentes de avaliar de novo o risco.

### Revisão

#### Pergunta 1

No R-02, qual elemento é um exemplo de vulnerabilidade?

- A. A ausência de MFA no acesso. **Resposta esperada.** A falta de proteção é a fragilidade que facilita o uso indevido.
- B. A tentativa de usar uma credencial comprometida. A tentativa é uma ameaça, uma possível causa do evento.
- C. A exposição de dados depois de um acesso indevido. A exposição é uma consequência da ocorrência.

#### Pergunta 2

Que informação permite incluir um risco na visualização Residual?

- A. Uma ação com status Concluída. O status é do plano. A matriz exige um registro independente de avaliação manual.
- B. A avaliação manual com fatores, controles considerados e justificativa. **Resposta esperada.** Ela sustenta a posição e documenta por que o risco residual foi avaliado assim.
- C. A cor do risco na matriz inerente. A faixa inicial não informa o que sobra depois dos controles considerados.

## Capítulo 3 — Projeto 2: Política de Segurança da Informação

Tempo previsto — 3 min.

### Abertura

Você vai ler a minuta da política, encontrar a origem de uma regra e distinguir requisitos, controles e versões.

### Passo 1 — A regra geral, o detalhe e a rotina

**Bolha**

A Política de Segurança da Informação, ou PSI, explica o que a empresa pretende proteger e por quê. A norma detalha a regra. O procedimento mostra o passo a passo.

Tela — `#/policy`. Elemento — `policy-title`.

**Em palavras simples**

Numa escola, a política define que só pessoas autorizadas retiram crianças. A norma diz quais documentos conferem a autorização. O procedimento descreve a ordem de conferência no balcão.

**Na TechSecure**

A TechSecure tem uma minuta educacional de PSI. Ela explicita diretrizes propostas para o cenário, como proteção reforçada nos acessos que apresentam maior exposição.

**Como ler esta tela**

O selo no topo informa Minuta educacional v0.9 — sem aprovação institucional. O documento está pronto para estudo e continua sem aprovação como política vigente.

**Por que isso importa**

Os níveis se complementam. Se o passo a passo mudar, a diretriz pode continuar válida e orientar o novo procedimento.

**Erro comum**

Um rascunho detalhado continua rascunho. A redação do documento e sua aprovação são etapas distintas.

**Em uma frase**

Política define direção, norma detalha a regra e procedimento ensina a execução.

Glossário do passo — `#/estudos/psi`, `#/estudos/politica-norma-procedimento`, `#/estudos/governanca`.

### Passo 2 — Navegar pelo sumário da PSI

**Bolha**

Use o sumário para ir a uma seção. Conforme a leitura avança, o destaque acompanha a seção visível.

Tela — `#/policy`. Elemento — `policy-toc`.

**Em palavras simples**

O sumário é como o índice de um livro. Também marca o ponto da leitura quando você muda de seção na página.

**Na TechSecure**

Aqui há {sections} seções. Objetivo, abrangência e governança orientam o documento. Classificação, acessos e senhas definem proteção.

As demais tratam dispositivos, compartilhamento, vulnerabilidades, backups, fornecedores, incidentes e conformidade.

**Como ler esta tela**

Os IDs PSI-01 a PSI-13 identificam as seções. O sumário pula para o trecho selecionado. A busca da política ajuda a localizar uma expressão dentro da minuta.

**Por que isso importa**

Encontrar a regra certa ajuda quem precisa esclarecer um dever, registrar um risco ou preparar uma verificação.

**Em uma frase**

Escolha o assunto no sumário e leia a diretriz na seção correspondente.

Glossário do passo — `#/estudos/psi`, `#/estudos/gestao-acessos`, `#/estudos/gestao-fornecedores`, `#/estudos/backup`.

**Textos da interação**

- `hint` — Acompanhe a seção em destaque ao usar o sumário.
- `label` — Acompanhar a seção 6
- `confirmation` — {title} · o sumário acompanhou a leitura.

### Passo 3 — Quatro níveis para usar e compartilhar informação

**Bolha**

A classificação indica quanto cuidado uma informação exige. A Seção 4.5 explica quando rever o nível e como registrar uma mudança.

Tela — `#/policy/PSI-04`. Elemento — `css:[data-policy-section="PSI-04"] summary`.

**Em palavras simples**

Pense em etiquetas que indicam quem pode abrir um envelope. Quanto maior o dano de uma divulgação, mais restrito deve ser o acesso.

**Na TechSecure**

Exemplos da minuta: material institucional liberado é Público. Procedimento administrativo rotineiro é de Uso Interno. Contrato comercial sem publicação é Confidencial. Registro médico de colaborador é Restrito.

**Como ler esta tela**

Na Seção 4.5, a revisão pode manter, subir ou reduzir o nível. Se mudar, registre o nível anterior, o novo, a justificativa, a data e os responsáveis. Atualize rótulos, permissões e proteções.

**Por que isso importa**

A classificação direciona quem recebe, como guardar e se a informação pode ser compartilhada. Uma mudança de uso pode alterar a proteção necessária.

**Erro comum**

Informação antiga não se torna pública automaticamente. A redução de restrição exige justificativa e autorização.

**Em uma frase**

Classifique para escolher a proteção e registre por que uma classificação mudou.

Glossário do passo — `#/estudos/psi`, `#/estudos/ativo`, `#/estudos/lgpd`.

### Passo 4 — Da Seção 6 ao controle A.8.5

**Bolha**

A Seção 6 trata Senhas e Autenticação. O vínculo com R-02 explica por que a minuta aponta para A.8.5, o controle de autenticação segura.

Tela — `#/policy/PSI-06`. Elemento — `policy-links`.

**Em palavras simples**

Pense numa lista de medidas de proteção para situações diferentes. Primeiro descubra a exposição, depois escolha a medida e documente o motivo.

**Na TechSecure**

R-02 descreve acesso indevido no cenário. A Seção 6 propõe autenticação mais forte para acessos de maior exposição. A.8.5 é a referência de autenticação segura.

**Como ler esta tela**

ISO/IEC 27001 define requisitos para um SGSI, o sistema que organiza a gestão de segurança. Seu Anexo A traz controles de referência.

A ISO/IEC 27002 orienta como usar controles. A SoA, Declaração de Aplicabilidade, registra os controles necessários e justifica sua aplicabilidade.

**Por que isso importa**

Vincular risco, diretriz e controle permite explicar a escolha. A LGPD é a lei brasileira sobre tratamento de dados pessoais. Suas obrigações aplicáveis também entram nas decisões de proteção.

**Erro comum**

Uma referência ao controle mostra a intenção da diretriz. Sua adoção e eficácia precisam de evidência.

**Em uma frase**

O risco explica por que a regra existe. O controle mostra qual medida ela orienta.

Glossário do passo — `#/estudos/mfa`, `#/estudos/iso-27001`, `#/estudos/iso-27002`, `#/estudos/sgsi`, `#/estudos/anexo-a`, `#/estudos/soa`, `#/estudos/lgpd`.

**Registros relacionados**

- Ficha do risco R-02 — `#/risk/R-02`.

### Passo 5 — Ler a versão e a origem

**Bolha**

Comparar versões mostra o que entrou ou saiu do texto. As etiquetas indicam se o conteúdo é autoral, exemplar ou hipotético.

Tela — `#/policy/PSI-06`. Elemento — `policy-versions`.

**Em palavras simples**

Comparar versões é como colocar dois rascunhos lado a lado com os trechos alterados marcados.

**Na TechSecure**

Na TechSecure, a minuta contém o texto-base do projeto. Quando existe redação anterior da seção, a comparação usa o histórico. Com uma versão só, o tour pode mostrar uma prévia didática identificada.

**Como ler esta tela**

As marcações Adições e Remoções mostram o que mudou. Elaborado pelo autor identifica texto registrado como autoral. Conteúdo de referência identifica o texto-base. Dado hipotético da simulação identifica informação fictícia do cenário.

**Por que isso importa**

A origem ajuda a saber quem escreveu ou forneceu o dado. A comparação ajuda a revisar as mudanças.

**Erro comum**

Uma nova versão não altera por si só o selo de minuta nem representa aprovação pela direção.

**Em uma frase**

Confira o que mudou, de onde veio o texto e qual é sua situação de aprovação.

Glossário do passo — `#/estudos/psi`, `#/estudos/governanca`.

**Textos da interação**

- `added` — Ver adições
- `removed` — Ver remoções
- `addMessage` — Trechos acrescentados à redação mais recente.
- `removeMessage` — Trechos presentes na redação anterior que foram removidos.

### O que você aprendeu

- A PSI estabelece diretrizes. A norma detalha regras e o procedimento explica a execução.
- Riscos ajudam a justificar diretrizes. Na Seção 6, R-02 se liga à autenticação segura, A.8.5.
- Origem, versão e aprovação são informações distintas. A minuta é um material educacional.

### Revisão

#### Pergunta 1

Qual item descreve um procedimento?

- A. A decisão de exigir proteção reforçada nos acessos críticos. Ela expressa uma diretriz de política.
- B. A regra que especifica quais acessos exigem a proteção. Ela detalha o requisito numa norma.
- C. O passo a passo para cadastrar e testar um segundo fator. **Resposta esperada.** Ele explica como executar a atividade.

#### Pergunta 2

O que o vínculo R-02 → Seção 6 → A.8.5 mostra?

- A. Por que a minuta propõe autenticação segura para aquele risco. **Resposta esperada.** A ligação documenta a motivação e a referência da diretriz.
- B. Que a autenticação foi testada e aprovada em produção. O vínculo não contém a evidência de implementação ou teste.
- C. Que a política deixou de ser uma minuta. A aprovação institucional é uma etapa separada.

## Capítulo 4 — Projeto 3: Auditoria ISO 27001

Tempo previsto — 4 min.

### Abertura

Você vai ler um plano, comparar evidências com requisitos, interpretar a conformidade da amostra e acompanhar uma ação corretiva.

### Passo 1 — O que a auditoria vai verificar

**Bolha**

Auditoria interna compara evidências com os critérios escolhidos para a avaliação. O objetivo diz por quê. O escopo delimita o que entra na análise.

Tela — `#/audit?view=plano`. Elemento — `audit-plan`.

**Em palavras simples**

Para conferir a organização de uma biblioteca, você escolhe o que verificar, em quais estantes e com qual regra. Examinar alguns livros representativos é amostragem.

**Na TechSecure**

O plano simulado abrange TI, acessos, informações, backups, fornecedores e incidentes. Prevê {auditDuration} dias úteis com documentos, entrevistas simuladas e amostras. Os critérios foram acordados para o exercício.

**Como ler esta tela**

Objetivo é a pergunta maior do trabalho. Escopo é o limite. Critério é a regra de comparação. Evidência é informação verificável. Metodologia descreve como as evidências serão examinadas.

**Por que isso importa**

O plano ajuda a escolher evidências relevantes e evita interpretar uma amostra como se cobrisse toda a empresa.

**Em uma frase**

Antes de concluir, saiba o que foi verificado, por qual regra e com que evidência.

Glossário do passo — `#/estudos/planejamento-auditoria`, `#/estudos/auditoria-escopo`, `#/estudos/auditoria-criterios`, `#/estudos/auditoria-evidencias`, `#/estudos/amostragem`.

### Passo 2 — Do requisito à evidência de AUD-04

**Bolha**

A pergunta do checklist indica a verificação. Compare a evidência esperada com a apresentada. Em AUD-04, o critério simulado refere-se ao MFA no sistema crítico amostrado.

Tela — `#/audit/AUD-04`. Elemento — `audit-criterion`.

**Em palavras simples**

Pense numa lista de inspeção de uma bicicleta. Para checar o freio, você define o que espera ver, testa o que chegou e registra o resultado para aquele item.

**Na TechSecure**

AUD-04 aparece como {aud04Status}. A amostra verifica a exigência pactuada de MFA. Consulte na ficha a evidência de autenticação esperada e a condição simulada apresentada.

**Como ler esta tela**

AUD-01 a AUD-12 são IDs do checklist de referência. Conforme atende ao critério. Não conforme mostra desvio sustentado por evidência.

Não avaliado indica falta de conclusão. Não aplicável indica critério fora do caso avaliado, com justificativa.

**Por que isso importa**

A comparação explícita ajuda a explicar a conclusão e o que seria preciso para testar de novo.

**Erro comum**

A exigência é específica do escopo acordado no exercício. Um resultado da ficha não demonstra a situação de todo o sistema nem serve como certificação.

**Em uma frase**

Leia a pergunta, a regra, a evidência e só então o resultado.

Glossário do passo — `#/estudos/checklist`, `#/estudos/auditoria-criterios`, `#/estudos/auditoria-evidencias`, `#/estudos/mfa`.

**Registros relacionados**

- Ver o checklist completo — `#/audit`.

### Passo 3 — Por que AUD-12 pode ficar sem conclusão

**Bolha**

Informação insuficiente deve ficar registrada. Quando a evidência não sustenta uma resposta, a situação pode ficar como Não avaliado.

Tela — `#/audit/AUD-12`. Elemento — `audit-criterion`.

**Em palavras simples**

Se o recibo de uma revisão não foi encontrado, você ainda não consegue afirmar se a revisão foi feita ou se foi deixada de lado.

**Na TechSecure**

O registro atual de AUD-12 é {aud12Status}. O item da amostra trata de recuperação de tecnologia. A referência inicial ficou sem conclusão por falta de evidência suficiente.

**Como ler esta tela**

Confira o que se esperava encontrar e o que está disponível. Uma constatação descreve o resultado da comparação. Uma não conformidade exige requisito aplicável e evidência objetiva de que ele não foi atendido.

**Por que isso importa**

Manter a incerteza visível mostra o que ainda precisa ser examinado e evita apresentar um desvio sem fundamento.

**Erro comum**

Não avaliado tem significado diferente de Não aplicável. Um critério pode se aplicar e ainda faltar evidência para concluir.

**Em uma frase**

Uma conclusão precisa de evidência suficiente para responder ao critério.

Glossário do passo — `#/estudos/auditoria-evidencias`, `#/estudos/constatacao`, `#/estudos/nao-conformidade`, `#/estudos/checklist`.

### Passo 4 — Calcular a conformidade da amostra

**Bolha**

A conformidade divide os critérios conformes pelos avaliados com resultado conclusivo. O painel deixa não avaliados e não aplicáveis fora da conta.

Tela — `#/audit`. Elemento — `audit-metrics`.

**Em palavras simples**

Para saber quantos aparelhos testados funcionaram, compare os que passaram ao conjunto que você conseguiu testar. Registre à parte os que aguardam teste.

**Na TechSecure**

A amostra atual tem {auditTotal} critérios. Há {conforming} conformes, {nonconforming} não conformes e {notEvaluated} não avaliados. Foram avaliados {evaluated}. Conta disponível: {auditEvaluationFormula}.

**Como ler esta tela**

No cartão Conformidade, o primeiro número da conta é o total conforme. O segundo soma conformes e não conformes. Sem avaliados, o sistema mantém a taxa como Não avaliado.

**Por que isso importa**

Conhecer a base do indicador permite comparar os resultados e enxergar quanto do trabalho ainda ficou sem conclusão.

**Erro comum**

O percentual descreve a amostra e os critérios da simulação. Certificação exigiria outro processo, com escopo e avaliação próprios.

**Em uma frase**

Leia a taxa junto com o número de itens avaliados e o escopo da amostra.

Glossário do passo — `#/estudos/amostragem`, `#/estudos/checklist`, `#/estudos/iso-27001`.

### Passo 5 — O que fazer depois de registrar NC-01

**Bolha**

Correção resolve o desvio visto. Análise de causa raiz investiga por que aconteceu. Ação corretiva trata essa causa. Verificação de eficácia testa se o problema deixou de se repetir.

Tela — `#/audit/NC-01`. Elemento — `audit-finding`.

**Em palavras simples**

Se o chão está molhado, secar é correção. Descobrir a origem do vazamento é análise de causa. Reparar a origem é ação corretiva. Observar se o chão fica seco é verificar eficácia.

**Na TechSecure**

Na NC-01 simulada, proteger os acessos afetados é uma correção proposta. Uma análise investigaria como a exigência de MFA deixou de ser aplicada. A ação corrigiria a causa encontrada e o teste avaliaria se o processo passou a cumprir a regra.

**Como ler esta tela**

A ficha liga o requisito ao que foi observado e à ação proposta. A conclusão da constatação descreve o achado da amostra. No plano, responsável, prazo e evidência de encerramento acompanham a ação.

**Por que isso importa**

A correção protege de imediato e a ação corretiva reduz a chance de repetição. A verificação separa promessa de resultado demonstrado.

**Erro comum**

Marcar uma ação como concluída exige evidência de encerramento. O resultado anterior do checklist continua registrado até nova avaliação.

**Em uma frase**

Resolva o desvio, investigue e trate a causa e teste o resultado.

Glossário do passo — `#/estudos/constatacao`, `#/estudos/nao-conformidade`, `#/estudos/correcao`, `#/estudos/causa-raiz`, `#/estudos/acao-corretiva`, `#/estudos/verificacao-eficacia`.

**Registros relacionados**

- Plano de ações corretivas — `#/audit?view=acoes`.

### Passo 6 — Acompanhar as ações e ler o relatório

**Bolha**

O relatório reúne o que foi verificado, de onde vieram os resultados e quais ações precisam de acompanhamento.

Tela — `#/audit?view=relatorio`. Elemento — `css:[data-audit-report-section="01"]`.

**Em palavras simples**

Pense num relatório de manutenção. Ele explica por que a inspeção aconteceu, o que foi examinado, quais problemas apareceram e o que precisa de trabalho.

**Na TechSecure**

A auditoria simulada tem um relatório com {auditReportSections} seções. O plano de ações lista {auditActions} ações corretivas, com {auditPending} pendentes no recorte atual.

**Como ler esta tela**

O resumo executivo destaca os achados. O objetivo registra a finalidade. O escopo delimita os assuntos. Os critérios identificam as regras. A metodologia descreve como foram verificadas.

As evidências registram o que foi examinado. As constatações reúnem os resultados e as não conformidades descrevem os desvios.

As recomendações propõem respostas. O plano registra responsáveis, prazos e evidências. A conclusão reúne os resultados e os próximos passos.

**Por que isso importa**

Os vínculos deixam você sair da síntese e examinar a evidência, o critério e a ação correspondente.

**Erro comum**

O plano começa pendente. Evidência de encerramento é necessária para concluir uma ação, e a eficácia deve ser verificada com um teste.

**Em uma frase**

Use o relatório para entender a amostra e o plano para acompanhar a resposta.

Glossário do passo — `#/estudos/planejamento-auditoria`, `#/estudos/auditoria-evidencias`, `#/estudos/acao-corretiva`, `#/estudos/verificacao-eficacia`.

**Registros relacionados**

- Ver responsáveis e prazos no plano — `#/audit?view=acoes`.

### O que você aprendeu

- O plano define o objetivo, o alcance, o critério e como obter evidências.
- O indicador de conformidade usa apenas itens avaliados com um resultado conclusivo.
- Corrigir o desvio, tratar sua causa e verificar eficácia são etapas diferentes.

### Revisão

#### Pergunta 1

Um critério se aplica, mas as informações disponíveis são insuficientes para concluir. Que resultado representa essa situação?

- A. Não conforme. Esse resultado precisa de evidência objetiva de desvio.
- B. Não aplicável. O critério se aplica. O problema está na informação disponível.
- C. Não avaliado. **Resposta esperada.** Esse resultado mantém visível que a análise ainda não sustenta uma conclusão.

#### Pergunta 2

Que base o indicador de conformidade usa?

- A. Todos os critérios cadastrados no checklist. O total cadastrado pode incluir critérios sem resultado conclusivo.
- B. A soma dos conformes e não conformes. **Resposta esperada.** Esses são os itens avaliados com resultado conclusivo.
- C. O total de ações corretivas com responsável. As ações acompanham respostas a achados. O indicador mede resultados dos critérios.

#### Pergunta 3

A equipe tratou a causa da falha de MFA e agora testa se os acessos abrangidos exigem a proteção. Que etapa o teste representa?

- A. Verificação de eficácia. **Resposta esperada.** O teste procura demonstrar se a ação alcançou o efeito esperado.
- B. Correção imediata. A correção trata o desvio observado para reduzir o efeito imediato.
- C. Análise de causa raiz. A análise investiga por que o desvio aconteceu, antes de tratar a causa.

## Capítulo 5 — Projeto 4 · NIST CSF 2.0

Tempo previsto — 4 min.

### Abertura

Conheça as seis funções do NIST CSF 2.0, leia os perfis e veja como as lacunas orientam um plano de melhorias.

### Passo 1 — Seis funções, um ciclo

**Bolha**

O NIST CSF 2.0 é um guia para organizar resultados de segurança. As seis funções ajudam a decidir, conhecer, proteger, detectar, responder e recuperar.

Tela — `#/nist`. Elemento — `nist-functions`.

**Em palavras simples**

Um framework é uma estrutura de referência. Pense no roteiro de um evento. Ele ajuda a distribuir tarefas e prever imprevistos.
O NIST, Instituto Nacional de Padrões e Tecnologia dos Estados Unidos, publicou o CSF 2.0 para organizar resultados de segurança cibernética.

**Na TechSecure**

◆ Govern (GV) orienta as decisões. Exemplo: definir responsabilidades pela política e pelos fornecedores.
◇ Identify (ID) identifica o que precisa de proteção. Exemplo: listar os sistemas que sustentam o atendimento.
▣ Protect (PR) reduz a exposição. Exemplo: propor um segundo tipo de confirmação além da senha para acessar sistemas.
◎ Detect (DE) percebe sinais de problema. Exemplo: analisar um alerta de acesso fora do padrão.
➜ Respond (RS) coordena a resposta. Exemplo: distribuir tarefas e avisar as áreas envolvidas após identificar um incidente.
↻ Recover (RC) orienta a retomada. Exemplo: restaurar os serviços prioritários e comunicar a recuperação.

**Como ler esta tela**

As siglas identificam as funções no gráfico e na tabela. Govern é transversal. As decisões e responsabilidades que ela define se aplicam às cinco outras funções.

**Por que isso importa**

A equipe consegue localizar em qual parte do trabalho falta uma decisão, uma prática ou uma evidência.

**Erro comum**

Uma função pode orientar várias atividades ao mesmo tempo. A lista é um mapa de responsabilidades, não uma sequência rígida de etapas.

**Em uma frase**

O NIST CSF dá nomes às partes do trabalho de segurança para que a equipe consiga coordená-las.

Glossário do passo — `#/estudos/nist-csf`, `#/estudos/nist-govern`, `#/estudos/nist-identify`, `#/estudos/nist-protect`, `#/estudos/nist-detect`, `#/estudos/nist-respond`, `#/estudos/nist-recover`.

### Passo 2 — Onde estamos e aonde queremos chegar

**Bolha**

Perfil atual é o que foi observado. Perfil-alvo é o que se quer alcançar. A lacuna é a distância entre os dois.

Tela — `#/nist`. Elemento — `nist-scale`.

**Em palavras simples**

Num mapa de viagem, você marca a origem e o destino antes de decidir o trajeto. A análise de lacunas faz isso para cada prática de segurança.

**Na TechSecure**

Na TechSecure, uma prática de acesso pode ter uma regra inicial registrada e um alvo que inclua aplicação, acompanhamento e melhorias. Os níveis e as justificativas da prática aparecem na ficha.

**Como ler esta tela**

A escala didática tem cinco níveis: 0 Inexistente, 1 Inicial, 2 Parcialmente implementado, 3 Implementado e acompanhado e 4 Otimizado. A opção Não avaliado indica que faltam elementos para atribuir um nível.

**Por que isso importa**

A comparação ajuda a escolher melhorias e explicitar quais informações ainda precisam ser verificadas.

**Erro comum**

Zero registra uma prática avaliada como inexistente. Não avaliado fica fora das médias. Os Tiers oficiais do NIST caracterizam o rigor da gestão, e a escala desta aula serve ao exercício.

**Em uma frase**

Leia atual, alvo e lacuna juntos e mantenha a falta de informação separada do nível zero.

Glossário do passo — `#/estudos/perfil-atual`, `#/estudos/perfil-alvo`, `#/estudos/gap-analysis`, `#/estudos/nist-tier`.

**Registros relacionados**

- Ver os níveis da prática PR-01 — `#/nist/PR-01`.

### Passo 3 — Leia o radar função por função

**Bolha**

Cada eixo do radar representa uma função. Compare as duas linhas no mesmo eixo e explore as práticas que compõem a média.

Tela — `#/nist`. Elemento — `nist-radar`.

**Em palavras simples**

Imagine uma roda com seis raios. Em cada raio, uma marca indica a situação atual e outra, a meta. A distância ao centro mostra o nível daquele raio.

**Na TechSecure**

Govern: {nistGVCurrent} → {nistGVTarget}. Identify: {nistIDCurrent} → {nistIDTarget}.
Protect: {nistPRCurrent} → {nistPRTarget}. Detect: {nistDECurrent} → {nistDETarget}.
Respond: {nistRSCurrent} → {nistRSTarget}. Recover: {nistRCCurrent} → {nistRCTarget}.

**Como ler esta tela**

A seta no texto vai do atual ao alvo. No gráfico, as cores e a legenda separam os perfis. Dentro de cada função, some os níveis atuais das práticas avaliadas e divida pela quantidade dessas práticas. Repita para os alvos com o mesmo conjunto de práticas.

**Por que isso importa**

Olhar cada eixo mostra onde a distância está concentrada. A figura inteira pode esconder diferenças importantes entre áreas.

**Erro comum**

Use a distância no eixo e a tabela de valores para comparar. A área ocupada pelo desenho depende da forma do radar.

**Em uma frase**

O radar é uma comparação por eixo. Cada eixo tem sua própria média de práticas avaliadas.

Glossário do passo — `#/estudos/perfil-atual`, `#/estudos/perfil-alvo`, `#/estudos/gap-analysis`.

**Textos da interação**

- `hint` — Passe o mouse ou clique em uma função do radar.
- `label` — Práticas da função
- `noPractices` — Sem práticas no recorte.
- `unassessed` — Não avaliado

### Passo 4 — Médias, cobertura e prioridade

**Bolha**

Cada função pesa o mesmo na média geral. A cobertura mostra quantas práticas sustentam a leitura.

Tela — `#/nist`. Elemento — `nist-metrics`.

**Em palavras simples**

Pense numa reunião em que cada equipe tem direito a um voto. A equipe que trouxe mais anotações continua tendo um voto. Aqui, cada função tem o mesmo peso.

**Na TechSecure**

Nos registros atuais da simulação, perfil atual {nistCurrent}, perfil-alvo {nistTarget}, lacuna média {nistGap} e cobertura {nistCoverage}.
A maior lacuna registrada é {nistLargest}, com {nistLargestGap} pontos. Respond ajuda a discutir como organizar a resposta a incidentes no cenário inicial.

**Como ler esta tela**

O indicador geral usa a média simples das seis funções. Cada função usa práticas com atual e alvo avaliados. A cobertura divide esse número de práticas pelo total. Se faltar uma função avaliada, a média geral fica indisponível.

**Por que isso importa**

Uma lacuna grande ajuda a decidir onde investigar primeiro. A decisão final leva em conta risco, urgência e recursos.

**Erro comum**

A tela só arredonda na exibição. Subtrair os dois números já arredondados pode dar um resultado ligeiramente diferente da lacuna mostrada.

**Em uma frase**

Média indica direção, cobertura indica a base da leitura e lacuna orienta perguntas de prioridade.

Glossário do passo — `#/estudos/gap-analysis`, `#/estudos/nist-respond`.

### Passo 5 — E se a prática de acessos mudasse?

**Bolha**

Experimente mudar o nível atual de PR-01 e veja a resposta no gráfico. Depois restaure os valores reais do cenário.

Tela — `#/nist`. Elemento — `nist-radar`.

**Em palavras simples**

É um rascunho que você pode apagar. Mudar uma entrada do rascunho ilustra como a média responde antes de qualquer decisão sobre o registro.

**Na TechSecure**

PR-01 representa a prática de gestão de acessos em Protect. Veja o gráfico mudar quando você escolhe outro nível para a prática no exercício.

**Como ler esta tela**

O controle muda o nível atual da prática apenas no exercício. Compare as linhas atual e alvo e use Restaurar valores reais para retomar os valores lidos dos registros.

**Por que isso importa**

A experiência ajuda a entender como uma prática influencia sua função e por que mudanças diferentes levam a resultados diferentes.

**Erro comum**

Uma melhoria simulada é uma hipótese. A avaliação persistida depende de evidência e de uma reavaliação.

**Em uma frase**

Use o simulador para investigar relações entre valores. Use a ficha e a evidência para reavaliar a prática.

Glossário do passo — `#/estudos/nist-protect`, `#/estudos/perfil-atual`, `#/estudos/auditoria-evidencias`.

**Textos da interação**

- `label` — E se...?
- `restore` — Restaurar valores reais
- `simulation` — Simulação — não altera a avaliação
- `current` — Atual
- `target` — Alvo
- `gap` — Lacuna
- `unassessed` — Não avaliado

### Passo 6 — Onde o perfil atual muda

**Bolha**

Concluir uma ação registra a entrega. O perfil atual muda quando a prática é reavaliada com evidência.

Tela — `#/nist/PR-01`. Elemento — `nist-reassess`.

**Em palavras simples**

Receber um equipamento e testar se ele funciona são dois registros diferentes. Uma entrega pode criar informação para a avaliação que vem depois.

**Na TechSecure**

A ficha PR-01 tem a opção Reavaliar prática na conta autenticada. A demonstração é de consulta e indica onde essa opção fica.

**Como ler esta tela**

A ficha reúne nível atual, nível-alvo, justificativa e vínculos. Reavaliar prática abre o registro da nova avaliação. O plano tem um status separado para a entrega.

**Por que isso importa**

A separação permite explicar qual evidência sustenta o nível registrado e em qual avaliação ela foi analisada.

**Erro comum**

Registrar que uma ação terminou indica que há uma entrega. A análise do efeito dessa entrega é uma decisão separada.

**Em uma frase**

Entregou a ação? Examine a evidência e reavalie a prática antes de mudar o perfil.

Glossário do passo — `#/estudos/perfil-atual`, `#/estudos/verificacao-eficacia`, `#/estudos/auditoria-evidencias`.

**Registros relacionados**

- Abrir a ficha da prática PR-01 — `#/nist/PR-01`.

### Passo 7 — Leia o plano de melhorias

**Bolha**

A linha do tempo organiza as ações pelo prazo. Cada linha indica o que entregar e quem acompanha.

Tela — `#/nist?view=plano`. Elemento — `nist-roadmap`.

**Em palavras simples**

Uma lista de tarefas vira um cronograma quando você define o prazo, a pessoa responsável e o sinal de que cada tarefa terminou.

**Na TechSecure**

O cenário começa com as ações Pendentes. Nos registros atuais há {nistActions} ações, {nistPending} pendentes. O maior prazo registrado é de {nistDays} dias.

**Como ler esta tela**

O prazo é contado a partir do início do plano. Veja a ação, a prática relacionada, o responsável, o status e a evidência esperada. A linha indica a entrega proposta para aquele momento.

**Por que isso importa**

O plano distribui o esforço e dá um ponto de acompanhamento para cada melhoria que pretende reduzir uma lacuna.

**Erro comum**

O prazo e o status orientam o acompanhamento da entrega. As médias continuam vinculadas às avaliações das práticas.

**Em uma frase**

Leia cada ação junto de seu prazo, de sua evidência esperada e da prática à qual ela responde.

Glossário do passo — `#/estudos/roadmap`, `#/estudos/gap-analysis`, `#/estudos/verificacao-eficacia`.

### O que você aprendeu

- O NIST CSF organiza resultados de segurança em seis funções. Govern orienta as demais.
- Cada função tem o mesmo peso na média geral. A cobertura mostra quais práticas entraram no cálculo.
- O plano acompanha entregas. A mudança no perfil atual exige reavaliação com evidência.

### Revisão

#### Pergunta 1

Como as funções contribuem para o indicador geral do NIST na Academy?

- A. As seis funções têm o mesmo peso quando todas têm práticas avaliadas. **Resposta esperada.** Primeiro o sistema calcula as médias por função. Depois tira a média simples das seis funções.
- B. A função com mais práticas cadastradas tem o maior peso. A quantidade de práticas influencia a média dentro da função. O peso entre funções continua igual.
- C. A função Govern tem peso maior porque orienta as demais. Govern tem papel transversal na organização do trabalho. Esse papel não muda o peso numérico.

#### Pergunta 2

O que faz o perfil atual mudar após a entrega de uma ação de melhoria?

- A. O primeiro dia útil após o fim do prazo. O prazo serve para acompanhar a entrega. Uma data não produz nova avaliação.
- B. Uma reavaliação da prática sustentada por evidência. **Resposta esperada.** A ficha registra a nova avaliação, a justificativa e a evidência que sustentam a mudança.
- C. A troca do status da ação para concluído. Registrar o encerramento confirma a entrega referente à ação. A avaliação do efeito é separada.

## Capítulo 6 — Continuidade e recuperação · o caso do ransomware

Tempo previsto — 3 min.

### Abertura

Veja o que ajuda a TechSecure a continuar trabalhando durante uma falha e como verificar se os dados podem ser recuperados.

### Passo 1 — A cópia só ajuda se puder ser restaurada

**Bolha**

Ransomware pode bloquear o acesso aos arquivos. O backup é uma cópia guardada para recuperar. O teste mostra se a cópia pode ser usada.

Tela — `#/risk/R-03`. Elemento — `risk-consequence`.

**Em palavras simples**

É como guardar uma chave reserva. Você só descobre se ela abre a porta ao experimentar. Um teste de restauração verifica se os arquivos voltam íntegros e podem ser usados.

**Na TechSecure**

R-03 descreve a interrupção de operações no cenário fictício. AUD-06 avalia o requisito de backup e restauração. NC-03 registra a constatação da amostra. RC-01, na categoria RC.RP do NIST, acompanha a capacidade de executar a recuperação.

**Como ler esta tela**

Na ficha, veja o dano possível em Consequências e a proposta em Controles recomendados. Na auditoria, leia a evidência esperada. Um relatório de teste pode mostrar o que voltou, em quanto tempo e com quais problemas.

**Por que isso importa**

Testar antes de uma interrupção ajuda a corrigir falhas na recuperação quando ainda existe margem para planejar.

**Erro comum**

A existência de cópias informa que há material guardado. Abra e valide a recuperação para verificar a utilidade dessas cópias.

**Em uma frase**

Planeje a cópia e prove, por meio de teste, que você consegue recuperar o que precisa.

Glossário do passo — `#/estudos/backup`, `#/estudos/teste-restauracao`, `#/estudos/nist-recover`.

**Registros relacionados**

- Consultar AUD-06 — `#/audit/AUD-06`.
- Ler a constatação NC-03 — `#/audit/NC-03`.
- Abrir a prática RC-01 — `#/nist/RC-01`.

### Passo 2 — Planejar o tempo e o ponto de recuperação

**Bolha**

RTO é o tempo-alvo para voltar a funcionar. RPO é o ponto dos dados a que o serviço precisa voltar.

Tela — `#/policy/PSI-10`. Elemento — `css:[data-policy-section="PSI-10"] summary`.

**Em palavras simples**

Se uma loja perde o sistema, ela precisa decidir quanto tempo pode ficar parada e quanto do trabalho recente pode ter de refazer. São perguntas separadas.

**Na TechSecure**

Para exercitar o caso fictício, use os exemplos em horas do glossário. RTO — {rtoExample}
RPO — {rpoExample}
Esses exemplos são hipóteses de estudo. A minuta propõe que os objetivos dos serviços sejam acordados conforme a necessidade de negócio.

**Como ler esta tela**

A BIA, análise de impacto nos negócios, identifica o que precisa voltar primeiro. O PCN, plano de continuidade, organiza como manter as atividades prioritárias. O PRD, plano de recuperação de desastres, descreve como recuperar a tecnologia.

**Por que isso importa**

Os dois objetivos ajudam a escolher a frequência de cópias, a ordem de retomada de serviços e o que medir durante um exercício.

**Erro comum**

A velocidade de retomada e a atualização dos dados são medidas diferentes. Um sistema rápido para voltar ainda pode trazer dados mais antigos que o tolerado.

**Em uma frase**

O RTO orienta a retomada. O RPO orienta a perda de dados tolerável.

Glossário do passo — `#/estudos/bia`, `#/estudos/pcn`, `#/estudos/prd`, `#/estudos/rto`, `#/estudos/rpo`.

**Registros relacionados**

- Ler a seção de continuidade — `#/policy/PSI-10`.

### Passo 3 — Quando um serviço precisa de alternativa

**Bolha**

Redundância é ter um recurso de reserva. Failover é passar o trabalho para esse recurso quando o principal falha.

Tela — `#/risk/R-05`. Elemento — `risk-consequence`.

**Em palavras simples**

Pense num telefone que precisa continuar recebendo chamadas. Ter um segundo aparelho preparado é a redundância. Encaminhar as chamadas para ele durante a falha é o failover.

**Na TechSecure**

Em R-05, a simulação descreve a indisponibilidade de serviços de atendimento e faturamento. O tratamento propõe recursos alternativos e testes de troca e retomada.

**Como ler esta tela**

O elemento destacado mostra o impacto da interrupção. Em Tratamento e evidências, procure os recursos propostos e os testes que sustentariam a recuperação.

**Por que isso importa**

Saber quais serviços dependem de um recurso ajuda a escolher uma alternativa com capacidade suficiente.

**Erro comum**

Um recurso de reserva pode falhar ou não suportar a demanda. Teste a troca e confirme o funcionamento do serviço após ela.

**Em uma frase**

Ter uma alternativa preparada e conseguir usá-la são partes diferentes da continuidade.

Glossário do passo — `#/estudos/redundancia`, `#/estudos/failover`, `#/estudos/pcn`.

### O que você aprendeu

- Um teste de restauração verifica se a cópia serve para recuperar o serviço.
- A BIA identifica prioridades, o PCN organiza a continuidade e o PRD orienta a recuperação tecnológica.
- RTO trata do tempo para retomar. RPO trata do ponto dos dados a que se pode voltar.

### Revisão

#### Pergunta 1

Qual evidência ajuda a verificar se um backup serve para recuperar um serviço?

- A. O registro de que o job de cópia foi agendado. O agendamento informa a intenção de executar a cópia. Ele não mostra o resultado da recuperação.
- B. O relatório de um teste de restauração que confere o serviço e os arquivos recuperados. **Resposta esperada.** O relatório mostra o que voltou e registra problemas observados no exercício.
- C. Uma lista com os nomes dos arquivos copiados. A lista indica o que foi guardado. A restauração e a validação verificam se o serviço e os dados podem ser usados.

#### Pergunta 2

Qual pergunta corresponde ao RPO?

- A. Até que ponto recente os dados precisam ser recuperados? **Resposta esperada.** O RPO expressa a perda de dados que o negócio tolera, frequentemente em tempo.
- B. Quanto tempo o serviço pode levar para voltar? Essa pergunta trata do RTO, o tempo-alvo de retomada.
- C. Quais processos são prioritários para o negócio? A BIA ajuda a responder essa pergunta. O resultado orienta os objetivos de recuperação.

## Capítulo 7 — Juntando tudo · um risco, quatro projetos

Tempo previsto — 3 min.

### Abertura

Siga os vínculos de três riscos. Use os códigos para encontrar o requisito, a evidência e o plano relacionado.

### Passo 1 — Siga o caminho de R-02

**Bolha**

Rastreabilidade é conseguir seguir o caminho de um registro a outro. Use a linha de R-02 para ligar o problema de acesso à ação proposta.

Tela — `#/portfolio`. Elemento — `trace-R-02`.

**Em palavras simples**

É como seguir os comprovantes de uma compra. Cada papel explica uma parte e os números ajudam a juntar as informações.

**Na TechSecure**

R-02 aponta para a Seção 6 da PSI, Senhas e Autenticação, e para A.8.5, autenticação segura. AUD-04 avalia o requisito e NC-01 registra a constatação simulada.
PR-01, na categoria PR.AA, reúne a gestão de acessos no NIST. A ação AN-MFA propõe tratar a exposição com autenticação multifator.

**Como ler esta tela**

Leia da esquerda para a direita. O risco explica o problema. A PSI orienta a regra. O controle identifica a medida. A auditoria analisa a evidência. O NIST posiciona a melhoria e a ação indica o que entregar.

**Por que isso importa**

Quando alguém pergunta por que a melhoria entrou no plano, os vínculos mostram a origem da decisão.

**Erro comum**

Ligar uma proposta a um código registra uma relação. A implementação e o funcionamento exigem evidência própria.

**Em uma frase**

O ID permite seguir o problema até a ação e voltar à justificativa.

Glossário do passo — `#/estudos/psi`, `#/estudos/mfa`, `#/estudos/checklist`, `#/estudos/acao-corretiva`, `#/estudos/nist-protect`.

**Registros relacionados**

- Abrir R-02 — `#/risk/R-02`.
- Abrir Seção 6 da PSI — `#/policy/PSI-06`.
- Abrir a ação AN-MFA — `#/nist/AN-MFA`.

**Textos da interação**

- `hint` — Selecione um código na linha destacada.
- `label` — Explorar os vínculos
- `confirmation` — O código aponta para um registro relacionado ao risco.

### Passo 2 — Siga o caminho de R-03

**Bolha**

R-03 liga o risco de interrupção à proposta de testar a restauração. O mapa mostra como encontrar a evidência esperada.

Tela — `#/portfolio`. Elemento — `trace-R-03`.

**Em palavras simples**

Siga o mesmo caminho de R-02. Desta vez, a pergunta inicial é se a empresa consegue recuperar arquivos e serviços após uma interrupção.

**Na TechSecure**

R-03 se liga à Seção 10 da PSI, Backups, Continuidade e Recuperação, e ao controle A.8.13 de backup. AUD-06 e NC-03 tratam da restauração no cenário. RC-01, em RC.RP, e a ação de testes de restauração seguem a mesma necessidade.

**Como ler esta tela**

Procure os códigos na linha R-03. As colunas separam o registro do risco, a diretriz, o critério e a melhoria proposta.

**Por que isso importa**

O plano pode pedir um relatório de teste ligado justamente à fragilidade que apareceu na análise do risco.

**Em uma frase**

A recuperação proposta fica ligada ao risco de interrupção e à evidência que permitiria verificá-la.

Glossário do passo — `#/estudos/backup`, `#/estudos/teste-restauracao`, `#/estudos/nist-recover`.

**Registros relacionados**

- Abrir AUD-06 — `#/audit/AUD-06`.
- Abrir RC-01 — `#/nist/RC-01`.

### Passo 3 — Siga o caminho de R-06

**Bolha**

R-06 trata de acessos que continuam ativos após o desligamento. Siga o vínculo da regra de revogação até a ação proposta.

Tela — `#/portfolio`. Elemento — `trace-R-06`.

**Em palavras simples**

Revogar é retirar uma permissão. É como recolher a chave de alguém quando a pessoa deixa de trabalhar no local.

**Na TechSecure**

R-06 se liga à Seção 5 da PSI, Gestão de Identidades e Acessos, e a A.5.18, que trata dos direitos de acesso. AUD-03 e NC-02 tratam da fragilidade do desligamento. PR-01 e AN-REVOGACAO ligam a questão ao plano do NIST.

**Como ler esta tela**

Veja a coluna Planos de ação. Ela mostra de qual projeto vem cada item. Abra um código para consultar a responsabilidade e o registro esperado.

**Por que isso importa**

A ligação mostra por que RH e TI precisam coordenar o desligamento e o que pode comprovar que o acesso foi retirado.

**Em uma frase**

Os quatro projetos se tornam úteis juntos quando o problema aponta para uma ação com responsável e evidência esperada.

Glossário do passo — `#/estudos/offboarding`, `#/estudos/gestao-acessos`, `#/estudos/responsavel-risco`.

**Registros relacionados**

- Abrir AUD-03 — `#/audit/AUD-03`.
- Abrir AN-REVOGACAO — `#/nist/AN-REVOGACAO`.

### Passo 4 — Encontre um registro pelo código

**Bolha**

A busca global encontra registros por código ou nome. Use Ctrl+K e experimente procurar AUD-04.

Tela — `#/portfolio`. Elemento — `css:[data-open-search]`.

**Em palavras simples**

A busca funciona como o índice de um livro. A palavra ou código ajuda a localizar a página em que o assunto foi registrado.

**Na TechSecure**

Procure AUD-04 para localizar o critério de autenticação. Se você só lembra do assunto, tente autenticação ou MFA e leia o tipo identificado no resultado.

**Como ler esta tela**

O atalho Ctrl+K leva à busca. Digite o termo e leia o tipo do resultado, como risco, critério ou conceito. Use as setas para escolher e Enter para abrir. Esc fecha a busca.

**Por que isso importa**

Você consegue voltar ao registro original mesmo quando chegou ao assunto por outro projeto.

**Em uma frase**

Busque pelo código quando o souber e confirme o tipo do registro antes de abrir.

Glossário do passo — `#/estudos/checklist`, `#/estudos/mfa`.

**Textos da interação**

- `hint` — Digite AUD-04 para localizar o critério.
- `label` — Exercitar a busca
- `confirmation` — Agora você pode abrir a ficha pelo resultado.

### O que você aprendeu

- Um ID identifica um registro e continua útil quando ele aparece em outra tela.
- O mapa liga risco, política, controle, auditoria, NIST e ação de melhoria.
- Os vínculos permitem explicar por que uma tarefa foi proposta e qual evidência ajudaria a avaliá-la.

### Revisão

#### Pergunta 1

Qual registro mostra a constatação simulada associada à autenticação de R-02?

- A. RC-01. RC-01 trata da recuperação, ligada ao cenário de restauração de R-03.
- B. NC-01. **Resposta esperada.** NC-01 registra a constatação que a auditoria ligou a AUD-04 no cenário de autenticação.
- C. A.8.5. A.8.5 identifica o controle de autenticação segura usado na comparação. A constatação tem um código próprio.

#### Pergunta 2

Qual o principal valor de ligar um risco ao seu plano de ação?

- A. Registrar o caminho entre o problema, a decisão e a evidência esperada. **Resposta esperada.** Os vínculos preservam o motivo da ação e ajudam a avaliar a entrega depois.
- B. Marcar automaticamente o risco como tratado. O vínculo não registra execução nem verifica o resultado do tratamento.
- C. Trocar o registro do risco pelo código do plano. O plano e o risco têm finalidades próprias. Os códigos ajudam a navegar entre ambos.

## Capítulo 8 — Indicadores, relatórios e como usar o sistema

Tempo previsto — 3 min.

### Abertura

Leia as contagens do Dashboard, diferencie desempenho de risco e escolha o arquivo certo para consultar o trabalho.

### Passo 1 — O que as contagens do painel dizem

**Bolha**

KPI acompanha um objetivo de desempenho. KRI sinaliza exposição ao risco. Antes de comparar um número, leia o que ele conta.

Tela — `#/dashboard`. Elemento — `css:.dashboard-kpis`.

**Em palavras simples**

Numa viagem, as etapas concluídas mostram avanço. Um alerta de combustível baixo sinaliza risco. Os dois números ajudam a decidir, cada um com uma finalidade.

**Na TechSecure**

Encerramentos registrados ajudam a acompanhar as entregas. Entre os sinais de exposição da TechSecure, o painel aponta {topRisk}. A conformidade observada na amostra é {rate}, calculada com {conforming} conformes entre {evaluated} avaliados.

**Como ler esta tela**

Projetos elaborados e seções da PSI medem conteúdo disponível. Riscos cadastrados e planos de tratamento contam registros. Controles ISO avaliados contam controles distintos, e uma pergunta pode abranger mais de um controle.
A conformidade divide conformes pelos critérios conclusivos. Não conformidades contam os critérios com esse resultado. Ações propostas contam as ações cadastradas, com os encerramentos informados separadamente.

**Por que isso importa**

Distinguir avanço de exposição ajuda a ver quando o trabalho está no prazo e quando ainda existe um risco que merece atenção.

**Erro comum**

A conformidade descreve a amostra simulada. Ela não atesta certificação nem o desempenho de uma organização real.

**Em uma frase**

Sempre pergunte o que a contagem representa e quais itens entraram na base.

Glossário do passo — `#/estudos/kpi`, `#/estudos/kri`, `#/estudos/amostragem`, `#/estudos/nao-conformidade`.

### Passo 2 — Leia os gráficos de riscos e auditoria

**Bolha**

As contagens de um gráfico dependem do universo que ele descreve. Compare a matriz com a distribuição de criticidade e com o checklist.

Tela — `#/dashboard`. Elemento — `dashboard-matrix`.

**Em palavras simples**

Dois mapas da mesma cidade podem mostrar coisas diferentes. Um usa ruas e o outro, linhas de ônibus. Confira a legenda antes de comparar.

**Na TechSecure**

A matriz da TechSecure tem {mapped} riscos posicionados. Os gráficos de auditoria vêm de {auditTotal} critérios, com {nonconforming} não conformes e {notEvaluated} não avaliados.

**Como ler esta tela**

Na matriz, leia os eixos de probabilidade e impacto. A distribuição por criticidade também considera pontuações consolidadas registradas. As barras de planos separam o status dos planos.
Os resultados da auditoria separam situações do checklist. A distribuição de não conformidades usa as categorias dos controles vinculados. Um mesmo critério pode aparecer em categorias diferentes.

**Por que isso importa**

Abrir a tabela ou seguir o link de uma barra permite conferir quais itens explicam a contagem.

**Erro comum**

Uma pontuação consolidada pode aparecer na distribuição sem posição na matriz. A célula exige os dois fatores registrados.

**Em uma frase**

Leia a legenda e abra a tabela para saber quem entrou no gráfico.

Glossário do passo — `#/estudos/matriz-5x5`, `#/estudos/plano-tratamento`, `#/estudos/checklist`, `#/estudos/anexo-a`.

### Passo 3 — Perfis e mudanças ao longo do tempo

**Bolha**

O gráfico de ações mostra mudanças de status registradas. O radar e as barras do NIST mostram os níveis avaliados.

Tela — `#/dashboard`. Elemento — `css:[data-dashboard-chart="Evolucao_das_acoes"]`.

**Em palavras simples**

Um diário mostra o que mudou em cada dia. Uma fotografia mostra como está a situação num momento. Use cada um para sua pergunta.

**Na TechSecure**

O Dashboard reúne mudanças nas ações de auditoria e NIST. O perfil do cenário mostra atual {nistCurrent}, alvo {nistTarget} e lacuna {nistGap}.

**Como ler esta tela**

Na evolução das ações, veja as datas com mudanças registradas e a situação das ações. Quando não há histórico de mudanças, o painel apresenta a situação atual. No radar, compare os eixos. Nas barras do NIST, compare atual e alvo na mesma função.

**Por que isso importa**

Você consegue acompanhar entregas sem interpretar uma mudança de status como nova medição do perfil.

**Erro comum**

Um dia sem registro de mudança não é evidência de que uma ação foi executada. Consulte a ação e a evidência quando precisar confirmar.

**Em uma frase**

A evolução responde o que mudou nos registros. Os perfis mostram o que a avaliação concluiu.

Glossário do passo — `#/estudos/perfil-atual`, `#/estudos/perfil-alvo`, `#/estudos/roadmap`.

**Registros relacionados**

- Consultar o perfil NIST — `#/nist`.

### Passo 4 — Escolha a exportação

**Bolha**

Excel facilita consultar tabelas e fórmulas. PDF reúne o relatório para leitura. DOCX é o documento editável da minuta da PSI.

Tela — `#/reports`. Elemento — `css:[data-action="open-export"][data-format="docx"]`.

**Em palavras simples**

Pense na diferença entre a planilha em que você organiza as contas, a página pronta para mostrar e o rascunho que você ainda pode editar.

**Na TechSecure**

A Central de exportações reúne os arquivos dos projetos. O portfólio consolidado reúne as entregas. O DOCX é destinado à minuta da Política de Segurança da Informação.

**Como ler esta tela**

Ao exportar a visão atual, confira os filtros ativos. Para ver o conjunto do projeto, escolha o escopo completo. As opções disponíveis dependem do tipo de arquivo e da página.

**Por que isso importa**

Escolher o formato e o recorte ajuda quem recebe o arquivo a localizar o que precisa e a interpretar o conteúdo.

**Erro comum**

Editar um arquivo exportado altera a cópia local. Os registros na Academy continuam sendo consultados nas telas do sistema.

**Em uma frase**

Use Excel para explorar os dados, PDF para leitura e DOCX para trabalhar na cópia da minuta.

Glossário do passo — `#/estudos/psi`, `#/estudos/grc`.

**Registros relacionados**

- Abrir a Central de exportações — `#/reports`.

### Passo 5 — Mapa do que você aprendeu

**Bolha**

Você já viu o caminho do risco à ação. Use a Central de Estudos para consultar os termos e o Modo Demonstração para rever os projetos.

Tela — `#/portfolio`. Elemento — `portfolio-seal`.

**Em palavras simples**

Volte ao mapa como quem consulta a legenda de um caminho já percorrido. Escolha o conceito que precisa relembrar e abra o material relacionado.

**Na TechSecure**

As entregas da TechSecure são educacionais, com dados hipotéticos. No Modo Demonstração, você pode consultar os projetos e repetir a aula em uma sessão de leitura.

**Como ler esta tela**

O índice permite voltar a qualquer capítulo. Os chips abrem definições do glossário persistido. A Central de Estudos reúne esses conceitos e materiais relacionados.

**Por que isso importa**

Quando surgir uma dúvida, voltar ao conceito e ao registro que ilustra a decisão é mais útil do que decorar um número.

**Em uma frase**

Conheça o risco, encontre a regra, examine a evidência e acompanhe a melhoria.

Glossário do passo — `#/estudos/grc`, `#/estudos/risco`, `#/estudos/psi`, `#/estudos/auditoria-evidencias`, `#/estudos/nist-csf`, `#/estudos/melhoria-continua`.

**Registros relacionados**

- Abrir a Central de Estudos — `#/estudos`.
- Consultar os quatro projetos — `#/portfolio`.

### O que você aprendeu

- Para ler um indicador, identifique o que foi contado, qual foi a base e quando o dado foi registrado.
- Os gráficos resumem partes diferentes da simulação. Abra os registros para entender a origem dos números.
- Excel, PDF e DOCX atendem a usos diferentes. A demonstração permite consultar a simulação em modo de leitura.

### Revisão

#### Pergunta 1

Que leitura é adequada para o percentual de conformidade da amostra?

- A. Percentual de conformes entre os critérios com avaliação conclusiva. **Resposta esperada.** A base inclui conformes e não conformes e descreve apenas a amostra simulada.
- B. Percentual de controles registrados na matriz de riscos. A matriz posiciona riscos. O indicador de conformidade vem dos resultados do checklist.
- C. Proporção das ações corretivas encerradas. Os encerramentos são acompanhados em um indicador separado, nas ações da auditoria.

#### Pergunta 2

Qual arquivo é mais adequado para editar uma cópia local da minuta da PSI?

- A. O PDF consolidado do portfólio. O PDF é destinado à leitura e reúne as entregas do recorte escolhido.
- B. O DOCX da PSI. **Resposta esperada.** O DOCX é a cópia editável da minuta. Editá-lo não muda os registros da Academy.
- C. O Excel da matriz de riscos. O Excel da matriz reúne os dados e fórmulas de riscos. Ele não é a minuta editável da política.
