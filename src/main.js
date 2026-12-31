import * as T from 'three';
import Lenis from 'lenis';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildTemple } from './temple.js';
import { buildColosseum } from './colosseum.js';
import { initDay } from './day.js';
import { initLife } from './life.js';
import { buildTree, VIRTUES } from './tree.js';
import { pointsVert, pointsFrag, trailFrag, quadVert } from './shaders.js';
import bustUrl from './assets/bust.glb?url';
import collapseUrl from './assets/collapse.bin?url';

const $ = s => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const io = x => x * x * (3 - 2 * x);
const io2 = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const mix = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- timeline (fractions of the whole scroll) ---------------- */
const TL = {
  turn: [0, .12],       // front view -> profile, today -> 175 AD
  burst: [.255, .365],  // bust -> dust -> temple, -> 180 AD
  fall: [.42, .575],    // collapse, -> 476 AD
  rebuild: [.59, .69],  // rubble -> dust -> the Colosseum as it stands now
  return: [.82, .94],   // Colosseum -> dust -> bust, -> today
};

T.ColorManagement.enabled = false; // every colour below is written to the screen exactly as typed

/* ---------------- renderer ---------------- */
const canvas = $('#gl');
let gl = true, renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); }
catch { gl = false; renderer = new Proxy({}, { get: () => () => {} }); } // no WebGL: the text still works, without the pictures
canvas.addEventListener('webglcontextrestored', () => { dirty = true; });
renderer.setClearColor(0x8b1a15, 1);
renderer.autoClear = false;
renderer.outputColorSpace = T.LinearSRGBColorSpace; // palette colours are written as-is

const rtOpts = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, samples: 4 };
const rtBust = new T.WebGLRenderTarget(4, 4, rtOpts), rtTemple = new T.WebGLRenderTarget(4, 4, rtOpts), rtColos = new T.WebGLRenderTarget(4, 4, rtOpts), rtTree = new T.WebGLRenderTarget(4, 4, rtOpts);
let trail = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));

/* Each 3D scene is rendered to a tiny buffer - one texel per dither cell - holding
   (luminance, coverage). The points pass then turns every texel into a particle. */
const bustScene = new T.Scene(), bustCam = new T.PerspectiveCamera(24, 1, .1, 20), bust = new T.Group();
bustScene.add(bust);
const bustMat = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: `varying vec3 vN; varying vec3 vV; varying float vA;
    #ifdef USE_COLOR
      #define AO color.r
    #else
      #define AO 1.
    #endif
    void main(){ vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position,1.); vV = -m.xyz; vA = AO; gl_Position = projectionMatrix * m; }`,
  uniforms: { side: { value: 0 } },
  fragmentShader: `uniform float side; varying vec3 vN; varying vec3 vV; varying float vA;
    void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
      float key = max(0., dot(n, normalize(mix(vec3(-.62,.62,.55), vec3(-.72,.66,.10), side))));
      float fill = max(0., dot(n, normalize(vec3(.75,.15,.5))));
      float sky = .5 + .5 * n.y;
      float ao = smoothstep(.0, .72, vA);
      float l = (key * .92 + fill * mix(.26, .34, side) + sky * .14) * mix(.12, 1., ao) + .05;
      l = min(.97, l * (.82 + .3 * l));
      gl_FragColor = vec4(l, 1., 0., 1.); }`,
});

const stoneScene = new T.Scene(), temple = new T.Group(), colos = new T.Group(), templeCam = new T.PerspectiveCamera(35, 1, .5, 200), colosCam = new T.PerspectiveCamera(30, 1, .5, 200);
stoneScene.add(temple, colos);
const templeMat = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: { tex: { value: null }, frame: { value: 0 }, frames: { value: 1 } },
  vertexShader: `attribute float piece; attribute float shade; uniform sampler2D tex; uniform float frame, frames; varying vec3 vN; varying float vS; varying vec3 vW;
    vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    void main(){
      float f0 = floor(frame), f1 = min(f0 + 1., frames - 1.), k = frame - f0; int px = int(piece + .5) * 2;
      vec3 p = mix(texelFetch(tex, ivec2(px, int(f0)), 0).xyz, texelFetch(tex, ivec2(px, int(f1)), 0).xyz, k);
      vec4 q = normalize(mix(texelFetch(tex, ivec2(px + 1, int(f0)), 0), texelFetch(tex, ivec2(px + 1, int(f1)), 0), k));
      vN = rot(q, normal); vS = shade; vec3 w = rot(q, position) + p; vW = w;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragmentShader: `varying vec3 vN; varying float vS; varying vec3 vW;
    void main(){ vec3 n = normalize(vN); if(dot(n, cameraPosition - vW) < 0.) n = -n;
      float key = max(0., dot(n, normalize(vec3(.28,.42,.86))));
      float l = .10 + key * .56 + max(0., -n.x) * .13;
      gl_FragColor = vec4(clamp(l * vS, .05, .9), 1., 0., 1.); }`,
});
// sparse dotted ground
const ground = new T.Mesh(new T.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new T.ShaderMaterial({
  vertexShader: `varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec3 w; void main(){ float d = length(w.xz - vec2(2., 6.)); float l = .088 * (1. - smoothstep(12., 38., d)); if(l < .02) discard; gl_FragColor = vec4(l, 1., 0., 1.); }`,
}));
stoneScene.add(ground);
const dust = makeDust(); stoneScene.add(dust);

function makeDust() {
  const N = 2600, p = new Float32Array(N * 3), v = new Float32Array(N * 4), r = Math.random;
  for (let i = 0; i < N; i++) {
    const x = mix(-5.2, 5.2, r()), z = mix(-9, 9.4, Math.pow(r(), .5)); p.set([x, mix(1, 9, r()), z], i * 3);
    const a = r() * 6.283, s = Math.pow(r(), .6) * 5; v.set([Math.cos(a) * s + 1, (r() * .9 + .1) * 5, Math.sin(a) * s, (5.4 - x) / 10.8 * 35 + (9.4 - z) / 18.8 * 23 + 6 + r() * 26], i * 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('vel', new T.BufferAttribute(v, 4));
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { frame: { value: 0 } },
    vertexShader: `attribute vec4 vel; uniform float frame; void main(){ float t = (frame - vel.w) / 20.; vec3 p = position + vel.xyz * (1. - exp(-t * .9)); p.y -= .22 * t * t;
      gl_Position = t < 0. || p.y < 0. ? vec4(2.,2.,2.,1.) : projectionMatrix * viewMatrix * vec4(p,1.); gl_PointSize = 1.; }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(.95, 1., 0., 1.); }` }));
  m.frustumCulled = false; return m;
}

/* ---------------- particles ---------------- */
const U = {
  tSrc: { value: null }, flash: { value: 0 }, build: { value: 2 }, tTrail: { value: null },
  grid: { value: new T.Vector2(1, 1) }, res: { value: new T.Vector2(1, 1) }, cell: { value: 3 }, src: { value: 0 }, morph: { value: 0 }, time: { value: 0 },
  fade: { value: new T.Vector4(-2, -1, 2, 3) }, boxA: { value: new T.Vector4() }, boxB: { value: new T.Vector4() }, core: { value: new T.Vector2() }, color: { value: new T.Color().setRGB(232 / 255, 220 / 255, 200 / 255) },
};
const dotsMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: pointsVert, fragmentShader: pointsFrag, depthTest: false, depthWrite: false });
const dotsGeo = new T.BufferGeometry(); const dots = new T.Points(dotsGeo, dotsMat); dots.frustumCulled = false;
const dotsScene = new T.Scene(); dotsScene.add(dots);
const cam0 = new T.Camera();
const trailMat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: quadVert, fragmentShader: trailFrag, depthTest: false,
  uniforms: { prev: { value: null }, a: { value: new T.Vector2() }, b: { value: new T.Vector2() }, vel: { value: new T.Vector2() }, aspect: { value: 1 }, power: { value: 0 }, dt: { value: .016 } } });
const trailScene = new T.Scene(); const tq = new T.Mesh(new T.PlaneGeometry(2, 2), trailMat); tq.frustumCulled = false; trailScene.add(tq);

/* ---------------- layout ---------------- */
let W = 1, H = 1, aspect = 1, portrait = false;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = canvas.clientHeight || innerHeight; aspect = W / H; portrait = aspect < 1;
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W * dpr), Math.round(H * dpr), false);
  // 3px cells at 1080p, scaled so the image keeps the same grain on other screens
  const cell = Math.max(2, Math.round(3 * dpr * clamp(H / 1080, .7, 2)));
  const cols = Math.ceil(W * dpr / cell), rows = Math.ceil(H * dpr / cell);
  rtBust.setSize(cols, rows); rtTemple.setSize(cols, rows); rtColos.setSize(cols, rows); rtTree.setSize(cols, rows);
  trail.forEach(t => t.setSize(Math.ceil(cols / 3), Math.ceil(rows / 3)));
  U.cell.value = cell; U.grid.value.set(cols, rows); U.res.value.set(Math.round(W * dpr), Math.round(H * dpr));
  dotsGeo.dispose(); // frees the old buffer, which three would otherwise keep on every resize
  dotsGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(cols * rows), 1)); dotsGeo.boundingSphere = new T.Sphere(new T.Vector3(), 1e9); dotsGeo.setDrawRange(0, cols * rows);
  bustCam.aspect = templeCam.aspect = colosCam.aspect = treeCam.aspect = cols / rows; dirty = true;
}

/* ---------------- choreography ---------------- */
// pivot = middle of the head. sx/sy = where it sits on screen, h = world units per screen height
const POSE = {
  front:   { yaw: .10, pitch: -.13, roll: .02, sx: .512, sy: .485, h: .725 },
  profile: { yaw: -1.40, pitch: -.02, roll: 0, sx: .675, sy: .47, h: .40 },
};
let quoteEnd = 0;
const measure = () => { const r = $('#t1'); quoteEnd = r.offsetTop + r.offsetHeight; dirty = true; };
const PIVOT = new T.Vector3(-.01, .52, 0);
function poseBust(k, spin) {
  const a = POSE.front, b = POSE.profile, e = n => mix(a[n], b[n], k), p = {};
  for (const n in a) p[n] = e(n);
  p.h = a.h * Math.pow(b.h / a.h, k); // even-feeling zoom
  if (portrait) { p.h *= mix(1.02 / clamp(aspect * 1.35, .5, 1.2), 2.15, k); p.sx = mix(.5, .64, k); p.sy = mix(.52, .70, k);
    const y = 1 - quoteEnd / H; // the quote sits above the profile, however long it is
    U.fade.value.set(mix(.21, .09, k), mix(.35, .17, k), mix(1.3, y - .11, k), mix(1.4, y - .01, k)); }
  else U.fade.value.set(-2, -1, 2, 3);
  const dist = p.h / 2 / Math.tan(bustCam.fov * Math.PI / 360);
  bustCam.position.set(-(p.sx - .5) * p.h * aspect, (p.sy - .5) * p.h, dist);
  bustCam.near = Math.max(.02, dist - .8); bustCam.far = dist + 2; bustCam.updateProjectionMatrix();
  bustMat.uniforms.side.value = k;
  bust.rotation.set(p.pitch, p.yaw + spin, p.roll);
}
function poseTemple(t) {
  const a = -.60 + t * .20, r = portrait ? 26 / clamp(aspect * 1.25, .45, 1) : 26; // slow drift round the corner
  templeCam.position.set(Math.sin(a) * r, 1.15, Math.cos(a) * r + 3);
  templeCam.lookAt(portrait ? 0 : -1.55 + t * .4, 4.95, 3); templeCam.updateProjectionMatrix();
}

function poseColos(t, centred) {
  const a = -.95 + t * .5, r = portrait ? 43 / clamp(aspect * 1.15, .45, 1) : centred ? 29 : 32, e = .24;
  colosCam.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r);
  colosCam.lookAt(0, portrait ? 1.6 : 2.2, 0);
  // slide the picture sideways without changing the perspective, to leave room for the headline
  if (centred || portrait) colosCam.clearViewOffset(); else colosCam.setViewOffset(1000 * aspect, 1000, -190 * aspect / 1.78, -60, 1000 * aspect, 1000);
  colosCam.updateProjectionMatrix();
}
const colosMat = new T.ShaderMaterial({ side: T.DoubleSide,
  vertexShader: `attribute float shade; varying vec3 vN; varying float vS; varying vec3 vW; void main(){ vN = normal; vS = shade; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec3 vN; varying float vS; varying vec3 vW;
    void main(){ vec3 n = normalize(vN); if(dot(n, cameraPosition - vW) < 0.) n = -n;
      float l = .07 + max(0., dot(n, normalize(vec3(-.80, .45, .42)))) * .80 + max(0., n.z) * .10;
      gl_FragColor = vec4(clamp(l * vS, .03, .93), 1., 0., 1.); }` });
{ const { pos, shade } = buildColosseum(), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('shade', new T.BufferAttribute(shade, 1)); g.computeVertexNormals();
  const m = new T.Mesh(g, colosMat); m.frustumCulled = false; colos.add(m); }

/* ---------------- the tree ---------------- */
const treeScene = new T.Scene(), treeCam = new T.PerspectiveCamera(30, 1, .5, 100);
const soilReach = { value: 40 };
const treeMat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { wind: { value: 0 }, sway: { value: 0 }, fall: { value: 0 } },
  vertexShader: `attribute vec3 dat; uniform float wind, sway, fall; varying vec3 vN; varying float vD;
    void main(){ vec3 p = position; float w = dat.y * wind, h = max(0., p.y - 2.) * .10;
      p.x += (h * (1.1 + .5 * sin(sway * 1.3 + p.y * .6)) + .16 * sin(sway * 5. + p.x * 3. + p.z * 4.)) * w; p.y -= h * .3 * w; p.z += .12 * sin(sway * 4.3 + p.x * 4.) * w;
      if(dat.z > 0.){ float t = max(0., fall - dat.z * .75) * 4.; float d = min(p.y - .04, t * 6.5); p.y -= d; p.x += (sin(d * 1.7 + dat.z * 40.) * .35 + d * .16) * step(.001, d); p.z += cos(d * 1.3 + dat.z * 60.) * .3 * step(.001, d); }
      vN = normal; vD = dat.x; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: `varying vec3 vN; varying float vD;
    void main(){ vec3 n = normalize(vN); float l = .05 + max(0., dot(n, normalize(vec3(-.62, .62, .50)))) * .80 + max(0., n.z) * .10;
      gl_FragColor = vec4(clamp(l * vD, .035, .95), 1., 0., 1.); }` });
{ const { pos, nor, dat } = buildTree(), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('dat', new T.BufferAttribute(dat, 3));
  const m = new T.Mesh(g, treeMat); m.frustumCulled = false; treeScene.add(m);
  // a thin disc of soil: the roots show underneath it. Its unlit rim still hides them on tall screens
  treeScene.add(new T.Mesh(new T.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { reach: soilReach }, vertexShader: `varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 w; uniform float reach; void main(){ if(length(w.xz) > reach) discard; float l = .20 * (1. - smoothstep(5., 15., length(w.xz))); gl_FragColor = vec4(l, 1., 0., 1.); }` }))); }
// panels: [start, end] in the tree's own scroll; then where the camera looks and how tall the view is
const PN = [[.10, .24], [.27, .40], [.43, .55], [.58, .70], [.73, .86], [.89, 1.01]];
const SHOT = [[0, 3.3, 11.6], [.20, 3.3, 11.6], [.28, -1.0, 6.6], [.40, -1.0, 6.6], [.46, 1.9, 6.4], [.55, 2.1, 6.4], [.61, 4.3, 10.4], [.70, 4.3, 10.4], [.76, 5.3, 7.6], [.86, 5.3, 7.6], [.91, 3.0, 9.6], [1.01, 3.0, 9.6]];
const names = [...document.querySelectorAll('.names li')], panels = [...document.querySelectorAll('.pn')], v3 = new T.Vector3();
function poseTree(q) {
  let i = 1; while (i < SHOT.length - 1 && q > SHOT[i][0]) i++; const a = SHOT[i - 1], b = SHOT[i], k = io(seg(q, a[0], b[0])); let y = mix(a[1], b[1], k), h = mix(a[2], b[2], k);
  if (portrait) h = Math.max(h * 1.55, 8.6 / aspect * (h / 11.6) * 1.12);
  const low = io(seg(q, .20, .28)) * (1 - io(seg(q, .40, .46))); // eye at ground level while the roots are shown
  soilReach.value = mix(2.8, 40, (1 - low) ** 2); if (portrait) h *= 1 + .2 * seg(y, 4.4, 5.3);
  const yaw = -.34 + q * .55, r = h / 2 / Math.tan(treeCam.fov * Math.PI / 360);
  treeCam.position.set(Math.sin(yaw) * r, mix(y + r * .05, .10, low), Math.cos(yaw) * r); treeCam.lookAt(0, y, 0);
  if (portrait) treeCam.setViewOffset(1000 * aspect, 1000, 0, -205, 1000 * aspect, 1000); else treeCam.setViewOffset(1000 * aspect, 1000, -185 * aspect / 1.78, 0, 1000 * aspect, 1000);
  treeCam.updateProjectionMatrix(); treeCam.updateMatrixWorld();
  const u = treeMat.uniforms; u.wind.value = io(seg(q, .55, .61)) * (1 - io(seg(q, .70, .76))); u.sway.value = q * 130;
  u.fall.value = seg(q, .87, 1);
}
function domTree(q) {
  panels.forEach((n, i) => { n.classList.toggle('in', q >= PN[i][0] && q < PN[i][1]); n.classList.toggle('out', q >= PN[i][1]); });
  const on = q > .765 && q < .86; names.forEach((n, i) => { n.classList.toggle('in', on); if (!on) return; v3.set(...VIRTUES[i]).project(treeCam); n.classList.toggle('flip', v3.x > .35); n.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px, ${((1 - v3.y) / 2 * H).toFixed(1)}px)`; });
}

const NOW = new Date().getFullYear();
const fmt = y => { y = Math.round(y); return y >= NOW ? String(NOW) : `${y} AD`; };
function yearAt(p) {
  if (p < TL.burst[0]) return mix(NOW, 175, io(seg(p, ...TL.turn)));            // Marcus is writing the Meditations
  if (p < TL.fall[0]) return mix(175, 180, io(seg(p, ...TL.burst)));            // his death, the height of the empire
  if (p < TL.rebuild[0]) return mix(180, 476, io(seg(p, TL.fall[0], TL.fall[1] - .03)));
  if (p < TL.return[0]) return mix(476, 1870, io(seg(p, TL.rebuild[0], TL.return[0])));
  return mix(1870, NOW, io(seg(p, ...TL.return)));
}
const el = { t1: $('#t1'), t2: $('#t2'), t3: $('#t3'), year: $('#year'), num: $('#year span'), mouse: $('#mouse'), end: $('#end') };
const state = (n, p, a, b) => { n.classList.toggle('in', p >= a && p < b); n.classList.toggle('out', p >= b); };
function dom(p, q) {
  state(el.t1, p, .075, .268); state(el.t2, p, .335, .602); el.t2.classList.toggle('fallen', p > .455); state(el.t3, p, .665, .835);
  const y = fmt(yearAt(p)); if (el.num.textContent !== y) el.num.textContent = y;
  const run = p > .008 && p < .955; el.year.classList.toggle('on', run); el.mouse.classList.toggle('on', p > .008 && p < .945);
  const fin = p > .945 && q < .02; el.end.classList.toggle('in', fin); el.end.inert = !fin;
  el.end.querySelectorAll('.lines').forEach((n, i) => n.classList.toggle('in', fin && p > (i ? .97 : .945)));
}

/* ---------------- loop ---------------- */
try { history.scrollRestoration = 'manual'; } catch {} // always open on the bust
const lenis = new Lenis({ lerp: reduced ? 1 : .085, wheelMultiplier: .9, anchors: false });
// the animation runs over the track only; the timeline section comes after it
const learnEl = $('#learn'), lifeEl = $('#life'), yearEl = $('#timeline'), trackEnd = () => Math.max(1, learnEl.offsetTop - innerHeight);
const learnAt = q => trackEnd() + q * (lifeEl.offsetTop - innerHeight - trackEnd()), learnP = () => clamp((scrollY - trackEnd()) / Math.max(1, learnAt(1) - trackEnd()));
const at = p => p * trackEnd();
const toQuote = () => lenis.scrollTo(at(.16), { duration: 3 });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); const to = a.getAttribute('href'); if (to === '#top') lenis.scrollTo(0, { duration: 2.5 }); if (to === '#quote') toQuote(); });

const ptr = { x: 0, y: 0, px: 0, py: 0, live: false, vx: 0, vy: 0 };
addEventListener('pointermove', e => { const x = e.clientX / W, y = 1 - e.clientY / H; if (!ptr.live) { ptr.px = x; ptr.py = y; ptr.live = true; } ptr.x = x; ptr.y = y; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { ptr.live = false; });

let ready = false, dirty = true, last = 0, lastP = -1, lastQ = -1, energy = 0;
const progress = () => clamp(scrollY / trackEnd());

// draw one 3D scene into its little buffer
const paint = (rt, scene, cam) => { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); };
const OPEN = new T.Vector4(-2, -1, 2, 3), TEXTTOP = new T.Vector4(-2, -1, .56, .63); // on phones the panel text sits above the tree
const box = { bust: [.33, 0, .92, .96], temple: [.22, .07, .96, .9], colos: [.24, .10, .98, .72], tree: [.34, .06, .94, .96] };

function render(p, q, dt, now) {
  // three hand-overs: bust -> temple -> Colosseum -> bust. Only two scenes ever exist at once.
  const m1 = seg(p, ...TL.burst), m2 = seg(p, ...TL.rebuild), m3 = seg(p, ...TL.return), fr = seg(p, ...TL.fall);
  const m4 = seg(q, .02, .10);
  const [from, to, m] = m4 > 0 ? ['bust', 'tree', m4] : m3 > 0 ? ['colos', 'bust', m3] : m2 > 0 ? ['temple', 'colos', m2] : ['bust', 'temple', m1];
  const drawn = { [from]: m < 1, [to]: m > 0 };
  if (intro.on) { drawn.bust = intro.scene === 'bust'; drawn.temple = false; drawn.colos = intro.scene === 'colos'; }
  renderer.setClearColor(0, 0);
  if (drawn.bust) {
    if (m3 > 0) poseBust(0, -.55 * Math.pow(1 - io(m3), 2)); else poseBust(io2(seg(p, ...TL.turn)), -.07 * seg(p, TL.turn[1], TL.burst[1]));
    paint(rtBust, bustScene, bustCam);
  }
  if (drawn.temple) {
    const f = Math.min(templeMat.uniforms.frames.value - 1.001, (fr * .55 + fr * fr * .45) * (templeMat.uniforms.frames.value - 1));
    templeMat.uniforms.frame.value = Math.max(0, f); dust.material.uniforms.frame.value = f; dust.visible = fr > 0;
    poseTemple(seg(p, TL.burst[0], TL.rebuild[1])); temple.visible = dust.visible = true; dust.visible = fr > 0; colos.visible = false;
    paint(rtTemple, stoneScene, templeCam);
  }
  if (drawn.colos) {
    poseColos(intro.on ? intro.turn : seg(p, TL.rebuild[0], TL.return[1]), intro.on); temple.visible = dust.visible = false; colos.visible = true;
    paint(rtColos, stoneScene, colosCam);
  }
  if (drawn.tree) paint(rtTree, treeScene, treeCam);
  // pointer trail
  const u = trailMat.uniforms, dx = ptr.x - ptr.px, dy = ptr.y - ptr.py, sp = Math.hypot(dx * aspect, dy);
  energy = Math.max(energy * Math.exp(-dt * 1.1), sp > .0004 ? 1 : 0);
  u.prev.value = trail[0].texture; u.a.value.set(ptr.px, ptr.py); u.b.value.set(ptr.x, ptr.y); u.vel.value.set(dx * aspect, dy); u.aspect.value = aspect; u.power.value = reduced || intro.on ? 0 : Math.min(1, sp * 26); u.dt.value = dt;
  renderer.setRenderTarget(trail[1]); renderer.render(trailScene, cam0); trail.reverse(); ptr.px = ptr.x; ptr.py = ptr.y;

  renderer.setRenderTarget(null); renderer.setClearColor(0x8b1a15, 1); renderer.clear();
  U.tTrail.value = trail[0].texture; U.time.value = now; U.morph.value = intro.on ? 0 : m;
  U.flash.value = intro.flash; U.build.value = intro.on && intro.scene === 'colos' ? intro.build : 2;
  const tex = { bust: rtBust, temple: rtTemple, colos: rtColos, tree: rtTree }, fade = U.fade.value.clone();
  const draw = (name, src) => {
    U.src.value = src; U.tSrc.value = tex[name].texture; U.fade.value.copy(name === 'bust' ? fade : name === 'tree' && portrait ? TEXTTOP : OPEN);
    U.boxA.value.set(...(portrait ? [0, .05, 1, .85] : box[from])); U.boxB.value.set(...(portrait ? [0, .05, 1, .85] : box[to]));
    renderer.render(dotsScene, cam0);
  };
  U.core.value.set(...(from === 'bust' ? [.70, .50] : from === 'temple' ? [.60, .22] : [.48, .36]));
  if (intro.on) draw(intro.scene, 0); else { if (drawn[from]) draw(from, 0); if (drawn[to]) draw(to, 1); }
  U.fade.value.copy(fade);
}

/* ---------------- opening: the Colosseum builds up in halftone, flashes, and the site is behind it ---------------- */
const intro = { on: true, scene: 'colos', build: 0, turn: 0, flash: 0, t: 0, got: 0, shown: 0, out: -1 };
const loader = $('#loader'), pct = $('#loader b');
addEventListener('pointerdown', () => { if (intro.on) intro.skip = true; });
addEventListener('keydown', () => { if (intro.on) intro.skip = true; });
function stepIntro(dt) {
  const I = intro; I.t += dt; dirty = true;
  if (I.out < 0) {
    // the count follows the real download but never runs faster than the building can be seen
    I.shown = Math.max(I.shown, Math.min(I.got, I.skip ? 1 : I.t / 2.6)); I.build = I.shown * 1.25; I.turn = I.t * .05;
    pct.textContent = Math.round(I.shown * 100);
    if (I.shown >= 1 && ready && (I.skip || I.t > 3.0)) { I.out = 0; loader.classList.add('gone'); }
    return;
  }
  I.out += dt; I.turn = I.t * .05;
  if (reduced) { finishIntro(); return; }                 // no flash for people who ask for less motion
  const up = .32, hold = .10, down = 1.05;
  if (I.out < up) I.flash = Math.pow(I.out / up, 2.2) * 1.05;
  else { if (I.scene === 'colos') { I.scene = 'bust'; document.documentElement.classList.remove('intro'); }
    I.flash = 1.05 * (1 - io(clamp((I.out - up - hold) / down))); if (I.out > up + hold + down) finishIntro(); }
}
function finishIntro() { intro.on = false; intro.flash = 0; document.documentElement.classList.remove('intro'); loader.remove(); lenis.start(); dirty = true; }

function tick(ms) {
  requestAnimationFrame(tick); lenis.raf(ms);
  const dt = clamp((ms - last) / 1000, .001, .05); last = ms;
  const p = progress(), q = learnP(); if (q > 0) poseTree(q); domTree(q); dom(p, q); if (intro.on) stepIntro(dt);
  // idle frames cost nothing: only redraw while something moves
  const moving = Math.abs(p - lastP) > 1e-6 || Math.abs(q - lastQ) > 1e-6 || energy > .004 || ptr.x !== ptr.px || ptr.y !== ptr.py;
  const covered = scrollY > lifeEl.offsetTop - 2; // nothing of the scene is visible behind the later sections
  if ((ready || intro.on) && !covered && (moving || dirty)) { render(p, q, dt, ms / 1000); lastP = p; lastQ = q; dirty = false; }
}

/* ---------------- load ---------------- */
async function load() {
  const [gltf, buf] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(bustUrl, e => { if (e.total) intro.got = Math.max(intro.got, .95 * e.loaded / e.total); }),
    fetch(collapseUrl).then(r => r.arrayBuffer()),
  ]);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (o.isMesh) { o.material = bustMat; bustMat.vertexColors = !!o.geometry.attributes.color; o.frustumCulled = false; } });
  gltf.scene.position.sub(PIVOT); bust.add(gltf.scene);

  const [pieces, frames] = new Uint16Array(buf, 0, 2), raw = new Int16Array(buf, 4), data = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) data[i] = raw[i] / ((i & 7) < 4 ? 1000 : 32767);
  const tex = new T.DataTexture(data, pieces * 2, frames, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
  templeMat.uniforms.tex.value = tex; templeMat.uniforms.frames.value = frames;
  const P = buildTemple(), n = P.reduce((s, q) => s + q.tris.length, 0), pos = new Float32Array(n), id = new Float32Array(n / 3), sh = new Float32Array(n / 3);
  let o = 0; P.forEach((q, i) => { pos.set(q.tris, o); id.fill(i, o / 3, (o + q.tris.length) / 3); sh.fill(q.shade * (.92 + q.r * .16), o / 3, (o + q.tris.length) / 3); o += q.tris.length; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('piece', new T.BufferAttribute(id, 1)); g.setAttribute('shade', new T.BufferAttribute(sh, 1)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, templeMat); mesh.frustumCulled = false; temple.add(mesh);
  intro.got = 1; ready = dirty = true; document.documentElement.dataset.ready = '1';
}
initDay({ onRender: () => measure(), onChange: () => { lenis.scrollTo(0, { immediate: true }); dirty = true; toQuote(); }, onTimeline: () => lenis.scrollTo(yearEl.offsetTop, { immediate: true, force: true }), onLearn: () => lenis.scrollTo(learnAt(.13), { immediate: true, force: true }), onLife: () => lenis.scrollTo(lifeEl.offsetTop, { immediate: true, force: true }), onTop: () => lenis.scrollTo(0, { immediate: true, force: true }), onOpen: o => o ? lenis.stop() : lenis.start() });
initLife();
new IntersectionObserver(([e]) => $('.logo').classList.toggle('off', e.isIntersecting), { rootMargin: '0px 0px -40px' }).observe($('#foot')); // the footer has its own logo
addEventListener('resize', resize); resize(); lenis.stop(); requestAnimationFrame(tick); if (gl) load().catch(() => { finishIntro(); }); else finishIntro();
