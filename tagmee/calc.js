/* الحساب: نفس قواعد «رصد» وملف الإكسل. من غير أي تعامل مع الصفحة، عشان يتجرّب لوحده. */
const Calc = (() => {
  const num = v => v === 'غ' ? 0 : v;
  const has = v => v !== null && v !== undefined && v !== '';
  const key = (t, w) => t + '-' + w;
  const get = (b, t, w, sid, k) => { const g = b.g[key(t, w)]; return g && g[sid] ? g[sid][k] : null; };
  /* النشاط محسوب في الأسبوع لو اترصد لطالب واحد على الأقل */
  const active = (b, t, w, k) => b.studs.some(s => has(get(b, t, w, s.id, k)));
  const weekTotal = (b, t, w, sid) => {
    let sum = 0, any = false;
    for (let k = 0; k < 3; k++) {
      if (!active(b, t, w, k)) continue;
      const v = get(b, t, w, sid, k);
      if (!has(v)) return null;
      sum += num(v); any = true;
    }
    return any ? sum : null;
  };
  /* الكسر اللي يساوي thr أو أكتر يتجبر لفوق */
  const round = (x, thr) => { x = Math.round(x * 1e6) / 1e6; const f = x - Math.floor(x); return Math.floor(x) + (f >= thr - 1e-9 && f > 1e-9 ? 1 : 0); };
  /* كل نشاط ليه أسابيعه: from و to و ex فيهم قيمة لكل نشاط (تقييم، واجب، مواظبة) */
  const included = (b, t, term, k) => {
    const o = [];
    for (let w = term.from[k]; w <= Math.min(term.to[k], term.weeks); w++) if (!term.ex[k].includes(w) && active(b, t, w, k)) o.push(w);
    return o;
  };
  /* ملخص الترم لكل طالب: متوسط كل نشاط، المجموع، الاختبارين، الإجمالي */
  const summary = (b, t, term, thr) => {
    const inc = [0, 1, 2].map(k => included(b, t, term, k)), missing = [];
    const rows = b.studs.map(s => {
      const avg = inc.map((ws, k) => {
        if (!ws.length) return null;
        let sum = 0, ok = true;
        for (const w of ws) { const v = get(b, t, w, s.id, k); if (!has(v)) { ok = false; missing.push({ s, w, k }); } else sum += num(v); }
        return ok ? round(sum / ws.length, thr) : null;
      });
      const total = avg.every(has) ? avg[0] + avg[1] + avg[2] : null;
      const x = (b.x[t] && b.x[t][s.id]) || [null, null];
      return { s, avg, total, x, all: has(total) && has(x[0]) && has(x[1]) ? total + num(x[0]) + num(x[1]) : null };
    });
    return { inc, rows, missing };
  };
  return { num, has, key, get, active, weekTotal, round, summary };
})();
if (typeof module !== 'undefined') module.exports = Calc;
