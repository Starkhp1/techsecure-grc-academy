// Faixa "Sobre este projeto": o mesmo modelo nos quatro projetos (contexto, objetivo, o que foi feito,
// como ler a tela, resultados-chave, entregáveis e habilidades). Os textos são conteúdo de referência da
// simulação; os números vêm do estado carregado (banco no modo Privado, seed oficial no modo Público).
import { riskAssessment } from '../src/grc-calculations.mjs';
import { nistFunctionLabel } from './nist-labels.js';
import { conformityText, plural } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const decimal = value => Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Mesma ordem do resumo da matriz ("9 Altos, 1 Crítico").
const levelOrder = [['Baixo', 'Baixo', 'Baixos'], ['Moderado', 'Moderado', 'Moderados'], ['Alto', 'Alto', 'Altos'], ['Crítico', 'Crítico', 'Críticos']];

// Números de cada projeto, calculados das mesmas fontes que as telas usam.
export function projectResults(state) {
  const catalog = state.phase1?.catalog ?? {};
  const criteria = state.settings?.criteria;
  const risks = state.risks ?? [];
  const assessed = risks.map(risk => ({ risk, level: riskAssessment(risk, criteria) })).filter(item => item.level.score != null);
  const levels = levelOrder.map(([label, singular, pluralForm]) => {
    const count = assessed.filter(item => item.level.label === label).length;
    return count ? plural(count, singular, pluralForm) : '';
  }).filter(Boolean);
  const top = assessed.toSorted((a, b) => b.level.score - a.level.score || a.risk.id.localeCompare(b.risk.id))[0];
  const sections = catalog.policySections ?? [];
  // Mesmos vínculos que a tela da política mostra em cada seção.
  const links = state.phase1?.links ?? [];
  const policyIds = new Set(sections.map(section => section.id));
  const findings = catalog.auditFindings ?? [];
  const audit = state.phase1?.metrics?.audit;
  const nist = state.phase1?.metrics?.nist;
  return {
    risks: { total: risks.length, assessed: assessed.length, levels, top, plans: (state.plans ?? []).length },
    policy: {
      sections: sections.length,
      proposed: sections.filter(section => section.proposal).length,
      controlsInOriginal: new Set(links.filter(link => link.fromType === 'policy' && link.toType === 'control'
        && sections.some(section => section.id === link.fromId && !section.proposal)).map(link => link.toId)).size,
      risks: new Set(links.filter(link => link.fromType === 'risk' && link.toType === 'policy' && policyIds.has(link.toId)).map(link => link.fromId)).size,
      controls: new Set(links.filter(link => link.fromType === 'policy' && policyIds.has(link.fromId) && link.toType === 'control').map(link => link.toId)).size,
    },
    audit: audit ? {
      total: audit.total, evaluated: audit.evaluated, conforming: audit.conforming, rate: decimal(audit.rate) + '%',
      findings: findings.length, nonconformities: findings.filter(item => /^NC-/.test(item.id)).length,
      actions: (catalog.auditActions ?? []).length,
    } : null,
    nist: nist ? {
      current: decimal(nist.current), target: decimal(nist.target), gap: decimal(nist.gap),
      largestGap: nist.largestGap ? `${nist.largestGap} · ${nistFunctionLabel(nist.largestGap)}` : '',
      practices: (catalog.nistPractices ?? []).length, actions: (catalog.nistActions ?? []).length,
    } : null,
  };
}

// Linhas "Resultados-chave" de cada projeto: [valor em destaque, complemento].
export function keyResults(state, project) {
  const { risks, policy, audit, nist } = projectResults(state);
  const lines = {
    matriz: [
      [plural(risks.assessed, 'risco avaliado', 'riscos avaliados'), risks.levels.join(' · ')],
      risks.top ? [`${risks.top.risk.id} = ${risks.top.level.score}/25`, `maior nível da matriz (${risks.top.level.label})`] : null,
      [plural(risks.plans, 'plano de tratamento', 'planos de tratamento'), 'com estratégia, responsável e prazo'],
    ],
    policy: [
      [plural(policy.sections, 'seção', 'seções'), policy.proposed
        ? `na minuta da política (versão 0.9): ${policy.sections - policy.proposed} originais e ${plural(policy.proposed, 'proposta complementar', 'propostas complementares')}`
        : 'na minuta da política (versão 0.9)'],
      [`${policy.risks} de ${risks.total}`, 'riscos do Projeto 1 tratados por alguma seção'],
      [plural(policy.controls, 'controle', 'controles'), policy.proposed
        ? `do Anexo A da ISO/IEC 27001:2022 citados (${policy.controlsInOriginal} nas seções originais)`
        : 'do Anexo A da ISO/IEC 27001:2022 citados'],
    ],
    audit: audit ? [
      [audit.rate, `de conformidade na amostra (${conformityText(audit.conforming, audit.evaluated)})`],
      [plural(audit.findings, 'constatação', 'constatações'), plural(audit.nonconformities, 'não conformidade formal', 'não conformidades formais')],
      [plural(audit.actions, 'ação corretiva', 'ações corretivas'), 'com responsável e prazo'],
    ] : [],
    nist: nist ? [
      [`${nist.current} → ${nist.target}`, 'média do perfil atual e do perfil-alvo, na escala de 0 a 4'],
      [nist.gap, nist.largestGap ? `de lacuna média; a maior está em ${nist.largestGap}` : 'de lacuna média'],
      [plural(nist.actions, 'ação', 'ações'), 'no plano de melhorias de 90 dias'],
    ] : [],
  }[project] ?? [];
  return lines.filter(Boolean);
}

const projects = {
  matriz: {
    number: 1, kind: 'project1', chapter: 'matriz-de-riscos',
    context: 'A TechSecure é uma empresa fictícia de cerca de 250 funcionários. Uma auditoria interna simulada apontou situações como acessos sem MFA, backups sem teste de restauração e atualizações atrasadas.',
    objective: 'Identificar e avaliar os riscos corporativos e propor um tratamento para cada um.',
    done: 'Cenários analisados com ativo, ameaça, vulnerabilidade e consequência; nível calculado na matriz 5 × 5 (probabilidade × impacto); um plano de tratamento por risco.',
    reading: criteria => [
      'Linhas são a probabilidade e colunas o impacto, de 1 a 5; o número no canto de cada célula é o nível (probabilidade × impacto).',
      `As cores seguem o critério de classificação: Baixo até ${criteria?.low ?? 4}, Moderado até ${criteria?.moderate ?? 9}, Alto até ${criteria?.high ?? 16} e Crítico acima disso.`,
      'Um clique numa célula lista os riscos dela; os filtros recortam por processo, responsável, situação do plano e estratégia.',
      'Os modos Inerente, Residual e Comparar mostram o risco antes e depois do tratamento.',
      'A tabela abaixo da matriz traz cada risco com responsável, exercício e tratamento.',
    ],
    skills: ['Identificação de riscos', 'ISO/IEC 27005', 'Matriz 5 × 5', 'Plano de tratamento', 'Risco residual'],
  },
  policy: {
    number: 2, kind: 'policy', chapter: 'politica-de-seguranca',
    context: 'Os riscos do Projeto 1 mostraram a falta de diretrizes formais de segurança da informação na TechSecure.',
    objective: 'Transformar os riscos e os controles do Anexo A da ISO/IEC 27001 em diretrizes, responsabilidades e regras.',
    done: 'Minuta da Política de Segurança da Informação (versão 0.9) com seções ligadas aos riscos que tratam e aos controles ISO que atendem.',
    reading: () => [
      'O sumário à esquerda lista as seções da minuta; a busca filtra o texto por termo.',
      'Cada seção mostra os riscos e os controles ISO ligados a ela.',
      '"Expandir todas" abre o texto completo de todas as seções.',
      'O selo "Minuta educacional v0.9" indica que a política não passou por aprovação institucional.',
    ],
    skills: ['ISO/IEC 27001 · Anexo A', 'Redação de políticas', 'Rastreabilidade risco–controle', 'Governança de segurança'],
  },
  audit: {
    number: 3, kind: 'audit', chapter: 'auditoria-iso',
    context: 'Com a política em minuta, uma auditoria interna simulada verifica se os controles existem na prática, numa amostra de evidências hipotéticas.',
    objective: 'Comparar critérios e evidências, registrar constatações e propor ações corretivas.',
    done: 'Plano de auditoria, checklist de critérios do Anexo A, evidências, constatações e não conformidades, ações corretivas e relatório final.',
    reading: () => [
      'As abas seguem a ordem de uma auditoria: plano, checklist, evidências, constatações e NCs, ações corretivas e relatório.',
      'O checklist mostra cada critério com a referência do Anexo A, o resultado e o risco associado.',
      'A taxa de conformidade considera só os critérios avaliados; um critério "Não avaliado" fica fora da conta.',
      'Cada não conformidade gera uma ação corretiva com responsável e prazo.',
    ],
    skills: ['Auditoria interna', 'ISO/IEC 27001', 'Amostragem de evidências', 'Não conformidades', 'Ações corretivas'],
  },
  nist: {
    number: 4, kind: 'nist', chapter: 'nist',
    context: 'Os resultados dos projetos anteriores alimentam uma avaliação de maturidade com o NIST Cybersecurity Framework 2.0.',
    objective: 'Medir a diferença entre o perfil atual e o perfil-alvo e priorizar as melhorias.',
    done: 'Práticas avaliadas nas seis funções do CSF 2.0, médias por função, análise de lacunas e plano de melhorias de 90 dias.',
    reading: () => [
      'O gráfico compara o perfil atual e o perfil-alvo nas seis funções do CSF 2.0 (GV, ID, PR, DE, RS e RC), na escala didática de 0 a 4.',
      'A lacuna é a diferença entre o alvo e o atual; a maior lacuna indica onde começar.',
      'Cada prática traz a justificativa da nota e a evidência simulada.',
      'A aba "Plano de 90 dias" organiza as ações pela prioridade das lacunas.',
    ],
    skills: ['NIST CSF 2.0', 'Avaliação de maturidade', 'Análise de lacunas', 'Plano de melhorias'],
  },
};
export const aboutProjects = Object.freeze(Object.keys(projects));

// Aberta na primeira visita de cada projeto; depois, recolhida. A escolha feita na sessão é mantida.
const storageKey = 'techsecure-sobre-projeto-v1';
const openState = new Map();
function seenProjects() {
  try { return new Set(JSON.parse(globalThis.localStorage?.getItem(storageKey) ?? '[]')); } catch { return new Set(); }
}
function markSeen(project) {
  try { globalThis.localStorage?.setItem(storageKey, JSON.stringify([...seenProjects().add(project)])); } catch { /* armazenamento indisponível */ }
}
export function aboutOpen(project) {
  if (!openState.has(project)) {
    const first = !seenProjects().has(project);
    openState.set(project, first);
    if (first) markSeen(project);
  }
  return openState.get(project);
}
export function setAboutOpen(project, open) {
  if (projects[project]) openState.set(project, Boolean(open));
}

// Recolhida, a faixa é só o botão "Sobre este projeto" nas ações do cabeçalho (não ocupa espaço da tela);
// aberta, é um cartão logo abaixo do cabeçalho. Devolve as duas partes para cada tela posicionar.
export function renderProjectAbout(state, project, { deliverables = '', guided = false } = {}) {
  const item = projects[project];
  if (!item) return { toggle: '', panel: '' };
  const open = !guided && aboutOpen(project);
  const id = `sobre-${project}`;
  const toggleButton = (label, style = '') => `<button type="button" class="btn${style}" data-action="toggle-about" data-project="${project}"
    aria-controls="${id}" aria-expanded="${open}">${label}</button>`;
  const chapter = (state.guidedLesson ?? state.guidedLessonChapters ?? []).some(entry => entry.id === item.chapter);
  const understand = chapter
    ? `<button type="button" class="btn small" data-action="tour-chapter" data-chapter="${escape(item.chapter)}">Entender esta tela</button>`
    : '<a class="btn small" href="#/estudos">Entender esta tela</a>';
  const results = keyResults(state, project);
  const block = (title, body) => `<div class="project-about-block"><h3>${title}</h3>${body}</div>`;
  const panel = `<section class="card project-about" id="${id}" data-project-about="${project}" aria-labelledby="${id}-titulo"${open ? '' : ' hidden'}>
    <div class="card-head"><div><h2 id="${id}-titulo">Sobre este projeto</h2><p>Projeto ${item.number} · contexto, resultados e entregáveis</p></div>
      <div class="row wrap">${understand}${toggleButton('Recolher', ' small')}</div></div>
    <div class="project-about-body">
      <div class="project-about-grid">
        ${block('Contexto', `<p>${escape(item.context)}</p>`)}
        ${block('Objetivo', `<p>${escape(item.objective)}</p>`)}
        ${block('O que foi feito', `<p>${escape(item.done)}</p>`)}
      </div>
      <div class="project-about-grid">
        ${block('Como ler esta tela', `<ol>${item.reading(state.settings?.criteria).map(line => `<li>${escape(line)}</li>`).join('')}</ol>`)}
        ${block('Resultados-chave', results.length ? `<ul class="project-about-results">${results.map(([value, detail]) =>
          `<li><strong>${escape(value)}</strong> <span>${escape(detail)}</span></li>`).join('')}</ul>` : '<p class="muted">Os resultados aparecem quando o projeto tem registros avaliados.</p>')}
        ${block('Entregáveis', deliverables ? `<div class="row wrap">${deliverables}</div>` : '<p class="muted">Os arquivos do projeto ficam no menu Exportar.</p>')}
      </div>
      ${block('Habilidades demonstradas', `<ul class="project-about-skills">${item.skills.map(skill => `<li>${escape(skill)}</li>`).join('')}</ul>`)}
    </div></section>`;
  return { toggle: toggleButton('Sobre este projeto'), panel };
}

export const aboutKind = project => projects[project]?.kind;
