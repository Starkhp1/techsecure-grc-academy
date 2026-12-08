export const demoMode = /^\/demo\/?$/.test(globalThis.location?.pathname ?? '');
const demoRoutes = new Set(['portfolio', 'dashboard', 'matriz', 'risks', 'risk', 'plans', 'policy', 'audit', 'nist', 'registros', 'reports', 'estudos']);
export const isDemoRoute = name => demoRoutes.has(name);

const demoActions = new Set([
  'theme', 'mobile', 'collapse-nav', 'reload', 'close', 'skip-content',
  'open-export', 'preview-report', 'download-dashboard-chart', 'download-excel',
  'view-policy-version', 'compare-policy-versions',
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
    if ((href.startsWith('#/') && !isDemoRoute(href.slice(2).split(/[/?]/)[0])) || href.startsWith('/api/')) link.remove();
  }
  return template.content;
}
