// Painel: confirmações e auto-envio de filtros/selects
document.addEventListener('submit', function (e) {
  var f = e.target;
  if (f.dataset && f.dataset.confirm && !window.confirm(f.dataset.confirm)) e.preventDefault();
});
document.querySelectorAll('[data-autosubmit]').forEach(function (el) {
  el.addEventListener('change', function () { el.form && el.form.requestSubmit ? el.form.requestSubmit() : el.form.submit(); });
});

// Marca: sincroniza seletor de cor com o campo hex, amostras e converte o logotipo em data URL
(function () {
  var form = document.getElementById('brand-form');
  if (!form) return;
  function paint() {
    form.querySelectorAll('.palette-preview .sw').forEach(function (sw) {
      var inp = form.querySelector('[data-hex="' + sw.dataset.k + '"]'); if (inp) sw.style.background = inp.value;
    });
  }
  form.querySelectorAll('[data-sync]').forEach(function (picker) {
    var hex = form.querySelector('[data-hex="' + picker.dataset.sync + '"]');
    picker.addEventListener('input', function () { hex.value = picker.value.toUpperCase(); paint(); });
    hex.addEventListener('input', function () { if (/^#[0-9A-Fa-f]{6}$/.test(hex.value)) { picker.value = hex.value; paint(); } });
  });
  paint();
  var file = document.getElementById('logo-file'), data = document.getElementById('logo-data'), prev = document.getElementById('logo-preview');
  file.addEventListener('change', function () {
    var f = file.files[0]; if (!f) return;
    if (f.size > 400 * 1024) { alert('Logotipo acima de 400 KB. Reduza a imagem.'); file.value = ''; return; }
    var r = new FileReader(); r.onload = function () { data.value = r.result; prev.src = r.result; }; r.readAsDataURL(f);
  });
})();

// Usuários: campo de empresa só para operador/leitura; nova empresa habilita o nome
(function () {
  var form = document.getElementById('user-form');
  if (!form) return;
  var role = document.getElementById('user-role'), box = document.getElementById('user-company');
  var sel = document.getElementById('user-company-id'), nw = document.getElementById('user-new-company');
  function sync() {
    box.hidden = role.value === 'admin';
    var mode = form.querySelector('input[name=company_mode]:checked').value;
    sel.disabled = mode !== 'existing'; nw.disabled = mode !== 'new'; nw.required = mode === 'new';
  }
  role.addEventListener('change', sync);
  form.querySelectorAll('input[name=company_mode]').forEach(function (r) { r.addEventListener('change', sync); });
  sync();
})();

// Importar respostas da IA (Marca e Campanha): valida no servidor e preenche o formulário para revisão
(function () {
  var form = document.querySelector('form[data-import]');
  if (!form) return;
  var toggle = document.getElementById('import-toggle'), box = document.getElementById('import-box');
  var apply = document.getElementById('import-apply'), ta = document.getElementById('import-json'), status = document.getElementById('import-status');
  if (!toggle || !box) return;
  var submitLabel = (form.querySelector('button[type=submit]') || {}).textContent || 'Salvar';
  toggle.addEventListener('click', function () { box.hidden = !box.hidden; if (!box.hidden) ta.focus(); });
  function setField(el, v) {
    if (el.type === 'checkbox') { el.checked = v === true || v === 1 || v === '1' || v === 'true'; return; }
    if (el.tagName === 'SELECT') { var opt = Array.prototype.find.call(el.options, function (o) { return o.value === String(v); }); if (opt) el.value = String(v); return; }
    el.value = v === null || v === undefined ? '' : String(v);
  }
  apply.addEventListener('click', function () {
    status.textContent = 'Validando...';
    var text = ta.value.trim();
    var m = text.match(/\{[\s\S]*\}/); if (m) text = m[0]; // aceita JSON dentro de bloco de código
    fetch(form.dataset.import, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'json=' + encodeURIComponent(text) + '&_csrf=' + encodeURIComponent(form.dataset.csrf) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.error) { status.textContent = res.error; return; }
        var n = 0;
        Object.keys(res.values || {}).forEach(function (k) {
          var el = form.querySelector('[name="' + k + '"]'); if (!el || k === 'logo') return;
          setField(el, res.values[k]); n++;
          var picker = form.querySelector('[data-sync="' + k + '"]'); if (picker && /^#[0-9A-Fa-f]{6}$/.test(res.values[k])) picker.value = res.values[k];
        });
        form.querySelectorAll('.palette-preview .sw').forEach(function (sw) { var inp = form.querySelector('[data-hex="' + sw.dataset.k + '"]'); if (inp) sw.style.background = inp.value; });
        var errs = Object.keys(res.errors || {});
        status.textContent = n + ' campo(s) preenchido(s).' + (errs.length ? ' Revise: ' + errs.map(function (k) { return k + ' (' + res.errors[k] + ')'; }).join('; ') : ' Revise e clique em ' + submitLabel.trim() + '.');
        form.scrollIntoView({ behavior: 'smooth' });
      })
      .catch(function () { status.textContent = 'Não foi possível validar o JSON.'; });
  });
})();

// Copiar link (campanhas): usa a área de transferência e confirma no próprio botão
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-copy]');
  if (!b) return;
  var text = b.getAttribute('data-copy');
  function done(ok) { var old = b.textContent; b.textContent = ok ? 'Copiado!' : 'Falhou'; setTimeout(function () { b.textContent = old; }, 1600); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { window.prompt('Copie o link:', text); done(true); });
  else { window.prompt('Copie o link:', text); done(true); }
});
