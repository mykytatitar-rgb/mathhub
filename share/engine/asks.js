/* Питання й нотатки учня під шматочком дошки — на сторінці учня й у кабінеті.

   Обʼєкт слайда: { t: 'ask', a: [x1, y1, x2, y2] — обведений шматочок (точка — нульового розміру),
   v — що написав учень, re і reAt — відповідь репетитора, ok — прочитано без відповіді }.
   Учень пише питання один раз і далі його не змінює, репетитор пише лише відповідь: двоє водночас
   одне одного не затирають.

   На полотні питання немає зовсім (ні в мініатюрі, ні в PNG): позначка й картка — шар поверх нього. */
(function () {
  'use strict';

  var CARD_W = 300, PIN = 30, GAP = 8;
  var CSS =
    '.asks{position:absolute;overflow:hidden;pointer-events:none;z-index:7;font-family:Manrope,"Segoe UI",system-ui,sans-serif}' +
    '.asks>*>*{position:absolute;left:0;top:0;box-sizing:border-box}' +
    '.ask-frame{border:2px dashed #7C3AED;border-radius:8px;background:rgba(124,58,237,.06)}' +
    '.ask-pin{width:30px;height:30px;padding:0;border:2px solid #fff;border-radius:4px 50% 50% 50%;background:#7C3AED;color:#fff;font:800 16px/1 inherit;font-family:inherit;cursor:pointer;pointer-events:auto;box-shadow:0 3px 10px rgba(23,22,58,.3)}' +
    '.ask-pin.is-done{background:#0B8A4F}' +
    '.ask-pin.is-new{box-shadow:0 0 0 5px rgba(11,138,79,.28),0 3px 10px rgba(23,22,58,.3)}' +
    '.ask-card{width:300px;max-height:calc(100% - 16px);overflow-y:auto;padding:14px;border-radius:16px;background:#fff;color:#17163A;font-size:15px;line-height:1.45;pointer-events:auto;box-shadow:0 12px 40px rgba(23,22,58,.25)}' +
    '.ask-top{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-weight:750}.ask-top small{font-size:13px;font-weight:600;color:#5B6380}' +
    '.ask-x{margin-left:auto;width:32px;height:32px;border:0;border-radius:50%;background:none;font-size:20px;line-height:1;color:#3D3B63;cursor:pointer}.ask-x:hover{background:#F1EFFE}' +
    '.ask-v{white-space:pre-wrap;overflow-wrap:anywhere}.ask-re{margin-top:10px;padding:9px 11px;border-radius:10px;background:#E9F8F0;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.ask-card textarea{display:block;width:100%;min-height:76px;margin-top:10px;padding:9px 11px;border:1.5px solid #C9C5E8;border-radius:10px;font:inherit;font-size:16px;color:inherit;resize:vertical;outline:none}.ask-card textarea:focus{border-color:#4B3FDB}' +
    '.ask-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
    '.ask-acts button{min-height:40px;padding:0 14px;border:1.5px solid #D9D6EC;border-radius:999px;background:#fff;font:inherit;font-weight:700;color:#3D3B63;cursor:pointer}' +
    '.ask-acts .is-main{border-color:#4B3FDB;background:#4B3FDB;color:#fff}';

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /** Текст, який написала людина: дріб у ньому — з рискою. */
  function say(s) { return window.Frac ? window.Frac.html(s) : esc(s); }
  function button(act, label, main) { return '<button type="button" data-ask-do="' + act + '"' + (main ? ' class="is-main"' : '') + '>' + label + '</button>'; }
  function field(hint, text) { return '<textarea maxlength="1000" placeholder="' + hint + '">' + esc(text || '') + '</textarea>'; }
  function top(title, at) {
    return '<div class="ask-top"><span>' + title + '</span>' + (at > 0 ? '<small>' + esc(window.Board.pubWhen(at, at)) + '</small>' : '') +
      '<button type="button" class="ask-x" data-ask-do="close" aria-label="Закрити">×</button></div>';
  }
  function acts(list) { return '<div class="ask-acts">' + list.join('') + '</div>'; }
  function done(it) { return !!(it.re || it.ok); }
  function seenKey(it) { return it.id + ':' + (it.reAt || 0); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(v, hi)); }

  /* Картка: нове питання учня; питання очима учня; питання очима репетитора. */
  var CARDS = {
    draft: function () { return top('Питання чи нотатка') + field('Що тут незрозуміло?', '') + acts([button('send', 'Надіслати', true)]); },
    student: function (it) {
      return top('Ваше питання', it.pubAt) + '<div class="ask-v">' + say(it.v) + '</div>' +
        (it.re ? '<div class="ask-re">' + say(it.re) + '</div>' : '') + acts([button('del', 'Прибрати')]);
    },
    tutor: function (it) {
      return top('Питання', it.pubAt) + '<div class="ask-v">' + say(it.v) + '</div>' + field('Відповідь', it.re) +
        acts([button('reply', it.re ? 'Зберегти' : 'Відповісти', true), done(it) ? button('del', 'Прибрати') : button('seen', 'Прочитано')]);
    }
  };

  /**
   * Шар питань над полотном рушія engine. o: { me: 'student' | 'tutor', seen: { has(k), add(k) } — які
   * відповіді учень уже бачив, onClose() — картку нового питання закрито }.
   */
  function layer(engine, o) {
    var host = engine.canvas.parentElement, root = document.createElement('div');
    root.className = 'asks'; root.setAttribute('class', 'asks');
    root.innerHTML = '<style>' + CSS + '</style><div></div><div></div>';
    host.appendChild(root);
    var pins = root.childNodes[1], box = root.childNodes[2];
    var open = null;                    // { id } або нове { draft: [x1, y1, x2, y2] }; sl — слайд, typed — набране
    var drawn = '', carded = '';        // що вже намальовано — щоб не перебудовувати на кожен рух дошки

    function list() { return engine.slide ? engine.items().filter(function (it) { return it.t === 'ask'; }) : []; }
    function byId(id) { return list().filter(function (it) { return it.id === id; })[0] || null; }
    function here() { return open && engine.slide && open.sl === engine.slide.id ? open : null; }
    function fresh(it) { return o.me === 'student' && !!it.re && !o.seen.has(seenKey(it)); }

    function paintPins(asks) {
      var c = here(), key = JSON.stringify([asks.map(function (it) { return [it.id, done(it), fresh(it)]; }), c && c.id]);
      if (key === drawn) return;
      drawn = key;
      pins.innerHTML = asks.map(function (it) {
        // рамка — поки питання відкрите або його читають: відповіджене не захаращує дошку
        return '<div class="ask-frame"' + (done(it) && !(c && c.id === it.id) ? ' hidden' : '') + '></div>' +
          '<button type="button" class="ask-pin' + (done(it) ? ' is-done' : '') + (fresh(it) ? ' is-new' : '') + '" data-ask="' + esc(it.id) + '" ' +
          'aria-label="Питання">' + (done(it) ? '✓' : '?') + '</button>';
      }).join('') + (c && c.draft ? '<div class="ask-frame"></div>' : '');
    }

    function paintCard() {
      var c = here(), it = c && c.id ? byId(c.id) : null;
      if (c && c.id && !it) { open = c = null; }             // питання тим часом прибрали
      var kind = c && (c.draft ? 'draft' : o.me), key = c ? JSON.stringify([kind, c.sl, it && [it.id, it.v, it.re, it.ok]]) : '';
      if (key === carded) return;
      carded = key;
      box.innerHTML = c ? '<div class="ask-card" role="dialog" aria-label="Питання">' + CARDS[kind](it) + '</div>' : '';
      var ta = box.querySelector('textarea');
      if (ta && c.typed != null) ta.value = c.typed;
    }

    /** Місце на екрані: рамка — над шматочком, позначка й картка — під ним. */
    function put(e, a) {
      var p = engine.toScreen(a[0], a[1]), q = engine.toScreen(a[2], a[3]);
      e.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px)';
      e.style.width = Math.round(q.x - p.x) + 'px'; e.style.height = Math.round(q.y - p.y) + 'px';
      if (a[0] === a[2]) e.style.display = 'none';
      return { x: p.x, top: p.y, right: q.x, y: q.y };
    }
    function place(asks) {
      var W = engine.cssW, H = engine.cssH, c = here(), kids = pins.childNodes, cv = engine.canvas;
      root.style.left = (cv.offsetLeft || 0) + 'px'; root.style.top = (cv.offsetTop || 0) + 'px';
      root.style.width = W + 'px'; root.style.height = H + 'px';
      asks.forEach(function (it, i) {
        var at = put(kids[2 * i], it.a);
        kids[2 * i + 1].style.transform = 'translate(' + Math.round(at.x) + 'px,' + Math.round(at.y + 4) + 'px)';
      });
      if (!c) return;
      var it = c.id && byId(c.id), at = put(c.draft ? kids[2 * asks.length] : kids[2 * asks.indexOf(it)], c.draft || it.a);
      var card = box.childNodes[0], w = Math.min(CARD_W, W - 2 * GAP), h = card.offsetHeight, x = at.x, y = at.y + PIN + GAP;
      // телефон: угорі, бо знизу виїде клавіатура; інакше під шматочком, а не вміщується — збоку, щоб його було видно
      if (W < 700) y = GAP;
      else if (y + h > H - GAP) { y = at.top; x = at.right + w + PIN + 2 * GAP < W ? at.right + PIN + GAP : at.x - w - GAP; }
      card.style.width = w + 'px';
      card.style.transform = 'translate(' + Math.round(clamp(x, GAP, W - w - GAP)) + 'px,' + Math.round(clamp(y, GAP, Math.max(GAP, H - h - GAP))) + 'px)';
    }

    function sync() { paintCard(); var asks = list(); paintPins(asks); place(asks); }
    function focus() { var ta = box.querySelector('textarea'); if (ta && (!open || open.draft)) ta.focus(); }
    function close() { var was = open; open = null; sync(); if (was && was.draft && o.onClose) o.onClose(); }
    function show(id) {
      var it = byId(id);
      if (!it) return;
      open = { id: id, sl: engine.slide.id };
      if (fresh(it)) o.seen.add(seenKey(it));
      sync();
    }

    var DO = {
      close: close,
      send: function (text) { if (text) { engine.addAsk(open.draft, text); close(); } else focus(); },
      reply: function (text) { if (text) { engine.editAsk(open.id, { re: text, reAt: Date.now() }); close(); } },
      seen: function () { engine.editAsk(open.id, { ok: 1 }); close(); },
      del: function () { engine.removeAsk(open.id); close(); }
    };
    function act(name) { var ta = box.querySelector('textarea'); DO[name](ta ? ta.value.trim() : ''); }

    root.addEventListener('click', function (e) {
      var pin = e.target.closest('[data-ask]'), b = e.target.closest('[data-ask-do]');
      if (b) act(b.getAttribute('data-ask-do'));
      else if (pin) { if (open && open.id === pin.getAttribute('data-ask')) close(); else show(pin.getAttribute('data-ask')); }
    });
    root.addEventListener('input', function (e) { if (open) open.typed = e.target.value; });
    root.addEventListener('keydown', function (e) {
      e.stopPropagation();              // стрілки й Delete в полі — не для дошки
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) act(open.draft ? 'send' : 'reply');
    });

    engine.opts.onFrame = sync;
    sync();
    return {
      sync: sync, show: show,
      /** Нове питання під шматочком a. Вибрали інше місце, поки писали, — набране лишається. */
      compose: function (a) {
        open = { draft: a, sl: engine.slide.id, typed: open && open.draft ? open.typed : null };
        drawn = ''; sync(); focus();
      },
      /** Відповіді, яких учень ще не бачив, у слайдах slides: [{ sl, id }]. */
      answers: function (slides) {
        var out = [];
        slides.forEach(function (s) { (s.items || []).forEach(function (it) { if (it.t === 'ask' && fresh(it)) out.push({ sl: s.id, id: it.id }); }); });
        return out;
      }
    };
  }

  window.Asks = { layer: layer };
})();
