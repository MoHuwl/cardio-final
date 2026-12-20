// Step engine: elements with data-in="n" (and optional data-out="m") are visible for n <= step < m.
// Elements with data-on="a,b" get class "on" at those steps. Side list <li> items are the steps.
(function () {
  const items = [...document.querySelectorAll('.side > ol > li')];
  const N = items.length;
  let i = Math.max(0, Math.min(N - 1, parseInt((location.hash.match(/s(\d+)/) || [])[1] || '1', 10) - 1));
  const count = document.querySelector('.count');
  function render() {
    document.querySelectorAll('[data-in]').forEach(e => {
      const a = +e.dataset.in, b = e.dataset.out !== undefined ? +e.dataset.out : 1e9;
      e.classList.toggle('vis', i >= a && i < b);
    });
    document.querySelectorAll('[data-on]').forEach(e =>
      e.classList.toggle('on', e.dataset.on.split(',').map(Number).includes(i)));
    items.forEach((li, k) => li.classList.toggle('cur', k === i));
    if (count) count.textContent = (i + 1) + ' / ' + N;
    const cur = items[i];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    document.dispatchEvent(new CustomEvent('step', {detail: i}));
  }
  const go = k => { i = Math.max(0, Math.min(N - 1, k)); render(); };
  document.querySelector('[data-act=next]')?.addEventListener('click', () => go(i + 1));
  document.querySelector('[data-act=prev]')?.addEventListener('click', () => go(i - 1));
  document.querySelector('[data-act=reset]')?.addEventListener('click', () => go(0));
  items.forEach((li, k) => li.addEventListener('click', () => go(k)));
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,select,textarea')) return;
    if (e.key === 'ArrowLeft' || e.key === ' ') { e.preventDefault(); go(i + 1); }
    if (e.key === 'ArrowRight') go(i - 1);
    if (e.key === 'Home') go(0);
  });
  // Bidi fix: isolate Latin/number runs inside Arabic text so doses read in the right order.
  const RUN = /[A-Za-z0-9][A-Za-z0-9 .,\/×%()≤≥<>+=–\-:₂½→γµ]*[A-Za-z0-9)%½₂]|[A-Za-z0-9]/g;
  document.querySelectorAll('.card, .side .d, .side > ol > li > b').forEach(root => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(t => {
      if (t.parentElement.closest('.en,bdi,h4') || !/[؀-ۿ]/.test(root.textContent)) return;
      const s = t.nodeValue; if (!RUN.test(s)) return; RUN.lastIndex = 0;
      const f = document.createDocumentFragment(); let last = 0, m;
      while ((m = RUN.exec(s))) {
        f.append(s.slice(last, m.index));
        const b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = m[0]; f.append(b);
        last = m.index + m[0].length;
      }
      f.append(s.slice(last)); t.replaceWith(f);
    });
  });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    document.querySelectorAll('svg').forEach(s => s.pauseAnimations && s.pauseAnimations());
  render();
})();
