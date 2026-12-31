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
const disc = new T.Mesh(new T.SphereGeometry(11, 24, 16), new T.MeshBasicMaterial({ color: '#fff3df', fog: false }));
disc.position.set(-270, 150, 220); sky.add(disc);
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
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
// Modelled on Musafir 4.0: steel frame, orange fittings, front arm, black science box, tall mast, rear sampler
const orange = mat('#ee7a1c'), black = mat('#17191b', { roughness: .55 }), rim = mat('#2c3134'), yellow = mat('#f2c81e');
const cyl = (r, h, m, x, y, z, p = body, n = 16) => mesh(new T.CylinderGeometry(r, r, h, n), m, x, y, z, p);
[-.8, .8].forEach(s => {
  box(.12, .14, 2.3, steel, s, 1.06, 0); 
  [-1.05, 1.05].forEach(wz => { box(.1, .56, .3, steel, s, .82, wz); box(.3, .2, .42, orange, s * 1.03, 1.2, wz); });
  rod([s, 1.06, .15], [s * 1.22, 1.06, .15], .1, steel);
});
box(1.7, .08, .16, steel, 0, 1.06, -1.02); box(1.7, .08, .16, steel, 0, 1.06, 1.02); box(1.3, .05, 2, steel, 0, 1.0, 0);
rod([-1.1, 1.14, .15], [1.1, 1.14, .15], .05, steel); // bar differential
// Electric box across the deck, with the larger science box joined to its back
box(1.18, .46, .5, mat('#c9cfd2', { metalness: .35, roughness: .45 }), 0, 1.26, -.1); box(1.2, .05, .51, black, 0, 1.51, -.105);
[-.32, .32].forEach(px => box(.36, .26, .02, orange, px, 1.24, -.355)); box(.02, .24, .26, orange, -.595, 1.24, -.1);
for (let i = 0; i < 3; i++) rod([-.6, 1.26, -.18 + i * .08], [-.72, 1.12, 0 + i * .1], .016, i % 2 ? black : steel);
box(1.34, .82, .78, black, 0, 1.44, .54); // science box, with the sponsors on its left and right
[[-1, 'left'], [1, 'right']].forEach(([s, side]) => {
  const map = new T.TextureLoader().load(`images/logos/rover-${side}.jpg`); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const p = mesh(new T.PlaneGeometry(.7, .727), new T.MeshStandardMaterial({ map, roughness: .7, emissive: '#fff', emissiveMap: map, emissiveIntensity: .3 }), s * .673, 1.46, .54, body); p.rotation.y = s * Math.PI / 2; p.castShadow = false;
});
// Flag across the full back of the science box
const bd = tex(1000, 600, (g, w, h) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(450, 300, 200, 0, 7); g.fill(); });
mesh(new T.PlaneGeometry(1.3, .78), new T.MeshStandardMaterial({ map: bd, emissive: '#fff', emissiveMap: bd, emissiveIntensity: .3 }), 0, 1.44, .934, body).castShadow = false;
mesh(new T.SphereGeometry(.19, 16, 8, 0, 6.3, 0, 1.4), black, 0, 1.87, .54, body).scale.y = .7; cyl(.23, .04, steel, 0, 1.87, .54);
// Mast with radio, antennas and FPV camera
const MX = .62, MZ = 1.08; rod([MX, 1.0, MZ], [MX, 3.6, MZ], .055, steel); rod([MX, 3.6, MZ], [MX, 4.85, MZ], .075, steel); cyl(.09, .06, steel, MX, 4.86, MZ);
[1.35, 2.0, 2.75, 3.42].forEach(h => cyl(.08, .09, yellow, MX, h, MZ)); cyl(.11, .5, black, MX, 3.25, MZ);
rod([MX - .55, 3.56, MZ], [MX + .55, 3.56, MZ], .025, steel); [-1, 1].forEach(s => { rod([MX + s * .3, 3.55, MZ], [MX + s * .62, 3.48, MZ], .045, black); rod([MX + s * .17, 3.56, MZ], [MX + s * .17, 4.35, MZ], .014, steel); });
const fpv = new T.Group(); fpv.position.set(MX, 2.98, MZ); body.add(fpv); box(.24, .24, .2, black, 0, 0, -.12, fpv); mesh(new T.CylinderGeometry(.07, .07, .08, 14).rotateX(Math.PI / 2), mat('#74c4df', { emissive: '#2f8fb0', emissiveIntensity: .7 }), 0, 0, -.25, fpv);
const cable = (pts, r, m, p = body) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), 20, r, 6), m, 0, 0, 0, p);
cable([[MX, 2.9, MZ - .1], [MX + .14, 2.5, MZ - .12], [MX - .06, 2.2, MZ - .12], [MX + .12, 1.8, MZ - .1], [MX, 1.3, MZ - .1]], .02, yellow);
// Arm: turning base, shoulder, elbow, gripper
cyl(.42, .1, orange, 0, 1.2, -.78, body, 28); const arm = new T.Group(); arm.position.set(0, 1.25, -.78); body.add(arm);
cyl(.3, .06, steel, 0, .03, 0, arm, 24); box(.3, .42, .26, steel, 0, .26, 0, arm);
const upper = new T.Group(); upper.position.set(0, .45, 0); arm.add(upper);
const truss = (g, A, B, w, n) => { [-w, w].forEach(s => { const o = rod([s, ...A], [s, ...B], .055, steel, g); o.scale.x = .5; const o2 = rod([s, A[0], A[1] + .16], [s, B[0], B[1] + .12], .03, steel, g); for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; rod([s, mix(A[0], B[0], t), mix(A[1], B[1], t)], [s, mix(A[0], B[0], u), mix(A[1] + .16, B[1] + .12, u)], .018, steel, g); } }); };
truss(upper, [0, 0], [1.5, -.2], .13, 6); rod([0, .1, .2], [0, .85, .08], .065, steel, upper); rod([0, .8, .09], [0, 1.4, -.1], .035, black, upper);
mesh(new T.CylinderGeometry(.1, .1, .4, 14).rotateZ(Math.PI / 2), black, 0, 1.5, -.18, upper);
const fore = new T.Group(); fore.position.set(0, 1.5, -.2); upper.add(fore);
truss(fore, [0, 0], [-.72, -1.12], .11, 5); rod([0, .16, -.1], [0, -.2, -.72], .065, steel, fore); rod([0, -.18, -.7], [0, -.5, -1.05], .035, black, fore); cyl(.1, .2, black, 0, .16, -.16, fore);
const hand = new T.Group(); hand.position.set(0, -.76, -1.18); hand.rotation.x = -.5; fore.add(hand);
rod([0, .1, .08], [0, -.12, -.05], .1, steel, hand); box(.56, .12, .3, orange, 0, -.2, -.06, hand); [-.25, .25].forEach(s => box(.07, .34, .3, orange, s, -.36, -.06, hand)); box(.5, .06, .1, steel, 0, -.34, -.06, hand);
const claws = [-1, 1].map(s => { const c = new T.Group(); hand.add(c); box(.07, .34, .16, orange, s * .1, -.6, -.06, c); box(.05, .1, .14, black, s * .07, -.74, -.06, c); return [c, s]; });
cable([[.16, 0, 0], [.2, -.5, -.55], [.2, -1.25, -.85], [.14, -1.3, -1.1], [.1, -.8, -1.2]], .035, black, fore);
// Depth and tracking cameras under the arm
[[.86, .52], [.72, .4]].forEach(([h, wd]) => { box(wd, .1, .1, black, 0, h, -1.12); [-.15, 0, .15].forEach(cx => mesh(new T.CylinderGeometry(.03, .03, .02, 10).rotateX(Math.PI / 2), mat('#5a7f92', { roughness: .2 }), cx, h, -1.18, body)); }); box(.12, .2, .06, steel, 0, .92, -1.06);
// Deep sampling module at the back
box(.24, .1, .5, steel, -.1, 1.06, 1.35); const drill = new T.Group(); drill.position.set(-.1, 0, 1.82); body.add(drill);
[[-.32, -.16], [.32, -.16], [-.32, .16], [.32, .16]].forEach(([a, c]) => { cyl(.03, 1.45, steel, a, 1.0, c, drill, 10); cyl(.05, .14, copper, a, 1.42, c, drill, 10); }); [.38, .78, 1.6].forEach(h => box(.8, .05, .46, steel, 0, h, 0, drill));
const bit = new T.Group(); drill.add(bit); cyl(.045, 1.5, black, 0, 1.15, 0, bit, 10); box(.2, .22, .2, steel, 0, 1.95, 0, bit); mesh(new T.ConeGeometry(.08, .26, 10).rotateX(Math.PI), steel, 0, .32, 0, bit);
// The rover's own ERC 2023 number plate
const erc = new T.TextureLoader().load('images/logos/musafir-plate.jpg'); erc.colorSpace = T.SRGBColorSpace; erc.anisotropy = 8;
box(.66, .6, .025, black, 0, 1.17, .205, drill); mesh(new T.PlaneGeometry(.64, .58), new T.MeshStandardMaterial({ map: erc, roughness: .6, emissive: '#fff', emissiveMap: erc, emissiveIntensity: .25 }), 0, 1.17, .22, drill).castShadow = false;
// Knobbly wheels
const wheels = [], tyre = new T.CylinderGeometry(.53, .53, .42, 28).rotateZ(Math.PI / 2), lug = new T.BoxGeometry(.12, .09, .1);
[[-1.15, -1.05], [1.15, -1.05], [-1.15, 1.05], [1.15, 1.05]].forEach(([wx, wz]) => {
  const g = new T.Group(), s = Math.sign(wx); g.position.set(wx, .57, wz); rover.add(g); mesh(tyre, black, 0, 0, 0, g);
  const lugs = new T.InstancedMesh(lug, black, 54), o = new T.Object3D(); for (let i = 0; i < 54; i++) { const t = (Math.floor(i / 3) + (i % 3 === 1 ? .5 : 0)) * Math.PI / 9; o.position.set((i % 3 - 1) * .145, Math.cos(t) * .54, Math.sin(t) * .54); o.rotation.x = t; o.updateMatrix(); lugs.setMatrixAt(i, o.matrix); } lugs.castShadow = true; g.add(lugs);
  mesh(new T.CylinderGeometry(.33, .33, .44, 20).rotateZ(Math.PI / 2), rim, 0, 0, 0, g); mesh(new T.CylinderGeometry(.2, .2, .48, 16).rotateZ(Math.PI / 2), steel, 0, 0, 0, g);
  for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4; rod([0, Math.cos(t) * .13, Math.sin(t) * .13], [s * .38, Math.cos(t) * .13, Math.sin(t) * .13], .018, steel, g); }
  wheels.push(g);
});
const flagGeo = new T.PlaneGeometry(1.15, .69, 14, 5).translate(.575, 0, 0);
const flag = mesh(flagGeo, new T.MeshStandardMaterial({ side: T.DoubleSide, map: tex(250, 150, (g, w, h) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(112, 75, 50, 0, 7); g.fill(); }) }), MX, 4.3, MZ + .07, body);
flag.rotation.y = -Math.PI / 2;
const lamps = [-.55, .55].map(x => { const l = new T.SpotLight('#fff2d8', 0, 60, .5, .6, 1.1); l.position.set(x, 1.25, -1.15); l.target.position.set(x * 1.6, 0, -13); body.add(l, l.target); mesh(new T.SphereGeometry(.09, 8, 8), new T.MeshBasicMaterial({ color: '#fff6e3' }), x, 1.2, -1.12, body); return l; });

// Signs with the milestone photos
const rings = [];
stops.forEach((li, i) => {
  const z = stopZ(i), side = 1, x = pathX(z) + side * 5.6, y = height(x, z), g = new T.Group();
  const title = li.querySelector('h3').textContent, year = li.dataset.year, img = li.querySelector('img');
  const isLogo = !!img?.closest('.logo'), paint = photo => tex(860, 752, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    // Always show the whole picture: tall ones sit beside the text, wide ones above it.
    let left = 40, wide = w - 80, base = 250, big = 84;
    if (photo) {
      const tall = photo.height > photo.width, bw = tall ? 470 : w - (isLogo ? 160 : 40), bh = tall ? h - 40 : 500, k = Math.min(bw / photo.width, bh / photo.height), pw = photo.width * k, ph = photo.height * k;
      c.drawImage(photo, tall ? 20 : (w - pw) / 2, 20 + (bh - ph) / 2, pw, ph);
      if (tall) { left = pw + 50; wide = w - left - 20; base = 290; big = 46; } else { base = 620; big = 46; }
    }
    c.fillStyle = '#0a6381'; c.font = `800 ${photo ? 88 : 150}px Archivo, Arial`; c.fillText(year, left, base);
    c.fillStyle = '#13202c'; c.font = `700 ${big}px Archivo, Arial`; let line = '', ty = base + big * 1.3;
    title.split(' ').forEach(wd => { if (line && c.measureText(line + wd).width > wide) { c.fillText(line, left, ty); line = ''; ty += big * 1.12; } line += wd + ' '; }); c.fillText(line, left, ty);
  });
  const face = new T.MeshStandardMaterial({ map: paint(null), roughness: .9, emissive: '#fff', emissiveIntensity: .3 }); face.emissiveMap = face.map;
  box(4.5, 3.96, .14, dark, 0, 3.85, 0, g); mesh(new T.PlaneGeometry(4.3, 3.76), face, 0, 3.85, .08, g).castShadow = false;
  rod([-1.6, -1, 0], [-1.6, 2, 0], .09, steel, g); rod([1.6, -1, 0], [1.6, 2, 0], .09, steel, g);
  if (img) { const p = new Image(); p.onload = () => { face.map.dispose(); face.map = face.emissiveMap = paint(p); face.needsUpdate = true; }; p.src = img.src; }
  g.position.set(x, y, z); g.rotation.y = -side * .42; scene.add(g); solid.push({ x, z, r: 2.6 });
  const rx = pathX(z + 7), ring = new T.Mesh(new T.RingGeometry(2.3, 2.7, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: .8, depthWrite: false }));
  const rp = ring.geometry.attributes.position; for (let j = 0; j < rp.count; j++) rp.setY(j, height(rx + rp.getX(j), z + 7 + rp.getZ(j)) - height(rx, z + 7));
  ring.position.set(rx, height(rx, z + 7) + .16, z + 7); scene.add(ring); rings.push(ring);
});

// Samples to collect
const clear = (x, z) => Math.abs(x) < 52 && solid.every(s => Math.hypot(x - s.x, z - s.z) > s.r + 2);
const TOTAL = 10, gems = Array.from({ length: TOTAL }, (_, i) => {
  const z = 2 + (LAST + 4) * (i + .45) / TOTAL; let x = pathX(z) + (i % 2 ? 1 : -1) * (6.5 + rand() * 9);
  // Never leave a sample inside or against a rock or sign: slide it sideways to the nearest open ground
  for (let d = 0, x0 = x; !clear(x, z) && d < 40; d++) x = x0 + (d % 2 ? 1 : -1) * (Math.floor(d / 2) + 1) * .5;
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

// Tour of the rover's parts: [name, text, object, offset, camera angle, distance]
const PARTS = [
  ['Robotic arm', 'Five degrees of freedom, driven by three linear actuators.', upper, [0, 1.4, -.1], 1.9, 5.2],
  ['Gripper', 'A custom linear gripper with a 3D-printed claw, moved by a ball screw.', hand, [0, -.4, 0], 2.3, 4],
  ['Turning base', 'A worm gearbox swings the whole arm through 360 degrees.', body, [0, 1.25, -.78], 2.2, 4],
  ['Electric box', 'The electrical hub. It powers and controls every module on the rover.', body, [-.6, 1.3, -.1], -1.95, 4],
  ['Science box', 'Carries sensors for environmental data, life detection and sample analysis.', body, [-.67, 1.86, .54], -1.4, 3.7],
  ['Radio', 'A MikroTik RBMetal link for wireless control data and video.', body, [MX, 4.6, MZ], .9, 5],
  ['FPV camera', 'Live video for the driver.', fpv, [0, 0, -.2], 2.5, 3.6],
  ['Depth camera', 'An Intel RealSense D435 that maps the ground ahead in 3D.', body, [-.2, .86, -1.18], 2.9, 3.6],
  ['Tracking camera', 'An Intel RealSense T265 that maps the surroundings and follows the rover’s position.', body, [.15, .72, -1.18], 2.6, 3.6],
  ['Bar differential', 'Works with the rocker suspension as the wheels ride over uneven ground.', body, [.95, 1.12, .15], 1.4, 4],
  ['Chassis', 'Stainless steel, built for heavy loads.', body, [.8, 1.06, -.55], 1.8, 4.6],
  ['Wheels', 'Four custom wheels with 3D-printed rims for a steadier ride.', rover, [1.4, .57, -1.05], 1.8, 4],
  ['Deep sampler', 'Moves straight down to place tools and collect samples.', drill, [0, 1.55, .2], .35, 4.4]
];
let part = -1; const pv = new T.Vector3(), partPos = p => p[2].localToWorld(pv.set(...p[3]));
const partBtn = el('button', '', 'Rover parts'); hud.insertBefore(partBtn, nightBtn); partBtn.setAttribute('aria-pressed', 'false');
const pins = el('div', 'pins'), panel = el('div', 'panel'); pins.hidden = panel.hidden = true;
const pPrev = el('button', '', '←', panel), pText = el('div', '', '', panel), pNext = el('button', '', '→', panel);
pPrev.setAttribute('aria-label', 'Previous part'); pNext.setAttribute('aria-label', 'Next part'); pText.setAttribute('aria-live', 'polite');
const pName = el('strong', '', '', pText), pInfo = el('p', '', '', pText), pNote = el('small', '', 'Modelled on Musafir 4.0, Project Altair’s rover for IRC 2027.', pText);
PARTS.forEach((p, i) => { const b = el('button', '', '', pins); b.setAttribute('aria-label', p[0]); b.title = p[0]; b.onclick = () => showPart(i); });
function showPart(i) {
  part = (i + PARTS.length) % PARTS.length; look = lift = 0;
  pName.textContent = `${PARTS[part][0]} (${part + 1} of ${PARTS.length})`; pInfo.textContent = PARTS[part][1];
  [...pins.children].forEach((b, n) => n === part ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
}
function tour(on) {
  partBtn.textContent = on ? 'Close parts' : 'Rover parts'; partBtn.setAttribute('aria-pressed', on);
  pins.hidden = panel.hidden = !on; dots.hidden = on; section.classList.toggle('touring', on);
  if (on) { auto = null; speed = 0; active = false; keys.clear(); start.hidden = stick.hidden = tip.hidden = true; showPart(0); }
  else { part = -1; look = lift = 0; start.hidden = false; }
}
partBtn.onclick = () => tour(part < 0); pPrev.onclick = () => showPart(part - 1); pNext.onclick = () => showPart(part + 1);
addEventListener('keydown', ev => { if (part < 0 || !visible) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (d) { ev.preventDefault(); showPart(part + d); } if (ev.key === 'Escape') tour(false); });

let x = 0, z = 6, yaw = 0, speed = 0, auto = null, active = false, begun = false, current = -1, got = 0;
let night = 0, nightOn = false, look = 0, lift = 0, dragging = null, visible = false, running = false, last = 0, clock = 0, joy = { x: 0, y: 0 };
const keys = new Set(), camPos = new T.Vector3(), camAim = new T.Vector3(); let snap = true;
x = pathX(z);

function begin(manual) {
  begun = true; start.hidden = true; active = true;
  if (touch) stick.hidden = false;
  if (manual) { tip.hidden = false; setTimeout(() => tip.hidden = true, 6000); }
}
function stop() { if (part >= 0) return; active = false; keys.clear(); joy = { x: 0, y: 0 }; if (auto === null) { start.hidden = false; start.textContent = 'Keep driving'; stick.hidden = true; } }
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
  fpv.rotation.y = Math.sin(clock * .6) * .6; arm.rotation.y = Math.sin(clock * .45) * .28; upper.rotation.x = Math.sin(clock * .5) * .06; fore.rotation.x = Math.sin(clock * .7 + 1) * .1;
  claws.forEach(([c, s]) => c.position.x = s * (.05 + Math.sin(clock * 1.4) * .05)); bit.position.y = .1 + Math.sin(clock * .9) * .1;
  const fp = flagGeo.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 5 - clock * 7) * .11 * fp.getX(i)); fp.needsUpdate = true;
  if (Math.abs(speed) > 3 && Math.random() < dt * 34) { const p = puffs[puff++ % puffs.length], a = Math.random() < .5 ? -1.1 : 1.1; p.position.set(B[0] + c * a, hb + .2, B[1] - s * a); p.scale.setScalar(.5); p.material.opacity = .4; p.visible = true; }
  puffs.forEach(p => { if (p.visible) { p.scale.addScalar(dt * 1.6); p.position.y += dt * .7; p.material.opacity -= dt * .4; if (p.material.opacity <= 0) p.visible = false; } });
}

function view(dt) {
  if (begun && !dragging && Math.abs(speed) > 2) { look *= Math.exp(-dt * 1.3); lift *= Math.exp(-dt * 1.3); }
  let a = (begun ? yaw : yaw - 1.45 + Math.sin(clock * .16) * .6) + look, dist = begun ? (small ? 12.5 : 11) : (small ? 12 : 9.6), up = (begun ? 5 : 3.1) + lift;
  let focus = null; if (part >= 0) { const p = PARTS[part]; focus = partPos(p).clone(); a = yaw + p[4] + look; dist = p[5] * (small ? 1.35 : 1); up = focus.y - rover.position.y + .9 + lift; }
  const want = new T.Vector3((focus ? focus.x : x) + Math.sin(a) * dist, 0, (focus ? focus.z : z) + Math.cos(a) * dist); want.y = Math.max(rover.position.y + up, height(want.x, want.z) + 1.2);
  const aim = focus ? focus.clone().setY(focus.y - .45) : new T.Vector3(x - Math.sin(a) * 3, rover.position.y + (begun ? 2 : 1.3), z - Math.cos(a) * 3), k = snap ? 1 : 1 - Math.exp(-dt * 4.2);
  if (!begun && !focus && !small) { aim.x -= Math.cos(a) * 1.5; aim.z += Math.sin(a) * 1.5; } // keep the rover clear of the info card
  camPos.lerp(want, k); camAim.lerp(aim, snap ? 1 : 1 - Math.exp(-dt * 7)); snap = false;
  camera.position.copy(camPos); camera.lookAt(camAim); sky.position.set(camPos.x, 0, camPos.z);
  night = mix(night, nightOn ? 1 : 0, 1 - Math.exp(-dt * 2.2));
  scene.fog.color.copy(DAY).lerp(NIGHT, night); sky.material.color.setScalar(1).lerp(new T.Color(.035, .045, .1), night); disc.visible = night < .5; stars.material.opacity = night;
  sun.intensity = mix(3.1, .16, night); fill.intensity = mix(1.7, .5, night); lamps.forEach(l => l.intensity = night * 120);
  sun.position.set(x - 24, rover.position.y + 34, z + 24); sun.target.position.set(x, rover.position.y, z);
  rings.forEach((r, i) => { const on = i === current && Math.abs(stopZ(i) + 7 - z) < 6; r.material.color.set(on ? '#74e0ff' : '#ffd9a8'); r.scale.setScalar(1 + Math.sin(clock * 3 + i) * .05); });
}

function size() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 50; camera.updateProjectionMatrix();
}
function mark() {
  const w = canvas.clientWidth, h = canvas.clientHeight, top = canvas.offsetTop;
  PARTS.forEach((p, i) => { const v = partPos(p).project(camera), b = pins.children[i]; b.style.display = v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .95 ? '' : 'none'; b.style.transform = `translate(${(v.x + 1) / 2 * w}px,${top + (1 - v.y) / 2 * h}px)`; });
}
function frame(t) {
  if (!running) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; clock += dt;
  drive(dt); pose(dt); view(dt); renderer.render(scene, camera); if (part >= 0) mark(); requestAnimationFrame(frame);
}
function wake() { const go = visible && !document.hidden; if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } if (!go) { running = false; keys.clear(); } }
new ResizeObserver(size).observe(canvas);
new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake(); }).observe(canvas);
document.addEventListener('visibilitychange', wake);
size(); near(); pose(0); view(0); renderer.render(scene, camera);
