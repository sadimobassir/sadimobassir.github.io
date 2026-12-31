// Image viewer: click any photo or certificate to see it full size.
const viewer = document.getElementById('viewer');
const big = viewer.querySelector('img');
const caption = viewer.querySelector('p');
let set = [], at = 0;

function show(i) {
  at = (i + set.length) % set.length;
  big.src = set[at].href;
  big.alt = caption.textContent = set[at].dataset.caption;
}
document.querySelectorAll('.shot').forEach(a => {
  a.addEventListener('click', ev => {
    if (ev.ctrlKey || ev.metaKey) return;
    ev.preventDefault();
    set = [...document.querySelectorAll('.shot')].filter(s => s.dataset.group === a.dataset.group && !s.closest('[hidden]'));
    viewer.querySelectorAll('[data-go]').forEach(b => b.hidden = set.length < 2);
    show(set.indexOf(a));
    viewer.showModal();
  });
  // If an image can't be loaded, remove it instead of leaving a gap.
  const img = a.querySelector('img');
  const drop = () => (a.closest('figure') || a).remove();
  if (img.complete && img.src && !img.naturalWidth && img.loading !== 'lazy') drop();
  img.addEventListener('error', drop);
});
viewer.addEventListener('click', ev => {
  if (ev.target === viewer || ev.target.closest('[data-close]')) viewer.close();
  const go = ev.target.closest('[data-go]');
  if (go) show(at + Number(go.dataset.go));
});
viewer.addEventListener('keydown', ev => {
  if (ev.key === 'ArrowLeft') show(at - 1);
  if (ev.key === 'ArrowRight') show(at + 1);
});

// Videos load from YouTube only when someone presses play.
document.querySelectorAll('[data-video]').forEach(a => {
  a.addEventListener('click', ev => {
    ev.preventDefault();
    const f = document.createElement('iframe');
    f.src = `https://www.youtube.com/embed/${a.dataset.video}?autoplay=1`;
    f.title = a.getAttribute('aria-label').replace('Play video: ', '');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    a.replaceWith(f);
  });
});
document.querySelectorAll('.video img').forEach(i => i.addEventListener('error', () => i.remove()));

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Hero: rotating typed words, and a light on the portrait that follows the pointer
const typed = document.getElementById('typed');
if (typed && !still) {
  const words = typed.dataset.words.split('|');
  let w = 0, n = words[0].length, dir = -1;
  const tick = () => {
    n += dir;
    typed.textContent = words[w].slice(0, n);
    let wait = dir > 0 ? 65 : 32;
    if (n === 0) { w = (w + 1) % words.length; dir = 1; wait = 250; }
    else if (n === words[w].length) { dir = -1; wait = 2000; }
    setTimeout(tick, wait);
  };
  setTimeout(tick, 2000);
}
const hero = document.querySelector('.hero'), lit = document.querySelector('.lit');
if (lit && matchMedia('(hover: hover)').matches) hero.addEventListener('pointermove', ev => {
  const r = lit.getBoundingClientRect();
  lit.style.setProperty('--x', ev.clientX - r.left + 'px');
  lit.style.setProperty('--y', ev.clientY - r.top + 'px');
});

// Citation numbers come live from the Google Sheet; the page keeps its own number if the sheet is older or can't be reached.
const metrics = document.querySelector('.metrics');
if (metrics) {
  const count = (el, to) => {
    if (still) return void (el.textContent = to);
    const t0 = performance.now();
    requestAnimationFrame(function f(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 1100));
      el.textContent = Math.round(to * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(f);
    });
  };
  const values = fetch(metrics.dataset.sheet).then(r => r.ok ? r.text() : '').then(t => t.split('\n')[0].split(',').map(s => parseInt(s.replace(/"/g, '')))).catch(() => []);
  new IntersectionObserver(async ([en], io) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    let row = await values;
    // Ignore the sheet while it is behind the number written in index.html (taken from Google Scholar).
    if (!(row[1] >= parseInt(metrics.querySelector('[data-metric="1"]').textContent))) row = [];
    metrics.querySelectorAll('[data-metric]').forEach(el => {
      const n = row[el.dataset.metric] || parseInt(el.textContent);
      if (n) { el.parentElement.hidden = false; count(el, n); }
    });
  }).observe(metrics);
}

// Skills: show where each one was used
const used = document.getElementById('used');
document.querySelectorAll('[data-use]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-use]').forEach(o => o.setAttribute('aria-pressed', o === b));
  used.replaceChildren(b.textContent + ': ');
  b.dataset.use.split('|').forEach((l, i) => {
    const [href, text] = l.split('>');
    const a = Object.assign(document.createElement('a'), { href, textContent: text });
    used.append(i ? ', ' : '', a);
  });
}));

// Certificate search
const q = document.getElementById('q');
if (q) {
  q.closest('.find').hidden = false;
  const items = [...document.querySelectorAll('.certs figure')], out = document.getElementById('count');
  const run = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    items.forEach(f => f.hidden = !words.every(w => f.textContent.toLowerCase().includes(w)));
    document.querySelectorAll('.certgroup').forEach(g => g.hidden = !g.querySelector('figure:not([hidden])'));
    const n = items.filter(f => f.isConnected && !f.hidden).length;
    out.textContent = q.value ? (n ? `${n} found` : 'No match. Try a shorter word.') : '';
  };
  q.addEventListener('input', run);
}

// Highlight the section being read in the menu
const links = [...document.querySelectorAll('.top nav a[href^="index.html#"]')].filter(a => document.getElementById(a.hash.slice(1)));
if (links.length) {
  const io = new IntersectionObserver(es => es.forEach(en => {
    const a = links.find(l => l.hash === '#' + en.target.id);
    en.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }), { rootMargin: '-45% 0px -50%' });
  links.forEach(a => io.observe(document.getElementById(a.hash.slice(1))));
}

// Project cards lean toward the pointer
if (!still && matchMedia('(hover: hover)').matches) document.querySelectorAll('.tile').forEach(t => {
  t.addEventListener('pointermove', ev => {
    const r = t.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
    t.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg)`;
  });
  t.addEventListener('pointerleave', () => t.style.transform = '');
});

// Some of the linked photos have a plain white strip saved into the bottom. Trim it once the photo loads.
document.querySelectorAll('.shot img[src*="i.imgur.com"]').forEach(img => {
  const url = img.src, link = img.closest('a');
  const trim = () => {
    const probe = new Image(); probe.crossOrigin = 'anonymous';
    probe.onload = () => {
      const W = 100, H = Math.max(50, Math.round(probe.naturalHeight / probe.naturalWidth * W)), c = document.createElement('canvas');
      c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(probe, 0, 0, W, H);
      let d; try { d = g.getImageData(0, 0, W, H).data; } catch { return; }
      const white = y => { let n = 0; for (let x = 2; x < 88; x++) { const i = (y * W + x) * 4; if (Math.min(d[i], d[i + 1], d[i + 2]) > 244) n++; } return n >= 85; };
      let end = H; while (end > 1 && white(end - 1)) end--;
      const cut = 1 - end / H; if (cut < .03 || cut > .4) return;
      c.width = probe.naturalWidth; c.height = Math.floor(probe.naturalHeight * (end - 1) / H); c.getContext('2d').drawImage(probe, 0, 0);
      c.toBlob(b => { const clean = URL.createObjectURL(b); document.querySelectorAll('img').forEach(i => { if (i.src === url) i.src = clean; }); link.href = clean; }, 'image/jpeg', .92);
    };
    probe.src = url;
  };
  img.complete && img.naturalWidth ? trim() : img.addEventListener('load', trim, { once: true });
});

// If the browser is showing an old saved copy of this page, fetch the new one and reload once
(async () => {
  try {
    const have = document.documentElement.dataset.v, page = location.pathname.split('/').pop() || 'index.html';
    const now = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json())[page];
    if (!now || now === have || sessionStorage.getItem('fresh-' + page) === now) return;
    sessionStorage.setItem('fresh-' + page, now);
    await fetch(location.pathname, { cache: 'reload' });
    location.reload();
  } catch {}
})();
