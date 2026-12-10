// Página "Início" do modo Público: apresentação do portfólio, atalhos (aula guiada, tour, projetos e currículo),
// links profissionais do site.config.json, postura de risco e os quatro projetos. Tudo vem do dataset carregado.
import { projectResults } from './project-about.js';
import { riskRelationGroups } from './risk-relations.js';
import { conformityText, plural } from './text-format.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const defaults = {
  siteTitle: 'Meu Portfólio GRC · TechSecure',
  description: 'Portfólio educacional de GRC com quatro projetos simulados na empresa fictícia TechSecure: matriz de riscos, política de segurança da informação, auditoria interna ISO/IEC 27001 e avaliação NIST CSF 2.0.',
};
// Só endereços https dos próprios perfis; qualquer outro valor fica oculto.
const profileUrl = (value, host) => {
  try {
    const url = new URL(String(value ?? ''));
    return url.protocol === 'https:' && (url.hostname === host || url.hostname === 'www.' + host) ? url.href : '';
  } catch { return ''; }
};
const resumeHref = value => typeof value === 'string' && /^downloads\/[\w.-]+\.pdf$/.test(value) ? value : '';

function connections(state) {
  const groups = Object.fromEntries(riskRelationGroups(state, 'R-02').map(({ type, items }) => [type, items]));
  const first = type => groups[type]?.[0];
  const risk = (state.risks ?? []).find(item => item.id === 'R-02');
  const steps = [
    ['Risco', 'Projeto 1', '#/matriz', risk ? `${risk.id} · ${risk.name}` : ''],
    ['Política', 'Projeto 2', '#/policy', first('policy') ? `${first('policy').id} · ${first('policy').title}` : ''],
    ['Auditoria', 'Projeto 3', '#/audit', first('audit') ? `${first('audit').id} · ${first('audit').title}` + (first('finding') ? ` (${first('finding').id})` : '') : ''],
    ['Plano de evolução', 'Projeto 4', '#/nist?view=plano', first('nist') ? `${first('nist').id} · ${first('nist').title}` : ''],
  ];
  return `<section class="card spaced home-chain" aria-labelledby="home-chain-title"><div class="card-head"><div>
    <h2 id="home-chain-title">Como os projetos se conectam</h2>
    <p>Um risco identificado vira diretriz na política, é verificado na auditoria e entra no plano de evolução.${risk ? ' Exemplo com o ' + escape(risk.id) + ':' : ''}</p></div></div>
    <ol class="home-chain-steps">${steps.map(([label, project, href, example]) => `<li><a href="${href}">
      <span class="eyebrow">${project}</span><strong>${label}</strong>${example ? `<span class="muted text-sm">${escape(example)}</span>` : ''}</a></li>`).join('')}</ol></section>`;
}

function posture(state) {
  const { risks, audit, nist } = projectResults(state);
  const cards = [
    ['Riscos avaliados', String(risks.assessed), risks.levels.join(' · '), '#/matriz'],
    risks.top ? ['Maior risco', `${risks.top.level.score}/25`, `${risks.top.risk.id} · ${risks.top.level.label}`, '#/risk/' + encodeURIComponent(risks.top.risk.id)] : null,
    audit ? ['Conformidade na auditoria', audit.rate, conformityText(audit.conforming, audit.evaluated), '#/audit'] : null,
    nist ? ['Maturidade NIST CSF 2.0', nist.current, `perfil-alvo ${nist.target} · lacuna ${nist.gap}`, '#/nist'] : null,
  ].filter(Boolean);
  return `<section aria-labelledby="home-posture-title"><h2 id="home-posture-title" class="home-section-title">Postura de risco da TechSecure</h2>
    <div class="stats home-stats">${cards.map(([label, value, detail, href]) => `<div class="card stat"><p class="stat-label">${label}</p>
    <a class="stat-value stat-value-link" href="${href}">${escape(value)}</a><p class="stat-detail">${escape(detail)}</p></div>`).join('')}</div></section>`;
}

function projects(state) {
  const { risks, policy, audit, nist } = projectResults(state);
  const items = [
    ['Projeto 1', 'Matriz de Riscos', '#/matriz', 'Cenários de risco avaliados por probabilidade e impacto, com um plano de tratamento para cada um.',
      risks.top ? `${plural(risks.assessed, 'risco avaliado', 'riscos avaliados')}; o maior é o ${risks.top.risk.id}, com ${risks.top.level.score}/25.` : plural(risks.assessed, 'risco avaliado', 'riscos avaliados') + '.'],
    ['Projeto 2', 'Política de Segurança da Informação', '#/policy', 'Minuta de política que transforma os riscos e os controles do Anexo A em diretrizes e responsabilidades.',
      `${plural(policy.sections, 'seção', 'seções')} ligadas a ${plural(policy.risks, 'risco', 'riscos')} e ${plural(policy.controls, 'controle ISO', 'controles ISO')}.`],
    ['Projeto 3', 'Auditoria ISO 27001', '#/audit', 'Auditoria interna simulada que confronta critérios e evidências e propõe ações corretivas.',
      audit ? `${audit.rate} de conformidade na amostra; ${plural(audit.nonconformities, 'não conformidade formal', 'não conformidades formais')}.` : 'Checklist de critérios do Anexo A.'],
    ['Projeto 4', 'Avaliação NIST CSF 2.0', '#/nist', 'Comparação entre o perfil atual e o perfil-alvo, com um plano de melhorias de 90 dias.',
      nist ? `Perfil atual ${nist.current} e alvo ${nist.target}; ${plural(nist.actions, 'ação', 'ações')} no plano.` : 'Perfil atual e perfil-alvo por função.'],
  ];
  return `<section class="spaced" aria-labelledby="home-projects-title"><h2 id="home-projects-title" class="home-section-title">Os quatro projetos</h2>
    <div class="home-projects">${items.map(([number, title, href, sentence, result]) => `<article class="card home-project">
      <span class="eyebrow">${number}</span><h3><a class="link" href="${href}">${title}</a></h3><p>${sentence}</p>
      <p class="home-project-result"><strong>Resultado-chave:</strong> ${escape(result)}</p>
      <a class="btn small" href="${href}">Abrir projeto</a></article>`).join('')}</div></section>`;
}

// Subtítulo da Início: o nome e a mesma frase de posicionamento do Portfólio (tagline do site.config.json).
// Sem frase configurada, fica a descrição genérica, com o nome ao lado.
export function homeTagline(site = {}) {
  if (site.tagline) return [site.publicName, site.tagline].filter(Boolean).join(' · ');
  return 'Governança, riscos e conformidade aplicados a uma empresa fictícia' + (site.publicName ? ' · ' + site.publicName : '');
}

export function renderHome(state, { site = {} } = {}) {
  const title = site.siteTitle || defaults.siteTitle;
  const lessonMinutes = (state.guidedLesson ?? state.guidedLessonChapters ?? []).reduce((sum, chapter) => sum + (Number(chapter.minutes) || 0), 0);
  const quick = Boolean(state.tourCopy && state.tourQuickStepIds?.length);
  const linkedin = profileUrl(site.linkedinUrl, 'linkedin.com');
  const github = profileUrl(site.githubUrl, 'github.com');
  const resume = resumeHref(site.resume);
  const actions = [
    lessonMinutes ? `<button type="button" class="btn primary" data-action="tour-lesson">Fazer a aula guiada · ${lessonMinutes} min</button>` : '',
    quick ? '<button type="button" class="btn" data-action="tour-quick">Tour de 2 minutos</button>' : '',
    '<a class="btn" href="#/portfolio">Ver os 4 projetos</a>',
    resume ? `<a class="btn" href="${escape(resume)}" download>Baixar currículo (PDF)</a>` : '',
  ].join('');
  const profiles = [[linkedin, 'LinkedIn'], [github, 'GitHub']].filter(([href]) => href)
    .map(([href, label]) => `<a class="link" href="${escape(href)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('');
  return `<div class="page-head home-head"><div><span class="eyebrow">PORTFÓLIO DE GRC · PROJETOS EDUCACIONAIS SIMULADOS</span>
    <h1>${escape(title)}</h1><p class="home-tagline">${escape(homeTagline(site))}</p></div></div>
    <section class="card home-intro"><div class="card-body"><p class="home-lead">${escape(site.description || defaults.description)}</p>
      <div class="row wrap home-actions">${actions}</div>
      ${profiles ? `<p class="row wrap home-profiles">${profiles}</p>` : ''}</div></section>
    <div class="spaced">${posture(state)}</div>
    ${projects(state)}
    ${connections(state)}`;
}
