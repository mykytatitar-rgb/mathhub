/* Сторінка уроку для учня — на тому самому рушії, що й дошка репетитора.

   Досі учень бачив спрощену копію: кабінет складав окрему сторінку й
   перевидавав її після змін. Тепер учень відкриває справжню дошку:
   стан береться прямо з бази (знімок плюс дії після нього), зміни
   репетитора приходять живим каналом, а написане учнем записується в той
   самий журнал дій, що й у репетитора. Однаковий рушій — однакова картинка:
   точки, побудови, тіла, графіки виглядають так само, як у кабінеті.

   Що дозволено учневі: бачити відкриті слайди й писати поверх них. Своє
   він може рухати, змінювати й стирати; дошку репетитора — лише бачити.
   Це тримає і сам рушій (opts.canEdit), і база, яка перевіряє кожну дію.

   Сторінку запускає share.html через StudentBoard.start(env) — у env усе,
   що стосується мережі: виклики бази, живий канал, завантаження фото. */

(function () {
  'use strict';

  var SB = {};
  var core = function () { return window.BoardCore; };

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  /** Текст, який написала людина: дріб у ньому — з рискою. */
  function say(s) { return window.Frac ? window.Frac.html(s) : esc(s); }
  function el(id) { return document.getElementById(id); }
  // палець — головний вказівник: телефон чи планшет, клавіатура на екрані
  function fingers() {
    try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
    catch (e) { return false; }
  }

  var COLORS = ['#0D2149', '#4B3FDB', '#E24A4A', '#16A34A', '#F2A93B', '#8B5CF6', '#DB2777', '#64748B'];
  var WIDTHS = [2, 4, 7];
  var ERASERS = [14, 28, 56];          // розмір гумки, px на екрані
  /* Іконки — ті самі, що в кабінеті (assets/js/icons.js); сторінка учня бере файли лише з share/engine. */
  var ICONS = {
    'hand': '<path d="M10 11V4.8a1.6 1.6 0 0 1 3.2 0V11"/><path d="M13.2 11V3.6a1.6 1.6 0 0 1 3.2 0V11"/><path d="M16.4 11.5V6.8a1.6 1.6 0 0 1 3.2 0V15a6 6 0 0 1-6 6h-1.7a5 5 0 0 1-3.6-1.5l-3.8-3.9a1.7 1.7 0 0 1 2.3-2.4L10 15.5V6.4a1.6 1.6 0 0 1 3.2 0"/>',
    'select': '<path d="M5 3l14 8-6.2 1.6L10.5 19z"/>',
    'pen': '<path d="M3 21l1.2-4.2L15.5 5.5a2.1 2.1 0 0 1 3 3L7.2 19.8z"/><path d="M13.5 7.5l3 3"/>',
    'eraser': '<path d="M8.5 20H20"/><path d="M15.5 4.5 20 9a1.7 1.7 0 0 1 0 2.4L12.4 19a1.7 1.7 0 0 1-2.4 0l-5-5a1.7 1.7 0 0 1 0-2.4l8.1-7.1a1.7 1.7 0 0 1 2.4 0z"/><path d="M8 8.5 15.5 16"/>',
    'text': '<path d="M4 6V4h16v2"/><path d="M12 4v16"/><path d="M8.5 20h7"/>',
    'figs': '<path d="M8.2 3.5 13.4 12H3z"/><rect x="12.5" y="12.5" width="8.5" height="8" rx="1.6"/><circle cx="17" cy="7" r="3.6"/>',
    'ask': '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.3a2.8 2.8 0 1 1 4.100 2.700c-1 .55-1.400 1.100-1.400 2.100M12 17v.1"/>',
    'shape:rect': '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/>',
    'shape:circle': '<circle cx="12" cy="12" r="8.5"/>',
    'point': '<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="8"/>',
    'link': '<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="6" r="2.6"/><path d="M7.9 16.1 16.1 7.9"/>',
    'image': '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="10" r="1.8"/><path d="m3.5 17 4.8-4.3a2 2 0 0 1 2.7 0l3.4 3.1 2-1.7a2 2 0 0 1 2.6 0l1.5 1.3"/>',
    'camera': '<path d="M3 8.5a2 2 0 0 1 2-2h2.3l1.5-2.2h6.4l1.5 2.2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.6"/>',
    'trash': '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M5.5 7l1 12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2l1-12M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
    'undo': '<path d="M4 8h9a5.5 5.5 0 0 1 0 11H8"/><path d="M8 4 4 8l4 4"/>',
    'redo': '<path d="M20 8h-9a5.5 5.5 0 0 0 0 11h5"/><path d="M16 4l4 4-4 4"/>',
    'left': '<path d="M15 5l-7 7 7 7"/>',
    'right': '<path d="M9 5l7 7-7 7"/>',
    'back': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'minus': '<path d="M5 12h14"/>',
    'fit': '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
    'shape:tri-right': '<path d="M5 4.5v15h15z"/>'
  };
  function icon(name) {
    return '<svg class="sb-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }
  /* Панель: групи через риску. Фігури — одна кнопка, які саме — у рядку налаштувань, як у кабінеті. */
  var TOOLS = [
    [['hand', 'Рух по полотну (або пробіл)'], ['select', 'Вибрати й пересунути своє']],
    [['pen', 'Олівець'], ['eraser', 'Гумка — стирає лише ваше'], ['text', 'Текст'], ['figs', 'Фігури, точки, відрізки']]
  ];
  var FIGURES = [
    ['shape:rect', 'Прямокутник'],
    ['shape:circle', 'Коло'],
    ['shape:tri-right', 'Прямокутний трикутник'],
    ['point', 'Точка'],
    ['link', 'Відрізок між точками']
  ];
  var LINE = '<span class="sb-line"></span>';
  function toolButton(t) {
    return '<button class="sb-tl" data-tool="' + t[0] + '" title="' + esc(t[1]) + '" aria-label="' + esc(t[1]) + '">' + icon(t[0]) + '</button>';
  }

  /** Те, що під дошкою: конспект, матеріали, домашнє. key — розділ, name — підпис кнопки, n — скільки. */
  SB.sections = function (meta, canWrite) {
    var secs = [];
    /* Перенос рядка — всередині підпису: на телефоні підпис ховаємо
       (його заступає кнопка), і текст не починається з порожнього рядка. */
    if (meta.notes) {
      secs.push({ key: 'notes', name: 'Конспект', n: 0, html:
        '<div class="sb-note sb-sec" data-sec="notes"><b class="sb-lbl">Конспект уроку:\n</b>' + say(meta.notes) + '</div>' });
    }

    if (meta.materials && meta.materials.length) {
      secs.push({ key: 'mats', name: 'Матеріали', n: meta.materials.length, html:
        '<div class="sb-extra sb-sec" data-sec="mats"><h3>Матеріали</h3>' + meta.materials.map(function (m) {
        return '<div class="sb-hw"><b>' + say(m.title) + '</b>' +
          (m.note ? '<div class="sb-desc">' + say(m.note) + '</div>' : '') +
          ((m.rules || []).length
            ? '<div class="sb-sheet">' + m.rules.map(function (r) {
                return '<div class="sb-rule"><div class="sb-rule__h">' + say(r.title || 'Правило') + '</div>' +
                  (r.plot ? '<div>' + r.plot + '</div>' : '') +
                  (r.f ? '<div class="sb-rule__f">' + r.f + '</div>' : '') +
                  (r.ex ? '<div class="sb-rule__e">' + r.ex + '</div>' : '') + '</div>';
              }).join('') + '</div>'
            : '') +
          (m.url ? '<div class="sb-meta"><a href="' + esc(m.url) + '" target="_blank" rel="noopener">Відкрити посилання</a></div>' : '') +
          ((m.files || []).length
            ? '<div class="sb-mats">' + m.files.map(function (f) {
                return '<a class="sb-matf" href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.name) + '</a>';
              }).join('') + '</div>'
            : '') +
          '</div>';
      }).join('') + '</div>' });
    }

    if (meta.homework && meta.homework.length) {
      secs.push({ key: 'hw', name: 'Домашнє', n: meta.homework.length, html:
        '<div class="sb-extra sb-sec" data-sec="hw"><h3>Домашнє завдання</h3>' + meta.homework.map(function (h) {
        return '<div class="sb-hw"><b>' + say(h.title) + '</b>' +
          '<div class="sb-meta">' + (h.due ? 'до ' + esc(h.due) : '') +
            (h.sent ? ' · <span class="sb-sent">надіслано ' + h.sent + '</span>' : '') + '</div>' +
          (h.desc ? '<div class="sb-desc">' + say(h.desc) + '</div>' : '') +
          (h.feedback ? '<div class="sb-meta">Відгук: ' + say(h.feedback) + '</div>' : '') +
          '<div class="sb-shots">' + (h.photos || []).map(function (k) {
            var u = (meta.images || {})[k];
            return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img alt="Фото завдання" src="' + esc(u) + '"></a>' : '';
          }).join('') + '</div>' +
          (canWrite
            ? '<label class="sb-add"><input type="file" accept="image/*" multiple data-hw="' + esc(h.id || '') + '">' +
              '<span>+ Додати фото розвʼязання</span></label>' +
              /* На телефоні — одразу камера: розвʼязання в зошиті фотографують,
                 а не шукають у галереї. capture відкриває її без вибору. */
              '<label class="sb-add sb-cam"><input type="file" accept="image/*" capture="environment" data-hw="' +
                esc(h.id || '') + '"><span>Сфотографувати</span></label>'
            : '') +
          '</div>';
      }).join('') + '</div>' });
    }
    return secs;
  };

  /* ============================================================
     Вигляд
     ============================================================ */

  var CSS =
    '*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Manrope,"Segoe UI",system-ui,sans-serif;background:#F6F5FB;color:#17163A}' +
    '.sb{display:flex;flex-direction:column;height:100%}' +
    '.sb-top{display:flex;align-items:center;gap:14px;padding:10px 16px;background:#fff;border-bottom:1px solid #E7E5F2;flex-wrap:wrap}' +
    '.sb-ttl{font-weight:750;font-size:16px}.sb-sub{font-size:13px;color:#4A4870;margin-top:2px}' +
    '.sb-sp{margin-left:auto;display:flex;align-items:center;gap:8px}' +
    '.sb-i{width:20px;height:20px;flex:none;display:block}' +
    '.sb-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;min-width:38px;border:1px solid #DDDAEC;background:#fff;border-radius:11px;padding:0 13px;font:inherit;font-size:14px;font-weight:650;cursor:pointer;color:#2B2950}.sb-btn.sq{padding:0}' +
    '.sb-pair{display:flex;align-items:center;border:1px solid #DDDAEC;border-radius:11px;background:#fff}.sb-pair .sb-btn{border:0;background:none}.sb-pair .sb-btn:hover{background:#F1EFFE}' +
    '.sb-btn:hover{background:#F1EFFE;border-color:#C9C3F3;color:#3A31B0}.sb-btn:disabled{color:#B9B7CC;cursor:default;background:none}' +
    '.sb-pos{font-size:14px;font-weight:700;min-width:46px;font-variant-numeric:tabular-nums;text-align:center}' +
    '.sb-body{flex:1;position:relative;min-height:0}' +
    '.sb-body canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;background:#fff}' +
    '.sb-name{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:16px;font-weight:650;color:#4A4870;pointer-events:none}.sb-name[hidden]{display:none}' +
    '.sb-tools,.sb-opts,.sb-zoom{background:#fff;border:1px solid #E7E5F2;box-shadow:0 4px 18px rgba(23,22,58,.09);z-index:3}' +
    '.sb-tools{position:absolute;left:12px;top:50%;transform:translateY(-50%);border-radius:16px;padding:6px;display:flex;flex-direction:column;gap:4px;max-height:calc(100% - 24px);overflow-y:auto;scrollbar-width:none}.sb-tools::-webkit-scrollbar{display:none}' +
    '.sb-tl{flex:none;width:42px;height:42px;padding:0;border:0;background:none;border-radius:11px;cursor:pointer;color:#2B2950;display:flex;align-items:center;justify-content:center}.sb-tl .sb-i{width:22px;height:22px}' +
    '.sb-tl:hover{background:#F1EFFE;color:#3A31B0}.sb-tl.on{background:#4B3FDB;color:#fff}' +
    '.sb-line{flex:none;background:#E7E5F2}.sb-tools .sb-line{height:1px;margin:3px 6px}.sb-opts .sb-line{width:1px;height:24px}' +
    '.sb-tl[data-tool="ask"]{color:#6D28D9;background:#F1E9FF}.sb-tl[data-tool="ask"].on{background:#6D28D9;color:#fff}' +
    '.sb-ans[hidden]{display:none}.sb-ans{white-space:nowrap}.sb-ans .sb-i{color:#6D28D9}.sb-ans.is-new{background:#0B8A4F;border-color:#0B8A4F;color:#fff}.sb-ans.is-new .sb-i{color:#fff}.sb-ans.is-new:hover{background:#08703F}' +
    '.sb-opts{position:absolute;left:80px;bottom:14px;border-radius:14px;padding:6px 8px;display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 270px)}.sb-opts:empty{display:none}' +
    '.sb-grp{display:flex;align-items:center;flex-wrap:wrap;gap:2px}.sb-opts .sb-tl{width:36px;height:36px}' +
    '.sb-sw{width:32px;height:32px;border:0;background:none;padding:0;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center}.sb-sw i{width:22px;height:22px;border-radius:50%;background:currentColor}.sb-sw.on i{width:18px;height:18px;box-shadow:0 0 0 2px #fff,0 0 0 4px currentColor}' +
    '.sb-wd{width:36px;height:36px;padding:0;border:0;background:none;cursor:pointer;border-radius:10px;display:flex;align-items:center;justify-content:center}.sb-wd.on,.sb-wd:hover{background:#F1EFFE}' +
    '.sb-wd i{display:block;width:18px;background:#2B2950;border-radius:99px}' +
    '.sb-zoom{position:absolute;right:14px;bottom:14px;border-radius:14px;padding:4px;display:flex;align-items:center}' +
    '.sb-zoom button{width:38px;height:38px;padding:0;border:0;background:none;border-radius:10px;cursor:pointer;color:#2B2950;display:flex;align-items:center;justify-content:center}.sb-zoom button:hover{background:#F1EFFE}' +
    '.sb-zv{min-width:46px;text-align:center;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}' +
    '.sb-rail{flex:0 0 auto;display:flex;gap:8px;padding:9px 14px;background:#fff;border-top:1px solid #E7E5F2;overflow-x:auto}' +
    '.sb-sc{flex:0 0 auto;min-height:34px;border:1px solid #DDDAEC;background:#fff;border-radius:10px;padding:0 14px;cursor:pointer;font:inherit;font-size:14px;font-weight:650;color:#2B2950;white-space:nowrap}.sb-sc:hover{background:#F7F6FD}.sb-sc.on{border-color:#4B3FDB;color:#3A31B0;background:#F1EFFE}' +
    '.sb-tag{flex:0 0 auto;align-self:center;font-size:13px;font-weight:700;color:#4A4870;padding:0 2px 0 12px;border-left:1px solid #DDDAEC;white-space:nowrap}.sb-tag:first-child{border-left:0;padding-left:0}.sb-tag.hw{color:#B06A10}' +
    '.sb-note{padding:10px 16px;background:#F7F6FD;border-top:1px solid #E7E5F2;font-size:15px;line-height:1.6;white-space:pre-wrap}' +
    '.sb-extra{max-height:34vh;overflow-y:auto;border-top:1px solid #E7E5F2;background:#fff}' +
    '.sb-extra h3{margin:0;padding:12px 16px 6px;font-size:15px;color:#17163A}' +
    '.sb-hw{padding:10px 16px 14px;border-bottom:1px solid #E7E5F2}.sb-hw:last-child{border-bottom:0}.sb-hw b{font-size:15px}' +
    '.sb-meta{font-size:13px;color:#4A4870;margin-top:3px}.sb-sent{color:#0B7A45;font-weight:700}' +
    '.sb-desc{font-size:15px;line-height:1.6;margin-top:7px;white-space:pre-wrap;background:#F1EFFE;padding:10px 12px;border-radius:10px}' +
    '.sb-shots{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}.sb-shots a{display:block;width:90px;height:90px;border:1.5px solid #E7E5F2;border-radius:10px;overflow:hidden}.sb-shots img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.sb-add{display:inline-block;margin-top:9px;cursor:pointer}.sb-add input{display:none}.sb-add span{display:inline-block;border:1px dashed #A79FEA;border-radius:11px;padding:8px 14px;font-size:14px;font-weight:650;color:#3A31B0;background:#F7F6FD}.sb-add.busy span{opacity:.55}.sb-cam{margin-left:6px}@media (pointer:fine){.sb-cam,.sb-camtl{display:none}}' +
    '.sb-mats{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}.sb-matf{display:inline-block;border:1.5px solid #E7E5F2;border-radius:10px;padding:7px 13px;font-size:14px;font-weight:650;color:#3A31B0;text-decoration:none;background:#fff}' +
    '.sb-sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:10px}' +
    '.sb-rule{border:1px solid #E7E5F2;border-radius:12px;padding:10px;background:#fff}.sb-rule__h{font-weight:700;font-size:12px;color:#3A31B0;margin-bottom:7px}' +
    '.sb-rule__f{text-align:center;font-size:17px;padding:9px 8px;background:#F7F6FD;border-radius:9px;overflow-x:auto}' +
    '.sb-rule__e{text-align:center;font-size:13px;padding:6px 8px;margin-top:6px;background:#E9F8F0;border-radius:9px}' +
    '.mf{font-family:"Source Serif 4","Cambria Math",Georgia,serif;font-weight:600}.mf .mf-v{font-style:italic}.mf sup,.mf sub{font-size:.66em;line-height:1}' +
    '.sb-tin{position:absolute;z-index:6;min-width:170px;min-height:34px;border:2px solid #4B3FDB;border-radius:8px;padding:5px 8px;font-family:inherit;font-weight:500;line-height:1.25;background:rgba(255,255,255,.97);outline:none;resize:none;overflow:hidden}' +
    '.sb-del{position:absolute;right:14px;top:12px;z-index:4;color:#B42318;border-color:#F3C4C4;box-shadow:0 4px 18px rgba(23,22,58,.09)}.sb-del[hidden]{display:none}' +
    '.sb-toast{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);background:#17163A;color:#fff;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:600;opacity:0;transition:opacity .2s;pointer-events:none;z-index:9}.sb-toast.show{opacity:1}' +
    '.sb-back{text-decoration:none;white-space:nowrap;color:#3A31B0}.sb-narrow{display:none}.sb-chips{display:none}' +
    /* Під пальцем: кнопки — щонайменше 40 px, а лежачи сторінка тягнеться
       під виріз телефона (viewport-fit=cover) — шапку, стрічку й кнопки над
       полотном відсуваємо від нього. Мишею цього блоку немає зовсім. */
    '@media (pointer:coarse){' +
      '.sb{padding-bottom:env(safe-area-inset-bottom);background:#fff}' +
      '.sb-top{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}' +
      '.sb-rail{padding-left:max(14px,env(safe-area-inset-left));padding-right:max(14px,env(safe-area-inset-right))}' +
      '.sb-tools{left:calc(12px + env(safe-area-inset-left))}.sb-opts{left:calc(80px + env(safe-area-inset-left))}' +
      '.sb-zoom{right:calc(14px + env(safe-area-inset-right))}.sb-del{right:calc(14px + env(safe-area-inset-right))}' +
      '.sb-toast{bottom:calc(74px + env(safe-area-inset-bottom))}' +
      '.sb-btn{min-height:40px;min-width:40px}.sb-sc,.sb-zoom button{min-height:40px}.sb-sw,.sb-wd,.sb-opts .sb-tl{width:40px;height:40px}' +
      '.sb-matf,.sb-add span{min-height:40px;display:inline-flex;align-items:center}' +
    '}' +
    '@media(max-width:640px){.sb-top{padding:8px 10px}.sb-sp{width:100%;justify-content:space-between}.sb-tools{left:8px;padding:4px}.sb-tl{width:40px;height:40px}.sb-opts{left:64px;bottom:66px;max-width:calc(100% - 72px)}.sb-opts .sb-line{display:none}.sb-opts .sb-grp{gap:0}.sb-opts .sb-sw{width:36px}.sb-zoom{bottom:10px}.sb-btn{padding:0 10px}}' +
    /* Телефон — і стоячи, і лежачи. Полотно — головне: шапка коротша,
       а конспект, матеріали й домашнє згорнуті в рядок кнопок із лічильниками.
       Розгорнуте — одне за раз і не вище 40% екрана; досі все це стояло
       під дошкою відкритим і стискало її до смужки. */
    '@media (max-width:640px),(max-height:500px) and (pointer:coarse){' +
      '.sb-top{gap:8px 10px}.sb-head{flex:1 1 0;min-width:0}.sb-ttl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sb-sub{display:none}' +
      '.sb-wide{display:none}.sb-narrow{display:inline}' +
      '#sb-panels{flex:0 0 auto;background:#fff;border-top:1px solid #E7E5F2}#sb-panels:empty{display:none}' +
      '.sb-chips{display:flex;gap:8px;padding:7px 10px;padding:7px max(10px,env(safe-area-inset-right)) 7px max(10px,env(safe-area-inset-left));overflow-x:auto;scrollbar-width:none}.sb-chips::-webkit-scrollbar{display:none}' +
      '.sb-chip{flex:0 0 auto;min-height:38px;padding:0 12px;border:1.5px solid #E7E5F2;border-radius:999px;background:#fff;font:inherit;font-size:13px;font-weight:700;color:#3D3B63;cursor:pointer;white-space:nowrap}' +
      '.sb-chip .sb-n{color:#7E90AE;font-weight:650}.sb-chip.hw{color:#B06A10}' +
      '.sb-chip.on{border-color:#4B3FDB;background:#F1EFFE;color:#3A31B0}.sb-chip.on .sb-n{color:#3A31B0}' +
      '.sb-sec{display:none}' +
      '#sb-panels[data-open="notes"] [data-sec="notes"],#sb-panels[data-open="mats"] [data-sec="mats"],#sb-panels[data-open="hw"] [data-sec="hw"]{display:block}' +
      /* svh — висота екрана з усіма панелями браузера: vh на iPhone рахується
         без них, і розділ виходив вищим, ніж здавалося. vh — для старих браузерів. */
      '#sb-panels[data-open] .sb-secs{max-height:40vh;max-height:40svh;overflow-y:auto;overscroll-behavior:contain;border-top:1px solid #E7E5F2;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}' +
      '.sb-extra{max-height:none;overflow:visible;border-top:0}.sb-extra h3,.sb-lbl{display:none}.sb-note{border-top:0}' +
      '.sb-note,.sb-desc,.sb-matf,.sb-meta,.sb-hw b{overflow-wrap:anywhere}.sb-rule svg{max-width:100%;height:auto}' +
    '}' +
    /* Лежачи шапка, стрічка й рядок кнопок уже забирають половину висоти, і
       розділ, що відсуває полотно, лишав від дошки кілька пікселів. Тут він
       розгортається поверх дошки — аркушем над рядком кнопок, до самої шапки,
       а полотно свого розміру не міняє: згорнули — і дошка та сама. */
    '@media (max-height:500px) and (pointer:coarse){' +
      '#sb-panels{position:relative}' +
      '#sb-panels[data-open] .sb-secs{position:absolute;left:0;right:0;bottom:100%;z-index:7;background:#fff;' +
        'box-shadow:0 -10px 28px rgba(23,22,58,.14);' +
        'max-height:calc(100vh - 124px - env(safe-area-inset-bottom));max-height:calc(100svh - 124px - env(safe-area-inset-bottom))}' +
    '}';

  /* ============================================================
     Старт
     ============================================================ */

  SB.start = function (env) {
    var token = env.token;
    var canWrite = !!env.row.can_write;
    var meta = env.meta || {};

    /* ---------- Розмітка ---------- */

    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    env.root.innerHTML =
      '<div class="sb">' +
        '<div class="sb-top">' +
          /* «До розкладу» — перша кнопка шапки, а не плаваюча поверх сторінки:
             плаваюча на компʼютері лежала на назві уроку, а на телефоні — на
             стрічці слайдів і масштабі. На телефоні підпис коротший.
             Відстань між стрілкою й підписом — gap кнопки. */
          (env.back
            ? '<a class="sb-btn sb-back" id="sb-back" href="' + esc(env.back) + '" aria-label="Мій розклад">' +
                icon('back') + '<span class="sb-wide">Мій розклад</span><span class="sb-narrow">Розклад</span></a>'
            : '') +
          '<div class="sb-head"><div class="sb-ttl">' + say(meta.title || 'Урок') + '</div>' +
          '<div class="sb-sub">' + esc([meta.student, meta.date].filter(Boolean).join(' · ')) + '</div></div>' +
          '<div class="sb-sp">' +
            '<button class="sb-btn sb-ans" id="sb-ans" hidden></button>' +
            (canWrite
              ? '<span class="sb-pair"><button class="sb-btn sq" id="sb-undo" title="Скасувати (Ctrl+Z)" aria-label="Скасувати" disabled>' + icon('undo') + '</button>' +
                '<button class="sb-btn sq" id="sb-redo" title="Повернути (Ctrl+Y)" aria-label="Повернути" disabled>' + icon('redo') + '</button></span>'
              : '') +
            // між стрілками — номер слайда, тож підписи їм не потрібні
            '<span class="sb-pair"><button class="sb-btn sq" id="sb-prev" title="Попередній слайд" aria-label="Попередній слайд">' + icon('left') + '</button>' +
            '<span class="sb-pos" id="sb-pos"></span>' +
            '<button class="sb-btn sq" id="sb-next" title="Наступний слайд" aria-label="Наступний слайд">' + icon('right') + '</button></span>' +
          '</div>' +
        '</div>' +
        '<div class="sb-body" id="sb-body">' +
          '<canvas id="sb-canvas"></canvas>' +
          '<div class="sb-name" id="sb-name" hidden>Слайдів поки немає</div>' +
          (canWrite
            ? '<div class="sb-tools" id="sb-tools">' +
                TOOLS.map(function (g) { return g.map(toolButton).join('') + LINE; }).join('') +
                '<label class="sb-tl" title="Додати фото або скріншот (можна Ctrl+V)">' + icon('image') +
                  '<input type="file" accept="image/*" multiple hidden id="sb-pic"></label>' +
                /* Телефон: розвʼязання в зошиті фотографують просто зараз —
                   камера одразу, без вибору джерела. Мишею кнопки немає. */
                '<label class="sb-tl sb-camtl" title="Сфотографувати">' + icon('camera') +
                  '<input type="file" accept="image/*" capture="environment" hidden id="sb-cam"></label>' +
                LINE + toolButton(['ask', 'Питання чи нотатка під будь-яким шматочком дошки']) +
              '</div>' +
              '<div class="sb-opts" id="sb-opts"></div>' +
              /* На телефоні клавіші Delete немає, а гумка бере лише штрихи:
                 зайве фото, фігуру чи текст інакше було не прибрати. */
              '<button class="sb-btn sb-del" id="sb-del" hidden>' + icon('trash') + 'Видалити</button>'
            : '') +
          '<div class="sb-zoom"><button id="sb-zo" title="Віддалити" aria-label="Віддалити">' + icon('minus') + '</button><span class="sb-zv" id="sb-zv">100%</span>' +
            '<button id="sb-zi" title="Наблизити" aria-label="Наблизити">' + icon('plus') + '</button>' +
            '<button id="sb-zf" title="Вмістити все" aria-label="Вмістити все">' + icon('fit') + '</button></div>' +
        '</div>' +
        '<div class="sb-rail" id="sb-rail"></div>' +
        '<div id="sb-panels"></div>' +
      '</div>' +
      '<div class="sb-toast" id="sb-toast"></div>';

    var toastTimer = null;
    function toast(text) {
      var t = el('sb-toast');
      t.textContent = text;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
    }

    /* ---------- Стан ---------- */

    var board = { slides: (env.row.data && env.row.data.slides) || [] };
    var base = null;                 // що відомо серверу — від нього рахуємо свої зміни
    var after = 0;                   // номер останньої прочитаної дії
    var localSrc = {};               // свіжі фото учня, ще без адреси в сховищі репетитора
    var idx = 0;

    function visible() {
      return board.slides.filter(function (s) { return !(s.hidden === 1 || s.hidden === true); });
    }

    function slideById(id) {
      for (var i = 0; i < board.slides.length; i++) if (board.slides[i].id === id) return board.slides[i];
      return null;
    }

    function findItem(state, sid, id) {
      var sl = null;
      (state.slides || []).forEach(function (s) { if (s.id === sid) sl = s; });
      if (!sl) return null;
      for (var i = 0; i < (sl.items || []).length; i++) if (sl.items[i].id === id) return sl.items[i];
      return null;
    }

    /** Хто власник обʼєкта в стані: true — учень, false — репетитор, null — немає. */
    function ownerIn(state) {
      return function (id) {
        var found = null;
        (state.slides || []).some(function (sl) {
          return (sl.items || []).some(function (it) {
            if (it && it.id === id) { found = it.by === 'student'; return true; }
            return false;
          });
        });
        return found;
      };
    }

    /* ---------- Рушій ---------- */

    Board.imageSource = function (key, item) {
      // src — адреса обкладинки; самого відео (it.m) вона не стосується
      if (item && item.src && key === item.k) return item.src;
      if (localSrc[key]) return localSrc[key];
      if (meta.images && meta.images[key]) return meta.images[key];
      return env.API + '/storage/v1/object/public/shares/' + encodeURIComponent(env.uid) + '/' +
        encodeURIComponent(token) + '/img/' + encodeURIComponent(key);
    };

    var engine = new Board(el('sb-canvas'), {
      readOnly: !canWrite,
      // сцени «Візуалізувати»: веде репетитор, учень може відчепитися й покрутити сам
      sceneRole: 'student',
      /* Своє — позначене учнівським або ще не відоме серверу (щойно
         намальоване, до відправки). Усе, що прийшло від репетитора, серверу
         відоме й позначки учня не має. */
      canEdit: function (it) {
        if (!it) return false;
        if (it.by === 'student') return true;
        var cur = currentSlide();
        return !!(base && cur && !findItem(base, cur.id, it.id));
      },
      onChange: function () { scheduleSend(); paintAnswers(); },
      onSelect: function (sel) {
        var d = el('sb-del');
        if (d) d.hidden = !(sel && sel.length);
      },
      onViewChange: paintZoom,
      onToolChange: paintTools,
      onTextPlace: placeText,
      onAsk: function (a) { asks.compose(a); },
      // свій курсор — репетиторові, як у Miro (лише коли він на дошці)
      onCursor: function (w, sid) { if (pres) pres.cursor(w, sid); }
    });
    /* Питання під шматочком дошки (asks.js). Надіслали чи передумали — у руці
       знов те, чим писали. Яких відповідей ще не читали, памʼятає цей пристрій. */
    var ASKED = 'vektor.sb.answers.' + token, handBefore = 'pen';
    var answersRead = [];
    try { answersRead = JSON.parse(localStorage.getItem(ASKED) || '[]') || []; } catch (e) { /* як уперше */ }
    var asks = !window.Asks ? null : window.Asks.layer(engine, {
      me: 'student',
      slides: function () { return visible().map(function (s, i) { return { s: s, name: s.title || 'Слайд ' + (i + 1) }; }); },
      go: function (sl, it) {
        var a = it.a;
        if (engine.slide.id !== sl) go(visible().indexOf(slideById(sl)), false);
        engine.showBounds({ x1: a[0] - 150, y1: a[1] - 100, x2: a[2] + 150, y2: a[3] + 250 }, 1);
      },
      edge: function () { return { l: canWrite ? 80 : 10, r: 16, t: 16, b: 70 }; },
      seen: {
        has: function (k) { return answersRead.indexOf(k) >= 0; },
        add: function (k) {
          answersRead = answersRead.concat(k).slice(-300);
          try { localStorage.setItem(ASKED, JSON.stringify(answersRead)); } catch (e) {}
          paintAnswers();
        }
      },
      onClose: function () { take(handBefore); }
    });
    /** Кнопка в шапці: «Відповідь · 1» — репетитор відповів, а учень ще не читав; інакше «Питання» — список усіх. */
    function paintAnswers() {
      var b = el('sb-ans'), news = asks ? asks.answers() : [], n = asks ? asks.tally() : { open: 0, answered: 0, solved: 0 };
      b.hidden = !(n.open + n.answered + n.solved);
      b.classList.toggle('is-new', !!news.length);
      b.innerHTML = icon('ask') + (news.length ? (news.length === 1 ? 'Відповідь' : 'Відповіді') + ' · ' + news.length : 'Питання');
      return news;
    }
    el('sb-ans').onclick = function () {
      var next = paintAnswers()[0];
      if (next) asks.find(next); else asks.list();
    };
    var pres = null;                 // хто ще на дошці — див. startPresence
    engine.color = COLORS[0];
    engine.width = WIDTHS[0];
    engine.setEraserSize(ERASERS[1]);
    SB.engine = engine;              // для перевірки на стенді
    /* Де учень на дошці: слайд і видима частина. Їх несе позначка «ще тут»
       (share.html, share/engine/visits.js) — кабінет показує, де він був. */
    SB.place = function () { var s = currentSlide(); return s && { sl: s.id, v: engine.viewRect() }; };
    if (canWrite) engine.setTool('pen'); else engine.setTool('hand');

    /* ---------- Слайди ---------- */

    var SAVE_KEY = 'vektor.sb.view.' + token;

    function go(i, keepView) {
      var list = visible();
      el('sb-name').hidden = !!list.length;
      if (!list.length) {
        el('sb-pos').textContent = '—';
        paintRail();
        return;
      }
      idx = Math.max(0, Math.min(i, list.length - 1));
      var s = list[idx];
      s.items = s.items || [];
      engine.setSlide(s, keepView);
      if (pres) pres.slide(s.id);
      el('sb-pos').textContent = (idx + 1) + ' / ' + list.length;
      el('sb-prev').disabled = idx === 0;
      el('sb-next').disabled = idx === list.length - 1;
      paintRail();
      paintZoom();
      try { localStorage.setItem(SAVE_KEY, s.id); } catch (e) {}
    }

    function currentSlide() { return visible()[idx] || null; }

    function paintRail() {
      var list = visible();
      paintAnswers();
      var html = '', lastKind = null;
      list.forEach(function (s, i) {
        var kind = s.kind === 'hw' ? 'hw' : 'lesson';
        if (kind !== lastKind) {
          html += '<span class="sb-tag' + (kind === 'hw' ? ' hw' : '') + '">' + (kind === 'hw' ? 'ДЗ' : 'Урок') + '</span>';
          lastKind = kind;
        }
        html += '<button class="sb-sc' + (i === idx ? ' on' : '') + '" data-go="' + i + '">' +
          say(s.title || ('Слайд ' + (i + 1))) + '</button>';
      });
      /* Те саме — не перемальовуємо: стрічку перебудовувало кожне чуже
         оновлення, і гортання пальцем по слайдах відскакувало на початок. */
      var rail = el('sb-rail');
      if (rail._html === html) return;
      rail._html = html;
      rail.innerHTML = html;
    }

    el('sb-rail').addEventListener('click', function (e) {
      var b = e.target.closest('[data-go]');
      if (b) { commitText(); flushSend(); go(+b.getAttribute('data-go')); }
    });
    el('sb-prev').onclick = function () { commitText(); flushSend(); go(idx - 1); };
    el('sb-next').onclick = function () { commitText(); flushSend(); go(idx + 1); };
    /* Перед переходом до розкладу — набране на дошку, своє в чергу, щоб
       поїхало навздогін. Сам перехід — крок назад історією (env.toPortal),
       а не ще один крок уперед, як у звичайного посилання. */
    if (el('sb-back')) el('sb-back').addEventListener('click', function (e) {
      commitText();
      flushSend();
      if (env.toPortal) env.toPortal(e);
    });

    /* ---------- Масштаб ---------- */

    function paintZoom() {
      var z = el('sb-zv');
      if (z) z.textContent = Math.round(engine.scale * 100) + '%';
    }
    el('sb-zi').onclick = function () { engine.zoomAt(1.25, engine.cssW / 2, engine.cssH / 2); };
    el('sb-zo').onclick = function () { engine.zoomAt(1 / 1.25, engine.cssW / 2, engine.cssH / 2); };
    el('sb-zf').onclick = function () { engine.fit(); };

    /* ---------- Інструменти ---------- */

    var figure = 'shape:rect';       // остання взята фігура: кнопка «Фігури» дає саме її
    function inHand() { return engine.tool === 'shape' ? 'shape:' + engine.shape : engine.tool; }
    function isFigure(t) { return FIGURES.some(function (f) { return f[0] === t; }); }

    function mark(on) { return on ? ' on' : ''; }
    function colorsHtml() {
      return '<span class="sb-grp">' + COLORS.map(function (c) {
        return '<button class="sb-sw' + mark(engine.color === c) + '" data-color="' + c + '" style="color:' + c + '" title="Колір" aria-label="Колір"><i></i></button>';
      }).join('') + '</span>';
    }
    function widthsHtml() {
      return LINE + '<span class="sb-grp">' + WIDTHS.map(function (w) {
        return '<button class="sb-wd' + mark(engine.width === w) + '" data-width="' + w + '" title="Товщина" aria-label="Товщина ' + w + '"><i style="height:' + w + 'px"></i></button>';
      }).join('') + '</span>';
    }
    // гумка кольору не має — лише розмір; його ж показує коло на дошці
    function erasersHtml() {
      return ERASERS.map(function (d, i) {
        var px = 8 + i * 5;
        return '<button class="sb-wd' + mark(engine.eraserSize === d) + '" data-eraser="' + d + '" title="Розмір гумки">' +
          '<i style="width:' + px + 'px;height:' + px + 'px;background:none;border:1.5px solid #2B2950"></i></button>';
      }).join('');
    }
    /** Налаштування того, що в руці; руці, вибору й питанню налаштовувати нічого. */
    function optsHtml(t) {
      if (t === 'eraser') return erasersHtml();
      if (t === 'text') return colorsHtml();
      if (t === 'pen') return colorsHtml() + widthsHtml();
      return isFigure(t) ? '<span class="sb-grp">' + FIGURES.map(toolButton).join('') + '</span>' + LINE + colorsHtml() + widthsHtml() : '';
    }

    function paintTools() {
      var box = el('sb-tools'), t = inHand();
      if (!box) return;
      if (isFigure(t)) figure = t;
      el('sb-opts').innerHTML = optsHtml(t);
      el('sb-body').querySelectorAll('[data-tool]').forEach(function (b) {
        var its = b.getAttribute('data-tool');
        b.classList.toggle('on', its === t || its === 'figs' && isFigure(t));
      });
    }
    function take(t) {
      if (t === 'figs') t = figure;
      if (t === 'ask') {
        if (!asks) return;
        if (engine.tool !== 'ask') handBefore = inHand();
        toast('Торкніться місця або обведіть шматочок');
      }
      if (t.indexOf('shape:') === 0) engine.setShape(t.slice(6)); else engine.setTool(t);
    }

    if (canWrite) {
      el('sb-tools').addEventListener('click', function (e) {
        var b = e.target.closest('[data-tool]');
        if (b) take(b.getAttribute('data-tool'));
      });
      el('sb-opts').addEventListener('click', function (e) {
        var c = e.target.closest('[data-color]');
        var w = e.target.closest('[data-width]');
        var er = e.target.closest('[data-eraser]'), f = e.target.closest('[data-tool]');
        if (f) { take(f.getAttribute('data-tool')); return; }
        if (er) engine.setEraserSize(er.getAttribute('data-eraser'));
        if (c) engine.color = c.getAttribute('data-color');
        if (w) engine.width = +w.getAttribute('data-width');
        paintTools();
      });
    }

    /* ---------- Текст ---------- */

    function placeText(world, screen, kind) {
      if (!canWrite) return;
      var body = el('sb-body');
      /* Рушій кличе нас, коли палець підняли, лише на телефоні й планшеті
         (див. textOnLift у board.js). Перо графічного планшета на компʼютері —
         як миша, одразу на натисканні. А клавіатура на екрані — справа
         пристрою, а не того, чим торкнулись. */
      var lifted = Board.textOnLift ? Board.textOnLift(kind) : (!!kind && kind !== 'mouse');
      var softKb = fingers();

      /* Поле, що лишилось відкритим. Пальцем дотик повз набране — це «готово»,
         а не «ще один напис тут»: iPhone, торкнувшись полотна, поле сам не
         відпускає, і кожне «готово» відкривало б нове порожнє. Порожнє поле
         просто переїжджає туди, де торкнулись. Мишею — як було: клік деінде
         записує набране й одразу починає наступний напис. */
      var old = body.querySelector('.sb-tin');
      if (old && old._finish) {
        var typed = /\S/.test(old.value || '');
        old._finish();
        if (softKb && typed) return;
      }

      var ta = document.createElement('textarea');
      ta.className = 'sb-tin';
      var x = screen.x, y = screen.y;
      if (lifted) {
        /* Телефон: поле не вилазить за правий край — інакше набране
           ховалося б за екраном. Напис однаково ляже, де торкнулись. */
        var bw = body.clientWidth;
        ta.style.maxWidth = Math.max(170, bw - 16) + 'px';
        x = Math.max(8, Math.min(x, bw - 178));       // поле щонайменше 170 px завширшки (.sb-tin)
      }
      ta.style.left = x + 'px';
      ta.style.top = y + 'px';
      ta.style.fontSize = Math.max(12, engine.fontSize * engine.scale) + 'px';
      ta.style.color = engine.color;
      // «Ввід» на клавіатурі телефона — новий рядок; готово — дотик повз поле
      if (softKb) ta.setAttribute('enterkeyhint', 'enter');
      body.appendChild(ta);

      var done = false;
      function finish() {
        if (done) return;
        done = true;
        unlift();
        var v = ta.value.trim();
        ta.remove();
        if (v) engine.addText(world, v);
      }
      ta._finish = finish;

      /* Клавіатура телефона наїжджає на полотно, не зменшуючи його. Якщо поле
         опинилось під нею — піднімаємо креслення разом із полем рівно на
         стільки, щоб набране було видно. Напис однаково ляже туди, де
         торкнулись: місце запамʼятали ще до підйому. */
      var vv = softKb ? window.visualViewport : null;
      function lift() {
        if (done || !vv) return;
        var r = ta.getBoundingClientRect();
        var over = r.bottom - (vv.offsetTop + vv.height) + 12;
        // не вище за верх полотна: поле має лишитися на екрані
        over = Math.min(over, r.top - body.getBoundingClientRect().top - 8);
        if (over <= 1) return;
        engine.cam.y += over / engine.scale;
        engine.viewChanged();
        ta.style.top = (parseFloat(ta.style.top) - over) + 'px';
      }
      function unlift() { if (vv) vv.removeEventListener('resize', lift); }
      if (vv) vv.addEventListener('resize', lift);

      /* Пальцем рушій кличе нас, коли палець підняли, — це дія людини, і
         лише тоді iPhone відкриває клавіатуру; фокус із таймера він ігнорує.
         Мишею — наступним тіком, як було: інакше mousedown забрав би фокус. */
      if (lifted) { ta.focus(); lift(); }
      else setTimeout(function () { ta.focus(); }, 0);

      ta.addEventListener('blur', finish);
      ta.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') { ta.value = ''; finish(); }
        if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) finish();
      });
      ta.addEventListener('input', function () {
        ta.style.height = 'auto';
        ta.style.height = ta.scrollHeight + 'px';
      });
    }

    /* Набране в полі, але ще не записане на дошку. iPhone не відпускає поле,
       коли торкаються кнопки чи посилання, тож blur не приходить: перехід до
       розкладу мовчки губив напис, а інший слайд забирав його собі. Тому перед
       кожним таким переходом записуємо набране на слайд, де його почали. */
    function commitText() {
      var t = el('sb-body').querySelector('.sb-tin');
      if (t && t._finish) t._finish();
    }

    /* ============================================================
       Відправлення свого
       ============================================================

       Рушій змінює дошку на місці. Раз на коротку паузу рахуємо різницю між
       дошкою й тим, що відомо серверу, і залишаємо з неї лише своє. Черга
       лежить у памʼяті браузера: закрита вкладка чи зниклий інтернет нічого
       не забирають. */

    var QKEY = 'vektor.sb.queue.' + token;
    var queue = [];
    try { queue = JSON.parse(localStorage.getItem(QKEY) || '[]') || []; } catch (e) { queue = []; }
    var sending = false, sendTimer = null, retryMs = 800;
    var undoStack = [], redoStack = [], replay = null;

    function keepQueue() {
      try {
        if (queue.length) localStorage.setItem(QKEY, JSON.stringify(queue));
        else localStorage.removeItem(QKEY);
      } catch (e) {}
    }

    function scheduleSend() {
      if (!canWrite) return;
      clearTimeout(sendTimer);
      sendTimer = setTimeout(flushSend, 350);
    }

    /** Порахувати своє й поставити в чергу. */
    function flushSend() {
      if (!canWrite || !base) return;
      clearTimeout(sendTimer);
      if (engine.draft || engine.band) { sendTimer = setTimeout(flushSend, 250); return; }

      /* нове, що зʼявилось на цьому пристрої, — учнівське за визначенням;
         pubAt — коли саме: репетитор бачить це у себе (Board.pubInfo) */
      var marked = false;
      board.slides.forEach(function (sl) {
        (sl.items || []).forEach(function (it) {
          if (it && it.id && !it.by && !findItem(base, sl.id, it.id)) {
            it.by = 'student';
            if (!it.pubAt) it.pubAt = Date.now();
            if (sl === engine.slide) marked = true;
          }
        });
      });
      // позначка змінює вигляд (ореол учнівського) — показуємо її зараз, у паузі
      if (marked) engine.render();

      var ops = core().diff(base, board);
      var ownedBefore = ownerIn(base), ownedNow = ownerIn(board);
      var mine = ops.filter(function (op) {
        return core().studentAllowed(op, function (id) {
          var b = ownedBefore(id);
          return b === null ? ownedNow(id) : b;
        });
      });

      if (mine.length) {
        record(mine);
        queue = queue.concat(mine);
        keepQueue();
        push();
      }

      /* Усе, що не своє (рушій сам перерахував геометрію чужої фігури чи
         запамʼятав вигляд слайда), лишається тут: серверу воно не належить. */
      base = clone(board);
      paintUndo();
    }

    /* Пачка — не більше 150 дій і не більше ~300 тис. символів: база
       відкидає запис довший за 400 тис. цілком. Після відмови пачка
       меншає вдвічі, після успіху знову росте. */
    var MAX_N = 150, MAX_CHARS = 300000, maxN = MAX_N;
    function nextBatch() {
      var out = [], size = 2;
      for (var i = 0; i < queue.length && out.length < maxN; i++) {
        var len = JSON.stringify(queue[i]).length + 1;
        if (out.length && size + len > MAX_CHARS) break;
        out.push(queue[i]);
        size += len;
      }
      return out;
    }

    // відкинуте базою — не мовчки в консоль, а поруч, щоб його можна було знайти
    function keepRejected(op, why) {
      try {
        var k = 'vektor.sb.rejected.' + token;
        var list = JSON.parse(localStorage.getItem(k) || '[]') || [];
        list.push({ at: new Date().toISOString(), why: String(why || '').slice(0, 300), op: op });
        localStorage.setItem(k, JSON.stringify(list.slice(-50)));
      } catch (e) {}
    }

    function push() {
      if (sending || !queue.length) return;
      sending = true;
      var batch = nextBatch();

      env.rpc('share_ops_write', { p_token: token, p_ops: batch }).then(function (res) {
        if (res.ok) return res.json().then(function (last) {
          queue = queue.slice(batch.length);
          keepQueue();
          retryMs = 800;
          maxN = Math.min(MAX_N, maxN * 2);
          if (last > after) { /* свої дії назад не застосовуємо — вони вже тут */ }
          env.live.send('ops', { from: 'student' });
        });
        /* Відмова бази — не збій мережі: щось у пачці суперечить правилам
           (слайд щойно сховали) або пачка завелика. Досі відкидалась уся
           пачка — до 150 штрихів разом з однією поганою дією. Тепер пачка
           ділиться навпіл, доки погану не знайдемо саму; лише її й
           відкладаємо, решта їде. */
        if (res.status >= 400 && res.status < 500) {
          return res.text().then(function (t) {
            if (batch.length > 1) {
              maxN = Math.max(1, Math.floor(batch.length / 2));
              return;
            }
            console.warn('Дію учня не прийнято:', t);
            keepRejected(batch[0], t);
            queue = queue.slice(1);
            keepQueue();
          });
        }
        throw new Error('http ' + res.status);
      }).catch(function () {
        retryMs = Math.min(retryMs * 2, 15000);
        setTimeout(push, retryMs);
      }).then(function () {
        sending = false;
        if (queue.length) setTimeout(push, 100);
      });
    }

    window.addEventListener('pagehide', function () {
      commitText();
      flushSend();
      if (!queue.length) return;
      /* Запит «на вихід» браузер приймає лише до 64 КБ — більший просто не
         піде. Шлемо, скільки влазить; решта лишається в черзі на диску й
         поїде при наступному відкритті (повтор дії безпечний). */
      var out = [], size = 60;
      for (var i = 0; i < queue.length && out.length < 150; i++) {
        var len = JSON.stringify(queue[i]).length + 1;
        if (size + len > 60000) break;
        out.push(queue[i]);
        size += len;
      }
      if (!out.length) return;
      try {
        fetch(env.API + '/rest/v1/rpc/share_ops_write', {
          method: 'POST', keepalive: true,
          headers: { apikey: env.KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_token: token, p_ops: out })
        });
      } catch (e) {}
    });
    window.addEventListener('online', function () { retryMs = 800; push(); });
    /* Телефон: застосунок згорнули — pagehide може й не прийти, а вкладку
       система закриє. Написане за останню третину секунди — в чергу зараз. */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushSend();
    });

    /* ---------- Скасувати й повернути — лише своє ---------- */

    function record(ops) {
      var group = [];
      ops.forEach(function (op) {
        if (op.t === 'i+') group.push({ s: op.s, id: op.it.id, before: null, after: clone(op.it) });
        if (op.t === 'i~') group.push({ s: op.s, id: op.it.id, before: clone(findItem(base, op.s, op.it.id)), after: clone(op.it) });
        if (op.t === 'i-') (op.ids || []).forEach(function (id) {
          group.push({ s: op.s, id: id, before: clone(findItem(base, op.s, id)), after: null });
        });
      });
      if (!group.length) return;
      if (replay === 'undo') redoStack.push(group);
      else {
        undoStack.push(group);
        if (undoStack.length > 60) undoStack.shift();
        if (replay !== 'redo') redoStack = [];
      }
    }

    function applyGroup(group, useBefore) {
      group.slice().reverse().forEach(function (c) {
        var sl = slideById(c.s);
        if (!sl) return;
        var want = useBefore ? c.before : c.after;
        sl.items = (sl.items || []).filter(function (it) { return it.id !== c.id; });
        if (want) sl.items.push(clone(want));
      });
    }

    function undo() {
      if (!undoStack.length) return;
      replay = 'undo';
      applyGroup(undoStack.pop(), true);
      go(idx, true);
      flushSend();
      replay = null;
    }

    /* У стеку «повернути» лежать зміни, які зробило саме скасування, тому
       повернення — це знову «як було до них». */
    function redo() {
      if (!redoStack.length) return;
      replay = 'redo';
      applyGroup(redoStack.pop(), true);
      go(idx, true);
      flushSend();
      replay = null;
    }

    function paintUndo() {
      var u = el('sb-undo'), r = el('sb-redo');
      if (u) u.disabled = !undoStack.length;
      if (r) r.disabled = !redoStack.length;
    }

    if (canWrite) {
      el('sb-undo').onclick = undo;
      el('sb-redo').onclick = redo;
      // те саме, що клавіша Delete: прибрати виділене своє
      el('sb-del').onclick = function () {
        if (engine.selection.length) engine.deleteSelection();
        el('sb-del').hidden = true;
      };
    }

    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|TEXTAREA)$/.test(tag)) return;
      var k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); flushSend(); undo(); return; }
      if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); flushSend(); redo(); return; }
      if ((k === 'delete' || k === 'backspace') && canWrite && engine.selection.length) {
        e.preventDefault();
        engine.deleteSelection();
        return;
      }
      if (k === 'arrowright' || k === 'pagedown') { commitText(); flushSend(); go(idx + 1); }
      if (k === 'arrowleft' || k === 'pageup') { commitText(); flushSend(); go(idx - 1); }
    });

    /* ============================================================
       Отримання чужого
       ============================================================ */

    var pendingRemote = [];

    /** Застосувати дії, що прийшли ззовні, — до дошки й до «відомого серверу». */
    function applyRemote(list) {
      if (!list.length) return;
      if (engine.draft || engine.band) {        // посеред штриха не чіпаємо полотно
        pendingRemote = pendingRemote.concat(list);
        return;
      }
      flushSend();                              // своє спершу в чергу, щоб не загубилось

      var cur = currentSlide();
      var curId = cur ? cur.id : null;
      var structure = false, touchedCur = false, needReload = false;

      list.forEach(function (row) {
        var op = row.op;
        if (!op) return;
        if (row.author === 'student' && !core().studentAllowed(op, ownerIn(board))) return;

        if (op.t === 's+' && op.sl && (op.sl.hidden === 1 || op.sl.hidden === true)) return;
        if (op.t === 's~' && op.p && 'hidden' in op.p && !slideById(op.s) && !op.p.hidden) {
          needReload = true;                    // відкрили слайд, якого в нас немає
          return;
        }

        var a = core().apply(board, op);
        core().apply(base, op);
        if (a) {
          if (op.t === 's+' || op.t === 's-' || op.t === 's~' || op.t === 'so') structure = true;
          if (op.s === curId) touchedCur = true;
        }
      });

      if (needReload) { reload(); return; }

      if (structure) {
        var list2 = visible();
        var at = -1;
        list2.forEach(function (s, i) { if (s.id === curId) at = i; });
        go(at >= 0 ? at : Math.min(idx, list2.length - 1), at >= 0);
      } else if (touchedCur) {
        go(idx, true);
      }
      paintAnswers();                           // відповідь могла прийти й на інший слайд
    }

    setInterval(function () {
      if (pendingRemote.length && !engine.draft && !engine.band) {
        var list = pendingRemote;
        pendingRemote = [];
        applyRemote(list);
      }
    }, 300);

    /** Дочитати журнал після номера after. Запасний шлях, коли живий канал мовчить. */
    function poll() {
      return env.rpc('share_ops_read', { p_token: token, p_after: after })
        .then(function (res) { return res.ok ? res.json() : []; })
        .then(function (rows) {
          if (!rows || !rows.length) return;
          rows.forEach(function (r) { if (r.id > after) after = r.id; });
          applyRemote(rows);
        })
        .catch(function () {});
    }

    function pollLoop() {
      setTimeout(function () {
        if (document.visibilityState === 'hidden') return pollLoop();
        poll().then(pollLoop, pollLoop);
      }, env.live.alive() ? 10000 : 2500);
    }

    /* Те, що репетитор показує, а не змінює: указка (сама згасає), точка котиться по графіку,
       відео чи GIF відкрили, пустили, зупинили, закрили. */
    var SHOWS = { lz: 'showLaser', pt: 'showRoll', md: 'showMedia' };

    /* Живий канал: зміни репетитора — одразу; сигнал «перевидано» — свіжі
       матеріали й адреси картинок. */
    env.live.onMessage = function (event, data) {
      if (pres && pres.message(event, data)) return;   // «я тут» репетитора
      if (SHOWS[event]) { if (engine[SHOWS[event]]) engine[SHOWS[event]](data); return; }
      if (event === 'ops' && data.ops) {
        applyRemote(data.ops.map(function (op) { return { op: op, author: 'tutor' }; }));
      } else if (event === 'ops' && data.from === 'student') {
        poll();                                 // той самий учень з іншого пристрою
      } else if (event === 'republished') {
        refreshMeta();
      }
    };

    /* Репетитор бачить, де учень на дошці, — як у Miro: курсор учня їде
       йому тим самим каналом, але лише коли кабінет сказав «я тут». Сам
       учень курсора репетитора не бачить (theirs: false) — так задумано.
       Старий рушій без присутності — просто нічого з цього. */
    function startPresence() {
      if (pres || !Board.presence || !env.live || !env.live.send) return;
      pres = Board.presence(engine, {
        me: 'student', other: 'tutor', theirs: false,
        send: function (ev, d, now) { env.live.send(ev, d, now); }
      });
      // зʼєднання впало й повернулось — одразу сказати, де учень зараз
      env.live.onJoin = function () { if (pres) pres.joined(); };
      // закрили вкладку чи сховали — «бувай» шле сама присутність (visibilitychange)
    }

    /* ---------- Повне перезавантаження стану ---------- */

    /* Запит, без відповіді на який дошку показувати не можна. Збій мережі
       чи сервера (5xx) — повторюємо, доки не відповість: досі невдалий
       запит мовчки вважався «дій немає», і учень бачив дошку без свого ж
       написаного. Відмова (4xx) — посилання недійсне, повторювати нема чого. */
    function rpcSure(name, body) {
      var wait = 600;
      return new Promise(function (resolve, reject) {
        (function ask() {
          env.rpc(name, body).then(function (res) {
            if (res.ok) return res.json().then(resolve);
            if (res.status >= 400 && res.status < 500) { reject(new Error('http ' + res.status)); return; }
            throw new Error('http ' + res.status);
          }).catch(function () {
            setTimeout(ask, wait);
            wait = Math.min(wait * 2, 5000);
          });
        })();
      });
    }

    /* Дочитати журнал поверх знімка — у кожен зі станів targets. */
    function loadOps(since, targets) {
      return rpcSure('share_board_ops', { p_token: token, p_since: since })
        .then(function (rows) {
          (rows || []).forEach(function (r) {
            if (r.id > after) after = r.id;
            targets.forEach(function (st) {
              if (r.author === 'student' && !core().studentAllowed(r.op, ownerIn(st))) return;
              core().apply(st, r.op);
            });
          });
        });
    }

    /* Новий стан збираємо окремо й підміняємо дошку лише готовим. Досі
       слайди мінялись одразу, і якщо журнал не дочитався, наступна
       відправка бачила «учень стер своє» — і стирала його на сервері. */
    function reload() {
      return rpcSure('share_board', { p_token: token })
        .then(function (rows) {
          var row = rows && rows[0];
          if (!row || !row.data) return;
          var next = { slides: row.data.slides || [] };
          return loadOps(row.since, [next]).then(function () {
            flushSend();                          // своє невідправлене — в чергу, до підміни
            var keepId = currentSlide() ? currentSlide().id : null;
            board.slides = next.slides;
            base = clone(board);
            var list = visible(), at = 0;
            list.forEach(function (s, i) { if (s.id === keepId) at = i; });
            go(at, false);
          });
        })
        .catch(function () {});
    }

    /* ---------- Матеріали й домашнє ---------- */

    function refreshMeta() {
      env.readMeta().then(function (m) {
        if (!m) return;
        meta = m;
        Object.keys(m.images || {}).forEach(function (k) { Board.forgetImage(k); });
        engine.ensureImages();
        engine.render();
        paintPanels();
      }).catch(function () {});
    }

    /* Що розгорнуто на телефоні: '' — нічого, або 'notes' / 'mats' / 'hw'.
       На компʼютері все видно одразу, як і було, і рядка кнопок там немає. */
    var openSec = '';

    function paintPanels() {
      var secs = SB.sections(meta, canWrite);
      /* Рядок кнопок видно лише на телефоні (див. CSS). Розділи під ним —
         ті самі, що на компʼютері, тож там нічого не змінилось. */
      el('sb-panels').innerHTML = secs.length
        ? '<div class="sb-chips">' + secs.map(function (s) {
            return '<button type="button" class="sb-chip' + (s.key === 'hw' ? ' hw' : '') +
              '" data-fold="' + s.key + '" aria-expanded="false">' + s.name +
              (s.n ? ' <span class="sb-n">· ' + s.n + '</span>' : '') + '</button>';
          }).join('') + '</div>' +
          '<div class="sb-secs">' + secs.map(function (s) { return s.html; }).join('') + '</div>'
        : '';
      showSec(openSec);
    }

    /** Розгорнути на телефоні один розділ ('' — згорнути все). */
    function showSec(k) {
      var box = el('sb-panels');
      // розділу могло вже не стати (репетитор прибрав матеріали) — тоді згортаємо
      if (k && !box.querySelector('[data-sec="' + k + '"]')) k = '';
      openSec = k;
      if (k) box.setAttribute('data-open', k); else box.removeAttribute('data-open');
      [].forEach.call(box.querySelectorAll('[data-fold]'), function (b) {
        var on = b.getAttribute('data-fold') === k;
        b.classList.toggle('on', on);
        b.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
    }

    // дотик до розгорнутого згортає його; до іншого — перемикає
    el('sb-panels').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fold]');
      if (!b) return;
      var k = b.getAttribute('data-fold');
      showSec(openSec === k ? '' : k);
      var list = el('sb-panels').querySelector('.sb-secs');
      if (list) list.scrollTop = 0;
    });

    el('sb-panels').addEventListener('change', function (e) {
      var inp = e.target.closest('input[data-hw]');
      if (!inp || !inp.files || !inp.files.length) return;
      var label = inp.closest('.sb-add');
      var cam = label.classList.contains('sb-cam');
      label.classList.add('busy');
      label.querySelector('span').textContent = 'Надсилаю…';
      env.sendHomework(inp.getAttribute('data-hw'), [].slice.call(inp.files)).then(function () {
        toast('Фото надіслано репетитору');
        label.querySelector('span').textContent = cam ? 'Сфотографувати ще' : '+ Додати ще фото';
      }).catch(function () {
        toast('Не вдалося надіслати фото — спробуйте ще раз');
        label.querySelector('span').textContent = cam ? 'Сфотографувати' : '+ Додати фото розвʼязання';
      }).then(function () {
        label.classList.remove('busy');
        inp.value = '';
      });
    });

    /* ---------- Фото на дошку ---------- */

    function addPics(files) {
      files = files.filter(function (f) { return /^image\//.test(f.type); }).slice(0, 6);
      if (!files.length || !canWrite || !currentSlide()) return;
      toast('Завантажую фото…');
      files.reduce(function (chain, f, i) {
        return chain.then(function () {
          return env.shrink(f).then(function (r) {
            return env.uploadPhoto(r.blob).then(function (up) {
              localSrc[up.key] = up.url;
              var item = engine.addImage({ key: up.key, w: r.w, h: r.h }, i ? { x: engine.cssW / 2 + 24 * i, y: engine.cssH / 2 + 24 * i } : null);
              if (item) {
                item.src = up.url;
                item.by = 'student';
                item.pubAt = Date.now();
                engine.changed();
              }
            });
          });
        });
      }, Promise.resolve()).then(function () { toast('Фото на дошці'); }, function () { toast('Фото не завантажилось'); });
    }

    if (canWrite) {
      el('sb-pic').addEventListener('change', function (e) {
        addPics([].slice.call(e.target.files || []));
        e.target.value = '';
      });
      el('sb-cam').addEventListener('change', function (e) {
        addPics([].slice.call(e.target.files || []));
        e.target.value = '';
      });
      window.addEventListener('paste', function (e) {
        var files = [].slice.call((e.clipboardData && e.clipboardData.files) || []);
        if (files.length) { e.preventDefault(); addPics(files); }
      });
    }

    /* ---------- Запуск ---------- */

    /* Полотно міняє розмір не лише разом із вікном: розгортаються панелі
       домашнього, телефон повертають. Рушій про це сам не дізнається. */
    if (window.ResizeObserver) {
      /* «Був нуль» памʼятаємо тут, а не питаємо в рушія: рушій тепер і сам
         стежить за полотном і міг уже взяти новий розмір раніше за нас —
         тоді слайд, вміщений у нуль, так і лишався б невидимим. */
      var zeroSeen = !engine.cssW || !engine.cssH;
      new ResizeObserver(function () {
        engine.resize();
        var zero = !engine.cssW || !engine.cssH;
        // сторінку відкрили у згорнутій вкладці: слайд вмістили в нуль — вміщуємо заново
        if (zeroSeen && !zero && currentSlide()) go(idx, false);
        zeroSeen = zero;
      }).observe(el('sb-body'));
    }

    /* Що відомо серверу — знімок і журнал, без того, що учень устиг
       написати, поки журнал дочитувався: воно має поїхати, а не вважатися
       вже відомим. */
    var known = clone(board);
    return loadOps(env.row.since, [board, known]).then(function () {
      base = known;
      var saved = null;
      try { saved = localStorage.getItem(SAVE_KEY); } catch (e) {}
      // ops.js попередньої версії (мить викладки) цього ще не вміє
      var at = core().startAt ? core().startAt(visible(), saved) : 0;
      paintTools();
      paintPanels();
      engine.resize();                          // розмір відомий лише тепер, коли панелі на місці
      go(at, false);
      if (queue.length) push();                 // те, що не доїхало минулого разу
      startPresence();
      env.live.connect();
      pollLoop();
    });
  };

  window.StudentBoard = SB;
})();
