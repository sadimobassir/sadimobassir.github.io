// Certificate stack: drag or flick the top one away, or use the buttons.
(() => {
  const deck = document.querySelector('.deck'), box = document.querySelector('.award'), name = box.querySelector('strong'), text = box.querySelector('span');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, items = [...document.querySelectorAll('#results li')];
  let order = [...deck.querySelectorAll('.card')], hold = null, dragged = false;
  const lean = order.map((_, i) => ((i * 37) % 13 - 6) * .9); order.forEach((c, i) => c.dataset.lean = lean[i]);
  const put = (c, x, y, r, s) => c.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
  function lay() {
    order.forEach((c, i) => {
      put(c, i ? c.dataset.lean * 3 : 0, i * 5, i ? +c.dataset.lean : 0, 1 - Math.min(i, 5) * .03);
      c.style.zIndex = order.length - i; c.style.opacity = i > 4 ? 0 : 1; c.style.visibility = i > 5 ? 'hidden' : ''; c.tabIndex = i ? -1 : 0; i ? c.setAttribute('aria-hidden', 'true') : c.removeAttribute('aria-hidden');
    });
    const top = order[0]; name.textContent = top.dataset.rank; text.textContent = top.dataset.caption;
    items.forEach(l => l.classList.toggle('on', (l.querySelector('a, span')).textContent === top.dataset.caption));
  }
  let busy = false;
  function next(side = 1) {
    if (busy) return; const c = order[0]; if (still) { order.push(order.shift()); return lay(); }
    busy = true; put(c, side * 560, -30, side * 24, .95); c.style.opacity = 0;
    setTimeout(() => { order.push(order.shift()); busy = false; lay(); }, 230);
  }
  function prev() {
    if (busy) return; const c = order.pop(); order.unshift(c);
    if (!still) { c.classList.add('held'); c.style.visibility = ''; put(c, -560, -30, -24, .95); c.offsetWidth; c.classList.remove('held'); }
    lay();
  }
  deck.addEventListener('pointerdown', ev => { const c = ev.target.closest('.card'); if (ev.button || c !== order[0] || busy) return; hold = { c, x: ev.clientX, y: ev.clientY, t: ev.timeStamp }; dragged = false; });
  addEventListener('pointermove', ev => { if (!hold) return; const dx = ev.clientX - hold.x, dy = ev.clientY - hold.y; if (Math.abs(dx) > 6) { dragged = true; hold.c.classList.add('held'); } if (dragged) put(hold.c, dx, dy * .4, dx * .05, 1.02); });
  const drop = ev => { if (!hold) return; const { c, x, t } = hold, dx = ev.clientX - x, fast = Math.abs(dx) / Math.max(1, ev.timeStamp - t) > .5; hold = null; c.classList.remove('held'); if (!dragged) return; ev.type === 'pointerup' && (Math.abs(dx) > 100 || fast && Math.abs(dx) > 30) ? next(Math.sign(dx)) : lay(); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  deck.addEventListener('dragstart', ev => ev.preventDefault());
  deck.addEventListener('click', ev => { if (dragged) { ev.preventDefault(); ev.stopImmediatePropagation(); dragged = false; } }, true);
  box.hidden = false; box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => +b.dataset.step > 0 ? next() : prev()));
  document.getElementById('open').addEventListener('click', () => order[0].click());
  lay();

  // Result filter
  const bar = document.getElementById('kinds'); bar.hidden = false;
  bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; bar.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); const go = () => items.forEach(l => l.hidden = !!b.dataset.f && l.dataset.k !== b.dataset.f); document.startViewTransition && !still ? document.startViewTransition(go) : go(); });
  // Going to a certificate must not land on one hidden by the search box
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'), q = document.getElementById('q'); if (a && q?.value) { q.value = ''; q.dispatchEvent(new Event('input')); } }, true);
})();
