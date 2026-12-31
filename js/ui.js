// Shared touches: buttons that fill from where you point, a small spark on click, and solder pads that light up behind the page.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, hover = matchMedia('(hover: hover)').matches;
  const B = '.btn, .filters button, .demo .reset';
  document.addEventListener('pointerover', ev => {
    const b = ev.target.closest?.(B); if (!b || b.contains(ev.relatedTarget)) return;
    const r = b.getBoundingClientRect(); b.style.setProperty('--px', ev.clientX - r.left + 'px'); b.style.setProperty('--py', ev.clientY - r.top + 'px');
  });
  if (still) return;
  if (hover) document.querySelectorAll('.btn').forEach(b => {
    b.addEventListener('pointermove', ev => { const r = b.getBoundingClientRect(); b.style.translate = `${(ev.clientX - r.left - r.width / 2) * .14}px ${(ev.clientY - r.top - r.height / 2) * .25}px`; });
    b.addEventListener('pointerleave', () => b.style.translate = '');
  });
  document.addEventListener('click', ev => {
    if (!ev.target.closest?.(B) || !ev.clientX) return;
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('i'), a = i / 9 * 6.283 + Math.random() * .4, d = 34 + Math.random() * 30; s.className = 'spark'; s.style.left = ev.clientX + 'px'; s.style.top = ev.clientY + 'px'; document.body.append(s);
      s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(.2)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => s.remove();
    }
  });

  // Certificates and cards tilt and catch the light
  if (hover) document.querySelectorAll('.certs .shot').forEach(t => {
    t.addEventListener('pointermove', ev => { const r = t.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height; t.style.transform = `perspective(800px) rotateX(${(.5 - y) * 12}deg) rotateY(${(x - .5) * 14}deg) scale(1.03)`; t.style.setProperty('--sx', x * 100 + '%'); t.style.setProperty('--sy', y * 100 + '%'); });
    t.addEventListener('pointerleave', () => t.style.transform = '');
  });

  if (!document.getElementById('board') && !document.getElementById('belt')) return;
  const cv = document.createElement('canvas'); cv.id = 'pads'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const c = cv.getContext('2d'), G = 34; let W, H, on = false, px = -999, py = -999, heat = 0, waves = [], last = 0, rgb = '';
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); rgb = matchMedia('(prefers-color-scheme: dark)').matches ? '116 196 223' : '10 99 129'; };
  function frame(t) {
    const dt = Math.min(50, t - last); last = t; heat = Math.max(0, heat - dt / 1500); waves = waves.filter(w => (w.r += dt * .55) < 620);
    c.clearRect(0, 0, W, H); const off = -(scrollY % G);
    if (heat > 0 || waves.length) for (let y = off; y < H + G; y += G) for (let x = G / 2; x < W; x += G) {
      let v = Math.max(0, 1 - Math.hypot(x - px, y - py) / 190) * Math.min(1, heat * 1.6);
      for (const w of waves) v = Math.max(v, Math.max(0, 1 - Math.abs(Math.hypot(x - w.x, y - w.y) - w.r) / 46) * (1 - w.r / 620));
      if (v < .03) continue;
      c.fillStyle = `rgb(${rgb}/${v * .42})`; c.beginPath(); c.arc(x, y, 1.5 + v * 3.6, 0, 7); c.fill();
      if (v > .45) { c.strokeStyle = `rgb(${rgb}/${(v - .45) * .4})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + G, y); c.moveTo(x, y); c.lineTo(x, y + G); c.stroke(); }
    }
    if (heat > 0 || waves.length) requestAnimationFrame(frame); else on = false;
  }
  const wake = () => { if (!on) { on = true; last = performance.now(); requestAnimationFrame(frame); } };
  addEventListener('pointermove', ev => { if (ev.pointerType === 'touch') return; px = ev.clientX; py = ev.clientY; heat = 1; wake(); }, { passive: true });
  addEventListener('click', ev => { if (ev.target.closest('#drive, .hero, .belt, dialog, .demo')) return; waves.push({ x: ev.clientX, y: ev.clientY, r: 0 }); wake(); });
  addEventListener('resize', size); size();
})();
