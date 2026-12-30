// The year as a camera dial: one line per day, a fixed needle, and a shutter that opens on the day you stop at.
import data from './days.json';
const KEYS = Object.keys(data.days).sort(), N = KEYS.length;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const STARTS = MONTHS.map((_, m) => KEYS.indexOf(String(m + 1).padStart(2, '0') + '-01'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const $ = s => document.querySelector(s);

/** Close the slats over the screen, run `fn` behind them, open again. */
export function shutter(fn) {
  const el = $('#shutter'); if (reduced) return fn();
  el.classList.add('shut'); setTimeout(() => { fn(); setTimeout(() => el.classList.remove('shut'), 90); }, 260);
}

export function initTimeline(todayKey) {
  const root = $('#timeline'), dial = $('#dial'), cv = $('#dial canvas'), g = cv.getContext('2d'), face = $('#tlFace'), read = $('#tlRead'), months = $('#tlMonths');
  let pos = 0, target = 0, day = -1, W = 0, H = 0, u = 1, step = 15, raf = 0, drag = null, seen = false, settle = 0;

  months.innerHTML = MONTHS.map((m, i) => `<button type="button" data-m="${i}" aria-label="Go to ${m}">${m.slice(0, 3)}</button>`).join('');
  const label = i => { const [m, d] = KEYS[i].split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };

  function write(i) {
    if (i === day) return; day = i;
    const e = data.days[KEYS[i]], story = e.k === 'story', L = e.q.length, q = story ? e.q : `“${e.q.replace(/“/g, '‘').replace(/”/g, '’')}”`;
    $('#tlDate').textContent = label(i); $('#tlTitle').textContent = e.t; $('#tlSrc').textContent = story ? e.s : `${e.w}, ${e.s}`;
    const t = $('#tlQuote'); t.textContent = q; t.className = L < 75 ? 'q1' : L < 135 ? 'q2' : L < 215 ? 'q3' : 'q4';
    read.dataset.key = KEYS[i]; const m = +KEYS[i].slice(0, 2) - 1;
    [...months.children].forEach((b, j) => b.classList.toggle('on', j === m));
    dial.setAttribute('aria-valuenow', i + 1); dial.setAttribute('aria-valuetext', `${label(i)}: ${e.t}`);
    face.classList.add('moving'); clearTimeout(settle); settle = setTimeout(() => face.classList.remove('moving'), 110);
  }

  function draw() {
    g.clearRect(0, 0, W, H); const cx = W / 2, base = H - 46 * u, today = KEYS.indexOf(todayKey()), n = Math.ceil(cx / step) + 1;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (let i = Math.max(0, Math.floor(pos) - n); i <= Math.min(N - 1, Math.ceil(pos) + n); i++) {
      const off = i - pos, x = cx + off * step, d = +KEYS[i].slice(3), story = data.days[KEYS[i]].k === 'story', first = d === 1;
      const near = Math.exp(-((off / 4.2) ** 2)), edge = clamp((1 - Math.abs(x - cx) / cx) * 2.4, 0, 1);
      const h = ((first ? 74 : d % 5 ? 30 : 46) + near * 78) * u;
      g.globalAlpha = edge * (first ? 1 : .5 + .5 * near); g.fillStyle = i === today ? '#f7b03f' : '#e8dcc8';
      g.fillRect(x - u, base - h, Math.max(1, 2 * u), h);
      if (story) { g.globalAlpha = edge; g.fillStyle = '#f7b03f'; g.fillRect(x - 4 * u, base - h - 16 * u, 8 * u, 8 * u); }
      if (first || (d % 5 === 0 && d < 30)) { g.globalAlpha = edge * (first ? 1 : .6); g.fillStyle = '#e8dcc8'; g.font = `400 ${17 * u}px "Geist Mono", monospace`; g.fillText(first ? '1' : d, x, base + 14 * u); }
    }
    g.globalAlpha = 1; g.fillStyle = '#f7b03f'; g.fillRect(cx - 1.5 * u, base - 172 * u, Math.max(2, 3 * u), 172 * u); // needle
    g.beginPath(); g.moveTo(cx - 9 * u, base - 184 * u); g.lineTo(cx + 9 * u, base - 184 * u); g.lineTo(cx, base - 170 * u); g.fill();
  }
  function frame() {
    raf = 0; const gap = target - pos;
    if (!drag) pos = reduced || Math.abs(gap) < .004 ? target : pos + gap * .13;
    write(clamp(Math.round(pos), 0, N - 1)); draw();
    if (!drag && pos !== target) wake();
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const to = i => { target = clamp(Math.round(i), 0, N - 1); wake(); };

  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
    u = parseFloat(getComputedStyle(cv).fontSize) / 20; step = 15 * u; // the canvas font size carries the page's scale unit
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); wake();
  }

  dial.addEventListener('pointerdown', e => { if (e.button) return; drag = { x: e.clientX, x0: e.clientX, p: pos, v: 0, t: e.timeStamp }; dial.setPointerCapture(e.pointerId); dial.classList.add('held'); });
  dial.addEventListener('pointermove', e => {
    if (!drag) return; const dt = Math.max(1, e.timeStamp - drag.t), dx = e.clientX - drag.x;
    drag.v = drag.v * .7 + (-dx / step / dt) * .3; drag.x = e.clientX; drag.t = e.timeStamp; pos = clamp(drag.p - (e.clientX - drag.x0) / step, -.4, N - .6); wake();
  });
  const drop = e => {
    if (!drag) return; const d = drag; drag = null; dial.classList.remove('held');
    if (e.type === 'pointerup' && Math.abs(e.clientX - d.x0) < 5) return to(pos + (e.clientX - cv.getBoundingClientRect().left - W / 2) / step); // a click goes to that line
    to(pos + (e.timeStamp - d.t < 60 ? d.v * 260 : 0));
  };
  dial.addEventListener('pointerup', drop); dial.addEventListener('pointercancel', drop);
  // sideways wheel or trackpad turns the dial; up and down still scrolls the page
  let acc = 0; dial.addEventListener('wheel', e => { const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX; if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return; e.preventDefault(); e.stopPropagation(); acc += dx / step; const k = Math.trunc(acc); if (k) { acc -= k; to(target + k); } }, { passive: false });
  dial.addEventListener('keydown', e => {
    const m = +KEYS[target].slice(0, 2) - 1, go = { ArrowLeft: target - 1, ArrowRight: target + 1, PageUp: STARTS[Math.max(0, m - 1)], PageDown: STARTS[Math.min(11, m + 1)], Home: 0, End: N - 1 }[e.key];
    if (go !== undefined) { e.preventDefault(); to(go); }
  });
  months.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) to(STARTS[+b.dataset.m]); });
  addEventListener('resize', size); document.fonts.ready.then(size); size();
  // the first time it comes into view, the dial spins up to the day
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); seen = true; if (!reduced) { pos = target > 45 ? target - 45 : target + 45; wake(); } }, { threshold: .45 }).observe(root);

  return { set: k => { target = KEYS.indexOf(k); if (!seen) pos = target; wake(); }, focus: () => dial.focus({ preventScroll: true }) };
}
