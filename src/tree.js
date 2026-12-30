// A tree built from code: roots below the ground line, trunk, branches and leaf clusters.
let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** where the four virtues are labelled, on the near side of the crown */
export const VIRTUES = [[-2.4, 5.0, 2.0], [1.3, 6.9, 1.7], [-1.0, 6.7, 1.8], [2.5, 5.0, 1.9]];

export function buildTree() {
  seed = 11; const pos = [], nor = [], dat = []; // dat = shade, sway, when it falls (0 = never)
  const vert = (p, n, d) => { pos.push(...p); nor.push(...n); dat.push(...d); };
  const limb = (path, radii, shade, sway) => {
    const S = 9, rings = path.map((p, i) => { const t = norm(add(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)], -1)), a = norm(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), b = cross(t, a);
      return Array.from({ length: S }, (_, k) => { const q = k / S * Math.PI * 2, n = add([a[0] * Math.cos(q), a[1] * Math.cos(q), a[2] * Math.cos(q)], b, Math.sin(q)); return [add(p, n, radii[i] * (1 + .10 * Math.sin(q * 3 + i * .7))), n]; }); });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < S; k++) { const j = (k + 1) % S, q = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], w = m => sway * m / rings.length, g = k % 3 ? 1 : .62; // a hint of bark
      for (const [m, l] of [[0, 0], [1, 0], [2, 1], [0, 0], [2, 1], [3, 1]]) vert(...q[m], [shade * g, w(i + l), 0]); }
  };
  const tips = [];
  const grow = (p, d, L, r, depth, down) => {
    const n = 5, path = [p], rad = [r]; let q = p, v = d;
    for (let i = 1; i <= n; i++) { v = norm(add(v, [(rnd() - .5) * .5, down ? -.06 : .09, (rnd() - .5) * .5])); q = add(q, v, L / n); if (down && q[1] > -.12) q[1] = -.12; path.push(q); rad.push(r * (1 - .42 * i / n)); }
    limb(path, rad, down ? .95 : .62, down ? 0 : depth * .25);
    if (depth >= (down ? 4 : 3)) { if (!down) tips.push(q); return; }
    const kids = down ? 2 + (rnd() < .5) : 3; const a0 = rnd() * 6.28;
    for (let k = 0; k < kids; k++) { const a = a0 + k / kids * 6.28, s = .62 + rnd() * .3; grow(q, norm(add(v, [Math.cos(a) * s, down ? -.12 - rnd() * .2 : .05, Math.sin(a) * s * (down ? .7 : 1)])), L * (.66 + rnd() * .16), r * .56, depth + 1, down); }
  };
  // trunk, flaring where it meets the ground
  const trunk = [[0, -.35, 0], [.02, .1, 0], [.08, .8, .03], [.0, 1.7, .06], [-.06, 2.6, .0], [.0, 3.1, 0]]; limb(trunk, [.78, .56, .40, .34, .32, .30], .95, 0);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + .3; grow([0, 2.95, 0], norm([Math.cos(a) * .95, .62 + (k % 2) * .35, Math.sin(a) * .95]), 1.75, .21, 1, false); }
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.28 + .9; grow([0, 3.0, 0], norm([Math.cos(a) * .42, 1, Math.sin(a) * .42]), 2.05, .2, 1, false); }
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + .2; grow([Math.cos(a) * .3, -.22, Math.sin(a) * .3], norm([Math.cos(a), -.42 - (k % 3) * .32, Math.sin(a) * .7]), 1.7, .2, 1, true); }
  // leaves: lit as rounded clumps so the crown reads as volumes in halftone
  const C = [0, 5.3, 0], leaf = (c, R, amt) => { for (let i = 0; i < amt; i++) {
    const n = norm([rnd() - .5, rnd() - .5, rnd() - .5]), p = add(c, n, R * Math.cbrt(rnd())), out = norm(add(p, C, -1)), N = norm(add([n[0] * .9, n[1] * .9, n[2] * .9], out, .7));
    const t = norm(cross(N, [rnd() - .5, rnd() - .5, rnd() - .5])), b = cross(N, t), s = .13 + rnd() * .10, sh = .62 + rnd() * .5, d = [sh, .7 + rnd() * .6, rnd() < .22 ? .08 + rnd() * .9 : 0];
    const A = add(p, t, -s), B = add(p, b, s * .55), D = add(p, t, s), E = add(p, b, -s * .55); for (const q of [A, B, D, A, D, E]) vert(q, N, d); } };
  tips.forEach(t => leaf(t, .78 + rnd() * .3, 120));
  // the four labels point at real twigs on the near side of the crown
  VIRTUES.forEach(v => { const t = tips.reduce((a, b) => len(add(a, v, -1)) < len(add(b, v, -1)) ? a : b), o = norm([t[0] * .55, 0, Math.abs(t[2]) + 1.2]); v.splice(0, 3, ...add(t, o, .7)); });
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), dat: new Float32Array(dat) };
}
