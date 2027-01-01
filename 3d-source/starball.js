import * as THREE from 'three';

// The Champions League star ball: 12 stars whose points meet, and the 20 white panels between them.
// Colours, seams and grain are all worked out per pixel, from photos of real match balls: puffed panels, sunken glued seams,
// a dimpled skin, a dark edge that breaks up into printed dots, and a pearly coat on top.
export function starball() {
  const F = (1 + Math.sqrt(5)) / 2, stars = [], panels = [];
  for (const a of [1, -1]) for (const b of [1, -1]) for (const v of [[0, a, b * F], [a, b * F, 0], [b * F, 0, a]]) stars.push(new THREE.Vector3(...v).normalize());
  const near = (a, b) => a.dot(b) > .4 && a.dot(b) < .9;
  for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) for (let k = 0; k < j; k++) if (near(stars[i], stars[j]) && near(stars[j], stars[k]) && near(stars[i], stars[k])) panels.push(stars[i].clone().add(stars[j]).add(stars[k]).normalize());
  const across = c => { const n = stars.find(v => near(v, c)) || stars[0]; return n.clone().addScaledVector(c, -n.dot(c)).normalize(); };
  const mat = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .42, clearcoat: .8, clearcoatRoughness: .16, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#cfe0ff'), side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.uniforms.stars = { value: stars }; s.uniforms.starsU = { value: stars.map(across) };
    s.uniforms.panels = { value: panels }; s.uniforms.panelsU = { value: panels.map(p => across(p)) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUnit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnit = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 stars[12], starsU[12], panels[20], panelsU[20]; uniform mat3 normalMatrix; varying vec3 vUnit;
      const float TIP = .598, K = .62831853; // how far a point reaches, and 36 degrees
      float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
      // the nearest star and white panel, looked up once per pixel
      vec3 sC, sU, sV, pC, pU, pV;
      void find(vec3 q) {
        float best = -1.; for (int i = 0; i < 12; i++) { float d = dot(q, stars[i]); if (d > best) { best = d; sC = stars[i]; sU = starsU[i]; } }
        best = -1.; for (int i = 0; i < 20; i++) { float d = dot(q, panels[i]); if (d > best) { best = d; pC = panels[i]; pU = panelsU[i]; } }
        sV = cross(sC, sU); pV = cross(pC, pU);
      }
      // xy: place on the flat star, z: distance to its edge (below 0 inside)
      vec3 star(vec3 q) {
        float best = dot(q, sC); vec2 p = vec2(dot(q, sU), dot(q, sV)) / best;
        float r = length(p), t = abs(mod(atan(p.y, p.x) + K, 2. * K) - K);
        vec2 a = r * vec2(cos(t), sin(t)) - vec2(TIP, 0.), e = TIP * .47 * vec2(cos(K), sin(K)) - vec2(TIP, 0.);
        return vec3(p, (a.x * e.y - a.y * e.x) / length(e) * best);
      }
      vec2 panel(vec3 q) { return vec2(dot(q, pU), dot(q, pV)) / dot(q, pC); }
      // distance to the middle of the nearest dimple, in a honeycomb
      float comb(vec2 p, float size) { p /= size; vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p + s * .5, s) - s * .5; return sqrt(min(dot(a, a), dot(b, b))); }
      float grainOn = 1., thinnest = 0.;
      float height(vec3 q) {
        vec3 k = star(q); float d = abs(k.z);
        float puff = 1. - exp(-d / .045), groove = exp(-d * d / max(.00007, thinnest));
        float dimple = 1. - smoothstep(.12, .5, comb(k.z < 0. ? k.xy : panel(q), .029));
        return .0095 * puff - .0055 * groove + .00135 * dimple * grainOn * smoothstep(.012, .04, d);
      }`)
    .replace('#include <color_fragment>', `
      vec3 q = normalize(vUnit); find(q); vec3 k = star(q); float px = fwidth(k.z) * .75 + 1e-5, d = k.z;
      thinnest = pow(length(fwidth(q)) * .9, 2.); grainOn = 1. - smoothstep(.012, .026, length(fwidth(q)));
      float inside = smoothstep(px, -px, d), rad = length(k.xy), cloud = noise(q * 3.1), fine = noise(q * 46.);
      vec3 white = mix(vec3(.90, .92, .95), vec3(.97, .97, .96), cloud);
      // the star: deep blue at the points, brighter in the middle, brushed from the middle outwards
      float ray = noise(vec3(normalize(k.xy + 1e-4) * 15., rad * 2.5));
      vec3 blue = mix(vec3(.018, .10, .52), vec3(.006, .022, .17), smoothstep(.03, .46, rad)) * (.72 + .56 * ray);
      blue = mix(blue, vec3(.55, .66, .82), smoothstep(px + .0035, .0035, abs(d + .046)) * .85); // a thin silver line
      blue = mix(blue, vec3(.006, .010, .045), smoothstep(-.026 - px, -.026 + px, d));             // dark edge
      // outside, the dark edge breaks up into printed dots
      float ink = 1. - smoothstep(.008, .115, d), dots = comb(panel(q), .021), w = fwidth(q.x) + fwidth(q.y) + fwidth(q.z);
      float print_ = mix(smoothstep(.09, -.09, dots - ink * .62), ink * ink, smoothstep(.006, .02, w));
      vec3 skin = mix(white, vec3(.02, .035, .12), print_ * .93);
      vec3 ballColour = mix(skin, blue, inside);
      ballColour *= 1. - .6 * exp(-d * d / max(.00005, thinnest));                                   // the seam is in shadow
      ballColour *= 1. - .10 * smoothstep(.62, .85, noise(q * 5.3 + 4.)) * fine;        // a little wear
      if (!gl_FrontFacing) ballColour = vec3(.10, .09, .08);                             // the lining, seen when it bursts
      diffuseColor.rgb *= ballColour;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (cloud - .5) * .16 - inside * .08, .05, 1.);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e = max(.0022, length(fwidth(q)) * .5); vec3 u = normalize(cross(q, abs(q.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), v = cross(q, u);
        vec3 slope = u * (height(normalize(q + u * e)) - height(normalize(q - u * e))) + v * (height(normalize(q + v * e)) - height(normalize(q - v * e)));
        normal = normalize(normalMatrix * (q - slope / (2. * e))) * faceDirection; }`)
    .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .75));');
  };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat);
  // the same ball cut along its seams: 12 stars and 20 white panels
  ball.userData.pieces = () => {
    const cut = (c, outline) => {
      const pos = [], n = 5, v = new THREE.Vector3(), at = (A, B, i, j) => { v.copy(c).multiplyScalar(n - i - j).addScaledVector(A, i).addScaledVector(B, j).normalize(); pos.push(v.x, v.y, v.z); };
      outline.forEach((A, k) => {
        let B = outline[(k + 1) % outline.length]; if (v.crossVectors(A, B).dot(c) < 0) [A, B] = [B, A];
        for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
          at(A, B, i, j); at(A, B, i + 1, j); at(A, B, i, j + 1);
          if (i + j < n - 1) { at(A, B, i + 1, j); at(A, B, i + 1, j + 1); at(A, B, i, j + 1); }
        }
      });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', geo.attributes.position);
      const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.c = c; return m;
    };
    const REACH = .598, on = (c, d, r) => c.clone().addScaledVector(d, r).normalize(), toward = (c, p) => p.clone().addScaledVector(c, -p.dot(c)).normalize();
    return [
      ...stars.map(c => { const u = across(c), w = new THREE.Vector3().crossVectors(c, u); return cut(c, Array.from({ length: 10 }, (_, k) => on(c, u.clone().multiplyScalar(Math.cos(k * Math.PI / 5)).addScaledVector(w, Math.sin(k * Math.PI / 5)), k % 2 ? REACH * .47 : REACH))); }),
      ...panels.map(p => { const [a, b, c] = stars.filter(q => q.dot(p) > .7), mid = (x, y) => x.clone().add(y).normalize(), notch = x => on(x, toward(x, p), REACH * .47); return cut(p, [mid(a, b), notch(b), mid(b, c), notch(c), mid(c, a), notch(a)]); }),
    ];
  };
  return ball;
}
