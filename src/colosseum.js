// The Colosseum as it stands today, built from code: a tall outer ring that breaks off
// in steps, the lower inner ring behind it, and the sloping seating bowl. 1 unit = 10 m.
let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const BAYS = 72, A = 9.4, B = 7.8;
const LV = [[0, 1.18], [1.18, 2.36], [2.36, 3.5], [3.5, 4.85]]; // three arcades and the attic
export const COLOSSEUM = { A, B, H: 4.85 };

export function buildColosseum() {
  seed = 5; const pos = [], sh = [];
  const tri = (a, b, c, s) => { pos.push(...a, ...b, ...c); sh.push(s, s, s); };
  const quad = (a, b, c, d, s) => { tri(a, b, c, s); tri(a, c, d, s); };
  // t = bay position round the ellipse, y = height, d = distance outwards from the ring's face
  const ring = inset => { const a = A - inset, b = B - inset; return (t, y, d = 0) => { const q = t / BAYS * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), nx = c / a, nz = s / b, l = Math.hypot(nx, nz); return [a * c + nx / l * d, y, b * s + nz / l * d]; }; };
  const block = (P, t0, t1, y0, y1, d0, d1, s) => { const n = Math.max(1, Math.ceil((t1 - t0) * 2)); for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, b = t0 + (t1 - t0) * (i + 1) / n;
    quad(P(a, y0, d1), P(b, y0, d1), P(b, y1, d1), P(a, y1, d1), s); quad(P(a, y1, d0), P(a, y1, d1), P(b, y1, d1), P(b, y1, d0), s); quad(P(a, y0, d0), P(b, y0, d0), P(b, y0, d1), P(a, y0, d1), s * .4); quad(P(a, y0, d0), P(a, y1, d0), P(b, y1, d0), P(b, y0, d0), s * .6); }
    quad(P(t0, y0, d0), P(t0, y0, d1), P(t0, y1, d1), P(t0, y1, d0), s); quad(P(t1, y0, d0), P(t1, y1, d0), P(t1, y1, d1), P(t1, y0, d1), s); };
  // one arched bay: piers, spandrel, and the depth of the vault
  const arch = (P, i, y0, y1, depth, s, w = .29) => {
    const t0 = i, t1 = i + 1, m = i + .5, h = y1 - y0, rise = h * .27, spring = y0 + h * .43, N = 10;
    const pts = []; for (let k = 0; k <= N; k++) { const f = Math.PI * (1 - k / N); pts.push([m + Math.cos(f) * w, spring + Math.sin(f) * rise]); }
    for (const [d, q] of [[0, s], [-depth, s * .5]]) {
      quad(P(t0, y0, d), P(m - w, y0, d), P(m - w, y1, d), P(t0, y1, d), q); quad(P(m + w, y0, d), P(t1, y0, d), P(t1, y1, d), P(m + w, y1, d), q);
      for (let k = 0; k < N; k++) quad(P(...pts[k], d), P(...pts[k + 1], d), P(pts[k + 1][0], y1, d), P(pts[k][0], y1, d), q);
    }
    const line = [[m - w, y0], ...pts, [m + w, y0]]; for (let k = 0; k < line.length - 1; k++) quad(P(...line[k], 0), P(...line[k], -depth), P(...line[k + 1], -depth), P(...line[k + 1], 0), s * .42);
  };
  const column = (P, t, y0, y1, r, s) => { const N = 6, w = r / 1.0; for (let k = 0; k < N; k++) { const a = Math.PI * k / N, b = Math.PI * (k + 1) / N, X = q => [t - Math.cos(q) * w, Math.sin(q) * w * .75]; const [ta, da] = X(a), [tb, db] = X(b); quad(P(ta, y0, da), P(tb, y0, db), P(tb, y1, db), P(ta, y1, da), s * 1.06); } };

  // how many storeys of the outer ring still stand at each bay
  const from = 27, to = 66, full = i => { const e = Math.min(i - from, to - i); return e < 0 ? 0 : e < 1 ? 1 : e < 2 ? 2 : e < 3 ? 3 : 4; };
  const O = ring(0), I = ring(1.15), I2 = ring(2.1);
  for (let i = 0; i < BAYS; i++) {
    const n = full(i), out = n > 0;
    for (let l = 0; l < Math.min(3, n); l++) { const [y0, y1] = LV[l]; arch(O, i, y0, y1 - .12, .42, 1); column(O, i, y0 + .04, y1 - .16, .10, 1); if (full(i + 1) <= l) column(O, i + 1, y0, y1 - .16, .10, 1); block(O, i, i + 1, y1 - .14, y1, -.42, .13, 1); }
    if (n > 3) { const [y0, y1] = LV[3], m = i + .5, y = y0 + .62;
      if (i % 2) { block(O, i, m - .13, y0, y1, -.35, 0, 1); block(O, m + .13, i + 1, y0, y1, -.35, 0, 1); block(O, m - .13, m + .13, y0, y - .14, -.35, 0, 1); block(O, m - .13, m + .13, y + .14, y1, -.35, 0, 1); } else block(O, i, i + 1, y0, y1, -.35, 0, 1);
      block(O, i - .07, i + .07, y0, y1 - .12, -.05, .06, 1); block(O, i, i + 1, y1 - .12, y1, -.4, .14, 1); }
    // inner ring: two arcades, then a worn edge
    const s = out ? .34 : .95; for (let l = 0; l < 2; l++) { const [y0, y1] = LV[l]; arch(I, i, y0, y1 - .1, .5, s, .30); block(I, i, i + 1, y1 - .12, y1, -.5, .06, s); if (!out) column(I, i, y0, y1 - .14, .085, s); }
    const top = 2.36 + (out ? .8 : .12 + .5 * rnd() * rnd()); block(I, i, i + 1, 2.36, top, -.45, -.04, s * .9);
    // third wall, closer in, rising above the worn edge
    const h3 = (out ? 3.1 : 2.75) + rnd() * .35; if (rnd() > (out ? .05 : .28)) { arch(I2, i, 2.0, h3, .3, out ? .5 : .8, .26); }
  }
  // seating bowl: stepped rings down to the arena, with stair cuts and missing blocks
  const T = 13; for (let k = 0; k < T; k++) { const P = ring(2.2 + k * .285), y = 2.55 - k * .185; for (let i = 0; i < BAYS; i++) { if (rnd() < .07 + (k < 3 ? .12 : 0)) continue; const cut = i % 6 === 0 ? .22 : 0; block(P, i + cut, i + 1, y - .32, y, -.30, 0, .62 + .3 * rnd() - k * .012); } }
  // arena: the exposed walls of the cells under the floor
  const ax = A - 5.95, az = B - 5.95; for (let k = -4; k <= 4; k++) { const z = k * az / 5, x = ax * Math.sqrt(1 - (z / az) ** 2) * .95, w = .05; const y0 = 0, y1 = .16;
    quad([-x, y1, z + w], [x, y1, z + w], [x, y1, z - w], [-x, y1, z - w], .8); quad([-x, y0, z + w], [x, y0, z + w], [x, y1, z + w], [-x, y1, z + w], .5); }
  return { pos: new Float32Array(pos), shade: new Float32Array(sh) };
}
