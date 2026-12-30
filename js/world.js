// 3D Mars drive. Milestones come from the <ol class="stops"> list in index.html.
import * as T from './three.module.min.js';

const section = document.getElementById('drive'), canvas = document.getElementById('mars');
const stops = [...section.querySelectorAll('.stops li')];
const small = matchMedia('(max-width: 860px)').matches, touch = matchMedia('(pointer: coarse)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(73);

const GAP = 46, pathX = z => Math.sin(-z * .024) * 22, stopZ = i => -i * GAP - 14;
const LAST = stopZ(stops.length - 1);
const craters = Array.from({ length: 16 }, () => ({ x: (rand() < .5 ? -1 : 1) * (24 + rand() * 34), z: 10 + rand() * (LAST - 20), r: 5 + rand() * 8 }));
function height(x, z) {
  const off = Math.abs(x - pathX(z));
  let h = (Math.sin(x * .11) * Math.cos(z * .09) * 1.2 + Math.sin(x * .23 + z * .17) * .45 + Math.sin(x * .05 - z * .04) * 1.8) * mix(.4, 1, smooth(4, 26, off));
  for (const c of craters) {
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d < 1.6) h += d < 1 ? (d * d - 1) * c.r * .2 + .9 : .9 * (1 - smooth(1, 1.6, d));
  }
  const edge = smooth(58, 112, Math.abs(x)) + smooth(40, 80, z) + smooth(-LAST + 45, -LAST + 90, -z);
  return h + edge * (17 + Math.sin(x * .13 + z * .05) * 7 + Math.sin(z * .11) * 6);
}

const renderer = new T.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(52, 1, .1, 600);
const DAY = new T.Color('#e2a274'), NIGHT = new T.Color('#0b0d1a');
scene.fog = new T.Fog(DAY.clone(), 45, 185);
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, flatShading: true, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0, parent = scene) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

// Sky dome, sun and stars
const dome = new T.SphereGeometry(420, 24, 16), dc = [];
for (let i = 0; i < dome.attributes.position.count; i++) {
  const k = clamp(dome.attributes.position.getY(i) / 230, 0, 1), c = new T.Color('#eab183').lerp(new T.Color('#7a3a28'), k);
  dc.push(c.r, c.g, c.b);
}
dome.setAttribute('color', new T.Float32BufferAttribute(dc, 3));
const sky = new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
scene.add(sky);
const disc = new T.Mesh(new T.CircleGeometry(11, 32), new T.MeshBasicMaterial({ color: '#fff3df', fog: false }));
disc.position.set(290, 120, -230); sky.add(disc);
const sp = []; for (let i = 0; i < 700; i++) { const a = rand() * 6.28, y = .08 + rand() * .9, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400); }
const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(sp, 3)), new T.PointsMaterial({ color: '#fff', size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
sky.add(stars);
const sun = new T.DirectionalLight('#fff0dc', 3.1), fill = new T.HemisphereLight('#ffd9b8', '#7a3520', 1.5);
sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.normalBias = .06;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
scene.add(sun, sun.target, fill);

// Ground
const seg = small ? [90, 180] : [150, 300], LEN = -LAST + 200;
const ground = new T.PlaneGeometry(250, LEN, ...seg).rotateX(-Math.PI / 2).translate(0, 0, LAST / 2 - 5);
const gp = ground.attributes.position, gc = [], c1 = new T.Color('#b9573a'), c2 = new T.Color('#7c3222'), c3 = new T.Color('#d48258');
for (let i = 0; i < gp.count; i++) {
  const x = gp.getX(i), z = gp.getZ(i), y = height(x, z); gp.setY(i, y);
  const c = c1.clone().lerp(c2, clamp(.35 - y * .12 + rand() * .22, 0, 1)).lerp(c3, .55 * (1 - smooth(1.5, 5, Math.abs(x - pathX(z)))));
  gc.push(c.r, c.g, c.b);
}
ground.setAttribute('color', new T.Float32BufferAttribute(gc, 3)); ground.computeVertexNormals();
const land = new T.Mesh(ground, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
land.receiveShadow = true; scene.add(land);

// Rocks. The larger ones are solid.
const solid = [], rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat('#b05a3e'), small ? 220 : 420), o3 = new T.Object3D();
for (let i = 0; i < rocks.count; i++) {
  const z = 25 + rand() * (LAST - 55), side = rand() < .5 ? -1 : 1, s = rand() < .16 ? 1 + rand() * 1.7 : .15 + rand() * .5;
  const x = pathX(z) + side * (s > 1 ? 9 + rand() * 42 : 3.5 + rand() * 45);
  o3.position.set(x, height(x, z) + s * .2, z); o3.rotation.set(rand() * 6, rand() * 6, 0); o3.scale.set(s, s * (.6 + rand() * .5), s); o3.updateMatrix();
  rocks.setMatrixAt(i, o3.matrix); if (s > 1) solid.push({ x, z, r: s + 1.3 });
}
rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

// Rover, facing -z
const rover = new T.Group(), body = new T.Group(); rover.add(body); scene.add(rover);
const white = mat('#e8edf0'), dark = mat('#1b272f'), steel = mat('#8b979e', { metalness: .5, roughness: .4 }), copper = mat('#c27a40', { metalness: .4, roughness: .45 });
const box = (w, h, d, m, x, y, z, p = body) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z, p);
const rod = (a, b, r, m, p = body) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), o = mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), 8), m, 0, 0, 0, p); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
box(1.7, .62, 2.3, white, 0, 1.35, 0); box(1.74, .16, 2.34, mat('#0a6381'), 0, 1.12, 0);
box(1.9, .07, 2.5, dark, 0, 1.7, 0);
for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j += 2) box(.84, .03, .72, mat('#1f4a73', { metalness: .6, roughness: .25 }), j * .45, 1.75, i * .78);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const name = tex(256, 64, (g, w, h) => { g.fillStyle = '#e8edf0'; g.fillRect(0, 0, w, h); g.fillStyle = '#13202c'; g.font = '800 44px Archivo, Arial'; g.textAlign = 'center'; g.fillText('MUSAFIR', w / 2, 48); });
[-1, 1].forEach(s => { const p = mesh(new T.PlaneGeometry(1.3, .32), new T.MeshStandardMaterial({ map: name }), s * .856, 1.43, 0, body); p.rotation.y = s * Math.PI / 2; });
const plate = mesh(new T.PlaneGeometry(1.2, .3), new T.MeshStandardMaterial({ map: name }), 0, 1.43, 1.156, body);
const wheels = [], tyre = new T.CylinderGeometry(.56, .56, .42, 18).rotateZ(Math.PI / 2), lug = new T.BoxGeometry(.44, .1, .1);
[[-1.15, -1.05], [1.15, -1.05], [-1.15, 1.05], [1.15, 1.05]].forEach(([x, z]) => {
  const g = new T.Group(); g.position.set(x, .56, z); rover.add(g); mesh(tyre, dark, 0, 0, 0, g); mesh(new T.CylinderGeometry(.27, .27, .46, 8).rotateZ(Math.PI / 2), steel, 0, 0, 0, g);
  for (let i = 0; i < 12; i++) { const l = mesh(lug, dark, 0, Math.cos(i * Math.PI / 6) * .57, Math.sin(i * Math.PI / 6) * .57, g); l.rotation.x = i * Math.PI / 6; }
  wheels.push(g); rod([Math.sign(x) * .8, 1.2, z * .3], [Math.sign(x) * .95, .58, z], .07, steel);
});
const mast = new T.Group(); mast.position.set(.5, 1.72, -.8); body.add(mast);
rod([0, 0, 0], [0, 1.25, 0], .05, steel, mast); const head = new T.Group(); head.position.y = 1.35; mast.add(head);
box(.62, .28, .3, dark, 0, 0, 0, head); [-.17, .17].forEach(x => mesh(new T.CylinderGeometry(.08, .08, .06, 12).rotateX(Math.PI / 2), mat('#74c4df', { emissive: '#2f8fb0', emissiveIntensity: .8 }), x, 0, -.17, head));
const arm = new T.Group(); arm.position.set(-.45, 1.45, -1.15); body.add(arm);
rod([0, 0, 0], [0, .65, -.55], .07, copper, arm); rod([0, .65, -.55], [0, .15, -1.25], .055, copper, arm); [-.09, .09].forEach(x => rod([0, .15, -1.25], [x, -.06, -1.4], .03, steel, arm));
rod([-.7, 1.7, 1], [-.7, 3.5, 1], .03, steel);
const flagGeo = new T.PlaneGeometry(1.25, .75, 14, 5).translate(.625, 0, 0);
const flag = mesh(flagGeo, new T.MeshStandardMaterial({ side: T.DoubleSide, map: tex(250, 150, (g, w, h) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(112, 75, 50, 0, 7); g.fill(); }) }), -.7, 3.1, 1, body);
flag.rotation.y = -Math.PI / 2;
const lamps = [-.55, .55].map(x => { const l = new T.SpotLight('#fff2d8', 0, 60, .5, .6, 1.1); l.position.set(x, 1.5, -1.2); l.target.position.set(x * 1.6, 0, -13); body.add(l, l.target); mesh(new T.SphereGeometry(.09, 8, 8), new T.MeshBasicMaterial({ color: '#fff6e3' }), x, 1.4, -1.17, body); return l; });

// Signs with the milestone photos
const rings = [];
stops.forEach((li, i) => {
  const z = stopZ(i), side = i % 2 ? -1 : 1, x = pathX(z) + side * 5.6, y = height(x, z), g = new T.Group();
  const title = li.querySelector('h3').textContent, year = li.dataset.year, img = li.querySelector('img');
  const paint = photo => tex(640, 480, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const top = photo ? 300 : 0;
    if (photo) { const s = Math.max(w / photo.width, top / photo.height), a = w / s, b = top / s; c.drawImage(photo, (photo.width - a) / 2, (photo.height - b) * .42, a, b, 0, 0, w, top); }
    c.fillStyle = '#0a6381'; c.font = '800 76px Archivo, Arial'; c.fillText(year, 30, top + (photo ? 78 : 120));
    c.fillStyle = '#13202c'; c.font = `700 ${photo ? 38 : 60}px Archivo, Arial`; let line = '', ty = top + (photo ? 124 : 210);
    title.split(' ').forEach(wd => { if (c.measureText(line + wd).width > w - 60) { c.fillText(line, 30, ty); line = ''; ty += photo ? 40 : 68; } line += wd + ' '; }); c.fillText(line, 30, ty);
  });
  const face = new T.MeshStandardMaterial({ map: paint(null), roughness: .9, emissive: '#fff', emissiveIntensity: .12 }); face.emissiveMap = face.map;
  box(4.5, 3.4, .14, dark, 0, 3.6, 0, g); mesh(new T.PlaneGeometry(4.3, 3.2), face, 0, 3.6, .08, g).castShadow = false;
  rod([-1.6, -1, 0], [-1.6, 2, 0], .09, steel, g); rod([1.6, -1, 0], [1.6, 2, 0], .09, steel, g);
  if (img && !img.closest('.logo')) { const p = new Image(); p.onload = () => { face.map.dispose(); face.map = face.emissiveMap = paint(p); face.needsUpdate = true; }; p.src = img.src; }
  g.position.set(x, y, z); g.rotation.y = -side * .42; scene.add(g); solid.push({ x, z, r: 2.6 });
  const rx = pathX(z + 7), ring = new T.Mesh(new T.RingGeometry(2.3, 2.7, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: .8, depthWrite: false }));
  const rp = ring.geometry.attributes.position; for (let j = 0; j < rp.count; j++) rp.setY(j, height(rx + rp.getX(j), z + 7 + rp.getZ(j)) - height(rx, z + 7));
  ring.position.set(rx, height(rx, z + 7) + .16, z + 7); scene.add(ring); rings.push(ring);
});

// Samples to collect
const TOTAL = 10, gems = Array.from({ length: TOTAL }, (_, i) => {
  const z = 2 + (LAST + 4) * (i + .45) / TOTAL, x = pathX(z) + (i % 2 ? 1 : -1) * (6.5 + rand() * 9);
  const g = mesh(new T.OctahedronGeometry(.55), mat('#74e0ff', { emissive: '#27b4dd', emissiveIntensity: 1.3, roughness: .2 }), x, 0, z); g.userData.y = height(x, z) + 1.1; return g;
});

// Dust
const puffs = Array.from({ length: 36 }, () => { const m = new T.Mesh(new T.SphereGeometry(.4, 6, 5), new T.MeshBasicMaterial({ color: '#d58f66', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m; });
let puff = 0;

// Interface
section.classList.add('live', 'world');
section.querySelector('.drivehead p').textContent = 'Explore Mars, stop at each sign and collect the samples.';
const controls = section.querySelector('.controls'), dots = section.querySelector('.dots'); controls.hidden = false;
controls.querySelectorAll('[data-hold]').forEach(b => b.remove());
const el = (tag, cls, text, parent = section) => { const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; if (tag === 'button') n.type = 'button'; parent.append(n); return n; };
const hud = el('div', 'hud'), score = el('span', 'score', `Samples 0/${TOTAL}`, hud), nightBtn = el('button', '', 'Night', hud);
nightBtn.setAttribute('aria-pressed', 'false'); score.setAttribute('aria-live', 'polite');
if (section.requestFullscreen) { const f = el('button', '', 'Full screen', hud); f.onclick = () => document.fullscreenElement ? document.exitFullscreen() : section.requestFullscreen(); document.addEventListener('fullscreenchange', () => f.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'); }
const start = el('button', 'start', 'Start driving'), tip = el('p', 'tip', touch ? 'Use the stick to drive. Swipe the view to look around.' : 'Drive with the arrow keys or WASD. Drag to look around. Press Esc to stop.'); tip.hidden = true;
const stick = el('div', 'stick'), knob = el('i', '', '', stick); stick.hidden = true; stick.setAttribute('aria-hidden', 'true');
stops.forEach((li, i) => { const b = el('button', '', li.dataset.year, dots); b.setAttribute('aria-label', `Drive to ${li.dataset.year}: ${li.querySelector('h3').textContent}`); b.onclick = () => { begin(false); auto = i; }; });

let x = 0, z = 6, yaw = 0, speed = 0, auto = null, active = false, begun = false, current = -1, got = 0;
let night = 0, nightOn = false, look = 0, lift = 0, dragging = null, visible = false, running = false, last = 0, clock = 0, joy = { x: 0, y: 0 };
const keys = new Set(), camPos = new T.Vector3(), camAim = new T.Vector3(); let snap = true;
x = pathX(z);

function begin(manual) {
  begun = true; start.hidden = true; active = true;
  if (touch) stick.hidden = false;
  if (manual) { tip.hidden = false; setTimeout(() => tip.hidden = true, 6000); }
}
function stop() { active = false; keys.clear(); joy = { x: 0, y: 0 }; if (auto === null) { start.hidden = false; start.textContent = 'Keep driving'; stick.hidden = true; } }
start.onclick = () => begin(true);
nightBtn.onclick = () => { nightOn = !nightOn; nightBtn.textContent = nightOn ? 'Day' : 'Night'; nightBtn.setAttribute('aria-pressed', nightOn); };
const MAP = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', ev => {
  if (!active || !visible || ev.metaKey || ev.ctrlKey || ev.altKey || ev.target.matches('input, textarea')) return;
  if (ev.key === 'Escape') return stop();
  const k = MAP[ev.code]; if (k) { ev.preventDefault(); keys.add(k); auto = null; }
});
addEventListener('keyup', ev => { if (MAP[ev.code]) keys.delete(MAP[ev.code]); });
addEventListener('blur', () => keys.clear());
document.addEventListener('pointerdown', ev => { if (active && !section.contains(ev.target)) stop(); });
canvas.addEventListener('pointerdown', ev => { dragging = { x: ev.clientX, y: ev.clientY, look, lift }; });
addEventListener('pointermove', ev => { if (dragging) { look = dragging.look - (ev.clientX - dragging.x) * .007; lift = clamp(dragging.lift + (ev.clientY - dragging.y) * .02, -2, 7); } });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => dragging = null));
const push = ev => { const r = stick.getBoundingClientRect(), R = r.width / 2; let a = (ev.clientX - r.left - R) / R, b = (ev.clientY - r.top - R) / R; const m = Math.max(1, Math.hypot(a, b)); joy = { x: a / m, y: b / m }; knob.style.transform = `translate(${joy.x * R * .6}px,${joy.y * R * .6}px)`; auto = null; };
stick.addEventListener('pointerdown', ev => { stick.setPointerCapture(ev.pointerId); push(ev); });
stick.addEventListener('pointermove', ev => { if (stick.hasPointerCapture(ev.pointerId)) push(ev); });
['pointerup', 'pointercancel'].forEach(n => stick.addEventListener(n, () => { joy = { x: 0, y: 0 }; knob.style.transform = ''; }));
stick.addEventListener('contextmenu', ev => ev.preventDefault());

function near() {
  let best = 0; stops.forEach((_, i) => { if (Math.abs(stopZ(i) + 7 - z) < Math.abs(stopZ(best) + 7 - z)) best = i; });
  if (best === current) return; current = best;
  stops.forEach((s, i) => s.classList.toggle('on', i === best));
  [...dots.children].forEach((d, i) => i === best ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
}

function drive(dt) {
  let gas = 0, turn = 0, top = 12;
  if (auto !== null) {
    const goal = stopZ(auto) + 7, left = goal - z;
    if (Math.abs(left) < 1.2) { auto = null; look = lift = 0; }
    else {
      const az = Math.abs(left) < 9 ? goal : z + Math.sign(left) * 9, want = Math.atan2(-(pathX(az) - x), -(az - z));
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      turn = clamp(d * 2.4, -1, 1); top = Math.abs(d) > .9 ? 4 : clamp(Math.abs(left) * .9 + 1, 2, 24); gas = 1;
    }
  } else {
    gas = clamp((keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - joy.y, -1, 1); turn = clamp((keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0) - joy.x, -1, 1);
  }
  const target = gas > 0 ? gas * top : gas * 6;
  speed = mix(speed, target, 1 - Math.exp(-dt * (gas ? 2.6 : 3.4)));
  yaw += turn * dt * 1.9 * clamp(Math.abs(speed) / 4, 0, 1) * (speed < -.2 ? -1 : 1);
  x -= Math.sin(yaw) * speed * dt; z -= Math.cos(yaw) * speed * dt;
  for (const s of solid) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d < s.r && d > 0) { x = s.x + dx / d * s.r; z = s.z + dz / d * s.r; speed *= .96; } }
  x = clamp(x, -58, 58); z = clamp(z, LAST - 32, 26);
  gems.forEach(g => {
    g.rotation.y += dt * 1.6; g.position.y = g.userData.y + Math.sin(clock * 2 + g.position.z) * .18;
    if (g.visible && Math.hypot(g.position.x - x, g.position.z - z) < 2.5) { g.visible = false; got++; score.textContent = got < TOTAL ? `Samples ${got}/${TOTAL}` : 'All samples collected. Mission complete!'; }
  });
  near();
}

function pose(dt) {
  const s = Math.sin(yaw), c = Math.cos(yaw), F = [x - s * 1.05, z - c * 1.05], B = [x + s * 1.05, z + c * 1.05];
  const hf = height(...F), hb = height(...B), hl = height(x - c * 1.1, z + s * 1.1), hr = height(x + c * 1.1, z - s * 1.1);
  rover.rotation.order = 'YXZ'; const k = dt ? 1 - Math.exp(-dt * 9) : 1;
  rover.position.set(x, dt ? mix(rover.position.y, (hf + hb + hl + hr) / 4, k * 1) : (hf + hb + hl + hr) / 4, z);
  rover.rotation.set(mix(rover.rotation.x, Math.atan2(hf - hb, 2.1), k), yaw, mix(rover.rotation.z, Math.atan2(hr - hl, 2.2), k));
  body.position.y = Math.sin(clock * 19) * .018 * clamp(Math.abs(speed) / 6, 0, 1);
  wheels.forEach(w => w.rotation.x -= speed * dt / .56);
  head.rotation.y = Math.sin(clock * .6) * .5; arm.rotation.x = Math.sin(clock * .8) * .08;
  const fp = flagGeo.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 5 - clock * 7) * .11 * fp.getX(i)); fp.needsUpdate = true;
  if (Math.abs(speed) > 3 && Math.random() < dt * 34) { const p = puffs[puff++ % puffs.length], a = Math.random() < .5 ? -1.1 : 1.1; p.position.set(B[0] + c * a, hb + .2, B[1] - s * a); p.scale.setScalar(.5); p.material.opacity = .4; p.visible = true; }
  puffs.forEach(p => { if (p.visible) { p.scale.addScalar(dt * 1.6); p.position.y += dt * .7; p.material.opacity -= dt * .4; if (p.material.opacity <= 0) p.visible = false; } });
}

function view(dt) {
  if (begun && !dragging && Math.abs(speed) > 2) { look *= Math.exp(-dt * 1.3); lift *= Math.exp(-dt * 1.3); }
  const a = (begun ? yaw : yaw + .75 + Math.sin(clock * .16) * .5) + look, dist = begun ? (small ? 11.5 : 10) : (small ? 11 : 9), up = (begun ? 4.6 : 3.1) + lift;
  const want = new T.Vector3(x + Math.sin(a) * dist, 0, z + Math.cos(a) * dist); want.y = Math.max(rover.position.y + up, height(want.x, want.z) + 1.2);
  const aim = new T.Vector3(x - Math.sin(a) * 3, rover.position.y + (begun ? 1.7 : .9), z - Math.cos(a) * 3), k = snap ? 1 : 1 - Math.exp(-dt * 4.2);
  camPos.lerp(want, k); camAim.lerp(aim, snap ? 1 : 1 - Math.exp(-dt * 7)); snap = false;
  camera.position.copy(camPos); camera.lookAt(camAim); sky.position.set(camPos.x, 0, camPos.z);
  night = mix(night, nightOn ? 1 : 0, 1 - Math.exp(-dt * 2.2));
  scene.fog.color.copy(DAY).lerp(NIGHT, night); sky.material.color.setScalar(1).lerp(new T.Color(.035, .045, .1), night); disc.visible = night < .5; stars.material.opacity = night;
  sun.intensity = mix(3.1, .16, night); fill.intensity = mix(1.7, .5, night); lamps.forEach(l => l.intensity = night * 120);
  sun.position.set(x + 32, rover.position.y + 34, z + 12); sun.target.position.set(x, rover.position.y, z);
  rings.forEach((r, i) => { const on = i === current && Math.abs(stopZ(i) + 7 - z) < 6; r.material.color.set(on ? '#74e0ff' : '#ffd9a8'); r.scale.setScalar(1 + Math.sin(clock * 3 + i) * .05); });
}

function size() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 50; camera.updateProjectionMatrix();
}
function frame(t) {
  if (!running) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; clock += dt;
  drive(dt); pose(dt); view(dt); renderer.render(scene, camera); requestAnimationFrame(frame);
}
function wake() { const go = visible && !document.hidden; if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } if (!go) { running = false; keys.clear(); } }
new ResizeObserver(size).observe(canvas);
new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake);
size(); near(); pose(0); view(0); renderer.render(scene, camera);
