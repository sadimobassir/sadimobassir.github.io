// The drivable rover. Milestones come from the <ol class="stops"> list in index.html,
// so to add one, add an <li data-year="..."> there.
(() => {
  const canvas = document.getElementById('mars');
  const section = document.getElementById('drive');
  const c = canvas.getContext('2d');
  const stops = [...section.querySelectorAll('.stops li')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GAP = 640, FIRST = 420, posts = stops.map((_, i) => FIRST + i * GAP);
  const END = posts[posts.length - 1] + 260;
  let W, H, k, x = 120, v = 0, spin = 0, tilt = 0, hold = 0, target = null, current = -1;
  let running = false, visible = false, touched = false, last = 0, dust = [];

  section.classList.add('live');
  section.querySelector('.controls').hidden = false;

  const dots = section.querySelector('.dots');
  stops.forEach((li, i) => {
    const b = document.createElement('button');
    b.textContent = li.dataset.year;
    b.setAttribute('aria-label', `${li.dataset.year}: ${li.querySelector('h3').textContent}`);
    b.onclick = () => go(posts[i]);
    dots.append(b);
  });

  function go(px) {
    touched = true;
    target = Math.max(60, Math.min(END, px));
    if (calm) { x = target; target = null; v = 0; draw(); pick(); }
  }
  function pick() {
    let best = 0;
    posts.forEach((p, i) => { if (Math.abs(p - x) < Math.abs(posts[best] - x)) best = i; });
    if (best === current) return;
    current = best;
    stops.forEach((s, i) => s.classList.toggle('on', i === best));
    [...dots.children].forEach((d, i) => i === best ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
  }

  const hill = px => Math.sin(px / 210) * 24 + Math.sin(px / 83 + 1) * 8 + Math.sin(px / 31) * 2.2;
  const ground = px => H * .74 - hill(px) * k;
  const cam = () => x * k - W * .5;

  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; k = W < 600 ? .78 : 1.12;
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    draw();
  }

  function ridge(color, base, amp, speed, seed) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (let s = 0; s <= W + 8; s += 8) {
      const p = (s + cam() * speed) / 1;
      c.lineTo(s, H * base - (Math.sin(p / 190 + seed) + Math.sin(p / 71 + seed * 2) * .45 + Math.abs(Math.sin(p / 330 + seed)) * 1.4) * amp);
    }
    c.lineTo(W, H); c.fill();
  }
  const box = (a, b, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); };

  function wheel(px, py) {
    c.save(); c.translate(px, py); c.rotate(spin);
    c.fillStyle = '#15191c'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill();
    c.strokeStyle = '#4b545a'; c.lineWidth = 4;
    for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(0, 16); c.lineTo(0, 21); c.stroke(); }
    c.fillStyle = '#c4cbcf'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
    c.strokeStyle = '#15191c'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke(); }
    c.restore();
  }

  function rover(t) {
    const base = 47, yb = ground(x - base) , yf = ground(x + base);
    const a = Math.atan2(yf - yb, base * 2 * k);
    tilt += (a - tilt) * (calm ? 1 : .25);
    c.save(); c.translate(W * .5, (yb + yf) / 2); c.rotate(tilt); c.scale(k, k);
    c.fillStyle = 'rgb(40 12 6/.28)'; c.beginPath(); c.ellipse(0, 3, 78, 6, 0, 0, 7); c.fill();
    c.translate(0, -19);
    // rocker arms
    c.strokeStyle = '#8d979d'; c.lineWidth = 7; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-base, 0); c.lineTo(-16, -26); c.lineTo(16, -26); c.lineTo(base, 0); c.stroke();
    const bob = Math.sin(t / 90) * Math.min(1, Math.abs(v) / 4);
    c.save(); c.translate(0, bob);
    box(-50, -62, 96, 34, 4, '#dfe5e8'); box(-50, -40, 96, 12, 3, '#0a6381'); box(-54, -67, 104, 6, 2, '#1c2a33');
    box(-40, -57, 26, 11, 2, '#1c2a33');
    c.fillStyle = '#fff'; c.font = '700 9px Archivo, Arial'; c.textAlign = 'center'; c.fillText('MUSAFIR', -2, -31);
    // camera mast
    c.strokeStyle = '#c4cbcf'; c.lineWidth = 5; c.beginPath(); c.moveTo(22, -66); c.lineTo(22, -102); c.stroke();
    box(9, -116, 32, 16, 4, '#1c2a33'); c.fillStyle = '#74c4df'; c.beginPath(); c.arc(34, -108, 4.5, 0, 7); c.fill();
    // arm
    c.strokeStyle = '#b9713a'; c.lineWidth = 6; const s = Math.sin(t / 700) * 3 * (calm ? 0 : 1);
    c.beginPath(); c.moveTo(46, -50); c.lineTo(68, -72 + s); c.lineTo(90, -48 + s); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(90, -48 + s); c.lineTo(97, -43 + s); c.moveTo(90, -48 + s); c.lineTo(90, -39 + s); c.stroke();
    // flag of Bangladesh
    c.strokeStyle = '#dfe5e8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-44, -66); c.lineTo(-44, -128); c.stroke();
    const f = calm ? 0 : 3; c.fillStyle = '#006a4e'; c.beginPath(); c.moveTo(-45, -128);
    for (let i = 0; i <= 44; i += 4) c.lineTo(-45 - i, -128 + Math.sin(i / 9 - t / 160) * f * i / 44);
    for (let i = 44; i >= 0; i -= 4) c.lineTo(-45 - i, -102 + Math.sin(i / 9 - t / 160) * f * i / 44);
    c.fill(); c.fillStyle = '#f42a41'; c.beginPath(); c.arc(-65, -115 + Math.sin(2.2 - t / 160) * f * .45, 8, 0, 7); c.fill();
    c.restore();
    wheel(-base, 0); wheel(base, 0);
    c.restore();
  }

  function draw(t = 0) {
    const sky = c.createLinearGradient(0, 0, 0, H * .8);
    sky.addColorStop(0, '#2a1512'); sky.addColorStop(.5, '#8f4a30'); sky.addColorStop(1, '#e0a271');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fbe9d2'; c.beginPath(); c.arc(W * .8 - cam() * .02, H * .3, 15, 0, 7); c.fill();
    ridge('#a5583a', .60, 17, .15, 1); ridge('#823d27', .68, 14, .4, 3);
    // signposts
    c.textAlign = 'center';
    posts.forEach((p, i) => {
      const sx = p * k - cam(), sy = ground(p); if (sx < -90 || sx > W + 90) return;
      const on = i === current, h = 150 * k;
      c.strokeStyle = '#f3dcc4'; c.lineWidth = 4; c.beginPath(); c.moveTo(sx, sy + 6); c.lineTo(sx, sy - h); c.stroke();
      box(sx - 38, sy - h - 30, 76, 36, 4, on ? '#fff' : '#f3dcc4');
      c.fillStyle = '#2a1512'; c.font = `700 ${on ? 22 : 19}px Archivo, Arial`; c.fillText(stops[i].dataset.year, sx, sy - h - 5);
    });
    c.fillStyle = '#5a2417'; c.beginPath(); c.moveTo(0, H);
    for (let s = 0; s <= W + 6; s += 6) c.lineTo(s, ground((s + cam()) / k));
    c.lineTo(W, H); c.fill();
    // rocks, fixed to the ground
    const from = Math.floor(cam() / k / 74) - 1, to = from + Math.ceil(W / k / 74) + 3;
    for (let i = from; i < to; i++) {
      const n = Math.abs(Math.sin(i * 91.7) * 1000) % 1, rx = (i + n) * 74, r = 3 + n * 9;
      c.fillStyle = n > .5 ? '#74331f' : '#43190f'; c.beginPath();
      c.ellipse(rx * k - cam(), ground(rx) + 16 + n * 70, r * 1.6, r, 0, 0, 7); c.fill();
    }
    dust.forEach(d => { c.fillStyle = `rgb(224 162 113/${d.a})`; c.beginPath(); c.arc(d.x * k - cam(), d.y, d.r, 0, 7); c.fill(); });
    rover(t);
  }

  function step(t) {
    if (!running) return;
    const dt = Math.min(2.5, (t - last) / 16.7 || 1); last = t;
    if (hold) { v += hold * .32 * dt; target = null; }
    else if (target !== null) {
      const d = target - x, want = Math.sign(d) * Math.min(13, Math.abs(d) * .06 + .5);
      v += (want - v) * .1 * dt;
      if (Math.abs(d) < 3) { target = null; v = 0; }
    }
    if (!hold && target === null) v *= Math.pow(.92, dt);
    if (hold) v = Math.max(-8.5, Math.min(8.5, v));
    x += v * dt;
    if (x < 60) { x = 60; v = 0; } if (x > END) { x = END; v = 0; }
    spin += v * dt / 19;
    if (Math.abs(v) > 2 && Math.random() < .5) dust.push({ x: x - Math.sign(v) * 60, y: ground(x - Math.sign(v) * 60) - 3, r: 3, a: .4 });
    dust = dust.filter(d => (d.a -= .009 * dt, d.r += .3 * dt, d.y -= .35 * dt, d.a > 0));
    pick(); draw(t); requestAnimationFrame(step);
  }
  function wake() {
    const should = visible && !document.hidden && !calm;
    if (should && !running) { running = true; last = 0; requestAnimationFrame(step); }
    if (!should) { running = false; hold = 0; }
  }
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting; wake();
    if (en.intersectionRatio > .6 && !touched && !calm) go(posts[0]); // roll to the first stop as a hint
  }, { threshold: [0, .65] }).observe(canvas);
  document.addEventListener('visibilitychange', wake);

  const nudge = dir => { const i = current + dir; if (posts[i] !== undefined) go(posts[i]); };
  addEventListener('keydown', ev => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (!dir || !visible || document.querySelector('dialog[open]') || ev.target.matches('input, textarea') || ev.metaKey || ev.altKey || ev.ctrlKey) return;
    ev.preventDefault(); touched = true;
    calm ? (ev.repeat || nudge(dir)) : hold = dir;
  });
  addEventListener('keyup', ev => { if (/^Arrow(Left|Right)$/.test(ev.key)) hold = 0; });
  addEventListener('blur', () => hold = 0);
  section.querySelectorAll('[data-hold]').forEach(b => {
    const dir = Number(b.dataset.hold); let t0 = 0;
    b.addEventListener('pointerdown', ev => { t0 = Date.now(); touched = true; if (!calm) hold = dir; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => hold = 0));
    b.addEventListener('contextmenu', ev => ev.preventDefault());
    b.addEventListener('click', () => { if (calm || Date.now() - t0 < 220) nudge(dir); }); // a tap goes to the next stop
  });
  canvas.addEventListener('click', ev => go((ev.offsetX + cam()) / k));
  addEventListener('resize', size);
  size(); pick(); draw();
})();
