/* Сторінка без браузера — справжнє дерево з innerHTML.

   fakedom.js вистачає вікну C.modal: там елемент «є», коли його селектор
   трапляється в розмітці. Панелям дошки (figurepanel.js) цього мало: подія
   йде від кнопки вгору, поле памʼятає набране, фокус переходить. Тут рівно
   стільки, скільки їм треба: розбір власної розмітки, прості селектори
   (tag, .клас, [атрибут], [атрибут="…"] — разом, без пробілів), спливання
   подій і фокус.

   Дії людини — D.type(поле, текст), D.click(кнопка), D.key(поле, 'Enter').
   Перевірки: tools/figurepanel-test.js. */

'use strict';

var VOID = /^(input|br|img|path|circle|rect|line)$/;
var ENT = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };
function plain(s) { return s.replace(/&(lt|gt|quot|#39|amp);/g, function (e) { return ENT[e]; }); }
function coded(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/** Елемент → розмітка, як вона є зараз, а не як її колись поклали. */
function markup(k) {
  if (typeof k === 'string') return coded(k);
  var open = '<' + k.tag + Object.keys(k.attrs).map(function (a) { return ' ' + a + '="' + coded(k.attrs[a]) + '"'; }).join('') + '>';
  return VOID.test(k.tag) ? open : open + k.kids.map(markup).join('') + '</' + k.tag + '>';
}

/** '.a[b="c"]' → перевірка елемента. */
function matcher(sel) {
  var tests = [];
  sel.replace(/^[a-z0-9]+/i, function (t) { tests.push(function (e) { return e.tag === t; }); return ''; })
    .replace(/\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g, function (_, cls, attr, val) {
      tests.push(cls ? function (e) { return e.classList.contains(cls); } : function (e) { return attr in e.attrs && (val == null || e.attrs[attr] === val); });
    });
  return function (e) { return tests.every(function (t) { return t(e); }); };
}
function anyOf(sel) { var list = sel.split(',').map(function (s) { return matcher(s.trim()); }); return function (e) { return list.some(function (m) { return m(e); }); }; }

function make(doc) {
  function El(tag, attrs) {
    this.tag = tag; this.attrs = attrs || {}; this.kids = []; this.parentNode = null; this.on = {}; this.style = {};
    this.offsetWidth = 240; this.offsetHeight = 120;
    if (tag === 'input') this.value = this.attrs.value || '';
  }
  El.prototype = {
    getAttribute: function (k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute: function (k, v) { this.attrs[k] = String(v); },
    hasAttribute: function (k) { return k in this.attrs; },
    removeAttribute: function (k) { delete this.attrs[k]; },
    get hidden() { return 'hidden' in this.attrs; },
    set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; },
    get disabled() { return 'disabled' in this.attrs; },
    set disabled(v) { if (v) this.attrs.disabled = ''; else delete this.attrs.disabled; },
    get name() { return this.attrs.name; },
    get tagName() { return this.tag.toUpperCase(); },
    get type() { return this.attrs.type || (this.tag === 'input' ? 'text' : undefined); },
    get dataset() {
      var out = {};
      Object.keys(this.attrs).forEach(function (k) {
        if (k.indexOf('data-') === 0) out[k.slice(5).replace(/-(.)/g, function (_, c) { return c.toUpperCase(); })] = this.attrs[k];
      }, this);
      return out;
    },
    click: function () { this.fire('click'); },
    get classList() {
      var e = this;
      function list() { return (e.attrs['class'] || '').split(/\s+/).filter(Boolean); }
      var c = {
        contains: function (n) { return list().indexOf(n) >= 0; },
        toggle: function (n, on) { on = on == null ? !c.contains(n) : on; e.attrs['class'] = list().filter(function (x) { return x !== n; }).concat(on ? n : []).join(' '); },
        add: function (n) { c.toggle(n, true); }, remove: function (n) { c.toggle(n, false); }
      };
      return c;
    },
    get childNodes() { return this.kids; },
    get textContent() { return this.kids.map(function (k) { return typeof k === 'string' ? k : k.textContent; }).join(''); },
    set textContent(s) { this.kids = [String(s)]; if (this.tag === 'textarea') this.value = String(s); },
    get innerHTML() { return this.kids.map(markup).join(''); },
    set innerHTML(s) { if (doc.activeElement !== this && this.contains(doc.activeElement)) doc.activeElement = doc.body; parse(this, s); },
    remove: function () { var k = this.parentNode.kids; k.splice(k.indexOf(this), 1); this.parentNode = null; },
    all: function (test, out) {
      out = out || [];
      this.kids.forEach(function (k) { if (typeof k === 'string') return; if (test(k)) out.push(k); k.all(test, out); });
      return out;
    },
    querySelectorAll: function (sel) { return this.all(anyOf(sel)); },
    querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
    closest: function (sel) { var t = anyOf(sel); for (var e = this; e; e = e.parentNode) if (t(e)) return e; return null; },
    appendChild: function (x) { x.parentNode = this; this.kids.push(x); return x; },
    contains: function (x) { for (; x; x = x.parentNode) if (x === this) return true; return false; },
    addEventListener: function (type, fn) { (this.on[type] = this.on[type] || []).push(fn); },
    removeEventListener: function () {},
    dispatchEvent: function (ev) { this.fire(ev.type); },
    focus: function () { doc.activeElement = this; this.fire('focusin'); },
    blur: function () { if (doc.activeElement === this) doc.activeElement = doc.body; },
    select: function () { this.selected = true; },
    setSelectionRange: function (a, b) { this.selectionStart = a; this.selectionEnd = b; },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: this.offsetWidth, height: this.offsetHeight }; },
    /** Подія від цього елемента вгору, як у браузері. */
    fire: function (type, extra) {
      var stopped = false, ev = Object.assign({ type: type, target: this, defaultPrevented: false,
        preventDefault: function () { ev.defaultPrevented = true; }, stopPropagation: function () { stopped = true; } }, extra);
      for (var e = this; e && !stopped; e = e.parentNode) (e.on[type] || []).slice().forEach(function (fn) { fn(ev); });
      return ev;
    }
  };

  /** Розмітка → діти елемента. Незакрите чи зайве закриття — помилка: таку розмітку браузер «полагодив» би по-своєму. */
  function parse(root, html) {
    var at = root, re = /<\/([a-z0-9]+)\s*>|<([a-z0-9]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/gi, m, done = 0;
    root.kids = [];
    while ((m = re.exec(html))) {
      if (m.index !== done) throw new Error('розмітка: ' + html.slice(done, done + 60));
      done = re.lastIndex;
      if (m[5]) { at.kids.push(plain(m[5])); continue; }
      if (at.tag === 'option' && (m[2] === 'option' || (m[1] && m[1] !== 'option'))) at = at.parentNode;      // </option> в HTML можна не писати
      if (m[1]) {
        if (at.tag !== m[1]) throw new Error('</' + m[1] + '> закриває <' + at.tag + '>');
        if (at.tag === 'textarea') at.value = at.textContent;
        if (at.tag === 'select') at.value = (at.querySelector('[selected]') || at.kids[0]).getAttribute('value');
        at = at.parentNode;
        continue;
      }
      var attrs = {};
      m[3].replace(/([\w:-]+)(?:="([^"]*)")?/g, function (_, k, v) { attrs[k] = plain(v || ''); });
      var e = new El(m[2], attrs);
      e.parentNode = at;
      at.kids.push(e);
      if (!m[4] && !VOID.test(m[2])) at = e;
    }
    if (done !== html.length || at !== root) throw new Error('розмітку не дочитано: <' + at.tag + '>');
  }
  return function (html) { var e = new El('div'); e.innerHTML = html || ''; return e; };
}

/** Документ: el(розмітка) — елемент на сторінці; activeElement — де фокус. */
function page() {
  var doc = { activeElement: null };
  doc.el = make(doc);
  doc.body = doc.activeElement = doc.el();
  return doc;
}

var D = {
  page: page,
  /** Набрати в полі: літера за літерою, як людина. */
  type: function (field, text) {
    field.focus();
    field.value = '';
    for (var i = 0; i < text.length; i++) {
      field.value += text.charAt(i);
      field.setSelectionRange(field.value.length, field.value.length);
      field.fire('input');
    }
    if (!text) field.fire('input');
  },
  key: function (el, key, extra) { return el.fire('keydown', Object.assign({ key: key }, extra)); },
  click: function (el) { if (!el) throw new Error('такої кнопки немає'); return el.fire('click'); },
  /** Кнопка за написом. */
  button: function (root, label) {
    return root.querySelectorAll('button').filter(function (b) { return b.textContent.trim() === label || b.getAttribute('title') === label; })[0] || null;
  }
};
module.exports = D;
