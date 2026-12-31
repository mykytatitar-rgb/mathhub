/* Пошук у базі формул — один для розділу «Формули» й панелі «Формула» на дошці.

   Шукають і словами («дискримінанта», «синус суми»), і самим записом («a^2-b^2», «sin 2x»). Слова порівнюємо
   без закінчень; знахідки — від назви до умови. */
(function () {
  'use strict';
  var F = {};

  function low(s) { return String(s || '').toLowerCase().replace(/[ʼ'’]/g, '').replace(/ё/g, 'е'); }
  function stem(w) { return w.length > 4 ? w.slice(0, Math.max(4, w.length - 2)) : w; }
  /** Запис формули без того, що пишуть по-різному: пропусків, дужок TeX, крапки множення. */
  function bare(s) { return low(s).replace(/\\(?:cdot|left|right|quad|[,;:! ])|[\s{}\\·*]/g, '').replace(/−/g, '-').replace(/≤/g, 'le').replace(/≥/g, 'ge'); }

  /** Наскільки запис it (розділ s) відповідає словам; 0 — не те. */
  function byWords(words, it, s) {
    var fields = [[it.t, 8], [it.k, 5], [s && s.title, 3], [it.w, 1]].map(function (f) { return [low(f[0]), f[1]]; }), sum = 0;
    return words.every(function (w) {
      var best = Math.max.apply(null, fields.map(function (f) { return f[0].indexOf(w) < 0 ? 0 : f[1]; }));
      sum += best;
      return best;
    }) ? sum / words.length : 0;
  }
  function byForm(form, it) { return form && bare(it.f).indexOf(form) >= 0 ? 6 : 0; }

  /** Слова запиту; самі літери й числа — це запис формули, а не слова. */
  function wordsOf(q) {
    var w = low(q).split(/[^a-zа-яіїєґ0-9]+/).filter(Boolean).map(stem);
    return w.some(function (x) { return /[a-zа-яіїєґ]{3}/.test(x); }) ? w : [];
  }

  /** D — { items, sections } (у items — t, k, w, f, sec), q — що шукають → формули, найкращі спершу. */
  F.find = function (D, q) {
    var words = wordsOf(q), form = bare(window.Frac.typed(q)), sec = {};
    if (!words.length && !form) return [];
    D.sections.forEach(function (s) { sec[s.id] = s; });
    return D.items.map(function (it, i) {
      return { it: it, i: i, p: Math.max(words.length ? byWords(words, it, sec[it.sec]) : 0, byForm(form, it), form.length > 1 ? byForm(bare(q), it) : 0) };
    }).filter(function (r) { return r.p; }).sort(function (a, b) { return b.p - a.p || a.i - b.i; }).map(function (r) { return r.it; });
  };

  window.FormulaSearch = F;
})();
