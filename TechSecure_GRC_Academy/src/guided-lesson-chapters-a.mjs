export const chaptersA = [
  {
    id: 'comecando-do-zero',
    title: 'Começando do zero: o que é GRC',
    minutes: 3,
    intro: 'Você vai entender o que GRC faz, o que significa proteger informação e por onde começar na TechSecure.',
    summary: [
      'Governança define decisões e responsabilidades. Riscos avaliam o que pode dar errado. Compliance verifica o cumprimento das regras.',
      'Proteger informação inclui limitar a leitura, manter os dados corretos e permitir o uso quando necessário.',
      'Os quatro projetos ligam um risco a uma diretriz, a uma verificação e a um plano de evolução.',
    ],
    steps: [
      {
        id: 'grc-regras-e-decisoes', title: 'Três perguntas que organizam o trabalho', route: '#/portfolio', target: 'css:.portfolio-overview',
        brief: 'GRC significa Governança, Riscos e Compliance. Quem decide? O que pode dar errado? O combinado está sendo cumprido? Essas três perguntas guiam os projetos.',
        panel: {
          simple: 'Pense nas regras de uma casa. Governança define quem decide e quem faz o quê. Risco é o que pode dar errado e o tamanho do efeito. Compliance é conferir se as regras combinadas e exigidas estão sendo cumpridas.',
          company: 'A TechSecure é uma empresa fictícia de tecnologia com cerca de {staff} colaboradores no cenário. Usa sistemas corporativos, trata dados pessoais e depende de fornecedores. Os casos e as evidências são hipotéticos.',
          read: 'No portfólio, Contexto descreve a empresa. Nos cartões, cada projeto mostra uma etapa do trabalho. A aula usa esses registros para explicar as decisões de uma pessoa analista de GRC júnior.',
          why: 'Esse papel ajuda a organizar decisões, responsáveis, prazos e provas do que foi feito. A equipe técnica pode executar uma proteção, e GRC acompanha o motivo e como testar o resultado.',
          mistake: 'Uma tela bem preenchida é um exercício de documentação. Os projetos são educacionais e simulados. Eles não registram auditoria real, certificação nem experiência profissional.',
          takeaway: 'GRC ajuda a decidir, lidar com incertezas e verificar o cumprimento das regras.',
        }, terms: ['grc', 'governanca', 'risco', 'gestao-fornecedores'],
      },
      {
        id: 'tres-ideias-de-seguranca', title: 'Proteger a informação em três sentidos', route: '#/policy/PSI-01', target: 'css:[data-policy-section="PSI-01"] summary',
        brief: 'Confidencialidade protege quem pode ler. Integridade protege a informação contra alterações indevidas. Disponibilidade permite usar a informação na hora em que ela faz falta.',
        panel: {
          simple: 'Imagine um caderno compartilhado. Só as pessoas autorizadas podem abrir: confidencialidade. As páginas precisam continuar completas e corretas: integridade. O caderno deve estar acessível quando alguém precisar: disponibilidade.',
          company: 'Na simulação, uma ficha de cliente tem leitura restrita à equipe autorizada. O endereço precisa manter a versão correta. O atendimento precisa conseguir consultar essa ficha no horário de trabalho.',
          read: 'A seção Objetivo da política reúne os três nomes. Ao ler uma consequência na ficha de risco, pergunte qual deles ficaria prejudicado.',
          why: 'O efeito orienta a proteção escolhida. Uma regra de acesso restringe leitura. Uma cópia recuperável ajuda a retomar o serviço após uma falha.',
          mistake: 'Pensar só em sigilo deixa passar falhas importantes. Um documento indisponível ou corrigido sem autorização já pode prejudicar o trabalho.',
          takeaway: 'A informação deve ser acessível para quem pode usá-la, correta e disponível na hora certa.',
        }, terms: ['psi', 'ativo', 'impacto'],
      },
      {
        id: 'mapa-dos-quatro-projetos', title: 'Do risco ao plano de evolução', route: '#/portfolio', target: 'trace-R-02',
        brief: 'A cadeia começa com um risco. A política registra a diretriz. A auditoria verifica o critério. O NIST organiza as melhorias. O menu lateral abre cada projeto.',
        panel: {
          simple: 'Pense numa infiltração em casa. Você localiza o problema, combina uma regra para lidar com ele, verifica se foi atendida e organiza os reparos que faltam.',
          company: 'O mapa do portfólio reúne as referências da mesma exposição em projetos diferentes. R-02 é o identificador da ficha de acesso indevido.',
          read: 'Leia a linha da esquerda para a direita. O menu lateral dá acesso aos quatro projetos. A Central de Estudos reúne definições para consultar durante o percurso.',
          why: 'A cadeia ajuda a encontrar por que uma regra existe e que trabalho foi planejado para colocar a proteção em prática.',
          takeaway: 'Ficha, política, auditoria e plano respondem a perguntas diferentes sobre o mesmo risco.',
        }, terms: ['grc', 'psi', 'planejamento-auditoria', 'nist-csf'], links: [
          { label: 'Abrir a Matriz de Riscos', href: '#/matriz' }, { label: 'Abrir a Central de Estudos', href: '#/estudos' },
        ],
      },
    ],
    questions: [
      {
        question: 'Qual atividade representa governança no exemplo da casa?',
        choices: [
          { text: 'Definir quem decide as regras de uso e quem cuida das chaves.', correct: true, explanation: 'Governança define decisões e responsabilidades.' },
          { text: 'Imaginar o que aconteceria se uma chave fosse perdida.', correct: false, explanation: 'Isso examina um risco, pois descreve um evento possível e seu efeito.' },
          { text: 'Checar se a regra acordada de guardar as chaves foi cumprida.', correct: false, explanation: 'Essa verificação é um exemplo de compliance.' },
        ],
      },
      {
        question: 'Apenas pessoas autorizadas podem ler a ficha de um cliente. Qual proteção esse exemplo mostra diretamente?',
        choices: [
          { text: 'Disponibilidade.', correct: false, explanation: 'Disponibilidade é ter acesso quando necessário.' },
          { text: 'Confidencialidade.', correct: true, explanation: 'Confidencialidade limita a leitura a quem tem autorização.' },
          { text: 'Integridade.', correct: false, explanation: 'Integridade é manter os dados corretos, completos e protegidos contra alterações indevidas.' },
        ],
      },
    ],
  },
  {
    id: 'matriz-de-riscos',
    title: 'Projeto 1: Matriz de Riscos',
    minutes: 4,
    intro: 'Você vai desmontar um risco em partes, ler a matriz e entender o que muda quando uma proteção é planejada ou testada.',
    summary: [
      'Separe o que está exposto, o que pode causar o dano, a fragilidade e o efeito para o negócio.',
      'A matriz usa a chance e o impacto registrados. Riscos com fatores faltantes aparecem fora da grade.',
      'Escolher uma resposta e concluir uma ação são decisões diferentes de avaliar de novo o risco.',
    ],
    steps: [
      {
        id: 'quatro-partes-do-risco', title: 'O que está em risco no R-02', route: '#/risk/R-02', target: 'risk-vulnerability',
        brief: 'Ativo é o que protegemos. Ameaça é o que pode causar dano. Vulnerabilidade é a fragilidade. Consequência é o efeito do ocorrido. Veja essas partes na ficha de R-02.',
        panel: {
          simple: 'Numa loja, um estoque tem valor. Uma tentativa de furto é ameaça, uma porta mal fechada é vulnerabilidade e a perda da mercadoria é consequência.',
          company: 'Na ficha de R-02, o ativo registrado é {riskAsset}. A ameaça é {riskThreat}. O ponto fraco descrito é {riskVulnerability}. O efeito registrado é {riskConsequence}.',
          read: 'A ficha separa cenário, fragilidade e consequência. MFA é autenticação multifator: pede pelo menos duas categorias de prova de identidade, como algo que você sabe (senha) e algo que possui (um dispositivo).',
          why: 'Separar os blocos ajuda a escolher uma proteção que atue no ponto fraco e a prever o que precisa ser acompanhado.',
          mistake: 'A falta de MFA é uma fragilidade. A ameaça é o possível uso indevido da credencial que se aproveita dessa fragilidade.',
          takeaway: 'Descreva o que tem valor, o que pode acontecer, por onde e com que efeito.',
        }, terms: ['ativo', 'ameaca', 'vulnerabilidade', 'risco', 'mfa'],
      },
      {
        id: 'cruzamento-da-matriz', title: 'Ler uma célula da matriz', route: '#/matriz', target: 'risk-sample', feature: 'risk-cell',
        featureCopy: {
          hint: 'Passe o mouse ou toque na célula destacada.',
          label: 'Inspecionar a célula',
          confirmation: 'P{probability} × I{impact} = {score} · {classification} — {riskIds}.',
          unassessed: 'Não avaliado. Sem os dois fatores, o risco fica fora da matriz.',
        },
        brief: 'Probabilidade é a chance. Impacto é a gravidade do efeito. Na matriz, encontre a linha da probabilidade e a coluna do impacto. O nível é o produto dos dois.',
        panel: {
          simple: 'Leia a grade como um mapa de assentos. A linha e a coluna localizam o lugar. Aqui, a linha mostra a chance numa escala de 1 a 5 e a coluna mostra o impacto, também de 1 a 5.',
          company: 'A posição registrada de R-02 é {riskCell}. Seu nível é {riskLevel}. A matriz tem {mapped} riscos posicionados pelos fatores disponíveis.',
          read: 'O número pequeno no canto é o nível. O número grande conta os riscos daquela célula. Os chips mostram IDs das fichas e +N informa quantos IDs ainda podem ser vistos no painel.',
          why: 'A cor forte mostra ocupação. A cor suave mostra célula vazia. O símbolo diferencia a faixa: Baixo 1–{low}, Moderado {moderateStart}–{moderate}, Alto {highStart}–{high} e Crítico {criticalStart}–25.',
          mistake: 'A contagem de riscos e o nível do cruzamento têm significados diferentes. A cor suave pode aparecer numa faixa crítica quando não há risco naquela célula.',
          takeaway: 'Cruze os fatores, leia o nível no canto e use o número central para contar os riscos.',
        }, terms: ['probabilidade', 'impacto', 'matriz-5x5'],
      },
      {
        id: 'experimente-dois-fatores', title: 'E se a chance ou o impacto mudar?', route: '#/matriz', target: 'risks-matrix', feature: 'risk-whatif',
        brief: 'Mude probabilidade ou impacto no simulador. Repare no nível e na célula em destaque. Restaure os valores registrados quando terminar.',
        featureCopy: {
          label: 'E se...?', restore: 'Restaurar valores reais', simulation: 'Simulação — sem gravação',
          formula: 'Nível = Probabilidade × Impacto', probability: 'Probabilidade', impact: 'Impacto', unassessed: 'Não avaliado',
        },
        panel: {
          simple: 'Imagine ajustar os itens de uma lista de compras para comparar valores. O ensaio muda o resultado provisório, enquanto o registro de uma compra já feita fica no lugar.',
          company: 'O simulador parte dos fatores de R-02 disponíveis no sistema. Registro de origem: {riskCell}, {riskLevel}.',
          read: 'Cada seletor altera um fator. A bolha mostra a conta e o destaque acompanha o cruzamento. Restaurar valores reais retorna aos fatores do registro.',
          why: 'Experimentar os dois fatores mostra quais mudanças pesam mais. Uma nova avaliação utiliza a evidência e a justificativa do caso.',
          mistake: 'Use a simulação para estudar hipóteses. Se faltar um fator no registro, mantenha o risco sem posição na grade até haver informação suficiente.',
          takeaway: 'O ensaio ensina o efeito das mudanças. A ficha continua com os fatores registrados.',
        }, terms: ['probabilidade', 'impacto', 'matriz-5x5'],
      },
      {
        id: 'controles-e-risco-residual', title: 'Risco antes e depois dos controles', route: '#/risk/R-02', target: 'risk-residual',
        brief: 'O risco inerente é o ponto de partida. O residual é o que sobra após considerar as proteções. A avaliação residual precisa de controles informados e justificativa manual.',
        panel: {
          simple: 'Numa casa, um cadeado ajuda a prevenir entrada. Um alarme ajuda a detectar a entrada. Consertar a porta e recuperar o acesso ajuda a corrigir o efeito. Ainda sobra algum risco mesmo com essas medidas.',
          company: 'Exemplos hipotéticos da TechSecure: exigir MFA antes da entrada é preventivo, gerar alerta de acesso incomum é detectivo e revogar uma sessão indevida com recuperação da conta é corretivo.',
          read: 'Na ficha, a análise inerente vem antes da residual. Os fatores residuais, os controles considerados e a justificativa pertencem ao registro manual. A aba Residual da matriz usa apenas essas avaliações.',
          why: 'A avaliação manual registra por que o efeito esperado de um controle foi considerado. Isso permite revisar a decisão quando surgir nova informação.',
          mistake: 'Uma proposta de controle ou um plano encerrado não cria automaticamente um residual. Se faltam dados, a avaliação fica como Não avaliado.',
          takeaway: 'O residual depende de uma avaliação registrada do risco depois dos controles considerados.',
        }, terms: ['controles', 'risco-inerente', 'risco-residual', 'mfa'],
      },
      {
        id: 'escolher-e-registrar-tratamento', title: 'Escolher uma resposta e acompanhar o plano', route: '#/plans', target: 'css:[data-grid-id="tratamento"]',
        brief: 'Evitar, mitigar, compartilhar ou transferir e aceitar são respostas possíveis. O plano torna a escolha acompanhável com responsável, prazo e status.',
        panel: {
          simple: 'Se uma rua alaga, você pode mudar de caminho, preparar uma passagem mais segura, dividir custos de recuperação com um seguro ou aceitar o atraso de uma rota pouco usada. Cada escolha tem consequências.',
          company: 'Exemplos hipotéticos: desligar um serviço desnecessário é evitar. Propor MFA é mitigar. Um seguro pode compartilhar a perda financeira. Manter uma exposição baixa com justificativa é aceitar.',
          read: 'Na tabela, o plano liga um risco a uma ação, uma pessoa ou equipe responsável, um prazo e um status. No conjunto inicial, as ações começam Pendentes. A tabela mostra a situação de cada registro agora.',
          why: 'Uma escolha explícita torna possível cobrar um prazo, revisar uma decisão de aceitação e conferir a execução.',
          mistake: 'Transferir parte do impacto financeiro não elimina a responsabilidade de cuidar do serviço. O status da ação descreve seu andamento, e a eficácia precisa de verificação.',
          takeaway: 'Registre a resposta, quem vai agir, até quando e como acompanhar.',
        }, terms: ['tratamento', 'plano-tratamento', 'responsavel-risco'],
      },
    ],
    questions: [
      {
        question: 'No R-02, qual elemento é um exemplo de vulnerabilidade?',
        choices: [
          { text: 'A ausência de MFA no acesso.', correct: true, explanation: 'A falta de proteção é a fragilidade que facilita o uso indevido.' },
          { text: 'A tentativa de usar uma credencial comprometida.', correct: false, explanation: 'A tentativa é uma ameaça, uma possível causa do evento.' },
          { text: 'A exposição de dados depois de um acesso indevido.', correct: false, explanation: 'A exposição é uma consequência da ocorrência.' },
        ],
      },
      {
        question: 'Que informação permite incluir um risco na visualização Residual?',
        choices: [
          { text: 'Uma ação com status Concluída.', correct: false, explanation: 'O status é do plano. A matriz exige um registro independente de avaliação manual.' },
          { text: 'A avaliação manual com fatores, controles considerados e justificativa.', correct: true, explanation: 'Ela sustenta a posição e documenta por que o risco residual foi avaliado assim.' },
          { text: 'A cor do risco na matriz inerente.', correct: false, explanation: 'A faixa inicial não informa o que sobra depois dos controles considerados.' },
        ],
      },
    ],
  },
  {
    id: 'politica-de-seguranca',
    title: 'Projeto 2: Política de Segurança da Informação',
    minutes: 3,
    intro: 'Você vai ler a minuta da política, encontrar a origem de uma regra e distinguir requisitos, controles e versões.',
    summary: [
      'A PSI estabelece diretrizes. A norma detalha regras e o procedimento explica a execução.',
      'Riscos ajudam a justificar diretrizes. Na Seção 6, R-02 se liga à autenticação segura, A.8.5.',
      'Origem, versão e aprovação são informações distintas. A minuta é um material educacional.',
    ],
    steps: [
      {
        id: 'politica-norma-e-procedimento', title: 'A regra geral, o detalhe e a rotina', route: '#/policy', target: 'policy-title',
        brief: 'A Política de Segurança da Informação, ou PSI, explica o que a empresa pretende proteger e por quê. A norma detalha a regra. O procedimento mostra o passo a passo.',
        panel: {
          simple: 'Numa escola, a política define que só pessoas autorizadas retiram crianças. A norma diz quais documentos conferem a autorização. O procedimento descreve a ordem de conferência no balcão.',
          company: 'A TechSecure tem uma minuta educacional de PSI. Ela explicita diretrizes propostas para o cenário, como proteção reforçada nos acessos que apresentam maior exposição.',
          read: 'O selo no topo informa Minuta educacional v0.9 — sem aprovação institucional. O documento está pronto para estudo e continua sem aprovação como política vigente.',
          why: 'Os níveis se complementam. Se o passo a passo mudar, a diretriz pode continuar válida e orientar o novo procedimento.',
          mistake: 'Um rascunho detalhado continua rascunho. A redação do documento e sua aprovação são etapas distintas.',
          takeaway: 'Política define direção, norma detalha a regra e procedimento ensina a execução.',
        }, terms: ['psi', 'politica-norma-procedimento', 'governanca'],
      },
      {
        id: 'sumario-das-secoes', title: 'Navegar pelo sumário da PSI', route: '#/policy', target: 'policy-toc', feature: 'policy-scroll',
        brief: 'Use o sumário para ir a uma seção. Conforme a leitura avança, o destaque acompanha a seção visível.',
        featureCopy: {
          hint: 'Acompanhe a seção em destaque ao usar o sumário.',
          label: 'Acompanhar a seção 6', confirmation: '{title} · o sumário acompanhou a leitura.',
        },
        panel: {
          simple: 'O sumário é como o índice de um livro. Também marca o ponto da leitura quando você muda de seção na página.',
          company: 'Aqui há {sections} seções. Objetivo, abrangência e governança orientam o documento. Classificação, acessos e senhas definem proteção.\n\nAs demais tratam dispositivos, compartilhamento, vulnerabilidades, backups, fornecedores, incidentes e conformidade.',
          read: 'Os IDs PSI-01, PSI-02 e seguintes identificam as seções. O sumário pula para o trecho selecionado. A busca da política ajuda a localizar uma expressão dentro da minuta.',
          why: 'Encontrar a regra certa ajuda quem precisa esclarecer um dever, registrar um risco ou preparar uma verificação.',
          takeaway: 'Escolha o assunto no sumário e leia a diretriz na seção correspondente.',
        }, terms: ['psi', 'gestao-acessos', 'gestao-fornecedores', 'backup'],
      },
      {
        id: 'classificar-e-reclassificar', title: 'Quatro níveis para usar e compartilhar informação', route: '#/policy/PSI-04', target: 'css:[data-policy-section="PSI-04"] summary',
        brief: 'A classificação indica quanto cuidado uma informação exige. A Seção 4.5 explica quando rever o nível e como registrar uma mudança.',
        panel: {
          simple: 'Pense em etiquetas que indicam quem pode abrir um envelope. Quanto maior o dano de uma divulgação, mais restrito deve ser o acesso.',
          company: 'Exemplos da minuta: material institucional liberado é Público. Procedimento administrativo rotineiro é de Uso Interno. Contrato comercial sem publicação é Confidencial. Registro médico de colaborador é Restrito.',
          read: 'Na Seção 4.5, a revisão pode manter, subir ou reduzir o nível. Se mudar, registre o nível anterior, o novo, a justificativa, a data e os responsáveis. Atualize rótulos, permissões e proteções.',
          why: 'A classificação direciona quem recebe, como guardar e se a informação pode ser compartilhada. Uma mudança de uso pode alterar a proteção necessária.',
          mistake: 'Informação antiga não se torna pública automaticamente. A redução de restrição exige justificativa e autorização.',
          takeaway: 'Classifique para escolher a proteção e registre por que uma classificação mudou.',
        }, terms: ['psi', 'ativo', 'lgpd'],
      },
      {
        id: 'riscos-normas-e-controles', title: 'Da Seção 6 ao controle A.8.5', route: '#/policy/PSI-06', target: 'policy-links',
        brief: 'A Seção 6 trata Senhas e Autenticação. O vínculo com R-02 explica por que a minuta aponta para A.8.5, o controle de autenticação segura.',
        panel: {
          simple: 'Pense numa lista de medidas de proteção para situações diferentes. Primeiro descubra a exposição, depois escolha a medida e documente o motivo.',
          company: 'R-02 descreve acesso indevido no cenário. A Seção 6 propõe autenticação mais forte para acessos de maior exposição. A.8.5 é a referência de autenticação segura.',
          read: 'ISO/IEC 27001 define requisitos para um SGSI, o sistema que organiza a gestão de segurança. Seu Anexo A traz controles de referência.\n\nA ISO/IEC 27002 orienta como usar controles. A SoA, Declaração de Aplicabilidade, registra os controles necessários e justifica sua aplicabilidade.',
          why: 'Vincular risco, diretriz e controle permite explicar a escolha. A LGPD é a lei brasileira sobre tratamento de dados pessoais. Suas obrigações aplicáveis também entram nas decisões de proteção.',
          mistake: 'Uma referência ao controle mostra a intenção da diretriz. Sua adoção e eficácia precisam de evidência.',
          takeaway: 'O risco explica por que a regra existe. O controle mostra qual medida ela orienta.',
        }, terms: ['mfa', 'iso-27001', 'iso-27002', 'sgsi', 'anexo-a', 'soa', 'lgpd'],
        links: [{ label: 'Ficha do risco R-02', href: '#/risk/R-02' }],
      },
      {
        id: 'comparar-versoes-e-origens', title: 'Ler a versão e a origem', route: '#/policy/PSI-06', target: 'policy-versions', feature: 'policy-compare',
        brief: 'Comparar versões mostra o que entrou ou saiu do texto. As etiquetas indicam se o conteúdo é autoral, exemplar ou hipotético.',
        featureCopy: { added: 'Ver adições', removed: 'Ver remoções', addMessage: 'Trechos acrescentados à redação mais recente.', removeMessage: 'Trechos presentes na redação anterior que foram removidos.' },
        panel: {
          simple: 'Comparar versões é como colocar dois rascunhos lado a lado com os trechos alterados marcados.',
          company: 'Na TechSecure, a minuta contém o texto-base do projeto. Quando existe redação anterior da seção, a comparação usa o histórico. Com uma versão só, o tour pode mostrar uma prévia didática identificada.',
          read: 'As marcações Adições e Remoções mostram o que mudou. Elaborado pelo autor identifica texto registrado como autoral. Conteúdo de referência identifica o texto-base. Dado hipotético da simulação identifica informação fictícia do cenário.',
          why: 'A origem ajuda a saber quem escreveu ou forneceu o dado. A comparação ajuda a revisar as mudanças.',
          mistake: 'Uma nova versão não altera por si só o selo de minuta nem representa aprovação pela direção.',
          takeaway: 'Confira o que mudou, de onde veio o texto e qual é sua situação de aprovação.',
        }, terms: ['psi', 'governanca'],
      },
    ],
    questions: [
      {
        question: 'Qual item descreve um procedimento?',
        choices: [
          { text: 'A decisão de exigir proteção reforçada nos acessos críticos.', correct: false, explanation: 'Ela expressa uma diretriz de política.' },
          { text: 'A regra que especifica quais acessos exigem a proteção.', correct: false, explanation: 'Ela detalha o requisito numa norma.' },
          { text: 'O passo a passo para cadastrar e testar um segundo fator.', correct: true, explanation: 'Ele explica como executar a atividade.' },
        ],
      },
      {
        question: 'O que o vínculo R-02 → Seção 6 → A.8.5 mostra?',
        choices: [
          { text: 'Por que a minuta propõe autenticação segura para aquele risco.', correct: true, explanation: 'A ligação documenta a motivação e a referência da diretriz.' },
          { text: 'Que a autenticação foi testada e aprovada em produção.', correct: false, explanation: 'O vínculo não contém a evidência de implementação ou teste.' },
          { text: 'Que a política deixou de ser uma minuta.', correct: false, explanation: 'A aprovação institucional é uma etapa separada.' },
        ],
      },
    ],
  },
  {
    id: 'auditoria-iso',
    title: 'Projeto 3: Auditoria ISO 27001',
    minutes: 4,
    intro: 'Você vai ler um plano, comparar evidências com requisitos, interpretar a conformidade da amostra e acompanhar uma ação corretiva.',
    summary: [
      'O plano define o objetivo, o alcance, o critério e como obter evidências.',
      'O indicador de conformidade usa apenas itens avaliados com um resultado conclusivo.',
      'Corrigir o desvio, tratar sua causa e verificar eficácia são etapas diferentes.',
    ],
    steps: [
      {
        id: 'objetivo-escopo-e-amostra', title: 'O que a auditoria vai verificar', route: '#/audit?view=plano', target: 'audit-plan',
        brief: 'Auditoria interna compara evidências com os critérios escolhidos para a avaliação. O objetivo diz por quê. O escopo delimita o que entra na análise.',
        panel: {
          simple: 'Para conferir a organização de uma biblioteca, você escolhe o que verificar, em quais estantes e com qual regra. Examinar alguns livros representativos é amostragem.',
          company: 'O plano simulado abrange TI, acessos, informações, backups, fornecedores e incidentes. Prevê {auditDuration} dias úteis com documentos, entrevistas simuladas e amostras. Os critérios foram acordados para o exercício.',
          read: 'Objetivo é a pergunta maior do trabalho. Escopo é o limite. Critério é a regra de comparação. Evidência é informação verificável. Metodologia descreve como as evidências serão examinadas.',
          why: 'O plano ajuda a escolher evidências relevantes e evita interpretar uma amostra como se cobrisse toda a empresa.',
          takeaway: 'Antes de concluir, saiba o que foi verificado, por qual regra e com que evidência.',
        }, terms: ['planejamento-auditoria', 'auditoria-escopo', 'auditoria-criterios', 'auditoria-evidencias', 'amostragem'],
      },
      {
        id: 'checklist-e-mfa', title: 'Do requisito à evidência de AUD-04', route: '#/audit/AUD-04', target: 'audit-criterion',
        brief: 'A pergunta do checklist indica a verificação. Compare a evidência esperada com a apresentada. Em AUD-04, o critério simulado refere-se ao MFA no sistema crítico amostrado.',
        panel: {
          simple: 'Pense numa lista de inspeção de uma bicicleta. Para checar o freio, você define o que espera ver, testa o que chegou e registra o resultado para aquele item.',
          company: 'AUD-04 aparece como {aud04Status}. A amostra verifica a exigência pactuada de MFA. Consulte na ficha a evidência de autenticação esperada e a condição simulada apresentada.',
          read: 'AUD-01 a AUD-12 são IDs do checklist de referência. Conforme atende ao critério. Não conforme mostra desvio sustentado por evidência.\n\nNão avaliado indica falta de conclusão. Não aplicável indica critério fora do caso avaliado, com justificativa.',
          why: 'A comparação explícita ajuda a explicar a conclusão e o que seria preciso para testar de novo.',
          mistake: 'A exigência é específica do escopo acordado no exercício. Um resultado da ficha não demonstra a situação de todo o sistema nem serve como certificação.',
          takeaway: 'Leia a pergunta, a regra, a evidência e só então o resultado.',
        }, terms: ['checklist', 'auditoria-criterios', 'auditoria-evidencias', 'mfa'], links: [
          { label: 'Ver o checklist completo', href: '#/audit' },
        ],
      },
      {
        id: 'item-nao-avaliado', title: 'Por que AUD-12 pode ficar sem conclusão', route: '#/audit/AUD-12', target: 'audit-criterion',
        brief: 'Informação insuficiente deve ficar registrada. Quando a evidência não sustenta uma resposta, a situação pode ficar como Não avaliado.',
        panel: {
          simple: 'Se o recibo de uma revisão não foi encontrado, você ainda não consegue afirmar se a revisão foi feita ou se foi deixada de lado.',
          company: 'O registro atual de AUD-12 é {aud12Status}. O item da amostra trata de recuperação de tecnologia. A referência inicial ficou sem conclusão por falta de evidência suficiente.',
          read: 'Confira o que se esperava encontrar e o que está disponível. Uma constatação descreve o resultado da comparação. Uma não conformidade exige requisito aplicável e evidência objetiva de que ele não foi atendido.',
          why: 'Manter a incerteza visível mostra o que ainda precisa ser examinado e evita apresentar um desvio sem fundamento.',
          mistake: 'Não avaliado tem significado diferente de Não aplicável. Um critério pode se aplicar e ainda faltar evidência para concluir.',
          takeaway: 'Uma conclusão precisa de evidência suficiente para responder ao critério.',
        }, terms: ['auditoria-evidencias', 'constatacao', 'nao-conformidade', 'checklist'],
      },
      {
        id: 'razao-da-conformidade', title: 'Calcular a conformidade da amostra', route: '#/audit', target: 'audit-metrics', feature: 'counters',
        brief: 'A conformidade divide os critérios conformes pelos avaliados com resultado conclusivo. O painel deixa não avaliados e não aplicáveis fora da conta.',
        panel: {
          simple: 'Para saber quantos aparelhos testados funcionaram, compare os que passaram ao conjunto que você conseguiu testar. Registre à parte os que aguardam teste.',
          company: 'A amostra atual tem {auditTotal} critérios. Há {conforming} conformes, {nonconforming} não conformes e {notEvaluated} não avaliados. Foram avaliados {evaluated}. Conta disponível: {auditEvaluationFormula}.',
          read: 'No cartão Conformidade, o primeiro número da conta é o total conforme. O segundo soma conformes e não conformes. Sem avaliados, o sistema mantém a taxa como Não avaliado.',
          why: 'Conhecer a base do indicador permite comparar os resultados e enxergar quanto do trabalho ainda ficou sem conclusão.',
          mistake: 'O percentual descreve a amostra e os critérios da simulação. Certificação exigiria outro processo, com escopo e avaliação próprios.',
          takeaway: 'Leia a taxa junto com o número de itens avaliados e o escopo da amostra.',
        }, terms: ['amostragem', 'checklist', 'iso-27001'],
      },
      {
        id: 'do-desvio-a-eficacia', title: 'O que fazer depois de registrar NC-01', route: '#/audit/NC-01', target: 'audit-finding',
        brief: 'Correção resolve o desvio visto. Análise de causa raiz investiga por que aconteceu. Ação corretiva trata essa causa. Verificação de eficácia testa se o problema deixou de se repetir.',
        panel: {
          simple: 'Se o chão está molhado, secar é correção. Descobrir a origem do vazamento é análise de causa. Reparar a origem é ação corretiva. Observar se o chão fica seco é verificar eficácia.',
          company: 'Na NC-01 simulada, proteger os acessos afetados é uma correção proposta. Uma análise investigaria como a exigência de MFA deixou de ser aplicada. A ação corrigiria a causa encontrada e o teste avaliaria se o processo passou a cumprir a regra.',
          read: 'A ficha liga o requisito ao que foi observado e à ação proposta. A conclusão da constatação descreve o achado da amostra. No plano, responsável, prazo e evidência de encerramento acompanham a ação.',
          why: 'A correção protege de imediato e a ação corretiva reduz a chance de repetição. A verificação separa promessa de resultado demonstrado.',
          mistake: 'Marcar uma ação como concluída exige evidência de encerramento. O resultado anterior do checklist continua registrado até nova avaliação.',
          takeaway: 'Resolva o desvio, investigue e trate a causa e teste o resultado.',
        }, terms: ['constatacao', 'nao-conformidade', 'correcao', 'causa-raiz', 'acao-corretiva', 'verificacao-eficacia'], links: [
          { label: 'Plano de ações corretivas', href: '#/audit?view=acoes' },
        ],
      },
      {
        id: 'do-plano-ao-relatorio', title: 'Acompanhar as ações e ler o relatório', route: '#/audit?view=relatorio', target: 'css:[data-audit-report-section="01"]',
        brief: 'O relatório reúne o que foi verificado, de onde vieram os resultados e quais ações precisam de acompanhamento.',
        panel: {
          simple: 'Pense num relatório de manutenção. Ele explica por que a inspeção aconteceu, o que foi examinado, quais problemas apareceram e o que precisa de trabalho.',
          company: 'A auditoria simulada tem um relatório com {auditReportSections} seções. O plano de ações lista {auditActions} ações corretivas, com {auditPending} pendentes no recorte atual.',
          read: 'O resumo executivo destaca os achados. O objetivo registra a finalidade. O escopo delimita os assuntos. Os critérios identificam as regras. A metodologia descreve como foram verificadas.\n\nAs evidências registram o que foi examinado. As constatações reúnem os resultados e as não conformidades descrevem os desvios.\n\nAs recomendações propõem respostas. O plano registra responsáveis, prazos e evidências. A conclusão reúne os resultados e os próximos passos.',
          why: 'Os vínculos deixam você sair da síntese e examinar a evidência, o critério e a ação correspondente.',
          mistake: 'O plano começa pendente. Evidência de encerramento é necessária para concluir uma ação, e a eficácia deve ser verificada com um teste.',
          takeaway: 'Use o relatório para entender a amostra e o plano para acompanhar a resposta.',
        }, terms: ['planejamento-auditoria', 'auditoria-evidencias', 'acao-corretiva', 'verificacao-eficacia'], links: [
          { label: 'Ver responsáveis e prazos no plano', href: '#/audit?view=acoes' },
        ],
      },
    ],
    questions: [
      {
        question: 'Um critério se aplica, mas as informações disponíveis são insuficientes para concluir. Que resultado representa essa situação?',
        choices: [
          { text: 'Não conforme.', correct: false, explanation: 'Esse resultado precisa de evidência objetiva de desvio.' },
          { text: 'Não aplicável.', correct: false, explanation: 'O critério se aplica. O problema está na informação disponível.' },
          { text: 'Não avaliado.', correct: true, explanation: 'Esse resultado mantém visível que a análise ainda não sustenta uma conclusão.' },
        ],
      },
      {
        question: 'Que base o indicador de conformidade usa?',
        choices: [
          { text: 'Todos os critérios cadastrados no checklist.', correct: false, explanation: 'O total cadastrado pode incluir critérios sem resultado conclusivo.' },
          { text: 'A soma dos conformes e não conformes.', correct: true, explanation: 'Esses são os itens avaliados com resultado conclusivo.' },
          { text: 'O total de ações corretivas com responsável.', correct: false, explanation: 'As ações acompanham respostas a achados. O indicador mede resultados dos critérios.' },
        ],
      },
      {
        question: 'A equipe tratou a causa da falha de MFA e agora testa se os acessos abrangidos exigem a proteção. Que etapa o teste representa?',
        choices: [
          { text: 'Verificação de eficácia.', correct: true, explanation: 'O teste procura demonstrar se a ação alcançou o efeito esperado.' },
          { text: 'Correção imediata.', correct: false, explanation: 'A correção trata o desvio observado para reduzir o efeito imediato.' },
          { text: 'Análise de causa raiz.', correct: false, explanation: 'A análise investiga por que o desvio aconteceu, antes de tratar a causa.' },
        ],
      },
    ],
  },
];
