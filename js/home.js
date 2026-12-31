// Hero: a circuit board. Signals run along the traces, brighten near the pointer, and fire when you click.
(() => {
  const cv = document.getElementById('board'), hero = cv.parentElement, c = cv.getContext('2d'), face = hero.querySelector('.lit'), words = hero.querySelector('.wrap > div');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, S = 26;
  let W, H, d, traces = [], dim, lit, pulses = [], px = -999, py = -999, glow = 0, on = false, last = 0, wait = 0;
  function build() {
    d = Math.min(devicePixelRatio || 1, 1.75); W = hero.clientWidth; H = hero.clientHeight; cv.width = W * d; cv.height = H * d;
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, used = new Set(), key = (x, y) => x + ',' + y;
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], X = Math.ceil(W / S), Y = Math.ceil(H / S); traces = []; pulses = [];
    for (let n = 0; n < X * Y / 11; n++) {
      let x = Math.floor(rnd() * X), y = Math.floor(rnd() * Y), a = Math.floor(rnd() * 4) * 2; if (used.has(key(x, y))) continue;
      const p = [[x * S, y * S]]; used.add(key(x, y));
      for (let k = 0, L = 5 + rnd() * 16; k < L; k++) {
        if (rnd() < .22) a = (a + (rnd() < .5 ? 1 : 7)) % 8;
        const nx = x + D[a][0], ny = y + D[a][1]; if (used.has(key(nx, ny)) || nx < -1 || ny < -1 || nx > X || ny > Y) break;
        x = nx; y = ny; used.add(key(x, y)); p.push([x * S, y * S]);
      }
      if (p.length > 3) traces.push(p);
    }
    const layer = (line, pad) => { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const g = o.getContext('2d'); g.scale(d, d); g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; traces.forEach(p => { g.strokeStyle = line; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); [p[0], p[p.length - 1]].forEach(q => { g.fillStyle = '#000'; g.strokeStyle = pad; g.beginPath(); g.arc(...q, 4, 0, 7); g.fill(); g.stroke(); }); }); return o; };
    dim = layer('#0d2730', '#1a3f4b'); lit = layer('#2f8ba6', '#d0894f'); draw();
  }
  const at = (p, s) => { const i = Math.min(p.length - 2, Math.floor(s)), f = Math.min(1, s - i); return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]; };
  const fire = (p, back) => { if (pulses.length < 70) pulses.push({ p: back ? [...p].reverse() : p, s: 0 }); };
  function draw() {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height);
    if (glow > .01) { // show the bright board only around the pointer
      const g = c.createRadialGradient(px * d, py * d, 0, px * d, py * d, 230 * d); g.addColorStop(0, `rgb(0 0 0/${glow * .75})`); g.addColorStop(1, 'transparent');
      c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'source-in'; c.drawImage(lit, 0, 0); c.globalCompositeOperation = 'destination-over';
    }
    c.drawImage(dim, 0, 0); c.globalCompositeOperation = 'source-over'; c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = 'round';
    pulses.forEach(u => { for (let k = 0; k < 9; k++) { const s = u.s - k * .22; if (s < 0 || s > u.p.length - 1) continue; const q = at(u.p, s); c.fillStyle = `rgb(150 225 245/${(1 - k / 9) * .85})`; c.beginPath(); c.arc(...q, 2.9 - k * .2, 0, 7); c.fill(); } });
    // keep the board clear of the portrait
    const f = face.getBoundingClientRect(), h = cv.getBoundingClientRect(), x = f.left - h.left + f.width / 2, y = f.top - h.top + f.height * .55, R = f.height * .56;
    // and quiet behind the words
    const w = words.getBoundingClientRect(), wx = w.left - h.left, wy = w.top - h.top; c.save(); c.globalCompositeOperation = 'destination-out'; c.shadowColor = '#000'; c.shadowBlur = 40 * d; c.globalAlpha = .8; c.fillStyle = '#000'; c.fillRect(wx - 6, wy, Math.min(w.width, 620), w.height); c.restore();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.translate(x, y); c.scale(Math.min(1, f.width / f.height * 1.05), 1); const m = c.createRadialGradient(0, 0, R * .72, 0, 0, R); m.addColorStop(0, '#000'); m.addColorStop(1, 'transparent'); c.fillStyle = m; c.fillRect(-R, -R, R * 2, R * 2); c.restore();
  }
  function frame(t) {
    if (!on) return; const dt = Math.min(50, t - last); last = t;
    if ((wait -= dt) < 0) { wait = 170; fire(traces[Math.floor(Math.random() * traces.length)], Math.random() < .5); }
    pulses.forEach(u => u.s += dt * .011); pulses = pulses.filter(u => u.s < u.p.length + 1); draw(); requestAnimationFrame(frame);
  }
  const close = (x, y, r) => traces.filter(p => p.some(q => Math.hypot(q[0] - x, q[1] - y) < r));
  let moved = 0;
  hero.addEventListener('pointermove', ev => { const r = cv.getBoundingClientRect(); px = ev.clientX - r.left; py = ev.clientY - r.top; glow = 1; if (still) return draw(); if (ev.timeStamp - moved > 130) { moved = ev.timeStamp; const n = close(px, py, 40); if (n.length) fire(n[Math.floor(Math.random() * n.length)]); } });
  hero.addEventListener('pointerleave', () => { glow = 0; if (still) draw(); });
  hero.addEventListener('pointerdown', ev => { if (still || ev.target.closest('a')) return; const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; close(x, y, 240).forEach(p => fire(p, Math.hypot(p[0][0] - x, p[0][1] - y) > Math.hypot(p[p.length - 1][0] - x, p[p.length - 1][1] - y))); });
  new ResizeObserver(build).observe(hero); face.querySelector('img').addEventListener('load', build);
  if (!still) { const io = new IntersectionObserver(([en]) => { const go = en.isIntersecting; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(frame); } on = go; }); io.observe(hero); }
})();

// Sensor demo: the dip shifts with the sample's refractive index
(() => {
  const el = document.getElementById('sensor'), cv = el.querySelector('canvas'), c = cv.getContext('2d'), n = el.querySelector('input'), out = el.querySelector('.status');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, L0 = 580, L1 = 920, dip = v => 640 + (v - 1.33) * 1800;
  const hue = l => l > 750 ? 'hsl(0 70% 38%)' : `hsl(${Math.max(0, 270 - (l - 400) / 300 * 270)} 85% 55%)`;
  let shown = dip(+n.value), busy = false;
  function draw() {
    const d = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight, b = 34; if (!W) return; if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const X = l => (l - L0) / (L1 - L0) * W, T = l => 1 - .86 / (1 + ((l - shown) / 15) ** 2), Y = v => 16 + (1 - v) * (H - b - 28);
    const g = c.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, hue(L0 + (L1 - L0) * i / 12));
    c.beginPath(); c.moveTo(0, H - b); for (let x = 0; x <= W; x += 2) c.lineTo(x, Y(T(L0 + x / W * (L1 - L0)))); c.lineTo(W, H - b); c.globalAlpha = .3; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    c.beginPath(); for (let x = 0; x <= W; x += 2) { const y = Y(T(L0 + x / W * (L1 - L0))); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = '#e8eef1'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#74c4df'; c.beginPath(); c.arc(X(shown), Y(.14), 7, 0, 7); c.fill();
    c.fillStyle = '#b4c1c9'; c.font = '14px Archivo, Arial'; c.textAlign = 'center'; for (let l = 600; l <= 900; l += W < 420 ? 100 : 50) c.fillText(l + (l === 900 ? ' nm' : ''), Math.min(W - 26, X(l)), H - 10);
  }
  function ease() { const to = dip(+n.value); shown += (to - shown) * .2; if (Math.abs(to - shown) < .2) shown = to; draw(); shown === to ? busy = false : requestAnimationFrame(ease); }
  function update() {
    n.nextElementSibling.value = (+n.value).toFixed(3); const l = Math.round(dip(+n.value));
    out.textContent = `Dip at ${l} nm, ${l > 700 ? 'in the near-infrared' : 'in visible red light'}. That’s ${Math.round(l - dip(1.33))} nm away from plain water.`;
    if (still) { shown = dip(+n.value); draw(); } else if (!busy) { busy = true; requestAnimationFrame(ease); }
  }
  const drag = ev => { const r = cv.getBoundingClientRect(); n.value = 1.33 + (L0 + (ev.clientX - r.left) / r.width * (L1 - L0) - 640) / 1800; update(); };
  cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); drag(ev); }); cv.addEventListener('pointermove', ev => { if (cv.hasPointerCapture(ev.pointerId)) drag(ev); });
  n.addEventListener('input', update); new ResizeObserver(draw).observe(cv); update();
})();

// Copy email
(() => {
  const b = document.getElementById('copy'); if (!navigator.clipboard) return; b.hidden = false; let t;
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Copy didn’t work'; } clearTimeout(t); t = setTimeout(() => b.textContent = 'Copy email', 1800); });
})();
