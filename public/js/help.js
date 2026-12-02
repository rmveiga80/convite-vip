// Central de Ajuda: ícone contextual, painel lateral, busca com sugestões, tours guiados, assistente e editor.
(function () {
  var body = document.body, csrf = body.dataset.csrf || '';
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function postForm(url, data) {
    var p = new URLSearchParams(data); p.set('_csrf', csrf);
    return fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: p.toString() }).then(function (r) { return r.json(); });
  }

  // --- Ícone "?" ao lado do título + painel lateral ---------------------------
  var panel = document.getElementById('help-panel'), key = body.dataset.helpKey;
  var h1 = document.querySelector('.pagehead h1');
  if (panel && key && h1 && key !== 'ajuda') {
    var btn = el('button', 'help-btn', '?'); btn.type = 'button'; btn.title = 'Ajuda desta tela'; btn.setAttribute('aria-label', 'Ajuda desta tela');
    h1.appendChild(btn);
    btn.addEventListener('click', openPanel);
  }
  function openPanel() {
    panel.hidden = false; body.classList.add('help-open');
    document.getElementById('help-panel-title').textContent = 'Ajuda desta tela';
    document.getElementById('help-panel-body').innerHTML = '<p class="muted">Carregando...</p>';
    document.getElementById('help-panel-foot').innerHTML = '';
    fetch('/admin/ajuda/api/tela/' + encodeURIComponent(key)).then(function (r) { return r.json(); }).then(function (d) {
      var foot = document.getElementById('help-panel-foot');
      if (!d.found) {
        document.getElementById('help-panel-body').innerHTML = '<p>Esta tela ainda não tem um artigo vinculado.</p>';
        foot.innerHTML = '<a class="btn btn--sm" href="' + d.searchUrl + '">Buscar na Central</a>';
        return;
      }
      document.getElementById('help-panel-title').textContent = d.title;
      document.getElementById('help-panel-body').innerHTML = (d.summary ? '<p class="help-summary">' + escapeHtml(d.summary) + '</p>' : '') + d.html;
      foot.innerHTML = '<a class="btn btn--sm" href="' + d.url + '">Ver na Central</a> ' + (d.tour ? '<button type="button" class="btn btn--sm btn--ghost" data-tour-start="' + d.slug + '">Iniciar tour</button>' : '');
    }).catch(function () { document.getElementById('help-panel-body').innerHTML = '<p>Não foi possível carregar a ajuda.</p>'; });
  }
  function closePanel() { if (panel) { panel.hidden = true; body.classList.remove('help-open'); } }
  var closeBtn = document.getElementById('help-panel-close'); if (closeBtn) closeBtn.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePanel(); closeAssist(); tourStop(); } });
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // --- Busca com sugestões ---------------------------------------------------------
  var ta = document.querySelector('[data-help-typeahead]');
  if (ta) {
    var box = ta.parentNode.querySelector('.helpbar__suggest'), timer = null;
    ta.addEventListener('input', function () {
      clearTimeout(timer);
      var v = ta.value.trim();
      if (v.length < 2) { box.hidden = true; return; }
      timer = setTimeout(function () {
        fetch('/admin/ajuda/api/busca?q=' + encodeURIComponent(v)).then(function (r) { return r.json(); }).then(function (list) {
          if (!list.length) { box.hidden = true; return; }
          box.innerHTML = list.map(function (a) { return '<a href="' + a.url + '">' + escapeHtml(a.title) + (a.category ? ' <small>' + escapeHtml(a.category) + '</small>' : '') + '</a>'; }).join('');
          box.hidden = false;
        });
      }, 180);
    });
    document.addEventListener('click', function (e) { if (!ta.parentNode.contains(e.target)) box.hidden = true; });
  }

  // --- Tours guiados -------------------------------------------------------------
  var tour = null, step = 0, mask = document.getElementById('tour-mask'), tbox = document.getElementById('tour-box');
  function tourKey(slug) { return 'help.tour.' + slug; }
  function tourStart(slug, from) {
    fetch('/admin/ajuda/api/tour/' + encodeURIComponent(slug)).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.tour) return;
      var page = d.tour.page || '';
      if (page && location.pathname.replace(/\/$/, '') !== page.replace(/\/$/, '')) {
        try { sessionStorage.setItem('help.tour.pending', slug); } catch (e) {}
        location.href = page; return;
      }
      tour = d; step = from || 0; showStep();
    });
  }
  function showStep() {
    if (!tour) return;
    var steps = tour.tour.steps, s = steps[step];
    if (!s) return tourFinish();
    var target = document.querySelector(s.selector);
    if (!target) { step += 1; if (step >= steps.length) return tourFinish(); return showStep(); }
    mask.hidden = false; tbox.hidden = false;
    document.querySelectorAll('.tour-target').forEach(function (x) { x.classList.remove('tour-target'); });
    target.classList.add('tour-target');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('tour-step').textContent = (step + 1) + ' de ' + steps.length + ' · ' + tour.title;
    document.getElementById('tour-title').textContent = s.title || '';
    document.getElementById('tour-text').textContent = s.text || '';
    document.getElementById('tour-prev').disabled = step === 0;
    document.getElementById('tour-next').textContent = step === steps.length - 1 ? 'Concluir' : 'Próximo';
    setTimeout(function () { positionBox(target); }, 250);
  }
  function positionBox(target) {
    var r = target.getBoundingClientRect(), bw = tbox.offsetWidth, bh = tbox.offsetHeight, pad = 12;
    var top = r.bottom + pad, left = Math.min(Math.max(pad, r.left), window.innerWidth - bw - pad);
    if (top + bh > window.innerHeight - pad) top = Math.max(pad, r.top - bh - pad);
    if (top + bh > window.innerHeight - pad) top = Math.max(pad, (window.innerHeight - bh) / 2);
    tbox.style.top = top + 'px'; tbox.style.left = left + 'px';
  }
  function tourFinish() { try { localStorage.setItem(tourKey(tour.slug), 'done'); } catch (e) {} tourStop(); }
  function tourStop() { if (!tour) return; tour = null; mask.hidden = true; tbox.hidden = true; document.querySelectorAll('.tour-target').forEach(function (x) { x.classList.remove('tour-target'); }); }
  if (tbox) {
    document.getElementById('tour-next').addEventListener('click', function () { step += 1; showStep(); });
    document.getElementById('tour-prev').addEventListener('click', function () { step = Math.max(0, step - 1); showStep(); });
    document.getElementById('tour-skip').addEventListener('click', tourStop);
    mask.addEventListener('click', tourStop);
    window.addEventListener('resize', function () { var t = document.querySelector('.tour-target'); if (t && tour) positionBox(t); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tour-start]');
    if (b) { e.preventDefault(); closePanel(); tourStart(b.getAttribute('data-tour-start')); }
  });
  try {
    var pending = sessionStorage.getItem('help.tour.pending');
    if (pending) { sessionStorage.removeItem('help.tour.pending'); setTimeout(function () { tourStart(pending); }, 300); }
  } catch (e) {}

  // --- Assistente (página e widget flutuante) ---------------------------------------
  function bindAssist(form, log) {
    if (!form || !log) return;
    var history = [];
    function add(cls, html) { var m = el('div', 'assist__msg ' + cls, html); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
    function ask(qText) {
      add('assist__msg--user', '<p>' + escapeHtml(qText) + '</p>');
      var wait = add('assist__msg--bot', '<p class="muted">Procurando na documentação...</p>');
      postForm('/admin/ajuda/assistente', { q: qText, history: JSON.stringify(history.slice(-6)) }).then(function (d) {
        if (d.error) { wait.innerHTML = '<p>' + escapeHtml(d.error) + '</p>'; return; }
        var extra = '';
        if (d.articles && d.articles.length) {
          var a = d.articles[0];
          extra = '<div class="assist__actions">' + (a.screenPath ? '<a class="btn btn--sm" href="' + a.screenPath + '">Ir para a tela' + (a.screenLabel ? ': ' + escapeHtml(a.screenLabel) : '') + '</a> ' : '') + (a.hasTour ? '<button type="button" class="btn btn--sm btn--ghost" data-tour-start="' + a.slug + '">Iniciar tour</button> ' : '') + '<a class="link" href="' + a.url + '">Abrir artigo</a></div>';
        }
        wait.innerHTML = d.html + extra;
        history.push({ role: 'user', content: qText }, { role: 'assistant', content: wait.textContent.slice(0, 1500) });
        log.scrollTop = log.scrollHeight;
      }).catch(function () { wait.innerHTML = '<p>Não foi possível consultar o assistente.</p>'; });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); var inp = form.querySelector('[name=q]'); var v = inp.value.trim(); if (!v) return; inp.value = ''; ask(v); });
    var fromUrl = new URLSearchParams(location.search).get('q');
    if (fromUrl && form.id === 'assist-form') ask(fromUrl);
  }
  bindAssist(document.getElementById('assist-form'), document.getElementById('assist-log'));
  var fab = document.getElementById('assist-fab'), abox = document.getElementById('assist-box');
  function closeAssist() { if (abox) abox.hidden = true; }
  if (fab && abox) {
    if (document.getElementById('assist-form')) fab.hidden = true; // na página do assistente o widget é redundante
    fab.addEventListener('click', function () { abox.hidden = !abox.hidden; if (!abox.hidden) abox.querySelector('[name=q]').focus(); });
    document.getElementById('assist-close').addEventListener('click', closeAssist);
    bindAssist(document.getElementById('assist-widget-form'), document.getElementById('assist-widget-log'));
  }

  // --- Editor de artigos (admin) ----------------------------------------------------
  var editor = document.getElementById('help-editor');
  if (editor) {
    var area = document.getElementById('help-body'), status = document.getElementById('help-editor-status');
    function insert(text) {
      var s = area.selectionStart, e = area.selectionEnd, before = area.value.slice(0, s), after = area.value.slice(e), sel = area.value.slice(s, e);
      if (sel && text.indexOf('texto') >= 0) text = text.replace('texto', sel);
      var nl = before && !/\n$/.test(before) && /^(#|-|1\.|\||!video)/.test(text) ? '\n\n' : '';
      area.value = before + nl + text + after; area.focus(); area.selectionStart = area.selectionEnd = (before + nl + text).length;
    }
    editor.querySelectorAll('[data-md]').forEach(function (b) { b.addEventListener('click', function () { insert(b.getAttribute('data-md').replace(/&#10;/g, '\n')); }); });
    var file = document.getElementById('help-image');
    if (file) file.addEventListener('change', function () {
      var f = file.files[0]; if (!f) return;
      if (f.size > 400 * 1024) { status.textContent = 'Imagem acima de 400 KB.'; file.value = ''; return; }
      var r = new FileReader();
      r.onload = function () {
        status.textContent = 'Enviando imagem...';
        postForm('/admin/ajuda/gerenciar/imagem', { data: r.result, name: f.name.replace(/\.[a-z0-9]+$/i, '') }).then(function (d) {
          if (d.error) { status.textContent = d.error; return; }
          insert(d.markdown); status.textContent = 'Imagem inserida.';
        }).catch(function () { status.textContent = 'Falha ao enviar a imagem.'; });
        file.value = '';
      };
      r.readAsDataURL(f);
    });
    var pv = document.getElementById('help-preview'), pvBtn = document.getElementById('help-preview-btn');
    if (pvBtn) pvBtn.addEventListener('click', function () {
      // Pré-visualização simples (sem servidor): converte um subconjunto de Markdown para HTML.
      var md = area.value;
      var html = escapeHtml(md)
        .replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>')
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%">')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
        .replace(/^(?:- .*(?:\n|$))+/gm, function (m) { return '<ul>' + m.trim().split('\n').map(function (l) { return '<li>' + l.replace(/^- /, '') + '</li>'; }).join('') + '</ul>'; })
        .replace(/^(?:\d+\. .*(?:\n|$))+/gm, function (m) { return '<ol>' + m.trim().split('\n').map(function (l) { return '<li>' + l.replace(/^\d+\. /, '') + '</li>'; }).join('') + '</ol>'; })
        .replace(/\n{2,}/g, '</p><p>');
      pv.innerHTML = '<p>' + html + '</p>'; pv.hidden = !pv.hidden;
      pvBtn.textContent = pv.hidden ? 'pré-visualizar' : 'ocultar prévia';
    });
  }
})();
