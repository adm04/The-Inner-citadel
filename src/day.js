// Picks the entry for the visitor's local date and writes it into the page.
import data from './days.json';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
import { shutter, initTimeline } from './timeline.js';
const LEN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const KEYS = Object.keys(data.days).sort();
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromHash = () => { const k = location.hash.slice(1); return KEYS.includes(k) ? k : null; };
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// embedded previews may refuse url changes; the page still works without them
const setUrl = u => { try { history.replaceState(null, '', u); } catch {} };
let key = '', pinned = false, rendered = () => {}, dial;

// wrap text into masked lines at the width the browser actually breaks it
function lines(text, cls, host) {
  const p = document.createElement('p'); p.className = cls; p.innerHTML = text.split(' ').map(w => `<b>${esc(w)}</b>`).join(' '); host.append(p);
  const rows = []; let top = null;
  $$('b', p).forEach(b => { if (top === null || Math.abs(b.offsetTop - top) > 4) { rows.push([]); top = b.offsetTop; } rows.at(-1).push(b.textContent); });
  p.innerHTML = rows.map(r => `<span><i>${esc(r.join(' '))}</i></span>`).join('');
}

const size = L => L < 75 ? 'q1' : L < 135 ? 'q2' : L < 215 ? 'q3' : 'q4';
const quoted = e => e.k === 'story' ? e.q : `“${e.q.replace(/“/g, '‘').replace(/”/g, '’')}”`;

function show(k) {
  key = k; const e = data.days[k], [m, d] = k.split('-').map(Number), story = e.k === 'story';
  const n = LEN.slice(0, m - 1).reduce((a, b) => a + b, 0) + d; // counts Feb 29, so every date keeps its number
  const set = (q, v) => $$(`[data-${q}]`).forEach(x => { x.textContent = v; });
  set('day', d); set('month', MONTHS[m - 1]); set('n', `${n} / 366`); set('theme', data.themes[m - 1]);
  set('voice', story ? 'A story' : e.w); set('kind', keyOf(new Date()) === k ? 'Today’s reading' : 'This day’s reading'); set('reflect', e.r); set('quote', quoted(e)); document.querySelector('.hq').className = `hq ${size(e.q.length)}`;
  dial?.set(k); document.title = `${d} ${MONTHS[m - 1]}: ${e.t} | The Inner Citadel`;
  render();
}
function render() {
  const e = data.days[key], [m, d] = key.split('-').map(Number), t1 = document.querySelector('#t1'), story = e.k === 'story';
  t1.innerHTML = '';
  lines(`${d} ${MONTHS[m - 1]}`, 'kick', t1);
  if (story) lines(e.t, 'q q2', t1);
  lines(quoted(e), story ? 'q story' : `q ${size(e.q.length)}`, t1);
  lines(story ? e.s : `${e.w}, ${e.s}`, 'src', t1);
  $$('span', t1).forEach((s, i) => s.style.setProperty('--i', i));
  const h = document.querySelector('#endTitle'); h.innerHTML = ''; const tmp = document.createElement('div'); h.append(tmp); lines(e.t + (/[?.]$/.test(e.t) ? '' : '.'), 'endt', tmp);
  rendered();
}

function calendar() {
  const now = keyOf(new Date());
  document.querySelector('.months').innerHTML = MONTHS.map((M, i) => `<section><h3>${M}</h3><p>${data.themes[i]}</p><div>${Array.from({ length: LEN[i] }, (_, j) => {
    const k = `${pad(i + 1)}-${pad(j + 1)}`, e = data.days[k]; return `<button data-key="${k}" title="${esc(e.t)}" aria-label="${j + 1} ${M}: ${esc(e.t)}" class="${e.k}${k === now ? ' now' : ''}${k === key ? ' cur' : ''}">${j + 1}</button>`; }).join('')}</div></section>`).join('');
}

export function initDay({ onChange, onOpen, onRender, onTimeline, onTop, onLearn, onLife }) {
  rendered = onRender;
  const dlg = document.querySelector('#days'), toast = document.querySelector('.toast');
  const say = t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), 2200); };
  const go = k => { pinned = k !== keyOf(new Date()); setUrl(pinned ? '#' + k : location.pathname + location.search); show(k); onChange(); };
  dlg.addEventListener('close', () => onOpen(false));
  document.addEventListener('click', async ev => {
    const pick = ev.target.closest('[data-key]'); if (pick) { dlg.close(); onOpen(false); return shutter(() => go(pick.dataset.key)); }
    const b = ev.target.closest('[data-go]'); if (!b) return;
    const now = new Date();
    switch (b.dataset.go) {
      case 'today': return go(keyOf(now));
      case 'yesterday': return go(keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)));
      case 'random': { let k; do k = KEYS[Math.floor(Math.random() * 366)]; while (k === key); return go(k); }
      case 'timeline': return shutter(() => { onTimeline(); dial.focus(); });
      case 'stoicism': return shutter(onLearn);
      case 'marcus': return shutter(onLife);
      case 'top': return shutter(onTop);
      case 'all': calendar(); dlg.showModal(); return onOpen(true);
      case 'close': return dlg.close();
      case 'share': {
        const e = data.days[key], url = location.href.split('#')[0] + '#' + key, text = e.k === 'story' ? `${e.t}: ${e.r}` : `“${e.q}” ${e.w}, ${e.s}`;
        if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ text, url }).catch(() => {});
        try { await navigator.clipboard.writeText(`${text}\n${url}`); say('Copied to clipboard'); } catch { say('Could not copy. The link is in the address bar.'); setUrl('#' + key); }
      }
    }
  });
  dial = initTimeline(() => keyOf(new Date()));
  show(fromHash() || keyOf(new Date())); pinned = key !== keyOf(new Date());
  addEventListener('hashchange', () => { const k = fromHash(); if (k && k !== key) go(k); });
  // roll over at midnight if the tab stays open
  setInterval(() => { const k = keyOf(new Date()); if (!pinned && k !== key) show(k); }, 30000);
  document.fonts.ready.then(render); let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 150); });
}
