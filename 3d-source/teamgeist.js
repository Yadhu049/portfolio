// adidas +Teamgeist, World Cup 2006. Measured from photos of the real ball.
// 14 panels: 6 "propellers" (one on each side of a cube, each turned a quarter from its neighbours) and 8 three-armed panels between them.
// Shapes, lines and seams are worked out per pixel, in degrees on the ball. Only the logos and lettering are pictures, drawn below.
import * as THREE from 'three';

const PPD = 24, WIDE = 34, TALL = 94; // dots per degree, and the size of one printed panel in degrees
const INK = '#17171a', GOLD = '#b8902f';

// ----- lettering -----
// adidas: bars and letters, traced from the ball (446 units wide)
function adidas(c) {
  c.fillStyle = c.strokeStyle = INK; c.lineCap = 'butt';
  for (const p of [[[1165, 378], [1229, 335], [1257, 381], [1172, 382]], [[1245, 312], [1310, 281], [1368, 381], [1286, 381]], [[1320, 257], [1386, 232], [1494, 384], [1401, 381]]]) { c.beginPath(); p.forEach(q => c.lineTo(...q)); c.fill(); }
  c.lineWidth = 17;
  const ring = x => { c.beginPath(); c.arc(x, 432, 28.5, 0, 7); c.stroke(); }, stem = (x, top) => c.fillRect(x - 8.5, top, 17, 469 - top);
  ring(1149); stem(1180, 396); ring(1232); stem(1263, 376); stem(1290, 396); ring(1337); stem(1368, 376); ring(1420); stem(1451, 396);
  c.save(); c.translate(-10, 0); c.lineWidth = 15.5; c.beginPath(); c.moveTo(1541, 411); c.bezierCurveTo(1530, 400, 1488, 397, 1486, 415); c.bezierCurveTo(1486, 436, 1547, 424, 1547, 447); c.bezierCurveTo(1546, 467, 1497, 466, 1481, 452); c.stroke();
  c.lineWidth = 2; c.beginPath(); c.arc(1562, 399, 9, 0, 7); c.stroke(); c.font = '700 12px Archivo'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('R', 1562, 400); c.restore();
}
// the rounded letters used for GERMANY 2006 and +TEAMGEIST, in a box 1 wide and 1 high
const ROUND = {
  G: 'M1 .06H.36Q0 .06 0 .42V.58Q0 .94 .36 .94H.98V.52H.56', E: 'M.98 .06H.34Q0 .06 0 .4V.6Q0 .94 .34 .94H.98M0 .5H.9', R: 'M0 .98V.06H.66Q.98 .06 .98 .32Q.98 .58 .66 .58H.12M.6 .6L1 .98',
  M: 'M0 .98V.36Q0 .06 .28 .06Q.5 .06 .5 .36V.98M.5 .36Q.5 .06 .74 .06Q1 .06 1 .36V.98', A: 'M0 .98V.42Q0 .06 .5 .06Q1 .06 1 .42V.98M0 .62H1', N: 'M0 .98V.42Q0 .06 .5 .06Q1 .06 1 .42V.98',
  Y: 'M0 .02V.22Q0 .54 .5 .54Q1 .54 1 .22V.02M.5 .54V.98', T: 'M0 .06H1M.5 .06V.98', I: 'M.5 .02V.98', S: 'M.96 .06H.3Q.02 .06 .02 .28Q.02 .5 .3 .5H.7Q.98 .5 .98 .72Q.98 .94 .7 .94H.02',
  2: 'M0 .06H.72Q1 .06 1 .28Q1 .5 .72 .5H.28Q0 .5 0 .74V.94H1', 0: 'M.3 .06H.7Q1 .06 1 .36V.64Q1 .94 .7 .94H.3Q0 .94 0 .64V.36Q0 .06 .3 .06Z', 6: 'M.94 .06H.34Q0 .06 0 .4V.64Q0 .94 .3 .94H.7Q1 .94 1 .7Q1 .46 .7 .46H.02', '+': 'M0 .5H1M.5 .2V.8',
};
function round(c, text, x, y, w, h, weight, colour = INK, gap = .3) {
  const size = [...text].map(l => l === 'I' ? .22 : l === 'M' ? 1.25 : l === '+' ? 1.05 : 1), whole = size.reduce((a, b) => a + b, 0) + gap * (text.length - 1), u = w / whole; let at = x - w / 2;
  c.save(); c.strokeStyle = colour; c.lineWidth = weight; c.lineJoin = 'round'; c.lineCap = 'butt';
  [...text].forEach((l, i) => { const p = new Path2D(), m = new DOMMatrix([u * size[i], 0, 0, h, at, y]); p.addPath(new Path2D(ROUND[l]), m); c.lineWidth = l === '+' ? weight * 1.25 : weight; c.stroke(p); at += (size[i] + gap) * u; });
  c.restore();
}
// the emblem of the 2006 World Cup: the laughing faces that make an 06
function emblem(c) {
  const disc = (x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
  const line = (w, f, colour = INK) => { c.lineWidth = w; c.strokeStyle = colour; c.lineCap = 'round'; c.beginPath(); f(); c.stroke(); };
  // the 0, with the swish on its left
  disc(318, 455, 124, INK); disc(341, 438, 111, '#fff'); disc(341, 438, 103, INK); disc(343, 436, 84, '#fff');
  for (let i = 0; i < 4; i++) line(5, () => c.arc(318, 455, 121 - i * 11, 3.75, 4.12 + i * .1), i % 2 ? '#fff' : INK);
  // the 6
  c.fillStyle = INK; c.beginPath(); c.moveTo(505, 392); c.lineTo(548, 318); c.lineTo(582, 316); c.lineTo(540, 392); c.fill();
  disc(546, 490, 111, INK); disc(531, 480, 96, '#fff'); disc(531, 480, 90, INK); disc(527, 477, 80, '#fff');
  // the small one on top
  disc(455, 331, 62, '#fff'); disc(455, 331, 57, INK); disc(455, 331, 46, '#fff');
  line(4.5, () => { c.moveTo(440, 272); c.quadraticCurveTo(438, 254, 428, 240); c.moveTo(450, 270); c.quadraticCurveTo(450, 246, 442, 229); c.moveTo(461, 271); c.quadraticCurveTo(464, 256, 458, 243); });
  for (const x of [440, 466]) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 316, 6, 7, 0, 0, 7); c.fill(); }
  c.beginPath(); c.moveTo(425, 332); c.quadraticCurveTo(455, 344, 486, 330); c.quadraticCurveTo(478, 367, 456, 366); c.quadraticCurveTo(432, 364, 425, 332); c.fill();
  // left face: one eye squeezed shut
  c.beginPath(); c.moveTo(299, 420); c.quadraticCurveTo(330, 458, 398, 453); c.quadraticCurveTo(388, 496, 345, 494); c.quadraticCurveTo(302, 488, 299, 420); c.fill();
  line(6.5, () => { c.moveTo(318, 380); c.lineTo(368, 396); c.lineTo(338, 404); c.moveTo(384, 414); c.lineTo(404, 402); c.moveTo(384, 414); c.lineTo(404, 428); });
  // right face: laughing upwards
  c.beginPath(); c.moveTo(465, 497); c.quadraticCurveTo(535, 492, 575, 437); c.quadraticCurveTo(596, 490, 556, 520); c.quadraticCurveTo(505, 548, 465, 497); c.fill();
  line(7, () => { c.moveTo(488, 470); c.quadraticCurveTo(494, 452, 512, 462); c.moveTo(521, 446); c.quadraticCurveTo(530, 428, 547, 440); });
  // the ball with the cup in it
  disc(405, 596, 80, '#fff'); disc(405, 596, 73, INK); disc(405, 596, 61, '#fff');
  line(5, () => { c.moveTo(352, 566); c.quadraticCurveTo(395, 560, 404, 604); c.quadraticCurveTo(408, 632, 392, 654); c.moveTo(428, 540); c.quadraticCurveTo(440, 590, 416, 618); c.quadraticCurveTo(410, 636, 420, 652); c.moveTo(385, 542); c.quadraticCurveTo(398, 580, 428, 572); c.quadraticCurveTo(452, 570, 462, 584); c.moveTo(396, 600); c.quadraticCurveTo(420, 606, 432, 586); c.moveTo(346, 606); c.quadraticCurveTo(376, 600, 400, 622); });
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '700 33px Archivo'; c.letterSpacing = '1px'; c.fillText('FIFA WORLD CUP', 413, 702); c.letterSpacing = '0px';
  round(c, 'GERMANY', 416, 712, 432, 56, 9.5); round(c, '2006', 413, 784, 166, 32, 8, INK, .28);
  c.font = '600 16px Archivo'; bent(c, '© 2002 FIFA TM', 545, 490, 128, -.32, 1.05, false);
}
// letters along a circle
function bent(c, text, x, y, r, from, to, inside) {
  const w = [...text].map(l => c.measureText(l).width), all = w.reduce((p, q) => p + q, 0); let at = 0;
  [...text].forEach((l, i) => { const a = from + (to - from) * (at + w[i] / 2) / all; at += w[i]; c.save(); c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); c.rotate(a + (inside ? -Math.PI / 2 : Math.PI / 2)); c.textAlign = 'center'; c.fillText(l, 0, 0); c.restore(); });
}
// the +TEAMGEIST mark (400 units wide, middle at 0, 0)
function mark(c) {
  const horn = (s, colour) => {
    c.fillStyle = colour; c.beginPath(); c.moveTo(s * 192, -34); c.bezierCurveTo(s * 150, -104, s * 70, -76, s * 26, -58); c.bezierCurveTo(s * 80, -62, s * 140, -72, s * 176, -30); c.bezierCurveTo(s * 196, 0, s * 196, 6, s * 176, 34); c.bezierCurveTo(s * 140, 74, s * 80, 64, s * 26, 60); c.bezierCurveTo(s * 70, 78, s * 150, 106, s * 192, 38); c.bezierCurveTo(s * 206, 10, s * 206, -10, s * 192, -34); c.fill();
  };
  horn(-1, INK); horn(1, GOLD);
  for (const s of [-1, 1]) { // the two hooks, above and below
    c.fillStyle = INK; c.beginPath(); c.moveTo(-126, s * 92); c.bezierCurveTo(-104, s * 120, -78, s * 138, -44, s * 146); c.bezierCurveTo(-74, s * 122, -68, s * 104, -36, s * 101); c.lineTo(36, s * 101); c.bezierCurveTo(68, s * 104, 74, s * 122, 44, s * 146); c.bezierCurveTo(78, s * 138, 104, s * 120, 126, s * 92); c.bezierCurveTo(100, s * 108, 92, s * 86, 50, s * 85); c.lineTo(-50, s * 85); c.bezierCurveTo(-92, s * 86, -100, s * 108, -126, s * 92); c.fill();
  }
  round(c, '+TEAMGEIST', -2, -27, 344, 56, 9.5, INK, .26); c.fillStyle = INK; c.font = '600 11px Archivo'; c.textAlign = 'left'; c.fillText('TM', 172, -18);
}
// FIFA APPROVED (middle at 0)
function approved(c) {
  c.strokeStyle = c.fillStyle = INK;
  for (const [s, x] of [[-1, -46], [1, 46]]) {
    c.save(); c.beginPath(); c.arc(x, 0, 52, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 6; c.stroke(); c.clip(); c.fillStyle = INK;
    const pent = (px, py, r, t) => { c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(px + Math.sin(t + i * 1.2566) * r, py - Math.cos(t + i * 1.2566) * r); c.closePath(); c.fill(); };
    pent(x, 0, 15, 0); c.lineWidth = 3.5;
    for (let i = 0; i < 5; i++) { const a = i * 1.2566, dx = Math.sin(a), dy = -Math.cos(a); c.beginPath(); c.moveTo(x + dx * 15, dy * 15); c.lineTo(x + dx * 31, dy * 31); c.stroke(); for (const q of [-.42, .42]) { c.beginPath(); c.moveTo(x + dx * 31, dy * 31); c.lineTo(x + Math.sin(a + q) * 42, -Math.cos(a + q) * 42); c.stroke(); } pent(x + Math.sin(a + .628) * 47, -Math.cos(a + .628) * 47, 13, a + .628 + Math.PI); }
    // the continents
    c.beginPath(); if (s < 0) { c.ellipse(x - 14, -18, 20, 13, .5, 0, 7); c.ellipse(x - 2, 16, 11, 20, .3, 0, 7); } else { c.ellipse(x + 6, -14, 15, 12, -.3, 0, 7); c.ellipse(x + 14, 14, 12, 17, .2, 0, 7); } c.fill(); c.restore();
  }
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.save(); c.translate(0, 118); c.scale(1.02, 1); c.font = '900 70px Archivo'; c.fillText('FIFA', 0, 0); c.restore(); c.font = '600 13px Archivo'; c.fillText('®', 84, 76);
  c.beginPath(); c.moveTo(-104, 140); c.quadraticCurveTo(0, 122, 104, 134); c.lineTo(104, 184); c.quadraticCurveTo(0, 178, -70, 202); c.lineTo(-104, 216); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.font = '800 30px Archivo'; c.letterSpacing = '1.5px'; c.save(); c.rotate(-.03); c.fillText('APPROVED', 0, 170); c.restore(); c.letterSpacing = '0px';
}
function printed(kind) {
  const el = document.createElement('canvas'); el.width = WIDE * PPD; el.height = TALL * PPD;
  const c = el.getContext('2d'), k = PPD, X = d => (d + WIDE / 2) * k, Y = d => (TALL / 2 - d) * k; // degrees from the middle of the panel, up is plus
  const place = (x, y, scale, draw) => { c.save(); c.translate(X(x), Y(y)); c.scale(scale * k, scale * k); draw(); c.restore(); };
  if (kind === 0) {
    place(0, 28.8, 1 / 21.2, () => { c.translate(-1338, -352); adidas(c); });
    place(0, -22.4, 1 / 30.5, () => { c.translate(-415, -545); emblem(c); });
    c.fillStyle = GOLD; c.font = `700 ${1.25 * k}px Archivo`; bent(c, 'MATCH BALL', X(0), Y(-29), 10.4 * k, 2.02, 1.12, true);
  } else {
    place(0, 29, 1 / 19.5, () => mark(c));
    place(0, -22.4, 1 / 19, () => approved(c));
    c.fillStyle = GOLD; c.font = `700 ${1.35 * k}px Archivo`; c.textAlign = 'center'; c.fillText('SIZE 5', X(0), Y(-39.4));
  }
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true; return t;
}

// the numbers for one figure of eight, ready for the shader
function eight(c, r, w, R) {
  const x = w + R, D = Math.hypot(x, c), a = Math.atan2(-c, x) + Math.acos((R + r) / D), n = v => v.toFixed(5);
  return `eight(p, vec2(${n(x)}, 0.), ${n(R)}, vec2(0., ${n(c)}), ${n(r)}, vec2(${n(Math.cos(a))}, ${n(Math.sin(a))}))`;
}

export function teamgeist() {
  const mat = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .3, clearcoat: 1, clearcoatRoughness: .07, sheen: .2, sheenRoughness: .4, sheenColor: new THREE.Color('#dfe6ff') });
  const prints = { front: { value: printed(0) }, side: { value: printed(1) } };
  mat.userData.maps = [prints.front.value, prints.side.value];
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, prints);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUnit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnit = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D front, side; uniform mat3 normalMatrix; varying vec3 vUnit;
      const float DEG = 57.29578;
      // a figure of eight: round ends (radius r, c away from the middle), a waist of half-width w bending with radius R, and the straight flank that touches both. Below 0 inside.
      float eight(vec2 p, vec2 B, float R, vec2 A, float r, vec2 n) {
        p = abs(p); vec2 t = vec2(-n.y, n.x); float s = dot(p - B, t);
        return s < 0. ? R - length(p - B) : dot(p - A, t) > 0. ? length(p - A) - r : dot(p - A, n) - r;
      }
      float outer(vec2 p) { return ${eight(37, 19, 11.9, 29)}; }
      float inner(vec2 p) { return ${eight(28.5, 14, 5.2, 15)}; }
      // finds the nearest propeller. xy: place on it in degrees (across, along). z: distance to its edge. w: which one
      vec4 panel(vec3 q) {
        vec4 best = vec4(0., 0., 1e3, 0.);
        for (int i = 0; i < 3; i++) {
          vec3 n = i == 0 ? vec3(0., 0., 1.) : i == 1 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), along = i == 0 ? vec3(0., 1., 0.) : i == 1 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
          float side_ = dot(q, n) < 0. ? -1. : 1.; n *= side_;
          vec2 p = vec2(asin(clamp(dot(q, cross(along, n)), -1., 1.)), atan(dot(q, along), dot(q, n))) * DEG; float d = outer(p);
          if (d < best.z) best = vec4(p, d, float(i) * 2. + (side_ < 0. ? 1. : 0.));
        }
        return best;
      }
      float between(vec3 q) { vec3 a = asin(clamp(abs(q), 0., 1.)) * DEG; return min(a.x, min(a.y, a.z)); } // seams between the three-armed panels
      float hash(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      float grainOn = 1., thin = 0.;
      float height(vec3 q) {
        vec4 k = panel(q); float d = abs(k.z), b = k.z > 0. ? between(q) : 60.;
        float g = max(.5, thin);
        // a soft roll down to each joint, and the narrow joint itself
        float h = .017 * (1. - exp(-d / 2.8)) * (1. - exp(-b / 2.8)) - .0045 * (exp(-d * d / (g * g)) + exp(-b * b / (g * g)));
        // fine pebbled skin
        vec3 w = q * 330., m = vec3(w.x * .8 + w.y * .6, w.y * .8 - w.x * .6 + w.z * .35, w.z * .94 - w.y * .3) * 1.23;
        float skin = sin(w.x + w.y) * sin(w.y + w.z) * sin(w.z + w.x) + sin(m.x + m.z) * sin(m.y + m.x) * sin(m.z + m.y);
        return h + .000075 * skin * grainOn;
      }
      float stripe(float d, float at, float wide, float px) { float a = abs(d - at); return clamp((wide * .5 - a) / px + .5, 0., 1.) * min(1., wide / px); }
      float metal = 0.;`)
    .replace('#include <color_fragment>', `
      vec3 q = normalize(vUnit); vec4 k = panel(q); float px = length(fwidth(q)) * DEG * .62 + 1e-4, d = k.z, di = inner(k.xy), y = abs(k.y);
      thin = px * 1.2; grainOn = 1. - smoothstep(.0022, .0055, length(fwidth(q)));
      vec3 white = vec3(.95, .95, .945), black = vec3(.011, .011, .013), gold = vec3(.60, .40, .095);
      float inside = clamp(-d / px + .5, 0., 1.), core = clamp(-di / px + .5, 0., 1.), ends = smoothstep(24., 38., y), waist = 1. - smoothstep(7., 21., y);
      // the black band, with white lines that thicken towards the middle (round the ends) or towards the edge (at the waist)
      vec3 band = black;
      for (int i = 0; i < 5; i++) {
        float f = float(i);
        band = mix(band, white, stripe(di, .38 + f * .56, mix(.36, .06, f / 4.) * ends, px));
        band = mix(band, white, stripe(-d, 1.0 + f * .5, mix(.28, .06, f / 4.) * waist, px));
      }
      // the white middle, its three gold lines, and the print
      vec3 middle = white; float lines = 0.;
      for (int i = 0; i < 3; i++) lines += stripe(di, -.8 - float(i) * .66, .2, px);
      middle = mix(middle, gold * 1.15, min(lines, 1.));
      vec2 uv = vec2(k.x / ${WIDE}. + .5, k.y / ${TALL}. + .5); vec4 a = texture2D(front, uv), b = texture2D(side, uv), ink = k.w < .5 ? a : k.w < 1.5 ? b : vec4(0.); // front and back are printed, the four between them are blank
      if (di < -2.2) middle = middle * (1. - ink.a) + ink.rgb;
      vec3 prop = mix(band, middle, core);
      // the three-armed panels: white, with shaded wisps beside the shoulders of each propeller
      float reach = 13.5 * exp(-pow((y - 34.) / 14.5, 2.)), into = clamp(d / max(reach, .01), 0., 1.), wisp = (1. - into) * smoothstep(1.5, 6., reach) * step(0., d);
      float fine = 0.; for (int i = 0; i < 9; i++) fine += stripe(d, 1.3 + float(i) * 1.28 * (reach / 13.5 + .1), .26, px);
      vec2 dots = k.xy * 2.6; float dither = smoothstep(.62, .38, length(fract(dots + vec2(floor(dots.y) * .5, 0.)) - .5) + (into - .5) * .55);
      float shade = wisp * mix(dither, .55, smoothstep(.12, .3, px)) * .72;
      vec3 arm = mix(mix(white, vec3(.20, .205, .22), shade), white, min(fine, 1.) * .85);
      vec3 ball = mix(arm, prop, inside);
      float rim = clamp((.62 - abs(d - .12)) / px + .5, 0., 1.); // the gold edge, right on the joint
      ball = mix(ball, gold, rim); metal = rim * .85 + min(lines, 1.) * core * .5;
      float s = abs(d), t = d > 0. ? between(q) : 60., g = max(.32, px);
      ball *= (1. - .55 * exp(-s * s / (g * g)) * mix(1., .5, rim)) * (1. - .55 * exp(-t * t / (g * g))); ball *= (1. - .10 * exp(-s / 1.6)) * (1. - .10 * exp(-t / 1.6)); // it is darker down in the joint
      if (!gl_FrontFacing) ball = vec3(.10, .09, .08); // the lining
      diffuseColor.rgb *= ball;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .28, metal);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e = max(.0012, length(fwidth(q)) * .5); vec3 u = normalize(cross(q, abs(q.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), v = cross(q, u);
        vec3 slope = u * (height(normalize(q + u * e)) - height(normalize(q - u * e))) + v * (height(normalize(q + v * e)) - height(normalize(q - v * e)));
        normal = normalize(normalMatrix * (q - slope / (2. * e))) * faceDirection; }`)
    .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .9));');
  };
  return new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), mat);
}
