/* =====================================================================
   رصد أعمال السنة – طبقة النسخة المستقلة (offline)
   الملف ده بيتحمّل قبل كود التطبيق، وبيوفّر نفس الأدوات اللي التطبيق
   بيستخدمها جوه Claude (window.claude.use) بس من غير Claude:
     - db        : الحفظ والتزامن مع Google Sheet (يشتغل من غير نت ويتزامن لما يرجع)
     - user      : رقم ثابت للمستخدم
     - downloads : تنزيل ملفات PDF والنسخ الاحتياطية
     - dictation : الإملاء المستمر بالصوت على الكمبيوتر (Chrome)
   كود التطبيق نفسه (index.html) ما اتغيّرش، فأي تطوير بيتعمل فيه مرة واحدة.
   ===================================================================== */
(function () {
  'use strict';
  var LS = 'rasd1:';            // نفس مفتاح التطبيق
  var CONF = 'rasdSync';        // {url, token}
  var OUT = 'rasdOutbox';       // مفاتيح لسه ما اتبعتتش
  var LAST = 'rasdLastSync';    // آخر تزامن ناجح

  /* ---------- إعداد التزامن من الرابط: #sync=<url>~<token> ---------- */
  try {
    var m = location.hash.match(/sync=([^&]+)/);
    if (m) {
      var v = decodeURIComponent(m[1]), i = v.lastIndexOf('~');
      if (i > 0 && /^https:\/\/script\.google\.com\//.test(v)) {
        localStorage.setItem(CONF, JSON.stringify({ url: v.slice(0, i), token: v.slice(i + 1) }));
      }
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) {}

  function conf() { try { return JSON.parse(localStorage.getItem(CONF) || 'null'); } catch (e) { return null; } }
  function outbox() { try { return JSON.parse(localStorage.getItem(OUT) || '[]'); } catch (e) { return []; } }
  function setOutbox(a) { try { localStorage.setItem(OUT, JSON.stringify(a)); } catch (e) {} }
  function localDoc(k) { try { return JSON.parse(localStorage.getItem(LS + k)); } catch (e) { return null; } }
  function localKeys() { try { return Object.keys(localStorage).filter(function (k) { return k.indexOf(LS) === 0; }).map(function (k) { return k.slice(LS.length); }); } catch (e) { return []; } }

  /* ---------- حالة التزامن في الشريط الأزرق ---------- */
  var state = { online: null, err: '' };
  function label() {
    if (!conf()) return '📱 محفوظ على الجهاز';
    var n = outbox().length;
    if (n) return '📱 محفوظ · ⏳ هيتزامن لما النت يرجع';
    if (state.online === false) return '📱 محفوظ · من غير نت';
    if (state.online === true) return '✓ محفوظ ومتزامن';
    return 'جاري التزامن…';
  }
  var guard = false;
  function paint() {
    var el = document.getElementById('sync'); if (!el) return;
    var t = label(); if (el.textContent !== t) { guard = true; el.textContent = t; guard = false; }
  }
  function watchLabel() {
    var el = document.getElementById('sync'); if (!el) return;
    el.style.cursor = 'pointer'; el.title = 'التزامن';
    el.addEventListener('click', openPanel);
    new MutationObserver(function () { if (!guard) setTimeout(paint, 0); }).observe(el, { childList: true, characterData: true, subtree: true });
    paint();
  }

  /* ---------- الاتصال بالـ Google Sheet ---------- */
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, r) { setTimeout(function () { r(new Error('timeout')); }, ms); })]); }
  function apiGet() {
    var c = conf();
    return withTimeout(fetch(c.url + (c.url.indexOf('?') < 0 ? '?' : '&') + 'token=' + encodeURIComponent(c.token) + '&_=' + Date.now(), { cache: 'no-store', redirect: 'follow' }), 20000)
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error((j && j.err) || 'bad'); return j.docs || {}; });
  }
  function apiPost(docs) {
    var c = conf();
    return withTimeout(fetch(c.url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: c.token, docs: docs }) }), 30000)
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error((j && j.err) || 'bad'); return j; });
  }

  var flushing = false, flushT = null, again = false;
  function schedule(ms) { clearTimeout(flushT); flushT = setTimeout(flushOut, ms == null ? 1500 : ms); }
  function flushOut() {
    if (!conf()) return Promise.resolve();
    if (flushing) { again = true; return Promise.resolve(); }
    var keys = outbox(); if (!keys.length) { paint(); return Promise.resolve(); }
    var docs = keys.map(function (k) { return { key: k, obj: localDoc(k) }; }).filter(function (d) { return d.obj; });
    var sent = {}; docs.forEach(function (d) { sent[d.key] = d.obj._t; });
    flushing = true; again = false;
    return apiPost(docs).then(function () {
      state.online = true; state.err = '';
      try { localStorage.setItem(LAST, new Date().toISOString()); } catch (e) {}
      // نشيل اللي اتبعت ولسه ما اتعدّلش بعد الإرسال
      setOutbox(outbox().filter(function (k) { if (!(k in sent)) return true; var cur = localDoc(k); return !!(cur && cur._t !== sent[k]); }));
    }).catch(function (e) {
      state.online = false; state.err = String(e && e.message || e);
      schedule(30000);
    }).then(function () {
      flushing = false; paint();
      if (again || (state.online && outbox().length)) schedule(500);
    });
  }
  window.addEventListener('online', function () { schedule(300); });
  window.addEventListener('offline', function () { state.online = false; paint(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(300); });
  setInterval(function () { if (outbox().length) flushOut(); }, 60000);

  function snapOf(objs, fromCache) {
    return { docs: objs.map(function (o) { return { data: function () { return o; } }; }), metadata: { fromCache: fromCache } };
  }
  var db = {
    doc: function (path) {
      var key = path.split('/').pop();
      return {
        set: function () {
          // التطبيق حفظ الدرجة على الجهاز قبل ما ينادي هنا، فهنا بس بنحطها في طابور الإرسال
          var a = outbox(); if (a.indexOf(key) < 0) { a.push(key); setOutbox(a); }
          paint(); schedule();
          return Promise.resolve();
        }
      };
    },
    collection: function () {
      return {
        get: function () {
          var local = function () { return snapOf(localKeys().map(localDoc).filter(Boolean), true); };
          if (navigator.onLine === false) { state.online = false; paint(); return Promise.resolve(local()); }
          var fresh = localKeys().length === 0;
          return apiGet().then(function (docs) {
            state.online = true; paint();
            // جهاز جديد: أول ما الدرجات تنزل نفتح التطبيق من جديد عشان يفتح على شاشة الرصد
            if (fresh && Object.keys(docs).length) setTimeout(function () { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('rasdpos:') === 0) localStorage.removeItem(k); }); } catch (e) {} location.reload(); }, 400);
            var objs = Object.keys(docs).map(function (k) { var o = docs[k]; if (o && !o._k) o._k = k; return o; });
            if (outbox().length) schedule(300);
            return snapOf(objs, false);
          }).catch(function (e) {
            state.online = false; state.err = String(e && e.message || e); paint();
            return local();
          });
        }
      };
    }
  };

  /* ---------- التنزيلات ---------- */
  var downloads = {
    save: function (o) {
      return new Promise(function (res) {
        var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: /\.json$/i.test(o.filename) ? 'application/json' : 'application/octet-stream' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = url; a.download = o.filename; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        res();
      });
    }
  };

  /* ---------- الإملاء المستمر (كمبيوتر بس) ---------- */
  function makeDictation() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    if (!SR || mobile) return null;   // على الموبايل: مايك Gboard زي ما هو
    var rec = null, on = false, want = false, cb = { p: null, f: null, s: null }, started = 0;
    function emit(st, reason) { cb.s && cb.s({ state: st, reason: reason }); }
    function build(lang) {
      var r = new SR(); r.lang = lang || 'ar-EG'; r.continuous = true; r.interimResults = true;
      r.onresult = function (e) {
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var t = e.results[i][0].transcript;
          if (e.results[i].isFinal) { cb.f && cb.f({ text: t }); } else { cb.p && cb.p({ text: t }); }
        }
      };
      r.onend = function () {
        if (want && !document.hidden && Date.now() - started < 3600e3) { try { r.start(); return; } catch (x) {} }
        on = false; emit('idle', document.hidden ? 'hidden' : (want ? 'time_limit' : 'stopped')); want = false;
      };
      r.onerror = function (e) {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; }
      };
      return r;
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden && on) { try { rec.stop(); } catch (x) {} } });
    return {
      active: function () { return on; },
      start: function (opt) {
        return new Promise(function (res, rej) {
          rec = build('ar-EG'); want = true; started = Date.now();
          var ok = false;
          rec.onstart = function () { ok = true; on = true; emit('listening'); res(); };
          var oe = rec.onerror;
          rec.onerror = function (e) { oe(e); if (!ok) { var err = new Error(e.error); err.code = (e.error === 'not-allowed' || e.error === 'service-not-allowed') ? 'not_granted' : 'unavailable'; rej(err); } };
          try { rec.start(); } catch (x) { var er = new Error('busy'); er.code = 'unavailable'; rej(er); }
        });
      },
      stop: function () { want = false; try { rec && rec.stop(); } catch (x) {} return Promise.resolve(); },
      onPartial: function (f) { cb.p = f; }, onFinal: function (f) { cb.f = f; }, onState: function (f) { cb.s = f; }
    };
  }

  /* ---------- window.claude بديل ---------- */
  window.claude = {
    use: function (name) {
      if (name === 'db') return Promise.resolve(conf() ? db : null);
      if (name === 'user') return Promise.resolve({ id: function () { return Promise.resolve('me'); } });
      if (name === 'downloads') return Promise.resolve(downloads);
      if (name === 'dictation') return Promise.resolve(makeDictation());
      return Promise.resolve(null);
    }
  };

  /* ---------- لوحة التزامن (لما تدوس على الكلام اللي في الشريط) ---------- */
  function openPanel() {
    var c = conf(), last = localStorage.getItem(LAST), n = outbox().length;
    var ov = document.createElement('div');
    ov.id = 'syncPanel';
    ov.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl';
    var lastTxt = last ? new Date(last).toLocaleString('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'numeric' }) : 'لسه';
    ov.innerHTML =
      '<div style="background:#fff;color:#000;border-radius:16px;max-width:440px;width:100%;padding:18px;font-weight:600;line-height:1.7">' +
      '<h3 style="margin:0 0 8px">☁ التزامن مع Google Sheet</h3>' +
      (c
        ? '<p style="margin:4px 0">الحالة: <b>' + label() + '</b></p><p style="margin:4px 0">آخر تزامن: ' + lastTxt + '</p>' +
          (n ? '<p style="margin:4px 0;color:#9a5b00">فيه ' + n + ' صفحة مستنية النت عشان تتبعت.</p>' : '') +
          (state.err && state.online === false && navigator.onLine ? '<p style="margin:4px 0;color:#C00000;font-size:13px">آخر محاولة: ' + state.err + '</p>' : '')
        : '<p>التزامن مش متوصّل على الجهاز ده، فالدرجات محفوظة عليه بس.</p>') +
      '<label style="display:block;margin-top:10px;font-size:14px">رابط التزامن (من غير ما تغيّره لو شغال):</label>' +
      '<input id="spUrl" dir="ltr" style="width:100%;padding:8px;border:1.5px solid #b8bfcf;border-radius:10px;font:inherit;font-size:13px" placeholder="https://script.google.com/...~..." value="' + (c ? (c.url + '~' + c.token).replace(/"/g, '&quot;') : '') + '">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">' +
      '<button id="spNow" style="background:#1a46c4;color:#fff;border:0;border-radius:10px;padding:8px 14px;font:inherit">زامن دلوقتي</button>' +
      '<button id="spSave" style="background:#fff;border:1.5px solid #b8bfcf;border-radius:10px;padding:8px 14px;font:inherit">احفظ الرابط</button>' +
      '<button id="spClose" style="background:#fff;border:1.5px solid #b8bfcf;border-radius:10px;padding:8px 14px;font:inherit">قفل</button>' +
      '</div></div>';
    document.body.appendChild(ov);
    var close = function () { ov.remove(); };
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.querySelector('#spClose').onclick = close;
    ov.querySelector('#spNow').onclick = function () {
      if (!conf()) return;
      // نبعت كل حاجة الجهاز ده عنده (الأحدث بيكسب في الشيت) وبعدين نعيد التحميل عشان يسحب الجديد
      var all = localKeys(); var a = outbox(); all.forEach(function (k) { if (a.indexOf(k) < 0) a.push(k); }); setOutbox(a);
      this.textContent = 'بيزامن…';
      flushOut().then(function () { location.reload(); });
    };
    ov.querySelector('#spSave').onclick = function () {
      var v = ov.querySelector('#spUrl').value.trim(), i = v.lastIndexOf('~');
      if (!v) { localStorage.removeItem(CONF); location.reload(); return; }
      if (i < 0 || !/^https:\/\/script\.google\.com\//.test(v)) { alert('الرابط مش مظبوط'); return; }
      localStorage.setItem(CONF, JSON.stringify({ url: v.slice(0, i), token: v.slice(i + 1) }));
      // أول ربط: كل اللي على الجهاز يتبعت
      var a = outbox(); localKeys().forEach(function (k) { if (a.indexOf(k) < 0) a.push(k); }); setOutbox(a);
      location.reload();
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLabel); else watchLabel();

  /* ---------- Service worker: يخلّي التطبيق يفتح من غير نت ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing; if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              var t = document.querySelector('#toast div');
              if (t) { t.textContent = 'فيه تحديث جديد للتطبيق ✓ اقفله وافتحه'; t.className = 'on'; }
            }
          });
        });
      }).catch(function () {});
    });
  }
})();
