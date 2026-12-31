// Private editor. It reads the site's own pages through the GitHub API, edits them as documents,
// and publishes everything as one commit. The key is sent only to api.github.com.
const API = 'https://api.github.com/repos/sadimobassir/sadimobassir.github.io', NAME = 'site-admin-key', PAGES = ['index.html', 'projects.html', 'achievements.html'];
const $ = id => document.getElementById(id), msg = (t, bad) => { $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); };
const store = (s, v) => { try { v === null ? window[s].removeItem(NAME) : window[s].setItem(NAME, v); } catch {} };
const saved = () => { for (const s of ['sessionStorage', 'localStorage']) try { const v = window[s].getItem(NAME); if (v) return v; } catch {} return ''; };
let key = '', base = '', head = null, docs = {}, raw = {}, view = '', newView = '', tab = 'Home', run = 0, busy = false;
const dirty = new Set(), uploads = new Map(), openItems = new WeakSet();

/* ---------- GitHub ---------- */
async function gh(path, opt = {}, text) {
  let r; try { r = await fetch(API + path, { cache: 'no-store', method: opt.method || 'GET', body: opt.body && JSON.stringify(opt.body), headers: { Accept: text ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + key, 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch { throw Error('Could not reach GitHub. Check your connection and try again.'); }
  if (r.ok) return text ? r.text() : r.json();
  throw Object.assign(Error({ 401: 'GitHub did not accept this key. It may be mistyped or expired.', 403: 'This key cannot save changes. Set Contents to Read and write for this repository.', 404: 'This key cannot open the site’s repository. Check its repository access.' }[r.status] || 'GitHub returned an error (' + r.status + '). Try again.'), { status: r.status });
}
const parse = t => new DOMParser().parseFromString(t, 'text/html');
async function load() {
  const sha = (await gh('/git/ref/heads/main')).object.sha, h = await gh('/git/commits/' + sha);
  const got = await Promise.all([...PAGES, 'boards/settings.json'].map(f => gh('/contents/' + f + '?ref=' + sha, {}, true)));
  base = sha; head = h; PAGES.forEach((f, i) => { raw[f] = got[i]; docs[f] = parse(got[i]); });
  try { view = JSON.parse(got[3]).view; } catch { view = 'blocks'; } newView = view;
  dirty.clear(); uploads.clear(); draw(); state();
}
const state = () => { const d = dirty.size > 0; $('save').disabled = $('drop').disabled = !d || busy; $('undo').hidden = !(head && head.message.startsWith('Admin:') && head.parents.length === 1); $('undo').disabled = busy || d; };
const touch = f => { dirty.add(f); state(); if (!busy) msg('You have unpublished changes.'); };
const html = f => '<!DOCTYPE html>\n' + docs[f].documentElement.outerHTML + '\n';
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function commit(tree, message) {
  const c = await gh('/git/commits', { method: 'POST', body: { message, tree, parents: [base] } });
  try { await gh('/git/refs/heads/main', { method: 'PATCH', body: { sha: c.sha, force: false } }); }
  catch (e) { if (e.status === 422 || e.status === 409) throw Error('The site was changed somewhere else since you opened it. Copy any text you need, then reload this page.'); throw e; }
  base = c.sha; head = { message, parents: c.parents, tree: c.tree, sha: c.sha };
}
async function publish() {
  if (!dirty.size || busy) return; busy = true; run++; state(); msg('Publishing…'); $('edit').inert = true;
  try {
    if ((await gh('/git/ref/heads/main')).object.sha !== base) throw Error('The site was changed somewhere else since you opened it. Copy any text you need, then reload this page.');
    const stamp = Date.now().toString(36), files = [], out = {}, changed = PAGES.filter(f => dirty.has(f));
    changed.forEach(f => { docs[f].documentElement.dataset.v = stamp; out[f] = html(f); files.push({ path: f, mode: '100644', type: 'blob', content: out[f] }); });
    const all = Object.values(out).join('');
    for (const [path, blob] of uploads) if (all.includes(path)) files.push({ path, mode: '100644', type: 'blob', sha: (await gh('/git/blobs', { method: 'POST', body: { content: await b64(blob), encoding: 'base64' } })).sha });
    if (dirty.has('settings')) files.push({ path: 'boards/settings.json', mode: '100644', type: 'blob', content: JSON.stringify({ view: newView }) + '\n' });
    const ver = { stamp }; PAGES.forEach(f => ver[f] = docs[f].documentElement.dataset.v);
    files.push({ path: 'version.json', mode: '100644', type: 'blob', content: JSON.stringify(ver) + '\n' });
    const t = await gh('/git/trees', { method: 'POST', body: { base_tree: head.tree.sha, tree: files } });
    await commit(t.sha, 'Admin: update ' + [...dirty].map(f => ({ 'index.html': 'home', 'projects.html': 'projects', 'achievements.html': 'achievements', settings: 'BMS view' }[f])).join(', '));
    Object.assign(raw, out); view = newView; dirty.clear(); uploads.forEach((b, p) => all.includes(p) || uploads.delete(p)); msg('Published. It should be live in a minute or two.'); waitLive(stamp);
  } catch (e) { e.status === 401 ? signOut(e.message, true) : msg(e.message, true); }
  busy = false; $('edit').inert = false; state();
}
async function undo() {
  if (busy || dirty.size || !confirm('Undo the last publish? The site goes back to how it was before it.')) return; busy = true; run++; state(); msg('Undoing…');
  try {
    if ((await gh('/git/ref/heads/main')).object.sha !== base) throw Error('The site was changed somewhere else since you opened it. Reload this page first.');
    const old = await gh('/git/commits/' + head.parents[0].sha), stamp = Date.now().toString(36), at = '?ref=' + old.sha, files = [], ver = { stamp };
    for (const f of PAGES) { const d = parse(await gh('/contents/' + f + at, {}, true)); d.documentElement.dataset.v = ver[f] = stamp; files.push({ path: f, mode: '100644', type: 'blob', content: '<!DOCTYPE html>\n' + d.documentElement.outerHTML + '\n' }); }
    files.push({ path: 'version.json', mode: '100644', type: 'blob', content: JSON.stringify(ver) + '\n' });
    const t = await gh('/git/trees', { method: 'POST', body: { base_tree: old.tree.sha, tree: files } });
    await commit(t.sha, 'Undo: ' + head.message.slice(7)); await load(); msg('Undone. It should be live in a minute or two.'); waitLive(stamp);
  } catch (e) { msg(e.message, true); }
  busy = false; state();
}
async function waitLive(stamp) {
  const id = ++run;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 6000)); if (id !== run) return;
    try { if ((await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).stamp === stamp) { if (id === run && !dirty.size) msg('Live now.'); return; } } catch {}
  }
  if (id === run && !dirty.size) msg('Published. GitHub is taking longer than usual, so check the site again soon.');
}

/* ---------- Small helpers ---------- */
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const btn = (t, f, c = 'plain') => { const b = h('button', { type: 'button', className: c, textContent: t }); b.addEventListener('click', f); return b; };
const mk = (d, tag, attrs = {}, ...kids) => { const e = d.createElement(tag); for (const k in attrs) if (attrs[k] !== null) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
const goodUrl = u => /^(https?:\/\/|mailto:)\S+$/i.test(u) || /^(#|[\w-]+\.html|images\/|boards\/)[^\s:]*$/i.test(u);
// Text with links is edited as: text [link](address)
const plain = el => [...el.childNodes].every(n => n.nodeType === 3 || (n.nodeName === 'A' && !n.children.length));
const rich = el => [...el.childNodes].map(n => n.nodeName === 'A' ? `[${n.textContent}](${n.getAttribute('href')})` : n.textContent).join('').trim();
function setRich(el, t) {
  const d = el.ownerDocument, out = []; let at = 0;
  for (const m of t.matchAll(/\[([^\]]+)\]\(([^()\s]+)\)/g)) if (goodUrl(m[2])) { out.push(t.slice(at, m.index), mk(d, 'a', { href: m[2] }, m[1])); at = m.index + m[0].length; }
  out.push(t.slice(at)); el.replaceChildren(...out.filter(x => x !== ''));
}
const slug = t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
function field(label, value, on, o = {}) {
  const i = h(o.area ? 'textarea' : 'input', { value }); if (o.area) i.rows = o.rows || Math.min(12, Math.max(3, Math.ceil(value.length / 70) + 1)); else i.type = o.type || 'text'; if (o.ph) i.placeholder = o.ph;
  i.addEventListener('input', () => { if (o.check && i.value.trim() && !o.check(i.value.trim())) { i.setCustomValidity(o.bad || 'Check this address.'); i.reportValidity(); return; } i.setCustomValidity(''); on(i.value.trim()); });
  return h('label', { className: 'f' }, label, o.hint && h('small', { textContent: o.hint }), i);
}
const LINK = 'To add a link, write [text](https://address)';
const richField = (f, label, el, o = {}) => el && plain(el) ? field(label, rich(el), v => { setRich(el, v); o.after?.(); touch(f); }, { hint: LINK, area: true, ...o }) : null;
// Title that may be a link
function titleLink(f, el, label = 'Title') {
  const set = (t, u) => { const d = el.ownerDocument; el.replaceChildren(u ? mk(d, 'a', { href: u }, t) : t); touch(f); }; let t = el.textContent, u = el.querySelector('a')?.getAttribute('href') || '';
  return [field(label, t, v => set(t = v, u)), field('Link', u, v => set(t, u = v), { hint: 'Optional', check: goodUrl, bad: 'Start the address with https://' })];
}
function paras(f, label, get, make) {
  return field(label, get().map(rich).join('\n\n'), v => { const old = get(), list = v.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean); const made = list.map(t => { const p = old[0].ownerDocument.createElement('p'); setRich(p, t); return p; }); if (!made.length) made.push(old[0].ownerDocument.createElement('p')); old[0].before(...made); old.forEach(p => p.remove()); touch(f); }, { area: true, hint: 'Leave an empty line between paragraphs. ' + LINK });
}
// Editable list: open an item to change it, move it or delete it
function list(f, o) {
  const box = h('div'); const paint = () => {
    const els = o.items(); box.replaceChildren(...els.map((el, i) => {
      const s = h('summary', { textContent: o.name(el) || 'Untitled' }), body = h('div', { className: 'in' }), d = h('details', { className: 'item' }, s, body), lock = o.locked?.(el, i);
      const fill = () => {
        const mv = n => { const l = o.items(), j = l.indexOf(el), t = l[j + n]; if (!t || o.locked?.(t, j + n)) return; n < 0 ? t.before(el) : t.after(el); o.after?.(); touch(f); paint(); };
        body.replaceChildren(...o.fields(el, paint).flat().filter(Boolean), h('div', { className: 'row' }, !lock && i > 0 && btn('Move up', () => mv(-1)), !lock && i < els.length - 1 && btn('Move down', () => mv(1)), !lock && els.length > (o.min || 0) && btn('Delete', () => { if (confirm('Delete “' + (o.name(el) || 'this item') + '”?')) { o.remove ? o.remove(el) : el.remove(); o.after?.(); touch(f); paint(); } }, 'del')));
      };
      body.addEventListener('input', () => { s.textContent = o.name(el) || 'Untitled'; });
      d.addEventListener('toggle', () => { if (d.open) { openItems.add(el); if (!body.children.length) fill(); } else openItems.delete(el); });
      if (openItems.has(el)) { d.open = true; fill(); } return d;
    }), ...(o.add ? [btn(o.addText, async () => { const el = await o.add(); if (!el) return; openItems.add(el); o.after?.(); touch(f); paint(); })] : []));
  }; paint(); return box;
}

/* ---------- Photos ---------- */
const pick = () => new Promise(ok => { const i = h('input', { type: 'file', accept: 'image/*' }); i.addEventListener('change', () => ok(i.files[0])); i.addEventListener('cancel', () => ok(null)); i.click(); });
async function photo(name, small) {
  const file = await pick(); if (!file) return null; let bmp; try { bmp = await createImageBitmap(file); } catch { msg('That file could not be opened as a photo. Use a JPG, PNG or WebP image.', true); return null; }
  const fit = async (max, path) => { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); uploads.set(path, await new Promise(r => c.toBlob(r, 'image/jpeg', .86))); return { path, w: c.width, h: c.height }; };
  const p = 'images/uploads/' + slug(name) + '-' + Date.now().toString(36); return { full: await fit(small ? 400 : 1600, p + '.jpg'), thumb: small ? null : await fit(720, p + '-thumb.jpg') };
}
const src = u => uploads.has(u) ? URL.createObjectURL(uploads.get(u)) : u || '';
const thumb = (u, ...kids) => h('div', { className: 'pic' }, h('img', { src: src(u), alt: '' }), h('div', {}, ...kids));
const putImg = (img, p) => { img.setAttribute('src', p.path); img.setAttribute('width', p.w); img.setAttribute('height', p.h); };

/* ---------- Shared pieces ---------- */
const D = () => docs['index.html'], P = () => docs['projects.html'], A = () => docs['achievements.html'];
const H = 'index.html', PR = 'projects.html', AC = 'achievements.html';
const LOGO = { alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onload: 'this.previousSibling.remove();this.onload=null', onerror: 'this.remove()' };
// One organisation with several roles, newest first
const mkRole = (t, x, w) => mk(D(), 'div', { class: 'role', role: 'listitem' }, mk(D(), 'div', {}, mk(D(), 'h4', {}, t), ...(x ? [mk(D(), 'p', {}, x)] : [])), mk(D(), 'span', { class: 'when' }, w));
function groupFields(li, again) {
  const box = li.querySelector('.roles'), logos = li.querySelector('.logos'), when = li.querySelector(':scope > .when'), p = li.querySelector(':scope > div:nth-child(2) > p');
  return [titleLink(H, li.querySelector('h3'), 'Organisation'), p && richField(H, 'Line under it', p), field('All years', when.textContent, v => { when.textContent = v; touch(H); }),
    h('strong', { textContent: 'Roles, newest first' }),
    list(H, { items: () => [...box.children], min: 1, name: r => r.querySelector('h4').textContent, addText: 'Add role', add: () => { const r = mkRole('New role', '', String(new Date().getFullYear())); box.prepend(r); return r; },
      fields: (r, redo) => { const w = r.querySelector('.when'), n = r.querySelector('p'), lg = r.querySelector('.logo'); return [titleLink(H, r.querySelector('h4')), field('Team or note', n ? rich(n) : '', v => { let e = r.querySelector('p'); if (!v) e?.remove(); else { if (!e) r.querySelector('div').append(e = mk(D(), 'p')); setRich(e, v); } touch(H); }, { hint: 'Optional. ' + LINK }), field('Year or dates', w.textContent, v => { w.textContent = v; touch(H); }), thumb(lg?.querySelector('img')?.getAttribute('src'), h('p', { textContent: 'Logo beside this role, optional' }), h('div', { className: 'row' }, btn(lg ? 'Replace logo' : 'Add logo', async () => { const n = await photo('logo', true); if (!n) return; lg?.remove(); r.append(mk(D(), 'span', { class: 'logo', 'aria-hidden': 'true' }, mk(D(), 'b', {}, ''), mk(D(), 'img', { src: n.full.path, ...LOGO }))); touch(H); redo(); }), lg && btn('Remove logo', () => { lg.remove(); touch(H); redo(); }, 'del')))]; } }),
    h('strong', { textContent: 'Logos', style: 'display:block;margin-top:16px' }), ...[...logos.children].map(s => thumb(s.querySelector('img')?.getAttribute('src'), h('div', { className: 'row' }, btn('Replace logo', async () => { const n = await photo('logo', true); if (!n) return; s.replaceChildren(mk(D(), 'b', {}, ''), mk(D(), 'img', { src: n.full.path, ...LOGO })); touch(H); again(); }), logos.children.length > 1 && btn('Remove', () => { s.remove(); touch(H); again(); }, 'del')))),
    btn('Add logo', async () => { const n = await photo('logo', true); if (!n) return; logos.append(mk(D(), 'span', { class: 'logo', 'aria-hidden': 'true' }, mk(D(), 'b', {}, ''), mk(D(), 'img', { src: n.full.path, ...LOGO }))); touch(H); again(); }), h('p')];
}
function toGroup(li) {
  const w = li.querySelector('.when'), old = mkRole('', '', w.textContent), more = li.querySelector('p:not(.pos)');
  old.querySelector('h4').append(...li.querySelector('.pos').childNodes); if (more) old.querySelector('div').append(more); li.className = 'group';
  li.replaceChildren(mk(D(), 'div', { class: 'logos' }, li.querySelector('.logo')), mk(D(), 'div', {}, li.querySelector('h3')), w, mk(D(), 'div', { class: 'roles', role: 'list' }, mkRole('New role', '', String(new Date().getFullYear())), old));
}
function rows(id, what) {
  const ul = D().querySelector('#' + id + ' .rows');
  return list(H, { items: () => [...ul.children], name: li => li.querySelector('h3').textContent, addText: 'Add ' + what,
    add: () => { const d = D(), li = mk(d, 'li', {}, mk(d, 'span', { class: 'logo', 'aria-hidden': 'true' }, mk(d, 'b', {}, 'NEW')), mk(d, 'div', {}, mk(d, 'h3', {}, ul.querySelector('.pos') && id !== 'education' ? 'Organisation' : 'New ' + what), ul.querySelector('.pos') ? mk(d, 'p', { class: 'pos' }, id === 'education' ? 'Institution' : 'Your position') : mk(d, 'p', {}, 'Description')), mk(d, 'span', { class: 'when' }, String(new Date().getFullYear()))); ul.prepend(li); return li; },
    fields: (li, again) => { if (li.classList.contains('group')) return groupFields(li, again); const logo = li.querySelector('.logo'), b = logo.querySelector('b'), img = logo.querySelector('img'), when = li.querySelector('.when');
      const pos = li.querySelector('.pos'), more = li.querySelector('p:not(.pos)');
      return [titleLink(H, li.querySelector('h3'), !pos ? 'Title' : id === 'education' ? 'Degree or certificate' : 'Organisation'), pos && richField(H, id === 'education' ? 'Institution' : 'Position', pos, { area: false }), pos && !more ? btn('Add a description', () => { pos.after(mk(D(), 'p', {}, 'Description')); touch(H); again(); }) : null, more && richField(H, 'Description', more), pos && !more ? h('p') : null, when && field('Year or dates', when.textContent, v => { when.textContent = v; touch(H); }), b && field('Short name in the logo box', b.textContent, v => { b.textContent = v.slice(0, 6); touch(H); }, { hint: 'Shown when there is no logo image' }),
        thumb(img?.getAttribute('src'), btn(img ? 'Replace logo' : 'Add logo', async () => { const p = await photo('logo', true); if (!p) return; const n = mk(D(), 'img', { src: p.full.path, ...LOGO }); img?.remove(); if (!logo.querySelector('b')) logo.append(mk(D(), 'b', {}, '')); logo.append(n); touch(H); again(); })), pos && id !== 'education' && h('p', {}, btn('Add another role at this organisation', () => { toGroup(li); touch(H); again(); }))]; } });
}
const links = sel => [...D().querySelectorAll(sel)].map(a => field(a.textContent.trim() + ' link', a.getAttribute('href'), v => { a.setAttribute('href', v); touch(H); }, { check: goodUrl, bad: 'Start the address with https://' }));
const count = () => { const a = D().querySelector('#projects .head a'), n = 'All ' + P().querySelectorAll('article.project').length + ' projects'; if (a && a.textContent !== n) { a.textContent = n; touch(H); } };

/* ---------- Tabs ---------- */
const TABS = {
  Home() {
    const d = D(), typed = d.getElementById('typed'), tiles = () => [...d.querySelectorAll('.tiles .tile')], sk = d.querySelector('dl.skills'), cv = d.querySelector('.cvbox'), cvId = () => cv.querySelector('iframe').getAttribute('src').match(/\/d\/([\w-]+)/)?.[1], cite = d.querySelector('[data-metric="1"]'), mail = d.querySelector('#contact .mail a');
    const big = () => tiles().forEach((t, i) => t.classList.toggle('big', i === 0));
    return ['Introduction',
      field('Rotating words after “I work on”', typed.dataset.words.split('|').join(', '), v => { const w = v.split(',').map(x => x.trim()).filter(Boolean); if (!w.length) return; typed.dataset.words = w.join('|'); typed.textContent = w[0]; touch(H); }, { hint: 'Separate them with commas' }),
      richField(H, 'Short introduction', d.querySelector('.hero .lead')), paras(H, 'About me', () => [...d.querySelectorAll('#about .prose > p')]),
      'Projects on the homepage', h('p', { textContent: 'The first one is shown large. Five fit best.' }),
      list(H, { items: tiles, min: 1, after: big, name: t => t.querySelector('h3').textContent, addText: 'Add a project to the homepage',
        add: async () => { const have = tiles().map(t => t.getAttribute('href').split('#')[1]), left = [...P().querySelectorAll('article.project')].filter(a => !have.includes(a.id)); if (!left.length) { msg('Every project is already on the homepage.', true); return null; }
          const id = await choose('Which project?', left.map(a => [a.id, a.querySelector('h2').textContent])); if (!id) return null; const a = P().getElementById(id), im = a.querySelector('.media .shot img, .media .video img'), t = mk(d, 'a', { class: 'tile', href: 'projects.html#' + id }, mk(d, 'img', { src: im?.getAttribute('src') || 'images/share.jpg', alt: '', loading: 'lazy' }), mk(d, 'h3', {}, a.querySelector('h2').textContent), mk(d, 'p', {}, a.querySelector('.meta')?.textContent || '')); d.querySelector('.tiles').append(t); return t; },
        fields: (t, again) => { const im = t.querySelector('img'), p = t.querySelector('p'); return [field('Title', t.querySelector('h3').textContent, v => { t.querySelector('h3').textContent = v; touch(H); }), field('Short text', p.textContent, v => { p.textContent = v; touch(H); }), im.id === 'bmscover' ? h('p', { textContent: 'This photo follows the BMS boards setting.' }) : thumb(im.getAttribute('src'), btn('Replace photo', async () => { const n = await photo('home'); if (!n) return; putImg(im, n.full); touch(H); again(); }))]; } }),
      'Research', cite && field('Total citations', cite.textContent, v => { if (/^\d+$/.test(v)) { cite.textContent = v; touch(H); } }, { hint: 'Your Google Sheet replaces this when it has an equal or higher number' }),
      list(H, { items: () => [...d.querySelectorAll('.pubs > li')], name: l => l.querySelector('h3').textContent, addText: 'Add publication', add: () => { const li = mk(d, 'li', {}, mk(d, 'h3', {}, 'New publication'), mk(d, 'p', { class: 'meta' }, 'Journal or conference, year')); d.querySelector('.pubs').prepend(li); return li; }, fields: l => [titleLink(H, l.querySelector('h3')), richField(H, 'Where and when', l.querySelector('p'), { area: false })] }),
      'Work', rows('experience', 'job'), 'Judging and instruction', rows('judging', 'event'), 'Extracurricular activities', rows('activities', 'activity'), 'Education', rows('education', 'degree'),
      'Skills', list(H, { items: () => [...sk.children], name: g => g.querySelector('dt').textContent, addText: 'Add skill group', add: () => { const g = mk(d, 'div', {}, mk(d, 'dt', {}, 'New group'), mk(d, 'dd', {}, mk(d, 'ul', { class: 'chips' }))); sk.append(g); return g; },
        fields: g => { const ul = g.querySelector('ul'), was = new Map([...ul.children].map(l => [l.textContent.trim().toLowerCase(), l])); return [field('Group name', g.querySelector('dt').textContent, v => { g.querySelector('dt').textContent = v; touch(H); }), field('Skills', [...ul.children].map(l => l.textContent.trim()).join(', '), v => { ul.replaceChildren(...v.split(',').map(x => x.trim()).filter(Boolean).map(x => was.get(x.toLowerCase()) || mk(d, 'li', {}, x))); touch(H); }, { area: true, hint: 'Separate them with commas' })]; } }),
      'CV', field('Google Drive link to your CV', 'https://drive.google.com/file/d/' + cvId() + '/view', v => { const n = v.match(/(?:\/d\/|[?&]id=)([\w-]{20,})/)?.[1], o = cvId(); if (!n || n === o) return; cv.querySelectorAll('[src],[href]').forEach(e => ['src', 'href'].forEach(k => e.hasAttribute(k) && e.setAttribute(k, e.getAttribute(k).replace(o, n)))); touch(H); }, { hint: 'In Drive, share the file as “Anyone with the link” first', check: v => /(?:\/d\/|[?&]id=)[\w-]{20,}/.test(v), bad: 'Paste the full Google Drive link.' }),
      'Contact', field('Email', mail.textContent, v => { mail.textContent = v; d.querySelectorAll('#contact a[href^="mailto:"]').forEach(a => a.setAttribute('href', 'mailto:' + v)); d.getElementById('copy').dataset.copy = v; touch(H); }, { check: v => /^\S+@\S+\.\S+$/.test(v), bad: 'Enter a full email address.' }), ...links('#contact a.prof'), ...links('#research a.prof')];
  },
  Projects() {
    const d = P(), wrap = d.querySelector('article.project').parentNode, all = () => [...d.querySelectorAll('article.project')];
    const slides = a => { let t = a.querySelector('.track, .screens'); if (!t) { t = mk(d, 'div', { class: 'track', tabindex: '0' }); let m = a.querySelector('.media'); if (!m) a.append(m = mk(d, 'div', { class: 'media' })); m.prepend(mk(d, 'div', { class: 'slider', role: 'region', 'aria-label': a.querySelector('h2').textContent + ': photos and videos' }, t)); } return t; };
    const caption = (s, v) => { s.querySelector('figcaption').textContent = v; const l = s.querySelector('a'), im = s.querySelector('img'); if (l.dataset.video) l.setAttribute('aria-label', 'Play video: ' + v); else { l.dataset.caption = v; im?.setAttribute('alt', v); } };
    const shot = (a, p, cap) => { const strip = a.querySelector('.screens'), im = mk(d, 'img', { alt: cap, loading: 'lazy' }); putImg(im, strip ? p.thumb : p.full); return mk(d, 'figure', strip ? {} : { class: 'slide' }, mk(d, 'a', { class: strip ? 'shot' : 'shot main', href: p.full.path, 'data-group': a.id, 'data-caption': cap }, im), mk(d, 'figcaption', {}, cap)); };
    return ['All projects', list(PR, { items: all, min: 1, name: a => a.querySelector('h2').textContent, addText: 'Add project', after: count,
      remove: a => { a.remove(); D().querySelectorAll('.tile[href="projects.html#' + a.id + '"]').forEach(t => { t.remove(); touch(H); }); D().querySelectorAll('.tiles .tile').forEach((t, i) => t.classList.toggle('big', i === 0)); },
      add: () => { const id = 'p-' + Date.now().toString(36), a = mk(d, 'article', { class: 'project', id, 'data-tag': 'circuits' }, mk(d, 'div', { class: 'info' }, mk(d, 'h2', {}, 'New project'), mk(d, 'p', { class: 'meta' }, 'Personal project, ' + new Date().getFullYear()), mk(d, 'p', {}, 'Describe the project here.')), mk(d, 'div', { class: 'media' })); wrap.prepend(a, '\n'); return a; },
      fields: (a, again) => { const h2 = a.querySelector('h2'), meta = a.querySelector('.meta'), track = a.querySelector('.track, .screens'), figs = () => track ? [...track.children] : [];
        const kind = h('select'); [['robots', 'Rovers and robots'], ['circuits', 'Circuits and power'], ['ml', 'Machine learning']].forEach(([v, t]) => kind.append(h('option', { value: v, textContent: t, selected: a.dataset.tag === v }))); kind.addEventListener('change', () => { a.dataset.tag = kind.value; touch(PR); });
        return [field('Title', h2.textContent, v => { h2.textContent = v; touch(PR); }, { hint: 'The homepage title is edited in the Home tab' }), meta && field('Line under the title', meta.textContent, v => { meta.textContent = v; touch(PR); }), h('label', { className: 'f' }, 'Type', kind),
          a.id === 'bmsboards' && newView === 'full' ? h('p', { textContent: 'While Full layouts is on, this description comes from the full layouts file. The text below shows with Block diagrams.' }) : null,
          paras(PR, 'Description', () => [...a.querySelectorAll('.info > p:not(.meta)')]),
          a.querySelector('.demo') && h('p', { textContent: 'This project also has an interactive demo. It stays as it is, and is removed only if you delete the project.' }),
          h('strong', { textContent: 'Photos and videos' }),
          ...figs().map(s => { const l = s.querySelector('a'), im = s.querySelector('img'); return thumb(im?.getAttribute('src'), field(l.dataset.video ? 'Video caption' : 'Photo caption', s.querySelector('figcaption').textContent, v => { caption(s, v); touch(PR); }), h('div', { className: 'row' },
            !l.dataset.video && btn('Replace', async () => { const p = await photo(a.id); if (!p) return; l.setAttribute('href', p.full.path); putImg(im, track.classList.contains('screens') ? p.thumb : p.full); touch(PR); again(); }), s.previousElementSibling && btn('Move earlier', () => { s.previousElementSibling.before(s); touch(PR); again(); }),
            btn('Remove', () => { if (!confirm('Remove this ' + (l.dataset.video ? 'video' : 'photo') + '?')) return; s.remove(); if (!track.children.length) (track.closest('.slider') || track).remove(); touch(PR); again(); }, 'del'))); }),
          h('div', { className: 'row', style: 'margin:12px 0 20px' }, btn('Add photo', async () => { const p = await photo(a.id); if (!p) return; slides(a).append(shot(a, p, h2.textContent)); touch(PR); again(); }),
            !a.querySelector('.screens') && btn('Add YouTube video', () => { const u = prompt('Paste the YouTube link'); if (!u) return; const v = u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/)?.[1]; if (!v) return msg('That does not look like a YouTube link.', true);
              slides(a).append(mk(d, 'figure', { class: 'slide' }, mk(d, 'a', { class: 'video', href: 'https://www.youtube.com/watch?v=' + v, 'data-video': v, 'aria-label': 'Play video: ' + h2.textContent }, mk(d, 'img', { src: 'https://i.ytimg.com/vi/' + v + '/hqdefault.jpg', alt: '', loading: 'lazy' }), mk(d, 'span', {}, 'Play video')), mk(d, 'figcaption', {}, h2.textContent))); touch(PR); again(); }))]; } })];
  },
  Achievements() {
    const d = A(), parts = [...d.querySelectorAll('.pcb .part')], res = d.getElementById('results'), old = [...d.querySelectorAll('ul.results')].find(u => u !== res);
    const results = (ul, board) => list(AC, { items: () => [...ul.children], name: l => l.children[0].textContent + ', ' + l.children[1].textContent, addText: 'Add result', locked: (_, i) => board && i < parts.length,
      add: () => { const li = mk(d, 'li', board ? { 'data-k': 'other' } : {}, mk(d, 'strong', {}, '1st'), mk(d, 'span', {}, 'New result')); ul.append(li); return li; },
      fields: l => { const i = [...ul.children].indexOf(l), on = board && i < parts.length, out = [on ? h('p', { textContent: 'This result is part of the circuit board above, so its place and position stay fixed. You can change its text.' }) : field('Place or award', l.children[0].textContent, v => { l.children[0].textContent = v; touch(AC); }), field('Competition', l.children[1].textContent, v => { l.children[1].textContent = v; if (on) { parts[i].dataset.name = v; parts[i].setAttribute('aria-label', parts[i].dataset.rank + ': ' + v); } touch(AC); })];
        if (board && !on) { const s = h('select'); [['rover', 'Mars rovers'], ['race', 'Racing'], ['space', 'Space science'], ['other', 'Quizzes and hackathons']].forEach(([v, t]) => s.append(h('option', { value: v, textContent: t, selected: l.dataset.k === v }))); s.addEventListener('change', () => { l.dataset.k = s.value; touch(AC); }); out.push(h('label', { className: 'f' }, 'Type', s)); } return out; } });
    const sync = (g, t, x) => { const c = g.querySelector('figcaption'), all = t + (x ? '. ' + x : ''); c.replaceChildren(mk(d, 'strong', {}, t), x); g.querySelector('a').dataset.caption = all; g.querySelector('img').setAttribute('alt', all); touch(AC); };
    const certs = box => list(AC, { items: () => [...box.children], name: g => g.querySelector('figcaption strong').textContent, addText: 'Add certificate',
      add: async () => { const p = await photo('certificate'); if (!p) return null; const im = mk(d, 'img', { alt: 'New certificate', loading: 'lazy' }); putImg(im, p.thumb); const g = mk(d, 'figure', { id: 'c-' + Date.now().toString(36) }, mk(d, 'a', { class: 'shot', href: p.full.path, 'data-group': 'c', 'data-caption': 'New certificate' }, im), mk(d, 'figcaption', {}, mk(d, 'strong', {}, 'New certificate'))); box.prepend(g); return g; },
      remove: g => { d.querySelectorAll('a[href="#' + g.id + '"]').forEach(a => { if (a.closest('.results')) a.replaceWith(mk(d, 'span', {}, a.textContent)); }); parts.forEach(p => { if (p.dataset.cert === g.id) p.removeAttribute('data-cert'); }); g.remove(); },
      fields: (g, again) => { const c = g.querySelector('figcaption'), im = g.querySelector('img'); let t = c.querySelector('strong').textContent, x = c.textContent.slice(t.length); return [field('Title', t, v => sync(g, t = v, x)), field('Details', x, v => sync(g, t, x = v), { area: true, rows: 2 }), thumb(im.getAttribute('src'), btn('Replace photo', async () => { const p = await photo('certificate'); if (!p) return; g.querySelector('a').setAttribute('href', p.full.path); putImg(im, p.thumb); touch(AC); again(); }))]; } });
    return ['Results', results(res, true), ...(old ? ['Before university', results(old, false)] : []), ...[...d.querySelectorAll('.certgroup')].flatMap(s => [s.querySelector('h2').textContent, certs(s.querySelector('.certs'))])];
  },
  'BMS boards'() {
    const o = (v, t, x) => { const i = h('input', { type: 'radio', name: 'view', value: v, checked: newView === v }); i.addEventListener('change', () => { newView = v; if (v === view) { dirty.delete('settings'); state(); msg(dirty.size ? 'You have unpublished changes.' : ''); } else touch('settings'); }); return h('label', { className: 'opt' }, i, h('div', {}, t, h('span', { textContent: x }))); };
    return ['What the Smart BMS boards project shows', o('full', 'Full layouts', 'Real PCB layouts, chip names and target current.'), o('blocks', 'Block diagrams', 'Simplified diagrams without design details.')];
  }
};
function choose(title, opts) {
  return new Promise(ok => { const s = h('select', { ariaLabel: title }); opts.forEach(([v, t]) => s.append(h('option', { value: v, textContent: t }))); let r = null;
    const d = h('dialog', { style: 'height:auto;width:min(420px,92vw)' }, h('div', { className: 'in', style: 'padding:20px' }, h('strong', { textContent: title }), s, h('div', { className: 'row', style: 'padding:16px 0 0' }, btn('Add', () => { r = s.value; d.close(); }, ''), btn('Cancel', () => d.close())))); d.addEventListener('close', () => { d.remove(); ok(r); }); document.body.append(d); d.showModal(); });
}
function draw() {
  $('tabs').replaceChildren(...Object.keys(TABS).map(t => { const b = btn(t, () => { tab = t; draw(); scrollTo(0, 0); }, ''); b.setAttribute('aria-pressed', t === tab); return b; }));
  $('edit').replaceChildren(...TABS[tab]().flat().filter(Boolean).map(x => typeof x === 'string' ? h('h2', { textContent: x }) : x));
}

/* ---------- Preview, sign in and buttons ---------- */
function preview() {
  const f = { Home: H, Projects: PR, Achievements: AC, 'BMS boards': PR }[tab], d = parse(html(f)); d.querySelectorAll('script').forEach(s => s.remove());
  d.querySelectorAll('[src],[href]').forEach(e => ['src', 'href'].forEach(k => { const v = e.getAttribute(k); if (v && uploads.has(v)) e.setAttribute(k, src(v)); })); d.querySelectorAll('img').forEach(i => i.removeAttribute('loading'));
  $('pf').srcdoc = '<!DOCTYPE html>' + d.documentElement.outerHTML; $('pv').showModal();
}
function signOut(text, bad) { run++; key = ''; store('sessionStorage', null); store('localStorage', null); $('key').value = ''; dirty.clear(); uploads.clear(); $('panel').hidden = $('acts').hidden = true; $('edit').replaceChildren(); $('login').hidden = false; msg(text || '', bad); }
async function signIn(k, keep) {
  key = k; msg('Opening your site…');
  try { await load(); if (keep !== undefined) store(keep ? 'localStorage' : 'sessionStorage', k); $('key').value = ''; $('login').hidden = true; $('panel').hidden = $('acts').hidden = false; msg(''); }
  catch (e) { e.status ? signOut(e.message, true) : msg(e.message, true); }
}
$('lf').addEventListener('submit', e => { e.preventDefault(); const k = $('key').value.trim(); if (/^[\w-]+$/.test(k)) signIn(k, $('keep').checked); else msg('That does not look like a GitHub key.', true); });
$('save').addEventListener('click', publish); $('undo').addEventListener('click', undo); $('prev').addEventListener('click', preview); $('pc').addEventListener('click', () => $('pv').close());
$('drop').addEventListener('click', () => { if (!confirm('Discard all unpublished changes?')) return; PAGES.forEach(f => docs[f] = parse(raw[f])); newView = view; dirty.clear(); draw(); state(); msg('Changes discarded.'); });
$('out').addEventListener('click', () => { if (!dirty.size || confirm('Sign out and lose your unpublished changes?')) signOut('Signed out.'); });
addEventListener('beforeunload', e => { if (dirty.size) e.preventDefault(); });
if (saved()) signIn(saved());
