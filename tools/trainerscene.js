/* Спільне для перевірок сцен тренажера: рядок, як у зошиті, → сцена → те, що побачить людина.

   Самі перевірки: trainerscene-test.js — решта тем, trainerscene3-test.js — § 3 «Алгебри 8» (подільність).

   Справжні сцени (tools/trainer/scenes і assets/js/trainer-scenes.js) на справжній
   сторінці сцени без браузера (page із tools/scene-test.js). Кожен рядок відкривається
   в трьох вікнах — найвужчому, звичайному й широкому, — проходить усі кроки, і щоразу
   перевіряється: помилок немає, написи не налазять один на одного й не обрізані.
   Числа, з якими звіряємо, пораховано руками. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var H = require('./scene-test.js');
var DIR = path.join(__dirname, '..');

var ctx = { Math: Math, console: console };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/frac.js', 'share/engine/plot.js', 'share/engine/relation.js', 'assets/js/spans.js', 'share/engine/constructions.js', 'assets/js/figures.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
});
var T = ctx.Trainer;

// так само збирає scenes.json tools/trainer_build.js
var SCENES = path.join(__dirname, 'trainer', 'scenes'), lib = {};
fs.readdirSync(SCENES).forEach(function (f) {
  var code = fs.readFileSync(path.join(SCENES, f), 'utf8');
  lib[f.replace('.js', '')] = { t: (/^\/\/\s*(.+)/.exec(code) || [])[1], code: code };
});

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ': ' + got + (got === want ? '' : ' — а мало бути ' + want)); }

var SIZES = [[340, 300], [360, 420], [1000, 460]];

/** Що негаразд на екрані: помилка, напис на написі, напис за краєм. */
function wrong(p, z) {
  var B = p.boxes(), out = B.filter(function (b) { return b[0] < -1 || b[1] < -1 || b[2] > z[0] + 1 || b[3] > z[1] + 1; });
  return (p.error() ? ['помилка: ' + p.error()] : []).concat(H.clashes(B), out.map(function (b) { return 'за краєм: ' + b[4]; }));
}
/** Пройти всі кроки сцени; що негаразд — [«340×300, крок 2: …»]. */
function walk(code, z) {
  var p = H.page(code, { w: z[0], h: z[1], page: true }), bad = [], m;
  do {
    wrong(p, z).forEach(function (s) { bad.push(z.join('×') + ', ' + (p.step() || 'сцена') + ': ' + s); });
    m = /^Крок (\d+) з (\d+)/.exec(p.step());
    if (m && m[1] !== m[2]) p.next(); else m = null;
  } while (m);
  return bad;
}
/** Сцена рядка line у трьох вікнах — чиста; повертає звичайне вікно на початку. */
function show(line, title) {
  var R = T.sceneFor(line, lib);
  if (!R.code) { ok(false, line + ': не показано — ' + R.say); return H.page('S.build(function () {});'); }
  var bad = SIZES.reduce(function (all, z) { return all.concat(walk(R.code, z)); }, []);
  ok(!bad.length && (!title || R.t === title), line + ' → «' + R.t + '»' + (title && R.t !== title ? ' — а мало бути «' + title + '»' : '') + (bad.length ? ': ' + bad.join('; ') : ''));
  return H.page(R.code, { w: 360, h: 420, page: true });
}
/** Рядок, якого не показуємо: пояснення людською мовою, без падіння. */
function refuse(line, want) {
  var R = T.sceneFor(line, lib);
  ok(!R.code && R.ask === 1 && R.say.indexOf(want) >= 0, 'не показуємо «' + line + '»: ' + (R.say || R.code));
}
function captions(p, n) { var out = [p.caption()]; for (var i = 1; i < n; i++) { p.next(); out.push(p.caption()); } return out; }
/** Підсумок і код виходу. */
function done() {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
}

module.exports = { H: H, T: T, lib: lib, ok: ok, same: same, wrong: wrong, show: show, refuse: refuse, captions: captions, done: done };
