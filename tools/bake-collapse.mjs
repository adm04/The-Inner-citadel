// Rigid-body bake of the temple collapse -> src/assets/collapse.bin
// layout: Uint16 pieces, Uint16 frames, then frames*pieces*8 Int16 (px py pz 0 | qx qy qz qw), pos * 1/1000
import R from '@dimforge/rapier3d-compat';
import fs from 'node:fs';
import { buildTemple } from '../src/temple.js';
await R.init();
const P = buildTemple(), FR = 110, FPS = 20, SUB = 6, w = new R.World({ x: 0, y: -9.81, z: 0 });
w.timestep = 1 / (FPS * SUB);
w.createCollider(R.ColliderDesc.cuboid(80, 1, 80).setTranslation(0, -1, 0).setFriction(1));
const bodies = P.map(p => {
  const b = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(...p.c).setLinearDamping(.12).setAngularDamping(.5));
  const k = .9, h = p.half.map(v => Math.max(.04, v * k));
  const poly = p.kind === 'shard' || p.kind === 'slab' || p.kind === 'beam';
  const d = p.kind === 'drum' ? R.ColliderDesc.cylinder(h[1], h[0]) : poly ? R.ColliderDesc.convexHull(Float32Array.from(p.tris.map(v => v * .9))) : R.ColliderDesc.cuboid(...h);
  w.createCollider(d.setFriction(.45).setRestitution(.05).setDensity(2), b); return b;
});
// a wave that eats the building from the front right corner to the back left
const rel = P.map(p => p.kind === 'step' || p.kind === 'floor' ? 1e9 : (5.4 - p.c[0]) / 10.8 * 1.75 + (9.4 - p.c[2]) / 18.8 * 1.15 + p.r * .3 + (p.kind === 'drum' ? (1 - Math.min(1, (p.c[1] - 1.2) / 5)) * .18 : 0));
const out = new Int16Array(FR * P.length * 8), done = new Set();
const q16 = v => Math.max(-32767, Math.min(32767, Math.round(v)));
for (let f = 0; f < FR; f++) {
  bodies.forEach((b, i) => { const t = b.translation(), q = b.rotation(), o = (f * P.length + i) * 8, p = P[i];
    let y = t.y, x = t.x; if (p.kind === 'step') { const k = Math.min(1, Math.max(0, (f / FPS - 2.6 - p.r * .5 + p.c[0] * -.06) / 1.2)); y -= k * k * (p.r > .45 ? .25 + p.r * .5 : p.r * .12); x += k * (p.r - .5) * .25; }
    out.set([q16(x * 1000), q16(y * 1000), q16(t.z * 1000), 0, q16(q.x * 32767), q16(q.y * 32767), q16(q.z * 32767), q16(q.w * 32767)], o); });
  for (let s = 0; s < SUB; s++) { const t = f / FPS + s / FPS / SUB;
    bodies.forEach((b, i) => { if (!done.has(i) && t >= rel[i]) { done.add(i); const p = P[i], a = (p.r * 977) % 1, c = (p.r * 331) % 1; b.setBodyType(R.RigidBodyType.Dynamic, true);
      const k = p.kind === 'drum' || p.kind === 'cap' ? 1.7 : 1; b.setLinvel({ x: (a - .42) * 2.2 * k, y: -c * 1.2, z: (c - .42) * 2.4 * k }, true); b.setAngvel({ x: (a - .5) * 4 * k, y: (c - .5) * 2, z: (p.r - .6) * 4 * k }, true); } });
    w.step(); }
}
// quaternion hemisphere continuity so frames can be lerped
for (let i = 0; i < P.length; i++) for (let f = 1; f < FR; f++) { const a = ((f - 1) * P.length + i) * 8 + 4, b = (f * P.length + i) * 8 + 4; let d = 0; for (let k = 0; k < 4; k++) d += out[a + k] * out[b + k]; if (d < 0) for (let k = 0; k < 4; k++) out[b + k] *= -1; }
const file = Buffer.concat([Buffer.from(Uint16Array.of(P.length, FR).buffer), Buffer.from(out.buffer)]);
fs.writeFileSync(new URL('../src/assets/collapse.bin', import.meta.url), file);
console.log('pieces', P.length, 'tris', P.reduce((s, p) => s + p.tris.length / 9, 0), 'bytes', file.length, 'max|x| last', Math.max(...bodies.map(b => Math.abs(b.translation().x))));
