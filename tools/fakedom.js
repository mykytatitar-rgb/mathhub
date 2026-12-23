/* Сторінка без браузера — рівно стільки, щоб у перевірках працювало
   справжнє вікно C.modal (assets/js/components.js). Розмітку не
   розбираємо: елемент «є», коли його селектор трапляється в HTML вікна,
   а те, що всередині нього, шукаємо там само.
   Вікно для тесту — те, що бачить і чого торкається людина: заголовок,
   кнопки за написами, хрестик, Esc. Перевірки: tools/matfiles-test.js. */

'use strict';

function noop() {}

/* Прості селектори, яких вистачає вікнам: [атрибут], [атрибут="…"], .клас. */
function has(html, sel) {
  var attr = /^\[([\w-]+(?:="[^"]*")?)\]$/.exec(sel), cls = /^\.([\w-]+)$/.exec(sel);
  if (attr) return html.indexOf(' ' + attr[1]) >= 0;
  return !!cls && new RegExp('class="([^"]* )?' + cls[1] + '[ "]').test(html);
}

function node(html) {
  var found = {}, on = {};
  var n = {
    style: {}, value: '', innerHTML: html || '', children: [], isConnected: true,
    setAttribute: noop, remove: noop,
    appendChild: function (x) { n.children.push(x); },
    insertBefore: function (x) { n.children.push(x); },
    contains: function () { return true; },
    addEventListener: function (type, fn) { (on[type] = on[type] || []).push(fn); },
    fire: function (type, e) { (on[type] || []).forEach(function (fn) { fn(e || { target: n }); }); },
    querySelector: function (sel) { return has(n.innerHTML, sel) ? (found[sel] = found[sel] || node(n.innerHTML)) : null; },
    querySelectorAll: function (sel) { var x = n.querySelector(sel); return x ? [x] : []; }
  };
  return n;
}

function plain(html) { return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }

/** document для світу перевірки; shown(вікно) — щойно вікно зʼявилось. */
function page(shown) {
  var keydown = [], root = node();
  root.hidden = true;                      // як у index.html: поки вікон немає

  function look(wrap) {
    var acts = {};
    wrap.innerHTML.replace(/data-mb="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g, function (_, act, label) { acts[plain(label)] = act; });
    return {
      title: plain((/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(wrap.innerHTML) || [])[1] || ''),
      text: plain(wrap.innerHTML),
      html: function () { return wrap.innerHTML; },
      buttons: Object.keys(acts),
      isOpen: function () { return root.children.indexOf(wrap) >= 0; },
      find: function (sel) { return wrap.querySelector(sel); },
      press: function (label) {
        if (!(label in acts)) throw new Error('у вікні немає кнопки «' + label + '»');
        wrap.querySelector('[data-mb="' + acts[label] + '"]').fire('click');
      },
      cross: function () { wrap.querySelector('[data-close]').fire('click'); },
      esc: function () { keydown.forEach(function (fn) { fn({ key: 'Escape' }); }); }
    };
  }

  root.appendChild = function (wrap) {
    root.children.push(wrap);
    wrap.remove = function () { root.children.splice(root.children.indexOf(wrap), 1); };
    shown(look(wrap));
  };
  return {
    documentElement: { classList: { add: noop, remove: noop } },
    addEventListener: function (type, fn) { if (type === 'keydown') keydown.push(fn); },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    getElementById: function (id) { return id === 'modal-root' ? root : node(); },
    createElement: function () { return node(); }
  };
}

module.exports = { page: page, node: node };
