const policyStatus = 'Minuta educacional — versão 0.9 — conteúdo elaborado, sem aprovação institucional.';

export const policySectionsV2 = [
  {
    id: 'PSI-01',
    title: 'Objetivo',
    legacyIndex: 0,
    controlIds: ['A.5.1'],
    riskIds: [],
    content: 'Estabelecer diretrizes para proteger a confidencialidade, integridade e disponibilidade das informações, considerando riscos, requisitos aplicáveis e objetivos organizacionais.',
  },
  {
    id: 'PSI-02',
    title: 'Abrangência',
    legacyIndex: 0,
    controlIds: ['A.5.1'],
    riskIds: [],
    content: 'Aplicabilidade aos colaboradores, gestores, terceiros, recursos tecnológicos, informações físicas e digitais, serviços em nuvem e atividades presenciais ou remotas.',
  },
  {
    id: 'PSI-03',
    title: 'Responsabilidades e Governança',
    legacyIndex: 1,
    controlIds: ['A.5.1'],
    riskIds: ['R-08'],
    content: `### 3.1 — Alta Direção

A Alta Direção estabelece direcionamento, aprova políticas, disponibiliza recursos e decide sobre riscos dentro de sua competência.

### 3.2 — Gestores de Área

Os gestores orientam equipes, acompanham atividades e participam das decisões de acesso dentro de suas atribuições.

### 3.3 — Equipe de TI

A TI executa os controles técnicos formalmente atribuídos.

### 3.4 — Segurança da Informação e GRC

GRC apoia políticas, gestão de riscos, conformidade, indicadores e acompanhamento de controles, quando formalmente designado.

### 3.5 — Colaboradores

Os colaboradores cumprem as diretrizes, protegem credenciais e comunicam ocorrências.

### 3.6 — Fornecedores e Terceiros

Os terceiros observam os requisitos legais e contratuais aplicáveis, protegem informações e cooperam com o acompanhamento dos serviços.`,
  },
  {
    id: 'PSI-04',
    title: 'Classificação da Informação',
    legacyIndex: 2,
    controlIds: ['A.5.12', 'A.5.13'],
    riskIds: ['R-04'],
    content: `### 4.1 — Diretrizes Gerais

A classificação deverá ser contextual. A existência de dados pessoais não determina automaticamente seu nível.

### 4.2 — Níveis de Classificação

**Pública:** divulgação externa autorizada, sem necessidade de restrição de confidencialidade.

**Uso Interno:** informação destinada às atividades internas, cuja divulgação pública não foi autorizada.

**Confidencial:** informação cuja exposição indevida pode causar consequências relevantes.

**Restrita:** informação que demanda proteção especialmente rigorosa em razão de sua sensibilidade, consequências potenciais ou requisitos aplicáveis.

| Informação | Classificação sugerida |
|---|---|
| Material institucional autorizado para publicação | Pública |
| Procedimentos administrativos rotineiros | Uso Interno |
| Contratos comerciais não públicos | Confidencial |
| Base cadastral do CRM | Confidencial |
| Registros médicos de colaboradores | Restrita |
| Credenciais privilegiadas | Restrita |

### 4.3 — Rotulagem e Identificação

Identificar as informações de acordo com o nível de classificação atribuído e com os procedimentos aplicáveis ao meio de armazenamento e compartilhamento.

### 4.4 — Tratamento e Manuseio

Aplicar as medidas de proteção adequadas à classificação durante o acesso, armazenamento, transmissão, compartilhamento e descarte.

### 4.5 — Revisão, Reclassificação e Desclassificação

4.5.1. A classificação deverá ser revisada em intervalos planejados e diante de mudanças relevantes de conteúdo, finalidade, sensibilidade, valor, criticidade ou requisitos aplicáveis.

4.5.2. A revisão poderá resultar na manutenção, elevação ou redução do nível de classificação.

4.5.3. A redução das restrições dependerá de justificativa e autorização pelas funções competentes, respeitando obrigações legais e contratuais.

4.5.4. A antiguidade ou ausência de utilização de uma informação não constitui autorização automática para divulgação pública.

4.5.5. As decisões deverão ser registradas, incluindo classificação anterior, nova classificação, justificativa, data e responsáveis.

4.5.6. As alterações deverão ser acompanhadas da atualização dos rótulos, permissões e medidas de proteção pertinentes.

4.5.7. Informações com classificação duvidosa deverão receber proteção provisória adequada até esclarecimento.

4.5.8. GRC, quando formalmente designado, deverá apoiar o acompanhamento das revisões.`,
  },
  {
    id: 'PSI-05',
    title: 'Gestão de Identidades e Acessos',
    legacyIndex: 3,
    controlIds: ['A.5.18', 'A.8.5'],
    riskIds: ['R-01', 'R-02', 'R-06'],
    content: `5.1. O acesso deverá depender de identificação, autorização e autenticação adequadas.

5.2. As permissões deverão observar menor privilégio, necessidade de conhecimento e segregação de funções.

5.3. A criação, alteração e revogação de acessos deverão seguir fluxos formais.

5.4. As permissões deverão ser revisadas periodicamente e diante de mudanças funcionais.

5.5. Acessos deverão ser revogados tempestivamente após desligamentos ou encerramentos contratuais.

5.6. Contas privilegiadas deverão receber proteção reforçada.

5.7. Contas de serviço deverão possuir responsáveis, finalidade e controles apropriados.

5.8. As operações relevantes de gestão de acessos deverão possuir registros rastreáveis.`,
  },
  {
    id: 'PSI-06',
    title: 'Senhas e Autenticação',
    legacyIndex: 4,
    controlIds: ['A.8.5'],
    riskIds: ['R-02', 'R-09'],
    content: `6.1. Credenciais individuais são pessoais e intransferíveis.

6.2. Os requisitos de senhas deverão considerar comprimento adequado, resistência ao comprometimento e bloqueio de credenciais conhecidamente expostas.

6.3. MFA deverá ser adotado nos acessos de maior exposição ou criticidade, conforme critérios de risco.

6.4. A redefinição de credenciais deverá contemplar verificação de identidade.

6.5. Suspeitas de comprometimento deverão ser comunicadas tempestivamente.

6.6. Requisitos técnicos deverão ser definidos em procedimentos específicos.`,
  },
  {
    id: 'PSI-07',
    title: 'Uso Aceitável de Dispositivos',
    legacyIndex: 5,
    controlIds: ['A.6.3', 'A.8.8'],
    riskIds: ['R-03', 'R-07', 'R-09'],
    content: `7.1. Os recursos corporativos deverão ser utilizados para finalidades legítimas e autorizadas.

7.2. Instalações de aplicações e alterações de configurações deverão observar as autorizações aplicáveis.

7.3. Os dispositivos deverão possuir medidas de proteção proporcionais aos riscos.

7.4. Dispositivos pessoais dependerão de autorização e requisitos de segurança.

7.5. O trabalho remoto deverá utilizar recursos e meios autorizados.

7.6. Perdas, furtos ou suspeitas de comprometimento deverão ser comunicados.`,
  },
  {
    id: 'PSI-08',
    title: 'Compartilhamento de Informações',
    legacyIndex: 6,
    controlIds: ['A.5.12', 'A.5.13'],
    riskIds: ['R-04', 'R-08'],
    content: `8.1. O compartilhamento deverá observar classificação, finalidade, necessidade e requisitos aplicáveis.

8.2. A identidade e autorização dos destinatários deverão ser verificadas.

8.3. Deverão ser utilizados canais e mecanismos de proteção adequados.

8.4. O compartilhamento externo de informações Confidenciais e Restritas deverá observar as competências de autorização e obrigações pertinentes.

8.5. O compartilhamento de dados pessoais deverá respeitar os requisitos da LGPD.

8.6. Compartilhamentos indevidos deverão ser comunicados e avaliados.`,
  },
  {
    id: 'PSI-09',
    title: 'Gestão de Vulnerabilidades',
    legacyIndex: 7,
    controlIds: ['A.5.9', 'A.8.8'],
    riskIds: ['R-07'],
    content: `9.1. Estabelecer processos para identificar, avaliar, priorizar e tratar vulnerabilidades.

9.2. Manter inventário de ativos tecnológicos conforme critérios definidos.

9.3. Priorizar vulnerabilidades considerando gravidade técnica, exposição, possibilidade de exploração e impacto ao negócio.

9.4. Definir prazos de atualização conforme os riscos.

9.5. Avaliar exceções, medidas compensatórias e autorizações.

9.6. Verificar e documentar a execução dos tratamentos.

9.7. TI executará os tratamentos atribuídos e GRC, quando designado, acompanhará riscos e indicadores.`,
  },
  {
    id: 'PSI-10',
    title: 'Backups, Continuidade e Recuperação',
    legacyIndex: 8,
    controlIds: ['A.8.13', 'A.5.30'],
    riskIds: ['R-03', 'R-05'],
    content: `10.1. Estabelecer estratégias de backup e recuperação compatíveis com a criticidade dos sistemas.

10.2. Definir periodicidade, retenção e escopo dos backups.

10.3. Proteger as cópias contra acesso, perda, alteração e comprometimento.

10.4. Realizar testes planejados de restauração e registrar os resultados.

10.5. Considerar os requisitos de RTO e RPO.

10.6. Estabelecer planos de continuidade e recuperação.

10.7. Avaliar a eficácia das estratégias mediante testes e evidências.`,
  },
  {
    id: 'PSI-11',
    title: 'Segurança de Fornecedores',
    legacyIndex: 9,
    controlIds: ['A.5.18', 'A.5.19', 'A.5.20'],
    riskIds: ['R-08'],
    content: `11.1. Avaliar os riscos associados às contratações.

11.2. Formalizar os requisitos de segurança nos instrumentos aplicáveis.

11.3. Considerar proteção de dados, acessos, incidentes e continuidade.

11.4. Acompanhar as obrigações assumidas mediante evidências.

11.5. Reavaliar riscos diante de mudanças relevantes.

11.6. Revogar acessos e realizar a destinação adequada das informações ao término das contratações.`,
  },
  {
    id: 'PSI-12',
    title: 'Gestão de Incidentes',
    legacyIndex: 10,
    controlIds: ['A.5.24', 'A.8.15'],
    riskIds: ['R-03', 'R-09', 'R-10'],
    content: `12.1. Estabelecer processos para identificação, comunicação, avaliação, resposta e recuperação.

12.2. Colaboradores e terceiros deverão comunicar situações suspeitas sem necessidade de confirmação técnica prévia.

12.3. Os eventos deverão ser avaliados conforme gravidade e impactos.

12.4. A resposta deverá considerar contenção, tratamento, recuperação e preservação de evidências.

12.5. Incidentes envolvendo dados pessoais deverão ser avaliados quanto às obrigações legais.

12.6. As comunicações externas deverão observar as competências institucionais.

12.7. Incidentes deverão possuir registros das ocorrências e providências.

12.8. As lições aprendidas deverão subsidiar melhorias.`,
  },
  {
    id: 'PSI-13',
    title: 'Conformidade e Revisão da Política',
    legacyIndex: 11,
    controlIds: ['A.5.1'],
    riskIds: [],
    content: `13.1. Identificar e acompanhar requisitos legais, regulatórios e contratuais.

13.2. Avaliar a aderência às diretrizes mediante indicadores, evidências e auditorias.

13.3. Tratar desvios e não conformidades.

13.4. Registrar exceções, justificativas, riscos, responsáveis, autorizações e prazos.

13.5. Avaliar descumprimentos pelas instâncias competentes.

13.6. Revisar a política periodicamente e diante de mudanças relevantes.

13.7. Controlar versões e alterações.

13.8. Comunicar a política aos públicos pertinentes após eventual aprovação institucional.

13.9. Avaliar a implementação e eficácia das diretrizes mediante evidências.`,
  },
].map(section => ({
  ...section,
  status: policyStatus,
  documentVersion: '0.9',
  references: ['ISO/IEC 27001:2022', 'ISO/IEC 27002:2022', 'Lei nº 13.709/2018 — LGPD'],
}));

export const isoControlsV2 = [
  ['A.5.1', 'Políticas de segurança da informação', 'Estabelecer e manter diretrizes aprovadas e comunicadas às pessoas pertinentes.'],
  ['A.5.9', 'Inventário de informações e outros ativos associados', 'Identificar os ativos relevantes e atribuir responsabilidade pela sua gestão.'],
  ['A.5.12', 'Classificação da informação', 'Definir níveis de classificação compatíveis com a sensibilidade e os requisitos de proteção.'],
  ['A.5.13', 'Rotulagem da informação', 'Identificar informações de acordo com a classificação definida.'],
  ['A.5.18', 'Direitos de acesso', 'Conceder, revisar, ajustar e revogar direitos de acesso de forma controlada.'],
  ['A.5.19', 'Segurança da informação nas relações com fornecedores', 'Avaliar e tratar riscos de segurança associados a produtos e serviços de fornecedores.'],
  ['A.5.20', 'Segurança da informação nos acordos com fornecedores', 'Incluir nos acordos os requisitos de segurança adequados ao serviço.'],
  ['A.5.24', 'Planejamento e preparação para gestão de incidentes', 'Estabelecer responsabilidades e procedimentos para gerir incidentes de segurança.'],
  ['A.5.30', 'Prontidão de TIC para continuidade de negócios', 'Planejar e testar a recuperação de TIC conforme as necessidades de continuidade.'],
  ['A.6.3', 'Conscientização, educação e treinamento', 'Orientar as pessoas sobre requisitos e responsabilidades de segurança da informação.'],
  ['A.8.5', 'Autenticação segura', 'Proteger a autenticação com mecanismos proporcionais ao risco de acesso.'],
  ['A.8.8', 'Gestão de vulnerabilidades técnicas', 'Conhecer as vulnerabilidades relevantes e tratar as exposições de forma priorizada.'],
  ['A.8.13', 'Backup de informações', 'Manter cópias protegidas e testar a restauração em intervalos planejados.'],
  ['A.8.15', 'Registros de eventos', 'Produzir, proteger e analisar registros de eventos relevantes.'],
].map(([id, title, intent]) => ({
  id,
  title,
  intent,
  reference: 'ISO/IEC 27001:2022 — Anexo A',
}));

export const auditPlanV2 = {
  id: 'PLANO-AUDITORIA',
  title: 'Plano de auditoria interna simulada',
  organization: 'TechSecure',
  type: 'Auditoria interna simulada',
  objective: 'Avaliar a aderência aos critérios selecionados.',
  scope: 'TI, acessos, informações, backups, fornecedores e incidentes.',
  criteria: 'Requisitos selecionados da ISO/IEC 27001:2022 e controles aplicáveis do Anexo A. Os critérios foram acordados para a simulação. A PSI é uma minuta educacional sem aprovação institucional.',
  methodology: 'Análise documental, entrevistas simuladas, amostragem e análise de evidências hipotéticas.',
  durationBusinessDays: 5,
};

const checklist = [
  {
    id: 'AUD-01', title: 'Política de segurança',
    controlIds: ['A.5.1'], riskIds: [],
    criterion: 'O cenário exige versão aprovada pelas funções competentes e registro de sua comunicação.',
    question: 'Há uma política aprovada e comunicada no escopo selecionado?',
    expectedEvidence: 'Política vigente, registro de aprovação, identificação da versão e comprovante de comunicação.',
    presentedEvidence: 'Somente minuta, sem aprovação exigida pelo cenário.',
    status: 'Não conforme',
    observations: 'A minuta serve como insumo para revisão e formalização.',
  },
  {
    id: 'AUD-02', title: 'Inventário de ativos',
    controlIds: ['A.5.9'], riskIds: ['R-07'],
    criterion: 'Os ativos incluídos na amostra devem constar de inventário com responsável identificado.',
    question: 'O inventário cobre os ativos amostrados e indica seus responsáveis?',
    expectedEvidence: 'Inventário atualizado e evidência de conferência com a amostra.',
    presentedEvidence: 'Inventário parcial.',
    status: 'Não conforme',
    observations: 'A lacuna se restringe à cobertura do inventário na amostra.',
  },
  {
    id: 'AUD-03', title: 'Direitos de acesso',
    controlIds: ['A.5.18'], riskIds: ['R-06'],
    criterion: 'No cenário, acessos devem ser revogados tempestivamente após o desligamento.',
    question: 'As contas das pessoas desligadas na amostra foram revogadas no prazo?',
    expectedEvidence: 'Registros de desligamento, solicitações de revogação e data da desativação.',
    presentedEvidence: 'Contas de ex-funcionários ativas.',
    status: 'Não conforme',
    observations: 'Conferir o fluxo de comunicação e as responsabilidades de RH e TI.',
  },
  {
    id: 'AUD-04', title: 'Autenticação segura',
    controlIds: ['A.8.5'], riskIds: ['R-02'],
    criterion: 'O critério acordado para o exercício exige MFA no sistema crítico amostrado.',
    question: 'O sistema crítico exige MFA nos acessos abrangidos pelo critério?',
    expectedEvidence: 'Configuração de aplicação do MFA, escopo, exceções e resultados de testes de autenticação.',
    presentedEvidence: 'Sistema crítico sem MFA exigido pelo critério simulado.',
    status: 'Não conforme',
    observations: 'A exigência de MFA deriva do critério pactuado para o cenário.',
  },
  {
    id: 'AUD-05', title: 'Vulnerabilidades',
    controlIds: ['A.8.8'], riskIds: ['R-07'],
    criterion: 'O cenário exige acompanhamento e tratamento de vulnerabilidades conforme o risco.',
    question: 'Os ativos da amostra têm vulnerabilidades priorizadas e correções acompanhadas?',
    expectedEvidence: 'Inventário, registro de vulnerabilidades, prazos, exceções autorizadas e validação das correções.',
    presentedEvidence: '40 computadores desatualizados e dois servidores vulneráveis.',
    status: 'Não conforme',
    observations: 'A amostra descreve exposição e pendências de atualização.',
  },
  {
    id: 'AUD-06', title: 'Backup',
    controlIds: ['A.8.13'], riskIds: ['R-03'],
    criterion: 'O cenário exige testes documentados de restauração para os backups da amostra.',
    question: 'As cópias selecionadas passaram por testes documentados de restauração?',
    expectedEvidence: 'Calendário de testes, registros de restauração e resultados de integridade e recuperação.',
    presentedEvidence: 'Ausência de testes de restauração.',
    status: 'Não conforme',
    observations: 'A avaliação se refere aos testes, cuja ausência está estabelecida no cenário.',
  },
  {
    id: 'AUD-07', title: 'Classificação e rotulagem',
    controlIds: ['A.5.12', 'A.5.13'], riskIds: ['R-04'],
    criterion: 'As planilhas amostradas devem ser classificadas e identificadas de acordo com o critério do exercício.',
    question: 'As planilhas selecionadas apresentam identificação coerente com sua classificação?',
    expectedEvidence: 'Critérios de classificação e amostras de documentos com rótulos adequados.',
    presentedEvidence: 'Planilha sem identificação adequada.',
    status: 'Não conforme',
    observations: 'Avaliar a classificação considerando sensibilidade, finalidade e contexto.',
  },
  {
    id: 'AUD-08', title: 'Conscientização',
    controlIds: ['A.6.3'], riskIds: ['R-09'],
    criterion: 'Para esta amostra, o cenário exige registro de treinamento de segurança.',
    question: 'A amostra contém registros de participação em treinamento de segurança?',
    expectedEvidence: 'Plano ou conteúdo de treinamento e registros datados de participação.',
    presentedEvidence: 'Registros hipotéticos de treinamento.',
    status: 'Conforme',
    observations: 'Resultado restrito à amostra hipotética.',
  },
  {
    id: 'AUD-09', title: 'Fornecedores',
    controlIds: ['A.5.19', 'A.5.20'], riskIds: ['R-08'],
    criterion: 'Os contratos selecionados devem especificar requisitos de segurança pertinentes ao serviço e ao risco.',
    question: 'Os contratos da amostra incorporam requisitos de segurança adequados ao serviço?',
    expectedEvidence: 'Avaliações de risco de terceiros, contratos, requisitos acordados e registros de acompanhamento.',
    presentedEvidence: 'Requisitos contratuais insuficientes no cenário.',
    status: 'Não conforme',
    observations: 'Revisar obrigações de proteção, acesso, incidentes e continuidade conforme o serviço.',
  },
  {
    id: 'AUD-10', title: 'Registros de eventos',
    controlIds: ['A.8.15'], riskIds: ['R-10'],
    criterion: 'Os registros de eventos na amostra devem receber proteção contra acesso ou alteração indevida.',
    question: 'A amostra apresenta registros de eventos protegidos?',
    expectedEvidence: 'Amostra de logs e demonstração das restrições de acesso e alteração.',
    presentedEvidence: 'Amostra hipotética de logs protegidos.',
    status: 'Conforme',
    observations: 'A conclusão se limita à proteção dos registros amostrados.',
  },
  {
    id: 'AUD-11', title: 'Gestão de incidentes',
    controlIds: ['A.5.24'], riskIds: ['R-10'],
    criterion: 'O cenário exige plano formal de resposta a incidentes com responsabilidades definidas.',
    question: 'Há um plano formal com fluxo, responsáveis e critérios de escalonamento?',
    expectedEvidence: 'Plano, contatos, papéis de resposta e registro de exercício.',
    presentedEvidence: 'Ausência de plano formal no cenário.',
    status: 'Não conforme',
    observations: 'A constatação se refere à ausência de plano estabelecida no exercício.',
  },
  {
    id: 'AUD-12', title: 'Recuperação de TIC',
    controlIds: ['A.5.30'], riskIds: ['R-05'],
    criterion: 'Os serviços críticos selecionados devem ter requisitos de recuperação definidos e testados.',
    question: 'Os testes disponíveis sustentam a recuperação dos serviços críticos dentro dos requisitos definidos?',
    expectedEvidence: 'Planos de continuidade e recuperação, RTO/RPO acordados e resultados de exercícios.',
    presentedEvidence: 'Evidências insuficientes.',
    status: 'Não avaliado',
    observations: 'Solicitar elementos adicionais antes de emitir conclusão sobre este critério.',
  },
];

const findings = [
  {
    id: 'NC-01', criterionId: 'AUD-04', title: 'Ausência de MFA', priority: 'Crítica',
    evidence: 'Sistema crítico utilizando somente usuário e senha.',
    conclusion: 'O sistema crítico deixa de atender à exigência simulada de MFA.',
    correction: 'Proteger os acessos afetados.',
    correctiveAction: 'Investigar as causas da ausência de MFA, implementar o controle, formalizar responsabilidades e verificar sua eficácia.',
    owner: 'TI', dueDays: 30,
  },
  {
    id: 'NC-02', criterionId: 'AUD-03', title: 'Contas de ex-funcionários ativas', priority: 'Alta',
    evidence: 'Contas mantidas ativas após desligamentos.',
    conclusion: 'Contas permanecem ativas após desligamento no cenário simulado.',
    correction: 'Revogar os acessos indevidos.',
    correctiveAction: 'Corrigir o processo de offboarding, integrar RH e TI e verificar a eficácia do fluxo.',
    owner: 'RH e TI', dueDays: 15,
  },
  {
    id: 'NC-03', criterionId: 'AUD-06', title: 'Ausência de testes de restauração', priority: 'Alta',
    evidence: 'Backups existentes sem testes de restauração.',
    conclusion: 'Os backups da amostra não atendem ao critério de testes de restauração.',
    correction: 'Realizar testes de restauração.',
    correctiveAction: 'Investigar as causas, estabelecer cronograma e acompanhar os resultados.',
    owner: 'Infraestrutura de TI', dueDays: 30,
  },
  {
    id: 'CONST-AUD-01', criterionId: 'AUD-01', title: 'PSI disponível somente em minuta',
    conclusion: 'A amostra contém uma minuta e carece da aprovação exigida pelo critério simulado.',
  },
  {
    id: 'CONST-AUD-02', criterionId: 'AUD-02', title: 'Inventário parcial de ativos',
    conclusion: 'O inventário apresentado cobre apenas parte dos ativos incluídos no cenário.',
  },
  {
    id: 'CONST-AUD-05', criterionId: 'AUD-05', title: 'Pendências na atualização dos ativos',
    conclusion: 'A amostra simulada apresenta 40 computadores desatualizados e dois servidores vulneráveis.',
  },
  {
    id: 'CONST-AUD-07', criterionId: 'AUD-07', title: 'Planilha sem identificação adequada',
    conclusion: 'A planilha da amostra carece da identificação requerida pelo critério simulado.',
  },
  {
    id: 'CONST-AUD-09', criterionId: 'AUD-09', title: 'Requisitos contratuais insuficientes',
    conclusion: 'Os contratos simulados deixam requisitos de segurança sem cobertura adequada.',
  },
  {
    id: 'CONST-AUD-11', criterionId: 'AUD-11', title: 'Ausência de plano formal de incidentes',
    conclusion: 'O cenário estabelece ausência do plano formal requerido pelo critério acordado.',
  },
];

const actions = [
  ['AUD-01', 'Formalizar PSI', 'Alta Direção/GRC', 60, 'Política versionada e registro de aprovação e comunicação.'],
  ['AUD-02', 'Consolidar inventário', 'TI', 45, 'Inventário atualizado e documentação da conferência dos ativos amostrados.'],
  ['AUD-03', 'Corrigir fluxo de desligamento', 'RH/TI', 15, 'Fluxo formal, registro de revogação e teste do processo de desligamento.'],
  ['AUD-04', 'Implementar MFA', 'TI', 30, 'Configuração de MFA, exceções autorizadas e resultados dos testes no escopo.'],
  ['AUD-05', 'Corrigir vulnerabilidades', 'TI', 30, 'Registros das correções, exceções justificadas e verificações posteriores.'],
  ['AUD-06', 'Testar restaurações', 'Infraestrutura', 30, 'Cronograma e relatório de restauração com resultados de integridade e recuperação.'],
  ['AUD-07', 'Formalizar classificação', 'Gestores/GRC', 60, 'Critérios e amostras com classificação e rotulagem revisadas.'],
  ['AUD-09', 'Avaliar fornecedores', 'Compras/Jurídico', 90, 'Avaliações de fornecedores e contratos com requisitos de segurança.'],
  ['AUD-11', 'Desenvolver plano de incidentes', 'TI/GRC', 60, 'Plano versionado com responsáveis e relatório de exercício.'],
];

export const auditActionsV2 = actions.map(([criterionId, title, responsible, deadlineDays, expectedEvidence]) => ({
  id: `AC-${criterionId}`,
  criterionId,
  findingId: findings.find(finding => finding.criterionId === criterionId).id,
  title,
  responsible,
  deadlineDays,
  expectedEvidence,
  closingEvidence: null,
  status: 'Pendente',
}));

export const auditFindingsV2 = findings.map(finding => {
  const criterion = checklist.find(item => item.id === finding.criterionId);
  const action = auditActionsV2.find(item => item.criterionId === finding.criterionId);
  return {
    ...finding,
    criterion: criterion.criterion,
    controlIds: criterion.controlIds,
    riskIds: criterion.riskIds,
    evidence: finding.evidence ?? criterion.presentedEvidence,
    expectedEvidence: criterion.expectedEvidence,
    presentedEvidence: criterion.presentedEvidence,
    owner: finding.owner ?? action.responsible,
    dueDays: finding.dueDays ?? action.deadlineDays,
    actionId: action.id,
    result: criterion.status,
    status: 'Pendente',
  };
});

export const auditCriteriaV2 = checklist.map(criterion => {
  const action = auditActionsV2.find(item => item.criterionId === criterion.id);
  return {
    ...criterion,
    references: criterion.controlIds.map(id => `ISO/IEC 27001:2022 — Anexo A ${id}`),
    actionId: action?.id ?? null,
    owner: action?.responsible ?? null,
    dueDays: action?.deadlineDays ?? null,
    actionStatus: action?.status ?? null,
    closingEvidence: null,
  };
});

export const auditReportV2 = {
  id: 'RELATORIO-AUDITORIA',
  title: 'Relatório de auditoria interna simulada',
  planId: auditPlanV2.id,
  sections: [
    {
      id: '01', title: 'Resumo executivo',
      content: 'A amostra simulada identificou fragilidades em autenticação, revogação de acessos, recuperação e demais critérios do checklist. Os resultados se referem ao cenário educacional e ao escopo selecionado.',
    },
    { id: '02', title: 'Objetivo', content: auditPlanV2.objective },
    { id: '03', title: 'Escopo', content: auditPlanV2.scope },
    { id: '04', title: 'Critérios', content: auditPlanV2.criteria },
    { id: '05', title: 'Metodologia', content: auditPlanV2.methodology },
    {
      id: '06', title: 'Evidências simuladas',
      content: 'O checklist confronta as evidências esperadas com as apresentadas no exercício, incluindo a minuta de PSI, o inventário parcial, a amostra de contas, os registros hipotéticos de treinamento e os logs protegidos. O critério de recuperação de TIC ficou não avaliado por insuficiência de evidências.',
    },
    {
      id: '07', title: 'Constatações',
      content: 'As constatações associam os desvios aos critérios do checklist. Além das três não conformidades prioritárias, registram-se observações sobre formalização da PSI, inventário, vulnerabilidades, rotulagem, fornecedores e plano de incidentes.',
    },
    {
      id: '08', title: 'Não conformidades',
      content: 'As prioridades propostas concentram-se na ausência de MFA (NC-01), nas contas ativas após desligamento (NC-02) e na ausência de testes de restauração (NC-03). O resultado e a evidência de cada caso estão vinculados ao critério correspondente.',
    },
    {
      id: '09', title: 'Recomendações',
      content: 'Priorizar a proteção dos acessos críticos, a revogação tempestiva de contas e os testes de restauração. Documentar os resultados, investigar causas, formalizar responsabilidades e usar evidências em uma futura reavaliação.',
    },
    {
      id: '10', title: 'Plano de ações corretivas',
      content: 'As ações corretivas registram responsável proposto, prazo simulado e evidência esperada. O plano começa pendente. A verificação de eficácia deve ser registrada após a execução.',
    },
    {
      id: '11', title: 'Conclusão',
      content: 'A avaliação simulada identificou fragilidades nos controles selecionados, especialmente na gestão de acessos, autenticação, vulnerabilidades, recuperação, classificação de informações, fornecedores e incidentes. Recomenda-se implementar os tratamentos e verificar sua eficácia antes de uma nova avaliação.',
    },
  ],
};
