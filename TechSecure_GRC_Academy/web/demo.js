// Modo Público: site estático produzido com npm run build:public. O index.html declara o modo e o
// endereço do JSON de dados numa meta tag (a CSP não permite script inline).
const modeMeta = globalThis.document?.querySelector?.('meta[name="techsecure-mode"]');
export const publicMode = modeMeta?.content === 'public' && Boolean(modeMeta.dataset?.state);
export const demoMode = publicMode || /^\/demo\/?$/.test(globalThis.location?.pathname ?? '');
// Fonte única dos dados somente leitura: o JSON estático no modo Público e a rota do servidor em /demo.
export const stateUrl = publicMode ? modeMeta.dataset.state : '/demo/api/state';
// Conteúdo do tour e da Aula guiada: arquivo próprio, lido só quando um dos dois é aberto.
export const tourContentUrl = publicMode ? modeMeta.dataset.tourContent : '/demo/api/tour-content';
// Dados da página Início vindos do HTML: título, autor e descrição das meta tags; links e currículo da meta
// "techsecure-site" gravada pelo build (site.config.json). Na demonstração do servidor os links ficam vazios.
const metaContent = selector => globalThis.document?.querySelector?.(selector)?.getAttribute?.('content') ?? '';
const siteMeta = globalThis.document?.querySelector?.('meta[name="techsecure-site"]');
export const siteInfo = Object.freeze({
  siteTitle: siteMeta?.getAttribute?.('content') ?? '',
  publicName: metaContent('meta[name="author"]'),
  tagline: metaContent('meta[name="techsecure-tagline"]'),
  description: metaContent('meta[name="description"]'),
  githubUrl: siteMeta?.dataset?.github ?? '',
  linkedinUrl: siteMeta?.dataset?.linkedin ?? '',
  resume: siteMeta?.dataset?.resume ?? '',
});
// Início é a página de entrada do site público e da demonstração.
export const demoHome = '#/inicio';
const demoRoutes = new Set(['inicio', 'portfolio', 'dashboard', 'matriz', 'risks', 'risk', 'plans', 'policy', 'audit', 'nist', 'registros', 'reports', 'estudos']);
export const isDemoRoute = name => demoRoutes.has(name);

const demoActions = new Set([
  'theme', 'mobile', 'collapse-nav', 'reload', 'close', 'skip-content',
  'open-export', 'preview-report', 'download-dashboard-chart', 'download-excel', 'export-csv', 'toggle-about',
  'view-policy-version', 'compare-policy-versions', 'policy-history', 'trace-risk', 'presentation-open', 'head-more', 'tab',
]);
export const isDemoAction = action => demoActions.has(action) || action.startsWith('tour-');
export const isDemoForm = form => ['export-file', 'nist-filters', 'study-filters'].includes(form);

export function demoContent(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const node of template.content.querySelectorAll('[data-action]')) {
    if (!isDemoAction(node.dataset.action)) node.remove();
  }
  for (const form of template.content.querySelectorAll('form[data-form]')) {
    if (!isDemoForm(form.dataset.form)) form.remove();
  }
  for (const link of template.content.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if ((href.startsWith('#/') && !isDemoRoute(href.slice(2).split(/[/?]/)[0])) || href.startsWith('/api/') ||
      (publicMode && href.startsWith('/'))) link.remove();
  }
  return template.content;
}
