#!/usr/bin/env python3
"""
يبني النسخة المستقلة (offline) من نسخة Claude.

  src/   = ملفات تطبيق Claude زي ما هي (index.html وباقي الملفات)
  pwa/   = إضافات النسخة المستقلة (pwa.js، service worker، الخطوط، الأيقونات)
  tagmee/ = تطبيق «تجميع أعمال السنة» للمدرسين (مستقل، بيتنشر في docs/tagmee)
  docs/  = الناتج اللي بيتنشر على GitHub Pages (ما تعدّلش فيه بإيدك)

أي تطوير: عدّل في src/index.html (أو انسخ أحدث نسخة من Claude فيه)، وبعدين:
  python3 build.py
"""
import hashlib, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC, PWA, OUT = ROOT / 'src', ROOT / 'pwa', ROOT / 'docs'

def patch(html, old, new, count=1, regex=False, optional=False):
    n = len(re.findall(old, html)) if regex else html.count(old)
    if optional and n == 0:
        return html
    if n != count:
        sys.exit(f'build: مش لاقي المكان المطلوب ({n}x): {old[:70]!r}')
    return re.sub(old, new, html) if regex else html.replace(old, new)

def sanitize(html):
    """بيشيل البيانات الشخصية من نسخة Claude قبل ما تتحط في src أو تتنشر."""
    html = patch(html, r'const NAMES=\[[^\]]*\];', 'const NAMES=[];', regex=True)
    html = patch(html, '<p>ابدأ بفصل تانية أول (2 / 1) بأسماء الـ 42 طالبة اللي في ملف الإكسل، وتقدر تعدّل أي حاجة بعدين.</p>',
                 '<p>لو التزامن متوصّل، الدرجات هتنزل لوحدها. ولو معاك ملف نسخة احتياطية من نسخة Claude (زرار ☁) دوس «استرجاع نسخة احتياطية» واختاره.</p>', optional=True)
    html = re.sub(r"hdr:\{dir:'[^']*',adm:'[^']*',sch:'[^']*',", "hdr:{dir:'',adm:'',sch:'',", html)
    html = re.sub(r"coverTeacher(:|=)'[^']*'", r"coverTeacher\1''", html)
    html = re.sub(r"t\.hdr\.teacher==='[^']*'", "t.hdr.teacher==='-'", html)
    # افتراضيات الشهادة: اسم المدرسة والإدارة والمعلم والمدير بتتكتب من إعدادات الشهادة جوه التطبيق
    html = re.sub(r"\b(dir|school|s1n|s2n): '[^']*'", r"\1: ''", html)
    html = re.sub(r'[\u0600-\u06FF]+ [\u0600-\u06FF]+ 18 على 5', 'منى أحمد 18 على 5', html)  # مثال الرصد
    return html

if __name__ == '__main__' and len(sys.argv) == 3 and sys.argv[1] == '--import':
    # python3 build.py --import <ملف index.html من Claude>  ← ينضّفه ويحطه في src
    (SRC / 'index.html').write_text(sanitize(Path(sys.argv[2]).read_text(encoding='utf-8')), encoding='utf-8')
    print('build: اتحطت النسخة الجديدة في src/index.html بعد التنضيف')

html = (SRC / 'index.html').read_text(encoding='utf-8')

# 1) الخطوط من جوه التطبيق بدل الإنترنت
html = patch(html, '<link rel="preconnect" href="https://fonts.googleapis.com">\n', '')
html = patch(html, r'<link href="https://fonts\.googleapis\.com/css2\?[^"]*" rel="stylesheet">',
             '<link rel="stylesheet" href="fonts.css">', regex=True)

# 2) تثبيت التطبيق + طبقة النسخة المستقلة (لازم تتحمّل قبل كود التطبيق)
html = patch(html, '<title>رصد أعمال السنة</title>',
             '<title>رصد أعمال السنة</title>\n'
             '<link rel="manifest" href="manifest.webmanifest">\n'
             '<meta name="theme-color" content="#1a46c4">\n'
             '<link rel="icon" href="icon-192.png">\n'
             '<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
             '<script src="pwa.js"></script>')

# 3) خصوصية: أسماء الطالبات وبيانات المعلم والمدرسة ما تتنشرش (بتيجي من التزامن)
html = sanitize(html)

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()
(OUT / 'index.html').write_text(html, encoding='utf-8')
for f in SRC.iterdir():
    if f.is_file() and f.name != 'index.html':
        shutil.copy2(f, OUT / f.name)
for f in PWA.rglob('*'):
    if f.is_file() and f.name != 'sw.template.js':
        d = OUT / f.relative_to(PWA); d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(f, d)
(OUT / '.nojekyll').write_text('')

files = sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file() and not p.name.startswith('.'))
h = hashlib.sha256()
for p in files:
    h.update(p.encode()); h.update((OUT / p).read_bytes())
version = h.hexdigest()[:12]
sw = (PWA / 'sw.template.js').read_text(encoding='utf-8')
sw = sw.replace('__VERSION__', version).replace('__FILES__', json.dumps(['./'] + ['./' + p for p in files], ensure_ascii=False))
(OUT / 'sw.js').write_text(sw, encoding='utf-8')

# 4) تطبيق التجميع: مستقل، ومالوش علاقة بقايمة ملفات رصد ولا نسختها
TAG = OUT / 'tagmee'
shutil.copytree(ROOT / 'tagmee', TAG, ignore=shutil.ignore_patterns('sw.template.js', 'test*'))
tag = ['./' + p.name for p in sorted(TAG.iterdir())]
shared = ['../fonts.css', '../jspdf.umd.min.js', '../cairo-ttf.js'] + ['../' + p.relative_to(OUT).as_posix() for p in sorted((OUT / 'fonts').iterdir())]
h = hashlib.sha256()
for p in tag + shared:
    h.update(p.encode()); h.update((TAG / p).read_bytes())
sw = (ROOT / 'tagmee' / 'sw.template.js').read_text(encoding='utf-8')
(TAG / 'sw.js').write_text(sw.replace('__VERSION__', h.hexdigest()[:12]).replace('__FILES__', json.dumps(['./'] + tag + shared)), encoding='utf-8')
print(f'build: تمام – {len(files)} ملف، النسخة {version}')
