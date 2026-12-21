#!/usr/bin/env python3
"""
يعمل «ملف خطوط الكشوف» اللي المعلم بيحمّله من الإعدادات على أجهزته.

  pip install fonttools uharfbuzz
  python3 tools/make_fonts_pack.py <فولدر الخطوط> <الملف الناتج.json> [printerSettings.bin من ملف الإكسل]

الفولدر فيه: PTBLDHAD.TTF و arialbd.ttf و ariblk.ttf و AF_ASEER.TTF
ممنوع رفع ملفات الخطوط أو الملف الناتج على المستودع (عام، والرخصة ما تسمحش بالنشر).
"""
import base64, io, json, sys, unicodedata
from pathlib import Path
import uharfbuzz as hb
from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable

FILES = {'XH': 'ptbldhad.ttf', 'XA': 'arialbd.ttf', 'XB': 'ariblk.ttf', 'XR': 'af_aseer.ttf'}
ZWJ = '\u200d'
TEXT = (set(range(0x20, 0x7F)) | set(range(0xA0, 0x100)) | set(range(0x600, 0x700)) | {0x200C, 0x200D, 0x200E, 0x200F, 0x2013, 0x2014, 0x2026}
        | set(range(0xFE70, 0xFF00)) | set(range(0xFB50, 0xFC00)) | set(range(0xFC5E, 0xFC63)) | {0xFDF2})

def form_text(cp):
    """نص الحرف بشكله (أول/وسط/آخر الكلمة) من كود الشكل الجاهز."""
    d = unicodedata.decomposition(chr(cp)).split()
    if not d or d[0] not in ('<isolated>', '<initial>', '<medial>', '<final>'):
        return None
    t = ''.join(chr(int(x, 16)) for x in d[1:])
    if t[0] == ' ':
        return None
    return (ZWJ if d[0] in ('<medial>', '<final>') else '') + t + (ZWJ if d[0] in ('<initial>', '<medial>') else '')

def add_forms(f):
    """jsPDF بيكتب العربي بأكواد الأشكال الجاهزة، فلازم تبقى موجودة في cmap."""
    buf = io.BytesIO(); f.save(buf)
    font = hb.Font(hb.Face(buf.getvalue())); order = f.getGlyphOrder(); cmap = f.getBestCmap()
    skip = {cmap.get(0x200D), cmap.get(0x20), '.notdef', None}
    new = {}
    for cp in list(range(0xFB50, 0xFC00)) + list(range(0xFE70, 0xFEFD)):
        t = form_text(cp)
        if cp in cmap or not t:
            continue
        b = hb.Buffer(); b.add_str(t); b.guess_segment_properties(); b.direction = 'rtl'; b.script = 'Arab'
        hb.shape(font, b)
        g = [order[i.codepoint] for i in b.glyph_infos if order[i.codepoint] not in skip]
        if len(g) == 1:
            new[cp] = g[0]
    for t in f['cmap'].tables:
        if t.isUnicode():
            t.cmap.update({k: v for k, v in new.items() if k < 0x10000})
    return len(new)

def add_ligatures(f):
    """المتصفح وويندوز بيدمجوا حروف زي «لم» في شكل واحد (GSUB)، وjsPDF لأ. بنلاقي الأشكال دي ونديها أكواد،
    والتطبيق بيبدّلها قبل ما يكتب في الـPDF عشان يطلع زي المعاينة بالظبط."""
    buf = io.BytesIO(); f.save(buf)
    font = hb.Font(hb.Face(buf.getvalue())); order = f.getGlyphOrder(); cmap = f.getBestCmap()
    skip = {cmap.get(0x200D), cmap.get(0x20)}
    form = {}
    for cp in range(0xFE80, 0xFEF5):
        d = unicodedata.decomposition(chr(cp)).split()
        if len(d) == 2:
            form[(chr(int(d[1], 16)), d[0][1:-1])] = chr(cp)
    base = sorted({k[0] for k in form} - {'ء'}); dual = {c for c in base if (c, 'initial') in form}
    def shape(t):
        b = hb.Buffer(); b.add_str(t); b.direction = 'rtl'; b.script = 'Arab'; hb.shape(font, b)
        return [g for g in (order[i.codepoint] for i in b.glyph_infos) if g not in skip]
    free = iter(c for c in list(range(0xFC00, 0xFC5E)) + list(range(0xFC64, 0xFD3E)) + list(range(0xFD50, 0xFD90)))
    out, codes = {}, {}
    def scan(words):
        hit = []
        for w in words:
            for pre in ('', ZWJ):
                for post in ('', ZWJ) if w[-1] in dual else ('',):
                    g = shape(pre + w + post)
                    if len(g) != 1:
                        continue
                    n = len(w); key = ''
                    for i, c in enumerate(w):
                        a, z = i > 0 or bool(pre), i < n - 1 or bool(post)
                        key += form[(c, 'medial' if a and z else 'final' if a else 'initial' if z else 'isolated')]
                    hit.append(w)
                    if n == 2 and w[0] == 'ل' and w[1] in 'اأإآ':
                        continue                      # jsPDF بيعمل «لا» لوحده
                    if g[0] not in codes:
                        codes[g[0]] = next(free)
                    out[key] = chr(codes[g[0]])
        return set(hit)
    scan(a + b for a in dual for b in base)
    scan(a + b + c for a in dual for b in dual for c in base)
    for t in f['cmap'].tables:
        if t.isUnicode():
            t.cmap.update({v: k for k, v in codes.items()})
    return out, set(codes.values())

def legacy_arabic_to_unicode(f, path):
    """AF_Aseer خط عربي قديم (1997) حروفه متسجلة كرموز 0xF2xx، والمتصفح ما بيعرفش يقراها.
    HarfBuzz عنده جدول التحويل بتاع ويندوز، فبنعمل منه cmap عادي."""
    if (f['cmap'].getcmap(3, 1) or f['cmap'].getcmap(3, 10)):
        return
    font = hb.Font(hb.Face(path.read_bytes())); order = f.getGlyphOrder(); m = {}
    for cp in TEXT:
        g = font.get_nominal_glyph(cp)
        if g:
            m[cp] = order[g]
    t = CmapSubtable.newSubtable(4); t.platformID, t.platEncID, t.language, t.cmap = 3, 1, 0, m
    f['cmap'].tables = [t]
    os2 = f['OS/2']; os2.fsSelection &= 0xFF
    print(f'{path.name}: خط قديم، اتحوّل {len(m)} حرف')

def latin_from(f, path):
    """Arial Black مفيهوش عربي، وويندوز بيكمّله من Arial Bold. بنعمل خط واحد: العربي من Arial Bold والأرقام والإنجليزي من Arial Black."""
    b = TTFont(path); assert b['head'].unitsPerEm == f['head'].unitsPerEm
    fc, bc, bs = f.getBestCmap(), b.getBestCmap(), b.getGlyphSet()
    for cp in range(0x20, 0x7F):
        pen = TTGlyphPen(None); decompose(bs, bc[cp], pen)
        f['glyf'][fc[cp]] = pen.glyph(); f['hmtx'][fc[cp]] = b['hmtx'][bc[cp]]
    if 'GPOS' in f:
        del f['GPOS']

def decompose(gs, name, pen):
    r = DecomposingRecordingPen(gs); gs[name].draw(r); r.replay(pen)

def build(path, latin=None):
    f = TTFont(path); legacy_arabic_to_unicode(f, path)
    if latin:
        latin_from(f, latin)
    added = add_forms(f); lig, codes = add_ligatures(f)
    o = subset.Options(); o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = False
    s = subset.Subsetter(o); s.populate(unicodes=TEXT | codes); s.subset(f)
    up, a, d = f['head'].unitsPerEm, f['hhea'].ascent, -f['hhea'].descent
    os2 = f['OS/2']; f['hhea'].lineGap = 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap, os2.usWinAscent, os2.usWinDescent = a, -d, 0, a, d
    buf = io.BytesIO(); f.save(buf)
    print(f'{path.name}: {len(buf.getvalue())} بايت، أشكال اتضافت {added}، دمج {len(lig)}، asc {a} desc {d} upm {up}')
    return {'ttf': base64.b64encode(buf.getvalue()).decode(), 'base': round(a / (a + d), 5), 'mid': round((a - d) / 2 / up, 5), 'lig': lig}

if __name__ == '__main__':
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    have = {p.name.lower(): p for p in src.rglob('*') if p.is_file()}
    miss = [n for n in FILES.values() if n not in have]
    if miss:
        sys.exit('ناقص: ' + '، '.join(miss))
    prn = {'prn': base64.b64encode(Path(sys.argv[3]).read_bytes()).decode()} if len(sys.argv) > 3 else {}
    out.write_text(json.dumps({'app': 'rasd-fonts', 'v': 1, **prn, 'fonts': {k: build(have['arialbd.ttf'], have[n]) if k == 'XB' else build(have[n]) for k, n in FILES.items()}}), encoding='utf-8')
    print('اتعمل', out, out.stat().st_size)
