// Private admin: edits boards/settings.json through the GitHub API with the owner's own key.
// The key is sent only to api.github.com and is never written to the site.
const API = 'https://api.github.com/repos/sadimobassir/sadimobassir.github.io/contents/boards/settings.json', NAME = 'site-admin-key';
const $ = id => document.getElementById(id), msg = (t, bad) => { $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); };
const store = (s, v) => { try { v === null ? s.removeItem(NAME) : s.setItem(NAME, v); } catch {} };
const saved = () => { for (const s of ['sessionStorage', 'localStorage']) try { const v = window[s].getItem(NAME); if (v) return v; } catch {} return ''; };
let key = '', sha = '', view = '', run = 0;

async function api(opt = {}) {
  let r; try { r = await fetch(API + (opt.method ? '' : '?t=' + Date.now()), { ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + key, 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch { throw Error('Could not reach GitHub. Check your connection and try again.'); }
  if (r.ok) return r.json();
  throw Object.assign(Error({ 401: 'GitHub did not accept this key. It may be mistyped or expired.', 403: 'This key cannot save changes. Set Contents to Read and write for this repository.', 404: 'This key cannot open the site’s repository. Check its repository access.', 409: 'The setting was changed somewhere else. It has been reloaded, so choose again.' }[r.status] || 'GitHub returned an error (' + r.status + '). Try again.'), { status: r.status });
}
async function load() {
  const d = await api(); sha = d.sha; try { view = JSON.parse(atob(d.content.replace(/\s/g, ''))).view; } catch { view = 'blocks'; }
  document.querySelectorAll('[name=view]').forEach(i => i.checked = i.value === view); $('save').disabled = true;
}
function signOut(text, bad) { run++; key = ''; store(sessionStorage, null); store(localStorage, null); $('key').value = ''; $('panel').hidden = true; $('login').hidden = false; msg(text || '', bad); }
async function signIn(k, keep) {
  key = k; msg('Signing in…');
  try { await load(); if (keep !== undefined) store(keep ? localStorage : sessionStorage, k); $('key').value = ''; $('login').hidden = true; $('panel').hidden = false; msg(''); }
  catch (e) { e.status ? signOut(e.message, true) : msg(e.message, true); }
}
async function waitLive(want) {
  const id = ++run;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 6000)); if (id !== run) return;
    try { if ((await (await fetch('boards/settings.json?t=' + Date.now(), { cache: 'no-store' })).json()).view === want) return msg('Live now.'); } catch {}
    if (id !== run) return;
  }
  msg('Saved. GitHub is taking longer than usual, so check the site again soon.');
}
$('lf').addEventListener('submit', e => { e.preventDefault(); const k = $('key').value.trim(); if (/^[\w-]+$/.test(k)) signIn(k, $('keep').checked); else msg('That does not look like a GitHub key.', true); });
$('pf').addEventListener('change', () => { $('save').disabled = new FormData($('pf')).get('view') === view; });
$('pf').addEventListener('submit', async e => {
  e.preventDefault(); const want = new FormData($('pf')).get('view'); if (want === view) return; $('save').disabled = true; run++; msg('Saving…');
  try {
    const d = await api({ method: 'PUT', body: JSON.stringify({ message: 'Show BMS boards as ' + (want === 'full' ? 'full layouts' : 'block diagrams'), content: btoa(JSON.stringify({ view: want }) + '\n'), sha }) });
    sha = d.content.sha; view = want; msg('Saved. It should be live in a minute or two.'); waitLive(want);
  } catch (x) { if (x.status === 401) return signOut(x.message, true); if (x.status === 409) await load().catch(() => {}); else $('save').disabled = false; msg(x.message, true); }
});
$('out').addEventListener('click', () => signOut('Signed out.'));
if (saved()) signIn(saved());
