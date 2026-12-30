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
    set = [...document.querySelectorAll(`.shot[data-group="${a.dataset.group}"]`)];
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
