/* رصد أعمال السنة – ملف إكسل بنفس الكشوف.
   بيقرا الصفحة المرسومة (نفس اللي في المعاينة والـPDF) ويحوّلها لورقة إكسل: نفس المقاسات والحدود والألوان،
   وبأسماء خطوط الإكسل الحقيقية (لازم تكون متثبتة على الجهاز اللي بيطبع). من غير أي مكتبات. */
(function () {
  'use strict';
  var FONT = { XH: ['PT Bold Heading'], XA: ['Arial'], XB: ['Arial Black'], XR: ['AF_Aseer'] };
  var EMU = 9525;                                            // بكسل واحد (96dpi)
  var CW = 1.035;                                            // Excel بيطبع الأعمدة أعرض من الشاشة بالنسبة دي (متقاسة على Excel 16)
  var enc = new TextEncoder();
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hex(c) { var m = (c || '').match(/[\d.]+/g) || [0, 0, 0]; if (m.length > 3 && +m[3] === 0) return null; return m.slice(0, 3).map(function (v) { return Math.round(+v).toString(16).padStart(2, '0'); }).join('').toUpperCase(); }
  function col(i) { var s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }

  /* ---------- zip (تخزين من غير ضغط) ---------- */
  var T = null;
  function crc(b) { if (!T) { T = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c; } } var r = -1; for (var i = 0; i < b.length; i++) r = T[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0; }
  function zip(files) {
    var parts = [], cd = [], off = 0;
    files.forEach(function (f) {
      var nm = enc.encode(f[0]), d = typeof f[1] === 'string' ? enc.encode(f[1]) : f[1], h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), k = crc(d);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 0x21, true); h.setUint32(14, k, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 0x21, true); c.setUint32(16, k, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      parts.push(h.buffer, nm, d); cd.push(c.buffer, nm); off += 30 + nm.length + d.length;
    });
    var cl = 0; cd.forEach(function (x) { cl += x.byteLength; });
    var e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cl, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [e.buffer]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---------- التنسيقات ---------- */
  function Styles() {
    var fonts = ['<font><sz val="11"/><name val="Arial"/><family val="2"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], bords = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    function idx(a, x) { var i = a.indexOf(x); return i < 0 ? a.push(x) - 1 : i; }
    this.get = function (o) {
      var f = idx(fonts, '<font>' + (o.b ? '<b/>' : '') + '<sz val="' + o.sz + '"/><color rgb="FF' + (o.color || '000000') + '"/><name val="' + o.name + '"/><family val="2"/></font>');
      var l = o.fill ? idx(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FF' + o.fill + '"/><bgColor indexed="64"/></patternFill></fill>') : 0;
      var e = function (n, s) { return s ? '<' + n + ' style="' + s + '"><color rgb="FF000000"/></' + n + '>' : '<' + n + '/>'; }, B = o.bd || {};
      var b = idx(bords, '<border>' + e('left', B.l) + e('right', B.r) + e('top', B.t) + e('bottom', B.b) + '<diagonal/></border>');
      return idx(xfs, '<xf numFmtId="0" fontId="' + f + '" fillId="' + l + '" borderId="' + b + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' + (o.h || 'center') + '" vertical="center"' + (o.rot ? ' textRotation="90"' : '') + (o.shrink ? ' shrinkToFit="1"' : '') + ' ' + (o.ind ? 'indent="1" ' : '') + 'readingOrder="2"/></xf>');
    };
    this.xml = function () {
      var w = function (n, a) { return '<' + n + ' count="' + a.length + '">' + a.join('') + '</' + n + '>'; };
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + w('fonts', fonts) + w('fills', fills) + w('borders', bords) + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' + w('cellXfs', xfs) + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    };
  }
  function fontOf(el) {
    var cs = getComputedStyle(el), k = cs.fontFamily.slice(0, 2), sz = Math.round(parseFloat(cs.fontSize) * .75 * 2) / 2;
    return { name: (FONT[k] || ['Arial'])[0], sz: sz, b: k === 'XA' || k === 'XB' || +cs.fontWeight >= 600, color: hex(cs.color) };
  }

  /* ---------- كلام فوق الخلايا (مربع نص شفاف) ---------- */
  function box(id, t, f, vert, from, to) {
    var a = function (n, p) { return '<xdr:' + n + '><xdr:col>' + p[0] + '</xdr:col><xdr:colOff>' + p[1] + '</xdr:colOff><xdr:row>' + p[2] + '</xdr:row><xdr:rowOff>' + p[3] + '</xdr:rowOff></xdr:' + n + '>'; };
    return '<xdr:twoCellAnchor>' + a('from', from) + a('to', to) + '<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="' + id + '" name="T' + id + '"/><xdr:cNvSpPr txBox="1"/></xdr:nvSpPr><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></xdr:spPr><xdr:txBody><a:bodyPr' + (vert ? ' vert="vert270"' : '') + ' wrap="' + (vert ? 'square' : 'none') + '" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="ctr" rtl="1"/><a:r><a:rPr lang="ar-EG" sz="' + Math.round(f.sz * 100) + '" b="' + (f.b ? 1 : 0) + '"><a:solidFill><a:srgbClr val="' + (f.color || '000000') + '"/></a:solidFill><a:latin typeface="' + f.name + '"/><a:cs typeface="' + f.name + '"/></a:rPr><a:t>' + esc(t) + '</a:t></a:r></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:twoCellAnchor>';
  }
  var DR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  function sheetXml(o) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"' + (o.rtl ? ' rightToLeft="1"' : '') + ' workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="14.25"/><cols>' +
      o.cols.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (w / 8 / CW).toFixed(4) + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + o.rows + '</sheetData>' +
      (o.merges.length ? '<mergeCells count="' + o.merges.length + '">' + o.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
      '<printOptions horizontalCentered="1"/><pageMargins left="' + o.mx + '" right="' + o.mx + '" top="' + o.mt + '" bottom="0" header="0" footer="0"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"' + '/>' + (o.draw ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
  }

  /* ---------- كشف (جدول) ---------- */
  function tableSheet(pg, st) {
    var tb = pg.querySelector('table'), g = [], merges = [], R0 = 3, rowsH = [], cols = [], P = pg.getBoundingClientRect();
    var trs = Array.prototype.slice.call(tb.rows), nh = tb.tHead.rows.length;
    // شبكة الخلايا مع الدمج
    trs.forEach(function (tr, r) { var c = 0; g[r] = g[r] || []; Array.prototype.forEach.call(tr.cells, function (td) { while (g[r][c]) c++; for (var i = 0; i < td.rowSpan; i++) for (var j = 0; j < td.colSpan; j++) { g[r + i] = g[r + i] || []; g[r + i][c + j] = { td: td, r: r, c: c, i: i, j: j }; } if (td.rowSpan * td.colSpan > 1) merges.push(col(c) + (R0 + r + 1) + ':' + col(c + td.colSpan - 1) + (R0 + r + td.rowSpan)); c += td.colSpan; }); });
    var body = trs[nh], n = body.cells.length;
    var ed = Array.prototype.map.call(body.cells, function (td) { return td.getBoundingClientRect(); });
    var right = tb.getBoundingClientRect().right, acc = 0; ed.forEach(function (r) { var e = Math.round(right - r.left); cols.push(e - acc); acc = e; });
    // فواصل المجموعات
    var edge = {}; edge[0] = 1; var k = 0; tb.querySelectorAll('colgroup').forEach(function (cg) { k += cg.querySelectorAll('col').length; edge[k] = 1; });
    trs.forEach(function (tr) { rowsH.push(tr.getBoundingClientRect().height); });
    var out = '', row = function (i, h, cells) { out += '<row r="' + i + '" ht="' + (h * .75).toFixed(2) + '" customHeight="1">' + cells + '</row>'; };
    var cell = function (r, c, t, s, num) { return '<c r="' + col(c) + r + '" s="' + s + '"' + (t === '' || t == null ? '/>' : num ? '><v>' + t + '</v></c>' : ' t="inlineStr"><is><t xml:space="preserve">' + esc(t) + '</t></is></c>'); };
    var ph = pg.querySelector('.ph'), pt = pg.querySelector('.pt'), a = (ph.children[0].innerText || '').split('\n'), hp = ph.getBoundingClientRect().height / 2;
    var fa = fontOf(ph.children[0]), fb = fontOf(ph.children[1]); fa.h = 'right'; fb.h = 'left';
    // كل كلام برّه الجدول في خلايا مدموجة بعرضه، عشان ما يخرجش برّه منطقة الطباعة
    var half = Math.ceil(n / 2), span = function (r, c0, c1) { merges.push(col(c0) + r + ':' + col(c1) + r); };
    row(1, hp, cell(1, 0, a[0], st.get(fa)) + cell(1, half, ph.children[1].textContent, st.get(fb))); span(1, 0, half - 1); span(1, half, n - 1);
    row(2, hp, cell(2, 0, a[1] || '', st.get(fa))); span(2, 0, n - 1);
    var ft = fontOf(pt), s3 = st.get(ft), l = ''; for (var i = 0; i < n; i++) l += cell(3, i, i ? '' : pt.textContent, s3); merges.push('A3:' + col(n - 1) + '3');
    row(3, tb.getBoundingClientRect().top - pt.getBoundingClientRect().top, l);
    var shapes = '', id = 2, last = trs.length - 1;
    trs.forEach(function (tr, r) {
      var x = '';
      for (var c = 0; c < n; c++) {
        var q = g[r][c]; if (!q) continue; var td = q.td, first = !q.i && !q.j, th = td.tagName === 'TH', v = td.querySelector('.v'), o = td.querySelector('.vo'), f = fontOf(v || td), bg = hex(getComputedStyle(td).backgroundColor);
        f.fill = bg && bg !== 'FFFFFF' ? bg : null; f.rot = !!v; f.shrink = !v; if (td.classList.contains('nm')) { f.h = 'right'; f.ind = 1; }
        // اتجاه الحدود في XML بتاع الورقة العربي: left = بداية العمود (يمين الشاشة)
        f.bd = { l: edge[c] ? 'thick' : 'thin', r: edge[c + 1] ? 'thick' : 'thin', t: th || r === nh ? 'thick' : 'thin', b: th || r === last ? 'thick' : 'thin' };
        if (td.colSpan > 1) { if (q.j) f.bd.l = null; if (q.j < td.colSpan - 1) f.bd.r = null; } if (td.rowSpan > 1) { if (q.i) f.bd.t = null; if (q.i < td.rowSpan - 1) f.bd.b = null; }
        var t = first && !o ? td.textContent.trim() : '', num = /^\d+$/.test(t);
        x += cell(R0 + r + 1, c, t, st.get(f), num);
        if (o) shapes += box(id++, o.textContent, fontOf(o.firstElementChild || o), true, [c, 0, R0 + r, 0], [c + 1, 0, R0 + last + 1, 0]);
      }
      row(R0 + r + 1, rowsH[r], x);
    });
    var rr = R0 + last + 2; pg.querySelectorAll('.pf').forEach(function (p) { var f = fontOf(p); f.h = 'right'; row(rr, p.getBoundingClientRect().height + 5, cell(rr, 0, p.textContent, st.get(f))); span(rr, 0, n - 1); rr++; });
    return { xml: sheetXml({ rtl: true, cols: cols, rows: out, merges: merges, mx: .2, mt: .1, draw: !!shapes }), area: '$A$1:$' + col(n - 1) + '$' + (rr - 1), draw: shapes ? DR + shapes + '</xdr:wsDr>' : null };
  }
  /* ---------- الغلاف والمحضر: صورة الصفحة + الكلام بخط حقيقي ---------- */
  function coverSheet(pg, jpg, st) {
    var H = [375, 375, 373], P = pg.getBoundingClientRect(), id = 3, sh = '';
    var at = function (x, y) { var r = 0; while (r < 2 && y >= H[r]) y -= H[r++]; return [0, Math.round(x * EMU), r, Math.round(y * EMU)]; };
    pg.querySelectorAll('.cvt').forEach(function (e) { if (!e.textContent.trim()) return; var r = e.getBoundingClientRect(), f = fontOf(e), y = r.top - P.top - 8; sh += box(id++, e.textContent, f, false, at(r.left - P.left, y), at(r.right - P.left, y + r.height + 16)); });
    var pic = '<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="' + 794 * EMU + '" cy="' + 1122 * EMU + '"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="page"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>';
    return { xml: sheetXml({ cols: [795], rows: H.map(function (h, i) { return '<row r="' + (i + 1) + '" ht="' + h * .75 + '" customHeight="1"/>'; }).join(''), merges: [], mx: 0, mt: 0, draw: true }), area: '$A$1:$A$3', draw: DR + pic + sh + '</xdr:wsDr>', jpg: jpg };
  }

  /* pages: [{name, el, jpg}] بترجع Blob */
  window.rasdXlsx = function (prn) {                         // prn: إعدادات الطابعة المحفوظة جوه ملف الإكسل الأصلي (اختياري)
    var st = new Styles(), S = [];
    return {
      add: function (name, el, jpg) { var s = jpg ? coverSheet(el, jpg, st) : tableSheet(el, st); if (prn) s.xml = s.xml.replace('fitToHeight="1"/>', 'fitToHeight="1" r:id="rId2"/>'); s.name = name.replace(/[\\\/?*\[\]:]/g, '-').slice(0, 31); S.push(s); },
      blob: function () {
        var R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
        var rel = function (i, t, x) { return '<Relationship Id="rId' + i + '" Type="' + R + '/' + t + '" Target="' + x + '"/>'; }, F = [], ct = '';
        S.forEach(function (s, i) {
          i++; F.push(['xl/worksheets/sheet' + i + '.xml', s.xml]); ct += '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
          if (s.draw || prn) F.push(['xl/worksheets/_rels/sheet' + i + '.xml.rels', PR + (s.draw ? rel(1, 'drawing', '../drawings/drawing' + i + '.xml') : '') + (prn ? rel(2, 'printerSettings', '../printerSettings/printerSettings' + i + '.bin') : '') + '</Relationships>']);
          if (prn) F.push(['xl/printerSettings/printerSettings' + i + '.bin', prn]);
          if (s.draw) { F.push(['xl/drawings/drawing' + i + '.xml', s.draw]); ct += '<Override PartName="/xl/drawings/drawing' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>'; }
          if (s.jpg) F.push(['xl/drawings/_rels/drawing' + i + '.xml.rels', PR + rel(1, 'image', '../media/page' + i + '.jpg') + '</Relationships>'], ['xl/media/page' + i + '.jpg', s.jpg]);
        });
        var n = S.length;
        return zip([['[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="bin" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.printerSettings"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ct + '</Types>'],
          ['_rels/.rels', PR + rel(1, 'officeDocument', 'xl/workbook.xml') + '</Relationships>'],
          ['xl/workbook.xml', H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' + S.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><definedNames>' + S.map(function (s, i) { return '<definedName name="_xlnm.Print_Area" localSheetId="' + i + '">' + esc("'" + s.name.replace(/'/g, "''") + "'!" + s.area) + '</definedName>'; }).join('') + '</definedNames></workbook>'],
          ['xl/_rels/workbook.xml.rels', PR + S.map(function (s, i) { return rel(i + 1, 'worksheet', 'worksheets/sheet' + (i + 1) + '.xml'); }).join('') + rel(n + 1, 'styles', 'styles.xml') + '</Relationships>'],
          ['xl/styles.xml', st.xml()]].concat(F));
      }
    };
  };
})();
