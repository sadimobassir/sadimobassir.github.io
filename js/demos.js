// Project filter
const bar = document.querySelector('.filters');
bar.hidden = false;
bar.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const apply = () => {
    bar.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b));
    document.querySelectorAll('.project').forEach(p => p.hidden = b.dataset.f && !p.dataset.tag.split(' ').includes(b.dataset.f));
  };
  document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(apply) : apply();
});

// Clicking a small photo swaps it with the large one.
document.querySelectorAll('.media').forEach(m => {
  const main = m.querySelector('.shot.main'); if (!main) return;
  m.querySelectorAll('.strip .shot').forEach(s => s.addEventListener('click', ev => {
    if (ev.ctrlKey || ev.metaKey) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const a = main.querySelector('img'), b = s.querySelector('img');
    const old = { href: main.href, cap: main.dataset.caption, thumb: main.dataset.thumb || a.src.replace(/(images\/.+)\.jpg/, '$1-thumb.jpg') };
    main.dataset.thumb = b.src;
    main.href = s.href; main.dataset.caption = a.alt = s.dataset.caption;
    a.removeAttribute('width'); a.removeAttribute('height'); a.src = s.href;
    s.href = old.href; s.dataset.caption = b.alt = old.cap; b.src = old.thumb;
  }, true));
});

// SAP-1 adder: 8-bit addition with a carry, shown on seven-segment digits
(() => {
  const el = document.getElementById('adder'), reg = { a: 42, b: 27 };
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const PATH = { a: 'M8 4h24', b: 'M36 8v22', c: 'M36 38v22', d: 'M8 64h24', e: 'M4 38v22', f: 'M4 8v22', g: 'M8 34h24' };
  const digit = n => `<svg viewBox="0 0 40 68">${Object.entries(PATH).map(([s, d]) => `<path d="${d}" class="${n !== null && SEG[n].includes(s) ? 'lit' : ''}"/>`).join('')}</svg>`;
  function update() {
    const total = reg.a + reg.b, out = total & 255, carry = total > 255;
    el.querySelectorAll('[data-reg]').forEach(b => {
      const on = reg[b.dataset.reg] >> b.dataset.bit & 1;
      b.textContent = on; b.setAttribute('aria-pressed', !!on);
    });
    el.querySelectorAll('[data-dec]').forEach(o => o.value = reg[o.dataset.dec]);
    el.querySelector('.lamps').innerHTML = [...out.toString(2).padStart(8, '0')].map(b => `<i class="${b === '1' ? 'on' : ''}"></i>`).join('');
    el.querySelector('.seg').innerHTML = [...String(out).padStart(3, ' ')].map(d => digit(d === ' ' ? null : +d)).join('');
    document.getElementById('sumtext').textContent = carry ? `${reg.a} + ${reg.b} = ${total}. That needs a ninth bit, so 8 bits show ${out} with a carry.` : `${reg.a} + ${reg.b} = ${out}`;
  }
  el.addEventListener('click', ev => { const b = ev.target.closest('[data-reg]'); if (b) { reg[b.dataset.reg] ^= 1 << b.dataset.bit; update(); } });
  update();
})();

// LiPo 6S cut-off
(() => {
  const el = document.getElementById('bms'), cells = [...el.querySelectorAll('input')], status = el.querySelector('.status');
  function update() {
    const bad = [];
    cells.forEach((c, i) => {
      const n = +c.value, state = n < 3 ? 'under' : n > 4.2 ? 'over' : '';
      c.nextElementSibling.value = n.toFixed(2) + ' V';
      c.closest('label').classList.toggle('bad', !!state);
      if (state) bad.push(`cell ${i + 1} is ${state}-voltage`);
    });
    const text = bad.length ? `Disconnected: ${bad.join(', ')}.` : `Connected. Pack voltage ${cells.reduce((s, c) => s + +c.value, 0).toFixed(1)} V.`;
    status.classList.toggle('off', !!bad.length);
    if (status.textContent !== text) status.textContent = text;
  }
  el.addEventListener('input', update);
  el.querySelector('.reset').addEventListener('click', () => { cells.forEach(c => c.value = 3.8); update(); });
  update();
})();
