/* كشوف PDF حقيقية (كتابة وخطوط vector، مش صورة) بنفس شكل الطباعة. الكشف بيتوصف مرة واحدة في app.js (sheet) */
const Pdf = (() => {
  const W = 210, X0 = 6, X1 = 204, TOP = 8, PT = 25.4 / 72;
  const RED = [176, 0, 0], BLACK = [0, 0, 0];
  let libs = null;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  /* المكتبة والخط نفس ملفات «رصد»، وبيتحمّلوا أول مرة بس (وفي نسخة الفلاشة موجودين جوه الملف) */
  const ready = () => libs ||= Promise.all([window.jspdf || load('../jspdf.umd.min.js'), window.CAIRO_TTF || load('../cairo-ttf.js')]).catch(e => { libs = null; throw e; });
  /* علامة في أول أو آخر الكلام العربي («معلم المادة /») بتتقلب من ناحية للتانية من غير ده */
  function edges(s) {
    if (!/[\u0600-\u06ff]/.test(s)) return s;
    const m = s.match(/^([\s\/:.,=\-–]*)([\s\S]*?)([\s\/:.,=\-–]*)$/), a = m[1].trim(), z = m[3].trim();
    return (z ? z + ' ' : '') + m[2] + (a ? ' ' + a : '');
  }
  /* y = نص السطر. الكلام الأعرض من المكان بيصغر لوحده */
  function text(d, s, x, y, o) {
    s = edges(String(s ?? '').trim()); if (!s) return;
    let size = o.size; d.setFont(o.heavy ? 'C9' : 'C8'); d.setTextColor(...(o.color || BLACK)); d.setFontSize(size);
    let w = d.getTextWidth(s); if (o.max && w > o.max) { size *= o.max / w; w = o.max; d.setFontSize(size); }
    const drop = size * PT * (/[\u0600-\u06ff]/.test(s) ? 0.3 : 0.34);
    if (o.up) d.text(s, x + drop, y + w / 2, { angle: 90 });
    else d.text(s, x, y + drop, { align: o.align || 'center' });
  }
  function draw(d, p) {
    const lh = 6.1; let y = TOP;
    p.right.forEach((s, i) => text(d, s, X1, y + lh * (i + .5), { size: 12, align: 'right', max: 62 }));
    p.mid.forEach((s, i) => text(d, s, W / 2, y + lh * (i + .5), { size: 12, max: 68 }));
    d.setFont('C8'); d.setFontSize(12);
    const lw = Math.min(62, Math.max(...p.left.map(s => d.getTextWidth(edges(s)))));
    p.left.forEach((s, i) => text(d, s, X0 + lw, y + lh * (i + .5), { size: 12, align: 'right', max: 62 }));
    y += lh * 3 + 2;

    const n = p.maxes.length, TW = X1 - X0, h = p.h, H = [10, 23, 6.2];
    const xName = X1 - TW * .04, xData = xName - TW * p.wide / 100, cw = (xData - X0) / n, cx = k => xData - cw * k;
    const y1 = y + H[0], y2 = y1 + H[1], y3 = y2 + H[2], end = y3 + h * p.rows.length;
    d.setFillColor(217, 217, 217); p.maxes.forEach((m, k) => { if (m.t) d.rect(cx(k + 1), y1, cw, end - y1, 'F'); });
    d.setDrawColor(0, 0, 0); d.setLineCap('butt');
    const line = (a, b, c, e, pt) => { d.setLineWidth(pt * PT); d.line(a, b, c, e); };
    line(X0, y1, xData, y1, .6); line(X0, y2, xData, y2, .6);
    for (let i = 1; i < p.rows.length; i++) line(X0, y3 + h * i, X1, y3 + h * i, .6);
    p.maxes.forEach((m, k) => { if (k < n - 1) line(cx(k + 1), m.e ? y : y1, cx(k + 1), end, m.e ? 1.8 : .6); });
    line(xName, y, xName, end, 1.8); line(xData, y, xData, end, 1.8); line(X0, y3, X1, y3, 1.8);
    d.setLineWidth(2.2 * PT); d.rect(X0, y, TW, end - y);

    text(d, 'م', (X1 + xName) / 2, (y + y3) / 2, { size: 10.5 }); text(d, 'الاسم', (xName + xData) / 2, (y + y3) / 2, { size: 12, heavy: 1 });
    let k0 = 0;
    for (const g of p.groups) {
      const c = cx(k0 + g.n / 2), max = cw * g.n - 1.5; k0 += g.n;
      if (g.d) { text(d, g.t, c, y + 3, { size: 9.5, max }); text(d, g.d, c, y + 7.3, { size: 9.5, max }); } else text(d, g.t, c, y + 5, { size: 10.5, max });
    }
    p.maxes.forEach((m, k) => {
      const c = cx(k + .5), o = m.t ? { heavy: 1, color: RED } : {};
      const hs = p.heads[k].length > 15 ? p.heads[k].split(' ') : [p.heads[k]]; // «المواظبة والسلوك» على سطرين
      hs.forEach((s, i) => text(d, s, c + (i - (hs.length - 1) / 2) * 3.6, (y1 + y2) / 2, { size: 9.5, max: H[1] - 2, up: 1, ...o })); text(d, m.v, c, (y2 + y3) / 2, { size: 10.5, ...o });
    });
    const fit = h / PT * .8; // أكبر خط يدخل في ارتفاع الصف
    p.rows.forEach((r, i) => {
      const c = y3 + h * (i + .5);
      text(d, i + 1, (X1 + xName) / 2, c, { size: Math.min(10.5, fit), max: X1 - xName - 1.4 });
      text(d, r.n, (xName + xData) / 2, c, { size: Math.min(11, fit * .88), max: xName - xData - 2 });
      r.v.forEach((v, k) => text(d, v, cx(k + .5), c, p.maxes[k].t ? { size: Math.min(11.5, fit), heavy: 1, color: RED, max: cw - .8 } : { size: Math.min(10.5, fit), max: cw - .8 }));
    });
    text(d, p.foot, X1, end + 6, { size: 12, align: 'right', max: 95 }); text(d, p.note, X0, end + 6, { size: 12, align: 'left', max: 95 });
  }
  async function make(sheets, title) {
    await ready();
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    for (const w of [8, 9]) { d.addFileToVFS(`C${w}.ttf`, window.CAIRO_TTF[w]); d.addFont(`C${w}.ttf`, 'C' + w, 'normal'); }
    d.setProperties({ title }); sheets.forEach((p, i) => { if (i) d.addPage(); draw(d, p); });
    return d.output('blob');
  }
  return { make };
})();
