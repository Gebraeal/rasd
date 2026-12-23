/* قراية ملف الإكسل بره الصفحة: لو الملف تالف أو تقيل ما يوقفش التطبيق. الملف ما بيتبعتش لأي مكان */
importScripts('xlsx.core.min.js');
/* csv أو «xls» اللي هو في الأصل صفحة ويب (مواقع الوزارة بتطلّعه كده): لازم الترميز يتظبط قبل القراية */
function text(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1256').decode(b); }
}
onmessage = e => {
  try {
    const b = new Uint8Array(e.data), bin = (b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0xd0 && b[1] === 0xcf);
    const wb = XLSX.read(bin ? b : text(b), { type: bin ? 'array' : 'string', cellFormula: false, cellHTML: false, sheetRows: 3000 });
    postMessage({ sheets: wb.SheetNames.map(name => ({ name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' }) })) });
  } catch (x) { postMessage({ error: /password/i.test(String(x && x.message)) ? 'lock' : 'bad' }); }
};
