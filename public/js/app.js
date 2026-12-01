// Formata o código enquanto o convidado digita: HC-XXXX-XXXX
(function () {
  var input = document.querySelector('.field__input--code');
  if (!input) return;
  function format(v) {
    var s = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.indexOf('HC') === 0) s = s.slice(2);
    s = s.slice(0, 8);
    if (!s) return '';
    return 'HC-' + s.slice(0, 4) + (s.length > 4 ? '-' + s.slice(4) : '');
  }
  input.addEventListener('input', function () {
    var pos = input.selectionStart, before = input.value.length;
    input.value = format(input.value);
    var after = input.value.length;
    try { input.setSelectionRange(pos + (after - before), pos + (after - before)); } catch (e) {}
  });
  input.addEventListener('paste', function () { setTimeout(function () { input.value = format(input.value); }, 0); });
})();
