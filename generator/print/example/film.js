import { film, cut, paper, field, type, word, label, pen, ring, C, W, ease, eout, clamp, lerp, g } from '/kit/kit.js';
import { apple, brain, scanner } from '/kit/objects.js';
const RED = C.red, GREEN = '#2f9e5b', YEL = C.yellow, M = 70, cols = [RED, GREEN, YEL];
const drift = t => .02 * Math.sin(t * 1.3);
await film({
  hook: w => { const R = apple({ left: RED }), S = apple({ left: RED, right: GREEN }), tg = w('green'), q = w('would');
    return t => { const k = eout((t - tg + .1) / .3); paper(); field(0, 520, W, 800, RED); field(W - W / 2 * k, 520, W / 2, 800, C.green);
      type('Your red.', M, 170, 178); word('My green?', M, 345, 178, t - tg, { color: C.green });
      cut(k > .4 ? S : R, { key: k > .4 ? 'as' : 'ar', y: 930, size: 960, rot: drift(t) }); }; },
  make: w => { const R = apple({ left: RED }), G = apple({ left: '#cfc8ba' }), B = brain({ spots: RED, seed: 4, amount: .55 }), n = w("isn't"), b = w('brain');
    return t => { const k = ease((t - b + .25) / .35); paper(); field(0, 520, W, 800, k > .5 ? YEL : '#d8d1c3');
      if (t < b - .1) { type("This apple", M, 170, 150); word("isn't red.", M, 320, 150, t - n); } else { type('Your brain', M, 170, 150); word('makes it red.', M, 320, 150, t - b - .3, { color: RED }); }
      cut(t < n ? R : G, { key: t < n ? 'ar8' : 'ag8', x: lerp(W / 2, 250, k), y: lerp(930, 1130, k), size: 800, rot: drift(t), shadow: 1, ...(k > 0 && { key: 'ag3', size: lerp(800, 330, k) | 0, key: undefined }) });
      cut(B, { key: 'bm', x: 590, y: 860, size: 900, t: t - b, rot: -drift(t) }); }; },
  scan: w => { const S = scanner(), Bs = cols.map((c, i) => brain({ spots: c, seed: 4 + i * 3, amount: .55, detail: 90 })), P = brain({ detail: 90 }), f = w('15'), T = [w('red'), w('green'), w('yellow')], p = w('people');
    return t => { paper(); const go = p + .35, i = T.filter(x => t >= x).length - 1; field(0, 470, W, 850, i < 0 ? C.blue : [RED, C.green, YEL][i]);
      if (t < go) { type('Inside a', M, 160, 130); type('brain scanner', M, 290, 130); cut(S, { key: 'sc', y: 900, size: 900, rot: drift(t) }); label('15 people', 800, 560, { size: 74, rot: .06, t: t - f, bg: YEL, color: C.ink }); }
      else { type('15 people', M, 160, 130); word(['see red.', 'see green.', 'see yellow.'][i] ?? '', M, 290, 130, i < 0 ? -1 : t - T[i], { color: [RED, C.green, '#c98a00'][i] });
        for (let k = 0; k < 15; k++) { const x = 156 + k % 5 * 192, y = 625 + (k / 5 | 0) * 270; cut(i < 0 ? P : Bs[i], { key: 'g' + i, x, y, size: 205, pitch: 5, edge: 8, shadow: .6, rot: .05 * Math.sin(k * 2.4), t: t - go - k * .025 }); } } }; },
  guess: w => { const N = brain({ detail: 110 }), O = brain({ spots: GREEN, seed: 7, amount: .55, detail: 90 }), B = brain({ spots: GREEN, seed: 7, amount: .55 }), g1 = w('guessed'), o = w('using'), U = brain({ spots: '#9aa0b5', seed: 7, amount: .55 });
    return t => { paper(); field(0, 470, W, 850, C.blue); if (t < w('brains') + .3) { type('What did this', M, 160, 130); type('person see?', M, 290, 130); } else word('Green.', M, 210, 190, t - w('brains') - .3, { color: C.green });
      const L = w('brains') + .1, ok = t > L; cut(ok ? B : U, { key: ok ? 'gb' : 'gu', x: 400, y: 800, size: 700, rot: drift(t) }); [RED, GREEN, YEL].forEach((c, i) => { const y = 600 + i * 180, tt = t - g1 - i * .12; if (tt < 0) return; field(800, y - 65, 200, 130, C.edge); field(812, y - 53, 176, 106, c); });
      type('?', 400, 690, 260, { color: '#fff', align: 'center', a: ok ? 0 : 1 });
      if (t >= o) for (let k = 0; k < 6; k++) cut(O, { key: 'go', x: 125 + k * 166, y: 1215, size: 170, pitch: 5, edge: 7, shadow: .6, t: t - o - k * .06, rot: .05 * Math.sin(k * 2) });
      pen(ring(900, 780, 135, 92), (t - L) / .35, { color: '#fff', w: 13 }); }; },
  works: w => { const A = brain({ spots: GREEN, seed: 7, amount: .55 }), s = w('share');
    return t => { paper(); field(0, 470, W, 850, C.green); if (t < s - .15) { word('It worked.', M, 210, 190, t - .1); cut(A, { key: 'w1', y: 900, size: 940, rot: drift(t) }); }
      else { type('Same color,', M, 160, 140); type('same pattern', M, 298, 140, { color: C.green }); const k = eout((t - s + .15) / .35); cut(A, { key: 'w2', x: lerp(W / 2, 285, k), y: 780, size: 560, rot: -.05 }); cut(A, { key: 'w2', x: lerp(W / 2, 795, k), y: 1020, size: 560, rot: .06 }); label('you', 285, 1070, { t: t - s - .3, size: 60 }); label('me', 795, 740, { t: t - s - .45, size: 60 }); } }; },
  feel: w => { const A = apple({ left: RED }), n = w('no');
    return t => { paper(C.ink); const k = ease((t - n + .1) / .5); type('How red feels', M, 180, 128, { color: C.edge }); word('is yours alone.', M, 306, 128, t - w('you') + .1, { color: RED });
      cut(A, { key: 'f', y: 900, size: 900, rot: drift(t), edge: 18, shadow: 0 }); if (k > 0) for (let i = 0; i < 6; i++) field(0, i ? 420 + i * 160 : 470, W * clamp(k * 1.6 - i * .15), i ? 84 : 138, C.ink); if (t > n) label('no scanner can see this', W / 2, 862, { t: t - n - .45, size: 62, bg: YEL, color: C.ink }); }; },
  q: w => { const S = apple({ left: RED, right: GREEN }), m = w('my');
    return t => { paper(); field(0, 560, W / 2, 760, RED); field(W / 2, 560, W / 2, 760, C.green); word('Is my red', M, 190, 178, t - m + .15); word('your red?', M, 365, 178, t - w('your') + .05); cut(S, { key: 'as', y: 945, size: 960, rot: drift(t) }); }; },
});
