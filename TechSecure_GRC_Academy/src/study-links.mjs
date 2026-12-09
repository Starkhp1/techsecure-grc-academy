// Fase 4 · 4E · estudo ligado aos projetos (MELHORIAS 4.4 a 4.6). Conteúdo de referência: só links para telas
// existentes; nenhum dado é gravado. Os rótulos não citam números, para não ficarem desatualizados quando os dados mudam.

const risk = (id, title) => [`${id} · ${title}`, `#/risk/${id}`];
const policy = (id, title) => [`${id} · ${title}`, `#/policy/${id}`];
const audit = (id, title) => [`${id} · ${title}`, `#/audit/${id}`];
const nist = (id, title) => [`${id} · ${title}`, `#/nist/${id}`];
const matrix = ['Matriz de riscos 5×5', '#/matriz'];
const residual = ['Matriz residual', '#/matriz?mode=residual'];
const plans = ['Planos de tratamento', '#/plans'];
const soa = ['Declaração de Aplicabilidade (SoA)', '#/audit?view=soa'];
const checklist = ['Checklist da auditoria', '#/audit'];
const auditPlan = ['Plano de auditoria', '#/audit?view=plano'];
const findings = ['Constatações e NCs', '#/audit?view=constatacoes'];
const actions = ['Ações corretivas', '#/audit?view=acoes'];
const nistProfile = ['Avaliação NIST CSF 2.0', '#/nist'];
const nistPlan = ['Plano de 90 dias (NIST)', '#/nist?view=plano'];
const critical = ['Sistemas críticos com RTO e RPO (Matriz de riscos)', '#/matriz'];
const acceptance = ['Critério de aceitação de riscos (Matriz de riscos)', '#/matriz'];
const psi = ['Política de Segurança da Informação', '#/policy'];
const indicators = ['Indicadores sugeridos nas cláusulas da PSI', '#/policy'];
const traceability = ['Mapa de rastreabilidade (Portfólio)', '#/portfolio'];

// Onde cada conceito aparece nos projetos (MELHORIAS 4.4).
export const conceptUses = Object.freeze({
  ativo: [audit('AUD-02', 'Inventário de ativos'), audit('CONST-AUD-02', 'Inventário parcial de ativos'), nist('ID-01', 'Inventário de ativos')],
  ameaca: [risk('R-09', 'Engenharia social e phishing'), risk('R-03', 'Ransomware')],
  vulnerabilidade: [risk('R-07', 'Falhas no Patch Management'), audit('AUD-05', 'Vulnerabilidades'), policy('PSI-09', 'Gestão de Vulnerabilidades')],
  risco: [matrix, risk('R-02', 'ficha completa de um risco')],
  probabilidade: [matrix, risk('R-02', 'probabilidade e impacto registrados')],
  impacto: [matrix, risk('R-02', 'probabilidade e impacto registrados')],
  'risco-inerente': [matrix, risk('R-02', 'nível inerente')],
  'risco-residual': [residual, ['Comparação inerente × residual', '#/matriz?mode=compare'], risk('R-02', 'residual hipotético')],
  controles: [soa, risk('R-02', 'controles e plano de tratamento')],
  tratamento: [plans, acceptance],
  'matriz-5x5': [matrix, acceptance],
  'plano-tratamento': [plans, risk('R-02', 'plano de tratamento')],
  'responsavel-risco': [plans],
  governanca: [policy('PSI-03', 'Responsabilidades e Governança'), nist('GV-01', 'Política de segurança')],
  grc: [traceability, ['Dashboard geral', '#/dashboard']],
  sgsi: [policy('PSI-13', 'Conformidade e Revisão da Política'), auditPlan],
  'iso-27001': [checklist, soa],
  'iso-27002': [soa],
  'iso-27005': [matrix, acceptance],
  soa: [soa],
  'anexo-a': [soa, checklist],
  'melhoria-continua': [nistPlan, actions],
  'politica-norma-procedimento': [psi],
  'segregacao-funcoes': [policy('PSI-05', 'Gestão de Identidades e Acessos')],
  'menor-privilegio': [policy('PSI-05', 'Gestão de Identidades e Acessos'), risk('R-01', 'Permissões excessivas')],
  'gestao-acessos': [policy('PSI-05', 'Gestão de Identidades e Acessos'), audit('AUD-03', 'Direitos de acesso'), nist('PR-01', 'Gestão de acessos e MFA')],
  lgpd: [risk('R-04', 'Vazamento acidental de dados pessoais'), policy('PSI-04', 'Classificação da Informação')],
  psi: [psi, audit('AUD-01', 'Política de segurança')],
  mfa: [risk('R-02', 'acesso sem MFA'), audit('NC-01', 'Ausência de MFA'), nist('AN-MFA', 'Implementação de MFA')],
  offboarding: [risk('R-06', 'Acessos de ex-funcionários'), audit('NC-02', 'Contas de ex-funcionários ativas')],
  'planejamento-auditoria': [auditPlan],
  'auditoria-escopo': [auditPlan],
  'auditoria-criterios': [checklist],
  'auditoria-evidencias': [['Evidências da auditoria', '#/audit?view=evidencias'], audit('AUD-04', 'Autenticação segura')],
  amostragem: [auditPlan],
  checklist: [checklist],
  constatacao: [findings],
  'nao-conformidade': [audit('NC-01', 'Ausência de MFA'), findings],
  correcao: [audit('NC-01', 'Ausência de MFA')],
  'acao-corretiva': [actions, audit('AC-AUD-04', 'Implementar MFA')],
  'causa-raiz': [findings],
  'verificacao-eficacia': [actions],
  bia: [critical, risk('R-05', 'Indisponibilidade de serviços')],
  pcn: [policy('PSI-10', 'Backups, Continuidade e Recuperação'), audit('AUD-12', 'Recuperação de TIC')],
  prd: [policy('PSI-10', 'Backups, Continuidade e Recuperação'), risk('R-03', 'Ransomware')],
  rto: [critical, risk('R-05', 'Indisponibilidade de serviços')],
  rpo: [critical, risk('R-03', 'Ransomware')],
  backup: [audit('AUD-06', 'Backup'), audit('NC-03', 'Ausência de testes de restauração')],
  'teste-restauracao': [audit('NC-03', 'Ausência de testes de restauração'), nist('AN-RESTAURACAO', 'Testes de restauração')],
  redundancia: [policy('PSI-19', 'Segurança de Nuvem e de Rede'), risk('R-05', 'Indisponibilidade de serviços')],
  failover: [risk('R-05', 'Indisponibilidade de serviços e conectividade')],
  kpi: [indicators, ['Dashboard geral', '#/dashboard']],
  kri: [indicators, matrix],
  'nist-csf': [nistProfile],
  'gap-analysis': [nistProfile, nistPlan],
  'perfil-atual': [nistProfile],
  'perfil-alvo': [nistProfile],
  roadmap: [nistPlan],
  'gestao-fornecedores': [risk('R-08', 'Fornecedores e terceiros'), audit('AUD-09', 'Fornecedores'), policy('PSI-11', 'Segurança de Fornecedores')],
  gmud: [policy('PSI-18', 'Gestão de Mudanças')],
  cmdb: [audit('AUD-02', 'Inventário de ativos')],
  'nist-govern': [nist('GV-01', 'Política de segurança')],
  'nist-identify': [nist('ID-01', 'Inventário de ativos')],
  'nist-protect': [nist('PR-01', 'Gestão de acessos e MFA')],
  'nist-detect': [nist('DE-01', 'Monitoramento de eventos')],
  'nist-respond': [nist('RS-01', 'Gestão de incidentes')],
  'nist-recover': [nist('RC-01', 'Recuperação de serviços')],
  'nist-tier': [nistProfile],
  'evidencia-mudanca': [nist('PR-01', 'reavaliação com evidência simulada')],
  'aceitacao-risco': [acceptance, risk('R-02', 'risco Crítico, decisão da Alta Direção')],
  rastreabilidade: [traceability, soa],
});

// Exemplo de resposta nos projetos para cada pergunta de entrevista (MELHORIAS 4.5).
export const interviewExamples = Object.freeze({
  'INT-01': [traceability],
  'INT-02': [risk('R-07', 'ameaça, vulnerabilidade e risco na ficha'), risk('R-09', 'Engenharia social e phishing')],
  'INT-03': [risk('R-02', 'probabilidade × impacto na matriz 5×5'), acceptance],
  'INT-04': [risk('R-02', 'risco inerente e residual hipotético'), residual],
  'INT-05': [plans, acceptance],
  'INT-06': [checklist],
  'INT-07': [soa],
  'INT-08': [policy('PSI-13', 'Conformidade e Revisão da Política')],
  'INT-09': [psi, audit('AUD-01', 'PSI ainda em minuta')],
  'INT-10': [soa],
  'INT-11': [auditPlan, checklist, ['Relatório da auditoria', '#/audit?view=relatorio']],
  'INT-12': [audit('NC-01', 'Ausência de MFA')],
  'INT-13': [audit('NC-01', 'correção imediata e ação corretiva')],
  'INT-14': [nistProfile],
  'INT-15': [nistProfile, nistPlan],
  'INT-16': [critical, risk('R-05', 'Indisponibilidade de serviços')],
  'INT-17': [policy('PSI-10', 'Backups, Continuidade e Recuperação'), audit('AUD-12', 'Recuperação de TIC')],
  'INT-18': [indicators, ['Dashboard geral', '#/dashboard']],
  'INT-19': [risk('R-04', 'Vazamento acidental de dados pessoais'), policy('PSI-12', 'Gestão de Incidentes'), nist('RS-01', 'Gestão de incidentes')],
  'INT-20': [traceability, ['Dashboard geral', '#/dashboard']],
});

// Ordem de estudo sugerida por projeto (MELHORIAS 4.6).
export const projectStudy = Object.freeze({
  matriz: { label: 'Projeto 1 · Matriz de Riscos', concepts: ['risco', 'ativo', 'ameaca', 'vulnerabilidade', 'probabilidade', 'impacto', 'matriz-5x5',
    'risco-inerente', 'risco-residual', 'tratamento', 'aceitacao-risco', 'plano-tratamento', 'responsavel-risco', 'controles', 'bia', 'rto', 'rpo', 'iso-27005', 'kri'] },
  policy: { label: 'Projeto 2 · Política de Segurança da Informação', concepts: ['psi', 'politica-norma-procedimento', 'governanca', 'gestao-acessos',
    'menor-privilegio', 'segregacao-funcoes', 'mfa', 'offboarding', 'lgpd', 'backup', 'gestao-fornecedores', 'gmud', 'kpi', 'kri', 'sgsi'] },
  audit: { label: 'Projeto 3 · Auditoria ISO 27001', concepts: ['iso-27001', 'anexo-a', 'planejamento-auditoria', 'auditoria-escopo', 'auditoria-criterios',
    'amostragem', 'checklist', 'auditoria-evidencias', 'constatacao', 'nao-conformidade', 'correcao', 'acao-corretiva', 'causa-raiz',
    'verificacao-eficacia', 'soa', 'rastreabilidade', 'iso-27002'] },
  nist: { label: 'Projeto 4 · Avaliação NIST CSF 2.0', concepts: ['nist-csf', 'nist-govern', 'nist-identify', 'nist-protect', 'nist-detect',
    'nist-respond', 'nist-recover', 'perfil-atual', 'perfil-alvo', 'gap-analysis', 'roadmap', 'nist-tier', 'evidencia-mudanca', 'melhoria-continua', 'cmdb'] },
});

const routeProjects = { matriz: 'matriz', risk: 'matriz', risks: 'matriz', plans: 'matriz', policy: 'policy', audit: 'audit', nist: 'nist' };
export const projectOfRoute = name => routeProjects[name] ?? null;

// Próximo conceito do projeto aberto por último: o primeiro ainda não estudado (no modo Público, o primeiro da lista).
export function nextConcept(glossary = [], project = null) {
  const key = projectStudy[project] ? project : 'matriz';
  const byId = new Map(glossary.map(item => [item.id, item]));
  const concepts = projectStudy[key].concepts.map(id => byId.get(id)).filter(Boolean);
  const studied = concepts.filter(item => item.studied === true).length;
  return { project: key, label: projectStudy[key].label, recent: Boolean(projectStudy[project]), concept: concepts.find(item => item.studied !== true) ?? null,
    studied, total: concepts.length };
}
