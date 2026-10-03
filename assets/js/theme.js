/* =========================================================
   Luminary — theme.js
   Helpers partilhados: showAlert() (popup personalizado,
   substitui confirm()/alert()) e leitura do tema ativo.
   O tema em si já é aplicado por um pequeno script inline
   no <head> de cada página (evita flash de tema errado).
   ========================================================= */

window.Luminary = window.Luminary || {};

(function () {
  var ICONS = {
    success: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M8 12l3 3 5-6"></path></svg>',
    error: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
    warning: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
    info: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
  };

  /**
   * showAlert({ type, title, message, confirmText, cancelText, onConfirm, onCancel })
   * Popup próprio do Luminary — substitui window.alert() e window.confirm().
   * Sem cancelText/onCancel definidos, funciona como um alert() simples.
   * Com eles, funciona como um confirm() (dois botões).
   */
  window.Luminary.showAlert = function (opts) {
    opts = opts || {};
    var type = opts.type || 'info';
    var overlay = document.createElement('div');
    overlay.className = 'alert-overlay';
    overlay.innerHTML =
      '<div class="alert-card">' +
        '<div class="alert-icon ' + type + '">' + ICONS[type] + '</div>' +
        '<div class="alert-title"></div>' +
        '<div class="alert-msg"></div>' +
        '<div class="alert-actions">' +
          (opts.cancelText ? '<button class="alert-btn ghost" data-act="cancel"></button>' : '') +
          '<button class="alert-btn primary" data-act="confirm"></button>' +
        '</div>' +
      '</div>';
    overlay.querySelector('.alert-title').textContent = opts.title || '';
    /* innerHTML aqui é intencional: as mensagens vêm sempre de texto nosso
       (nunca de input do utilizador), para permitir <strong>/<br> nas mensagens */
    overlay.querySelector('.alert-msg').innerHTML = opts.message || '';
    overlay.querySelector('[data-act="confirm"]').textContent = opts.confirmText || 'OK';
    if (opts.cancelText) overlay.querySelector('[data-act="cancel"]').textContent = opts.cancelText;

    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('open'); });

    function close(confirmed) {
      overlay.classList.remove('open');
      setTimeout(function () { overlay.remove(); }, 320);
      if (confirmed && typeof opts.onConfirm === 'function') opts.onConfirm();
      if (!confirmed && typeof opts.onCancel === 'function') opts.onCancel();
    }
    overlay.querySelector('[data-act="confirm"]').addEventListener('click', function () { close(true); });
    var cancelBtn = overlay.querySelector('[data-act="cancel"]');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { close(false); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(false); });
  };

  /* garante que o tema aplicado bate com a config guardada,
     mesmo que o pequeno script inline do <head> tenha falhado por algum motivo */
  window.Luminary.reapplyTheme = function () {
    var cfg = { allowUserChoice: true, defaultTheme: 'white' };
    try {
      var saved = JSON.parse(localStorage.getItem('luminary-admin-config'));
      if (saved) cfg = saved;
    } catch (e) {}
    var theme = cfg.defaultTheme;
    if (cfg.allowUserChoice) {
      try { theme = localStorage.getItem('luminary-theme') || cfg.defaultTheme; } catch (e) {}
    }
    document.documentElement.setAttribute('data-theme', theme);
  };
  window.Luminary.reapplyTheme();
})();
