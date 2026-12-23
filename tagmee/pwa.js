/* تطبيق التجميع ما بيستعملش الملف ده. ده للأجهزة اللي عليها «رصد» قديم بس:
   الـservice worker القديم بتاعه بيرجّع صفحة رصد لأي رابط تحت /rasd/، وأول حاجة الصفحة دي بتطلبها هنا هي pwa.js.
   فبنوقف صفحة رصد قبل ما تشتغل، ونثبّت الـservice worker بتاع التجميع، ونفتح التطبيق الصح.
   بيانات رصد ودرجاته ما بتتلمسش. الملف لازم يفضل باسمه ومكانه. */
(function () {
  window.stop();
  document.documentElement.innerHTML = '<body style="margin:0;display:grid;place-items:center;min-height:100vh;font:600 18px Tahoma,Arial,sans-serif;text-align:center;color:#0b5563">بيفتح تجميع أعمال السنة…</body>';
  var KEY = 'tagmee:open', tried = false;
  try { tried = !!sessionStorage.getItem(KEY); sessionStorage.setItem(KEY, '1'); } catch (e) { tried = true; }
  function activated(reg) {
    return new Promise(function (ok, no) {
      var w = reg.installing || reg.waiting || reg.active;
      if (w.state === 'activated') return ok();
      w.addEventListener('statechange', function () { if (w.state === 'activated') ok(); else if (w.state === 'redundant') no(); });
    });
  }
  function timeout(ms) { return new Promise(function (ok, no) { setTimeout(no, ms); }); }
  // لو التثبيت ما نفعش: الصفحة الصح من النت مباشرة
  function direct() {
    return fetch('./?direct=1', { cache: 'reload' }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (h) { // document.write ما بيشتغلش بعد window.stop
        var d = document.adoptNode(new DOMParser().parseFromString(h, 'text/html').documentElement);
        document.documentElement.replaceWith(d);
        d.querySelectorAll('script').forEach(function (old) { var n = document.createElement('script'); n.async = false; n.src = old.src; old.replaceWith(n); });
      });
  }
  (tried ? Promise.reject() : Promise.race([navigator.serviceWorker.register('sw.js', { scope: './' }).then(activated), timeout(20000)]))
    .then(function () { location.replace(location.pathname); })
    .catch(direct)
    .catch(function () { try { sessionStorage.removeItem(KEY); } catch (e) { /* مش مهم */ } document.body.textContent = 'افتح النت مرة واحدة وجرّب تاني'; });
})();
