"""content/h*.txt + public-domain source sentences -> src/days.json
Every quotation is looked up in the parsed source text; nothing is typed by hand."""
import json, re, sys, os
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..')
S = json.load(open(sys.argv[1], encoding='utf8'))
def rom(n):
    o = ''
    for v, r in ((100,'C'),(90,'XC'),(50,'L'),(40,'XL'),(10,'X'),(9,'IX'),(5,'V'),(4,'IV'),(1,'I')):
        while n >= v: o += r; n -= v
    return o
SEN = {'SL':('on-the-shortness-of-life','On the Shortness of Life'),'PR':('on-providence','On Providence'),'PM':('on-peace-of-mind','On Peace of Mind'),
       'HL':('on-a-happy-life','On the Happy Life'),'FW':('on-the-firmness-of-the-wise-person','On the Firmness of the Wise Person'),'AN':('on-anger','On Anger')}
def look(ref):
    # ref = SOURCE#first[-last][>start phrase][^end phrase]
    ref, _, end = ref.partition('^'); ref, _, st = ref.partition('>')
    m = re.fullmatch(r'([A-Z]+)([\d.]+)#(\d+)(?:-(\d+))?', ref); w, n, a, b = m.groups(); a = int(a); b = int(b or a)
    if w == 'M': k, src, who = 'M'+n, 'Meditations '+n, 'Marcus Aurelius'
    elif w == 'E': k, src, who = 'E'+rom(int(n)), 'Enchiridion '+n, 'Epictetus'
    elif w == 'G': k, src, who = 'G'+rom(int(n)), 'Golden Sayings '+n, 'Epictetus'
    else:
        f, t = SEN[w]; who, src = 'Seneca', t+' '+n
        k = f'S:{f}:{f}-book-{n.split(".")[0]}-chapter-{n.split(".")[1]}' if w == 'AN' else f'S:{f}:{f}-chapter-{n}'
    s = S[k]; assert b < len(s), (ref, len(s)); 
    q = ' '.join(s[a:b+1])
    if st: assert st in q, st; q = q[q.index(st):]
    if end: assert end in q, (end, q); q = q[:q.index(end)+len(end)] + '.'
    return q, who, src
def tidy(q):
    q = re.sub(r'\s+', ' ', q).replace("'", '’').replace('—', ' — ').replace('.—', '. ').strip()
    q = re.sub(r'\s*—\s*', ' – ', q); q = re.sub(r'([.?!:,;]) – ', r'\1 ', q)
    q = re.sub(r'"([^"]*)"', r'“\1”', q).replace('"', '').replace('  ', ' ')
    if q.count('“') != q.count('”'): q = q.strip('“”')
    q = re.sub(r'\s*\(Epictetus[^)]*\)', '', q); q = re.sub(r'\.{2,}$', '.', q)
    q = q.replace('Clotho one of the fates', 'Clotho, one of the fates').replace('at those the dreams', 'at those (the dreams)')
    q = re.sub(r'^(And|But|For|However,|Well, then,|Therefore) (?!we lie)', '', q)
    return q[0].upper() + q[1:]
out, month, themes, seen = {}, 0, {}, {}
day = 0
for f in ('h1.txt', 'h2.txt'):
    for ln in open(os.path.join(root, 'content', f), encoding='utf8'):
        ln = ln.strip()
        if not ln: continue
        if ln[0] == '=': n, t = ln[1:].split(' ', 1); month = int(n); themes[month] = t; day = 0; continue
        day += 1; p = ln.split('|'); key = f'{month:02d}-{day:02d}'
        if p[0] == '*': _, t, body, src, r = p; out[key] = dict(k='story', t=t, q=body, s=src, r=r)
        else:
            ref, t, r = p
            try: q, who, src = look(ref)
            except Exception as e: print('BAD', key, ref, repr(e)[:90]); continue
            if ref in seen: print('DUP', key, ref, seen[ref])
            seen[ref] = key; out[key] = dict(k='quote', t=t, q=tidy(q), w=who, s=src, r=r)
want = [31,29,31,30,31,30,31,31,30,31,30,31]
for m in range(1, 13):
    c = sum(k.startswith(f'{m:02d}-') for k in out)
    if c != want[m-1]: print('COUNT', m, c, want[m-1])
json.dump(dict(themes=[themes[i] for i in range(1, 13)], days=out), open(os.path.join(root, 'src', 'days.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
L = sorted(((len(v['q']), k) for k, v in out.items()), reverse=True); print(len(out), 'max', L[:4], 'min', L[-4:])
