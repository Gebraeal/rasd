/**
 * رصد أعمال السنة – التزامن مع Google Sheet
 * الكود ده بيتحط في Google Sheet (الإضافات ← Apps Script) وبيتنشر كـ "تطبيق ويب".
 * كل صف = صفحة من بيانات التطبيق (الإعدادات، الطلبة، أو أسبوع):
 *   A المفتاح | B وقت آخر تعديل | C التاريخ | D.. البيانات (مقسومة على خانات)
 * الأحدث بيكسب، زي نسخة Claude بالظبط.
 */
const TOKEN = 'TOKEN_HERE';   // كلمة سر التزامن، ما تغيّرهاش
const SHEET = 'data';
const CH = 40000;           // أقصى حجم للخانة الواحدة

function sh_() {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
}
function readAll_(s) {
  const n = s.getLastRow(); if (!n) return {};
  const w = Math.max(4, s.getLastColumn());
  const v = s.getRange(1, 1, n, w).getValues(); const o = {};
  v.forEach((r, i) => {
    if (!r[0]) return;
    o[r[0]] = { row: i + 1, t: +r[1] || 0, json: r.slice(3).filter(String).map(x => String(x).slice(1)).join('') };
  });
  return o;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  if ((e.parameter.token || '') !== TOKEN) return out_({ ok: false, err: 'token' });
  const a = readAll_(sh_()); const docs = {};
  for (const k in a) { try { docs[k] = JSON.parse(a[k].json); } catch (x) {} }
  return out_({ ok: true, docs: docs, now: Date.now() });
}

function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'json' }); }
  if (!b || b.token !== TOKEN) return out_({ ok: false, err: 'token' });
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const s = sh_(); const a = readAll_(s); const res = {};
    for (const d of (b.docs || [])) {
      const k = String(d.key || ''), o = d.obj; if (!k || !o) continue;
      const t = +o._t || 0, cur = a[k];
      if (cur && cur.t > t) { res[k] = 'older'; continue; }
      const js = JSON.stringify(o), parts = [];
      for (let i = 0; i < js.length; i += CH) parts.push('~' + js.slice(i, i + CH));   // ~ عشان الشيت ما يفهمهاش معادلة
      const row = [k, t, new Date()].concat(parts);
      const r = cur ? cur.row : s.getLastRow() + 1;
      if (cur) s.getRange(r, 1, 1, Math.max(s.getLastColumn(), row.length)).clearContent();
      s.getRange(r, 4, 1, parts.length).setNumberFormat('@');
      s.getRange(r, 1, 1, row.length).setValues([row]);
      a[k] = { row: r, t: t };
      res[k] = 'ok';
    }
    return out_({ ok: true, res: res });
  } finally { lock.releaseLock(); }
}
