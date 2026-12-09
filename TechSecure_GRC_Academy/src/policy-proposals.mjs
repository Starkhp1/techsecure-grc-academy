// Fase 4 · PSI: seções propostas, controles do Anexo A citados por elas, metadados das cláusulas e miolo
// documental. Tudo é conteúdo de referência da simulação: nada aqui representa aprovação, implementação ou
// verificação. As 13 seções originais (phase1-policy-audit.mjs) continuam intactas.
//
// Numeração e títulos resumidos segundo a ISO/IEC 27001:2022, Anexo A; o texto oficial da norma não é reproduzido.
// Só são citados os controles listados em proposedControls.

const proposalStatus = 'Proposta complementar — versão 0.9 — conteúdo de referência, sem aprovação institucional.';

export const proposalLabel = 'Proposta complementar';

export const proposedPolicySections = [
  {
    id: 'PSI-14',
    title: 'Conscientização e Treinamento',
    controlIds: ['A.6.3', 'A.6.8'],
    riskIds: ['R-09'],
    content: `14.1. Todas as pessoas no escopo deverão receber orientação de segurança da informação no ingresso e em ciclos periódicos definidos pela GRC.

14.2. O conteúdo deverá abordar engenharia social, phishing, uso de credenciais, classificação da informação e comunicação de incidentes.

14.3. Funções com acesso privilegiado ou a dados pessoais deverão receber orientação complementar compatível com suas atribuições.

14.4. Simulações de phishing poderão ser realizadas com ciência prévia da Alta Direção e sem exposição individual dos participantes.

14.5. Eventos e suspeitas de segurança deverão ser comunicados pelo canal definido, sem retaliação a quem comunica de boa-fé.

14.6. A participação e os resultados agregados deverão ser registrados para acompanhamento.`,
  },
  {
    id: 'PSI-15',
    title: 'Registros e Monitoramento',
    controlIds: ['A.8.15', 'A.8.16', 'A.8.17'],
    riskIds: ['R-10'],
    content: `15.1. Sistemas críticos deverão gerar registros de eventos de autenticação, alteração de privilégios, acesso a informações sensíveis e falhas de segurança.

15.2. Os registros deverão ser protegidos contra alteração e acesso não autorizado, com retenção definida conforme requisitos legais e de negócio.

15.3. Os relógios dos sistemas deverão ser sincronizados com uma fonte de tempo de referência.

15.4. Eventos relevantes deverão ser monitorados, com critérios de alerta e responsáveis pela análise.

15.5. Alertas que indiquem possível incidente deverão seguir o processo de gestão de incidentes.

15.6. A cobertura dos registros e o tempo de análise dos alertas deverão ser revisados periodicamente.`,
  },
  {
    id: 'PSI-16',
    title: 'Segurança Física e do Ambiente',
    controlIds: ['A.7.1', 'A.7.2', 'A.7.4', 'A.7.5', 'A.7.11'],
    riskIds: ['R-05', 'R-03'],
    content: `16.1. Áreas que abrigam informações ou recursos críticos deverão ter perímetros definidos e acesso físico restrito a pessoas autorizadas.

16.2. A entrada em áreas restritas deverá ser registrada, e as autorizações de acesso físico deverão ser revisadas periodicamente.

16.3. As instalações críticas deverão ser monitoradas para detectar acesso físico não autorizado.

16.4. Os recursos de processamento deverão ser protegidos contra ameaças físicas e ambientais, como incêndio, inundação e variação de temperatura.

16.5. Energia, climatização e demais utilidades de suporte deverão ser dimensionadas e mantidas para evitar interrupções.`,
  },
  {
    id: 'PSI-17',
    title: 'Criptografia',
    controlIds: ['A.8.24'],
    riskIds: ['R-04'],
    content: `17.1. O uso de criptografia deverá seguir regras definidas para proteger a confidencialidade e a integridade das informações conforme a classificação.

17.2. Informações Confidenciais e Restritas e dados pessoais deverão ser protegidos em trânsito e, quando aplicável, em repouso.

17.3. Somente algoritmos e protocolos autorizados pela área responsável poderão ser utilizados.

17.4. As chaves criptográficas deverão ter ciclo de vida controlado, da geração ao armazenamento, distribuição, troca e revogação.

17.5. Exceções deverão ser registradas com justificativa, risco avaliado e prazo.`,
  },
  {
    id: 'PSI-18',
    title: 'Gestão de Mudanças',
    controlIds: ['A.8.32'],
    riskIds: ['R-07', 'R-05'],
    content: `18.1. Mudanças em sistemas, infraestrutura e serviços críticos deverão ser registradas, avaliadas e aprovadas antes da execução.

18.2. A avaliação deverá considerar impactos de segurança, disponibilidade e continuidade, incluindo um plano de retorno.

18.3. Atualizações de segurança deverão seguir fluxo com prazos definidos pela criticidade da vulnerabilidade.

18.4. Mudanças emergenciais poderão ser executadas com registro posterior e revisão em prazo definido.

18.5. Após a execução, a mudança deverá ser verificada e o registro encerrado com evidências.`,
  },
  {
    id: 'PSI-19',
    title: 'Segurança de Nuvem e de Rede',
    controlIds: ['A.5.23', 'A.8.20', 'A.8.21', 'A.8.22'],
    riskIds: ['R-08', 'R-03', 'R-05'],
    content: `19.1. A contratação e o uso de serviços em nuvem deverão considerar requisitos de segurança, localização dos dados, responsabilidades compartilhadas e encerramento do serviço.

19.2. As redes deverão ser protegidas e gerenciadas para preservar as informações em sistemas e aplicações.

19.3. Serviços de rede contratados deverão ter requisitos de segurança e níveis de serviço definidos em acordo.

19.4. Ambientes com finalidades ou níveis de criticidade diferentes deverão ser segregados em redes distintas.

19.5. Acessos remotos às redes corporativas deverão usar canais protegidos e autenticação compatível com o risco.

19.6. As configurações de rede e de nuvem deverão ser revisadas periodicamente.`,
  },
  {
    id: 'PSI-20',
    title: 'Descarte Seguro de Mídias',
    controlIds: ['A.7.10', 'A.7.14', 'A.8.10'],
    riskIds: ['R-04'],
    content: `20.1. Mídias de armazenamento deverão ser gerenciadas durante todo o ciclo de vida, conforme a classificação das informações que contêm.

20.2. Informações deverão ser excluídas quando deixarem de ser necessárias, observados os prazos legais e contratuais de retenção.

20.3. Equipamentos com mídias de armazenamento deverão ter os dados apagados de forma segura, ou as mídias destruídas, antes do descarte ou da reutilização.

20.4. O descarte realizado por terceiros deverá ser contratado com requisitos de segurança e comprovante de destruição.

20.5. O descarte de mídias com dados pessoais ou informações Confidenciais e Restritas deverá ser registrado.`,
  },
].map(section => ({
  ...section,
  proposal: true,
  status: proposalStatus,
  documentVersion: '0.9',
  references: ['ISO/IEC 27001:2022', 'ISO/IEC 27002:2022', 'Lei nº 13.709/2018 — LGPD'],
}));

export const proposedControls = [
  ['A.5.23', 'Segurança da informação para uso de serviços em nuvem', 'Estabelecer processos de aquisição, uso, gestão e encerramento de serviços em nuvem.'],
  ['A.6.8', 'Relato de eventos de segurança da informação', 'Disponibilizar meios para que as pessoas relatem eventos observados ou suspeitos em tempo hábil.'],
  ['A.7.1', 'Perímetros de segurança física', 'Definir e usar perímetros para proteger áreas com informações e outros ativos associados.'],
  ['A.7.2', 'Entrada física', 'Proteger as áreas seguras com controles de entrada e pontos de acesso adequados.'],
  ['A.7.4', 'Monitoramento da segurança física', 'Monitorar as instalações para detectar acesso físico não autorizado.'],
  ['A.7.5', 'Proteção contra ameaças físicas e ambientais', 'Prever proteção contra desastres naturais e outras ameaças físicas, intencionais ou não.'],
  ['A.7.10', 'Mídias de armazenamento', 'Gerenciar as mídias na aquisição, uso, transporte e descarte, conforme a classificação.'],
  ['A.7.11', 'Utilidades de suporte', 'Proteger os recursos de processamento contra falhas de energia e de outras utilidades.'],
  ['A.7.14', 'Descarte seguro ou reutilização de equipamentos', 'Confirmar a remoção ou sobrescrita segura de dados e software licenciado antes do descarte ou da reutilização.'],
  ['A.8.10', 'Exclusão de informações', 'Excluir as informações armazenadas quando deixarem de ser necessárias.'],
  ['A.8.16', 'Atividades de monitoramento', 'Monitorar redes, sistemas e aplicações para identificar comportamentos anômalos e avaliar possíveis incidentes.'],
  ['A.8.17', 'Sincronização de relógios', 'Sincronizar os relógios dos sistemas com fontes de tempo aprovadas.'],
  ['A.8.20', 'Segurança de redes', 'Proteger, gerenciar e controlar redes e dispositivos para proteger as informações.'],
  ['A.8.21', 'Segurança dos serviços de rede', 'Identificar, implementar e monitorar mecanismos de segurança e níveis de serviço dos serviços de rede.'],
  ['A.8.22', 'Segregação de redes', 'Segregar grupos de serviços, usuários e sistemas nas redes da organização.'],
  ['A.8.24', 'Uso de criptografia', 'Definir e aplicar regras para o uso eficaz da criptografia, incluindo a gestão de chaves.'],
  ['A.8.32', 'Gestão de mudanças', 'Submeter as mudanças em recursos de processamento e sistemas a procedimentos de gestão de mudanças.'],
].map(([id, title, intent]) => ({ id, title, intent, reference: 'ISO/IEC 27001:2022 — Anexo A' }));

// Campos opcionais das cláusulas: indicador sugerido (KPI mede desempenho; KRI sinaliza exposição ao risco) e
// critério de auditoria relacionado. A chave é o número da cláusula; cláusulas sem entrada ficam sem os campos.
export const policyClauseNotes = {
  '4.3': { indicator: 'Percentual de documentos amostrados com rótulo coerente com a classificação', kind: 'KPI', criterionId: 'AUD-07' },
  '5.4': { indicator: 'Percentual de revisões de acesso concluídas no prazo', kind: 'KPI', criterionId: 'AUD-03' },
  '5.5': { indicator: 'Contas ativas de pessoas desligadas além do prazo de revogação', kind: 'KRI', criterionId: 'AUD-03' },
  '6.3': { indicator: 'Percentual de acessos críticos protegidos por MFA', kind: 'KPI', criterionId: 'AUD-04' },
  '9.2': { indicator: 'Percentual de ativos amostrados presentes no inventário', kind: 'KPI', criterionId: 'AUD-02' },
  '9.4': { indicator: 'Vulnerabilidades críticas abertas além do prazo definido', kind: 'KRI', criterionId: 'AUD-05' },
  '10.4': { indicator: 'Percentual de testes de restauração realizados conforme o cronograma', kind: 'KPI', criterionId: 'AUD-06' },
  '10.5': { indicator: 'Sistemas críticos sem RTO e RPO definidos', kind: 'KRI', criterionId: 'AUD-12' },
  '11.2': { indicator: 'Percentual de contratos críticos com requisitos de segurança', kind: 'KPI', criterionId: 'AUD-09' },
  '12.7': { indicator: 'Percentual de incidentes com registro completo das providências', kind: 'KPI', criterionId: 'AUD-11' },
  '13.8': { indicator: 'Percentual do público-alvo com ciência registrada da política', kind: 'KPI', criterionId: 'AUD-01' },
  '14.1': { indicator: 'Percentual de pessoas com orientação de segurança concluída no ciclo', kind: 'KPI', criterionId: 'AUD-08' },
  '14.4': { indicator: 'Taxa de cliques em simulações de phishing', kind: 'KRI', criterionId: 'AUD-08' },
  '15.1': { indicator: 'Percentual de sistemas críticos com registros de eventos ativos', kind: 'KPI', criterionId: 'AUD-10' },
  '15.4': { indicator: 'Alertas críticos sem análise além do prazo definido', kind: 'KRI', criterionId: 'AUD-10' },
  '16.2': { indicator: 'Percentual de revisões de acesso físico concluídas no prazo', kind: 'KPI' },
  '17.2': { indicator: 'Transferências de informações Confidenciais sem proteção criptográfica identificadas', kind: 'KRI' },
  '18.3': { indicator: 'Atualizações de segurança críticas aplicadas fora do prazo', kind: 'KRI', criterionId: 'AUD-05' },
  '19.3': { indicator: 'Percentual de serviços de rede contratados com acordo de segurança', kind: 'KPI', criterionId: 'AUD-09' },
  '20.5': { indicator: 'Percentual de descartes de mídias com comprovante registrado', kind: 'KPI' },
};

// Miolo documental da PSI. As situações são todas "Pendente": a formalização depende da ação AC-AUD-01.
export const policyDocument = {
  control: {
    title: 'Política de Segurança da Informação',
    version: '0.9',
    status: 'Minuta educacional, sem aprovação institucional',
    owner: 'A definir',
    approver: 'Alta Direção — pendente',
    reviewCycleMonths: 12,
    formalizationActionId: 'AC-AUD-01',
  },
  definitions: [
    ['Ativo', 'Informação ou recurso que tem valor para a organização.', 'ativo'],
    ['Risco', 'Efeito da incerteza sobre os objetivos, expresso pela combinação de probabilidade e impacto.', 'risco'],
    ['Controle', 'Medida que mantém ou modifica o risco.', 'controles'],
    ['Incidente de segurança da informação', 'Evento indesejado que compromete ou pode comprometer a confidencialidade, a integridade ou a disponibilidade da informação.', null],
    ['Dado pessoal', 'Informação relacionada a pessoa natural identificada ou identificável, nos termos da LGPD.', 'lgpd'],
    ['Classificação da informação', 'Atribuição de um nível de proteção conforme a sensibilidade e os requisitos aplicáveis.', null],
    ['Exceção', 'Autorização temporária e registrada para não atender a uma diretriz, com risco avaliado e prazo definido.', null],
    ['Norma e procedimento', 'Documentos derivados que detalham como aplicar as diretrizes desta política.', 'politica-norma-procedimento'],
  ],
  relatedDocuments: [
    ['Norma de controle de acesso e autenticação', ['PSI-05', 'PSI-06']],
    ['Norma de classificação e tratamento da informação', ['PSI-04', 'PSI-08']],
    ['Procedimento de gestão de vulnerabilidades e atualizações', ['PSI-09', 'PSI-18']],
    ['Procedimento de backup e restauração', ['PSI-10']],
    ['Plano de resposta a incidentes', ['PSI-12']],
    ['Norma de segurança em fornecedores e serviços em nuvem', ['PSI-11', 'PSI-19']],
    ['Programa de conscientização', ['PSI-14']],
    ['Norma de uso de criptografia', ['PSI-17']],
    ['Procedimento de gestão de mudanças', ['PSI-18']],
    ['Procedimento de descarte seguro de mídias', ['PSI-20']],
  ].map(([title, sectionIds]) => ({ title, sectionIds, status: 'A elaborar' })),
  raci: {
    roles: ['Alta Direção', 'GRC', 'TI', 'Gestores de área', 'RH', 'Compras/Jurídico', 'Colaboradores'],
    activities: [
      ['Aprovar a política e suas revisões', ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
      ['Elaborar normas e procedimentos derivados', ['I', 'A', 'R', 'C', 'C', 'C', 'I']],
      ['Classificar as informações da área', ['I', 'C', 'C', 'A/R', 'I', 'I', 'I']],
      ['Conceder e revogar acessos', ['I', 'C', 'R', 'A', 'R', 'I', 'I']],
      ['Avaliar fornecedores e contratos', ['I', 'C', 'C', 'C', 'I', 'A/R', 'I']],
      ['Comunicar incidentes e suspeitas', ['I', 'A', 'R', 'R', 'I', 'I', 'R']],
      ['Acompanhar indicadores e auditorias', ['I', 'A/R', 'C', 'C', 'I', 'I', 'I']],
    ],
    legend: 'R = executa · A = responde pela decisão · C = é consultado · I = é informado',
  },
  exceptions: [
    'Toda exceção deverá ser solicitada formalmente, com justificativa, escopo e prazo.',
    'O risco da exceção deverá ser avaliado com os critérios da metodologia de riscos, e medidas compensatórias deverão ser registradas.',
    'A aprovação caberá à função competente conforme o nível do risco; riscos de nível Crítico dependem de decisão da Alta Direção.',
    'Exceções vencidas deverão ser reavaliadas ou encerradas, e o registro deverá ser mantido para auditoria.',
  ],
  sanctions: [
    'Descumprimentos deverão ser avaliados pelas instâncias competentes, considerando intenção, gravidade e reincidência.',
    'As medidas aplicáveis observarão as normas internas, os contratos e a legislação vigente, de forma proporcional.',
    'Comunicações de boa-fé sobre falhas ou incidentes não deverão gerar sanção a quem comunica.',
  ],
  approvalFlow: ['Elaboração', 'Revisão', 'Aprovação', 'Publicação', 'Ciência'].map(step => ({ step, status: 'Pendente' })),
};

// Notas das cláusulas de uma seção (o número da cláusula começa pelo número da seção).
export function clauseNotesFor(sectionId) {
  const prefix = String(sectionId ?? '').replace(/^PSI-0?/, '') + '.';
  return Object.entries(policyClauseNotes).filter(([clause]) => clause.startsWith(prefix)).map(([clause, note]) => ({ clause, ...note }));
}

// Texto do controle documental usado nas exportações (DOCX, PDF e Excel).
export function policyControlFacts(sections = []) {
  const { control, approvalFlow } = policyDocument;
  const policySections = sections.filter(section => /^PSI-\d+$/.test(section.id ?? ''));
  const proposed = policySections.filter(section => String(section.label ?? '').startsWith(proposalLabel)).length;
  const original = policySections.length - proposed;
  return [
    ['Versão', control.version], ['Status', control.status], ['Responsável pelo documento', control.owner],
    ['Aprovador', control.approver], ['Ciclo de revisão proposto', `${control.reviewCycleMonths} meses`],
    ['Seções no recorte', `${policySections.length} (${original} ${original === 1 ? 'original' : 'originais'} e ${proposed} ${proposed === 1 ? 'proposta complementar' : 'propostas complementares'})`],
    ['Fluxo de aprovação', approvalFlow.map(item => `${item.step}: ${item.status}`).join(' · ')],
    ['Formalização', `Acompanhada pela ação ${control.formalizationActionId}`],
  ];
}
