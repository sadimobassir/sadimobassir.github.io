// Each demo runs on its own, so a removed project never stops the rest
const guard = f => { try { f(); } catch (e) { console.info(e.message); } };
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
guard(() => {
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
});

// LiPo 6S cut-off
guard(() => {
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
});

// DC to AC converter: a square wave smoothed by a filter, drawn like an oscilloscope
guard(() => {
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
});

// Transmission line: find a fault from when its pulse reaches each end
guard(() => {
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
});

// ID card scanner. Reads six digits by comparing each patch of the card's pixels with a clean picture of every digit.
guard(() => {
  const el = document.getElementById('idscan'), cv = el.querySelector('canvas'), c = cv.getContext('2d', { willReadFrequently: true });
  const num = el.querySelector('input[type=text]'), wear = el.querySelector('input[type=range]'), out = el.querySelector('.status'), go = el.querySelector('.reset');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DB = [['481207', 'Ayesha Rahman'], ['481219', 'Rafi Ahmed'], ['481236', 'Nusrat Jahan'], ['481254', 'Tanvir Hasan']];
  const CARDS = [['481207', 'Ayesha'], ['481236', 'Nusrat'], ['739015', 'Not on record']];
  const X = 190, Y = 196, CW = 38, CH = 56, FONT = '700 48px Arial, Helvetica, sans-serif';
  const list = el.querySelector('.db'), picks = el.querySelector('.picks');
  list.innerHTML = DB.map(([id, n]) => `<li data-id="${id}"><span>${id}</span> ${n}</li>`).join('');
  CARDS.forEach(([id, n]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { num.value = id; reset(); }; picks.append(b); });

  const digit = (g, ch, x, y) => { g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#13202c'; g.fillText(ch, x + CW / 2, y + CH / 2 + 2); };
  const grey = (g, x, y) => { const d = g.getImageData(x, y, CW, CH).data, a = new Float32Array(CW * CH); for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; return a; };
  const score = (a, b) => { let ma = 0, mb = 0, n = a.length, s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; for (let i = 0; i < n; i++) { const p = a[i] - ma, q = b[i] - mb; s += p * q; sa += p * p; sb += q * q; } return s / Math.sqrt(sa * sb || 1); };
  const clean = [...'0123456789'].map(ch => { const t = document.createElement('canvas'); t.width = CW; t.height = CH; const g = t.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#f7f9fa'; g.fillRect(0, 0, CW, CH); digit(g, ch, 0, 0); return grey(g, 0, 0); });

  let snap = null, run = 0;
  function card() {
    const id = num.value.replace(/\D/g, '').slice(0, 6), rec = DB.find(d => d[0] === id), w = wear.value / 100;
    c.globalAlpha = 1; c.fillStyle = '#f7f9fa'; c.fillRect(0, 0, 480, 300);
    c.fillStyle = '#0a6381'; c.fillRect(0, 0, 480, 62); c.fillStyle = '#fff'; c.font = '700 26px Arial, Helvetica, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Sample Student ID', 24, 32);
    c.fillStyle = '#d5dfe4'; c.fillRect(24, 86, 134, 166); c.fillStyle = '#7f97a3'; c.beginPath(); c.arc(91, 146, 32, 0, 7); c.fill(); c.beginPath(); c.ellipse(91, 252, 56, 62, 0, Math.PI, 0); c.fill();
    c.fillStyle = '#54636d'; c.font = '400 18px Arial, Helvetica, sans-serif'; c.fillText('Name', X + 4, 98); c.fillText('Card number', X + 4, 172);
    c.fillStyle = '#13202c'; c.font = '700 25px Arial, Helvetica, sans-serif'; c.fillText(rec ? rec[1] : 'Sample Student', X + 4, 128);
    [...id].forEach((ch, i) => digit(c, ch, X + i * CW, Y));
    if (w) {
      const k = 1 / (1 + w * 7), t = document.createElement('canvas'); t.width = 480 * k; t.height = 300 * k; const g = t.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, t.width, t.height); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(t, 0, 0, 480, 300);
      c.strokeStyle = '#fff'; for (let i = 0; i < w * 16; i++) { c.lineWidth = 1 + Math.random() * 3 * w; c.globalAlpha = .75; c.beginPath(); const y = Math.random() * 300; c.moveTo(Math.random() * 400, y); c.lineTo(Math.random() * 480, y + Math.random() * 120 - 60); c.stroke(); } c.globalAlpha = 1;
      const im = c.getImageData(0, 0, 480, 300), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 330 * w; d[i] += n; d[i + 1] += n; d[i + 2] += n; } c.putImageData(im, 0, 0);
    }
    snap = c.getImageData(0, 0, 480, 300);
  }
  function reset() {
    run++; go.disabled = false; el.classList.remove('good', 'no'); wear.nextElementSibling.value = wear.value + '%';
    list.querySelectorAll('li').forEach(l => l.classList.remove('hit')); out.className = 'status'; out.textContent = 'Ready to scan.'; card();
  }
  function read() {
    c.putImageData(snap, 0, 0);
    return Array.from({ length: 6 }, (_, i) => { const p = grey(c, X + i * CW, Y), all = clean.map(t => score(p, t)); const best = Math.max(...all); return { d: all.indexOf(best), p: best, gap: best - [...all].sort((a, b) => b - a)[1] }; });
  }
  function finish(got) {
    const sure = got.every(g => g.p > .34 && g.gap > .035), id = got.map(g => g.d).join(''), rec = DB.find(d => d[0] === id), pct = Math.round(got.reduce((s, g) => s + g.p, 0) / 6 * 100);
    c.lineWidth = 3; c.font = '700 20px Arial, Helvetica, sans-serif'; c.textAlign = 'center';
    got.forEach((g, i) => { const ok = g.p > .34 && g.gap > .035; c.strokeStyle = ok ? '#12915a' : '#d9402c'; c.strokeRect(X + i * CW + 1.5, Y, CW - 3, CH); c.fillStyle = c.strokeStyle; c.fillText(ok ? g.d : '?', X + i * CW + CW / 2, Y + CH + 18); });
    go.disabled = false; out.classList.toggle('off', !sure || !rec);
    if (!sure) out.textContent = `Can’t read this card clearly (${pct}% match). Try less wear or scan again.`;
    else if (rec) { out.textContent = `Valid. Read ${id} with a ${pct}% match, which belongs to ${rec[1]}.`; list.querySelector(`[data-id="${id}"]`).classList.add('hit'); }
    else out.textContent = `Not valid. Read ${id} with a ${pct}% match, but no student has that number.`;
  }
  go.addEventListener('click', () => {
    if (num.value.length !== 6) { out.classList.add('off'); out.textContent = 'Enter all six digits first.'; return; }
    reset(); const me = run, got = read(); if (calm) return finish(got);
    go.disabled = true; out.textContent = 'Scanning…'; const t0 = performance.now();
    requestAnimationFrame(function f(t) {
      if (me !== run) return; const p = Math.max(0, t - t0) / 1100; c.putImageData(snap, 0, 0); if (p >= 1) return finish(got);
      c.fillStyle = 'rgb(18 190 120/.18)'; c.fillRect(0, 0, 480, p * 300); c.fillStyle = '#12be78'; c.fillRect(0, p * 300 - 2, 480, 4); requestAnimationFrame(f);
    });
  });
  num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, ''); reset(); }); wear.addEventListener('input', reset); reset();
});

// Battery dashboard: a simulated pack with cells that drift apart, heat up under load and can be balanced
guard(() => {
  const el = document.getElementById('dash'), [soc, load] = el.querySelectorAll('input'), map = el.querySelector('.map'), out = el.querySelector('.status'), bal = document.getElementById('bal');
  const o = k => el.querySelector(`[data-o=${k}]`); let cells = [], temp = 28, trip = false, on = false, timer = 0;
  function pack(n) { cells = Array.from({ length: n }, () => (Math.random() - .5) * .09); map.innerHTML = '<i></i>'.repeat(n); trip = false; temp = 28; setBal(false); draw(); }
  function setBal(v) { bal.setAttribute('aria-pressed', v); bal.textContent = v ? 'Balancing on' : 'Balance cells'; }
  function draw() {
    const amps = trip ? 0 : load.value * 1, base = 3.02 + soc.value / 100 * 1.2 - amps * .0012, v = cells.map(c => base + c), hi = Math.max(...v), lo = Math.min(...v);
    soc.nextElementSibling.value = soc.value + '%'; load.nextElementSibling.value = load.value + ' A';
    o('v').textContent = v.reduce((a, b) => a + b, 0).toFixed(1) + ' V'; o('i').textContent = amps + ' A'; o('t').textContent = temp.toFixed(0) + ' °C'; o('d').textContent = Math.round((hi - lo) * 1000) + ' mV';
    [...map.children].forEach((b, i) => { b.style.height = Math.max(6, (v[i] - 2.85) / 1.45 * 100) + '%'; b.className = v[i] > 4.2 || v[i] < 3 ? 'out' : v[i] === hi ? 'hi' : v[i] === lo ? 'lo' : ''; });
    const fault = trip ? 'Over-temperature. Output is off until it cools to 45 °C.' : hi > 4.2 ? 'Cell over-voltage. Charging is stopped.' : lo < 3 ? 'Cell under-voltage. Discharging is stopped.' : '';
    const text = fault || (bal.getAttribute('aria-pressed') === 'true' ? (hi - lo < .004 ? 'No faults. Cells are balanced.' : 'No faults. Balancing the cells.') : 'No faults.');
    out.classList.toggle('off', !!fault); if (out.textContent !== text) out.textContent = text;
  }
  function tick() {
    const goal = trip ? 28 : 28 + (load.value / 100) ** 2 * 46; temp += (goal - temp) * .045;
    if (temp > 65) trip = true; if (trip && temp < 45) { trip = false; load.value = 40; }
    if (bal.getAttribute('aria-pressed') === 'true') { const lo = Math.min(...cells); cells = cells.map(c => c - (c - lo) * .05); }
    draw();
  }
  el.querySelector('.picks').addEventListener('click', ev => { const b = ev.target.closest('[data-n]'); if (!b) return; el.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === b)); pack(+b.dataset.n); });
  bal.addEventListener('click', () => { setBal(bal.getAttribute('aria-pressed') !== 'true'); draw(); });
  document.getElementById('rst').addEventListener('click', () => { soc.value = 62; load.value = 20; pack(cells.length); });
  el.state = () => { const amps = trip ? 0 : +load.value, v = cells.map(c => 3.02 + soc.value / 100 * 1.2 - amps * .0012 + c); return { v, amps, temp, trip, soc: +soc.value, on: bal.getAttribute('aria-pressed') === 'true' }; };
  el.balance = () => { setBal(true); draw(); };
  el.addEventListener('input', draw); pack(16);
  new IntersectionObserver(([en]) => { clearInterval(timer); if (en.isIntersecting) timer = setInterval(tick, 250); }).observe(el);
});

// AI agent concept: scripted replies built from the simulated dashboard readings
guard(() => {
  const dash = document.getElementById('dash'), el = document.getElementById('agent'), log = el.querySelector('.log'), form = el.querySelector('form'), box = form.querySelector('input'), sub = el.querySelector('.pack span'), ok = el.querySelector('.pack b');
  let run = 0;
  const add = (who, text) => { const p = document.createElement('p'); p.className = who; p.textContent = text; log.append(p); while (log.children.length > 40) log.firstChild.remove(); log.scrollTop = log.scrollHeight; return p; };
  function reply(q) {
    const s = dash.state(), hi = Math.max(...s.v), lo = Math.min(...s.v), gap = Math.round((hi - lo) * 1000), weak = s.v.indexOf(lo) + 1, t = q.toLowerCase(), has = r => r.test(t);
    const fault = s.trip ? `The output is off because the pack got too hot. It is at ${s.temp.toFixed(0)} °C and will switch back on at 45 °C.` : hi > 4.2 ? `Yes. Cell ${s.v.indexOf(hi) + 1} is at ${hi.toFixed(2)} V, above the 4.20 V limit, so charging is stopped.` : lo < 3 ? `Yes. Cell ${weak} is at ${lo.toFixed(2)} V, below the 3.00 V limit, so discharging is stopped.` : '';
    if (has(/balanc/)) return s.on ? `Balancing is already on. The cell difference is ${gap} mV.` : { text: `The cell difference is ${gap} mV. Should I turn on balancing?`, act: true };
    if (has(/weak|lowest|which cell|worst|highest|strong/)) return `Cell ${weak} is the lowest at ${lo.toFixed(3)} V. The highest is cell ${s.v.indexOf(hi) + 1} at ${hi.toFixed(3)} V, a difference of ${gap} mV.`;
    if (has(/fault|error|problem|wrong|safe|protect|alarm|why/)) return fault || 'No faults. Voltage and temperature are within their limits.';
    if (has(/temp|hot|heat|cool|warm/)) return `The pack is at ${s.temp.toFixed(0)} °C with a ${s.amps} A load. The output switches off above 65 °C.`;
    if (has(/volt|current|amp|load/)) return `The pack is at ${s.v.reduce((a, b) => a + b, 0).toFixed(1)} V and supplying ${s.amps} A.`;
    if (has(/battery|charge|soc|status|health|how is|percent|full/)) return `Charge is ${s.soc}%, the temperature is ${s.temp.toFixed(0)} °C and the cell difference is ${gap} mV. ${fault || 'There are no faults.'}`;
    return 'This preview can answer questions about charge, voltage, temperature, cells, faults and balancing.';
  }
  function ask(q) {
    add('me', q); const p = add('bot', '…'), id = run;
    setTimeout(() => {
      if (id !== run) return;
      const a = reply(q); p.textContent = a.text || a;
      if (a.act) {
        const row = document.createElement('div'); row.className = 'ok';
        [['APPROVE', true], ['CANCEL', false]].forEach(([n, yes]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { row.remove(); if (yes) dash.balance(); add('bot', yes ? 'Balancing is on. Watch the cell difference fall in the dashboard.' : 'Okay, nothing was changed.'); box.focus({ preventScroll: true }); }; row.append(b); });
        log.append(row);
      }
      log.scrollTop = log.scrollHeight;
    }, 450);
  }
  el.querySelector('.asks').addEventListener('click', e => { if (e.target.matches('button')) ask(e.target.textContent); });
  form.addEventListener('submit', e => { e.preventDefault(); const q = box.value.trim(); if (q) { box.value = ''; ask(q); } });
  const top = () => {
    const s = dash.state(), bad = s.trip || Math.max(...s.v) > 4.2 || Math.min(...s.v) < 3;
    const a = `${s.v.length}S pack, simulated, ${s.soc}%`, b = bad ? 'FAULT' : 'ALL OK';
    if (sub.textContent !== a) sub.textContent = a; if (ok.textContent !== b) { ok.textContent = b; ok.parentNode.classList.toggle('bad', bad); }
  };
  const start = () => { run++; log.textContent = ''; add('bot', 'Hi. Ask me about this battery, or tap a question below.'); };
  el.querySelector('.new').addEventListener('click', start);
  top(); start(); new MutationObserver(top).observe(dash, { subtree: true, childList: true, characterData: true });
});

// Board explorer: switch boards and highlight a part. boards/settings.json chooses "blocks" or "full".
guard(() => {
  const el = document.getElementById('boards'); if (!el) return;
  const show = (b, i) => {
    let n = 0; b.querySelectorAll('.pic [data-i]').forEach(z => n += z.classList.toggle('on', z.dataset.i === i));
    b.querySelector('.pic').classList.toggle('two', n > 1);
    b.querySelectorAll('.parts button').forEach(x => { const on = x.dataset.i === i; x.setAttribute('aria-pressed', on); if (on) b.querySelector('.note').textContent = x.dataset.t; });
  };
  const start = () => el.querySelectorAll('.board').forEach(b => show(b, '0'));
  el.addEventListener('click', e => {
    const part = e.target.closest('[data-i]'), t = e.target.closest('[data-b]');
    if (part) show(part.closest('.board'), part.dataset.i);
    if (t) { el.querySelectorAll('[data-b]').forEach(x => x.setAttribute('aria-pressed', x === t)); el.querySelectorAll('.board').forEach(b => b.hidden = b.dataset.board !== t.dataset.b); }
  });
  start();
  const get = f => fetch('boards/' + f + '?t=' + Date.now()).then(r => r.ok ? r.json() : Promise.reject(r.status));
  get('settings.json').then(s => s.view === 'full' ? get('full.json') : null).then(d => {
    if (!d) return;
    el.innerHTML = d.html; start();
    const old = [...el.closest('article').querySelectorAll('p')].filter(p => !el.contains(p) && !p.className);
    if (old.length) { old[0].before(...d.text.map(t => Object.assign(document.createElement('p'), { textContent: t }))); old.forEach(p => p.remove()); }
  }).catch(() => {});
});
