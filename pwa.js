// Registers the service worker; on the home page adds the "install" + "download everything for offline" panel.
(function () {
  const root = document.currentScript.src.replace(/pwa\.js.*$/, '');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register(root + 'sw.js', {scope: root});
  if (!document.body.hasAttribute('data-home')) return;

  const box = document.createElement('div');
  box.id = 'pwa-box';
  box.innerHTML = `
  <style>
  #pwa-box{max-width:980px;margin:14px auto 0;padding:12px 16px;background:#fff;border:1px solid #d0d5dd;border-radius:12px;font-size:14.5px;line-height:1.7}
  #pwa-box button{font:inherit;padding:7px 14px;border-radius:8px;border:0;background:#1d2433;color:#fff;cursor:pointer;margin:4px 0 4px 8px}
  #pwa-box button[disabled]{opacity:.5}
  #pwa-box .bar{height:8px;background:#eef2ff;border-radius:99px;overflow:hidden;margin:6px 0}
  #pwa-box .bar i{display:block;height:100%;width:0;background:#16a34a;transition:width .2s}
  #pwa-box .hint{color:#667085;font-size:13px}
  </style>
  <b>📱 استخدمه كتطبيق وبدون نت</b>
  <div>
    <button id="pwa-install" hidden>➕ ثبّت التطبيق</button>
    <button id="pwa-dl">⬇ حمّل كل شي للاستخدام بدون نت</button>
  </div>
  <div class="bar"><i></i></div>
  <div id="pwa-st" class="hint">…</div>
  <div id="pwa-ios" class="hint" hidden>آيفون/آيباد: افتح الرابط من Safari ← زر المشاركة ⎋ ← «Add to Home Screen».</div>`;
  const anchor = document.querySelector('header');
  anchor ? anchor.after(box) : document.body.prepend(box);

  const st = box.querySelector('#pwa-st'), bar = box.querySelector('.bar i'), dl = box.querySelector('#pwa-dl');
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !standalone) box.querySelector('#pwa-ios').hidden = false;

  let deferred;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; box.querySelector('#pwa-install').hidden = false; });
  box.querySelector('#pwa-install').onclick = async () => { if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; box.querySelector('#pwa-install').hidden = true; } };

  const mb = b => (b / 1048576).toFixed(0) + ' MB';
  let list;
  async function status() {
    list = list || await (await fetch(root + 'files.json', {cache: 'no-store'})).json();
    const media = await caches.open('media-v1');
    let have = 0, bytes = 0;
    for (const f of list.media) if (await media.match(new URL(root + f.p).href)) { have++; bytes += f.s; }
    const total = list.media.reduce((a, f) => a + f.s, 0);
    bar.style.width = (100 * bytes / total) + '%';
    st.textContent = have === list.media.length
      ? `✅ كل شي محمّل (${mb(total)}). يشتغل بدون نت.`
      : `محمّل ${mb(bytes)} من ${mb(total)} (الصور + التسجيلات). الصفحات تتحمّل تلقائياً.`;
    return have === list.media.length;
  }
  dl.onclick = async () => {
    dl.disabled = true;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    const media = await caches.open('media-v1');
    const shell = await caches.keys();
    let done = 0, bytes = 0, fail = 0;
    const total = list.media.reduce((a, f) => a + f.s, 0);
    const queue = list.media.slice();
    async function worker() {
      while (queue.length) {
        const f = queue.shift(), u = new URL(root + f.p).href;
        if (!(await media.match(u))) {
          try { const r = await fetch(u, {cache: 'no-store'}); if (r.ok) await media.put(u, r); else fail++; }
          catch (_) { fail++; }
        }
        done++; bytes += f.s;
        bar.style.width = (100 * bytes / total) + '%';
        st.textContent = `جاري التحميل… ${done}/${list.media.length} (${mb(bytes)} من ${mb(total)})`;
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    // make sure every page is cached too
    const s = await caches.open((shell.find(k => k.startsWith('shell-'))) || 'shell-tmp');
    for (const p of list.shell) { try { if (!(await s.match(new URL(root + p).href))) await s.add(root + p); } catch (_) {} }
    dl.disabled = false;
    if (fail) st.textContent = `⚠ ${fail} ملف ما تحمّل (تأكد من النت واضغط الزر مرة ثانية).`;
    else status();
  };
  status().catch(() => { st.textContent = 'افتح الرابط وأنت متصل بالنت مرة وحدة عشان يتحمّل.'; });
})();
