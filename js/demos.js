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

// Project slider: swipe, drag, arrow keys, side buttons or thumbnails
document.querySelectorAll('.slider').forEach(el => {
  const track = el.querySelector('.track');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = (tag, cls, label) => {
    const n = document.createElement(tag); n.className = cls;
    if (label) { n.type = 'button'; n.setAttribute('aria-label', label); }
    el.append(n); return n;
  };
  const prev = add('button', 'arrow prev', 'Previous slide'), next = add('button', 'arrow next', 'Next slide');
  prev.textContent = '←'; next.textContent = '→';
  const count = add('span', 'count'), thumbs = add('div', 'thumbs');
  const original = new Map();
  let slides = [], at = -1;

  const go = i => track.scrollTo({ left: slides[(i + slides.length) % slides.length].offsetLeft, behavior: calm ? 'instant' : 'smooth' });
  function mark(force) {
    const i = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
    if (i === at && !force) return;
    at = i;
    count.textContent = `${at + 1} / ${slides.length}`;
    [...thumbs.children].forEach((t, n) => n === at ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
    const t = thumbs.children[at];
    if (t) thumbs.scrollTo({ left: t.offsetLeft - thumbs.clientWidth / 2 + t.clientWidth / 2, behavior: calm ? 'instant' : 'smooth' });
    // Stop a video once it has been slid away.
    slides.forEach((s, n) => { const f = s.querySelector('iframe'); if (f && n !== at) f.replaceWith(original.get(s)); });
  }
  function build() {
    slides = [...track.children];
    const many = slides.length > 1;
    [prev, next, count, thumbs].forEach(n => n.hidden = !many);
    thumbs.replaceChildren(...slides.map((s, i) => {
      const b = document.createElement('button'), v = s.querySelector('.video') || original.get(s);
      b.type = 'button'; b.setAttribute('aria-label', `Show ${i + 1}: ${s.querySelector('figcaption').textContent}`);
      const pic = (s.querySelector('img') || v?.querySelector('img'))?.cloneNode();
      if (pic) { pic.removeAttribute('width'); pic.removeAttribute('height'); pic.alt = ''; pic.draggable = false; pic.src = pic.src.replace(/(\/images\/.+?)(-thumb)?\.jpg$/, '$1-thumb.jpg'); pic.onerror = () => pic.remove(); b.append(pic); }
      if (v) b.classList.add('play');
      b.onclick = () => go(i);
      return b;
    }));
    mark(true);
  }
  track.querySelectorAll('.slide').forEach(s => { const v = s.querySelector('.video'); if (v) original.set(s, v); });
  prev.onclick = () => go(at - 1); next.onclick = () => go(at + 1);
  track.addEventListener('scroll', () => mark());
  track.addEventListener('keydown', ev => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (d && slides.length > 1) { ev.preventDefault(); go(at + d); }
  });
  // Drag with a mouse; touch screens swipe natively.
  let x0 = null, s0 = 0, moved = false;
  track.addEventListener('dragstart', ev => ev.preventDefault());
  track.addEventListener('pointerdown', ev => { if (ev.pointerType === 'mouse' && ev.button === 0 && slides.length > 1) { x0 = ev.clientX; s0 = track.scrollLeft; } moved = false; });
  addEventListener('pointermove', ev => {
    if (x0 === null) return;
    if (Math.abs(ev.clientX - x0) > 6) { moved = true; track.classList.add('drag'); }
    if (moved) track.scrollLeft = s0 - (ev.clientX - x0);
  });
  addEventListener('pointerup', ev => {
    if (x0 === null) return;
    const dx = ev.clientX - x0, from = Math.round(s0 / track.clientWidth); x0 = null;
    if (!moved) return;
    go(Math.max(0, Math.min(slides.length - 1, from + (Math.abs(dx) > 50 ? -Math.sign(dx) : 0))));
    setTimeout(() => track.classList.remove('drag'), 450);
  });
  track.addEventListener('click', ev => { if (moved) { ev.preventDefault(); ev.stopPropagation(); moved = false; } }, true);
  // Load every slide once the slider is near, so sliding never shows a blank.
  new IntersectionObserver(([en], io) => {
    if (en.isIntersecting) { io.disconnect(); track.querySelectorAll('img').forEach(i => i.loading = 'eager'); }
  }, { rootMargin: '500px' }).observe(el);
  new MutationObserver(m => { if (m.some(r => r.target === track)) build(); }).observe(track, { childList: true });
  new ResizeObserver(() => { if (at > 0 && x0 === null) track.scrollTo({ left: slides[at]?.offsetLeft || 0, behavior: 'instant' }); }).observe(track);
  build();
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
