// Добуток і сума
// Пари цілих множників числа p і їхні суми: пара із сумою s — корені x² − s·x + p. Напр. @viiet s=-2, p=-8; без s — усі суми: @viiet p=-12
var A = ARGS.s == null && ARGS.p == null ? { s: 5, p: 4 } : ARGS, s = A.s, P = A.p, C = S.colors, GREEN = '#0B8A4F', free = s == null;
if (P == null) throw new Error('бракує p — добутку коренів, наприклад s=5, p=4');
if (P % 1 || (!free && s % 1)) throw new Error('s і p — цілі числа');
if (!P) throw new Error('p = 0: добирати нічого, корені — 0 і ' + (free ? 's' : s));

/* Пара [m, n]. Ліворуч — із додатною сумою, праворуч — її дзеркало; сума 0 дзеркала не має. */
var rows = [];
for (var k = 1; k * k <= Math.abs(P); k++) if (P % k === 0) rows.push(P > 0 ? [k, P / k] : [-k, -P / k]);
if (rows.length > 10) throw new Error('у числа ' + P + ' забагато пар множників — візьміть менше');
function mirror(m) { return P > 0 ? [-m[0], -m[1]] : [-m[1], -m[0]]; }
function sum(m) { return m[0] + m[1]; }
function zero(m) { return sum(m) === 0; }
var all = rows.concat(rows.filter(function (m) { return !zero(m); }).map(mirror)), found = all.filter(function (m) { return sum(m) === s; })[0];
/** Чи варто дивитись на пару: знак її суми — той, що в s. */
function worth(m) { return free || Math.sign(sum(m)) === Math.sign(s); }

function signed(v) { return S.num(v) + (v > 0 ? ' > 0' : ' < 0'); }
function signs() {
  var one = '$p = ' + signed(P) + '$: знаки ' + (P > 0 ? 'однакові' : 'різні') + '\n';
  if (free) return one + 'цілі корені — лише для цих $' + all.length + '$ сум';
  if (!s) return one + '$s = 0$: ' + (P > 0 ? 'однакові знаки такого не дадуть' : 'числа протилежні');
  if (P > 0) return one + '$s = ' + signed(s) + '$: обидва ' + (s > 0 ? 'додатні' : 'відʼємні');
  return one + '$s ' + (s > 0 ? '>' : '<') + ' 0$: більший за модулем ' + (s > 0 ? 'додатний' : 'відʼємний');
}
function roots() {
  if (!found) return 'суми $' + S.num(s) + '$ немає\nцілих коренів немає';
  var a = Math.min(found[0], found[1]), b = Math.max(found[0], found[1]), same = a === b;
  function factor(r) { return '(x ' + (r < 0 ? '+ ' : '- ') + Math.abs(r) + ')'; }
  return '$' + S.put('x^2 + b x + c', { b: -s, c: P }) + ' = ' + factor(a) + (same ? '^2' : factor(b)) + '$\n' + (same ? 'корінь $' + S.num(a) : 'корені $' + S.num(a) + '$ і $' + S.num(b)) + '$';
}
var look = all.filter(worth).length;
function hunt() { return 'шукаємо суму $' + S.num(s) + '$\n' + (look ? 'серед $' + look + '$ ' + (look === 1 ? 'пари' : 'пар') + ', а не $' + all.length + '$' : 'жодна пара не підходить за знаком'); }

var tall = Math.max(rows.length, 4);
S.view2d({ x: [0, 10], y: [-tall - 0.5, 0.45], fit: true, pad: [12, 8, 6] });
if (!free) S.steps(['знаки', 'суми', 'корені']);

/** Пара m у рядку i від x: добуток, поруч сума; у відкинутої замість суми — хрестик. */
function cell(m, x, i, step) {
  var y = -1 - i, hit = step === 2 && sum(m) === s, on = worth(m), ink = hit ? GREEN : C.ink;
  S.rect(x, y - 0.44, 4.8, 0.88, { color: hit ? '#C9F0DA' : on ? '#EDEBFD' : '#FDE8E8', edges: hit, edgeColor: C.green, width: 3 });
  S.label('$' + S.num(m[0]) + '·' + (m[1] < 0 ? '(' + S.num(m[1]) + ')' : m[1]) + '$', [x + 1.7, y], { room: [3.4, 0.92], color: ink });
  if (on && step) S.label('$' + S.num(sum(m)) + '$', [x + 3.95, y], { room: [1.5, 0.92], color: ink });
  if (!on) S.segments([[x + 3.73, y - 0.22], [x + 4.17, y + 0.22], [x + 3.73, y + 0.22], [x + 4.17, y - 0.22]], { color: C.red, width: 2.6 });
}
/** Заголовок половини: які в ній знаки й де суми. */
function head(x, sign, summed) {
  if (P < 0) { S.label('сума $' + sign + ' 0$', [x + 2.4, 0], { room: [4.8, 0.92] }); return; }
  S.label(sign === '>' ? '$+$ і $+$' : '$-$ і $-$', [x + 1.7, 0], { room: [2.4, 0.92] });
  if (summed) S.label('сума', [x + 3.95, 0], { room: [2, 0.92] });
}
S.build(function (p) {
  var step = free ? 1 : p.step;
  head(0, '>', step && worth([1, 1])); head(5.2, '<', step && worth([-1, -1]));
  rows.forEach(function (m, i) {
    if (zero(m)) { cell(m, 2.6, i, step); return; }
    cell(m, 0, i, step); cell(mirror(m), 5.2, i, step);
  });
  S.caption(step === 2 ? roots() : step && !free ? hunt() : signs());
});
