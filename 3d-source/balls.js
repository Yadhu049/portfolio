// The match balls he can juggle. Each one is a picture of the whole ball (../balls/<id>.js), loaded only when it is chosen.
// The Champions League star ball (in bold.src.js) and the Teamgeist (teamgeist.js) are drawn by code instead.
import * as THREE from 'three';
import { teamgeist } from './teamgeist.js';
import { starball } from './starball.js';

// id, name, where it was used, finish: [roughness, clearcoat, clearcoat roughness, metalness, skin grain]
export const LIST = [
  ['tricolore', 'adidas Tricolore', 'World Cup 1998', [.36, .75, .16, 0, .7]],
  ['nk800', 'Nike NK 800 Geo', 'Champions League 1998 to 2000', [.4, .6, .2, 0, .8]],
  ['merlin', 'Nike Geo Merlin', 'Premier League 2000 to 2002', [.4, .6, .2, 0, .8]],
  ['finale01', 'adidas Finale', 'Champions League 2001/02', [.36, .8, .14, 0, .7]],
  ['fevernova', 'adidas Fevernova', 'World Cup 2002', [.36, .75, .16, 0, .7]],
  ['roteiro', 'adidas Roteiro', 'Euro 2004', [.34, .9, .1, .3, .4]],
  ['aerow', 'Nike Total 90 Aerow', 'Premier League 2004/05', [.42, .55, .22, 0, .9]],
  ['teamgeist', 'adidas +Teamgeist', 'World Cup 2006'],
  ['wawa', 'adidas Wawa Aba', 'Africa Cup of Nations 2008', [.32, .95, .08, 0, .5]],
  ['europass', 'adidas Europass', 'Euro 2008', [.42, .6, .2, 0, 1.6]],
  ['omni', 'Nike Total 90 Omni', 'Premier League 2008/09', [.42, .6, .2, 0, .9]],
  ['jabulani', 'adidas Jabulani', 'World Cup 2010', [.4, .65, .18, 0, 1.3]],
  ['seitiro', 'Nike Seitiro', 'Premier League 2011/12', [.42, .55, .22, 0, 1]],
  ['tango12', 'adidas Tango 12', 'Euro 2012', [.4, .65, .18, 0, 1.4]],
  ['ordem3', 'Nike Ordem 3', 'La Liga 2015/16', [.44, .5, .24, 0, 1]],
  ['fracas', 'adidas Fracas', 'Euro 2016 knockouts', [.42, .6, .2, 0, 1.4]],
  ['telstar18', 'adidas Telstar 18', 'World Cup 2018', [.42, .6, .2, 0, 1.4]],
  ['madrid19', 'adidas Finale Madrid', 'Champions League final 2019', [.4, .7, .16, 0, 1.2]],
  ['uniforia', 'adidas Uniforia', 'Euro 2020', [.42, .6, .2, 0, 1.4]],
  ['istanbul20', 'adidas Finale Istanbul', 'Champions League final 2020', [.4, .7, .16, 0, 1.2]],
  ['brillant', 'Derbystar Brillant APS', 'Bundesliga 2022/23', [.4, .65, .18, 0, .8]],
  ['euro22', 'Nike Flight', 'Women’s Euro 2022', [.44, .5, .24, 0, 1.1]],
  ['pl2223', 'Nike Flight', 'Premier League 2022/23', [.44, .5, .24, 0, 1.1]],
  ['alrihla', 'adidas Al Rihla', 'World Cup 2022', [.4, .65, .16, 0, 1.4]],
  ['oceaunz', 'adidas Oceaunz', 'Women’s World Cup 2023', [.42, .6, .2, 0, 1.4]],
].map(([id, name, used, finish]) => ({ id, name, used, finish }));

// Colour and shape are looked up from the direction on the ball, so whole balls and cut pieces can use the same material.
const inShader = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUnit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnit = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D skinMap, slopeMap; uniform float relief, pebbles; uniform mat3 normalMatrix; varying vec3 vUnit;
    float bumps(vec3 q) { vec3 w = q * 300., m = vec3(w.x * .8 + w.y * .6, w.y * .8 - w.x * .6 + w.z * .35, w.z * .94 - w.y * .3) * 1.23;
      return sin(w.x + w.y) * sin(w.y + w.z) * sin(w.z + w.x) + sin(m.x + m.z) * sin(m.y + m.x) * sin(m.z + m.y); }`)
  .replace('#include <color_fragment>', `
    vec3 q = normalize(vUnit); vec2 at = vec2(.5 + atan(q.x, q.z) * .15915494, .5 + asin(clamp(q.y, -1., 1.)) * .31830989);
    vec2 gx = dFdx(at), gy = dFdy(at); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); // no line where the picture's two ends meet
    vec3 ballColour = textureGrad(skinMap, at, gx, gy).rgb;
    if (!gl_FrontFacing) ballColour = vec3(.10, .09, .08); // the lining, seen when it bursts
    diffuseColor.rgb *= ballColour;`)
  .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float flat_ = max(1e-4, length(q.xz)); vec3 east = vec3(q.z, 0., -q.x) / flat_, north = cross(q, east), tilt = vec3(0.);
      if (relief > 0.) { vec2 g = vec2(1., .5), one = vec2(at.x, clamp(at.y, .004, .996) * .5);
        float a = textureGrad(slopeMap, one + vec2(0., .5), gx * g, gy * g).r, b = textureGrad(slopeMap, one, gx * g, gy * g).r;
        tilt = ((a - .5) * east + (b - .5) * north) * 32. * relief; }
      float wide = length(fwidth(q)), e = .0012, on = pebbles * .0001 * (1. - smoothstep(.0025, .006, wide));
      if (on > 0.) { float h = bumps(q); tilt += on / e * (east * (bumps(q + east * e) - h) + north * (bumps(q + north * e) - h)); }
      normal = normalize(normalMatrix * (q - tilt)) * faceDirection; }`)
  .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .8));');
};
const picture = async (src, colour) => {
  const bin = atob(src.slice(src.indexOf(',') + 1)), bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  const t = new THREE.Texture(await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  Object.assign(t, { flipY: false, wrapS: THREE.RepeatWrapping, anisotropy: 8, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true }); return t;
};
const fetched = {};
const fetch_ = id => fetched[id] ||= new Promise((done, fail) => {
  const s = document.createElement('script'); s.src = `balls/${id}.js`; s.onload = () => { s.remove(); done(window.BALLS[id]); }; s.onerror = () => { s.remove(); delete fetched[id]; fail(new Error('no ball ' + id)); };
  document.head.append(s);
});
// The panels: each is a middle, a direction to start from, and how far its edge is all the way round.
const cutUp = (cut, mat) => cut.map(([c, u, far]) => {
  const C = new THREE.Vector3(...c), U = new THREE.Vector3(...u), V = new THREE.Vector3().crossVectors(C, U), N = far.length, RINGS = 6, pos = [c[0], c[1], c[2]], index = [], p = new THREE.Vector3();
  for (let r = 1; r <= RINGS; r++) for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, t = far[k] * r / RINGS; p.copy(C).multiplyScalar(Math.cos(t)).addScaledVector(U, Math.sin(t) * Math.cos(a)).addScaledVector(V, Math.sin(t) * Math.sin(a)); pos.push(p.x, p.y, p.z); }
  const at = (r, k) => r ? 1 + (r - 1) * N + k % N : 0;
  for (let k = 0; k < N; k++) { index.push(0, at(1, k), at(1, k + 1)); for (let r = 1; r < RINGS; r++) index.push(at(r, k), at(r + 1, k), at(r + 1, k + 1), at(r, k), at(r + 1, k + 1), at(r, k + 1)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', geo.attributes.position); geo.setIndex(index);
  const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.c = C; return m;
});
// Everything needed to show one ball: its material, its pieces, and a way to throw it away again.
export async function look(id) {
  if (id === 'star') { // not in the list any more, only drawn if the starting ball cannot be loaded
    const mesh = starball(); return { id, mat: mesh.material, maps: [], pieces: mesh.userData.pieces }; }
  const ball = LIST.find(b => b.id === id), data = await fetch_(id);
  if (id === 'teamgeist') {
    await Promise.all(['700 30px Archivo', '900 30px Archivo'].map(f => document.fonts.load(f)));
    const mesh = teamgeist(), mat = mesh.material; mesh.geometry.dispose(); mat.side = THREE.DoubleSide;
    return { id, mat, maps: mat.userData.maps || [], pieces: () => cutUp(data.cut, mat) };
  }
  const [skin, slope] = await Promise.all([picture(data.map, true), data.slope && picture(data.slope)]), [roughness, clearcoat, clearcoatRoughness, metalness, grain] = ball.finish;
  const mat = new THREE.MeshPhysicalMaterial({ roughness, clearcoat, clearcoatRoughness, metalness, sheen: .2, sheenRoughness: .5, sheenColor: new THREE.Color('#dfe6ff'), side: THREE.DoubleSide });
  const u = { skinMap: { value: skin }, slopeMap: { value: slope || skin }, relief: { value: slope ? .0115 : 0 }, pebbles: { value: grain } };
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); inShader(s); };
  mat.customProgramCacheKey = () => 'printed ball';
  return { id, mat, maps: [skin, ...(slope ? [slope] : [])], pieces: () => cutUp(data.cut, mat) };
}
export const toss = l => { l.mat.dispose(); for (const t of l.maps) { t.dispose(); t.image?.close?.(); } };
