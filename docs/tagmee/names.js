/* استخراج أسماء الطلبة من صفحات الإكسل ومن النص الملصوق. من غير تعامل مع الصفحة، عشان يتجرّب لوحده. */
const Names = (() => {
  const clean = v => String(v ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
  /* للمقارنة بس: من غير تطويل ولا تشكيل، وبتوحيد الألف والياء والتاء المربوطة */
  const norm = v => clean(v).replace(/[\u0640\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const strip = v => clean(v).replace(/^[\s\d٠-٩.\-–•*()\/]+/, '').replace(/ـ+/g, '');
  /* عنوان عمود الأسماء. «أسماء محمد» اسم بنت مش عنوان، و«اسم ولي الأمر» مش الطالب */
  const isHead = v => {
    const s = norm(v).replace(/[:()\/\\*]/g, ' ').trim().replace(/ +/g, ' ');
    return s.length < 40 && /^((الاسم|الاسماء|اسم)( |$)|اسماء (ال)?(طلاب|طلبه|طالبات|تلاميذ|تلميذات|متعلمين|دارسين))/.test(s)
      && !/ (ولي|الام|الاب|المعلم|المدرس|المدرسه|الماده|الفصل|الاداره|المدير|المستخدم|العائله)( |$)/.test(s);
  };
  const isClassHead = v => /^(الفصل|فصل|اسم الفصل|رقم الفصل)$/.test(norm(v).replace(/:/g, '').trim());
  const BAD = /(^| )(مدرسه|المدرسه|اداره|الاداره|مديريه|المديريه|وزاره|محافظه|سجل|كشف|قائمه|درجات|ماده|الماده|الاسبوع|اسبوع|العام|الدراسي|معلم|مدير|المعلم|يعتمد|المجموع|تقييم|واجب|المواظبه|شهر|الترم|الصف|فصل|الفصل|عدد|اجمالي|توقيع|المشرف|ملاحظات|رقم|تاريخ)( |$)/;
  const letters = s => /[\u0621-\u064aA-Za-z]{2}/.test(s);
  const maybe = v => { const s = strip(v); return s.length < 70 && letters(s) && !/[\d٠-٩:\/]/.test(s) && !isHead(s) && !BAD.test(norm(s)); };
  const fullName = v => maybe(v) && strip(v).split(' ').length >= 2;
  const NUM = /^[\d٠-٩]+\s*[\/\-]\s*[\d٠-٩]+$/;
  /* رقم الفصل من عنوان الكشف: «سجل رصد درجات فصل 3/2»، أو «الفصل» والرقم في الخانة اللي بعدها */
  function classIn(rows) {
    for (const r of rows) for (let c = 0; c < r.length; c++) {
      const m = clean(r[c]).match(/(?:^|\s)(?:ال)?فصل\s*[:\/(]?\s*([\d٠-٩]+\s*[\/\-]\s*[\d٠-٩]+)/); if (m) return m[1].replace(/\s/g, '');
      if (isClassHead(r[c])) { const n = clean(r.slice(c + 1).find(x => clean(x))); if (NUM.test(n)) return n.replace(/\s/g, ''); }
    }
    return '';
  }
  function column(rows, col, from, to) {
    const o = []; let gap = 0;
    for (let r = from; r < to && gap < 6; r++) { if (maybe(rows[r][col])) { o.push({ r, n: strip(rows[r][col]) }); gap = 0; } else gap++; }
    return o;
  }
  /* نسبة أسماء القايمة الأصغر الموجودة في التانية */
  function overlap(a, b) { const [s, l] = a.length <= b.length ? [a, b] : [b, a], set = new Set(l.map(norm)); return s.filter(n => set.has(norm(n))).length / (s.length || 1); }

  /* صفحة واحدة ← قايمة أو أكتر: [{cls, names}] */
  function sheet(title, rows) {
    rows = rows.map(r => Array.from(r || [], x => x ?? ''));
    const heads = new Map(); // عمود ← صفوف العناوين اللي فيه
    rows.forEach((r, i) => r.forEach((v, c) => { if (isHead(v)) heads.set(c, [...(heads.get(c) || []), i]); }));
    let cc = -1, cr = -1;
    rows.slice(0, 60).forEach((r, i) => r.forEach((v, c) => { if (cc < 0 && isClassHead(v) && !NUM.test(clean(r.slice(c + 1).find(x => clean(x))))) { cc = c; cr = i; } }));
    const cls0 = classIn(rows.slice(0, 12)) || clean(title), lists = [];
    for (const [c, hs] of heads) {
      let cur = null, end = 0;
      hs.forEach((h, k) => {
        const l = column(rows, c, h + 1, hs[k + 1] ?? rows.length); if (!l.length) return;
        const cls = classIn(rows.slice(end, h + 1)) || cur?.cls || cls0; end = l.at(-1).r + 1;
        // نفس الفصل مكمّل في صفحة تانية تحت، أو نفس الأسماء متكررة لأسابيع تانية
        if (cur && cur.cls === cls) { const have = new Set(cur.l.map(x => norm(x.n))); cur.l.push(...l.filter(x => !have.has(norm(x.n)))); }
        else lists.push(cur = { cls, l });
      });
    }
    if (!lists.length) { // مفيش عنوان: أكتر عمود فيه أسماء من كلمتين أو أكتر
      const w = rows.reduce((m, r) => Math.max(m, r.length), 0); let best = [];
      for (let c = 0; c < w; c++) { const l = rows.flatMap((r, i) => fullName(r[c]) ? [{ r: i, n: strip(r[c]) }] : []); if (l.length > best.length) best = l; }
      if (best.length >= 2) lists.push({ cls: cls0, l: best });
    }
    return lists.flatMap(({ cls, l }) => {
      if (cc >= 0 && l[0].r > cr) { // عمود «الفصل»: كل فصل قايمة
        const by = new Map(); let filled = 0;
        for (const x of l) { const k = clean(rows[x.r][cc]).replace(/\s*\/\s*/g, '/'); if (k) filled++; by.set(k, [...(by.get(k) || []), x.n]); }
        if (filled >= l.length * 0.8 && by.size <= 40) return [...by].map(([k, names]) => ({ cls: k || cls, names }));
      }
      return [{ cls, names: l.map(x => x.n) }];
    });
  }
  /* الملف كله. القايمة المتكررة في كذا صفحة (شهور مثلاً) بتظهر مرة واحدة بأكبر عدد،
     وextra = أسماء في الصفحات المتكررة ومش في القايمة اللي ظهرت */
  function book(sheets) {
    const o = [];
    for (const s of sheets) for (const l of sheet(s.name, s.rows)) {
      const d = o.find(x => overlap(x.names, l.names) >= 0.8);
      if (!d) { o.push({ ...l, all: [...l.names] }); continue; }
      d.all.push(...l.names); if (l.names.length > d.names.length) d.names = l.names;
    }
    return o.map(({ cls, names, all }) => {
      const seen = new Set(names.map(norm)), extra = []; for (const n of all) if (!seen.has(norm(n))) { seen.add(norm(n)); extra.push(n); }
      return { cls, names, extra };
    });
  }
  /* نص ملصوق: كل سطر اسم. ولو منسوخ من إكسل بكذا عمود، بياخد عمود الاسم */
  function text(t) {
    return t.split(/\r?\n/).map(l => { const p = l.split('\t').map(strip).filter(Boolean); return p.length > 1 ? p.find(fullName) || p.find(letters) || '' : p[0] || ''; }).filter(n => n && !isHead(n));
  }
  return { norm, overlap, book, text };
})();
if (typeof module !== 'undefined') module.exports = Names;
