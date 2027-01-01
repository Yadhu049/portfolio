// Source for ../bold.js. After editing, rebuild from this folder:
//   npm install three esbuild
//   npx esbuild bold.src.js --bundle --minify --loader:.jpg=dataurl --loader:.svg=text --outfile=../bold.js
//   npx esbuild earth-maps.src.js --bundle --minify --loader:.jpg=dataurl --outfile=../earth-maps.js
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import pythonSvg from '../images/logos/python.svg';
import pytorchSvg from '../images/logos/pytorch.svg';
import cppSvg from '../images/logos/cplusplus.svg';
import tsSvg from '../images/logos/typescript.svg';
import javaSvg from '../images/logos/java.svg';
import numpySvg from '../images/logos/numpy.svg';
import pandasSvg from '../images/logos/pandas-mark.svg';
import gitSvg from '../images/logos/git.svg';
import { starball } from './starball.js';
import { LIST, look, toss as discard } from './balls.js';
import daySmall from './maps/day-small.jpg';
import nightSmall from './maps/night-small.jpg';
import reliefSmall from './maps/relief-small.jpg';
import { wall } from './wall.js';
import GUESSES from './guesses.json'; // real output of the Image Geolocation project, see ../images/guesses/CREDITS.txt

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const mouse = { x: 0, y: 0 };
const views = [];
// Where the "video" is right now (see the bottom of this file). Each number runs from 0 to 1.
const film = { on: false, at: 0, shot: 0, go: false, ready: false, fly: 0, land: 1, spin: 0, wake: [], tour: 0, dive: 0 };
if (!still.matches) root.classList.add('film');
film.on = root.classList.contains('film');
const brand = () => new THREE.Color(getComputedStyle(root).getPropertyValue('--brand').trim());
const isLight = (el = root) => getComputedStyle(el).colorScheme === 'light'; // each colour block can be light or dark
const behind = el => { while (el && /, 0\)|\/ 0\)|transparent/.test(getComputedStyle(el).backgroundColor)) el = el.parentElement; return getComputedStyle(el || document.body).backgroundColor; };

// ---------- heavy work, in small slices ----------
// Building the 3D things takes a while, so it is cut into small jobs. One runs per frame, soon after the page opens, and never two together.
const jobs = [], calm = []; let working = false, stirred = 0;
addEventListener('scroll', () => { stirred = performance.now(); }, { passive: true });
const later = (...list) => jobs.push(...list);
const work = () => {
  const now = performance.now(); if (working || now < 500) return;
  if (!jobs.length && calm.length && (now - stirred > 350 || film.at > 5.2)) jobs.push(calm.shift());
  if (!jobs.length) return; working = true; Promise.resolve().then(jobs.shift()).catch(() => {}).then(() => { working = false; }); };

// ---------- shared: one small renderer per canvas, drawn only while on screen ----------
const WARM = '#ffdca6', COOL = '#8dbdff', PALE = '#fff1de'; // a blue lamp turns yellow metal green, so the yellow things get a pale one
// lamps with real shadows, for the word
function lamps(scene, reach, white) {
  const key = new THREE.DirectionalLight(white ? '#fff8ee' : WARM, white ? 3 : 2.7), back = new THREE.DirectionalLight(PALE, 2.6);
  key.position.set(-6, 8, 4.5); back.position.set(6, 2.5, -4);
  if (white) key.position.set(-4, 5, 8);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1024);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 24 });
  key.shadow.radius = 5; key.shadow.normalBias = .03;
  scene.add(key, back);
  scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
}
// The lights come up once when the page opens; after that the reflections lean with the mouse.
const glowUp = { from: null };
let lean = 0, tip = 0;
function light(scene) {
  const now = performance.now() / 1000;
  if (still.matches) { scene.environmentIntensity = 1; return; }
  glowUp.from ??= now;
  const k = Math.min(1, (now - glowUp.from) / 2.2), up = 1 - (1 - k) ** 3;
  scene.environmentIntensity = up;
  scene.environmentRotation.set(tip * .3, lean * .55 + (1 - up) * 2.4, 0);
  for (const l of scene.children) if (l.isDirectionalLight) l.intensity = (l.userData.full ??= l.intensity) * up * up;
}
function studio(renderer, kind, light) {
  // soft boxes of light, so the glossy material has something to reflect
  const s = new THREE.Scene();
  const plain = kind === 'objects' || kind === 'wheel';
  // plain: white light, for objects that keep their own colours
  const c = plain ? new THREE.Color('#dfe3ea') : brand();
  // film lighting: warm key on the upper left, cool light from behind on the right, darkness between
  s.background = c.clone().multiplyScalar(plain ? (light ? .3 : .06) : light ? .6 : .07);
  const box = (x, y, z, w, h, power, colour) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.set(colour).multiplyScalar(power);
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box(-5, 6, 4, 5, 2.6, 13, WARM);
  box(1, 7, -2, 9, 1, 7, WARM);
  if (kind === 'wheel') box(1.5, 3.4, 8, 7, 2.6, light ? 1.5 : 2.2, '#fff'); // a soft sheen across the flat faces
  const rim = plain ? COOL : PALE;
  box(7, 1, -2.5, 1.5, 8, light ? 7 : 13, rim);
  box(-7, -1, -3.5, .9, 6, light ? 3 : 5, rim);
  box(0, -7, 2, 10, 3, light ? 1.4 : .35, c);
  box(2.5, 3, 8, 1.6, .5, 8, '#fff');
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s, .025).texture;
  g.dispose();
  return t;
}

function view(id, fov, build) {
  const canvas = document.getElementById(id);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { canvas.remove(); return; }
  renderer.debug.checkShaderErrors = false; // asking for errors makes the browser wait
  let sharp = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(sharp);
  renderer.toneMapping = id === 'wheel' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; // the logos keep their true colours
  renderer.shadowMap.enabled = id !== 'globe'; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 100);
  const parts = build(scene, camera, canvas, renderer);
  let ready = id === 'word'; // the others are prepared without making the page wait
  const v = { on: false, box: canvas, draw(t) { if (!ready) return; parts.move?.(t); if (id !== 'globe') light(scene); if (parts.draw) parts.draw(); else renderer.render(scene, camera); } };
  v.paint = () => { scene.environment?.dispose(); scene.environment = studio(renderer, id, isLight(canvas)); parts.paint?.(brand(), isLight(canvas)); v.draw(0); };
  v.size = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    parts.fit?.(w, h); camera.userData.z = camera.position.z; camera.updateProjectionMatrix(); v.draw(0);
  };
  // while the camera flies through the word it fills the screen and moves fast, so it needs fewer dots
  let quick = false;
  v.rush = on => { if (on === quick) return; quick = on; renderer.setPixelRatio(sharp * (on ? .62 : 1)); v.size(); };
  // on a slow computer, draw with fewer dots instead of fewer frames
  v.ease = () => { if (sharp <= .8) return; sharp = Math.max(.8, sharp * .8); renderer.setPixelRatio(sharp * (quick ? .62 : 1)); v.size(); };
  parts.onReady?.(() => renderer.render(scene, camera));
  v.paint(); v.size();
  const done = ready ? null : renderer.compileAsync(scene, camera).then(() => { ready = true; v.draw(0); });
  new ResizeObserver(v.size).observe(canvas);
  new IntersectionObserver(es => { v.on = es.at(-1).isIntersecting; }).observe(canvas);
  views.push(v); return done;
}

const gloss = () => new THREE.MeshPhysicalMaterial({ roughness: .16, metalness: .4, clearcoat: 1, clearcoatRoughness: .05 });

// ---------- the 3D word ----------
// Each letter is one or two strokes of [x, y] points. Letters sit on y = 0, small letters are 1 tall.
const LETTERS = {
  w: [[[0, 1], [.05, .4], [.34, .02], [.62, .3], [.7, .84]], [[.7, .84], [.76, .3], [1.05, .02], [1.35, .34], [1.42, 1]]],
  a: [[[.72, .84], [.38, 1.02], [0, .76], [0, .24], [.32, .02], [.65, .3], [.76, .98]], [[.76, .98], [.76, .36], [.9, .05], [1.12, .12]]],
  s: [[[.74, .82], [.42, 1.02], [.08, .8], [.24, .57], [.56, .45], [.74, .22], [.4, 0], [.03, .17]]],
  u: [[[0, 1], [-.02, .38], [.28, .02], [.64, .28], [.78, .98]], [[.78, .98], [.78, .36], [.92, .05], [1.14, .12]]],
  p: [[[0, 1], [0, .2], [0, -.85]], [[.02, .66], [.32, 1.02], [.74, .8], [.76, .26], [.42, .01], [.04, .22]]],
  y: [[[0, 1], [0, .4], [.3, .03], [.64, .3], [.78, .96]], [[.78, .98], [.78, .1], [.72, -.5], [.4, -.84], [.04, -.66]]],
  d: [[[.72, .84], [.38, 1.02], [0, .76], [0, .24], [.32, .02], [.65, .3], [.76, .9]], [[.76, 1.72], [.76, .9], [.76, .36], [.9, .05], [1.12, .12]]],
  h: [[[0, 1.72], [0, .8], [0, .02]], [[.03, .6], [.34, 1.0], [.7, .8], [.76, .4], [.76, .02]]],
  e: [[[.05, .5], [.4, .5], [.74, .56], [.62, .92], [.34, 1.02], [.04, .74], [.04, .28], [.34, 0], [.74, .16]]],
  r: [[[0, 1], [0, .5], [0, .02]], [[.03, .6], [.26, .96], [.6, .94]]],
  '!': [[[.06, 1.5], [.03, 1], [0, .5]], [[0, 0], [0, .02]]],
};
// What it says: 'yadhu!!', 'yadhu here!', 'yadhu' or 'wassupp!'
const SAY = 'yadhu!!';
// Each word is a list of [letter, where it starts]. wide: total width. up/down: how far it reaches above and below its middle.
// fill: how much of the screen's width it may take. split: on phones it breaks into two lines before this letter;
// lines: how wide those two are, and rows: how high each one sits.
const WORDS = {
  'yadhu!!': { letters: [['y', 0], ['a', 1.3], ['d', 2.82], ['h', 4.38], ['u', 5.58], ['!', 7.2], ['!', 7.95]], wide: 8.05, up: 2.3, down: 2, fill: .62 },
  'yadhu here!': {
    letters: [['y', 0], ['a', 1.3], ['d', 2.82], ['h', 4.38], ['u', 5.58], ['h', 7.5], ['e', 8.72], ['r', 9.96], ['e', 10.84], ['!', 12.04]],
    wide: 12.1, up: 2.2, down: 2.05, fill: .86, split: 5, lines: [6.72, 4.6], rows: [1.15, -1.95],
  },
  'yadhu': { letters: [['y', 0], ['a', 1.3], ['d', 2.82], ['h', 4.38], ['u', 5.58]], wide: 6.72, up: 2.3, down: 2 },
  'wassupp!': { letters: [['w', 0], ['a', 1.86], ['s', 3.36], ['s', 4.5], ['u', 5.68], ['p', 7.26], ['p', 8.48], ['!', 9.84]], wide: 9.9, up: 2.12, down: .68, split: 4, lines: [5.24, 4.16], rows: [.75, -1.3] },
};
const { letters: WORD, wide: WIDE, up: UP, down: DOWN, split: BREAK, lines: LINES, rows: ROWS, fill: FILL = .7 } = WORDS[SAY], TALL = 1.3;
view('word', 28, (scene, camera, canvas) => {
  const g = new THREE.Group(), mat = gloss(), R = .25, letters = [];
  WORD.forEach(([name, at], n) => {
    const letter = new THREE.Group();
    LETTERS[name].forEach((pts, i) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y * TALL, i ? .05 : -.05)), false, 'centripetal');
      letter.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 110, R, 28), mat));
      for (const u of [0, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20), mat); b.position.copy(curve.getPoint(u)); letter.add(b); }
    });
    letters.push(letter); g.add(letter);
  });
  scene.add(g); lamps(scene, 7);
  let rx = 0, ry = 0, base = [], last = 0;
  // Pull the word with the mouse: it gives a little, most near the hand, then wobbles back.
  const GIVE = .9; // the furthest it can be pulled, in letter heights
  const hero = canvas.parentElement, home = letters.map(() => 0), bend = letters.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  const brush = { x: 0, y: 0 }, hand = { held: false, x: 0, y: 0, dx: 0, dy: 0 };
  const point = e => {
    const b = canvas.getBoundingClientRect(), t = Math.tan(THREE.MathUtils.degToRad(14)) * camera.position.z;
    return [((e.clientX - b.left) / b.width * 2 - 1) * t * camera.aspect, (1 - (e.clientY - b.top) / b.height * 2) * t - g.position.y];
  };
  const onWord = e => {
    if (still.matches || film.fly > .04 || e.target.closest('a, button')) return false;
    const [x, y] = point(e);
    // close enough to one of the letters
    return letters.some((l, n) => x > home[n] - .3 && x < home[n] + 1.5 && y > base[n] - ('py'.includes(WORD[n][0]) ? 1.4 : .3) && y < base[n] + ('dh!'.includes(WORD[n][0]) ? 2.4 : 1.6));
  };
  hero.addEventListener('pointerdown', e => {
    if (!onWord(e)) return;
    [hand.x, hand.y] = point(e); hand.dx = hand.dy = 0; hand.held = true; hero.setPointerCapture(e.pointerId); hero.style.cursor = 'grabbing';
  });
  hero.addEventListener('mousedown', e => { if (hand.held) e.preventDefault(); }); // no text selection while pulling
  hero.addEventListener('pointermove', e => {
    if (!hand.held && e.pointerType === 'mouse' && !still.matches) {
      // brushing past the letters nudges them along
      const [x, y] = point(e), dx = x - brush.x, dy = y - brush.y, far = Math.hypot(dx, dy);
      brush.x = x; brush.y = y;
      if (far > 0 && far < 2) letters.forEach((l, n) => {
        const near = Math.exp(-(((home[n] + .5 - x) / .85) ** 2) - ((base[n] + .5 - y) / 1.1) ** 2), k = near * 5 * Math.min(1, .5 / far), b = bend[n];
        b.vx = THREE.MathUtils.clamp(b.vx + dx * k, -3.2, 3.2); b.vy = THREE.MathUtils.clamp(b.vy + dy * k, -3.2, 3.2);
      });
    }
    if (!hand.held) { hero.style.cursor = e.pointerType === 'mouse' && onWord(e) ? 'grab' : ''; return; }
    const [x, y] = point(e), dx = x - hand.x, dy = y - hand.y, far = Math.hypot(dx, dy) || 1, k = GIVE * Math.tanh(far / 2.2) / far;
    hand.dx = dx * k; hand.dy = dy * k;
  });
  for (const type of ['pointerup', 'pointercancel']) hero.addEventListener(type, () => { if (hand.held) { hand.held = false; hand.dx = hand.dy = 0; hero.style.cursor = ''; } });
  return {
    paint(c) { mat.color.copy(c); },
    fit(w, h) {
      const phone = w < 800, wide = phone && BREAK ? LINES[0] : WIDE;
      base = WORD.map(([, at], n) => {
        const second = phone && BREAK && n >= BREAK;
        const x = second ? at - WORD[BREAK][1] - LINES[1] / 2 : at - wide / 2, y = phone && BREAK ? (second ? ROWS[1] : ROWS[0]) : -.3;
        letters[n].position.set(x, y, 0); home[n] = x;
        if (WORD[n][0] === '!') letters[n].scale.setScalar(phone ? .8 : 1);
        return y;
      });
      const share = phone ? (SAY === 'wassupp!' ? .84 : .92) : FILL, tall = 2 * Math.tan(THREE.MathUtils.degToRad(14));
      if (phone && SAY === 'yadhu here!') {
        // two lines, centred between the intro text and the headline
        const f = document.querySelector('.facts'), from = f.offsetTop + f.offsetHeight + 8, to = document.querySelector('h1').offsetTop;
        const px = Math.min(share * w / (wide + .4), Math.max(26, (to - from) / 6.2));
        camera.position.z = h / px / tall; g.position.y = (h / 2 - (from + to) / 2) / px - .7; return;
      }
      if (phone) { camera.position.z = Math.max((wide + .4) / share / (tall * w / h), 4.6 / .5 / tall); g.position.y = 0; return; }
      // sit between the intro text and the headline, however tall the window is
      const facts = document.querySelector('.facts'), top = SAY === 'yadhu' ? facts.offsetTop - 6 : facts.offsetTop + facts.offsetHeight + 14, bottom = document.querySelector('h1').offsetTop;
      const px = Math.min(share * w / (wide + .4), Math.max(55, (bottom - top) / (UP + DOWN))); // pixels per unit
      const middle = Math.max(SAY === 'wassupp!' ? h * .465 : 0, top + UP * px);
      camera.position.z = h / px / tall;
      g.position.y = (h / 2 - middle) / px;
    },
    move(t) {
      const dt = Math.min(Math.max(t - last, 0), .033); last = t;
      rx += (mouse.y * .2 - hand.dy * .22 - rx) * .06; ry += (mouse.x * .28 + hand.dx * .3 - ry) * .06;
      g.rotation.set(rx + Math.sin(t * .7) * .03, ry + Math.sin(t * .5) * .05, .05);
      const q = film.fly, z = camera.userData.z || 10, mid = (home[0] + home.at(-1)) / 2;
      camera.position.set(mid * q, g.position.y * q + .5 * q, z - (z + 1.6) * q);
      // a slow wave running through the letters
      letters.forEach((l, n) => {
        const b = bend[n], near = .45 + .55 * Math.exp(-(((home[n] + .5 - hand.x) / 1.9) ** 2));
        b.vx += ((hand.dx * near - b.x) * 72 - b.vx * 5.6) * dt; b.vy += ((hand.dy * near - b.y) * 72 - b.vy * 5.6) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        l.position.x = home[n] + b.x; l.position.y = base[n] + b.y + Math.sin(t * 1.5 - n * .7) * .07;
        l.rotation.z = -b.x * .3;
        if (q) {
          // the letters part to let the camera through
          const side = home[n] + .45 - mid;
          l.position.x += Math.sign(side || 1) * q * q * 2.6; l.position.z = q * Math.sin(n * 2.4) * 1.2;
          l.rotation.y = -Math.sign(side || 1) * q * .7;
        } else l.position.z = l.rotation.y = 0;
      });
    },
  };
});

// ---------- the Earth ----------
// Real satellite pictures on a ball, lit by the sun from where it really is right now. "relief" holds three
// pictures in one: red = height of the land, green = how rough (sea is smooth), blue = clouds.
const picture = (src, colour, done) => {
  const t = new THREE.TextureLoader().load(src, done);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
};
const whenLoaded = [];
const smallDay = picture(daySmall, true, () => whenLoaded.forEach(f => f()));
const smallRelief = picture(reliefSmall, false, () => whenLoaded.forEach(f => f()));
const smallNight = picture(nightSmall, true, () => whenLoaded.forEach(f => f()));
// Which way the sun is from the Earth at this moment: the usual astronomy-almanac formula, good to a fraction of a degree.
function sunNow(out) {
  const rad = Math.PI / 180, d = Date.now() / 864e5 - 10957.5; // days since noon on 1 Jan 2000, UTC
  const g = (357.529 + .98560028 * d) * rad, e = 23.439 * rad;
  const L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad;
  const lat = Math.asin(Math.sin(e) * Math.sin(L)); // the seasons
  const lon = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) - (18.697374558 + 24.06570982441908 * d) * 15 * rad; // the time of day
  return out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}
function earth(detail) {
  const u = {
    day: { value: smallDay }, relief: { value: smallRelief }, night: { value: smallNight },
    sun: { value: new THREE.Vector3() }, page: { value: new THREE.Color(0) }, drift: { value: 0 }, clear: { value: 0 }, texel: { value: 1 / 1024 },
  };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, detail, detail / 2), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vO, vP; varying vec2 vU;
      void main() { vO = position; vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D day, relief, night; uniform float drift, texel, clear; uniform vec3 sun, page; uniform mat3 normalMatrix;
      varying vec3 vO, vP; varying vec2 vU;
      float cloud(vec2 p) { return smoothstep(.16, .85, texture2D(relief, p + vec2(drift, 0.)).b) * (1. - clear * .8); }
      void main() {
        vec3 o = normalize(vO), n = normalize(normalMatrix * o), v = normalize(-vP);
        vec3 east = normalize(cross(vec3(0., 1., 0.), o) + 1e-5), north = cross(o, east);
        // mountains: tilt the surface by how fast the height changes
        vec2 d = vec2(texel, 0.);
        float hx = texture2D(relief, vU + d.xy).r - texture2D(relief, vU - d.xy).r;
        float hy = texture2D(relief, vU + d.yx * 2.).r - texture2D(relief, vU - d.yx * 2.).r;
        vec3 bumpy = normalize(normalMatrix * (o - (east * hx + north * hy) * 1.3));
        float flatSun = dot(n, sun), lit = max(dot(bumpy, sun), 0.);
        float noon = smoothstep(-.12, .28, flatSun);
        vec3 land = texture2D(day, vU).rgb;
        float sea = 1. - smoothstep(.25, .6, texture2D(relief, vU).g);
        // clouds, and the shadow they drop on the ground
        vec3 s = transpose(normalMatrix) * sun;
        float white = cloud(vU), shade = cloud(vU + vec2(dot(s, east), dot(s, north) * 2.) * .0022);
        vec3 c = land * (lit * 1.75 + .012) * (1. - shade * .45);
        // the sun shining off the sea
        vec3 h = normalize(sun + v);
        c += vec3(1., .9, .72) * sea * (1. - white) * noon * (pow(max(dot(n, h), 0.), 90.) * .55 + pow(max(dot(n, h), 0.), 14.) * .09);
        c = mix(c, vec3(1., .99, .97) * (pow(max(flatSun, 0.), .8) * 2. + .012), white * .95);
        // city lights on the night side
        c += texture2D(night, vU).rgb * vec3(1., .82, .55) * (1. - noon) * (1. - white * .6) * 2.4;
        // moonlight, so the dark side still shows its land and clouds
        c += mix(land * vec3(.5, .68, 1.) + vec3(.004, .009, .022), vec3(.3, .36, .48), white * .55) * .085 * (1. - noon) * (.35 + .65 * dot(n, v));
        // air: thicker towards the edge
        float edge = 1. - max(dot(n, v), 0.);
        vec3 air = vec3(.2, .48, 1.);
        c = mix(c, air, (pow(edge, 3.2) * .75 + .05) * smoothstep(-.18, .4, flatSun));
        c += vec3(.1, .24, .6) * pow(edge, 3.5) * .28 * (1. - noon);
        c = 1. - exp(-c * 1.5);
        c = mix(c, c * c * (3. - 2. * c), .45); // film contrast
        // the night side sinks into the colour of the page
        c = max(c, page * (1. - noon));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  // the sunlight stays fixed to the ground, however the ball is turned
  ball.onBeforeRender = () => sunNow(u.sun.value).transformDirection(ball.matrixWorld);
  return { ball, u };
}
const rad = THREE.MathUtils.degToRad;

// The big one turns slowly by itself, and can be dragged round in any direction.
calm.push(() => view('globe', 30, (scene, camera, canvas, renderer) => {
  const g = new THREE.Group(), { ball, u } = earth(128);
  let last = 0, held = false, px = 0, py = 0, vx = 0, vy = 0, redraw = () => {};
  // the thin blue glow of the air, fading out into the page
  const glow = { value: 1 }, cine = { value: 1 };
  const air = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShaderMaterial({
    uniforms: { ...u, glow, cine }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP, vC; void main() { vC = (viewMatrix * vec4(0., 0., 0., 1.)).xyz; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 sun; uniform float glow, cine; varying vec3 vP, vC;
      void main() {
        vec3 d = normalize(vP), near = d * dot(vC, d) - vC;
        float r = length(near), out_ = max(r - 1., 0.);
        float a = (exp(-out_ * 42.) * .5 + exp(-out_ * 12.) * .16) * smoothstep(1.17, 1.03, r) * mix(.16, 1., smoothstep(-.45, .7, dot(near / r, sun)));
        // the sun coming round the edge: a bright arc with a wide soft bloom
        float side_ = max(dot(normalize(near.xy), normalize(sun.xy + 1e-4)), 0.), low = 1. - smoothstep(-.1, .75, sun.z);
        float bloom = (exp(-out_ * 30.) * .75 * pow(side_, 5.) + exp(-out_ * 5.5) * .34 * pow(side_, 3.)) * (.35 + .65 * low) * smoothstep(1.75, 1.1, r) * cine * glow;
        float all = a * glow + bloom * (1. - a * glow);
        gl_FragColor = vec4(mix(vec3(.16, .42, 1.), vec3(.62, .8, 1.), bloom / max(all + a * glow * .5, .001)), all);
        #include <colorspace_fragment>
      }`,
  }));
  air.position.z = -1.5; air.renderOrder = -1;
  g.add(ball); scene.add(air, g);
  whenLoaded.push(() => redraw());
  setInterval(() => { if (still.matches) redraw(); }, 60000);

  // fetch the full-size pictures when the reader gets close
  const near = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    near.disconnect(); load();
  }, { rootMargin: '1200px' });
  const load = () => {
    const s = document.createElement('script');
    s.src = 'earth-maps.js';
    s.onload = async () => {
      // unpack the pictures in the background and hand them over in thin strips, one per frame, so the page never stutters
      const frame = () => new Promise(r => requestAnimationFrame(r));
      const unpack = async (src, colour) => {
        const all = await createImageBitmap(await (await fetch(src)).blob(), { premultiplyAlpha: 'none' }), { width, height } = all, STRIP = 128;
        const t = new THREE.DataTexture(null, width, height);
        if (colour) t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
        renderer.initTexture(t);
        for (let y = 0; y < height; y += STRIP) {
          const tall = Math.min(STRIP, height - y), part = new THREE.Texture(await createImageBitmap(all, 0, y, width, tall, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }));
          part.flipY = false; part.colorSpace = t.colorSpace; t.generateMipmaps = y + tall >= height;
          await frame(); renderer.copyTextureToTexture(part, t, null, new THREE.Vector2(0, height - y - tall)); part.image.close();
        }
        all.close(); return t;
      };
      for (const [name, colour] of [['day', true], ['relief', false], ['night', true]]) {
        try { u[name].value = await unpack(EARTH[name], colour); } catch { continue; } // the small picture stays
        if (name === 'relief') u.texel.value = 1 / 2048;
        redraw();
        await new Promise(r => setTimeout(r, 120));
      }
    };
    document.head.append(s);
  };
  if (film.on) film.wake.push([3.4, () => later(load)]); else near.observe(canvas);

  // start with India in view
  g.rotation.set(.3, rad(-90 - 74), 0);
  // the video starts right above Chennai, with a marker on it (13.08 north, 80.27 east)
  const LAT = rad(13.08), LON = rad(80.27), pin = document.querySelector('.pin'), spot = new THREE.Vector3();
  const above = new THREE.Quaternion().setFromEuler(new THREE.Euler(LAT, rad(-90) - LON, 0)), rest = g.quaternion.clone();
  const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  // roll the globe under the mouse: the surface follows the pointer, in any direction
  const roll = (dx, dy) => {
    const angle = Math.hypot(dx, dy);
    if (angle < 1e-6) return;
    g.quaternion.premultiply(turn.setFromAxisAngle(axis.set(dy / angle, dx / angle, 0), angle)).normalize();
  };
  // ----- guess a spot: a street photo bursts out of the Earth, the reader clicks where it is, and so does the project -----
  const flip = canvas.closest('.flip'), $ = q => flip.querySelector(q), look = $('.look'), panel = $('.round'), big = $('.snap'), shotOf = $('.snap img'), aura = $('.aura');
  const truth = $('.mark.truth'), aimed = $('.mark.guess'), mine_ = $('.mark.yours'), named = new Intl.DisplayNames(['en'], { type: 'region' });
  const on = ([lat, lon]) => new THREE.Vector3(Math.cos(rad(lat)) * Math.cos(rad(lon)), Math.sin(rad(lat)), -Math.cos(rad(lat)) * Math.sin(rad(lon)));
  const facing = v => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.asin(v.y), rad(-90) - Math.atan2(-v.z, v.x), 0));
  const ramp = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const zone = { dir: { value: new THREE.Vector3(0, 1, 0) }, reach: { value: 0 }, tint: { value: new THREE.Color() } };
  // how sure it is: a circle lying on the ground
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1.003, 96, 48), new THREE.ShaderMaterial({
    uniforms: zone, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vO; void main() { vO = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 dir, tint; uniform float reach; varying vec3 vO;
      void main() {
        float a = acos(clamp(dot(normalize(vO), dir), -1., 1.)), w = fwidth(a), inside = 1. - smoothstep(reach - w, reach, a);
        float edge = 1. - smoothstep(w, w * 2.2, abs(a - reach + w));
        float k = max(inside * .26, edge) * step(.0001, reach);
        if (k < .01) discard;
        gl_FragColor = vec4(tint, k);
        #include <colorspace_fragment>
      }`,
  }));
  disc.renderOrder = 2; disc.visible = false; g.add(disc);
  const threadMats = ['#f0b400', '#fff'].map(color => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  // while someone is guessing, the whole near side is in daylight with fewer clouds, so the land is easy to see
  const lamp = new THREE.Vector3(-.52, .44, .73).normalize();
  // lit like a film: the sun starts behind the Earth, rises over its edge as the camera pulls back, and sets again on the way out
  let swayX = 0, swayY = 0;
  const lightUp = dt => {
    const k = film.on ? film.land : 1, up_ = ramp(k, .3, 1), out = Math.max(0, k - 1);
    swayX += (mouse.x - swayX) * (1 - Math.exp(-dt * 2.5)); swayY += (mouse.y - swayY) * (1 - Math.exp(-dt * 2.5));
    const az = rad(168 - 96 * up_ + out * 70 - swayX * 14 * up_), el = rad(24 - swayY * 10 * up_);
    u.sun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    if (aside) u.sun.value.lerp(lamp, aside).normalize();
    u.clear.value = aside; cine.value = 1 - aside * .6;
  };
  ball.onBeforeRender = () => {};
  let aside = 0, charge = 0, whirl = 0; // how far the Earth has moved aside, how wound up it is, how fast it spins
  let ask = null, threads = [], token = 0, score = [0, 0], seenAll = [];
  const place = (el, v, show) => {
    const p = v.clone().applyQuaternion(g.quaternion), front = p.z > 1 / camera.position.z + .02; // hidden behind the Earth or not
    p.project(camera);
    el.style.opacity = front ? show : 0;
    el.dataset.x = p.x;
    el.style.transform = `translate(${((p.x + 1) / 2 * canvas.clientWidth).toFixed(1)}px, ${((1 - p.y) / 2 * canvas.clientHeight).toFixed(1)}px)`;
  };
  const wait = ms => new Promise(r => setTimeout(r, still.matches ? 0 : ms));
  const tidy = () => { disc.visible = false; for (const m of threads) { g.remove(m); m.geometry.dispose(); } threads = []; truth.style.opacity = aimed.style.opacity = mine_.style.opacity = 0; };
  const stop = () => { token++; ask = null; charge = whirl = 0; tidy(); flip.classList.remove('asking', 'guessing'); big.classList.remove('scan'); big.hidden = panel.hidden = true; look.hidden = false; };
  film.hush = () => { if (ask) stop(); };
  const km = n => `${Math.round(n).toLocaleString('en')} km`;
  // the words beside the photo
  const say = (head, hint, { far, sure, again, skip } = {}) => {
    panel.hidden = false; $('.ask-big').textContent = head; $('.hint').textContent = hint; $('.hint').hidden = !hint;
    $('.far').hidden = !far; if (far) {
      const most = Math.max(...far.map(f => f[1]), 1);
      $('.far').replaceChildren(...far.map(([who, n]) => {
        const row = document.createElement('li'), num = document.createElement('span'); row.className = who === 'you' ? '' : 'ai'; num.textContent = km(n); row.append(who, num); row.style.setProperty('--share', Math.max(.012, n / most));
        return row;
      }));
    }
    $('.sure').hidden = !sure; $('.sure').textContent = sure || '';
    $('.again').hidden = !again; $('.again').textContent = again || ''; $('.skip').hidden = !skip;
    if (!still.matches) { panel.classList.remove('pop'); void panel.offsetWidth; panel.classList.add('pop'); }
  };
  // where the photo comes out: the middle of the Earth, or the clicked place on it
  const mouth = v => {
    camera.updateMatrixWorld(); const p = (v ? v.clone().applyQuaternion(g.quaternion) : new THREE.Vector3()).project(camera);
    return [(p.x + 1) / 2 * canvas.clientWidth, (1 - p.y) / 2 * canvas.clientHeight];
  };
  // the photo flies between a small round hole in the Earth and its big place on the page
  const fly = (v, out) => {
    if (still.matches || !film.on) return Promise.resolve();
    const [x, y] = mouth(v), w = big.offsetWidth, h = big.offsetHeight, dx = x - big.offsetLeft - w / 2, dy = y - big.offsetTop - h / 2, side = Math.min(w, h) / 2;
    const hole = `inset(${h / 2 - side}px ${w / 2 - side}px round ${side}px)`;
    const small = { transform: `translate(${dx}px, ${dy}px) rotate(-38deg) scale(.015)`, clipPath: hole };
    const mid = { transform: `translate(${dx * .55}px, ${dy * .55 - h * .05}px) rotate(-9deg) scale(.46)`, clipPath: hole, offset: .42 };
    const full = { transform: 'none', clipPath: 'inset(0px 0px round 10px)' };
    if (!out) return big.animate([full, { ...mid, offset: .5 }, small], { duration: 480, easing: 'cubic-bezier(.6, 0, .9, .5)', fill: 'forwards' }).finished;
    const [flash, ring] = $('.burst').children, at = `translate(${x}px, ${y}px)`;
    flash.animate([{ transform: `${at} scale(.1)`, opacity: 0 }, { transform: `${at} scale(1.5)`, opacity: 1, offset: .25 }, { transform: `${at} scale(3)`, opacity: 0 }], { duration: 800, easing: 'ease-out' });
    ring.animate([{ transform: `${at} scale(.1)`, opacity: 1 }, { transform: `${at} scale(6)`, opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.1, .7, .3, 1)' });
    shotOf.animate([{ scale: 1.5 }, { scale: 1 }], { duration: 1900, easing: 'cubic-bezier(.15, .8, .2, 1)' });
    return big.animate([small, mid, full], { duration: 1150, easing: 'cubic-bezier(.3, .7, .15, 1)' }).finished;
  };
  // game: the reader guesses first. Otherwise the photo comes from the place that was clicked, and only the project guesses.
  const start = async (n, game) => {
    const out = !!ask?.out, before = ask?.from; token++; const mine = token, q = GUESSES[n], from = on(q.at), late = () => mine !== token;
    tidy(); big.classList.remove('scan'); flip.classList.remove('guessing'); flip.classList.add('asking'); look.hidden = true; panel.hidden = true;
    ask = { q, from, to: on(q.guess), game, out, small: out, phase: 'spin', time: 0, a: g.quaternion.clone(), b: facing(from) };
    if (out) { await fly(null, false).catch(() => {}); if (late()) return; big.hidden = true; big.getAnimations().forEach(a => a.cancel()); }
    const pic = new Image(); pic.src = `images/guesses/${n}.webp`;
    await Promise.all([pic.decode().catch(() => {}), wait(out ? 650 : 950)]); if (late()) return;
    shotOf.src = aura.src = pic.src; await shotOf.decode().catch(() => {}); if (late()) return;
    shotOf.alt = game ? 'A street photo from somewhere in the world' : `Street photo taken in ${whereIs(q)}`;
    $('.snap figcaption').textContent = `Photo: ${q.by}, Mapillary, CC BY-SA 4.0`;
    big.hidden = false; const done = fly(game ? null : from, true); ask.out = true; ask.phase = 'out';
    setTimeout(() => { if (!late() && ask) ask.small = true; }, 230); // the photo leaves first, then the Earth moves aside
    await wait(550); if (late()) return;
    if (game) say('where is this?', 'spin the earth and tap your guess. then the model takes its turn.', { skip: true });
    await done.catch(() => {}); if (late()) return;
    if (game) { if (ask.phase === 'out') { ask.phase = 'wait'; flip.classList.add('guessing'); } } else answer();
    if (still.matches) redraw();
  };
  const country = c => c === 'OTHER' ? 'somewhere else' : named.of(c), whereIs = q => [q.city, country(q.country)].filter(Boolean).join(', ');
  const line = (from, to, mat) => { // from the real place to a guess, lifted off the ground
    const angle = from.angleTo(to); if (angle < .002) return;
    const about = new THREE.Vector3().crossVectors(from, to).normalize(), pts = Array.from({ length: 61 }, (_, i) => from.clone().applyAxisAngle(about, angle * i / 60).multiplyScalar(1.006 + Math.sin(i / 60 * Math.PI) * angle * .11));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .009, 8), mat); m.geometry.setDrawRange(0, 0); g.add(m); threads.push(m);
  };
  const answer = async yours => {
    const mine = token, { q, from, to } = ask, late = () => mine !== token; flip.classList.remove('guessing');
    const middle = from.clone().add(to); if (yours) middle.add(yours);
    ask = { ...ask, yours, phase: 'answer', time: 0, free: false, a: g.quaternion.clone(), c: facing(from.angleTo(to) > 1.6 || (yours && from.angleTo(yours) > 1.6) || middle.length() < .3 ? from : middle.normalize()), reach: q.radius / 6371 };
    line(from, to, threadMats[0]); if (yours) line(from, yours, threadMats[1]);
    zone.dir.value.copy(to); zone.reach.value = 0; disc.visible = true;
    say('the model is looking', yours ? 'your guess is in.' : ''); if (!still.matches) big.classList.add('scan');
    if (still.matches) { ask.time = 9; g.quaternion.copy(ask.c); act(0); redraw(); }
    await wait(3300); if (late()) return;
    const [top, share] = q.top[0], sure = `it said ${country(top)}, ${share}% sure.`, place = `it was ${whereIs(q)}.`;
    shotOf.alt = `Street photo taken in ${whereIs(q)}`;
    if (yours) {
      const you = from.angleTo(yours) * 6371, won = you < q.km; score[won ? 0 : 1]++;
      say(won ? 'you won!' : 'the model won', place, { far: [['you', you], ['the model', q.km]], sure: `${sure} score: you ${score[0]}, model ${score[1]}.`, again: 'next photo' });
    } else say(`${km(q.km)} off`, place, { sure, again: 'guess a spot' });
    $('.again').focus({ preventScroll: true });
  };
  const act = dt => {
    const s = ask.time += dt; camera.updateMatrixWorld();
    if (ask.phase === 'spin' && !ask.game) g.quaternion.slerpQuaternions(ask.a, ask.b, ramp(s, 0, .85));
    if (ask.phase !== 'answer') return;
    if (!ask.free) g.quaternion.slerpQuaternions(ask.a, ask.c, ramp(s, 1.1, 2.1));
    camera.updateMatrixWorld();
    for (const m of threads) m.geometry.setDrawRange(0, Math.floor(ramp(s, 2.2, 3.1) * 120) * 48);
    const x = ramp(s, 1.3, 2); zone.reach.value = ask.reach * (x + Math.sin(x * Math.PI) * .08);
    if (ask.yours) place(mine_, ask.yours, ramp(s, 0, .15)); place(aimed, ask.to, ramp(s, 1.2, 1.4)); place(truth, ask.from, ramp(s, 2.1, 2.3));
    // the labels point away from the real place
    const tx = +truth.dataset.x; for (const m of [aimed, mine_]) m.classList.toggle('left', +m.dataset.x < tx);
    const by = ask.yours && ask.from.angleTo(ask.yours) < ask.from.angleTo(ask.to) ? mine_ : aimed; truth.classList.toggle('left', +by.dataset.x >= tx);
  };
  const loose = () => !ask || ask.free || ask.phase === 'wait' || ask.phase === 'out'; // free to be turned by hand
  const ray = new THREE.Raycaster();
  const press = { x: 0, y: 0 };
  canvas.addEventListener('pointerdown', e => { press.x = e.clientX; press.y = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6 || (film.on && film.land < .98)) return; // that was a drag
    const b = canvas.getBoundingClientRect();
    camera.updateMatrixWorld(); scene.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    const hit = ray.intersectObject(ball)[0];
    if (!hit) return;
    const v = g.worldToLocal(hit.point.clone()).normalize();
    if (!ask) { score = [0, 0]; deal(); } else if (ask.phase === 'wait') answer(v);
  });
  // every photo comes once before any comes again
  const deal = () => { if (!seenAll.length) seenAll = GUESSES.map((_, i) => i).sort(() => Math.random() - .5); start(seenAll.pop(), true); };
  $('.play').addEventListener('click', () => { if (film.on && film.land < .98) return; score = [0, 0]; deal(); });
  $('.again').addEventListener('click', () => { if (ask?.phase === 'answer') deal(); });
  $('.skip').addEventListener('click', () => { if (ask?.game && (ask.phase === 'wait' || ask.phase === 'out')) answer(); });
  $('.back').addEventListener('click', async () => {
    const mine = ++token; if (ask) ask.phase = 'leave'; tidy(); panel.hidden = true; if (ask) ask.out = ask.small = false;
    await fly(null, false).catch(() => {}); if (mine !== token) return;
    stop(); big.getAnimations().forEach(a => a.cancel()); $('.play').focus({ preventScroll: true }); if (still.matches) redraw();
  });

  canvas.addEventListener('pointerdown', e => { held = true; px = e.clientX; py = e.clientY; vx = vy = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!held) return;
    const k = 2.4 / (film.on ? canvas.clientHeight * 4.5 / camera.position.z : canvas.clientHeight); // turns the drag into an angle
    vx = (e.clientX - px) * k; vy = (e.clientY - py) * k; px = e.clientX; py = e.clientY;
    if (ask?.phase === 'answer' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) ask.free = true;
    if (loose()) roll(vx, vy);
    if (still.matches) { if (ask) act(0); redraw(); }
  });

  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { held = false; });
  return {
    onReady(draw) { redraw = draw; },
    paint(c, light) {
      zone.tint.value.copy(c);
      // read the page colour by painting one pixel, as browsers write mixed colours in different ways
      const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
      pen.fillStyle = light ? '#0b1626' : behind(canvas.parentElement); pen.fillRect(0, 0, 1, 1);
      const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
      u.page.value.setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace);
      glow.value = light ? .7 : 1;
    },
    fit(w, h) {
      if (!film.on) { camera.clearViewOffset(); camera.position.z = 4.5 * Math.max(1, h / w); return; }
      // the picture fills the screen here, so work out how big the Earth should be on it
      camera.position.z = 4.5 * h / (w > 800 ? Math.min(w * .5, h * .92) : Math.min(w * 1.08, h * (h < 700 ? .4 : .48)));
    },
    move(t) {
      const dt = Math.min(Math.max(t - last, 0), .05); last = t; lightUp(dt);
      if (film.on) {
        // starts right above the ground and pulls back into space, sliding to its place on the page
        const w = canvas.clientWidth, h = canvas.clientHeight, k = film.land, far = camera.userData.z || 4.5;
        aside += ((ask?.small ? 1 : 0) - aside) * (1 - Math.exp(-dt * 4.6)); if (!ask && aside < .001) aside = 0;
        charge += ((ask?.phase === 'spin' ? 1 : 0) - charge) * (1 - Math.exp(-dt * 6));
        // during a round the Earth is a small ball under the words (or between the photo and the words on upright screens)
        const tall = w <= 800 || h > w, D = tall ? Math.min(w * .6, h * .23) : Math.min(w * .25, h * (h < 760 ? .33 : .38)), pad = look.parentElement.offsetLeft;
        const sx = w > 800 ? -w * .14 * k : 0, sy = w > 800 ? 0 : h * (h < 700 ? .245 : .22) * k;
        const ax = tall ? 0 : w / 2 - pad - Math.max(D / 2, w * .135), ay = tall ? h / 2 - (60 + h * (h <= 700 ? .44 : .49)) : h / 2 - (h - pad - D / 2 - 6);
        const zs = Math.hypot(3.732 * h / D, 1), z = 1.85 * (far / 1.85) ** k;
        camera.position.z = z * (zs / z) ** aside * (1 - .13 * charge);
        camera.setViewOffset(w, h, sx + (ax - sx) * aside, sy + (ay - sy) * aside, w, h);
        // while pulling back, turn from Chennai to however the globe was last left
        if (k < 1) g.quaternion.slerpQuaternions(above, rest, k * k);
        camera.updateMatrixWorld();
        spot.set(Math.cos(LAT) * Math.cos(LON), Math.sin(LAT), -Math.cos(LAT) * Math.sin(LON)).applyQuaternion(g.quaternion).project(camera);
        pin.style.transform = `translate(${((spot.x + 1) / 2 * w).toFixed(1)}px, ${((1 - spot.y) / 2 * h).toFixed(1)}px)`;
        if (k < 1) { vx = vy = 0; return; }
      }
      rest.copy(g.quaternion);
      if (ask) act(dt);
      if (held) { vx *= .8; vy *= .8; return; } // so a pause before letting go stops the spin
      if (loose()) roll(vx, vy);
      const slow = Math.exp(-dt * 2.2); vx *= slow; vy *= slow;
      whirl += ((ask?.game && ask.phase === 'spin' ? 15 : 0) - whirl) * (1 - Math.exp(-dt * (ask?.phase === 'spin' ? 4 : 2.6)));
      if (!ask || whirl > .05) g.quaternion.multiply(turn.setFromAxisAngle(up, dt * (.09 + (ask?.phase === 'answer' ? 0 : whirl))));
      u.drift.value = -t * .0004; // the clouds move a little faster than the ground
    },
  };
}));

// ---------- the small gear on the first screen ----------
function gear(teeth, m, mat) {
  const rp = teeth * m / 2, ra = rp + m * .92, rf = rp - m * 1.1, s = new THREE.Shape(), step = Math.PI * 2 / teeth;
  const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    [[rf, -.31], [rp, -.235], [ra, -.12], [ra, .12], [rp, .235], [rf, .31]].forEach(([r, k], j) => s[i || j ? 'lineTo' : 'moveTo'](...at(r, a + k * step)));
  }
  s.closePath();
  const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h); };
  hole(0, 0, m * 1.6);
  if (teeth > 14) for (let i = 0; i < 6; i++) hole(...at(rp * .57, i * Math.PI / 3), rp * .17);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .42, bevelThickness: .04, bevelSize: .035, bevelSegments: 4, curveSegments: 40 });
  geo.translate(0, 0, -.21);
  const mesh = new THREE.Mesh(geo, mat); mesh.userData = { teeth, rp };
  return mesh;
}

// ---------- the four floating objects ----------

// One hidden renderer draws each of them in turn, then copies the picture into its own little canvas.
// ---------- which ball ----------
// The ball is drawn in three places (floating at the top, juggled, and bursting). Each of them joins here: `prepare` gets a new ball
// ready out of sight, and `wear` puts it on. They all change in the same moment, and never while the ball is flying.
const kit = { now: null, want: 'finale01', waiting: true, list: [], close() {}, changed() {} };
try { const id = localStorage.getItem('ball'); if (LIST.some(b => b.id === id)) kit.want = id; } catch {}
const breath = () => new Promise(done => setTimeout(done, 20));
const ready = async (renderer, scene, camera, geometry, l) => {
  for (const t of l.maps) { await breath(); renderer.initTexture(t); }
  await renderer.compileAsync(new THREE.Mesh(geometry, l.mat), camera, scene);
};
async function join(w) {
  kit.list.push(w); const l = kit.now; if (!l) return;
  await w.prepare(l); if (kit.now === l) w.wear(l);
}
let turn_of = Promise.resolve();
const change = id => { kit.want = id; try { localStorage.setItem('ball', id); } catch {} return turn_of = turn_of.then(async () => {
  if (kit.want !== id || kit.now?.id === id) return;
  let l; try { l = await look(id); } catch { kit.waiting = false; return; }
  for (let i = 0; i < kit.list.length; i++) if (kit.want === id) await kit.list[i].prepare(l);
  while (film.shot > KICK.hit && film.shot < KICK.end) await breath();
  if (kit.want !== id) { discard(l); return; }
  const old = kit.now; kit.now = l; kit.waiting = false; for (const w of kit.list) w.wear(l);
  kit.changed(); if (old) discard(old);
}).catch(() => { kit.waiting = false; }); };
// the one he juggles, in its own small picture. The lamps stay where they are while the ball turns.
function matchBall() {
  const box = document.createElement('canvas'), FAR = 7;
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: box, antialias: true, alpha: true }); } catch { return null; }
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.debug.checkShaderErrors = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(2 * Math.asin(1 / FAR) * 180 / Math.PI * 1.012, 1, .1, 20), mesh = starball();
  camera.position.z = FAR;
  const key = new THREE.DirectionalLight('#fff6e8', 3.7), rim = new THREE.DirectionalLight('#a9c8ff', 1.8), fill = new THREE.HemisphereLight('#ffffff', '#6b4a1e', .5);
  key.position.set(-3.5, 5.5, 4.5); rim.position.set(5, .5, -3); scene.add(mesh, key, rim, fill);
  mesh.rotation.set(.42, -.32, .2);
  const turn = new THREE.Quaternion(), axis = new THREE.Vector3();
  let size = 0;
  return {
    box, mesh,
    paint() { scene.environment?.dispose(); scene.environment = studio(renderer, 'objects', isLight(root)); scene.environmentIntensity = isLight(root) ? .8 : .7; },
    async ready() { this.paint(); await renderer.compileAsync(scene, camera); this.draw(120, 0, 0, 0); await join(this); },
    prepare: l => ready(renderer, scene, camera, mesh.geometry, l), wear(l) { mesh.material = l.mat; },
    // x, y, z: how far it turned about each axis, in radians
    draw(wide, x, y, z) {
      const want = Math.min(480, Math.ceil(wide * Math.min(devicePixelRatio || 1, 2) * 1.6 / 16) * 16); // drawn larger than it is shown, so the grain does not flicker
      if (want && want !== size) { size = want; renderer.setSize(size, size, false); }
      const a = Math.hypot(x, y, z); if (a) mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(x / a, y / a, z / a), a));
      mesh.visible = !kit.waiting; renderer.render(scene, camera);
    },
  };
}
// ---------- the skills ----------
// He kicks the ball, it flies at the camera, bursts along its seams, and the 3D logos shoot out of it.
function solid(svg, { depth = 17, bevel = 1.5, raise = {}, thin = {}, paint = {}, skip = [] } = {}) {
  const g = new THREE.Group(), parts = new SVGLoader().parse(svg).paths;
  parts.forEach((path, i) => {
    if (skip.includes(i)) return;
    const fill = path.userData.style.fill || '#000';
    const mat = shell(paint[i] || (fill.startsWith('url') ? '#888' : fill));
    for (const shape of path.toShapes()) {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: thin[i] ?? depth, bevelThickness: bevel, bevelSize: bevel * .55, bevelOffset: -bevel * .3, bevelSegments: 4, curveSegments: 14 });
      geo.scale(1, -1, -1); // the y axis of an SVG points down
      const m = new THREE.Mesh(geo, mat); m.position.z = raise[i] || 0; m.userData.part = i; g.add(m);
    }
  });
  return g;
}
const shell = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: .3, metalness: .08, clearcoat: 1, clearcoatRoughness: .08, ...more });
const block = (points, depth, mat, z = 0) => {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelThickness: .025, bevelSize: .02, bevelSegments: 4 }), mat);
  m.position.z = z; return m;
};
const LOGOS = {
  Python: () => solid(pythonSvg, { paint: ['#3674a8', '#ffcb2e'], skip: [2], depth: 20, bevel: 3 }),
  PyTorch: () => solid(pytorchSvg, { depth: 18, bevel: 3 }),
  'C++': () => solid(cppSvg, { depth: 18, raise: { 3: 3.5 }, bevel: 1.2 }),
  TypeScript: () => solid(tsSvg, { thin: { 0: 8 }, raise: { 0: -5 }, paint: ['#ffffff', '#2f78c8'], bevel: 1.4 }),
  Java: () => solid(javaSvg, { depth: 11, bevel: 1.1 }),
  SQL() {
    const g = new THREE.Group(), mat = shell('#f0b400', { metalness: .5, roughness: .24 });
    const r = 1, h = .46, b = .1, pts = [[0, 0], [r - b, 0]];
    for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([r - b + b * Math.sin(a), b - b * Math.cos(a)]); }
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([r - b + b * Math.cos(a), h - b + b * Math.sin(a)]); }
    pts.push([0, h]);
    const geo = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, mat); m.position.y = i * .56; g.add(m); }
    g.userData.tip = .42; return g;
  },
  'Next.js'() {
    const g = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .24, 96), shell('#08080a', { roughness: .2 })), ring = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 20, 120), shell('#e9ebef', { metalness: 1, roughness: .2 }));
    disc.rotation.x = Math.PI / 2; ring.position.z = .12; g.add(disc, ring);
    const white = shell('#ffffff', { roughness: .35 });
    g.add(block([[-.4, -.46], [-.26, -.46], [-.26, .46], [-.4, .46]], .05, white, .13), block([[.25, -.08], [.39, -.08], [.39, .46], [.25, .46]], .05, white, .13), block([[-.4, .46], [-.25, .46], [.58, -.58], [.48, -.68]], .05, white, .131));
    return g;
  },
  React() {
    const g = new THREE.Group(), mat = shell('#4fd0f5', { metalness: .25, roughness: .22 });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(.2, 40, 28), mat));
    for (let i = 0; i < 3; i++) {
      const pts = Array.from({ length: 90 }, (_, k) => new THREE.Vector3(1.05 * Math.cos(k / 90 * Math.PI * 2), .4 * Math.sin(k / 90 * Math.PI * 2), 0));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 200, .055, 18, true), mat);
      m.rotation.z = i * Math.PI / 3; g.add(m);
    }
    return g;
  },
  Redis() {
    // three red slabs, with the star, disc and triangle on top
    const g = new THREE.Group(), red = shell('#d8281c'), white = shell('#ffffff'), s = new THREE.Shape(), a = .86, r = .16;
    s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
    const geo = new THREE.ExtrudeGeometry(s, { depth: .22, bevelThickness: .05, bevelSize: .05, bevelSegments: 5, curveSegments: 12 }), inner = new THREE.Group();
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, red); m.position.z = i * .42; inner.add(m); }
    const star = Array.from({ length: 10 }, (_, k) => { const q = k % 2 ? .12 : .29, t = k * Math.PI / 5; return [q * Math.cos(t), q * Math.sin(t)]; });
    const top = 1.14, st = block(star, .03, white, top); st.position.x = .3; st.position.y = .34;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .07, 48), white); disc.rotation.x = Math.PI / 2; disc.position.set(-.36, .1, top);
    const tri = block([[-.22, -.16], [.22, -.16], [0, .22]], .03, shell('#7a0c00'), top); tri.position.x = .3; tri.position.y = -.36;
    inner.add(st, disc, tri); inner.rotation.set(-Math.PI / 2, 0, Math.PI / 4); g.add(inner); g.userData.tip = .55; return g;
  },
  Vercel() { const g = new THREE.Group(), m = block([[-1, -.86], [1, -.86], [0, .87]], .36, shell('#fff', { metalness: .3 }), -.18); m.userData.ink = ['#f4f5f7', '#0d0d10']; g.add(m); return g; },
  NumPy: () => solid(numpySvg, { depth: 16, bevel: 1.4, paint: ['#4dabcf', '#4c75cf'] }),
  pandas() { const g = solid(pandasSvg, { depth: 20, bevel: 1.6 }); for (const m of g.children) if (m.userData.part === 0) m.userData.ink = ['#f4f5f7', '#1c0a63']; return g; },
  Git: () => solid(gitSvg, { depth: 18, bevel: 2.4 }),
};
// The moments of the kick. Scrolling past `call` only gives him the sign: he volleys the ball on his next touch, and from
// `hit` to `end` it plays by itself, so it can never stop halfway.
const KICK = { call: 2.82, hit: 3.2, burst: 3.76, end: 4.9 };
// The film stands still at `from` for `long` screens of scrolling, so there is time to look at the logos.
const TOUR = { from: 5.2, long: .6 };
const slow = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
(function burst() {
  const section = document.querySelector('.skills'), box = section.querySelector('.strip'), names = [...box.querySelectorAll('li')], N = names.length;
  // rows like the honeycomb on the ball
  const ROWS = { wide: [4, 5, 4], tall: [3, 2, 3, 2, 3] };
  const make = () => view('wheel', 24, (scene, camera, canvas, renderer) => {
    const HIGH = 10; let unit = 100, W = 1, H = 1, size = 1, last = 0, near = null;
    // show it to the graphics chip once, in a corner of the hidden canvas, so nothing has to be prepared during the kick
    const warm = async o => {
      await renderer.compileAsync(o, camera, scene);
      if (film.shot > KICK.hit) return;
      const was = scene.children.map(c => c.visible); for (const c of scene.children) c.visible = c.isLight || c === o;
      renderer.setViewport(0, 0, 8, 8); renderer.render(scene, camera); renderer.setViewport(0, 0, W, H);
      scene.children.forEach((c, i) => { c.visible = was[i] ?? false; });
    };
    // the huge word behind them, and the yellow that floods in through the last one
    const giant = document.createElement('div'), flood = document.createElement('div'); giant.className = 'giant'; flood.className = 'flood';
    giant.setAttribute('aria-hidden', 'true'); document.querySelector('.glowing').after(giant, flood);
    const nameOf = li => (li.querySelector('.sr') || li.querySelector('.type')).textContent.trim();
    const words = ['Skills', ...names.map(nameOf)].map((text, n) => {
      const w = document.createElement('p'); w.className = 'huge'; if (n) { w.style.cssText = names[n - 1].getAttribute('style'); w.dataset.name = text; }
      [...text].forEach((l, i) => { const o = document.createElement('span'), s = document.createElement('span'); s.textContent = l; s.style.setProperty('--i', i); o.append(s); w.append(o); });
      giant.append(w); return w;
    });
    const fitWords = () => { for (const w of words) {
      const wide = W > 800 ? W - 2 * Math.min(104, W * .072) : W * .95, most = Math.min(H * .74, W * (W > 800 ? .5 : .62)), measure = f => { w.style.fontStretch = f + '%'; w.style.fontSize = '100px'; return w.offsetWidth / 100; };
      const a = measure(62), b = measure(125), size = Math.min(most, wide / a), k = Math.min(1, Math.max(0, (wide / size - a) / (b - a)));
      w.style.fontStretch = `${(62 + 63 * k).toFixed(1)}%`; w.style.fontSize = `${size.toFixed(1)}px`;
    } };
    document.fonts?.ready.then(() => { if (W > 1) fitWords(); });
    let shownWord = null;
    // the old word leaves on one side while the new one comes in from the other
    const say_ = n => {
      if (n === shownWord) return; const on = n ?? -9, before_ = shownWord ?? -9, up = on > before_; shownWord = n;
      for (const [k, w] of words.entries()) {
        if (k === on) { w.className = `huge ${up ? 'low' : 'high'}`; w.offsetWidth; w.className = 'huge move in'; }
        else if (k === before_) w.className = `huge move ${up ? 'high' : 'low'}`;
        else w.className = 'huge';
      }
    };
    // ----- the shadow on the big word: the logo is drawn into a small picture first, and that picture is blurred -----
    const lens = new THREE.PerspectiveCamera(24, 1, .1, 100), ROOM = 1.42, glass = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    lens.position.z = HIGH / (2 * Math.tan(THREE.MathUtils.degToRad(12)));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tex: { value: null }, r: { value: 0 }, px: { value: 1 }, o: { value: 1 }, black: { value: 0 }, box: { value: new THREE.Vector4() } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'uniform vec4 box; varying vec2 p; void main() { p = uv; gl_Position = vec4(box.xy + position.xy * box.zw, 0., 1.); }',
      fragmentShader: `uniform sampler2D tex; uniform float r, px, o, black; varying vec2 p;
        void main() { float l = max(0., log2(r * px * .3)); vec4 c = textureLod(tex, p, l); float n = 1.;
          if (r > .001) for (int i = 0; i < 30; i++) { float a = float(i) * 2.39996, d = sqrt((float(i) + .5) / 30.) * r; c += textureLod(tex, p + d * vec2(cos(a), sin(a)), l); n += 1.; }
          c /= n; gl_FragColor = vec4(c.rgb / max(c.a, 1e-4), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * c.a * (1. - black), c.a) * o; }`,
    }));
    sheet.frustumCulled = false; const flatScene = new THREE.Scene(); flatScene.add(sheet);
    const alone = (holder, does) => { const was = scene.children.map(c => c.visible); for (const c of scene.children) c.visible = c.isLight || c === holder; does(); scene.children.forEach((c, i) => { c.visible = was[i]; }); };
    // draws one of them in the middle of a square, straight on
    const portrait = (i, room, does) => { const h = i.holder, p = h.position.clone(), s = h.scale.x; h.position.set(0, 0, 0); h.scale.setScalar(HIGH / room); alone(h, does); h.position.copy(p); h.scale.setScalar(s); };
    const faint = new THREE.Color(), hue = new THREE.Color();
    // k: how far the colour has gone out of it
    const fade = (i, k) => { if (Math.abs(k - i.pale) < .002 && !i.fresh) return; i.pale = k; i.fresh = false; for (const m of i.mats) { m.color.lerpColors(m.userData.base, faint, k * .86); m.clearcoat = 1 - .9 * k; } };
    const items = names.map((li, n) => {
      const key = (li.querySelector('.sr') || li.querySelector('.type')).textContent.trim(), holder = new THREE.Group();
      const item = { li, holder, n, x: 0, y: 0, px: 0, py: 0, wait: 0, big: 0, turn: 0, spin: 0, inks: [], mats: [], pale: 0, S: 1, X: 0, Y: 0 };
      scene.add(holder); holder.visible = false;
      later(async () => {
      const mesh = LOGOS[key]();
      const b = new THREE.Box3().setFromObject(mesh), s = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
      const wrap = new THREE.Group(); mesh.position.sub(mid); wrap.add(mesh); wrap.scale.setScalar(1 / Math.max(s.x, s.y * 1.02)); wrap.rotation.x = mesh.userData.tip || 0;
      wrap.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      item.inks = mesh.children.filter(m => m.userData.ink); for (const m of item.inks) m.material.color.set(m.userData.ink[isLight(canvas) ? 1 : 0]);
      const mats = new Set(); mesh.traverse(o => { if (o.isMesh) mats.add(o.material); }); item.mats = [...mats]; for (const m of mats) m.userData.base = m.color.clone();
      holder.add(wrap); await warm(holder);
      }, async () => {
        renderer.setRenderTarget(glass); const soon = renderer.compileAsync(holder, lens, scene); renderer.setRenderTarget(null); await soon;
        if (film.shot <= KICK.hit) { portrait(item, ROOM, () => { renderer.setRenderTarget(glass); renderer.render(scene, lens); renderer.setRenderTarget(null); }); }
      });
      return item;
    });
    // the Vercel lettering has its own triangle, which the 3D one replaces
    const v = names.find(li => li.textContent.includes('Vercel')).querySelector('.word'); v.setAttribute('viewBox', '128 -32.2 384 185'); v.style.width = '2.076em';
    lamps(scene, 9, true);
    const ball = starball(), shell_ = new THREE.Group(); let pieces = ball.userData.pieces();
    shell_.add(...pieces); scene.add(ball, shell_); ball.visible = shell_.visible = false;
    later(() => warm(ball), () => warm(shell_), () => join({
      async prepare(l) { await ready(renderer, scene, camera, ball.geometry, l); l.cut = l.pieces(); tumble(l.cut); },
      wear(l) { for (const m of pieces) m.geometry.dispose(); pieces = l.cut; ball.material = l.mat; shell_.clear(); shell_.add(...pieces); },
    }), () => { film.ready = true; });
    // every piece gets its own tumble
    const tumble = list => list.forEach((m, k) => { const r = q => { const x = Math.sin((k + 1) * q) * 43758.5; return x - Math.floor(x); }; Object.assign(m.userData, { axis: new THREE.Vector3(r(1.3) - .5, r(2.7) - .5, r(4.1) - .5).normalize(), fast: 3 + r(5.9) * 6, far: .75 + r(7.7) * .6 }); });
    tumble(pieces);
    const start = new THREE.Quaternion(), q = new THREE.Quaternion(), axis = new THREE.Vector3(-.86, .3, -.42).normalize(), M = new THREE.Matrix4(), A = new THREE.Matrix4(), O = new THREE.Vector3();
    const put = (o, x, y, z = 0) => o.position.set((x - W / 2) / unit, (H / 2 - y) / unit, z);
    let cx = 0, cy = 0;
    const find = (x, y) => {
      near = null; if (film.shot < 4.4 || film.at > 5.3) return;
      for (const i of items) if (Math.hypot(x - i.px, y - i.py) < size * .72) near = i;
    };
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { find(e.offsetX, e.offsetY); canvas.style.cursor = near ? 'pointer' : ''; } });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') near = null; });
    // a click turns it round once; on a phone a tap also brings up its name, and a tap beside them brings back the title
    canvas.addEventListener('click', e => { find(e.offsetX, e.offsetY); if (near) near.spin += Math.PI * 2; });
    return {
      paint(c, light) {
        faint.set(getComputedStyle(root).getPropertyValue('--deep') && light ? '#e9d9b4' : '#2c2415');
        for (const i of items) { for (const m of i.inks) { m.material.color.set(m.userData.ink[light ? 1 : 0]); m.material.userData.base?.copy(m.material.color); } i.fresh = true; }
      },
      fit(w, h) {
        W = w; H = h; unit = h / HIGH; camera.position.z = HIGH / (2 * Math.tan(THREE.MathUtils.degToRad(12)));
        const phone = w <= 800, rows = ROWS[w > h * .95 ? 'wide' : 'tall'], most = Math.max(...rows);
        fitWords(); const top = phone ? h * .13 : Math.max(90, h * .12), foot = h - (phone ? 26 : Math.max(24, h * .06)), high = Math.min((foot - top) / rows.length, phone ? 135 : 235);
        const across = Math.min((w - (phone ? 24 : 120)) / most, high * 1.5, 270); size = Math.min(high * .56, across * .62);
        const label = Math.max(phone ? 14 : 17, Math.min(26, size * .23)); cx = w / 2; cy = (top + foot) / 2;
        let n = 0;
        rows.forEach((count, r) => { for (let k = 0; k < count; k++) { const i = items[n++]; i.px = cx + (k - (count - 1) / 2) * across; i.py = cy + (r - (rows.length - 1) / 2) * high - label * .9; i.li.style.fontSize = `${label * 1.25}px`; i.low = size * .5 + label * 1.25; } });
        // the ones nearest the middle land first
        [...items].sort((a, b) => Math.hypot(a.px - cx, a.py - cy) - Math.hypot(b.px - cx, b.py - cy)).forEach((i, k) => { i.wait = k * .024; });
      },
      move(time) {
        const dt = Math.min(Math.max(time - last, 0), .05), t = film.shot; last = time;
        // 1. the flight
        const f = span(t, KICK.hit, KICK.burst), b = span(t, KICK.burst, KICK.burst + .72), from = film.foot, R = Math.min(W, H) * .235 / unit;
        ball.visible = !!from && t > KICK.hit && t < KICK.burst; shell_.visible = b > 0 && b < 1;
        if (film.ballTurn) start.copy(film.ballTurn);
        q.setFromAxisAngle(axis, (f * 1.6 + b * .5) * Math.PI * 2);
        if (ball.visible) {
          const go = 1 - (1 - f) ** 1.7;
          put(ball, from.x + (cx - from.x) * go, from.y + (cy - from.y) * (1 - (1 - f) ** 1.35) - Math.sin(f * Math.PI) * H * .12, 2 * f);
          ball.scale.setScalar(from.r / unit * (1 - f ** 1.6) + R * f ** 1.6); ball.quaternion.copy(q).multiply(start);
        }
        // 2. it comes apart along the seams
        if (shell_.visible) {
          put(shell_, cx, cy, 2); shell_.scale.setScalar(R); shell_.quaternion.identity();
          const out = 1 - (1 - b) ** 2.6; q.multiply(start);
          for (const m of pieces) {
            const { c, axis: a, fast, far } = m.userData;
            O.copy(c).applyQuaternion(q); const s = 1 - b ** 3;
            M.makeTranslation(O.x * (1 + out * 4.2 * far * (W > H ? 1.25 : .8)), O.y * (1 + out * 3.2 * far) - b * b * 3, O.z * (1 + out * 2.4 * far));
            m.matrix.copy(M).multiply(A.makeRotationAxis(a, out * fast)).multiply(A.makeRotationFromQuaternion(q)).multiply(A.makeScale(s, s, s)).multiply(A.makeTranslation(-c.x, -c.y, -c.z));
          }
        }
        // 3. the word behind them: the title, or the name of the one that is pointed at
        const z = film.dive; if (z > 0 || t < 4.4) near = null; const pointed = near;
        say_(t < 3.98 || film.at > 6.3 ? null : pointed ? pointed.n + 1 : 0); giant.classList.toggle('quiet', !pointed);
        giant.style.transform = `translate(${(-lean * 14).toFixed(1)}px, ${(-tip * 9).toFixed(1)}px)`;
        // the end: the ring of the last logo grows until the whole screen is inside it, and it is full of yellow
        const last_ = items[N - 1], hole = .0842, corner = Math.hypot(Math.max(last_.px, W - last_.px), Math.max(last_.py, H - last_.py)), grow = Math.exp(z * Math.log(Math.max(2, corner * 1.12 / (size * .352)))), sun = z ? size * grow * .352 * slow(z / .22) : 0;
        // 4. the logos
        for (const i of items) {
          const x = span(t, KICK.burst + i.wait * .7, KICK.burst + .5 + i.wait), y = x - 1, land = 1 + 2.1 * y ** 3 + 1.1 * y ** 2; // flies a little past its place, and settles
          const out = i !== last_ && sun ? slow((sun * 1.12 - Math.hypot(i.px - last_.px, i.py - last_.py) + size * .5) / (size * .9)) : 0; // swept away when the ring reaches it
          i.holder.visible = x > 0 && out < 1;
          i.big += ((near === i ? 1 : 0) - i.big) * (1 - Math.exp(-dt * 12)); i.turn += (i.spin - i.turn) * (1 - Math.exp(-dt * 4.5));
          i.gone = (i.gone || 0) + ((pointed && pointed !== i ? 1 : 0) - (i.gone || 0)) * (1 - Math.exp(-dt * 9)); fade(i, i.gone);
          if (x > 0) {
            const rest = slow((x - .6) / .4), bob = Math.sin(time * 1.1 + i.n * 1.7);
            i.X = cx + (i.px - cx) * land; i.Y = cy + (i.py - cy) * land - bob * size * .025 * rest * (1 - z); i.S = size * (.12 + .88 * Math.min(1, land)) * (1 + i.big * .3) * (1 - out);
            if (i === last_ && z) { i.S *= grow; i.Y -= hole * (i.S - size); }
            const calm_ = 1 - slow(z * 3);
            put(i.holder, i.X, i.Y, Math.sin(x * Math.PI) * 3.4 + i.big * .5); i.holder.scale.setScalar(Math.max(.001, i.S / unit));
            i.holder.rotation.set(tip * .16 * calm_ + y * y * (i.n % 2 ? 5 : -5), (lean * .3 + Math.sin(time * .7 + i.n) * .2 * rest) * calm_ + i.turn + out * 2 + y * y * (i.n % 3 ? -7 : 7), y * y * 2.4);
          }
          const say = slow(span(t, KICK.burst + .42 + i.wait, KICK.burst + .6 + i.wait)) * (1 - .8 * i.gone) * (1 - out) * (i === last_ ? 1 - slow(z * 8) : 1);
          i.li.style.opacity = say.toFixed(3); i.li.style.visibility = say ? 'visible' : 'hidden';
          i.li.style.transform = `translate(${i.px.toFixed(1)}px, ${(i.py + i.low + (1 - Math.min(1, say * 5)) * 14).toFixed(1)}px) translate(-50%, -50%)`;
        }
        // 5. through the ring of the last one, into the yellow
        const whole = z >= .995;
        flood.style.visibility = z && film.at < 7.5 ? 'visible' : 'hidden';
        flood.style.clipPath = whole ? 'none' : `circle(${sun.toFixed(1)}px at ${last_.X.toFixed(1)}px ${(last_.Y + last_.S * hole).toFixed(1)}px)`;
      },
      draw() {
        // the one under the mouse throws a shadow on the big word
        const lit = items.filter(i => i.holder.visible && (i.shade = i.big * (1 - slow(film.dive * 5))) > .02);
        if (!lit.length) { renderer.render(scene, camera); return; }
        renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; const u = sheet.material.uniforms;
        u.black.value = 1; for (const i of lit) {
          portrait(i, ROOM, () => { renderer.setRenderTarget(glass); renderer.clear(); renderer.render(scene, lens); renderer.setRenderTarget(null); });
          const s = i.S * ROOM * 1.04; u.tex.value = glass.texture; u.px.value = 256; u.r.value = .062; u.o.value = i.shade * (isLight(root) ? .42 : .62); u.box.value.set((i.X + i.S * .035) / W * 2 - 1, 1 - (i.Y + i.S * .075) / H * 2, s / W, s / H);
          renderer.render(flatScene, camera);
        }
        renderer.render(scene, camera); renderer.autoClear = true;
      },
    };
  });
  // with animations switched off, it stays a plain list
  const plain = () => {
    section.classList.toggle('wheel', film.on && !still.matches && !!document.getElementById('wheel'));
    if (still.matches) for (const li of names) li.style.cssText = li.style.cssText.replace(/(opacity|visibility|transform|font-size):[^;]*;?/g, '');
  };
  plain(); still.addEventListener('change', plain);
  if (!film.on) return;
  later(() => { const done = make(); plain(); return done; });
})();

// ---------- the list of balls ----------
(function chooser() {
  const about = document.querySelector('.about'), box = document.createElement('div'), open = document.createElement('button'), COLUMNS = 7, ROWS = 4;
  // the first picture on the sheet is the old star ball, which is no longer in the list
  const spot = i => `background-position:${i % COLUMNS / (COLUMNS - 1) * 100}% ${Math.floor(i / COLUMNS) / (ROWS - 1) * 100}%`;
  // Changing the ball is a substitution. Each ball has a squad number, and the board shows who goes off (red) and who comes on (green).
  const DOTS = { 0: 'ehhhhhe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '?': 'eh12404', ' ': '0000000' }; // each letter is one row of five lamps
  const BOARD = '<span class="board" aria-hidden="true"><canvas width="104" height="72"></canvas><canvas width="104" height="72"></canvas></span>';
  const lamps = (c, text, lit, unlit) => {
    const g = c.getContext('2d'), wide = text.length * 6 - 1, left = Math.floor((13 - wide) / 2); g.clearRect(0, 0, 104, 72);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) {
      const k = x - left, row = y > 0 && y < 8 && k >= 0 && k < wide && k % 6 < 5 ? parseInt(DOTS[text[Math.floor(k / 6)]][y - 1], 32) : 0;
      g.fillStyle = row >> (4 - k % 6) & 1 ? lit : unlit; g.beginPath(); g.arc(x * 8 + 4, y * 8 + 4, 3.7, 0, 7); g.fill();
    }
  };
  const number = id => id ? String(LIST.findIndex(b => b.id === id) + 1) : '?', ball_ = id => LIST.find(b => b.id === id);
  const show = (board, off, on) => { lamps(board.children[0], off, '#ff4a3d', '#2a1412'); lamps(board.children[1], on, '#3df07c', '#0f2618'); };
  open.type = 'button'; open.className = 'swap small'; open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', 'balls'); open.innerHTML = `${BOARD}<span></span>`;
  const small = open.firstChild, label = open.lastChild; label.textContent = '[footballers, make a sub]';
  box.id = 'balls'; box.className = 'balls'; box.inert = true; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Choose the ball that comes on');
  box.innerHTML = `<p class="bench">Who’s coming on?</p><div class="rack">${LIST.map((b, i) => `<label data-n="${i}" style="--n:${i}"><input type="radio" name="ball" value="${b.id}"${b.id === kit.want ? ' checked' : ''}><i style="${spot(i + 1)}"></i><span class="sr">Number ${i + 1}, ${b.name}, ${b.used}</span></label>`).join('')}</div><div class="which">${BOARD}<p aria-hidden="true"><b></b><span></span></p></div><p class="sr" role="status"></p>`;
  about.append(open, box);
  const big = box.querySelector('.board'), [name, used] = box.querySelector('.which p').children, status = box.querySelector('[role=status]');
  let playing = kit.want, off = null, warming = 0; // who is on the pitch, and who they came on for
  const say = (a, b) => { name.textContent = a; used.textContent = b; };
  const rest = () => {
    show(small, number(playing), '?'); if (warming) return;
    if (off) { show(big, number(off), number(playing)); say(ball_(playing).name, `on for ${ball_(off).name}`); }
    else { show(big, number(playing), '?'); say(ball_(playing).name, 'on the pitch now'); }
  };
  rest();
  const set = on => { if (on === about.classList.contains('picking')) return; about.classList.toggle('picking', on); box.inert = !on; open.setAttribute('aria-expanded', on); label.textContent = on ? '[done]' : '[footballers, make a sub]'; };
  open.addEventListener('click', () => set(!about.classList.contains('picking')));
  kit.close = () => set(false);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); open.focus(); } });
  box.addEventListener('pointerover', e => {
    const l = e.target.closest('label'); if (!l || e.pointerType !== 'mouse' || warming) return;
    const b = LIST[l.dataset.n]; if (b.id === playing) rest(); else { show(big, number(playing), number(b.id)); say(b.name, b.used); }
  });
  box.querySelector('.rack').addEventListener('pointerleave', rest);
  // the new ball warms up (it is loading) while its number blinks; the board goes up when it is really on
  const sub = async id => {
    clearInterval(warming); let lit = true; const next = number(id), blink = () => { show(big, number(playing), lit ? next : ' '); lit = !lit; };
    if (id === playing) { warming = 0; await change(id); rest(); return; }
    blink(); say(ball_(id).name, 'warming up'); const mine = warming = setInterval(blink, 160);
    await change(id); if (warming !== mine) return;
    clearInterval(mine); warming = 0;
    if (kit.now?.id !== id) {
      kit.want = playing; try { localStorage.setItem('ball', playing); } catch {}
      box.querySelector(`[value="${playing}"]`).checked = true; rest(); say('That ball didn’t load', 'pick another one'); status.textContent = 'That ball didn’t load. Pick another one.'; return;
    }
    off = playing; playing = id; rest(); still_(); status.textContent = `${ball_(id).name} on for ${ball_(off).name}`;
    big.classList.remove('up'); void big.offsetWidth; big.classList.add('up');
  };
  // with animations switched off the ball is a still picture, taken from the same sheet
  const flat = document.querySelector('.photo .kick'), sheet = new Image(), still_ = () => {
    if (film.on || !sheet.naturalWidth) return;
    let c = document.querySelector('.photo canvas.kick'); if (!c) { c = document.createElement('canvas'); c.className = 'kick'; flat.replaceWith(c); }
    const n = LIST.findIndex(b => b.id === playing) + 1, s = sheet.naturalWidth / COLUMNS; c.width = c.height = s; c.getContext('2d').drawImage(sheet, n % COLUMNS * s, Math.floor(n / COLUMNS) * s, s, s, 0, 0, s, s);
  };
  if (!film.on) { sheet.onload = still_; sheet.src = 'images/balls.webp'; }
  box.addEventListener('change', e => sub(e.target.value));
  if (kit.waiting) change(kit.want);
})();

// ---------- the wall he stands in front of ----------
const theWall = wall(document.querySelector('footer'), { isLight });

const t0 = performance.now(); let slowly = 0, tookAt = 0;
(function loop() {
  requestAnimationFrame(loop);
  if (still.matches) { work(); return; }
  const t = (performance.now() - t0) / 1000;
  film.tick?.(performance.now()); // the page moves first, then the 3D is drawn to match it
  lean += (mouse.x - lean) * .05; tip += (mouse.y - tip) * .05;
  const live = views.filter(v => v.on && !v.box.closest('.off'));
  for (const v of live) { if (v.box.id === 'word') v.rush(film.fly > .03); v.draw(t); }
  // too slow for a while? then a little less detail
  const took = Math.min(t - tookAt, .1); tookAt = t; if (working || document.hidden) slowly = 0; else slowly = Math.max(0, slowly + (took > .0215 ? 1 : -.7));
  if (slowly > 24) { slowly = 0; for (const v of live) v.ease?.(); }
  work();
})();

// ---------- page details ----------
addEventListener('pointermove', e => {
  mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1;
});

const btn = document.getElementById('theme'), order = ['auto', 'light', 'dark'];
let mode = order.includes(root.dataset.theme) ? root.dataset.theme : 'auto';
const label = () => { btn.textContent = `[${mode}]`; btn.setAttribute('aria-label', `Colour theme: ${mode}`); };
label();
const repaint = () => { views.forEach(v => v.paint()); theWall.draw(); };
btn.addEventListener('click', () => {
  mode = order[(order.indexOf(mode) + 1) % 3];
  if (mode === 'auto') delete root.dataset.theme; else root.dataset.theme = mode;
  try { mode === 'auto' ? localStorage.removeItem('theme') : localStorage.setItem('theme', mode); } catch {}
  label(); repaint();
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', repaint);

// ---------- the video ----------
// The page plays like one long camera shot, and scrolling is the play button. Times are in screens scrolled.
// With animations switched off none of this runs, and it is an ordinary page.
const LENGTH = 12.4;
const STOPS = { '#top': 0, '#work': 7.75, '#contact': LENGTH }; // where the menu links jump to
(function video() {
  if (!film.on) return;
  const $ = q => document.querySelector(q);
  const hero = $('.hero'), facts = $('.facts'), h1 = $('h1'), word = $('#word'), about = $('.about'), skills = $('.skills');
  const title = $('.work h2'), job = $('.wide'), screen_ = $('a.shot'), jobText = $('.wide .caption'), space = $('.flip'), globe = $('#globe'), spaceText = $('.flip .caption');
  const end = $('footer'), hello = $('.hello'), ends = $('.ends'), meNow = $('.me-now'), holder = $('.person'), backWall = $('.wall');
  const clamp = x => Math.min(1, Math.max(0, x));
  const part = (t, a, b) => clamp((t - a) / (b - a));                      // how far between two moments, evenly
  const ease = (t, a, b) => { const x = part(t, a, b); return x * x * (3 - 2 * x); }; // the same, starting and stopping gently
  const show = (el, on) => el.classList.toggle('off', !on);

  // ----- moving text -----
  // Cut a line into letters that can move on their own. Screen readers still get the whole line.
  const cut = el => {
    const letters = [], seen = document.createElement('span'), sr = Object.assign(document.createElement('span'), { className: 'sr', textContent: el.innerText.replace(/\s+/g, ' ').trim() });
    seen.setAttribute('aria-hidden', 'true');
    const walk = (from, to) => { for (const node of [...from.childNodes]) {
      if (node.nodeType !== 3) { const copy = node.cloneNode(false); to.append(copy); walk(node, copy); continue; }
      node.textContent.split(/(\s+)/).forEach(w => {
        if (!w.trim()) { if (w) to.append(' '); return; }
        const box = Object.assign(document.createElement('span'), { className: 'cut' });
        for (const l of w) { const s = document.createElement('span'); s.textContent = l; s.style.setProperty('--i', letters.length); letters.push(s); box.append(s); }
        to.append(box);
      });
    } };
    walk(el, seen); el.replaceChildren(sr, seen);
    return letters;
  };
  // letters come up from behind an edge one after another, and later leave over the top
  const roll = (letters, come, go = 0) => letters.forEach((s, i) => {
    const wait = i / letters.length * .55, x = ease(come, wait, wait + .45), y = ease(go, wait, wait + .45);
    s.style.transform = `translateY(${((1 - x) * 115 - y * 125).toFixed(1)}%) rotate(${((1 - x) * 14).toFixed(1)}deg)`;
  });
  cut(h1); h1.classList.add('rise');
  cut($('.facts .big')); $('.facts .big').classList.add('typed'); // typed out when the page opens
  const titleText = cut(title), skillsHead = $('.skills h2'), skillsText = cut(skillsHead), helloText = cut(hello);
  const pin = $('.pin'), place_ = cut($('.pin b'));
  const names = [[cut($('.wide h3')), 7.25], [cut($('.flip h3')), 9.75]];

  // the lines in About come up word by word
  const said = [];
  for (const p of document.querySelectorAll('.words p')) {
    const list = p.textContent.split(' '); p.textContent = '';
    list.forEach((w, i) => { const s = document.createElement('span'); s.textContent = w; p.append(s, i < list.length - 1 ? ' ' : ''); said.push(s); });
  }

  const glowing = Object.assign(document.createElement('div'), { className: 'glowing' }); document.body.prepend(glowing);
  let W = 0, H = 0;
  // ----- the eyes in the cartoon -----
  // The picture has the eyes drawn on it, so new ones go exactly on top: white, pupil, and the line of the upper lid.
  // Everything is measured in pixels of images/me-standing.webp at half size (624 x 1270).
  const EYES = [
    { lid: 'M250 194.4 C258 187.5 266 182.6 274.5 182.6 C283.5 182.6 289 189.5 292.6 199', low: 'C286 204.6 279 206.4 271 206.2 C262 205.8 255.500 201.5 250 194.4 Z', x: 273.4, y: 191.6 },
    { lid: 'M331.2 199.800 C335.500 190 341.5 182.800 350.5 182.600 C359 182.4 366 187.6 372.6 194.4', low: 'C367 201.500 361 205.8 352 206.2 C344 206.500 337.500 204.6 331.2 199.800 Z', x: 350, y: 191.6 },
  ];
  const look = { x: 0, y: 0, tx: 0, ty: 0, blink: 0, side: 0, glance: 0, wx: 0, wy: 0, reading: false, pupils: [], lids: [] };
  $('.photo').insertAdjacentHTML('beforeend', `<svg class="eyes" viewBox="0 0 624 1270" aria-hidden="true">${EYES.map((e, i) => `
    <clipPath id="eye${i}"><path d="${e.lid} ${e.low}"/></clipPath>
    <g clip-path="url(#eye${i})"><rect x="240" y="175" width="144" height="40" fill="#fff"/>
      <g class="pupil"><circle cx="${e.x}" cy="${e.y}" r="10.6" fill="#050505"/><circle cx="${e.x - 5}" cy="${e.y - 1}" r="1.9" fill="#fff"/></g>
      <g class="shut" style="transform:translateY(-34px)"><rect x="240" y="172" width="144" height="34" fill="#c87d4b"/><rect x="240" y="204" width="144" height="2.4" fill="#140a06"/></g></g>
    <path d="${e.lid}" fill="none" stroke="#0c0705" stroke-width="2.3" stroke-linecap="round"/>`).join('')}</svg>`);
  look.pupils = [...document.querySelectorAll('.pupil')]; look.lids = [...document.querySelectorAll('.shut')];
  const face = $('.photo');
  // where the word that is being read is, seen from his face
  const watch = (t, read) => {
    const n = Math.floor(read) - 2;
    if (n < 0 || t > 2.85) { look.reading = false; look.side = 0; return; }
    const w = said[Math.min(n, said.length - 1)].getBoundingClientRect(), b = face.getBoundingClientRect();
    const dx = (w.left + w.width / 2 - b.left - b.width / 2) / (W * .3), dy = (w.top + w.height / 2 - b.top - b.height * .15) / (H * .4);
    const far = Math.max(1, Math.hypot(dx, dy)); look.wx = dx / far; look.wy = dy / far; look.reading = true;
    const side = W > 800 ? Math.sign(dx) : Math.sign(dy);
    if (side !== look.side) { if (look.side) look.blink = 1; look.glance = GLANCE; } // the reader starts on this side: look there at once
    look.side = side;
  };
  // his eyes stay on the ball, with a short look now and then at the side that is being read
  const GLANCE = 1, BALL_TIME = 2.2; // seconds
  const choose = dt => {
    look.glance -= dt; if (look.glance < -BALL_TIME) look.glance = GLANCE;
    if (look.reading && look.glance > 0) { look.tx = look.wx; look.ty = look.wy; return; }
    look.tx = Math.max(-1, Math.min(1, (act.x - MID) / 300)); look.ty = Math.max(-1, Math.min(1, (act.y - 195) / 450));
  };
  const eyes = dt => {
    const k = 1 - Math.exp(-dt * 13);
    look.x += (look.tx - look.x) * k; look.y += (look.ty - look.y) * k;
    for (const p of look.pupils) p.style.transform = `translate(${(look.x * 7.6).toFixed(2)}px, ${(look.y * (look.y > 0 ? 6.2 : 4.4)).toFixed(2)}px)`;
    look.blink = Math.max(0, look.blink - dt * 4.5);
    const open = -34 + 17 * Math.max(0, look.y); // the lids come down a little when he looks down
    for (const l of look.lids) l.style.transform = `translateY(${(open * (1 - Math.sin(look.blink * Math.PI))).toFixed(2)}px)`;
  };

  // ----- he juggles the football -----
  // Same drawing, in layers: the head, the body, one leg (used twice, the second time mirrored) and the two arms with their sleeves (images/me-*.webp).
  // Legs and arms are drawn in thin slices along a line from hip to foot or shoulder to hand, so bending that line bends them.
  const PIC = { x: 120, y: 740 }, R_ = 87, HIP = 778, KNEE = 965, HEEL = 1140, END = 1262, MID = 313;
  const photo = $('.photo'), me = $('.me'), flat = $('.kick'), eyesTop = $('.eyes'), stage = document.createElement('canvas'), leg = new Image(), sleeves = [new Image(), new Image()], torso = new Image(), head = new Image();
  const soft = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  const lean = (x, y) => MID + (x - MID) * (1 - .11 * soft(285, 345, y) + .05 * soft(1120, 1190, y)); // the drawing was made this much narrower
  const middle = y => lean(y < KNEE ? mix(232, 213, soft(HIP, KNEE, y)) : mix(213, 232, soft(KNEE, HEEL, y)), y);
  const STEP = 2.5;
  // the shape of the left leg. up: how far the foot is lifted (0 to 1); dx, dy: how far the hips have moved
  function bend(up, dx, dy, air = 0) {
    const rows = []; let x = middle(PIC.y) + dx, y = PIC.y + dy;
    for (let r = PIC.y; r < END; r += STEP) {
      const thigh = soft(HIP, HIP + 90, r), shin = soft(KNEE - 60, KNEE + 60, r), foot = soft(HEEL - 12, HEEL + 14, r);
      const a = up * mix(mix(.36 * thigh, .10, shin), .34, foot), c = 1 - up * thigh * mix(mix(.27, .16, shin), 0, foot); // turned out, and shorter as it comes towards us
      rows.push([r, x, y, a, c, 1 + up * .10 * shin]);
      const mx = middle(r + STEP) - middle(r), my = STEP * c; x += mx * Math.cos(a) - my * Math.sin(a); y += mx * Math.sin(a) + my * Math.cos(a);
    }
    // the foot he stands on stays where it is
    const n = Math.round((HEEL - PIC.y) / STEP), ex = (middle(HEEL) - rows[n][1]) * (1 - up), ey = (HEEL - rows[n][2]) * (1 - up);
    const knees = Math.max(0, dy) * .55 * (1 - up);
    rows.forEach(q => { const k = soft(HIP, HEEL, q[0]); q[1] += ex * k - knees * Math.sin(Math.PI * soft(HIP, HEEL, q[0])); q[2] += ey * k - air; });
    return rows;
  }
  const LEFT = -230, TOP = 290, WIDE = 1086, TALL = 980; // the part of the picture the legs and arms can reach
  // the left arm: a, b, c are how far the upper arm with its sleeve, the forearm and the hand swing out
  const ARM = { x: 40, y: 300, end: 806, elbow: 552, wrist: 684 };
  const along = y => lean(y < 461 ? mix(150, 121, (y - 320) / 141) : y < ARM.elbow ? mix(121, 100, soft(441, ARM.elbow, y)) : mix(100, 97, soft(ARM.elbow, ARM.wrist, y)), y);
  function reach([a, b, c]) {
    const rows = []; let x = along(ARM.y), y = ARM.y;
    for (let r = ARM.y; r < ARM.end; r += STEP) {
      const t = mix(mix(a * soft(322, 412, r), b, soft(ARM.elbow - 34, ARM.elbow + 34, r)), c, soft(ARM.wrist - 22, ARM.wrist + 26, r));
      rows.push([r, x, y, t, 1, 1]);
      const mx = along(r + STEP) - along(r); x += mx * Math.cos(t) - STEP * Math.sin(t); y += mx * Math.sin(t) + STEP * Math.cos(t);
    }
    return rows;
  }
  // loose arms: the upper arm is pulled to where it wants to be, and the forearm and the hand drag a little behind
  const hang = [0, 1].map(() => [-.03, .02, -.05].map(at => ({ at, v: 0 })));
  // How players hold their arms, taken from front-on video: hanging close to the hips, hands half closed, hardly moving.
  // The arm across from the kicking foot drifts out a little to balance the leg.
  const POSE = { rest: [-.03, .02, -.05], far: [.15, .20, .08], near: [.05, -.02, -.10], head: [.12, .16, .04] };
  function swing(dt, want) {
    const steps = Math.max(1, Math.ceil(dt / .008)), h = dt / steps;
    for (let n = 0; n < steps; n++) hang.forEach((joints, i) => {
      let push = 0;
      [[95, 11], [120, 9], [190, 11]].forEach(([pull, drag], k) => { const j = joints[k]; j.v += ((want[i][k] - j.at) * pull - j.v * drag - push * .22) * h; j.at += j.v * h; push = j.v * drag; });
    });
  }
  let pen, dots = 0;
  function drawLimbs(ups, dx, dy, tilt, air) {
    const px = photo.clientWidth / 624 * Math.min(devicePixelRatio || 1, 2), w = Math.round(WIDE * px), h = Math.round(TALL * px);
    if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
    dots = px; pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h);
    // the ball's shadow on the ground: small and dark when it is low, wide and faint when it is high
    const up = Math.min(1, Math.max(0, (REST[1] - act.y) / 900 + (film.flying ? 9 : 0))), wide = 74 + up * 60, shade = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, `rgba(20, 10, 0, ${(.5 * (1 - up) ** 2.2).toFixed(3)})`); shade.addColorStop(1, 'rgba(20, 10, 0, 0)');
    pen.setTransform(px * wide, 0, 0, px * wide * .17, px * (act.x - LEFT), px * (1236 - TOP)); pen.fillStyle = shade; pen.fillRect(-1, -1, 2, 2);
    const slices = (img, rows, flip, left, top, wide, middle, end) => {
      for (const [r, x, y, a, c, s] of rows) {
        const X = flip < 0 ? 2 * MID - x : x, co = Math.cos(a), si = Math.sin(a);
        pen.setTransform(px * flip * co * s, px * si * s, px * flip * -si, px * co, px * (X - LEFT), px * (y - TOP));
        const tall = Math.min(STEP + (img === leg ? 1.2 : 2), end - r); pen.drawImage(img, 0, (r - top) * 2, wide * 2, tall * 2, left - middle(r), 0, wide, tall * c + .3);
      }
    };
    ups.forEach((up, i) => slices(leg, bend(up, dx * (i ? -1 : 1), dy, air), i ? -1 : 1, PIC.x, PIC.y, 220, middle, END + 4));
    // the arms go with the shirt when he leans
    hang.forEach((joints, i) => {
      const flip = i ? -1 : 1, rows = reach(joints.map(j => j.at)), g = tilt * flip, cg = Math.cos(g), sg = Math.sin(g);
      const place = (x, y) => [MID + dx * flip + (x - MID) * cg - (y - 762) * sg, 762 + dy - air + (x - MID) * sg + (y - 762) * cg];
      for (const q of rows) { [q[1], q[2]] = place(q[1], q[2]); q[3] += g; }
      // cloth between the lifted sleeve and the shirt
      const inner = rows.filter(q => q[0] > 335 && q[0] < 444).map(([r, x, y, a]) => { const d = lean(183, r) - along(r) - 2; return [x + d * Math.cos(a), y + d * Math.sin(a)]; }), pit = place(lean(188, 452), 452), tip = inner.at(-1);
      pen.setTransform(px * flip, 0, 0, px, px * (i ? 2 * MID - LEFT : -LEFT), -px * TOP);
      pen.beginPath(); inner.forEach(q => pen.lineTo(...q)); pen.quadraticCurveTo((tip[0] + pit[0]) / 2 + 3, Math.min(tip[1], pit[1]) - 5, ...pit); pen.lineTo(...place(lean(192, 335), 335)); pen.closePath(); pen.fillStyle = '#123c42'; pen.fill();
      pen.beginPath(); pen.moveTo(...tip); pen.quadraticCurveTo((tip[0] + pit[0]) / 2 + 3, Math.min(tip[1], pit[1]) - 5, ...pit); pen.lineWidth = 5; pen.lineCap = 'round'; pen.strokeStyle = '#070505'; pen.stroke();
      slices(sleeves[i], rows, flip, ARM.x, ARM.y, 160, along, ARM.end + 4);
    });
  }
  // where the ball sits when a foot or the head plays it
  const onFoot = (i, up = 1) => { const q = bend(up, (i ? -LEAN : LEAN) * up, SINK * up)[Math.round((1186 - PIC.y) / STEP)], a = q[3], d = (lean(168, 1186) - middle(1186)) * q[5], x = q[1] + d * Math.cos(a), y = q[2] + d * Math.sin(a); return [i ? 2 * MID - x : x, y - R_ + 4]; };
  const LEAN = 17, SINK = 15, REST = [606, 1150], G = 3700;
  const TOUCH = { start: { at: REST, foot: 1, small: 1 }, L: { at: onFoot(0), foot: 0 }, R: { at: onFoot(1), foot: 1 }, H: { at: [MID, -42], head: 1 } };
  const real = matchBall(), ball = real ? real.box : flat;
  if (real) { ball.className = 'kick'; ball.setAttribute('aria-hidden', 'true'); later(() => real.ready(), () => juggle(0)); kit.changed = () => { act.pop = 1; }; views.push({ on: false, box: ball, draw() {}, paint: real.paint }); flat.replaceWith(ball); }
  const PLAN = ['R', 'L', 'R', 'R', 'L', 'R', 'H', 'H', 'L', 'L'];
  const act = { on: false, n: -1, t: 0, a: null, b: null, v: 0, T: 1, turn: 0, was: 0, last: false, x: REST[0], y: REST[1], here: 0, pop: 0 };
  const toss = () => {
    act.a = act.b || TOUCH.start; act.n = (act.n + 1) % PLAN.length; let k = PLAN[act.n]; act.last = film.go; if (film.go) k = 'R';
    if (k === 'H' && W <= 800) k = 'R'; // on a phone there are words right above his head
    act.b = TOUCH[k]; const a = act.a.at[1], b = act.b.at[1], top = Math.min(a, b) - (act.b.head ? 42 : act.a.head ? 42 : act.a.small ? 230 : 330);
    const t1 = Math.sqrt(2 * (a - top) / G); act.v = t1 * G; act.T = t1 + Math.sqrt(2 * (b - top) / G);
  };
  const hit = t => t < 0 ? soft(-.32, .02, t) : 1 - soft(.06, .42, t);
  // a soft spring: it follows its goal, a little late, and swings past it
  const spring = () => ({ at: 0, v: 0 }), tip = spring(), nod = spring(), bow = spring();
  const follow = (j, goal, pull, drag, dt) => { for (let n = Math.ceil(dt / .008), h = dt / n; n > 0; n--) { j.v += ((goal - j.at) * pull - j.v * drag) * h; j.at += j.v * h; } };
  // his foot meets the ball: from exactly there, the skills scene takes it over
  function strike() {
    act.t = act.T; const b = photo.getBoundingClientRect(), k = b.width / 624, [x, y] = act.b.at;
    film.foot = { x: b.left + x * k, y: b.top + y * k, r: R_ * k }; film.shot = KICK.hit + .0001; film.flying = true;
  }
  // came back up without having seen the kick: put him where he would be after it
  function pretend() {
    const go = film.go, slid = ease(film.shot, 3.26, 3.95) * W * 1.05, shot = film.shot; act.b ||= TOUCH.L; film.go = true; toss(); film.go = go; act.on = act.last = true;
    strike(); film.foot.x += slid; film.shot = shot;
  }
  function juggle(dt) {
    if (!pen) return;
    if (film.shot > KICK.hit && !act.last) pretend();
    if (film.go && !act.on && act.here > .9 && film.shot <= KICK.hit) act.t = 0;
    if (!act.on && act.here > .9) { act.on = true; act.t = -.35; toss(); }
    const ups = [0, 0]; let dip = 0, pop = 0, x = REST[0], y = REST[1];
    if (act.on) {
      if (film.shot <= KICK.hit) {
        // when it is time for the skills, the next touch with his right foot is the volley. If the reader is ahead, he hurries a little.
        act.t += dt * (film.go ? 1 + Math.min(1.2, Math.max(0, film.at - 3) * .9) : 1);
        if (film.go && !act.last && act.b.foot === 1) act.last = true;
        if (!film.go) act.last = false;
        if (act.t > act.T) {
          if (act.last && film.ready) strike();
          else { act.t -= act.T; toss(); }
        }
      }
      const { a, b, T, v } = act, s = Math.max(0, act.t), u = s / T;
      for (const [e, t] of [[a, act.t], [b, act.t - T]]) {
        if (e.head) { dip = Math.max(dip, Math.exp(-(((t + .2) / .11) ** 2)), .5 * Math.exp(-(((t - .16) / .1) ** 2))); pop = Math.max(pop, Math.exp(-((t / .08) ** 2))); }
        else ups[e.foot] = Math.max(ups[e.foot], hit(t) * (e.small ? .45 : 1));
      }
      x = mix(a.at[0], b.at[0], b.head && !a.head ? u ** 1.6 : a.head && !b.head ? u ** .7 : u); y = a.at[1] - v * s + G / 2 * s * s;
      if (act.t > 0) act.turn += dt * (b.at[0] > a.at[0] ? 200 : -200);
    }
    // the volley: his leg goes back while the last ball drops, and swings through after it has gone
    if (act.last && act.on) {
      const to = act.t - act.T;
      if (film.shot > KICK.hit) { const go = film.shot - KICK.hit; ups[0] = 0; ups[1] = (1 + 1.05 * soft(0, .1, go)) * (1 - soft(.15, .5, go)); [x, y] = act.b.at; dip = pop = 0; }
      else if (to > -.36) ups[1] = Math.max(-.3, -.32 * soft(-.34, -.17, to) + 1.32 * soft(-.15, 0, to));
    }
    act.x = x; act.y = y; const moved = act.turn - act.was; act.was = act.turn;
    // The body goes with every touch: the weight moves over the standing foot, the knees give, the shoulders tip.
    const over = ups[0] - ups[1], dx = over * LEAN, dy = Math.max(0, ...ups) * SINK + dip * 34 - pop * 4, air = pop * 16, unit = photo.clientWidth / 624;
    follow(tip, over * 4.2, 130, 13, dt);
    // the head leans and dips towards the ball
    const bx = Math.max(-1, Math.min(1, (act.x - MID) / 260)), by = Math.max(-1, Math.min(1, (act.y - 260) / 560));
    follow(nod, bx * 6.5 * (by > 0 ? 1 : .6) - tip.at * .5, 110, 15, dt); follow(bow, by * 7, 110, 17, dt);
    if (film.flying) { act.x = MID + 700; act.y = 150; } // he watches it go
    const idle = Math.sin(performance.now() / 900) * .012, both = Math.min(1, dip + pop * .6);
    swing(dt, [1, 0].map((across, i) => POSE.rest.map((v, k) => {
      const far = ups[across], near = ups[i]; // the other foot, and the foot on this side
      return v + (POSE.far[k] - v) * far + (POSE.near[k] - v) * near + (POSE.head[k] - v) * both + (i ? -idle : idle) * (k + 1) * .6;
    })));
    drawLimbs(ups, dx, dy, tip.at * Math.PI / 180, air);
    const lean_ = `translate(${(dx * unit).toFixed(2)}px, ${((dy - air) * unit).toFixed(2)}px) rotate(${tip.at.toFixed(3)}deg)`, neck = (290 - 762) * unit;
    me.style.transform = lean_;
    head.style.transform = eyesTop.style.transform = `${lean_} translate(0, ${(neck + Math.max(-1, bow.at) * unit).toFixed(2)}px) rotate(${(-nod.at).toFixed(3)}deg) translate(0, ${(-neck).toFixed(2)}px)`;
    const place = `translate(${((x - R_) * unit).toFixed(2)}px, ${((y - R_) * unit).toFixed(2)}px)`;
    act.pop = Math.max(0, act.pop - dt * 2.6); // a new ball: it swells for a moment
    ball.style.transform = real ? act.pop ? `${place} scale(${(1 + .3 * Math.sin(act.pop * Math.PI) * act.pop).toFixed(3)})` : place : `${place} rotate(${act.turn.toFixed(1)}deg)`;
    ball.style.visibility = film.flying ? 'hidden' : '';
    if (real) film.ballTurn = real.mesh.quaternion;
    // mostly backspin, as a kick from below gives it
    if (real) real.draw(ball.clientWidth, -Math.abs(moved) * .026, moved * .004, -moved * .009);
  }
  leg.src = 'images/me-leg.webp'; sleeves[0].src = 'images/me-arm-left.webp'; sleeves[1].src = 'images/me-arm-right.webp'; torso.src = 'images/me-body.webp'; head.src = 'images/me-head.webp';
  Promise.all([leg.decode(), ...sleeves.map(i => i.decode()), torso.decode(), head.decode()]).then(() => {
    pen = stage.getContext('2d'); stage.className = 'legs'; stage.setAttribute('aria-hidden', 'true');
    me.before(stage); me.src = torso.src; head.className = 'me head'; head.alt = ''; me.after(head); photo.classList.add('alive');
  }).catch(() => {}); // if a layer is missing, the still picture stays

  // anything taller than the window is made a little smaller
  const fits = new Map();
  const measure = () => {
    W = innerWidth; H = innerHeight;
    for (const el of [about, skills, job]) fits.set(el, Math.min(1, (H - (W > 800 ? 130 : 86)) / el.offsetHeight));
    last = -1;
  };
  const pose = (el, { x = 0, y = 0, s = 1, o = 1, turn = 0 }) => {
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(-50%) perspective(1400px) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotateX(${turn.toFixed(2)}deg) scale(${(s * (fits.get(el) || 1)).toFixed(4)})`;
  };
  const drop = (el, o, y = 0, x = 0, s = 1) => { el.style.opacity = o.toFixed(3); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(4)})`; };

  let last = -1;
  function shoot(t) {
    // 1. fly through the word
    const out = ease(t, .12, 1.45);
    film.fly = out; show(hero, t < 1.5);
    word.style.opacity = 1 - ease(t, 1.2, 1.48);
    drop(facts, 1 - part(t, .1, .5), -out * H * .25);
    drop(h1, 1 - part(t, .3, .85), out * H * .3, 0, 1 + out * .9);
    // 2. the photo and the lines come up out of the distance, then the camera slides on
    const kicked = skills.classList.contains('wheel'), k = kicked ? film.shot : t; // k: the kick has its own clock
    const a = ease(t, .72, 1.55), slide = ease(k, 3.26, 3.95);
    show(about, t > .72 && k < 3.95); if (t < .9 || k > 3.1) kit.close();
    pose(about, { s: .55 + .45 * a + .03 * part(k, 1.55, 3.2), o: a * (1 - ease(k, 3.4, 3.9)), x: -slide * W * 1.05 });
    const read = part(t, 1.3, 2.7) * (said.length + 6);
    watch(t, read);
    // the ball is already at his foot; he starts juggling once he has arrived
    act.here = ease(t, .72, 1.55);
    said.forEach((s, i) => { const x = ease(read, i, i + 6); s.style.opacity = (.1 + .9 * x).toFixed(2); s.style.transform = `translateY(${((1 - x) * .55).toFixed(3)}em) rotate(${((1 - x) * 5).toFixed(2)}deg)`; });
    // 3. skills slide in from the right, and scrolling turns the wheel
    const up = ease(t, 5.9, 6.7);
        roll(skillsText, kicked ? part(k, 4.05, 4.5) : part(t, 3.45, 4.1));
    show(skills, (kicked ? k > KICK.hit : t > 3.1) && t < (kicked ? 6.3 : 6.7));
    film.dive = kicked ? ease(t, 5.3, 6.2) : 0; const curtain = ease(t, 6.75, 7.45);
    if (kicked) { skills.style.opacity = 1; skills.style.transform = 'none'; const f = document.querySelector('.flood'), g = document.querySelector('.giant'); if (f) { f.style.transform = `translateY(${(-curtain * 101).toFixed(2)}%)`; g.classList.toggle('off', k < 3.9 || t > 6.25); } root.classList.toggle('flooded', t > 5.93 && t < 7.3); }
    else pose(skills, { x: (1 - slide) * W * 1.05, y: -up * H * .9, o: 1 - part(t, 6.1, 6.65) });
    // 4. the title card, then the JobDecoder screen tips up into view
    show(title, t > 6 && t < 7.4);
    pose(title, { s: .9 + .2 * part(t, 6, 7.4), y: kicked ? -curtain * H : -ease(t, 6.75, 7.4) * H * .12 });
    roll(titleText, part(t, 6.2, 6.8), part(t, 6.85, 7.3));
    title.style.fontStretch = `${(62 + 63 * ease(t, 6.25, 6.95)).toFixed(1)}%`; // it widens as it arrives
    for (const [letters, from] of names) roll(letters, part(t, from, from + .5));
    const rise = ease(t, 6.6, 7.55), sink = ease(t, 8.25, 9.15);
    show(job, t > 6.6 && t < 9.2);
    pose(job, { y: (1 - rise) * H * .95, s: 1 + .02 * part(t, 7.55, 8.25) });
    drop(jobText, ease(t, 7.3, 7.65) * (1 - part(t, 8.25, 8.5)), (1 - ease(t, 7.3, 7.7)) * 40);
    // it falls away and shrinks to a dot on the ground, over India
    const px = W > 800 ? (W / 2 - (screen_.offsetLeft + screen_.offsetWidth / 2)) * sink : 0, py = W > 800 ? 0 : (job.offsetHeight / 2 - screen_.offsetHeight / 2) * sink;
    screen_.style.transform = `perspective(1400px) translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotateX(${((1 - rise) * 52).toFixed(2)}deg) rotateZ(${(sink * -14).toFixed(2)}deg) scale(${(1 - sink * .985).toFixed(4)})`;
    screen_.style.opacity = 1 - part(t, 9, 9.15);
    // 5. the ground, then the whole Earth
    const leave = ease(t, 10.7, 11.6);
    film.land = ease(t, 8.85, 10.1) + leave * 1.6;
    // Chennai is marked only while the camera pulls back
    pin.style.opacity = part(t, 8.85, 9) * (1 - part(t, 9.85, 10.05));
    roll(place_, part(t, 8.95, 9.25), part(t, 9.75, 10.05));
    if (t < 9.7 || t > 10.95) film.hush?.();
    show(space, t > 8.25 && t < 11.6);
    globe.style.opacity = ease(t, 8.25, 8.75) * (1 - ease(t, 11.1, 11.55)); space.style.setProperty('--lit', (ease(t, 8.6, 9.6) * (1 - ease(t, 10.7, 11.4))).toFixed(3));
    drop(spaceText, ease(t, 9.8, 10.2) * (1 - part(t, 10.7, 11)), (1 - ease(t, 9.8, 10.25)) * 40 - leave * 60);
    // 6. say hello
    show(end, t > 10.95);
    helloText.forEach((s, i) => {
      const x = part(t, 11.1 + i * .06, 11.5 + i * .06), hop = 1 - (1 - x) ** 3 + Math.sin(x * Math.PI) * .18; // each letter hops in and settles
      s.style.opacity = Math.min(1, x * 3).toFixed(2); s.style.transform = `translateY(${((1 - hop) * 90).toFixed(1)}%) rotate(${((1 - x) * (i % 2 ? 16 : -16)).toFixed(1)}deg)`;
    });
    root.classList.toggle('over-earth', t > 8.55 && t < 9.75);
    if (backWall) backWall.style.opacity = ease(t, 11, 11.8).toFixed(3);
    const up_ = 1 - (1 - part(t, 11.2, 12.05)) ** 3; // he steps up in front of the wall
    holder.style.opacity = Math.min(1, up_ * 3).toFixed(2); holder.style.transform = up_ < 1 ? `translateY(${((1 - up_) * 62).toFixed(1)}%)` : '';
    drop(meNow, ease(t, 11.55, 11.95)); drop(ends, ease(t, 11.8, 12.2));
    // the warm light dims while we are in space
    glowing.style.opacity = (1 - .8 * ease(t, 8.2, 8.8) * (1 - ease(t, 10.9, 11.7))).toFixed(3);
    for (const w of film.wake) if (t > w[0]) { w[1](); w[0] = Infinity; }
  }

  let now = -1, before = performance.now(), shown = -1;
  const reel = () => (document.documentElement.scrollHeight - innerHeight) / (LENGTH + TOUR.long); // pixels per screen of scrolling
  // scrolling to film time (it stands still during the tour), and back
  const warp = s => s < TOUR.from ? s : Math.max(TOUR.from, s - TOUR.long), unwarp = t => t > TOUR.from ? t + TOUR.long : t;
  // the kick's own clock
  function clock(dt) {
    film.go = film.at > (film.go ? KICK.call - .12 : KICK.call);
    if (film.at > 5.95) { if (film.shot < KICK.end) { film.shot = KICK.end; film.flying = true; act.last = false; } return; }                     // jumped past it with a menu link
    if (film.shot <= KICK.hit) { film.shot = Math.min(now, KICK.hit); return; } // not kicked yet
    if (film.go) film.shot = Math.min(KICK.end, film.shot + dt * (.66 + Math.max(0, now - 4.6) * 1.2));
    else { film.shot -= dt * (now < 1.8 ? 9 : 2.6); if (film.shot <= KICK.hit) { film.shot = Math.min(now, KICK.hit); act.last = film.flying = false; } } // scrolled back: it rewinds to his foot
  }
  film.tick = stamp => {
    const dt = Math.min(Math.max(0, stamp - before) / 1000, .05); before = stamp;
    if (innerWidth !== W || Math.abs(innerHeight - H) > 1) measure();
    const goal = Math.min(LENGTH + TOUR.long, scrollY / reel());
    // glide after the scroll, so it moves like a camera and not in steps
    now = now < 0 ? goal : now + (goal - now) * (1 - Math.exp(-dt * 6));
    if (Math.abs(goal - now) < .0004) now = goal;
    film.at = warp(now); film.tour = Math.min(TOUR.long, Math.max(0, now - TOUR.from)); clock(dt);
    if (!about.classList.contains('off')) { juggle(dt); choose(dt); eyes(dt); }
    else if (film.shot <= KICK.hit) { act.on = act.last = false; act.b = null; act.n = -1; } // out of sight: next time the ball starts at his foot again, never in mid-air
    if (now === last && film.shot === shown) return;
    shoot(film.at); last = now; shown = film.shot;
  };
  // "work" clicked further down the page: yellow spreads from the click over everything, and behind it the film goes back to
  // where the screen is full of yellow. From there Work comes in the way it always does.
  let riding = false;
  const viaYellow = (e, link) => {
    const flood = document.querySelector('.flood'); if (riding) return true; if (!film.on || !flood || film.at < 8.2) return false;
    riding = true; const b = link.getBoundingClientRect(), x = e.clientX || b.left + b.width / 2, y = e.clientY || b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 4;
    const cover = document.createElement('div'); cover.className = 'cover'; document.body.append(cover); root.classList.add('covered');
    const put = t => scrollTo({ top: unwarp(t) * reel(), behavior: 'instant' });
    cover.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.6, 0, .3, 1)', fill: 'both' }).finished.then(() => {
      const from = 6.32, to = STOPS['#work'], time = 2300; let start = 0, ready = 0, stop = false;
      const cut = t => { put(t); now = unwarp(t); }; cut(6.22); // first the yellow is switched on, then the last logo is out of sight
      const halt = () => { stop = true; }, ways = ['wheel', 'touchstart', 'keydown', 'pointerdown']; for (const w of ways) addEventListener(w, halt, { passive: true, once: true });
      const done = () => { cover.remove(); root.classList.remove('covered'); riding = false; for (const w of ways) removeEventListener(w, halt); };
      requestAnimationFrame(function ride(stamp) {
        if (++ready === 4) cut(from);
        if (ready === 8) { cover.remove(); root.classList.remove('covered'); } // the real yellow is up by now
        if (ready < 9) { start = stamp; return requestAnimationFrame(ride); }
        if (stop) return done(); // the reader scrolls by hand: let go
        const p = Math.min(1, (stamp - start) / time); put(from + (to - from) * (p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2)); p < 1 ? requestAnimationFrame(ride) : done();
      });
    });
    return true;
  };
  const jump = (id, smooth) => { if (!(id in STOPS)) return false; scrollTo({ top: unwarp(STOPS[id]) * reel(), behavior: smooth ? 'smooth' : 'instant' }); return true; };
  for (const a of document.querySelectorAll('a[href^="#"]')) a.addEventListener('click', e => { if (a.hash === '#work' && viaYellow(e, a) || jump(a.hash, true)) e.preventDefault(); });
  film.visit = t => scrollTo({ top: unwarp(t) * reel(), behavior: 'smooth' });
  if (location.hash) jump(location.hash);
  measure(); document.fonts?.ready.then(measure); addEventListener('load', measure);
})();
// if the animation setting changes while the page is open, start again as the other kind of page
still.addEventListener('change', () => location.reload());
