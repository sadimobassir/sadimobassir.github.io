// Solar system header. Each result in the "At university" list becomes a body in the asteroid belt.
(() => {
  const el = document.getElementById('belt'), cv = el.querySelector('canvas'), c = cv.getContext('2d'), box = el.querySelector('.orbit'), name = box.querySelector('strong'), text = box.querySelector('span'), proof = document.getElementById('proof');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, items = [...document.querySelectorAll('#results li')];
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const TAU = Math.PI * 2, planets = [[.15, 3, '#b8a08a', 1.6], [.23, 5, '#e3c08a', 1.15], [.32, 5.5, '#5fa8d8', .9], [.42, 4.5, '#d8663f', .7], [1.02, 13, '#d6b08a', .22]].map(p => ({ r: p[0], s: p[1], col: p[2], v: p[3], a: rnd() * TAU }));
  const rocks = Array.from({ length: 620 }, () => ({ r: .56 + rnd() * .28, a: rnd() * TAU, s: .5 + rnd() * 1.3, h: (rnd() - .5) * .05, o: .25 + rnd() * .5 }));
  const stars = Array.from({ length: 170 }, () => [rnd(), rnd(), .4 + rnd() * 1.1, .2 + rnd() * .6]);
  const bodies = items.map((li, i) => { const rank = parseInt(li.querySelector('strong').textContent) || 0, cert = li.querySelector('a')?.getAttribute('href'); return { li, cert, a: i / items.length * TAU, r: .62 + (i * 7 % 5) * .042, s: rank === 1 || cert === '#asteroid' ? 11 : rank && rank <= 6 ? 9 : 7, col: rank === 1 || cert === '#asteroid' ? '#ffd257' : rank && rank <= 6 ? '#f5a45c' : '#74c4df' }; });
  let W, H, cx, cy, R, now = 0, speed = 1, warp = false, pick = Math.max(0, bodies.findIndex(b => b.cert === '#asteroid')), over = -1, mx = 0, my = 0, tx = 0, ty = 0, on = false, last = 0;
  const FLAT = .42, pos = (r, a, h = 0) => [cx + Math.cos(a) * r * R + tx, cy + Math.sin(a) * r * R * FLAT + h * R + ty];
  const where = b => pos(b.r, b.a + now * .05);
  function size() { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; if (!W) return; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); const wide = W > 860; cx = wide ? W * .68 : W * .5; cy = wide ? H * .5 : H * .24; R = wide ? Math.min(W * .4, H * .98) : W * .54; draw(); }
  const dot = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  function draw() { if (!W) return;
    c.clearRect(0, 0, W, H); stars.forEach(s => dot(s[0] * W - tx * .3, s[1] * H - ty * .3, s[2], `rgb(255 255 255/${s[3]})`));
    c.lineWidth = 1; planets.forEach(p => { c.strokeStyle = 'rgb(255 255 255/.12)'; c.beginPath(); c.ellipse(cx + tx, cy + ty, p.r * R, p.r * R * FLAT, 0, 0, 7); c.stroke(); });
    const sunR = Math.max(9, R * .045), layer = [];
    layer.push([cy + ty, () => { const g = c.createRadialGradient(cx + tx, cy + ty, 0, cx + tx, cy + ty, sunR * 5); g.addColorStop(0, 'rgb(255 214 130/.75)'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(cx + tx - sunR * 5, cy + ty - sunR * 5, sunR * 10, sunR * 10); dot(cx + tx, cy + ty, sunR, '#ffe7ae'); }]);
    planets.forEach(p => { const q = pos(p.r, p.a + now * p.v * .22); layer.push([q[1], () => dot(...q, p.s * (W > 860 ? 1 : .7), p.col)]); });
    rocks.forEach(k => { const q = pos(k.r, k.a + now * .05 * (.75 / k.r), k.h); dot(...q, k.s, `rgb(196 178 160/${k.o})`); });
    layer.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
    bodies.forEach((b, i) => {
      const q = where(b), sel = i === pick, r = b.s * (W > 860 ? 1 : .8) * (sel || i === over ? 1.25 : 1); b.q = q;
      if (sel) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(...q, r + 8 + Math.sin(now * 3) * 1.5, 0, 7); c.stroke(); }
      c.fillStyle = b.col; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + now * .3 + i, u = r * (.8 + ((i * 13 + k * 7) % 10) / 28); k ? c.lineTo(q[0] + Math.cos(a) * u, q[1] + Math.sin(a) * u) : c.moveTo(q[0] + Math.cos(a) * u, q[1] + Math.sin(a) * u); } c.closePath(); c.fill();
      if (sel || i === over) { const t = b.li.querySelector('strong').textContent; c.font = '700 16px Archivo, Arial'; const w = c.measureText(t).width + 18, x = Math.min(W - w - 6, Math.max(6, q[0] - w / 2)), y = q[1] - r - 42; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, w, 27, 4); c.fill(); c.fillStyle = '#101a21'; c.textAlign = 'left'; c.fillText(t, x + 9, y + 19); }
    });
  }
  function show(i) {
    pick = (i + bodies.length) % bodies.length; const b = bodies[pick]; name.textContent = b.li.querySelector('strong').textContent; text.textContent = (b.li.querySelector('a') || b.li.querySelector('span')).textContent;
    proof.hidden = !b.cert; if (b.cert) proof.href = b.cert; items.forEach((l, k) => l.classList.toggle('on', k === pick)); if (!on) draw();
  }
  function frame(t) { if (!on) return; const dt = Math.min(.05, (t - last) / 1000); last = t; speed += ((warp ? 26 : over >= 0 ? .12 : 1) - speed) * Math.min(1, dt * 4); now += dt * speed; tx += (mx - tx) * dt * 3; ty += (my - ty) * dt * 3; draw(); requestAnimationFrame(frame); }
  const hit = ev => { const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let best = -1, near = ev.pointerType === 'touch' ? 34 : 24; bodies.forEach((b, i) => { const d = b.q ? Math.hypot(b.q[0] - x, b.q[1] - y) : 99; if (d < near) { near = d; best = i; } }); return best; };
  el.addEventListener('pointermove', ev => { if (ev.pointerType === 'touch') return; const r = cv.getBoundingClientRect(); mx = -((ev.clientX - r.left) / W - .5) * 34; my = -((ev.clientY - r.top) / H - .5) * 24; over = ev.target.closest('a,button') ? -1 : hit(ev); el.style.cursor = over >= 0 ? 'pointer' : ''; if (still) draw(); });
  el.addEventListener('pointerleave', () => { over = -1; mx = my = 0; });
  el.addEventListener('click', ev => { if (ev.target.closest('a,button')) return; const h = hit(ev); if (h >= 0) show(h); });
  box.hidden = false; box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(pick + +b.dataset.step)));
  const w = document.getElementById('warp'); if (still) w.hidden = true;
  w.addEventListener('pointerdown', () => warp = true); ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(n => w.addEventListener(n, () => warp = false)); w.addEventListener('contextmenu', ev => ev.preventDefault());
  w.addEventListener('keydown', ev => { if (ev.key === ' ' || ev.key === 'Enter') warp = true; }); w.addEventListener('keyup', () => warp = false);
  size(); show(pick); new ResizeObserver(size).observe(cv);
  if (!still) new IntersectionObserver(([en]) => { const go = en.isIntersecting; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(frame); } on = go; }).observe(cv);

  // Result filter
  const bar = document.getElementById('kinds'); bar.hidden = false;
  bar.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; bar.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); const go = () => items.forEach(l => l.hidden = !!b.dataset.f && l.dataset.k !== b.dataset.f); document.startViewTransition && !still ? document.startViewTransition(go) : go(); });
  // Going to a certificate must not land on one hidden by the search box
  document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'), q = document.getElementById('q'); if (a && q?.value) { q.value = ''; q.dispatchEvent(new Event('input')); } }, true);
})();
