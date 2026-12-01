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
