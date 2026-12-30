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

// DC to AC converter: a square wave smoothed by a filter, drawn like an oscilloscope
(() => {
  const el = document.getElementById('scope'), cv = el.querySelector('canvas'), c = cv.getContext('2d');
  const [hz, filter] = el.querySelectorAll('input'), out = el.querySelector('.status');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let phase = 0, on = false, last = 0;
  const amp = n => 1 / n / (1 + filter.value / 100 * 9 * (n - 1) / 2);
  function draw() {
    const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#050b08'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#173524'; c.lineWidth = 1; c.beginPath();
    for (let i = 1; i < 10; i++) { c.moveTo(W * i / 10, 0); c.lineTo(W * i / 10, H); } for (let i = 1; i < 6; i++) { c.moveTo(0, H * i / 6); c.lineTo(W, H * i / 6); } c.stroke();
    c.strokeStyle = '#7dffae'; c.shadowColor = '#3cff88'; c.shadowBlur = 8; c.lineWidth = 2.5; c.beginPath();
    for (let x = 0; x <= W; x += 1.5) { const t = x / W * .06 * hz.value * 2 * Math.PI + phase; let y = 0; for (let n = 1; n < 40; n += 2) y += Math.sin(n * t) * amp(n); x ? c.lineTo(x, H / 2 - y * H * .36) : c.moveTo(x, H / 2 - y * H * .36); }
    c.stroke(); c.shadowBlur = 0;
  }
  function text() {
    let s = 0; for (let n = 3; n < 400; n += 2) s += amp(n) ** 2;
    const thd = Math.sqrt(s) * 100;
    hz.nextElementSibling.value = hz.value + ' Hz'; filter.nextElementSibling.value = filter.value + '%';
    out.textContent = `${thd > 30 ? 'Square wave' : thd > 6 ? 'Getting smoother' : 'Close to a clean sine wave'}. Distortion ${thd.toFixed(0)}%.`;
    draw();
  }
  const loop = t => { if (!on) return; phase += Math.min(50, t - last) * .0035; last = t; draw(); requestAnimationFrame(loop); };
  new IntersectionObserver(([en]) => { const go = en.isIntersecting && !calm; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); } on = go; }).observe(cv);
  el.addEventListener('input', text); new ResizeObserver(draw).observe(cv); text();
})();

// Transmission line: find a fault from when its pulse reaches each end
(() => {
  const el = document.getElementById('line'), km = el.querySelector('input'), out = el.querySelector('.status'), go = el.querySelector('.reset');
  const bolt = el.querySelector('.bolt'), a = el.querySelector('.wa'), b = el.querySelector('.wb'), V = 294; // km per millisecond, about 98% of light speed
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let run = 0;
  const place = () => { run++; km.nextElementSibling.value = km.value + ' km'; bolt.style.left = km.value + '%'; a.style.opacity = b.style.opacity = 0; go.disabled = false; out.textContent = 'Place the fault, then trigger it.'; };
  km.addEventListener('input', place);
  go.addEventListener('click', () => {
    const me = ++run, f = +km.value, ta = f / V * 1000, tb = (100 - f) / V * 1000, t0 = performance.now(), slow = 22; // slow = km per 0.4 s on screen
    const done = () => { go.disabled = false; out.textContent = `The pulse reached A in ${ta.toFixed(0)} µs and B in ${tb.toFixed(0)} µs, so the fault is ${((100 + V * (ta - tb) / 1000) / 2).toFixed(0)} km from A.`; };
    if (calm) return done();
    go.disabled = true; out.textContent = 'Listening at both ends…';
    requestAnimationFrame(function step(t) {
      if (me !== run) return; const d = Math.max(0, t - t0) / 1000 * slow * 2.4, l = Math.max(0, f - d), r = Math.min(100, f + d);
      a.style.left = l + '%'; b.style.left = r + '%'; a.style.opacity = l > 0 ? 1 : 0; b.style.opacity = r < 100 ? 1 : 0;
      el.querySelector('.ea').classList.toggle('hit', l === 0); el.querySelector('.eb').classList.toggle('hit', r === 100);
      l > 0 || r < 100 ? requestAnimationFrame(step) : done();
    });
  });
  place();
})();
