/* Формула, набрана MathJax (Computer Modern, як у LaTeX і в роликах manim), прямо на сторінці.

   MathJax важить 2 МБ і приїздить лише сюди й у «TeX» на дошці, тож сторінка його не чекає: спершу видно
   звичайну формулу (MathFmt), а креслена стає на її місце, щойно готова. Немає звʼязку — лишається звичайна.

   html(tex, main) — місце для формули; main — головна формула картки, цілою.
   text(src) — речення з формулами $…$.
   grow(root) — набрати все видиме в root; згорнуте чекає, поки його розгорнуть. */

(function () {
  'use strict';

  var TI = {}, made = {}, ready = false, coming = null;
  var SLICE = 12;                        // мс набору за кадр: гортання не має смикатися
  var SHUT = '.fx:not(.is-open) .fx__more';

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /** Один малюнок. Дрібну формулу серед слів ледь обводимо: волосяні штрихи Computer Modern інакше губляться.
      Розміри — в em від шрифту навколо, глибина під рядком — теж. */
  function svg(tex, main) {
    var node = window.MathJax.tex2svg(tex, { display: main }), s = node.querySelector('svg');
    // невідому команду MathJax не вважає помилкою, а пише червоним: «\foo»
    if (!s || node.querySelector('[data-mml-node="merror"]') || />\\[a-zA-Z]+</.test(s.innerHTML)) return '';
    var vb = s.getAttribute('viewBox').split(/\s+/).map(Number);
    return '<svg viewBox="' + vb.join(' ') + '" style="width:' + (vb[2] / 1000).toFixed(3) + 'em;vertical-align:' + (-(vb[1] + vb[3]) / 1000).toFixed(3) +
      'em" fill="currentColor" stroke="currentColor" stroke-width="' + (main ? 0 : 12) + '" aria-hidden="true">' + s.innerHTML + '</svg>';
  }

  var OPEN = /^(?:\{|\\left(?![a-z])|\\begin(?![a-z])|\()/, CLOSE = /^(?:\}|\\right(?![a-z])|\\end(?![a-z])|\))/;
  var SIGN = /^ (?=(?:[=+<>-]|\\(?:iff|implies|Rightarrow|le|ge|ne|approx|pm)) |\\(?:added|taken)\{)/;

  /** Де довгу формулу можна перенести: перед знаком дії чи відношення, не всередині дужок. */
  TI.cut = function (tex) {
    var out = [], deep = 0, from = 0;
    for (var i = 0; i < tex.length; i++) {
      var rest = tex.slice(i);
      if (OPEN.test(rest)) deep++;
      else if (CLOSE.test(rest)) deep--;
      else if (!deep && i > from && !/[;,=<>]/.test(tex.charAt(i - 1)) && SIGN.test(rest)) { out.push(tex.slice(from, i)); from = i; }
    }
    out.push(tex.slice(from));
    return out.map(function (s, k) { return k ? '{}' + s : s; });
  };

  /** Рядки системи: дроби — на повний зріст, а не дрібні, як LaTeX робить у таблицях. */
  TI.rows = function (tex) {
    return tex.replace(/(\\begin\{(array|cases)\}(?:\{[lcr]+\})?)([^]*?)(\\end\{\2\})/g, function (_, from, name, body, to) {
      return from + body.split('\\\\').map(function (row) {
        return row.split('&').map(function (cell) { return '\\displaystyle ' + cell; }).join('&');
      }).join(/\\frac/.test(body) ? '\\\\[0.4em]' : '\\\\') + to;
    });
  };

  function key(tex, main) { return (main ? 'D' : 'I') + tex; }
  /** Креслена формула; '' — MathJax її не зрозумів. */
  function ink(tex, main) {
    var k = key(tex, main);
    if (made[k] === undefined) {
      try {
        var parts = (main ? [tex] : TI.cut(tex)).map(function (s) { return svg((main ? '' : '\\displaystyle ') + TI.rows(window.Frac.tex(s)), main); });
        made[k] = parts.indexOf('') < 0 ? parts.join('') : '';
      } catch (e) { made[k] = ''; }
    }
    return made[k];
  }

  TI.html = function (tex, main) {
    var done = made[key(tex, !!main)];
    return '<span class="ti' + (main ? ' ti--main' : '') + (done ? ' is-ink' : '') + '" data-tex="' + esc(tex) + '">' + (done || window.MathFmt.render(tex)) + '</span>';
  };

  /** Розділовий знак після формули стоїть поруч із нею, а не на початку нового рядка. */
  TI.text = function (src) {
    return window.MathFmt.text(src, function (tex) { return '\u0002' + TI.html(tex) + '\u0003'; })
      .replace(/\u0002([^\u0003]*)\u0003([.,;:!?)»]*)/g, function (_, f, sign) { return sign ? '<span class="ti__k">' + f + sign + '</span>' : f; });
  };

  function load() {
    if (!coming) {
      coming = window.App.need('beamer').then(function () { return window.Beamer.ready(); }).then(function () { ready = true; });
      coming.catch(function () { coming = null; });
    }
    return coming;
  }

  function draw(root) {
    var list = [].slice.call(root.querySelectorAll('.ti:not(.is-ink)')).filter(function (el) { return !el.closest(SHUT); });
    (function slice() {
      var t0 = performance.now();
      while (list.length && performance.now() - t0 < SLICE) {
        var el = list.shift(), html = el.isConnected && ink(el.dataset.tex, el.classList.contains('ti--main'));
        if (html) { el.innerHTML = html; el.classList.add('is-ink'); }
      }
      if (list.length) requestAnimationFrame(slice);
    })();
  }

  TI.grow = function (root) {
    if (ready) { draw(root); return; }
    load().then(function () { draw(root); }, function () { /* без звʼязку — звичайні формули */ });
  };

  /** Сам малюнок формули — на картинку (cover.js); '' — MathJax її не зрозумів. */
  TI.svg = function (tex) { return load().then(function () { return ink(tex, true); }); };

  window.TexInk = TI;
})();
