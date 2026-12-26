/* Питання й нотатки учня під шматочком дошки — на сторінці учня й у кабінеті.

   Обʼєкт слайда: { t: 'ask', a: [x1, y1, x2, y2] — обведений шматочок (точка — нульового розміру),
   v — що написав учень, re і reAt — відповідь репетитора, ok — вирішено (BoardCore.askState) }.
   Учень пише питання один раз, репетитор — лише відповідь; вирішеним (і знов відкритим) його робить будь-хто з них.
   Вирішене з дошки зникає й лишається у списку.

   Як знайти: позначка за краєм екрана стає на край зі стрілкою (лише та, що чекає на вас), а список —
   усі питання дошки з усіх слайдів.

   На полотні питання немає зовсім (ні в мініатюрі, ні в PNG): позначка й картка — шар поверх нього. */
(function () {
  'use strict';

  var CARD_W = 300, PIN = 30, GAP = 8, STEP = PIN + 6;
  var CSS =
    '.asks{position:absolute;overflow:hidden;pointer-events:none;z-index:7;font-family:Manrope,"Segoe UI",system-ui,sans-serif}' +
    '.asks>*>*{position:absolute;left:0;top:0;box-sizing:border-box}' +
    '.ask-frame{border:2px dashed #7C3AED;border-radius:8px;background:rgba(124,58,237,.06)}' +
    '.ask-pin{width:30px;height:30px;padding:0;border:2px solid #fff;border-radius:4px 50% 50% 50%;background:#7C3AED;color:#fff;font:800 16px/1 inherit;font-family:inherit;cursor:pointer;pointer-events:auto;box-shadow:0 3px 10px rgba(23,22,58,.3)}' +
    '.ask-pin.is-done{background:#0B8A4F}' +
    '.ask-pin.is-new{box-shadow:0 0 0 5px rgba(11,138,79,.28),0 3px 10px rgba(23,22,58,.3)}' +
    '.ask-pin i{position:absolute;left:50%;top:50%;width:0;height:0;margin:-7px 0 0 -6px;border:7px solid transparent;border-left:10px solid #7C3AED;border-right:0;display:none}.ask-pin.is-done i{border-left-color:#0B8A4F}' +
    '.ask-pin.is-far{border-radius:50%}.ask-pin.is-far i{display:block}' +
    '.ask-list{right:0;left:auto!important;width:340px;max-width:calc(100% - 16px);max-height:calc(100% - 24px);overflow-y:auto;margin:12px 8px 0 0;padding:12px 8px 8px;border-radius:16px;background:#fff;color:#17163A;font-size:15px;line-height:1.4;pointer-events:auto;box-shadow:0 12px 40px rgba(23,22,58,.25)}' +
    '.ask-list .ask-top{padding:0 4px 0 8px}.ask-list p{margin:4px 8px 10px;color:#3D3B63}' +
    '.ask-li{display:flex;gap:10px;width:100%;padding:9px 8px;border:0;border-radius:10px;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}.ask-li:hover{background:#F5F0FF}' +
    '.ask-li>b{flex:none;width:26px;height:26px;border-radius:50%;background:#7C3AED;color:#fff;font-size:14px;line-height:26px;text-align:center}.ask-li.is-done>b{background:#0B8A4F}.ask-li.is-solved>b{background:#8E8BAD}' +
    '.ask-li span{min-width:0;overflow-wrap:anywhere}.ask-li small{display:block;font-size:13px;color:#4A4870}' +
    '.ask-more{margin:6px 8px;padding:6px 0;border:0;background:none;font:inherit;font-weight:700;color:#4B3FDB;cursor:pointer}' +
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
  function state(it) { return window.BoardCore.askState(it); }
  function seenKey(it) { return it.id + ':' + (it.reAt || 0); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(v, hi)); }

  /** Кілька позначок просяться в той самий край — стають одна біля одної: нижче, вище, ще нижче… */
  function freeSpot(taken, x, y0) {
    function busy(y) { return taken.some(function (t) { return Math.abs(t[0] - x) < STEP && Math.abs(t[1] - y) < STEP; }); }
    var y = y0;
    for (var k = 1; busy(y); k++) y = y0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * STEP;
    taken.push([x, y]);
    return y;
  }

  /* Картка: нове питання учня; питання очима учня; питання очима репетитора. */
  var CARDS = {
    draft: function () { return top('Питання чи нотатка') + field('Що тут незрозуміло?', '') + acts([button('send', 'Надіслати', true)]); },
    student: function (it) {
      return top('Ваше питання', it.pubAt) + said(it) + acts({
        open: [button('solve', 'Вирішено'), button('del', 'Прибрати')],
        answered: [button('solve', 'Вирішено', true), button('again', 'Досі незрозуміло')],
        solved: SOLVED
      }[state(it)]);
    },
    tutor: function (it) {
      if (it.ok) return top('Вирішене питання', it.pubAt) + said(it) + acts(SOLVED);
      return top('Питання', it.pubAt) + '<div class="ask-v">' + say(it.v) + '</div>' + field('Відповідь', it.re) +
        acts([button('reply', it.re ? 'Зберегти' : 'Відповісти', true), button('solve', 'Вирішено')]);
    }
  };
  var SOLVED = [button('again', 'Відкрити знову'), button('del', 'Прибрати')];
  function said(it) { return '<div class="ask-v">' + say(it.v) + '</div>' + (it.re ? '<div class="ask-re">' + say(it.re) + '</div>' : ''); }

  /* Рядок списку й сам список: спершу ті, що чекають, далі з відповіддю; вирішені — за окремою кнопкою. */
  var STATE_ROW = { open: ['', '?', 'чекає відповіді'], answered: [' is-done', '✓', 'є відповідь'], solved: [' is-solved', '✓', 'вирішено'] };
  function row(q) {
    var s = STATE_ROW[state(q.it)];
    return '<button type="button" class="ask-li' + s[0] + '" data-ask-go="' + esc(q.it.id) + '"><b>' + s[1] + '</b><span>' + say(q.it.v) +
      '<small>' + esc(q.name) + ' · ' + s[2] + '</small></span></button>';
  }
  function listHtml(all, wide) {
    function of(what) { return all.filter(function (q) { return state(q.it) === what; }); }
    var live = of('open').concat(of('answered')), solved = of('solved');
    return top('Питання на дошці') + (live.length ? live.map(row).join('') : '<p>Невирішених немає.</p>') +
      (solved.length ? '<button type="button" class="ask-more" data-ask-do="more" aria-expanded="' + !!wide + '">Вирішені · ' + solved.length + '</button>' +
        (wide ? solved.map(row).join('') : '') : '');
  }

  /**
   * Шар питань над полотном рушія engine. o: { me: 'student' | 'tutor', seen: { has(k), add(k) } — які
   * відповіді учень уже бачив, onClose() — картку нового питання закрито, slides() — [{ s — слайд, name }],
   * які видно, go(id слайда, питання) — показати це місце дошки, edge() — скільки px скраю зайнято: { l, r, t, b } }.
   */
  function layer(engine, o) {
    var host = engine.canvas.parentElement, root = document.createElement('div');
    root.className = 'asks'; root.setAttribute('class', 'asks');
    root.innerHTML = '<style>' + CSS + '</style><div></div><div></div><div></div>';
    host.appendChild(root);
    var pins = root.childNodes[1], box = root.childNodes[2], roll = root.childNodes[3];
    var open = null;                    // { id } або нове { draft: [x1, y1, x2, y2] }; sl — слайд, typed — набране
    var listed = null;                  // список відкрито: { more — і вирішені }
    var drawn = '', carded = '', rolled = '';        // що вже намальовано — щоб не перебудовувати на кожен рух дошки

    function onSlide() { return engine.slide ? engine.items().filter(function (it) { return it.t === 'ask'; }) : []; }
    /** Питання слайда, чиї позначки на дошці: вирішене — лише поки його картка відкрита. */
    function list() { var c = here(); return onSlide().filter(function (it) { return !it.ok || !!c && c.id === it.id; }); }
    /** Усі питання дошки: [{ sl, name — слайд, it }]. */
    function all() {
      var out = [];
      o.slides().forEach(function (x) { (x.s.items || []).forEach(function (it) { if (it.t === 'ask') out.push({ sl: x.s.id, name: x.name, it: it }); }); });
      return out;
    }
    function byId(id) { return onSlide().filter(function (it) { return it.id === id; })[0] || null; }
    function here() { return open && engine.slide && open.sl === engine.slide.id ? open : null; }
    function done(it) { return state(it) !== 'open'; }
    /** Чекає саме на того, чия це сторінка: питання — на репетитора, нова відповідь — на учня. */
    function calls(it) { return o.me === 'tutor' ? !done(it) : fresh(it); }
    function fresh(it) { return o.me === 'student' && state(it) === 'answered' && !o.seen.has(seenKey(it)); }

    function paintPins(asks) {
      var c = here(), key = JSON.stringify([asks.map(function (it) { return [it.id, done(it), fresh(it)]; }), c && c.id]);
      if (key === drawn) return;
      drawn = key;
      pins.innerHTML = asks.map(function (it) {
        // рамка — поки питання відкрите або його читають: відповіджене не захаращує дошку
        return '<div class="ask-frame"' + (done(it) && !(c && c.id === it.id) ? ' hidden' : '') + '></div>' +
          '<button type="button" class="ask-pin' + (done(it) ? ' is-done' : '') + (fresh(it) ? ' is-new' : '') + '" data-ask="' + esc(it.id) + '" ' +
          'aria-label="Питання">' + (done(it) ? '✓' : '?') + '<i></i></button>';
      }).join('') + (c && c.draft ? '<div class="ask-frame"></div>' : '');
    }

    function paintCard() {
      var c = here(), it = c && c.id ? byId(c.id) : null;
      if (c && c.id && !it) { open = c = null; }             // питання тим часом прибрали
      var html = c ? '<div class="ask-card" role="dialog" aria-label="Питання">' + CARDS[c.draft ? 'draft' : o.me](it) + '</div>' : '';
      var key = c ? c.sl + html : '';                       // те саме — не чіпаємо: у полі можуть писати
      if (key === carded) return;
      carded = key; box.innerHTML = html;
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
    /** Позначка: під шматочком, а як той за краєм — на краю зі стрілкою туди (якщо чекає на вас). */
    function pin(e, it, at, taken) {
      var x = Math.round(at.x), y = Math.round(at.y + 4), px = x, py = y, W = engine.cssW, H = engine.cssH;
      var far = calls(it) && (x < 0 || y < 0 || x > W - PIN || y > H - PIN);
      e.classList.toggle('is-far', far);
      if (far) {
        var E = o.edge();
        px = clamp(x, E.l, W - PIN - E.r);
        py = freeSpot(taken, px, clamp(y, E.t, H - PIN - E.b));
        e.childNodes[1].style.transform = 'rotate(' + Math.round(Math.atan2(y - py, x - px) * 180 / Math.PI) + 'deg) translateX(21px)';
      }
      e.style.transform = 'translate(' + px + 'px,' + py + 'px)';
    }
    function place(asks) {
      var c = here(), kids = pins.childNodes, cv = engine.canvas, taken = [];
      root.style.left = (cv.offsetLeft || 0) + 'px'; root.style.top = (cv.offsetTop || 0) + 'px';
      root.style.width = engine.cssW + 'px'; root.style.height = engine.cssH + 'px';
      asks.forEach(function (it, i) { pin(kids[2 * i + 1], it, put(kids[2 * i], it.a), taken); });
      if (!c) return;
      var it = c.id && byId(c.id);
      placeCard(put(c.draft ? kids[2 * asks.length] : kids[2 * asks.indexOf(it)], c.draft || it.a));
    }
    function placeCard(at) {
      var W = engine.cssW, H = engine.cssH;
      var card = box.childNodes[0], w = Math.min(CARD_W, W - 2 * GAP), h = card.offsetHeight, x = at.x, y = at.y + PIN + GAP;
      // телефон: угорі, бо знизу виїде клавіатура; інакше під шматочком, а не вміщується — збоку, щоб його було видно
      if (W < 700) y = GAP;
      else if (y + h > H - GAP) { y = at.top; x = at.right + w + PIN + 2 * GAP < W ? at.right + PIN + GAP : at.x - w - GAP; }
      card.style.width = w + 'px';
      card.style.transform = 'translate(' + Math.round(clamp(x, GAP, W - w - GAP)) + 'px,' + Math.round(clamp(y, GAP, Math.max(GAP, H - h - GAP))) + 'px)';
    }

    function paintList() {
      var html = listed ? '<div class="ask-list" role="dialog" aria-label="Питання на дошці">' + listHtml(all(), listed.more) + '</div>' : '';
      if (html === rolled) return;
      rolled = html; roll.innerHTML = html;
    }
    function sync() { if (listed || rolled) paintList(); paintCard(); var asks = list(); paintPins(asks); place(asks); }
    function focus() { var ta = box.querySelector('textarea'); if (ta && (!open || open.draft)) ta.focus(); }
    function close() { var was = open; open = null; listed = null; sync(); if (was && was.draft && o.onClose) o.onClose(); }
    function show(id) {
      var it = byId(id);
      if (!it) return;
      listed = null;
      open = { id: id, sl: engine.slide.id };
      if (fresh(it)) o.seen.add(seenKey(it));
      sync();
    }

    var DO = {
      close: close,
      send: function (text) { if (text) { engine.addAsk(open.draft, text); close(); } else focus(); },
      reply: function (text) { if (text) { engine.editAsk(open.id, { re: text, reAt: Date.now(), ok: undefined }); close(); } },
      solve: function () { engine.editAsk(open.id, { ok: 1 }); close(); },
      again: function () { engine.editAsk(open.id, { ok: 0 }); close(); },
      more: function () { listed.more = !listed.more; sync(); },
      del: function () { engine.removeAsk(open.id); close(); }
    };
    function act(name) { var ta = box.querySelector('textarea'); DO[name](ta ? ta.value.trim() : ''); }

    /** Показати питання, де б на дошці воно не було: той слайд, те місце, відкрита картка. */
    function find(id) {
      var q = all().filter(function (x) { return x.it.id === id; })[0];
      if (!q) return;
      o.go(q.sl, q.it);
      show(id);
    }
    root.addEventListener('click', function (e) {
      var p = e.target.closest('[data-ask]'), b = e.target.closest('[data-ask-do]'), li = e.target.closest('[data-ask-go]');
      if (b) act(b.getAttribute('data-ask-do'));
      else if (li) find(li.getAttribute('data-ask-go'));
      else if (p) {
        var id = p.getAttribute('data-ask');
        if (p.classList.contains('is-far')) find(id); else if (open && open.id === id) close(); else show(id);
      }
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
      sync: sync, find: find,
      /** Скільки питань на дошці: { open, answered, solved }. */
      tally: function () {
        var n = { open: 0, answered: 0, solved: 0 };
        all().forEach(function (q) { n[state(q.it)]++; });
        return n;
      },
      /** Список усіх питань; одне-єдине — одразу воно. Вдруге — сховати. */
      list: function () {
        var qs = all();
        if (qs.length === 1) { find(qs[0].it.id); return; }
        var on = !listed; close();
        if (on) { listed = {}; sync(); }
      },
      /** Нове питання під шматочком a. Вибрали інше місце, поки писали, — набране лишається. */
      compose: function (a) {
        open = { draft: a, sl: engine.slide.id, typed: open && open.draft ? open.typed : null };
        drawn = ''; sync(); focus();
      },
      /** Номери питань, відповіді на які учень ще не бачив. */
      answers: function () { return all().filter(function (q) { return fresh(q.it); }).map(function (q) { return q.it.id; }); }
    };
  }

  window.Asks = { layer: layer };
})();
