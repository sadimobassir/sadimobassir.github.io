// Picks the 3D world, or the lighter 2D drive when 3D isn't available or motion is reduced.
(() => {
  const flat = () => { const s = document.createElement('script'); s.src = 'js/rover.js?v=14'; document.body.append(s); };
  let gl = false;
  try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch {}
  if (!gl || matchMedia('(prefers-reduced-motion: reduce)').matches) return flat();
  document.getElementById('drive').classList.add('live', 'world');
  import('./world.js?v=15').catch(err => {
    console.warn('3D drive unavailable', err);
    const s = document.getElementById('drive'), old = document.getElementById('mars');
    s.classList.remove('world'); s.querySelectorAll('.hud,.start,.tip,.stick').forEach(n => n.remove()); s.querySelector('.dots').replaceChildren();
    if (!s.querySelector('[data-hold]')) { const c = s.querySelector('.controls'); [[-1, '←', 'prepend'], [1, '→', 'append']].forEach(([d, t, m]) => { const b = document.createElement('button'); b.dataset.hold = d; b.textContent = t; b.setAttribute('aria-label', d < 0 ? 'Drive backward' : 'Drive forward'); c[m](b); }); }
    old.replaceWith(old.cloneNode()); flat();
  });
})();
