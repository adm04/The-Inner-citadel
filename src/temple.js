// Doric temple built from separate blocks. Shared by the site (geometry) and
// tools/bake-collapse.mjs (physics), so piece order must stay deterministic.
let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const TOP = 1.2, COL = 5.7, ENT = 1.5, RISE = 2.05, W = 5.0, D = 9.0; // half width / half depth
export const TEMPLE = { TOP, COL, ENT, RISE, W, D };

export function buildTemple() {
  seed = 11;
  const pieces = [];
  // poly: list of triangles in world space -> stored relative to the piece centre
  const add = (tris, kind, shade = 1) => {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < tris.length; i++) { const k = i % 3; mn[k] = Math.min(mn[k], tris[i]); mx[k] = Math.max(mx[k], tris[i]); }
    const c = mn.map((v, i) => (v + mx[i]) / 2);
    pieces.push({ tris: tris.map((v, i) => v - c[i % 3]), c, half: mn.map((v, i) => (mx[i] - v) / 2), kind, shade, r: rnd() });
  };
  const quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d);
  // extrude an xy polygon (ccw) between z0..z1
  const prism = (poly, z0, z1) => {
    const o = [], n = poly.length;
    for (let i = 1; i < n - 1; i++) {
      o.push(...poly[0], z1, ...poly[i], z1, ...poly[i + 1], z1);
      o.push(...poly[0], z0, ...poly[i + 1], z0, ...poly[i], z0);
    }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; quad(o, [...a, z1], [...a, z0], [...b, z0], [...b, z1]); }
    return o;
  };
  const box = (x0, x1, y0, y1, z0, z1) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1);
  const cuts = (a, b, n, j = .25) => { const s = (b - a) / n, o = [a]; for (let i = 1; i < n; i++) o.push(a + s * (i + (rnd() - .5) * j)); o.push(b); return o; };

  // --- stepped base
  for (let s = 0; s < 4; s++) {
    const e = .42 * (3 - s) + .45, y0 = s * .3, y1 = y0 + .3, xw = W + e, zd = D + e;
    const cx = cuts(-xw, xw, 7), cz = cuts(-zd + 1.4, zd - 1.4, 8);
    for (let i = 0; i < 7; i++) { add(box(cx[i], cx[i + 1], y0, y1, zd - 1.4, zd), 'step'); add(box(cx[i], cx[i + 1], y0, y1, -zd, -zd + 1.4), 'step'); }
    for (let i = 0; i < 8; i++) { add(box(-xw, -xw + 1.4, y0, y1, cz[i], cz[i + 1]), 'step'); add(box(xw - 1.4, xw, y0, y1, cz[i], cz[i + 1]), 'step'); }
  }
  add(box(-W + .6, W - .6, .9, TOP - .01, -D + .6, D - .6), 'floor', .5);

  // --- fluted columns, cut into drums
  const column = (x, z, r0, h, n, shade) => {
    const ys = cuts(0, h - .45, n, .2), SEG = 48, FL = 12;
    const R = (a, y) => { const t = y / h, r = r0 * (1 - .24 * t + .05 * Math.sin(t * Math.PI)); return r * (1 - .13 * Math.pow(Math.abs(Math.sin(a * FL / 2)), .7)); };
    for (let d = 0; d < n; d++) {
      const o = [], y0 = ys[d], y1 = ys[d + 1] - .02;
      for (let i = 0; i < SEG; i++) {
        const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, P = (q, y) => [x + Math.cos(q) * R(q, y), TOP + y, z + Math.sin(q) * R(q, y)];
        quad(o, P(a, y0), P(a, y1), P(b, y1), P(b, y0));
        o.push(x, TOP + y1, z, ...P(b, y1), ...P(a, y1), x, TOP + y0, z, ...P(a, y0), ...P(b, y0));
      }
      add(o, 'drum', shade);
    }
    // echinus + abacus
    const o = [], y0 = h - .45, y1 = h - .2, S = 20, ra = r0 * .78, rb = r0 * 1.18;
    for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, b = (i + 1) / S * Math.PI * 2, P = (q, r, y) => [x + Math.cos(q) * r, TOP + y, z + Math.sin(q) * r]; quad(o, P(a, ra, y0), P(a, rb, y1), P(b, rb, y1), P(b, ra, y0)); }
    o.push(...box(x - r0 * 1.25, x + r0 * 1.25, TOP + h - .2, TOP + h, z - r0 * 1.25, z + r0 * 1.25)); add(o, 'cap', shade * .8);
  };
  const X = i => -W + .55 + i * (2 * W - 1.1) / 5, Z = i => D - .55 - i * (2 * D - 1.1) / 10;
  for (let i = 0; i < 6; i++) { column(X(i), Z(0), .56, COL, 7, 1); column(X(i), Z(10), .56, COL, 4, .3); }
  for (let i = 1; i < 10; i++) { column(X(0), Z(i), .56, COL, 5, .5); column(X(5), Z(i), .56, COL, 5, .34); }
  for (let i = 1; i < 5; i++) column(X(i), Z(2), .44, COL - .1, 5, .5);

  // --- cella walls
  const wall = (x0, x1, z0, z1, n, alongX) => { const c = alongX ? cuts(x0, x1, n) : cuts(z0, z1, n), ys = cuts(0, COL, 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) add(alongX ? box(c[i], c[i + 1], TOP + ys[j], TOP + ys[j + 1], z0, z1) : box(x0, x1, TOP + ys[j], TOP + ys[j + 1], c[i], c[i + 1]), 'wall', .2); };
  wall(-3.0, -2.6, -6.4, 4.4, 5, false); wall(2.6, 3.0, -6.4, 4.4, 5, false); wall(-3.0, 3.0, 2.6, 3.0, 4, true);

  // --- entablature: architrave, frieze (triglyphs), cornice
  const A = TOP + COL, y1 = A + .62, y2 = A + 1.18, y3 = A + ENT;
  const run = (n, len, emit) => { const c = cuts(-len, len, n, .4); for (let i = 0; i < n; i++) emit(c[i], c[i + 1]); };
  for (const s of [1, -1]) {
    run(11, W, (a, b) => { const z = s * D, o = box(a, b, A, y1, Math.min(z, z - s * 1.1), Math.max(z, z - s * 1.1)); add(o, 'beam'); });
    run(11, W, (a, b) => { const z = s * (D - .06), o = box(a, b, y1, y2, Math.min(z, z - s), Math.max(z, z - s));
      for (let k = 0; k < 11; k++) { const x = -W + .25 + k * (2 * W - .5) / 10; if (x > a && x < b) for (const dx of [-.17, 0, .17]) o.push(...box(x + dx - .065, x + dx + .065, y1, y2, Math.min(z, z + s * .16), Math.max(z, z + s * .16))); }
      add(o, 'beam', .72); });
    run(11, W + .4, (a, b) => { const z = s * (D + .42); add(box(a, b, y2, y3, Math.min(z, z - s * 1.5), Math.max(z, z - s * 1.5)), 'beam'); });
    run(15, D - 1.1, (a, b) => { const x = s * W; add(box(Math.min(x, x - s * 1.1), Math.max(x, x - s * 1.1), A, y1, a, b), 'beam');
      const o = box(Math.min(x, x - s) , Math.max(x, x - s) - (s > 0 ? .06 : 0), y1, y2, a, b); add(o, 'beam', .72);
      const q = s * (W + .4); add(box(Math.min(q, q - s * 1.4), Math.max(q, q - s * 1.4), y2, y3, a, b), 'beam'); });
  }

  // --- pediments: recessed tympanum in shards, raking cornice in beams
  const hw = W + .4, roofY = x => y3 + RISE * (1 - Math.abs(x) / hw);
  for (const s of [1, -1]) {
    const z = s * (D - .35), z0 = Math.min(z, z - s * .4), z1 = Math.max(z, z - s * .4), c = [-hw * .8, -3.1, -1.7, -.5, .9, 2.0, 3.3, hw * .8];
    const top = x => Math.max(y3 + .02, roofY(x) - .42);
    for (let i = 0; i < 7; i++) { const a = c[i], b = c[i + 1], sk = (i % 2 ? .35 : -.3), poly = [[a, y3], [b, y3]];
      const tb = i < 6 ? b + sk * .5 : b, ta = i > 0 ? a + (i % 2 ? -.3 : .35) * .5 : a; poly.push([tb, top(tb)]); if (ta < 0 && tb > 0) poly.push([0, top(0)]); poly.push([ta, top(ta)]); add(prism(poly, z0, z1), 'shard', .95); }
    for (const q of [1, -1]) for (let i = 0; i < 6; i++) { const a = q * hw * (i / 6), b = q * hw * ((i + 1) / 6), l = Math.min(a, b), r = Math.max(a, b), zz = s * (D + .5);
      add(prism([[l, roofY(l) - .02], [r, roofY(r) - .02], [r, roofY(r) + .26], [l, roofY(l) + .26]], Math.min(zz, zz - s * .9), Math.max(zz, zz - s * .9)), 'beam'); }
  }
  // --- roof slabs
  const rz = cuts(-D + .4, D - .4, 13, .3);
  for (const q of [1, -1]) for (let i = 0; i < 13; i++) for (let k = 0; k < 4; k++) { const a = q * (hw + .1) * k / 4, b = q * (hw + .1) * (k + 1) / 4, l = Math.min(a, b), r = Math.max(a, b);
    add(prism([[l, roofY(l)], [r, roofY(r)], [r, roofY(r) + .16], [l, roofY(l) + .16]], rz[i], rz[i + 1]), 'slab', .85); }
  return pieces;
}
