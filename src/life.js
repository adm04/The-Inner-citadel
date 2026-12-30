// Marcus Aurelius from birth to death: chapters on the right, his 59 years as lines beside the picture.
export function initLife() {
  const root = document.querySelector('#life'), chs = [...root.querySelectorAll('.ch')], rule = root.querySelector('.rule'), pics = [...root.querySelectorAll('.pics img')], yr = root.querySelector('.now');
  const BORN = 121, YEARS = 59; rule.innerHTML = Array.from({ length: YEARS + 1 }, (_, i) => `<i${(BORN + i) % 10 === 0 ? ' class="ten"' : ''}></i>`).join('');
  const ticks = [...rule.children], marks = new Set(chs.map(c => +c.dataset.y - BORN)); ticks.forEach((t, i) => t.classList.toggle('mark', marks.has(i)));
  let cur = -1; const update = () => {
    const r = root.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
    const line = innerHeight * (innerWidth < innerHeight ? .72 : .55); let k = 0; chs.forEach((c, i) => { if (c.getBoundingClientRect().top < line) k = i; });
    if (k === cur) return; cur = k; chs.forEach((c, i) => c.classList.toggle('in', i <= k));
    const y = Math.min(+chs[k].dataset.y, BORN + YEARS); ticks.forEach((t, i) => { t.classList.toggle('lit', i <= y - BORN); t.classList.toggle('at', i === y - BORN); });
    yr.textContent = `${y} AD`; const pic = chs[k].dataset.pic; pics.forEach(p => p.classList.toggle('on', p.dataset.pic === pic)); root.querySelectorAll('.cap').forEach(c => c.hidden = c.dataset.pic !== pic);
  };
  addEventListener('scroll', update, { passive: true }); addEventListener('resize', () => { cur = -1; update(); }); update();
}
