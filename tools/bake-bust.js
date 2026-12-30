// Runs in a browser. Takes the public "Plato" scan (Three D Scans) and resculpts it after portraits of Marcus Aurelius:
// cap of curls, wavy beard, moustache, carved irises, neck and draped cloak; bakes AO -> GLB.
import * as T from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';

let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const V = (x, y, z) => new T.Vector3(x, y, z);
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

async function pixels(url) {
  const i = await new T.ImageLoader().loadAsync(url), c = document.createElement('canvas');
  c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  return (u, v) => { u -= Math.floor(u); v -= Math.floor(v); const px = u * c.width - .5, py = (1 - v) * c.height - .5, x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0; const o = [0, 0, 0];
    for (const [a, b, w] of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]) { const k = 4 * (Math.min(c.height-1,Math.max(0,y0+b)) * c.width + Math.min(c.width-1,Math.max(0,x0+a))); for (let j=0;j<3;j++) o[j]+=d[k+j]*w; }
    return o; };
}

export async function bake(AO = 32) {
  const fbx = await new FBXLoader().loadAsync('/Plato.fbx'); let m; fbx.updateMatrixWorld(true); fbx.traverse(o => { if (o.isMesh) m = o; });
  let g = m.geometry.clone().applyMatrix4(m.matrixWorld); if (g.index) g = g.toNonIndexed();
  const nm = await pixels('/Plato_normals.png');
  // triangles -> keep, subdivide x2 (x4 each), displace normals from the normal map
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, oP = [], oN = [];
  for (let i = 0; i < P.count; i += 3) {
    const p = [0,1,2].map(k => V().fromBufferAttribute(P, i+k)), n = [0,1,2].map(k => V().fromBufferAttribute(N, i+k)), u = [0,1,2].map(k => new T.Vector2().fromBufferAttribute(U, i+k));
    const c = p[0].clone().add(p[1]).add(p[2]).divideScalar(3); c.x *= -1;
    if (c.y < .25 || (c.y < .405 && (c.z < .05 || Math.abs(c.x + .01) > .06 + (c.y - .25) * .46)) || (c.y < .335 && c.z < .09)) continue;
    const e1 = p[1].clone().sub(p[0]), e2 = p[2].clone().sub(p[0]), a = u[1].clone().sub(u[0]), b = u[2].clone().sub(u[0]), det = a.x*b.y - a.y*b.x || 1e-9;
    const tn = e1.clone().multiplyScalar(b.y/det).addScaledVector(e2, -a.y/det), bt = e2.clone().multiplyScalar(a.x/det).addScaledVector(e1, -b.x/det);
    const S = c.z > .13 && Math.abs(c.x) < .05 && c.y > .455 && c.y < .605 ? 7 : 3, at = (s, t) => { const w = [1-s-t, s, t], q = V(), nn = V(); let uu=0,vv=0; w.forEach((k, j) => { q.addScaledVector(p[j], k); nn.addScaledVector(n[j], k); uu += u[j].x*k; vv += u[j].y*k; }); nn.normalize();
      const x = nm(uu, vv), tx = tn.clone().addScaledVector(nn, -nn.dot(tn)).normalize(), by = bt.clone().addScaledVector(nn, -nn.dot(bt)).normalize();
      const kk = q.z > .06 && Math.abs(q.x) < .085 && q.y > .525 && q.y < .605 ? 1 : .42; const o = tx.multiplyScalar((x[0]/127.5-1)*kk).addScaledVector(by, (x[1]/127.5-1)*kk).addScaledVector(nn, x[2]/127.5-1).normalize();
      return [q, o]; };
    const put = (...v) => v.forEach(([q, o]) => { oP.push(-q.x, q.y, q.z); oN.push(-o.x, o.y, o.z); });
    for (let s = 0; s < S; s++) for (let t = 0; t < S - s; t++) {
      put(at(s/S,t/S), at(s/S,(t+1)/S), at((s+1)/S,t/S)); // winding flipped with the mirror
      if (s + t < S - 1) put(at((s+1)/S,t/S), at(s/S,(t+1)/S), at((s+1)/S,(t+1)/S));
    }
  }
  const warp = y => y < .425 ? .425 - (.425 - y) * .66 : y;
  for (let i = 0; i < oP.length; i += 3) { oP[i] = (oP[i] + .01) * .93 - .01; oP[i + 1] = warp(oP[i + 1]); }
  // the scan's nose is worn flat, so rebuild it: dip at the brow, straight bridge, tip, wings, underside.
  // it is a forward push h(x, y), so normals follow exactly from its slope
  const nose = (x, y) => { const d = Math.abs(x + .006), G = (q, w) => Math.exp(-((q / w) ** 2));
    const down = Math.min(1, Math.max(0, (.572 - y) / .062)), q = Math.min(1, Math.max(0, (y - .4790) / .031)), under = Math.sqrt(1 - (1 - q) ** 2) * ss(0, .25, q), w = .0105 + .0065 * down;
    const bridge = (.0245 * Math.pow(ss(0, 1, down) * .35 + down * .65, 1.1) + .0016 * G(y - .538, .014)) * under * Math.exp(-Math.pow(d / w, 2.4));
    const wing = .0075 * G(d - .0185, .0065) * G(y - .4975, .0085) * ss(.4825, .490, y);
    const dip = -.0050 * G(y - .5665, .012) * G(d, .015), lip = -.0045 * G(y - .477, .007) * G(d, .016);
    return bridge + wing + dip + lip; };
  for (let i = 0; i < oP.length; i += 3) { const x = oP[i], y = oP[i + 1]; if (oP[i + 2] < .13 || Math.abs(x) > .06 || y < .45 || y > .61) continue;
    const e = .0004, hx = (nose(x + e, y) - nose(x - e, y)) / (2 * e), hy = (nose(x, y + e) - nose(x, y - e)) / (2 * e), nz = oN[i + 2], v = V(oN[i] - hx * nz, oN[i + 1] - hy * nz, nz).normalize();
    oP[i + 2] += nose(x, y); oN[i] = v.x; oN[i + 1] = v.y; oN[i + 2] = v.z; }
  let head = new T.BufferGeometry(); head.setAttribute('position', new T.Float32BufferAttribute(oP, 3)); head.setAttribute('normal', new T.Float32BufferAttribute(oN, 3));
  head = mergeVertices(head, 1e-5);
  const hb = new MeshBVH(head.clone()), parts = [head];

  // ---- curls
  const cast = (o, d) => hb.raycastFirst(new T.Ray(o, d), T.DoubleSide);
  const C = V(-.01, .56, -.01);
  // 1 = hair: a cap of curls ending at the ears and the nape. 2 = beard: from the ears round under the lip
  const region = p => { const x = Math.abs(p.x + .01), front = ss(-.02, .10, p.z), side = ss(-.10, -.03, p.z);
    const hairline = T.MathUtils.lerp(T.MathUtils.lerp(.425, .50, side), 0.689 - ss(.045, .12, x) * .115, front);
    if (p.y > hairline && !(x > .10 && p.z > .10 && p.y < .60)) return 1;
    const top = .402 + ss(.022, .05, x) * .012 + ss(.07, .135, x) * .115;
    if (p.y < top && p.z > -.035 && !(p.y < .37 && x > .092)) return 2;
    return 0; };
  const locks = [], placed = [];
  function lock(p, n, s, kind, aim) {
    const down = (aim ? aim.clone().addScaledVector(n, -n.dot(aim)) : kind === 2 ? V((p.x + .01) * 1.6, -1, 0).addScaledVector(n, -n.dot(V((p.x + .01) * 1.6, -1, 0))) : V(0, -1, 0).addScaledVector(n, n.y)).normalize(), side = V().crossVectors(n, down);
    const hand = rnd() < .5 ? 1 : -1, SEG = 22, TOPV = 22, BOT = 4, RV = TOPV + BOT, cav = [], pos = [], idx = [], pts = [];
    // heading integrates along the lock: a lazy S that tightens into a curled tip
    const wavy = kind >= 2, ph = p.y * 95 + (p.x > -.01 ? 1 : -1) * p.x * 40 + rnd() * .9; let f = kind === 1 ? (rnd() - .5) * 3.4 : 0, x = 0, y = 0; const len = s * (kind === 3 ? 5.2 : kind === 2 ? 5.0 : 4.4), tight = 4.4 + rnd() * 2.4;
    const xy = []; for (let i = 0; i <= SEG; i++) { const t = i / SEG; xy.push([x, y]); if (wavy) f = (kind === 3 ? .22 : .62) * Math.sin(ph + t * 6.6) + hand * (kind === 3 ? .5 : 1.5) * t * t * t; else f += hand * (-.5 * Math.cos(t * 3) + tight * t * 1.0) / SEG * 2.1; x += Math.cos(f) * len / SEG; y += Math.sin(f) * len / SEG; }
    const mx = xy.reduce((q, k) => q + k[0], 0) / xy.length, my = xy.reduce((q, k) => q + k[1], 0) / xy.length;
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, dx = xy[i][0] - mx, dy = xy[i][1] - my, rr = (dx*dx + dy*dy) / .16 * .5;
      pts.push(p.clone().addScaledVector(down, dx).addScaledVector(side, dy).addScaledVector(n, s * (-.25 + .55 * Math.sin(t * Math.PI * .85) + .25 * t) - rr * 1.6)); }
    for (let i = 0; i <= SEG; i++) { const t = i / SEG, d = pts[Math.min(SEG, i+1)].clone().sub(pts[Math.max(0, i-1)]).normalize(), bn = V().crossVectors(d, n).normalize(), up = V().crossVectors(bn, d);
      const w = s * (wavy ? .56 : .80) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, .8))), .6) * (1.05 - .5 * t) + s * .015;
      // three carved strands across the top, plain underside
      for (let j = 0; j < RV; j++) { const top = j <= TOPV, q = top ? j / TOPV * Math.PI : Math.PI + (j - TOPV) / BOT * Math.PI, st = Math.cos(q), c = top ? Math.pow(Math.abs(Math.cos(st * Math.PI * (wavy ? .5 : 1.5) + .25 * Math.sin(t * 5))), .55) : 0;
        const gr = top ? .58 + .42 * c : 1; cav.push(top ? .30 + .70 * c : .3);
        const v = pts[i].clone().addScaledVector(bn, st * w * (.9 + .1 * c)).addScaledVector(up, Math.sin(q) * w * .72 * gr); pos.push(v.x, v.y, v.z); } }
    const R = RV; for (let i = 0; i < SEG; i++) for (let j = 0; j < R; j++) { const a = i*R+j, b = i*R+(j+1)%R; idx.push(a, b, a+R, b, b+R, a+R); }
    const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); l.setIndex(idx); l.computeVertexNormals();
    // orient outward
    const c0 = V(pos[0], pos[1], pos[2]).sub(pts[0]), n0 = V().fromBufferAttribute(l.attributes.normal, R*8), c8 = V(pos[R*8*3], pos[R*8*3+1], pos[R*8*3+2]).sub(pts[8]);
    if (n0.dot(c8) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i+1]] = [idx[i+1], idx[i]]; l.setIndex(idx); l.computeVertexNormals(); }
    l.setAttribute('cav', new T.Float32BufferAttribute(cav, 1)); locks.push(l);
  }
  const scatter = (kind, gap, size, lift, tries) => { const mine = [];
    for (let i = 0; i < tries; i++) { const z = 1 - 2 * rnd(), f = rnd() * Math.PI * 2, r = Math.sqrt(1 - z*z), d = V(r*Math.cos(f), z, r*Math.sin(f));
      const o = kind === 2 ? V(-.01, .40, .02) : C, h = hb.raycast(new T.Ray(o, d), T.DoubleSide).sort((a,b)=>b.distance-a.distance)[0]; if (!h) continue;
      const p = h.point.clone(); if (region(p) !== kind) continue; if (mine.some(q => q.distanceTo(p) < gap)) continue; mine.push(p.clone());
      const n = p.clone().sub(o).normalize(); n.lerp(d, .3).normalize(); lock(p.addScaledVector(n, lift), n, size * (.82 + rnd() * .4), kind); } return mine.length; };
  const stats = [scatter(1, .0235, .0175, .001, 9000), scatter(1, .0275, .0185, .010, 8000), scatter(1, .034, .0185, .020, 5000), scatter(2, .0205, .0160, .000, 12000), scatter(2, .0260, .0168, .008, 9000), scatter(2, .036, .0170, .014, 5000)];
  // moustache: strands laid by hand from under the nose, sweeping out and down past the mouth
  for (const q of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) { const t = i / 4, o = V(-.01 + q * (.007 + .046 * t), .4665 - row * .009 - .026 * t * t, 1), h = hb.raycastFirst(new T.Ray(o, V(0, 0, -1)), T.DoubleSide); if (!h) continue;
    const n = V(q * .35 * t, .1, 1).normalize(); lock(h.point.clone().addScaledVector(n, .0015 + .002 * row), n, 0.0122 + .003 * t, 3, V(q * (1 - .55 * t), -.38 - .9 * t, 0)); }
  parts.push(...locks);

  // ---- neck + drapery
  let foldCav = 1;
  const grid = (nu, nv, f) => { const pos = [], idx = [], cav = [];  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const p = f(i / nu * Math.PI * 2, j / nv); pos.push(p.x, p.y, p.z); cav.push(foldCav); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j*nu+i, b = j*nu+(i+1)%nu; idx.push(a, b, a+nu, b, b+nu, a+nu); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.setAttribute('cav', new T.Float32BufferAttribute(cav, 1)); q.setIndex(idx); q.computeVertexNormals(); return q; };
  // neck: the two long muscles run from behind the ears to the notch between the collarbones,
  // the shoulder muscle spreads at the sides and back, and the beard throws a shadow on it
  parts.push(grid(200, 80, (a, v) => { const y = .50 - v * .36, f = Math.atan2(Math.cos(a), Math.sin(a)), u = Math.abs(f), g = (x, w) => Math.exp(-((x / w) ** 2));
    const k = ss(.245, .43, y), line = .20 + 1.62 * Math.pow(k, .85), cord = g(u - line, .20) * (1 - .35 * k), valley = g(u - line * .52, .24) * (1 - k);
    const spread = ss(.7, 1.45, u) * (.030 * ss(.37, .27, y) + .085 * ss(.30, .20, y)) + (1 - ss(.7, 1.45, u)) * .022 * ss(.27, .19, y);
    const rad = .079 + .012 * cord - .006 * valley + .0075 * g(u, .20) * g(y - .335, .022) - .011 * g(u, .20) * g(y - .243, .016) + spread + .008 * ss(.40, .48, y);
    const under = .318 + .13 * ss(.45, 1.7, u); // where the beard ends above this point
    foldCav = (.16 + .84 * ss(-.004, .062, under - y)) * (1 - .38 * valley) * (1 - .45 * g(u, .22) * g(y - .243, .018)) * (.72 + .28 * Math.min(1, cord + .45)) * (.35 + .65 * ss(.205, .245, y));
    if (u > 1.9) foldCav = Math.max(foldCav, .55);
    return V(-.01 + Math.cos(a) * rad * 1.06, y, -.052 + (y - .25) * .10 + Math.sin(a) * rad); })); foldCav = 1;
  const wob = (a, b) => Math.sin(a * 2.3 + b * 4.1) * .5 + Math.sin(a * 5.1 - b * 2.7 + 1.3) * .3 + Math.sin(a * 1.1 + b * 9.3) * .2;
  const cloth = (lift, amp, freq, ph, skew) => (a, v) => {
    const s = Math.sin(a), c = Math.cos(a), q = Math.pow(v, .8);
    const rx = T.MathUtils.lerp(.118, .345, Math.sin(Math.min(1, q * 1.15) * Math.PI / 2)) , rz = T.MathUtils.lerp(.115, .19, Math.sin(Math.min(1, q * 1.3) * Math.PI / 2));
    const drop = .262 - .34 * Math.pow(q, 1.9) - .05 * q * Math.abs(c) + .035 * (1 - q) * (s < 0 ? 1 : -.7 * s);
    const w = a * freq + skew * v * 5 + wob(a, v) * 1.7 + ph, ridge = 1 - Math.pow(Math.abs(Math.sin(w * .5)), .75) + .3 * (1 - Math.abs(Math.sin(w * 1.13 + 1))); foldCav = .22 + .78 * Math.min(1, ridge * 1.25);
    const k = lift + amp * ridge * (.45 + .8 * v) , l = V(c / rx * .2, .45 + .3 * (1 - v), s / rz * .15).normalize();
    return V(-.01 + c * rx, drop, -.055 + s * rz).addScaledVector(l, k); };
  parts.push(grid(480, 90, cloth(0, .020, 15, 0, 1.6)));
  // rolled hem round the neckline, so the cloak has thickness where it meets the skin
  { const hem = cloth(0, .020, 15, 0, 1.6); parts.push(grid(300, 12, (a, v) => { const c = hem(a, .015), q = -v * Math.PI * 2, t = .0125 + .0045 * Math.sin(a * 5.3 + 1) + .003 * Math.sin(a * 11); foldCav = .45 + .55 * Math.max(0, Math.sin(q)); return V(c.x + Math.cos(a) * Math.cos(q) * t, c.y + Math.sin(q) * t * .95 + .003, c.z + Math.sin(a) * Math.cos(q) * t); })); foldCav = 1; }
  // second mantle layer thrown over the shoulder on the viewer's right
  const man = cloth(.022, .022, 13, 2, -2.2);
  parts.push(grid(320, 80, (a, v) => { const aa = -.95 + (a / (Math.PI * 2)) * 2.15, e = Math.sin(a / 2); const p = man(aa, .05 + v * .95); return p.addScaledVector(V(0, -1, 0), .03 * (1 - ss(0, .12, e))); }));

  // fibula: the round brooch that pins an emperor's cloak at his right shoulder
  { const lathe = new T.LatheGeometry([[0, .016], [.010, .016], [.013, .010], [.017, .010], [.020, .015], [.026, .015], [.030, .008], [.030, -.02]].map(p => new T.Vector2(...p)), 40);
    lathe.deleteAttribute('uv'); { const ix = lathe.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i+1]] = [ix[i+1], ix[i]]; lathe.computeVertexNormals(); } lathe.applyMatrix4(new T.Matrix4().compose(V(-.175, .235, .085), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-.25, .55, .8).normalize()), V(1.15, 1.15, 1.15))); parts.push(lathe); }

  // nostrils: drilled shadows on the underside
  { const hp = head.attributes.position, cv = new Float32Array(hp.count).fill(1); for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i); if (hp.getZ(i) < .14 || y > .5 || y < .478) continue; const d = Math.abs(x + .006); cv[i] = 1 - .9 * Math.exp(-(((d - .0095) / .0045) ** 2) - ((y - .4865) / .0035) ** 2); } head.setAttribute('cav', new T.BufferAttribute(cv, 1)); }
  // ---- carved irises, the way Roman sculptors cut them from Marcus's time on
  for (const [ex, ey] of [[-.0600, .5495], [.0420, .5480]]) { const R = 14, S = 40, pos = [], cav = [], idx = [], nor = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const d = i / R * .0102, a = j / S * Math.PI * 2, x = ex + Math.cos(a) * d, y = ey + Math.sin(a) * d * .92, h = hb.raycastFirst(new T.Ray(V(x, y, 1), V(0, 0, -1)), T.DoubleSide);
      pos.push(x, y, h.point.z + .0007 - .0012 * ss(.0088, .0102, d)); const k = .017; nor.push(...V((x - ex) / k, (y - ey) / k + .05, 1).normalize().toArray());
      cav.push(d < .0036 ? .10 : 1 - .72 * Math.exp(-(((d - .0080) / .0011) ** 2))); }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i*S+j, b = i*S+(j+1)%S; idx.push(a, a+S, b, b, a+S, b+S); }
    const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); e.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); e.setAttribute('cav', new T.Float32BufferAttribute(cav, 1)); e.setIndex(idx); parts.push(e); }

  // ---- bake AO, export
  const clean = parts.map(p => { if (!p.attributes.cav) p.setAttribute('cav', new T.BufferAttribute(new Float32Array(p.attributes.position.count).fill(1), 1)); const q = p.index ? p : mergeVertices(p); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'cav') q.deleteAttribute(k); return q; });
  const all = mergeGeometries(clean), bvh = new MeshBVH(all.clone(), { maxLeafTris: 4 }), ap = all.attributes.position, an = all.attributes.normal, col = new Float32Array(ap.count * 3), ray = new T.Ray();
  const dirs = []; for (let i = 0; i < AO; i++) { const z = 1 - (i + .5) / AO, f = i * 2.39996, r = Math.sqrt(1 - z*z); dirs.push(V(r*Math.cos(f), r*Math.sin(f), z)); }
  const q = new T.Quaternion(), Z = V(0,0,1), n = V();
  for (let i = 0; i < ap.count; i++) { n.fromBufferAttribute(an, i); q.setFromUnitVectors(Z, n); let o = 0, tot = 0;
    for (const d of dirs) { ray.direction.copy(d).applyQuaternion(q); ray.origin.fromBufferAttribute(ap, i).addScaledVector(n, .0012); const h = bvh.raycastFirst(ray, T.DoubleSide, 0, .12); tot += d.z; if (h) o += d.z * (1 - h.distance / .12 * .6); }
    col[i*3] = col[i*3+1] = col[i*3+2] = (1 - o / tot) * all.attributes.cav.getX(i); }
  all.deleteAttribute('cav');
  all.setAttribute('color', new T.BufferAttribute(col, 3));
  const mesh = new T.Mesh(all, new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true })); mesh.name = 'bust';
  const buf = await new GLTFExporter().parseAsync(mesh, { binary: true });
  return { buf, mesh, stats, verts: ap.count };
}
