// Tema da interface (MODERNIZAÇÃO 1.4), aplicado antes da primeira pintura: script clássico, sem dependências,
// carregado como primeiro elemento do <body>. Três modos: automático (segue o tema do sistema), claro e escuro.
// Sem escolha salva, vale o automático. Escolhas antigas ("light" e "dark") continuam valendo.
(function () {
  var key = 'techsecure-theme';
  var modes = ['auto', 'light', 'dark'];
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function mode() {
    try {
      var value = localStorage.getItem(key);
      return value === 'light' || value === 'dark' ? value : 'auto';
    } catch (error) {
      return 'auto';
    }
  }

  function apply() {
    var current = mode();
    var dark = current === 'dark' || (current === 'auto' && Boolean(media && media.matches));
    document.body.classList.toggle('theme-dark', dark);
    document.body.setAttribute('data-theme-mode', current);
    return dark;
  }

  function notify() {
    var event;
    try { event = new CustomEvent('techsecure-theme'); } catch (error) { return; }
    document.dispatchEvent(event);
  }

  function set(next) {
    try { localStorage.setItem(key, modes.indexOf(next) >= 0 ? next : 'auto'); } catch (error) { /* sem armazenamento: vale só nesta página */ }
    apply();
    notify();
  }

  // Ordem do botão: Automático → Claro → Escuro → Automático.
  function next() {
    return modes[(modes.indexOf(mode()) + 1) % modes.length];
  }

  function systemChanged() {
    if (mode() === 'auto') { apply(); notify(); }
  }
  if (media) {
    if (media.addEventListener) media.addEventListener('change', systemChanged);
    else if (media.addListener) media.addListener(systemChanged);
  }

  window.TechSecureTheme = { mode: mode, set: set, next: next, apply: apply };
  apply();
})();
