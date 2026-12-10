// Aviso de carregamento. Se o módulo principal não carregar (por exemplo, um arquivo novo que o servidor ainda não
// conhece porque foi aberto antes da atualização), a tela explica o que fazer em vez de ficar em "Carregando".
// Script clássico, sem dependências, carregado depois do app.js para poder observar o erro dele.
(function () {
  // A página tem um único módulo: o app.js (no site público, empacotado e com o hash no nome).
  var app = document.querySelector('script[type="module"]');
  var shown = false;
  function show() {
    var box = document.querySelector('#app .loading');
    if (shown || !box) return;
    shown = true;
    var staticSite = document.querySelector('meta[name="techsecure-mode"][content="public"]');
    var text = staticSite
      ? 'A página não terminou de carregar. Recarregue a página; se o problema continuar, limpe o cache do navegador.'
      : 'A página não terminou de carregar. Se o TechSecure acabou de ser atualizado, feche a janela do servidor, abra o Iniciar_TechSecure.bat de novo e recarregue esta página.';
    box.setAttribute('role', 'alert');
    box.classList.add('loading-failed');
    var message = box.querySelector('p') || box.appendChild(document.createElement('p'));
    message.textContent = text;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn primary';
    button.textContent = 'Recarregar a página';
    button.addEventListener('click', function () { location.reload(); });
    box.appendChild(button);
  }
  if (app) app.addEventListener('error', show);
  window.addEventListener('error', function (event) {
    if (event && event.target && event.target !== window && event.target !== app) return;
    show();
  }, true);
})();
