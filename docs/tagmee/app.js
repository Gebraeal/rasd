/* تجميع أعمال السنة: الواجهة والحفظ. كل حاجة على جهاز المدرس (localStorage). */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'tagmee:v1', { has } = Calc;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ACT = ['تقييم أسبوعي', 'كراس الواجب', 'المواظبة والسلوك'], SHORT = ['تقييم', 'واجب', 'مواظبة'];
const MON = ['يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const INFO = [['dir', 'المديرية'], ['adm', 'الإدارة'], ['sch', 'المدرسة'], ['teacher', 'معلم المادة']];
const blank = () => ({
  v: 1, info: {}, thr: 0.3, max: [20, 10, 10], xmax: 15, down: false, cur: null, term: 0, books: [],
  terms: [{ name: 'الترم الأول', start: '2026-09-13', weeks: 18, from: [1, 1, 1], to: [18, 18, 18], ex: [[], [], []] },
          { name: 'الترم الثاني', start: '2027-02-06', weeks: 18, from: [1, 1, 1], to: [18, 18, 18], ex: [[], [], []] }]
});
let S = load(), scr = 'rec', week = 1, undo = [];

function load() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (valid(o)) return upgrade({ ...blank(), ...o }); } catch (e) { /* أول مرة */ }
  const s = blank(); if (today() >= '2027-01-23') s.term = 1; return s;
}
/* بيانات أول نسخة (from/to واحد لكل الأنشطة، و17/14 أسبوع): بتتحوّل من غير لمس الدرجات */
function upgrade(o) {
  o.terms = o.terms.map(t => {
    if (Array.isArray(t.from)) return t;
    const full = t.to >= t.weeks, weeks = Math.max(18, t.weeks), three = f => [0, 1, 2].map(f);
    return { ...t, weeks, from: three(() => t.from), to: three(() => full ? weeks : t.to), ex: three(() => [...(t.ex || [])]) };
  });
  return o;
}
function valid(o) { return !!o && o.v === 1 && Array.isArray(o.books) && Array.isArray(o.terms) && o.terms.length === 2 && o.books.every(b => b.id && Array.isArray(b.studs) && b.g && b.x); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('الحفظ ما نجحش! احفظ نسخة احتياطية دلوقتي'); } }
function today() { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); }

const B = () => S.books.find(b => b.id === S.cur) || S.books[0], T = () => S.terms[S.term];
const wDate = w => { const [y, m, d] = T().start.split('-').map(Number); return new Date(y, m - 1, d + 7 * (w - 1)); };
const dm = d => d.getDate() + '/' + (d.getMonth() + 1);
const weeksL = () => Array.from({ length: T().weeks }, (_, i) => i + 1);
/* الشهور على حسب تاريخ أول يوم في الأسبوع */
function months() { const o = []; for (const w of weeksL()) { const m = MON[wDate(w).getMonth()]; if (!o.length || o.at(-1).m !== m) o.push({ m, ws: [] }); o.at(-1).ws.push(w); } return o; }
function curWeek() { const n = Math.floor((new Date() - wDate(1)) / 864e5 / 7) + 1; return Math.min(T().weeks, Math.max(1, n)); }
const west = v => String(v).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
/* null = فاضي، undefined = غلط */
function parse(v, max) { v = west(v); if (v === '') return null; if (/^[غa]$/i.test(v)) return 'غ'; if (!/^\d+$/.test(v)) return undefined; return +v <= max ? +v : undefined; }

/* ---------- الدرجات ---------- */
function put(kind, t, w, sid, k, v) { // kind: g أسبوع، x اختبار
  const b = B(), box = kind === 'g' ? (b.g[Calc.key(t, w)] ||= {}) : (b.x[t] ||= {});
  const r = box[sid] ||= kind === 'g' ? [null, null, null] : [null, null], old = r[k]; r[k] = v; return old;
}
function change(list) { // [{kind,t,w,sid,k,v}]
  undo.push({ b: B().id, list: list.map(c => ({ ...c, v: put(c.kind, c.t, c.w, c.sid, c.k, c.v) })) });
  if (undo.length > 60) undo.shift(); save();
}

/* ---------- الرسم ---------- */
function show(s) { scr = S.books.length || s === 'imp' ? s : 'new'; document.body.classList.remove('typing'); render(); scrollTo(0, 0); }
function render() {
  if (!S.books.length && scr !== 'imp') scr = 'new';
  $$('section').forEach(e => e.classList.toggle('on', e.id === 's-' + scr));
  $$('#nav button').forEach(e => { e.classList.toggle('on', e.dataset.s === scr); });
  $('#bar').classList.toggle('hide', !S.books.length || scr === 'imp');
  $('#books').classList.toggle('hide', !S.books.length || scr === 'imp');
  $('#nBack').classList.toggle('hide', !S.books.length);
  $('#books').innerHTML = S.books.map(b => { const o = b === B() && scr !== 'new'; return `<button class="chip${o ? ' on' : ''}" data-b="${esc(b.id)}" aria-pressed="${o}">${esc(label(b))}</button>`; }).join('') + `<button class="chip add${scr === 'new' ? ' on' : ''}" data-new="1">+ فصل</button>`;
  $('#books .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $$('.tsel').forEach(e => e.innerHTML = S.terms.map((t, i) => `<button data-t="${i}" class="${i === S.term ? 'on' : ''}">${t.name}</button>`).join(''));
  if (S.books.length) ({ rec: rRec, sum: rSum, prt: rPrt, set: rSet, new() {}, imp() {} })[scr]();
}
/* اسم الفصل، ومعاه المادة لو فيه فصلين بنفس الاسم */
const label = b => (S.books.some(x => x !== b && x.cls === b.cls) || !b.cls ? [b.cls, b.sub].filter(Boolean).join(' – ') : b.cls) || 'فصل';
function rRec() {
  const b = B(), ms = months(), cm = ms.find(m => m.ws.includes(week)) || ms[0];
  const done = w => { const a = [0, 1, 2].filter(k => Calc.active(b, S.term, w, k)); return a.length && b.studs.every(s => Calc.weekTotal(b, S.term, w, s.id) !== null); };
  $('#months').innerHTML = ms.map(m => `<button class="chip${m === cm ? ' on' : ''}" data-w="${m.ws[0]}">${m.m}</button>`).join('');
  $('#weeks').innerHTML = cm.ws.map(w => `<button class="chip${w === week ? ' on' : ''}${done(w) ? ' done' : ''}" data-w="${w}">أسبوع ${w} · ${dm(wDate(w))}</button>`).join('');
  for (const e of $$('#months .on, #weeks .on')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#recT').innerHTML = `<thead><tr><th class="i">م</th><th class="n">الاسم</th>${SHORT.map((a, k) => `<th class="c">${a}<small>${S.max[k]}</small></th>`).join('')}<th class="s">المجموع<small>${S.max.reduce((x, y) => x + y)}</small></th></tr></thead><tbody>` +
    b.studs.map((s, i) => `<tr data-sid="${esc(s.id)}"><td class="i">${i + 1}</td><td class="n">${esc(s.n)}</td>${[0, 1, 2].map(k => cell('g', s, k, Calc.get(b, S.term, week, s.id, k), i, `${ACT[k]} ${s.n}`)).join('')}<td class="s"></td></tr>`).join('') + '</tbody>';
  $('#dir').textContent = S.down ? 'التنقل: لتحت' : 'التنقل: بالعرض';
  $('#fC').innerHTML = SHORT.map((a, k) => `<option value="${k}">${a} (من ${S.max[k]})</option>`).join('');
  marks();
}
const cell = (kind, s, k, v, i, lab) => `<td class="c"><input id="${kind}${i}_${k}" data-kind="${kind}" data-r="${i}" data-k="${k}" value="${esc(v)}" inputmode="numeric" autocomplete="off" aria-label="${esc(lab)}"></td>`;
/* الأحمر والمجاميع من غير إعادة رسم الجدول، عشان الكيبورد ما يقفلش */
function marks() {
  const b = B(); $('#undo').disabled = !undo.length;
  if (scr === 'rec') {
    const act = [0, 1, 2].map(k => Calc.active(b, S.term, week, k)); let miss = 0;
    $$('#recT tbody tr').forEach((tr, i) => {
      const s = b.studs[i], t = Calc.weekTotal(b, S.term, week, s.id);
      tr.querySelectorAll('td.c').forEach((td, k) => { const m = act[k] && !has(Calc.get(b, S.term, week, s.id, k)); td.classList.toggle('miss', m); miss += m; });
      tr.lastElementChild.textContent = t ?? '';
    });
    $('#recInfo').textContent = !act.some(Boolean) ? 'لسه ما اترصدش' : miss ? `ناقص ${miss} درجة` : 'الأسبوع كامل ✓';
  } else if (scr === 'sum') {
    const r = Calc.summary(b, S.term, T(), S.thr), xa = [0, 1].map(k => r.rows.some(o => has(o.x[k])));
    $$('#sumTb tbody tr').forEach((tr, i) => { const o = r.rows[i]; tr.querySelectorAll('td.c').forEach((td, k) => td.classList.toggle('miss', xa[k] && !has(o.x[k]))); tr.lastElementChild.textContent = o.all ?? ''; });
  }
}
function rSum() {
  const b = B(), t = T(), r = Calc.summary(b, S.term, t, S.thr);
  const opt = v => weeksL().map(w => `<option value="${w}"${w === v ? ' selected' : ''}>${w} (${dm(wDate(w))})</option>`).join('');
  $('#acts').innerHTML = SHORT.map((a, k) => `<div class="act"><b>${a}</b><label>من<select id="from${k}" data-f="${k}" aria-label="${a} من أسبوع">${opt(t.from[k])}</select></label><label>لحد<select id="to${k}" data-z="${k}" aria-label="${a} لحد أسبوع">${opt(t.to[k])}</select></label><span class="div">÷ ${r.inc[k].length}</span></div>`).join('');
  const q = [['الترم كله', 1, t.weeks], ...months().map(m => [m.m, m.ws[0], m.ws.at(-1)])];
  $('#quick').innerHTML = q.map(([l, a, z]) => `<button class="chip${[0, 1, 2].every(k => t.from[k] === a && t.to[k] === z) ? ' on' : ''}" data-a="${a}" data-z="${z}">${l}</button>`).join('');
  $('#exc').innerHTML = SHORT.map((a, k) => `<p style="margin-top:10px"><b>${a}</b></p><div class="row">` + weeksL().filter(w => w >= t.from[k] && w <= t.to[k]).map(w => { const x = t.ex[k].includes(w); return `<button class="chip${x ? ' off' : ''}" data-x="${w}" data-k="${k}" aria-pressed="${x}" aria-label="${a} أسبوع ${w}">${w}</button>`; }).join('') + '</div>').join('');
  const by = {}; r.missing.forEach(m => (by[m.w + '|' + m.k] ||= []).push(m.s.n));
  const W = $('#sumW'), ks = Object.keys(by); W.classList.toggle('hide', !ks.length);
  W.innerHTML = '<p><b>فيه درجات ناقصة، ومجموع أصحابها فاضي لحد ما تكتبها:</b></p><div class="row">' + ks.slice(0, 12).map(x => { const [w, k] = x.split('|'); return `<button class="btn" data-go="${w}">أسبوع ${w} ${SHORT[k]}: ${by[x].length === 1 ? esc(by[x][0]) : by[x].length + ' طلبة'}</button>`; }).join('') + (ks.length > 12 ? `<span>و${ks.length - 12} غيرهم</span>` : '') + '</div>';
  const m40 = S.max.reduce((x, y) => x + y);
  $('#sumTb').innerHTML = `<thead><tr><th class="i">م</th><th class="n" style="min-width:104px">الاسم</th>${SHORT.map((a, k) => `<th>${a}<small>${S.max[k]}</small></th>`).join('')}<th class="s">المتوسط<small>${m40}</small></th><th>اختبار 1<small>${S.xmax}</small></th><th>اختبار 2<small>${S.xmax}</small></th><th class="s">الإجمالي<small>${m40 + 2 * S.xmax}</small></th></tr></thead><tbody>` +
    r.rows.map((o, i) => `<tr><td class="i">${i + 1}</td><td class="n">${esc(o.s.n)}</td>${o.avg.map(v => `<td>${v ?? ''}</td>`).join('')}<td class="s">${o.total ?? ''}</td>${[0, 1].map(k => cell('x', o.s, k, o.x[k], i, `اختبار ${k + 1} ${o.s.n}`)).join('')}<td class="s red"></td></tr>`).join('') + '</tbody>';
  $('#sumN').textContent = `المتوسط = مجموع الأسابيع المحسوبة ÷ عددها. القسمة: ` + SHORT.map((a, k) => `${a} ÷ ${r.inc[k].length}`).join('، ') + `. الكسر ${S.thr} أو أكتر بيتجبر لفوق.`;
  marks();
}
function rPrt() {
  const v = $('#pW').value; clearFiles();
  $('#pW').innerHTML = `<option value="all">الترم كله + التجميع</option><option value="sum">كشف التجميع بس</option>` + months().map((m, i) => `<option value="${i}">شهر ${m.m} (أسبوع ${m.ws[0]}–${m.ws.at(-1)})</option>`).join('');
  $('#pW').value = v; if (!$('#pW').value) $('#pW').value = 'all';
  $('#pD').textContent = `حفظ PDF لفصل ${label(B())}`; $('#pAll').textContent = `PDF لكل الفصول (${S.books.length})`; $('#pAll').classList.toggle('hide', S.books.length < 2);
}
const fld = (id, l, v, a = '') => `<label class="f">${l}<input id="${id}" value="${esc(v)}" ${a}></label>`;
function rSet() {
  const b = B(), t = T(); $('#eCls').value = b.cls; $('#eSub').value = b.sub; $('#eCnt').textContent = b.studs.length;
  $('#eNames').innerHTML = b.studs.map((s, i) => `<div class="row" style="flex-wrap:nowrap;margin:6px 0"><span style="width:26px">${i + 1}</span><label class="f"><input id="st${i}" data-n="${i}" value="${esc(s.n)}" aria-label="اسم ${i + 1}"></label><button class="btn red" data-d="${i}" aria-label="مسح ${esc(s.n)}">✕</button></div>`).join('');
  $('#info').innerHTML = INFO.map(([k, l]) => fld('in_' + k, l, S.info[k] || '', `data-i="${k}"`)).join('');
  $('#termF').innerHTML = fld('tS', 'أول يوم في أول أسبوع', t.start, 'type="date"') + fld('tW', 'عدد أسابيع الترم', t.weeks, 'type="number" min="1" max="30"') + `<p class="mute" style="flex-basis:100%">اكتب أول تاريخ بس، وباقي الأسابيع بتتحسب لوحدها: من ${full(wDate(1))} لحد أسبوع ${t.weeks} يوم ${full(wDate(t.weeks))}.</p>`;
  $('#maxF').innerHTML = SHORT.map((a, k) => fld('m' + k, 'نهاية ' + a, S.max[k], `type="number" min="1" max="99" data-mx="${k}"`)).join('') + fld('mx', 'نهاية الاختبار', S.xmax, 'type="number" min="1" max="99" data-mx="x"') + fld('thr', 'الكسر اللي يتجبر', S.thr, 'type="number" min="0.1" max="1" step="0.1"');
}

/* ---------- الكتابة في الجداول ---------- */
let F = null;
const at = (kind, r, k) => document.getElementById(kind + r + '_' + k);
function step(el, d = 1) {
  const kind = el.dataset.kind, r = +el.dataset.r, k = +el.dataset.k, K = kind === 'g' ? 3 : 2, n = B().studs.length;
  const i = S.down ? k * n + r + d : r * K + k + d;
  const nx = i < 0 || i >= n * K ? null : S.down ? at(kind, i % n, Math.floor(i / n)) : at(kind, Math.floor(i / K), i % K);
  if (nx) { nx.focus(); nx.scrollIntoView({ block: 'nearest' }); } else { el.blur(); if (d > 0) toast('خلصت الجدول ✓'); }
}
function commit(el) {
  const kind = el.dataset.kind, k = +el.dataset.k, s = B().studs[+el.dataset.r], max = kind === 'g' ? S.max[k] : S.xmax;
  const old = (kind === 'g' ? Calc.get(B(), S.term, week, s.id, k) : B().x[S.term]?.[s.id]?.[k]) ?? null, v = parse(el.value, max);
  if (v === undefined) { el.value = old ?? ''; el.select(); toast(`اكتب رقم صحيح من 0 لـ ${max}، أو غ`); return false; }
  el.value = v ?? '';
  if (v !== old) { change([{ kind, t: S.term, w: week, sid: s.id, k, v }]); marks(); }
  return true;
}
document.addEventListener('focusin', e => { if (e.target.dataset.kind) { F = e.target; F.select(); document.body.classList.add('typing'); } });
document.addEventListener('focusout', e => { if (e.target.dataset.kind) { commit(e.target); setTimeout(() => { if (!document.activeElement?.dataset.kind) document.body.classList.remove('typing'); }, 80); } });
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset.kind) return;
  const v = west(el.value), max = el.dataset.kind === 'g' ? S.max[el.dataset.k] : S.xmax;
  // ينقل لوحده لما الدرجة ما تستحملش رقم كمان: 10 تنقل، و1 تستنى
  if (/^[غa]$/i.test(v) || (/^\d+$/.test(v) && (+v * 10 > max || v.length >= String(max).length))) { if (commit(el)) step(el); }
});
document.addEventListener('keydown', e => {
  const el = e.target; if (!el.dataset?.kind) return;
  const r = +el.dataset.r, k = +el.dataset.k, go = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] }[e.key];
  if (e.key === 'Enter') { e.preventDefault(); if (commit(el)) step(el); }
  else if (go) { const n = at(el.dataset.kind, r + go[0], k + go[1]); if (n) { e.preventDefault(); n.focus(); } }
});
$('#keys').addEventListener('pointerdown', e => e.preventDefault()); // الكيبورد يفضل مفتوح
$('#keys').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !F) return; const k = b.dataset.k; if (k !== 'next') F.value = k; if (commit(F) && k !== '') step(F); });

/* ---------- الأزرار ---------- */
const on = (s, ev, f) => $(s).addEventListener(ev, f), hit = (e, a) => e.target.closest('[' + a + ']');
on('#nav', 'click', e => { const b = hit(e, 'data-s'); if (b) show(b.dataset.s); });
document.addEventListener('click', e => { const b = hit(e, 'data-t'); if (b) { S.term = +b.dataset.t; week = curWeek(); save(); render(); } });
/* أيفون ما بيقفلش الخانة لما تدوس زرار: المكتوب لازم يتحفظ لصاحبها قبل ما الفصل أو الأسبوع يتغيّر */
document.addEventListener('click', e => { const a = document.activeElement; if (a?.matches('input,textarea') && e.target.closest('button') && !e.target.closest('#keys')) a.blur(); }, true);
/* نفس الشاشة ونفس الأسبوع، والفصل بس اللي بيتغيّر */
on('#books', 'click', e => {
  if (hit(e, 'data-new')) return newForm();
  const b = hit(e, 'data-b'); if (!b) return; S.cur = b.dataset.b; $('#fillBox').classList.add('hide'); save(); if (scr === 'new') scr = 'rec'; render();
});
for (const i of ['#months', '#weeks']) on(i, 'click', e => { const b = hit(e, 'data-w'); if (b) { week = +b.dataset.w; render(); } });
on('#undo', 'click', () => {
  const u = undo.pop(); if (!u) return; if (!S.books.some(b => b.id === u.b)) return render();
  S.cur = u.b; u.list.forEach(c => put(c.kind, c.t, c.w, c.sid, c.k, c.v)); S.term = u.list[0].t; if (u.list[0].kind === 'g') week = u.list[0].w; save(); render(); toast('رجعت آخر حاجة');
});
on('#dir', 'click', () => { S.down = !S.down; save(); rRec(); });
on('#fill', 'click', () => $('#fillBox').classList.toggle('hide'));
on('#fOk', 'click', () => {
  const k = +$('#fC').value, v = parse($('#fV').value, S.max[k]); if (v === undefined || v === null) return toast(`اكتب درجة من 0 لـ ${S.max[k]}`);
  const l = B().studs.filter(s => !has(Calc.get(B(), S.term, week, s.id, k))).map(s => ({ kind: 'g', t: S.term, w: week, sid: s.id, k, v }));
  if (!l.length) return toast('مفيش خانات فاضية'); change(l); $('#fV').value = ''; $('#fillBox').classList.add('hide'); render(); toast(`اتملت ${l.length} خانة`);
});
function range(ks, a, z) { const t = T(); for (const k of ks) { t.from[k] = a; t.to[k] = z; } save(); rSum(); }
on('#acts', 'change', e => { const d = e.target.dataset, k = +(d.f ?? d.z), v = +e.target.value, id = e.target.id; d.f != null ? range([k], v, Math.max(v, T().to[k])) : range([k], Math.min(v, T().from[k]), v); $('#' + id).focus(); });
on('#quick', 'click', e => { const b = hit(e, 'data-a'); if (b) range([0, 1, 2], +b.dataset.a, +b.dataset.z); });
on('#exc', 'click', e => { const b = hit(e, 'data-x'); if (!b) return; const w = +b.dataset.x, x = T().ex[+b.dataset.k]; x.includes(w) ? x.splice(x.indexOf(w), 1) : x.push(w); save(); rSum(); });
on('#sumW', 'click', e => { const b = hit(e, 'data-go'); if (b) { week = +b.dataset.go; show('rec'); } });

/* «3 / 2» بالمسافات بتتقلب في العرض من اليمين، فبتتكتب «3/2» */
const cname = v => v.replace(/([\d٠-٩])\s*\/\s*(?=[\d٠-٩])/g, '$1/').trim();
const full = d => d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
const names = Names.text;
function addBook(cls, sub, list) { const b = { id: uid(), cls: cname(cls), sub: sub.trim(), studs: list.map(n => ({ id: uid(), n })), g: {}, x: {} }; S.books.push(b); S.cur = b.id; week = curWeek(); return b; }
on('#nAdd', 'click', () => { const l = names($('#nNames').value); if (!l.length) return toast('اكتب أسماء الطلبة الأول'); addBook($('#nCls').value, $('#nSub').value, l); save(); $('#nNames').value = $('#nCls').value = $('#nSub').value = ''; show('rec'); });
on('#nDemo', 'click', () => {
  const b = addBook('فصل تجريبي', 'مادة', ['أحمد سمير', 'بسمة عادل', 'جورج نبيل', 'داليا حسن', 'سارة منير', 'كريم فؤاد', 'مريم فادي', 'ياسين طارق']);
  for (let w = 1; w <= Math.min(8, T().weeks); w++) b.g[Calc.key(S.term, w)] = Object.fromEntries(b.studs.map((s, i) => [s.id, [w === 4 ? null : 12 + (i * 3 + w) % 9, 6 + (i + w) % 5, w === 6 && i === 3 ? 'غ' : 7 + (i * w) % 4]]));
  week = Math.min(8, T().weeks); save(); show('rec'); toast('ده فصل للتجربة، امسحه من الإعدادات وقت ما تحب');
});
function newForm() { if (!$('#nSub').value) $('#nSub').value = B()?.sub || ''; show('new'); }
on('#nBack', 'click', () => show('rec'));
on('#eNew', 'click', newForm);
on('#eCls', 'change', e => { B().cls = cname(e.target.value); save(); render(); });
on('#eSub', 'change', e => { B().sub = e.target.value.trim(); save(); render(); });
on('#eNames', 'change', e => { const i = e.target.dataset.n, v = e.target.value.trim(); if (i == null) return; if (!v) { e.target.value = B().studs[i].n; return toast('الاسم ما ينفعش يبقى فاضي'); } B().studs[i].n = v; save(); });
on('#eNames', 'click', e => { const b = hit(e, 'data-d'); if (!b) return; const s = B().studs[b.dataset.d]; if (!confirm(`مسح «${s.n}» وكل درجاته؟`)) return; const k = B(); k.studs.splice(b.dataset.d, 1); for (const o of [...Object.values(k.g), ...Object.values(k.x)]) delete o[s.id]; undo = []; save(); rSet(); });
on('#eAdd', 'click', () => { const l = names($('#eMore').value); if (!l.length) return; B().studs.push(...l.map(n => ({ id: uid(), n }))); $('#eMore').value = ''; save(); rSet(); toast('اتضافوا ' + l.length); });
on('#eSort', 'click', () => { B().studs.sort((a, b) => a.n.localeCompare(b.n, 'ar')); save(); rSet(); });
on('#eDel', 'click', () => { const b = B(); if (!confirm(`مسح فصل «${b.cls || b.sub}» بكل درجاته؟ مش هينفع يرجع إلا من نسخة احتياطية.`)) return; S.books = S.books.filter(x => x !== b); S.cur = S.books[0]?.id || null; undo = []; save(); show('set'); });
on('#info', 'change', e => { S.info[e.target.dataset.i] = e.target.value.trim(); save(); });
on('#termF', 'change', e => {
  const t = T();
  if (e.target.id === 'tS') { if (!/^\d{4}-\d\d-\d\d$/.test(e.target.value)) return rSet(); t.start = e.target.value; }
  else { const n = Math.min(30, Math.max(1, Math.round(+e.target.value) || t.weeks)), old = t.weeks; t.weeks = n; for (const k of [0, 1, 2]) { t.to[k] = t.to[k] >= old ? n : Math.min(t.to[k], n); t.from[k] = Math.min(t.from[k], t.to[k]); } }
  week = curWeek(); save(); rSet();
});
on('#maxF', 'change', e => {
  const v = +e.target.value, k = e.target.dataset.mx;
  if (e.target.id === 'thr') { if (v > 0 && v <= 1) S.thr = v; }
  else if (v >= 1 && v <= 99) {
    const val = Math.round(v), over = S.books.some(b => k === 'x' ? Object.values(b.x).some(o => Object.values(o).some(r => r.some(q => q > val))) : Object.values(b.g).some(o => Object.values(o).some(r => r[k] > val)));
    if (over) toast('فيه درجات مرصودة أكبر من كده، راجعها الأول'); else if (k === 'x') S.xmax = val; else S.max[k] = val;
  }
  save(); rSet();
});

/* ---------- الاستيراد من إكسل ---------- */
let imp = null; // {add: للفصل الحالي ولا فصول جديدة، lists: [{cls, names, extra, note, on}]}
/* الملف بيتقري في Worker على الجهاز نفسه */
function readXl(f) {
  return new Promise(async res => {
    let w, t; const end = r => { clearTimeout(t); w?.terminate(); res(r); };
    try {
      const buf = await f.arrayBuffer(); w = new Worker('xlsx.worker.js'); t = setTimeout(() => end({ error: 'slow' }), 30000);
      w.onmessage = e => end(e.data); w.onerror = () => end({ error: 'bad' }); w.postMessage(buf, [buf]);
    } catch (e) { end({ error: 'bad' }); }
  });
}
let addTo = false;
on('#nXl', 'click', () => { addTo = false; $('#xl').click(); });
on('#eXl', 'click', () => { addTo = true; $('#xl').click(); });
on('#xl', 'change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 20e6) return toast('الملف كبير أوي، المفروض يبقى ملف قوايم بس');
  toast('بيقرا الملف…'); const r = await readXl(f);
  if (r.error) return toast({ lock: 'الملف عليه كلمة سر، شيلها من الإكسل الأول', slow: 'الملف تقيل ومش راضي يفتح، جرّب ملف فيه القوايم بس' }[r.error] || 'الملف ده ما اتفتحش، اتأكد إنه ملف إكسل');
  let lists = Names.book(r.sheets).map(l => ({ ...l, cls: cname(l.cls), note: '', on: true }));
  if (!lists.length) return toast('ما لقيتش أسماء في الملف ده');
  if (addTo) {
    const have = new Set(B().studs.map(s => Names.norm(s.n))), one = lists.length === 1;
    lists = lists.map(l => { const n = l.names.filter(x => !have.has(Names.norm(x))), old = l.names.length - n.length; return { ...l, names: n, note: old ? `${old} موجودين عندك ومش هيتكرروا` : '', on: one || l.cls === B().cls || old > n.length }; }).filter(l => l.names.length);
    if (!lists.length) return toast('كل الأسماء دي موجودة في الفصل');
  } else for (const l of lists) if (S.books.some(b => Names.overlap(b.studs.map(s => s.n), l.names) >= 0.8)) { l.on = false; l.note = 'الفصل ده موجود عندك بالفعل'; }
  imp = { add: addTo, lists }; $('#iSub').value = $('#nSub').value || B()?.sub || ''; $('#toast').classList.remove('on'); rImp(); show('imp');
});
function rImp() {
  const n = imp.lists.length;
  $('#iT').textContent = imp.add ? `أسماء جديدة لفصل ${label(B())}` : n === 1 ? 'لقيت فصل واحد' : n === 2 ? 'لقيت فصلين' : `لقيت ${n} ${n < 11 ? 'فصول' : 'فصل'}`;
  $('#iP').textContent = imp.add ? 'راجع الأسماء قبل الإضافة. اللي موجودين عندك ودرجاتهم مش هيتغيروا.' : 'راجع اسم كل فصل وأسماء الطلبة قبل الحفظ، وشيل علامة الصح من أي قايمة مش عايزها.';
  $('#iS').classList.toggle('hide', imp.add);
  $('#iL').innerHTML = imp.lists.map((l, i) => `<div class="card"><div class="imp${l.on ? '' : ' no'}"><input type="checkbox" id="io${i}" data-o="${i}"${l.on ? ' checked' : ''} aria-label="إضافة ${esc(l.cls)}">${imp.add ? `<span style="flex:1">${esc(l.cls)}</span>` : `<label class="f">اسم الفصل<input data-c="${i}" value="${esc(l.cls)}" placeholder="مثلاً تانية أول"></label>`}<b>${l.names.length} اسم</b></div>
   ${l.note ? `<p class="mute">${esc(l.note)}</p>` : ''}${l.extra.length ? `<p class="mute">في صفحات تانية من الملف، ومش في القايمة دي: ${esc(l.extra.slice(0, 5).join('، '))}${l.extra.length > 5 ? ` و${l.extra.length - 5} غيرهم` : ''}</p>` : ''}
   <details${n === 1 ? ' open' : ''}><summary style="min-height:44px;padding-top:10px;cursor:pointer">مراجعة الأسماء${n === 1 ? '' : `: ${esc(l.names.slice(0, 2).join('، '))}…`}</summary><textarea data-l="${i}" aria-label="أسماء ${esc(l.cls)}">${esc(l.names.join('\n'))}</textarea></details></div>`).join('');
  iBtn();
}
function iBtn() {
  const l = imp.lists.filter(x => x.on), n = l.reduce((a, x) => a + x.names.length, 0);
  $('#iOk').disabled = !n; $('#iOk').textContent = imp.add ? `إضافة ${n} اسم` : l.length === 1 ? `إضافة الفصل (${n} اسم)` : l.length === 2 ? `إضافة الفصلين (${n} اسم)` : `إضافة ${l.length} فصول (${n} اسم)`;
}
on('#iL', 'change', e => {
  const el = e.target, d = el.dataset;
  if (d.o != null) { imp.lists[d.o].on = el.checked; el.parentElement.classList.toggle('no', !el.checked); }
  if (d.c != null) el.value = imp.lists[d.c].cls = cname(el.value);
  if (d.l != null) { const l = imp.lists[d.l]; l.names = names(el.value); el.closest('.card').querySelector('b').textContent = l.names.length + ' اسم'; }
  iBtn();
});
on('#iNo', 'click', () => { imp = null; show('rec'); });
on('#iOk', 'click', () => {
  const l = imp.lists.filter(x => x.on && x.names.length); if (!l.length) return;
  if (imp.add) { const n = l.flatMap(x => x.names); B().studs.push(...n.map(x => ({ id: uid(), n: x }))); save(); imp = null; show('set'); return toast('اتضافوا ' + n.length); }
  const w = week, first = S.books.length, b = l.map(x => addBook(x.cls, $('#iSub').value, x.names))[0]; S.cur = b.id; if (first) week = w;
  $('#nSub').value = ''; imp = null; save(); show('rec'); toast(l.length === 1 ? 'الفصل اتضاف ✓' : `اتضافوا ${l.length} فصول ✓ بدّل بينهم من فوق`);
});

/* ---------- النسخة الاحتياطية ---------- */
on('#bSave', 'click', async () => {
  const name = `نسخة تجميع ${today()}.json`, f = new File([JSON.stringify(S)], name, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('النسخة نزلت في التنزيلات');
});
for (const i of ['#bLoad', '#nRest']) on(i, 'click', () => $('#file').click());
on('#file', 'change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let o; try { o = JSON.parse(await f.text()); } catch (x) { /* مش JSON */ }
  if (!valid(o)) return toast('الملف ده مش نسخة من تطبيق التجميع');
  if (S.books.length && !confirm('النسخة هتحل محل كل اللي على الجهاز. تكمّل؟')) return;
  S = upgrade({ ...blank(), ...o }); undo = []; week = curWeek(); save(); show('rec'); toast('النسخة رجعت ✓');
});

/* ---------- الطباعة ---------- */
/* وصف كشف واحد. الطباعة (page) والـPDF (pdf.js) الاتنين بيرسموا منه، فبيطلعوا زي بعض */
function sheet(b, title, groups, heads, maxes, rows, wide, note = '') {
  const i = S.info;
  return { right: [i.dir, i.adm, i.sch].filter(Boolean), mid: [`سجل رصد درجات فصل ${b.cls}`, title], left: [`مادة / ${b.sub}`, T().name], groups, heads, maxes, rows, wide, note, foot: `معلم المادة / ${i.teacher || ''}`, h: Math.min(6.6, 205 / Math.max(rows.length, 1)) };
}
function page(p) {
  const cw = (100 - 4 - p.wide) / p.maxes.length, br = a => a.map(esc).join('<br>');
  const cls = k => (k.t ? 't ' : '') + (k.e ? 'e' : '');
  return `<div class="pg" style="--h:${p.h.toFixed(2)}mm;--nf:${p.h < 4.6 ? 8 : 10}pt"><div class="ph"><div>${br(p.right)}</div><div style="text-align:center">${br(p.mid)}</div><div>${br(p.left)}</div></div>
  <table><colgroup><col style="width:4%"><col style="width:${p.wide}%">${p.maxes.map(() => `<col style="width:${cw}%">`).join('')}</colgroup><thead><tr><th rowspan="3" class="e">م</th><th rowspan="3" class="e">الاسم</th>${p.groups.map(g => `<th colspan="${g.n}" class="e" style="height:10mm${g.d ? ';font-size:9.5pt' : ''}">${g.t}${g.d ? '<br>' + g.d : ''}</th>`).join('')}</tr><tr>${p.heads.map((x, k) => `<th class="v ${cls(p.maxes[k])}"><span>${x}</span></th>`).join('')}</tr><tr>${p.maxes.map(m => `<th class="${cls(m)}">${m.v}</th>`).join('')}</tr></thead>
  <tbody>${p.rows.map((r, n) => `<tr><td class="e">${n + 1}</td><td class="nm e">${esc(r.n)}</td>${r.v.map((v, k) => `<td class="${cls(p.maxes[k])}">${v ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="ft">${esc(p.foot)}${p.note ? `<span>${p.note}</span>` : ''}</div></div>`;
}
const m40 = () => S.max.reduce((x, y) => x + y);
function pMonth(b, m) {
  return sheet(b, 'عن شهر ' + m.m, m.ws.map(w => ({ t: `الأسبوع ${w}`, d: full(wDate(w)), n: 4 })),
    m.ws.flatMap(() => [...ACT, 'المجموع']), m.ws.flatMap(() => [...S.max.map(v => ({ v })), { v: m40(), t: 1, e: 1 }]),
    b.studs.map(s => ({ n: s.n, v: m.ws.flatMap(w => [0, 1, 2].map(k => Calc.get(b, S.term, w, s.id, k)).concat(Calc.weekTotal(b, S.term, w, s.id))) })), m.ws.length > 4 ? 23 : 27);
}
function pSum(b) {
  const t = T(), r = Calc.summary(b, S.term, t, S.thr);
  return sheet(b, 'تجميع الدرجات', [{ t: `متوسط ${t.name}`, n: 4 }, { t: 'الاختبارات', n: 2 }, { t: '', n: 1 }],
    [...ACT, 'المجموع', 'الاختبار الأول', 'الاختبار الثاني', 'الإجمالي'], [...S.max.map(v => ({ v })), { v: m40(), t: 1, e: 1 }, { v: S.xmax }, { v: S.xmax, e: 1 }, { v: m40() + 2 * S.xmax, t: 1, e: 1 }],
    r.rows.map(o => ({ n: o.s.n, v: [...o.avg, o.total, ...o.x, o.all] })), 38, 'عدد الأسابيع: ' + SHORT.map((a, k) => `${a} ${r.inc[k].length}`).join('، '));
}
/* الاختيار: all الترم كله، sum التجميع، ورقم = شهر */
const picked = b => { const v = $('#pW').value; return v === 'all' ? [...months().map(m => pMonth(b, m)), pSum(b)] : v === 'sum' ? [pSum(b)] : [pMonth(b, months()[v])]; };
function fname(b) { const v = $('#pW').value; return `${v === 'sum' ? 'تجميع' : 'كشوف'} ${label(b)} - ${v === 'all' || v === 'sum' ? T().name : months()[v].m}`.replace(/[\\/:*?"<>|]/g, '-'); }
on('#pP', 'click', () => { $('#print').innerHTML = picked(B()).map(page).join(''); const t = document.title; document.title = fname(B()); setTimeout(() => { window.print(); document.title = t; }, 60); });

/* ---------- حفظ PDF ---------- */
let files = [], busy = false; // [{name, url}]
function clearFiles() { files.forEach(f => URL.revokeObjectURL(f.url)); files = []; $('#pF').classList.add('hide'); }
const saveFile = f => { const a = document.createElement('a'); a.href = f.url; a.download = f.name; a.click(); };
async function toPdf(books) {
  if (busy) return; busy = true; clearFiles(); const btns = ['#pD', '#pAll', '#pW'].map($); btns.forEach(x => x.disabled = true);
  try {
    for (const [i, b] of books.entries()) {
      toast(books.length > 1 ? `بيجهّز ${i + 1} من ${books.length}…` : 'بيجهّز الملف…'); await new Promise(r => setTimeout(r, 30));
      let name = fname(b); if (files.some(f => f.name === name + '.pdf')) name += ` (${i + 1})`;
      files.push({ name: name + '.pdf', url: URL.createObjectURL(await Pdf.make(picked(b), name)) });
    }
    // المتصفح بيسأل مرة لما ينزل أكتر من ملف ورا بعض، فالملفات كمان بتظهر في قايمة وكل واحد له زرار
    $('#pF').innerHTML = `<p><b>${files.length === 1 ? 'الملف نزل في «التنزيلات»' : 'الملفات بتنزل في «التنزيلات»'}</b></p><p class="mute">${files.length === 1 ? 'لو ما نزلش، دوس عليه هنا:' : 'لو المتصفح سأل عن تنزيل أكتر من ملف، دوس «سماح». ولو فيه ملف ما نزلش، دوس عليه هنا:'}</p>` + files.map((f, i) => `<p><button class="btn" data-file="${i}">${esc(f.name)}</button></p>`).join('');
    $('#pF').classList.remove('hide');
    for (const f of files) { saveFile(f); await new Promise(r => setTimeout(r, 400)); }
    toast(files.length === 1 ? 'اتحفظ الملف ✓' : `${files.length} ملفات جاهزة ✓`);
  } catch (e) { console.error(e); toast('الملف ما اتعملش. جرّب تاني، أو استعمل زرار الطباعة'); }
  busy = false; btns.forEach(x => x.disabled = false);
}
on('#pD', 'click', () => toPdf([B()]));
on('#pAll', 'click', () => toPdf(S.books));
on('#pF', 'click', e => { const b = hit(e, 'data-file'); if (b) saveFile(files[b.dataset.file]); });
on('#pW', 'change', clearFiles);

week = curWeek(); render();
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => toast('فيه تحديث للتطبيق ✓ اقفله وافتحه'), { once: true });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js');
