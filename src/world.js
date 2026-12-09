// The inn as a cross-section diorama: four floors, the valley, sky, lights and particles.
import * as THREE from 'three';
import { buildDecor } from './decor.js';
import { buildGarden } from './garden.js';
import { makeMessLayer } from './mess.js';
import * as TX from './textures.js';
import { loadKit, placer, NINE_QUILT, QUILT } from './kit.js';
import { ninePortraitCanvas } from './pixel.js';

// 0: kök katı (Nine's room) · 1: orta kat (pantry, kitchen) · 2: ocak başı (stove, desk, bed) and the garden outside · 3: gövde (attic)
// The guests sleep in the garden to the right of the inn.
export const GARDEN = {
  pond: { x0: 15.2, x1: 19.6 },
  den: { x: 12.2, rx: 2.15 },
  hog: { x: 21.5 },
  tree: { x: 24.2, z: -1.6 },
  box: { x0: 23.5, x1: 24.9, y0: 8.2, y1: 9.95 },
  lamps: [14.6, 20.25],
  snowman: 14.45,
  fence: 25.9,
  frog: [17.4, 2.74, 1.0],
  tortoise: [9.3, 2.53, 1.73],
};
export const FLOORS = [
  { y: -4, minX: -6.3, maxX: 6.3 },
  { y: 0, minX: -6.3, maxX: 6.3 },
  { y: 4, minX: -6.3, maxX: 25.2 },
  { y: 8, minX: -3.3, maxX: 3.3 },
];
export const LADDERS = [
  { x: 2.6, from: 0, to: 1 },
  { x: -0.2, from: 1, to: 2 },
  { x: 3.0, from: 2, to: 3 },
];
export const SPOTS = {
  stove: { floor: 2, x: -3.5 },
  desk: { floor: 2, x: 1.2 },
  bear: { floor: 2, x: 14.6 },
  hedgehog: { floor: 2, x: 20.4 },
  drip: { floor: 2, x: 20.4 },
  batL: { floor: 2, x: 22.9 },
  batR: { floor: 2, x: 25.2 },
  crack: { floor: 2, x: 22.9 },
  nine: { floor: 0, x: -4.9 },
  tortoise: { floor: 2, x: 9.9 },
  frog: { floor: 2, x: 17.4 },
};
// where the characters' sprites sit (x, y, z)
export const SEATS = {
  bear: [12.2, 4.08, -0.85],
  hedgehog: [21.5, 4.22, -0.6],
  batL: [23.85, 9.9, -0.6],
  batR: [24.5, 9.9, -0.6],
  nine: [-5.35, -3.56, -0.55],
  tortoise: GARDEN.tortoise,
  frog: GARDEN.frog,
};

const ZB = -1.7; // back face of the rooms
const ZF = 1.7; // front cut of the diorama
const ZW = ZB - 0.35; // back of the walls

function boxUV(geo, w, h, d, k = 0.5) {
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++)
    for (let j = 0; j < 4; j++) {
      const i = f * 4 + j;
      uv.setXY(i, uv.getX(i) * dims[f][0] * k, uv.getY(i) * dims[f][1] * k);
    }
  uv.needsUpdate = true;
}

export function buildWorld(scene) {
  const W = { hit: [] };
  const add = (o) => (scene.add(o), o);
  const std = (map, color = 0xffffff, o = {}) =>
    new THREE.MeshStandardMaterial({ map, color, roughness: 0.92, metalness: 0, ...o });

  const T = {
    planks: TX.planks(), earth: TX.earth(), roots: TX.roots(), bark: TX.bark(), barkDark: TX.barkDark(),
    snow: TX.snow(), straw: TX.straw(), packed: TX.packed(), stone: TX.stone(),
  };
  const M = {
    planks: std(T.planks), planksDark: std(T.planks, 0x8f7f75), earth: std(T.earth), roots: std(T.roots), rootsDeep: std(T.roots, 0xb09a8a),
    bark: std(T.bark), barkDark: std(T.barkDark), snow: std(T.snow, 0xffffff, { roughness: 1 }),
    straw: std(T.straw), packed: std(T.packed), stone: std(T.stone),
    iron: new THREE.MeshStandardMaterial({ color: 0x2b2a2e, roughness: 0.55, metalness: 0.5 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb8683a, roughness: 0.4, metalness: 0.7 }),
    wood: std(null, 0x6b4529), woodLight: std(null, 0x93633c),
  };

  const box = (x0, x1, y0, y1, z0, z1, m, cast = true) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new THREE.BoxGeometry(w, h, d);
    boxUV(g, w, h, d);
    const me = new THREE.Mesh(g, m);
    me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    me.castShadow = cast;
    me.receiveShadow = true;
    return add(me);
  };
  const mesh = (geo, mat, x, y, z, { cast = true, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return add(m);
  };
  const light = (color, intensity, dist, x, y, z, decay = 2) => {
    const l = add(new THREE.PointLight(color, intensity, dist, decay));
    l.position.set(x, y, z);
    return l;
  };
  let ps = 7;
  const pr = () => ((ps = (ps * 16807) % 2147483647) / 2147483647);

  // ---------- Sky, aurora, stars, moon, mountains ----------
  // The camera sees the sky between elevation ~0 and ~0.3 (y of the view direction), facing -z.
  const skyU = { dawn: { value: 0 }, time: { value: 0 } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyU,
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float dawn, time; varying vec3 vP;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
        void main(){
          vec3 d = normalize(vP);
          float e = d.y, az = atan(d.x, -d.z), t = time;
          // night gradient: violet haze on the horizon, deep indigo above
          vec3 col = mix(vec3(0.10, 0.10, 0.24), vec3(0.04, 0.055, 0.15), smoothstep(0.0, 0.1, e));
          col = mix(col, vec3(0.012, 0.018, 0.06), smoothstep(0.08, 0.42, e));
          col += vec3(0.10, 0.05, 0.12) * exp(-max(e, 0.0) * 26.0);
          // milky way: a faint dusty band crossing the view
          float band = az * 0.75 - e * 1.7 + 0.2;
          float mw = exp(-band * band * 14.0) * (0.35 + 0.9 * fbm(vec2(az * 7.0, e * 11.0)));
          mw -= 0.25 * exp(-band * band * 70.0) * fbm(vec2(az * 13.0 + 3.0, e * 20.0)); // dark lane
          col += vec3(0.06, 0.06, 0.11) * max(mw, 0.0) * smoothstep(0.02, 0.14, e);
          // aurora: three slow curtains, sharp lower edge, rays, green fading to violet
          float aurOn = (1.0 - dawn) * smoothstep(-0.75, -0.2, az) * smoothstep(0.85, 0.25, az);
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float yc = 0.12 + 0.045 * fi + 0.03 * sin(az * 3.1 + t * 0.06 + fi * 1.7) + 0.015 * sin(az * 8.0 - t * 0.11 + fi);
            float above = e - yc;
            float curtain = smoothstep(-0.006, 0.004, above) * exp(-max(above, 0.0) * (14.0 + fi * 4.0));
            float rays = 0.45 + 0.55 * noise(vec2(az * 55.0 + fi * 17.0, t * 0.35 + fi));
            float drift = 0.55 + 0.45 * sin(az * 2.0 - t * 0.05 + fi * 2.3);
            vec3 c = mix(vec3(0.15, 0.95, 0.55), vec3(0.55, 0.25, 0.85), clamp(above / 0.09, 0.0, 1.0));
            col += c * curtain * rays * drift * (0.46 - 0.1 * fi) * aurOn;
          }
          // thin clouds low over the mountains
          float cl = smoothstep(0.5, 0.78, fbm(vec2(az * 3.2 + t * 0.004, e * 16.0))) * smoothstep(0.17, 0.03, e) * smoothstep(-0.01, 0.03, e);
          col = mix(col, vec3(0.16, 0.16, 0.30), cl * 0.55);
          // an occasional shooting star
          float k = floor(t / 9.0), ph = mod(t, 9.0);
          if (ph < 0.8 && hash(vec2(k, 1.0)) > 0.3) {
            vec2 dir = normalize(vec2(hash(vec2(k, 4.0)) > 0.5 ? 0.9 : -0.9, -0.42));
            vec2 head = vec2(-0.3 + 0.6 * hash(vec2(k, 2.0)), 0.2 + 0.08 * hash(vec2(k, 3.0))) + dir * ph * 0.22;
            vec2 rel = vec2(az, e) - head;
            float along = dot(rel, -dir), perp = abs(dot(rel, vec2(-dir.y, dir.x)));
            col += vec3(1.0, 0.95, 0.85) * step(0.0, along) * smoothstep(0.07, 0.0, along) * smoothstep(0.0014, 0.0, perp) * sin(ph / 0.8 * 3.1416) * 1.6 * (1.0 - dawn);
          }
          // dawn: warm horizon, pale blue above
          vec3 dc = mix(vec3(1.0, 0.55, 0.36), vec3(0.30, 0.42, 0.72), smoothstep(0.0, 0.3, e));
          gl_FragColor = vec4(mix(col, dc, dawn), 1.0);
        }`,
    }),
  );
  sky.renderOrder = -2;
  add(sky);

  // stars: each its own size, warmth and twinkle; packed into the part of the sky the camera sees
  const starPos = [], starSize = [], starPh = [], starCol = [];
  for (let i = 0; i < 1100; i++) {
    const a = 1.5 * Math.PI + (Math.random() - 0.5) * 2.6;
    const e = 0.02 + Math.pow(Math.random(), 1.15) * 0.55, r = 260;
    starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    const big = Math.random() < 0.06;
    starSize.push(big ? 2.6 + Math.random() * 1.6 : 1.0 + Math.random() * 1.4);
    starPh.push(Math.random() * 100);
    const w = Math.random();
    starCol.push(...(w < 0.15 ? [1, 0.86, 0.7] : w < 0.35 ? [0.75, 0.85, 1] : [0.95, 0.96, 1]));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPh', new THREE.Float32BufferAttribute(starPh, 1));
  starGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(starCol, 3));
  const starU = { time: skyU.time, fade: { value: 1 }, px: { value: Math.min(devicePixelRatio, 2) } };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starU,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `attribute float aSize, aPh; attribute vec3 aCol; uniform float time, px; varying vec3 vC; varying float vA;
      void main(){
        vec3 n = normalize(position);
        float tw = 0.6 + 0.4 * sin(time * (1.3 + fract(aPh) * 2.2) + aPh);
        vA = tw * smoothstep(0.0, 0.06, n.y);
        vC = aCol;
        gl_PointSize = aSize * px * (0.85 + 0.25 * tw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform float fade; varying vec3 vC; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float r = length(q);
        float a = smoothstep(0.5, 0.1, r) + 0.6 * smoothstep(0.08, 0.0, min(abs(q.x), abs(q.y))) * smoothstep(0.5, 0.0, r);
        gl_FragColor = vec4(vC, clamp(a, 0.0, 1.0) * vA * fade);
      }`,
  });
  const stars = add(new THREE.Points(starGeo, starMat));
  stars.renderOrder = -1;

  const moonTex = TX.moon();
  const moonMat = new THREE.MeshBasicMaterial({ map: moonTex, color: new THREE.Color(0.8, 0.79, 0.73), fog: false, transparent: true, alphaTest: 0.5 });
  moonTex.colorSpace = THREE.SRGBColorSpace;
  const moon = mesh(new THREE.PlaneGeometry(13, 13), moonMat, 72, 52, -205, { cast: false, receive: false });
  moon.lookAt(0, 6, 30);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow(), color: 0x8d9fe8, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.setScalar(70);
  halo.position.copy(moon.position);
  add(halo);

  // two ridges of far mountains, snow on the peaks catching the moon
  const ridge = (z, base, amp, seed, low, high, snowC) => {
    const pts = [], N = 160, x0 = -260, x1 = 260;
    for (let i = 0; i <= N; i++) {
      const x = x0 + ((x1 - x0) * i) / N;
      const h =
        amp * (0.55 * Math.abs(Math.sin(x * 0.021 + seed)) + 0.3 * Math.abs(Math.sin(x * 0.053 + seed * 2.1)) + 0.15 * Math.sin(x * 0.13 + seed * 3.7));
      pts.push([x, base + h]);
    }
    const pos = [], col = [], c0 = new THREE.Color(low), c1 = new THREE.Color(high), cs = new THREE.Color(snowC);
    const top = Math.max(...pts.map((p) => p[1]));
    const push = (x, y, c) => (pos.push(x, y, z), col.push(c.r, c.g, c.b));
    for (let i = 0; i < N; i++) {
      const [xa, ya] = pts[i], [xb, yb] = pts[i + 1];
      const ca = (y) => (y > base + (top - base) * 0.62 ? cs : c1);
      push(xa, -10, c0), push(xb, -10, c0), push(xa, ya, ca(ya));
      push(xb, -10, c0), push(xb, yb, ca(yb)), push(xa, ya, ca(ya));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    m.renderOrder = -1;
    return add(m);
  };
  const farRidge = ridge(-235, 8, 34, 1.3, 0x121a3a, 0x26315c, 0x6474a8);
  const nearRidge = ridge(-175, 2, 20, 4.2, 0x0b1028, 0x182040, 0x45517e);
  const ridgeMats = [farRidge.material, nearRidge.material];

  scene.fog = new THREE.Fog(0x0d1328, 34, 115);

  // ---------- Lights ----------
  const hemi = add(new THREE.HemisphereLight(0x5a6ea8, 0x3a2618, 0.75));
  const moonL = new THREE.DirectionalLight(0xa8bcff, 1.25);
  moonL.position.set(16, 26, -14);
  moonL.target.position.set(0, 4, 0);
  moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048);
  Object.assign(moonL.shadow.camera, { left: -34, right: 34, top: 26, bottom: -10, near: 1, far: 90 });
  moonL.shadow.bias = -0.0008;
  add(moonL);
  add(moonL.target);
  const fill = add(new THREE.DirectionalLight(0x8090c8, 0.22));
  fill.position.set(4, 8, 20);
  W.shadowLights = [moonL];

  // ---------- Valley ----------
  const fieldTex = T.snow.clone();
  fieldTex.needsUpdate = true;
  fieldTex.repeat.set(70, 35);
  const field = mesh(new THREE.PlaneGeometry(140, 70), std(fieldTex, 0xffffff, { roughness: 1 }), 0, 4.3, ZW - 35, { cast: false });
  field.rotation.x = -Math.PI / 2;

  const pineM = new THREE.MeshStandardMaterial({ color: 0x1d3a2c, roughness: 1, flatShading: true });
  const snowCapM = new THREE.MeshStandardMaterial({ color: 0xeef3fb, roughness: 1, flatShading: true });
  const trunkM = std(null, 0x3b2a1e);
  const procPines = add(new THREE.Group());
  const pineSpots = [];
  const pine = (x, z, s) => {
    pineSpots.push([x, z, s]);
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 1.1 * s, 6), trunkM);
    tr.position.y = 0.55 * s;
    g.add(tr);
    for (let i = 0; i < 3; i++) {
      const r = (1.5 - i * 0.38) * s, h = (1.7 - i * 0.25) * s;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), pineM);
      cone.position.y = (1.0 + i * 0.95) * s + h / 2 - 0.2 * s;
      g.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, h * 0.42, 7), snowCapM);
      cap.position.y = cone.position.y + h * 0.31;
      g.add(cap);
    }
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    g.position.set(x, 4.3, z);
    procPines.add(g);
  };
  for (let i = 0; i < 38; i++) {
    const side = i % 2 ? 1 : -1;
    pine(side * (10 + pr() * 28), -3 - pr() * 34, 0.9 + pr() * 1.5);
  }
  for (let i = 0; i < 10; i++) pine((pr() - 0.5) * 30, -16 - pr() * 16, 1.6 + pr() * 1.4);

  const moundGeo = new THREE.SphereGeometry(1, 12, 8);
  for (const [x, z, sx, sy, sz] of [[-9.8, 0.4, 2.2, 0.55, 1.4], [-14, -1, 3, 0.7, 2], [-20, 0.6, 2.5, 0.5, 1.4], [29, 0.6, 2.6, 0.5, 1.2]]) {
    const m = mesh(moundGeo, M.snow, x, 4.25, z);
    m.scale.set(sx, sy, sz);
  }

  // ---------- Ground and the two lower floors ----------
  box(-60, -7.5, -40, 4, ZB, ZF, M.earth);
  box(7.5, GARDEN.pond.x0, -40, 4, ZB, ZF, M.earth);
  box(GARDEN.pond.x1, 60, -40, 4, ZB, ZF, M.earth);
  box(GARDEN.pond.x0, GARDEN.pond.x1, -40, 2.55, ZB, ZF, M.earth);
  box(-7.5, 7.5, -40, -4.4, ZB, ZF, M.earth);
  box(-7.5, 7.5, -4.4, -4.0, ZB, ZF, M.packed);
  box(-7.5, 7.5, -4.0, -0.4, ZW, ZB, M.rootsDeep);
  // slab between kök and orta (ladder hole 2.25..2.95)
  box(-7.5, 2.25, -0.4, -0.08, ZW, ZF, M.earth);
  box(2.95, 7.5, -0.4, -0.08, ZW, ZF, M.earth);
  box(-7.5, 2.25, -0.08, 0, ZW, ZF, M.packed);
  box(2.95, 7.5, -0.08, 0, ZW, ZF, M.packed);
  box(-7.5, 7.5, 0, 3.6, ZW, ZB, M.roots);
  box(-34, -7.9, 4, 4.3, ZW, ZF, M.snow);
  // slab between orta and ocak (ladder hole -0.75..0.35)
  box(-7.5, -0.75, 3.6, 4.0, ZW, ZF, M.planks);
  box(0.35, 7.5, 3.6, 4.0, ZW, ZF, M.planks);
  // support posts
  for (const px of [-7.25, 7.25]) {
    box(px - 0.18, px + 0.18, -4.0, -0.4, ZB, ZB + 0.3, M.wood);
    box(px - 0.18, px + 0.18, 0, 3.6, ZB, ZB + 0.3, M.wood);
  }

  // ---------- Ocak başı (tree base) ----------
  box(-7.0, 7.0, 4, 7.6, ZW, ZB, M.planks);
  box(-7.9, -7.0, 4, 7.6, ZW, ZF, M.bark);
  box(7.0, 7.9, 6.1, 7.6, ZW, ZF, M.bark);
  box(7.0, 7.9, 4, 6.1, ZW, -0.7, M.bark);
  box(7.0, 7.9, 4, 6.1, 0.7, ZF, M.bark);
  box(7.1, 7.8, 4, 6.1, -0.7, 0.7, M.planksDark);
  // ceiling beams
  for (const bx of [-5.2, -1.6, 1.9, 5.3]) box(bx - 0.14, bx + 0.14, 7.3, 7.6, ZB, ZF - 0.2, M.wood);
  // slab between ocak and gövde (ladder hole 2.45..3.55)
  box(-7.9, 2.45, 7.6, 8.0, ZW, ZF, M.planks);
  box(3.55, 7.9, 7.6, 8.0, ZW, ZF, M.planks);
  box(-7.9, -4.9, 8.0, 8.45, ZW, ZF, M.bark);
  box(4.9, 7.9, 8.0, 8.45, ZW, ZF, M.bark);
  box(-8.05, -4.9, 8.45, 8.75, ZW, ZF - 0.05, M.snow);
  box(4.9, 8.05, 8.45, 8.75, ZW, ZF - 0.05, M.snow);
  const root = (x, rot) => {
    const r = mesh(new THREE.BoxGeometry(2.4, 0.8, 2.8), M.bark, x, 4.35, -0.3);
    r.rotation.z = rot;
  };
  root(-8.5, 0.55);
  { const r = mesh(new THREE.BoxGeometry(2.0, 0.7, 1.0), M.bark, 8.5, 4.3, -1.5); r.rotation.z = -0.5; }
  // stone chimney on the left shoulder
  box(-6.75, -5.75, 8.75, 10.1, -1.4, -0.4, M.stone);
  box(-6.9, -5.6, 10.1, 10.3, -1.55, -0.25, M.stone);
  box(-6.95, -5.55, 10.3, 10.42, -1.6, -0.2, M.snow);

  // ---------- Gövde (hollow trunk) ----------
  box(-4.9, -4.0, 8.0, 11.6, ZW, ZF, M.bark);
  box(4.0, 4.9, 8.0, 11.6, ZW, ZF, M.bark);
  box(-4.0, 4.0, 8.0, 11.6, ZW, ZB, M.barkDark);
  box(-4.9, 4.9, 11.6, 12.2, ZW, ZF, M.bark);
  // perch where the bats hang
  box(-3.6, 3.6, 11.45, 11.6, -0.78, -0.42, M.wood);
  const branch = (x, y, len, rot, flip) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.55), M.bark);
    b.position.x = (flip * len) / 2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(len * 0.88, 0.16, 0.58), M.snow);
    s.position.set(flip * len * 0.5, 0.28, 0);
    g.add(b, s);
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    g.position.set(x, y, -0.6);
    g.rotation.z = rot;
    add(g);
  };
  branch(4.9, 10.6, 3.2, 0.22, 1);
  branch(-4.9, 9.4, 2.6, -0.28, -1);

  // icicles under the eaves
  const iceM = new THREE.MeshStandardMaterial({ color: 0xcfe4ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, emissive: 0x23385a, emissiveIntensity: 0.4 });
  const icicle = (x, y, z, l) => {
    const c = mesh(new THREE.ConeGeometry(0.06, l, 5), iceM, x, y - l / 2, z, { cast: false });
    c.rotation.x = Math.PI;
  };
  for (let x = -4.85; x <= 4.85; x += 0.27) if (Math.abs(x) > 4.0 || pr() < 0.4) icicle(x, 11.6, ZF - 0.08, 0.15 + pr() * 0.4);
  for (let x = -7.85; x <= -7.05; x += 0.22) icicle(x, 8.0, ZF - 0.08, 0.12 + pr() * 0.35);
  for (let x = 7.05; x <= 7.85; x += 0.22) icicle(x, 8.0, ZF - 0.08, 0.12 + pr() * 0.35);

  // ---------- Ladders ----------
  const ladder = (x, y0, y1, z) => {
    const g = new THREE.Group();
    const h = y1 - y0;
    for (const sx of [-0.3, 0.3]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), M.woodLight);
      r.position.set(sx, h / 2, 0);
      g.add(r);
    }
    for (let y = 0.3; y < h; y += 0.36) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), M.woodLight);
      r.position.set(0, y, 0);
      g.add(r);
    }
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    g.position.set(x, y0, z);
    add(g);
  };
  ladder(2.6, -4, 0, -0.3);
  ladder(-0.2, 0, 4.0, -0.3);
  ladder(3.0, 4.0, 8.0, -0.3);

  // ---------- Ocak başı: stove, fire, kettle ----------
  const stove = new THREE.Group();
  const sAdd = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    stove.add(m);
    return m;
  };
  sAdd(new THREE.BoxGeometry(1.3, 1.25, 1.0), M.iron, 0, 0.85, 0);
  sAdd(new THREE.BoxGeometry(1.46, 0.08, 1.12), M.iron, 0, 1.5, 0);
  for (const [lx, lz] of [[-0.5, -0.36], [0.5, -0.36], [-0.5, 0.36], [0.5, 0.36]]) sAdd(new THREE.BoxGeometry(0.12, 0.25, 0.12), M.iron, lx, 0.12, lz);
  sAdd(new THREE.CylinderGeometry(0.13, 0.13, 2.1, 10), M.iron, 0.25, 2.58, -0.25);
  // kettle
  sAdd(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 12), M.copper, -0.32, 1.65, 0.1);
  sAdd(new THREE.SphereGeometry(0.06, 8, 6), M.copper, -0.32, 1.78, 0.1);
  const spout = sAdd(new THREE.CylinderGeometry(0.025, 0.04, 0.2, 6), M.copper, -0.13, 1.68, 0.1);
  spout.rotation.z = -1.0;
  const fireBack = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.54), new THREE.MeshBasicMaterial({ color: 0x0a0503 }));
  fireBack.position.set(0, 0.8, 0.505);
  stove.add(fireBack);
  const fireCv = document.createElement('canvas');
  fireCv.width = 16;
  fireCv.height = 12;
  const fctx = fireCv.getContext('2d');
  const fireTex = new THREE.CanvasTexture(fireCv);
  fireTex.magFilter = fireTex.minFilter = THREE.NearestFilter;
  fireTex.generateMipmaps = false;
  fireTex.colorSpace = THREE.SRGBColorSpace;
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.5), new THREE.MeshBasicMaterial({ map: fireTex, transparent: true, depthWrite: false, color: new THREE.Color(2.8, 2.1, 1.6) }));
  fire.position.set(0, 0.8, 0.515);
  stove.add(fire);
  stove.position.set(-4.6, 4, -0.85);
  add(stove);
  const drawFire = (level) => {
    fctx.clearRect(0, 0, 16, 12);
    for (let x = 0; x < 16; x++) {
      const hgt = Math.max(1, Math.round(level * (4 + Math.random() * 8) * (1 - Math.abs(x - 7.5) / 11)));
      for (let y = 0; y < hgt; y++) {
        const k = y / Math.max(1, hgt);
        fctx.fillStyle = k < 0.3 ? '#fff2b0' : k < 0.6 ? '#ffb347' : k < 0.85 ? '#f06a2a' : '#9c2a1a';
        fctx.fillRect(x, 11 - y, 1, 1);
      }
    }
    fctx.fillStyle = '#ff7a3a';
    for (let i = 0; i < 4; i++) fctx.fillRect(Math.floor(Math.random() * 16), 11, 1, 1);
    fireTex.needsUpdate = true;
  };
  drawFire(1);
  const stoveL = light(0xff8a3d, 16, 0, -4.6, 4.95, 0.1);
  stoveL.castShadow = true;
  stoveL.shadow.mapSize.set(512, 512);
  stoveL.shadow.bias = -0.004;
  stoveL.shadow.camera.near = 0.1;
  stoveL.shadow.camera.far = 30;
  W.shadowLights.push(stoveL);

  // woodpile fallback (the Kenney log stack replaces it)
  const logGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.8, 8);
  const logM = std(null, 0x7a5233);
  const procLogs = add(new THREE.Group());
  for (const [lx, ly] of [[-6.55, 4.15], [-6.27, 4.15], [-5.99, 4.15], [-6.41, 4.4], [-6.13, 4.4], [-6.27, 4.65]]) {
    const l = mesh(logGeo, logM, lx, ly, -1.0);
    l.rotation.x = Math.PI / 2;
    procLogs.add(l);
  }
  // the Sleep Book on the desk + candle
  const book = new THREE.Group();
  const bk = (x0, x1, y0, y1, z0, z1, m) => {
    const b = box(x0, x1, y0, y1, z0, z1, m);
    book.add(b);
  };
  bk(-0.28, 0.28, 0, 0.08, -0.18, 0.18, std(null, 0x3f6b4a));
  bk(-0.26, 0.26, 0.08, 0.1, -0.16, 0.16, std(null, 0xe9dcc0));
  book.position.set(2.05, 4.62, -1.15);
  add(book);
  W.book = book;
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), std(null, 0xf0e6d0), 2.5, 4.73, -1.35);
  const flame = mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.2) }), 2.5, 4.89, -1.35, { cast: false, receive: false });
  flame.scale.y = 1.6;
  const candleL = light(0xffb060, 1.8, 5, 2.5, 5.1, -1.0);
  // shelf over Hazel's bed with jars
  box(3.7, 5.7, 6.3, 6.37, ZB, ZB + 0.38, M.wood);
  const jarCols = [0xd9a03a, 0x8a2a3a, 0x9fb8a8, 0xd9a03a, 0x6b4a8a];
  jarCols.forEach((c, i) => mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24 + (i % 2) * 0.08, 10), std(null, c, { roughness: 0.4 }), 3.95 + i * 0.36, 6.5 + (i % 2) * 0.04, ZB + 0.2));
  // round window
  mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.32, 0.7) }), -1.8, 6.0, ZB + 0.01, { cast: false, receive: false });
  mesh(new THREE.RingGeometry(0.55, 0.7, 24), M.wood, -1.8, 6.0, ZB + 0.02, { cast: false });
  box(-1.83, -1.77, 5.45, 6.55, ZB, ZB + 0.06, M.wood, false);
  box(-2.35, -1.25, 5.97, 6.03, ZB, ZB + 0.06, M.wood, false);
  // Nine's portrait
  const portTex = new THREE.CanvasTexture(ninePortraitCanvas());
  portTex.magFilter = portTex.minFilter = THREE.NearestFilter;
  portTex.colorSpace = THREE.SRGBColorSpace;
  box(-0.55, 0.25, 5.75, 6.75, ZB, ZB + 0.05, M.wood, false);
  mesh(new THREE.PlaneGeometry(0.66, 0.84), std(portTex), -0.15, 6.25, ZB + 0.06, { cast: false });
  // drying herbs
  const herbCols = [0x6a7a3a, 0x8a5a7a, 0x9a8a3a];
  [-2.9, -2.55, -2.2].forEach((hx, i) => mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), std(null, herbCols[i]), hx, 7.08, -0.9));
  box(-3.1, -2.0, 7.28, 7.31, -0.92, -0.88, M.wood, false);
  // room keys board by the door
  box(5.75, 6.75, 5.75, 6.35, ZB, ZB + 0.05, M.wood, false);
  const keyM = std(null, 0xd9a03a, { metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.06, 0.18, 0.03), keyM, 5.92 + i * 0.17, 5.96, ZB + 0.08, { cast: false });
  // hanging lantern
  box(1.88, 1.92, 6.8, 7.3, -0.32, -0.28, M.iron, false);
  mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), M.iron, 1.9, 6.68, -0.3, { cast: false });
  mesh(new THREE.BoxGeometry(0.13, 0.17, 0.13), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 1) }), 1.9, 6.68, -0.22, { cast: false, receive: false });
  light(0xffc070, 3.2, 8, 1.9, 6.5, 0.1);

  // ---------- Orta kat ----------
  const jar = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 12), std(null, 0x9fc0a8, { roughness: 0.2, transparent: true, opacity: 0.55 }), -5.9, 0.98, ZB + 0.45, { cast: false });
  const jarGlow = mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.4, 0.9) }), -5.9, 0.97, ZB + 0.45, { cast: false, receive: false });
  const jarL = light(0xffd88a, 3.4, 9, -5.8, 1.2, -0.7);
  box(1.19, 1.21, 3.0, 3.6, -0.92, -0.9, M.wood, false);
  mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), M.iron, 1.2, 2.9, -0.9, { cast: false });
  mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 1) }), 1.2, 2.9, -0.78, { cast: false, receive: false });
  light(0xffc070, 2.2, 7, 1.2, 2.7, -0.4);
  // fish drying in the pantry
  box(-6.6, -5.0, 3.0, 3.03, -1.31, -1.29, M.wood, false);
  const rootM = std(null, 0x5a3d28);
  for (const [rx, rl] of [[-6.2, 0.6], [-2.2, 0.4], [0.4, 0.7], [3.4, 0.35], [6.0, 0.55]]) mesh(new THREE.BoxGeometry(0.06, rl, 0.06), rootM, rx, 3.6 - rl / 2, -1.2);
  // hedgehog leaf bed, in the garden house
  const leafCols = ['#b5562b', '#c9782f', '#8f3f22', '#d49a3a', '#a8642a'];
  const leaves = [];
  const leafGeo = new THREE.IcosahedronGeometry(0.22, 0);
  for (let i = 0; i < 20; i++) {
    const base = new THREE.Color(leafCols[i % leafCols.length]);
    const m = std(null, base.getHex(), { flatShading: true });
    const l = mesh(leafGeo, m, GARDEN.hog.x + (pr() - 0.5) * 1.15, 4.1 + pr() * 0.1, -0.62 + (pr() - 0.5) * 0.7);
    l.scale.set(1, 0.38, 1);
    l.rotation.set(pr(), pr() * 3, pr());
    leaves.push({ m, base });
  }
  const DAMP = new THREE.Color(0x3a2a20);
  const dropM = new THREE.MeshStandardMaterial({ color: 0x9fc4ff, emissive: 0x3a5a90, emissiveIntensity: 0.6, roughness: 0.1 });
  const DRIP_X = GARDEN.hog.x + 0.3;
  const drops = [0, 1, 2].map(() => mesh(new THREE.SphereGeometry(0.045, 8, 6), dropM, DRIP_X, 4.9, -0.45, { cast: false }));
  const puddle = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.01, 18), new THREE.MeshStandardMaterial({ color: 0x6f8fb8, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.75 }), DRIP_X, 4.09, -0.45, { cast: false });
  const bucket = add(new THREE.Group());
  bucket.position.set(DRIP_X, 4.08, -0.45);
  const procBucket = mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12), new THREE.MeshStandardMaterial({ color: 0x7a7f88, roughness: 0.5, metalness: 0.6 }), 0, 0.17, 0);
  bucket.add(procBucket);
  bucket.visible = false;

  // ---------- Kök katı ----------
  for (const [rx, rl] of [[-6.6, 0.8], [-3.6, 0.5], [-0.8, 0.9], [1.4, 0.45], [4.2, 0.7], [6.4, 0.6]]) mesh(new THREE.BoxGeometry(0.07, rl, 0.07), rootM, rx, -0.4 - rl / 2, -1.25);
  // yarn ball for Nine's knitting
  mesh(new THREE.SphereGeometry(0.13, 10, 8), std(null, 0xb8443a), -1.35, -3.87, 0.35);
  const kokFill = light(0xffa860, 5, 12, -1.0, -1.6, 1.3, 1.5);
  const nightLamp = light(0xffb070, 2.2, 5, -3.25, -2.9, -0.9);

  // ---------- Gövde props ----------
  const crackTex = TX.crack();
  crackTex.magFilter = THREE.NearestFilter;
  const CRACK_OFF = new THREE.Color(0.06, 0.04, 0.03);
  const CRACK_ON = new THREE.Color(1.8, 2.1, 3.2);
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, alphaTest: 0.5, color: CRACK_OFF.clone() });
const CR = [GARDEN.box.x0 + 0.45, 9.35, -1.015];
  mesh(new THREE.PlaneGeometry(0.3, 0.9), crackMat, CR[0], CR[1], CR[2], { cast: false, receive: false });
  const moss = add(new THREE.Group());
  const procMoss = mesh(new THREE.PlaneGeometry(0.62, 0.5), std(TX.moss(), 0xffffff, { alphaTest: 0.5 }), CR[0], CR[1] + 0.05, CR[2] + 0.02, { cast: false });
  moss.add(procMoss);
  moss.visible = false;
  const S = new THREE.Vector3(CR[0], CR[1] + 0.2, CR[2] + 0.03), E = new THREE.Vector3(CR[0] - 0.9, 4.02, 1.1);
  const len = S.distanceTo(E);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.9, len, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.copy(S).add(E).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), S.clone().sub(E).normalize());
  add(beam);
  const spot = new THREE.SpotLight(0xb4c6ff, 40, 14, 0.38, 0.7, 2);
  spot.position.copy(S);
  spot.target.position.copy(E);
  add(spot);
  add(spot.target);
  const moonPatch = mesh(new THREE.CircleGeometry(0.85, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.45, 0.9), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), E.x, 4.03, E.z - 0.4, { cast: false, receive: false });
  moonPatch.rotation.x = -Math.PI / 2;
  // knothole and a little bottle shelf
  const knot = mesh(new THREE.CircleGeometry(0.22, 14), new THREE.MeshBasicMaterial({ color: 0x120a06 }), 2.3, 10.35, ZB + 0.02, { cast: false, receive: false });
  knot.scale.y = 1.4;
  box(-0.7, 0.8, 9.4, 9.46, ZB, ZB + 0.32, M.wood);
  // dried flower bunches
  const flowerCols = [0xc9a0d8, 0xd8c070, 0xe0a0a0, 0xa0c8e0];
  for (let i = 0; i < 4; i++) {
    const fx = -0.9 + i * 0.5;
    mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), std(null, 0x6a7a3a), fx, 11.3, -1.2, { cast: false });
    mesh(new THREE.SphereGeometry(0.1, 6, 5), std(null, flowerCols[i]), fx, 11.1, -1.2, { cast: false });
  }
  // fallback glowing mushrooms
  const capM = new THREE.MeshStandardMaterial({ color: 0x2a5a70, emissive: 0x4fd8ff, emissiveIntensity: 2.2, roughness: 0.6 });
  const stemM = std(null, 0xd8d2c0);
  const procMush = add(new THREE.Group());
  for (const [mx, mz, s] of [[3.6, -1.25, 1], [3.3, -1.05, 0.75], [-3.55, -1.3, 0.9]]) {
    procMush.add(mesh(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.18 * s, 6), stemM, mx, 8.0 + 0.09 * s, mz, { cast: false }));
    procMush.add(mesh(new THREE.SphereGeometry(0.11 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capM, mx, 8.0 + 0.17 * s, mz, { cast: false }));
  }
  const mushL = light(0x55ccff, 4, 6, 3.2, 8.6, -0.5);
  const kokMushL = light(0x55ccff, 2.5, 5, 6.2, -3.4, -0.8);
  // soft fill so every room reads at night
  light(0x8fa4e0, 9, 11, -0.5, 10.6, 1.2, 1.5);
  light(0xffb070, 7, 13, 0, 2.6, 1.4, 1.5);
  light(0xffc890, 3, 12, 2.5, 6.6, 1.4, 1.5);

  const decor = buildDecor({ add, box, mesh, light, M, std, ZB, ZF, ZW });
  const garden = buildGarden({ add, box, mesh, light, M, std, ZB, ZF, ZW, G: GARDEN });
  const messes = makeMessLayer({ add, W, FLOORS });
  W.syncMesses = (list) => messes.sync(list);

  // ---------- Kenney kits (CC0): furniture, survival, nature ----------
  const NATURE = ['tree_pineTallA_detailed', 'tree_pineTallB_detailed', 'tree_pineTallC_detailed', 'tree_pineTallD_detailed', 'tree_pineRoundA', 'tree_pineRoundC', 'tree_pineSmallA', 'tree_pineSmallC',
    'tree_pineGroundA', 'rock_largeA', 'rock_largeC', 'rock_smallA', 'rock_smallFlatA', 'stone_smallA', 'stump_old', 'stump_round', 'log_large', 'log_stack', 'log_stackLarge',
    'mushroom_red', 'mushroom_redGroup', 'mushroom_tan', 'mushroom_tanGroup', 'hanging_moss', 'pot_small', 'pot_large', 'campfire_logs'];
  const FURN = ['bedSingle', 'bookcaseOpen', 'bookcaseOpenLow', 'books', 'chairCushion', 'desk', 'tableRound', 'coatRackStanding', 'lampRoundTable', 'loungeChair', 'pottedPlant', 'plantSmall1', 'plantSmall2',
    'rugRound', 'rugRounded', 'rugRectangle', 'pillow', 'pillowLong', 'sideTableDrawers', 'kitchenCabinetUpper', 'kitchenCabinet', 'benchCushion', 'cabinetBedDrawerTable'];
  const SURV = ['barrel', 'barrel-open', 'box', 'box-large', 'box-open', 'chest', 'bucket', 'bottle', 'bottle-large', 'bedroll', 'tool-axe', 'resource-wood', 'resource-planks', 'fish'];
  const PINES = NATURE.slice(0, 8);
  W.ready = loadKit([...NATURE.map((n) => `nature/${n}`), ...FURN.map((n) => `furniture/${n}`), ...SURV.map((n) => `survival/${n}`)])
    .then((kit) => {
      const put = placer(kit, add);
      let ks = 11;
      const kr = () => ((ks = (ks * 16807) % 2147483647) / 2147483647);
      const PI = Math.PI;

      // valley
      if (kit.has('tree_pineTallA_detailed')) {
        pineSpots.forEach(([x, z, s], i) => put(PINES[i % PINES.length], { x, y: 4.3, z, s: 2.3 + s * 1.15, ry: kr() * 6.28, style: 'outdoor' }));
        procPines.visible = false;
      }
      for (const [x, z, s] of [[-9.2, 0.9, 1.6], [-17, 0.3, 2], [27.5, 0.6, 1.8], [-12.5, -6, 2.2], [13, -7, 2.4]]) put('tree_pineGroundA', { x, y: 4.25, z, s, ry: kr() * 6.28, style: 'outdoor' });
      for (const [n, x, z, s, ry] of [['rock_largeA', -11.8, 1.0, 2.2, 0.4], ['rock_largeC', 28.6, 1.1, 2.0, 2.1], ['rock_smallA', -8.6, 1.3, 1.6, 0], ['rock_smallFlatA', 26.8, 1.2, 1.8, 1], ['stone_smallA', 13.9, -2.7, 2, 0.6], ['stone_smallA', -15, 1.2, 1.7, 2.4], ['rock_largeA', 20.4, -3.0, 2.2, 1.2], ['rock_largeC', -23, -3, 2.8, 0.2]])
        put(n, { x, y: 4.28, z, s, ry, style: 'outdoor' });
      put('stump_old', { x: -13.6, y: 4.28, z: 0.6, s: 2.4, ry: 0.8, style: 'outdoor' });
      put('stump_round', { x: 27.2, y: 4.28, z: -0.6, s: 2.2, ry: 2, style: 'outdoor' });
      // garden
      put('tree_pineSmallA', { x: GARDEN.den.x + 0.5, y: 5.75, z: -1.3, s: 1.6, style: 'outdoor' });
      put('benchCushion', { x: (GARDEN.pond.x0 + GARDEN.pond.x1) / 2, y: 4.3, z: -2.45, s: 1.8, style: 'outdoor' });
      put('log_stack', { x: 10.0, y: 4.3, z: -2.4, s: 1.6, ry: 0.2, style: 'outdoor' });
      put('mushroom_redGroup', { x: GARDEN.hog.x - 0.95, y: 4.0, z: -0.15, s: 1.4, ry: 1, style: 'outdoor' });
      put('pot_large', { x: 9.9, y: 4.0, z: -0.95, s: 1.6, style: 'outdoor' });
      put('log_stackLarge', { x: -10.6, y: 4.28, z: -1.0, s: 2, ry: 1.57, style: 'outdoor' });

      // ocak başı: hearth corner
      if (put('log_stack', { x: -6.3, y: 4.0, z: -0.95, s: 1.6 })) procLogs.visible = false;
      put('tool-axe', { x: -6.75, y: 4.0, z: -0.15, s: 2.4, rz: -0.25, ry: 0.4 });
      put('resource-wood', { x: -5.9, y: 4.0, z: 0.35, s: 2.4, ry: 0.6 });
      put('campfire_logs', { x: -3.5, y: 4.03, z: -0.2, s: 1.4, ry: 0.5 });
      put('rugRounded', { x: -2.3, y: 4.01, z: -0.15, s: 1.9, cast: false });
      put('loungeChair', { x: -2.55, y: 4.0, z: -0.95, s: 1.8, ry: -0.6 });
      put('pillow', { x: -2.45, y: 4.42, z: -1.05, s: 1.6, ry: -0.6 });
      put('sideTableDrawers', { x: -1.15, y: 4.0, z: -1.38, s: 1.4 });
      put('plantSmall1', { x: -1.0, y: 4.53, z: -1.4, s: 1.8 });
      // reading and writing corner
      put('bookcaseOpen', { x: 0.95, y: 4.0, z: ZB + 0.27, s: 2.0 });
      for (const [bx, by] of [[0.85, 4.07], [1.02, 4.62], [0.88, 5.18]]) put('books', { x: bx, y: by, z: ZB + 0.3, s: 2.2 });
      put('desk', { x: 2.05, y: 4.0, z: -1.15, s: 1.6 });
      put('chairCushion', { x: 2.05, y: 4.0, z: -0.25, s: 1.8, ry: PI });
      // Hazel's bed with her old toy bear
      put('bedSingle', { x: 4.85, y: 4.0, z: -1.05, s: 1.8, ry: PI / 2, over: QUILT, tag: 'hazel' });
      put('pillowLong', { x: 4.35, y: 4.52, z: -1.0, s: 1.1, ry: PI / 2 + 0.15 });
      put('cabinetBedDrawerTable', { x: 6.25, y: 4.0, z: -1.4, s: 1.6 });
      // door side
      put('coatRackStanding', { x: 6.55, y: 4.0, z: 0.05, s: 2.0 });
      put('rugRectangle', { x: 6.35, y: 4.01, z: 0.0, s: 0.7, ry: PI / 2, cast: false });
      put('pottedPlant', { x: -6.55, y: 4.0, z: 0.95, s: 1.6 });

      // orta kat: pantry and storage
      put('kitchenCabinet', { x: -6.45, y: 0, z: ZB + 0.45, s: 1.8 });
      put('kitchenCabinetUpper', { x: -6.45, y: 1.9, z: ZB + 0.22, s: 1.8 });
      put('bottle-large', { x: -6.85, y: 0.81, z: ZB + 0.45, s: 2.4 });
      put('bottle', { x: -6.6, y: 0.81, z: ZB + 0.55, s: 2.4 });
      for (const fx of [-6.3, -5.85, -5.4]) put('fish', { x: fx, y: 2.55, z: -1.3, s: 2.2, rz: PI / 2 });
      put('pot_small', { x: -1.3, y: 0, z: -0.65, s: 1.4 });
      // a little kitchen table where the bear used to sleep, a bench where the hedgehog did
      put('rugRound', { x: -3.4, y: 0.01, z: -0.35, s: 2.4, cast: false });
      put('tableRound', { x: -3.4, y: 0, z: -0.55, s: 1.9 });
      put('chairCushion', { x: -4.6, y: 0, z: -0.55, s: 1.7, ry: Math.PI / 2 });
      put('chairCushion', { x: -2.2, y: 0, z: -0.55, s: 1.7, ry: -Math.PI / 2 });
      put('benchCushion', { x: 4.4, y: 0, z: -1.15, s: 1.9 });
      put('plantSmall2', { x: 5.4, y: 0, z: -1.3, s: 1.8 });
      put('barrel', { x: 6.65, y: 0, z: -1.25, s: 2.4 });
      put('barrel-open', { x: 6.0, y: 0, z: -1.45, s: 2.2 });
      put('box-large', { x: 1.25, y: 0, z: -1.3, s: 2.2, ry: PI / 2 });
      put('box', { x: 1.0, y: 0.55, z: -1.3, s: 2.0, ry: 0.3 });
      put('resource-planks', { x: -0.95, y: 0, z: -1.4, s: 1.8, ry: PI / 2 });
      put('mushroom_redGroup', { x: -6.85, y: 0, z: 0.4, s: 1.8, ry: 0.4 });
      put('mushroom_red', { x: 6.75, y: 0, z: -0.35, s: 1.6, ry: 2 });

      // kök katı: Nine's corner
      put('bedSingle', { x: -5.05, y: -4.0, z: -0.9, s: 1.8, ry: PI / 2, over: NINE_QUILT, tag: 'nine' });
      put('cabinetBedDrawerTable', { x: -3.25, y: -4.0, z: -1.4, s: 1.6 });
      put('lampRoundTable', { x: -3.25, y: -3.58, z: -1.4, s: 1.6 });
      put('rugRound', { x: -1.7, y: -3.99, z: 0.0, s: 2.2, cast: false });
      put('loungeChair', { x: -1.5, y: -4.0, z: -1.0, s: 1.7, ry: -0.35 });
      put('pillowLong', { x: -1.5, y: -3.58, z: -1.12, s: 1.2, ry: -0.35 });
      put('chest', { x: -6.75, y: -4.0, z: 0.55, s: 2.4, ry: PI / 2 });
      put('bookcaseOpenLow', { x: 6.35, y: -4.0, z: ZB + 0.27, s: 2.0 });
      put('books', { x: 6.3, y: -3.93, z: ZB + 0.3, s: 2.2 });
      put('bottle', { x: 6.55, y: -3.2, z: ZB + 0.3, s: 2.4 });
      put('bottle-large', { x: 6.15, y: -3.2, z: ZB + 0.3, s: 2.4 });
      // a washing corner
      put('barrel-open', { x: 4.9, y: -4.0, z: -1.1, s: 2.0 });
      put('bucket', { x: 4.1, y: -4.0, z: -0.6, s: 2.0 });
      put('rugRectangle', { x: 0.4, y: -3.99, z: -0.3, s: 1.2, cast: false });
      put('mushroom_tanGroup', { x: 6.4, y: -4.0, z: -0.3, s: 1.8, style: 'glow', cast: false });
      put('mushroom_tan', { x: -6.5, y: -4.0, z: -1.4, s: 1.6, style: 'glow', cast: false });
      put('box-open', { x: 1.75, y: -4.0, z: -1.4, s: 2.0, ry: 0.4 });

      // gövde
      put('mushroom_tanGroup', { x: 3.55, y: 8.0, z: -1.15, s: 2, style: 'glow', cast: false });
      put('mushroom_tanGroup', { x: -3.5, y: 8.0, z: -1.25, s: 1.5, ry: 2, style: 'glow', cast: false });
      put('mushroom_tan', { x: 3.75, y: 8.0, z: -0.55, s: 1.4, ry: 1, style: 'glow', cast: false });
      if (kit.has('mushroom_tanGroup')) procMush.visible = false;
      put('box', { x: -3.35, y: 8.0, z: -0.45, s: 2.2, ry: 0.2 });
      put('box-open', { x: -3.4, y: 8.55, z: -0.5, s: 1.8, ry: -0.3 });
      put('bottle', { x: -0.4, y: 9.46, z: ZB + 0.18, s: 2.4 });
      put('bottle-large', { x: 0.1, y: 9.46, z: ZB + 0.18, s: 2.4 });
      put('bottle', { x: 0.5, y: 9.46, z: ZB + 0.18, s: 2.4 });

      // the fixes: moss over the crack, a bucket under the drip
      const m1 = put('hanging_moss', { x: CR[0] - 0.12, y: CR[1] - 0.5, z: CR[2] + 0.05, sx: 2.4, sy: 2.1, sz: 1, cast: false, parent: moss });
      put('hanging_moss', { x: CR[0] + 0.15, y: CR[1] - 0.4, z: CR[2] + 0.07, sx: 2.0, sy: 1.8, sz: 1, cast: false, parent: moss });
      if (m1) procMoss.visible = false;
      if (put('bucket', { s: 2.4, parent: bucket })) procBucket.visible = false;
      return true;
    })
    .catch((e) => {
      console.warn('Kenney kits did not load; keeping the drawn placeholders.', e);
      return false;
    });

  // ---------- Hit areas ----------
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hitBox = (kind, id, x0, x1, y0, y1, z = 0.7) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.2), hitMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    m.userData = { kind, id };
    add(m);
    W.hit.push(m);
  };
  hitBox('floor', 0, -7.5, 7.5, -4, -0.4, -1.0);
  hitBox('floor', 1, -7.5, 7.5, 0, 3.6, -1.0);
  hitBox('floor', 2, -7.0, 7.0, 4, 7.6, -1.0);
  hitBox('floor', 2, 7.0, 26.0, 3.4, 7.2, -2.6);
  hitBox('floor', 3, -4.0, 4.0, 8, 11.6, -1.0);
  hitBox('stove', 'stove', -5.4, -3.8, 4, 6.3);
  hitBox('guest', 'bear', GARDEN.den.x - 1.9, GARDEN.den.x + 1.9, 4, 5.9);
  hitBox('guest', 'hedgehog', GARDEN.hog.x - 0.7, GARDEN.hog.x + 0.25, 4, 5.0);
  hitBox('guest', 'batL', GARDEN.box.x0, GARDEN.box.x0 + 0.7, 8.4, 10.0);
  hitBox('guest', 'batR', GARDEN.box.x0 + 0.7, GARDEN.box.x1, 8.4, 10.0);
  hitBox('crack', 'crack', CR[0] - 0.35, CR[0] + 0.35, CR[1] - 0.5, CR[1] + 0.5, 0.6);
  hitBox('drip', 'drip', GARDEN.hog.x + 0.25, GARDEN.hog.x + 0.8, 4.0, 5.6, 0.5);
  hitBox('visit', 'nine', -6.2, -3.7, -4, -2.6);
  hitBox('visit', 'tortoise', GARDEN.tortoise[0] - 1.1, GARDEN.tortoise[0] + 1.1, 2.4, 3.6, 1.9);
  hitBox('visit', 'frog', GARDEN.frog[0] - 0.8, GARDEN.frog[0] + 0.8, 2.6, 3.8, 1.9);
  hitBox('visit', 'desk', 1.5, 2.6, 4, 5.2);

  // ---------- Particles ----------
  const flakeTex = TX.flake();
  const SN = 1800;
  const snowPos = new Float32Array(SN * 3);
  const snowVel = new Float32Array(SN);
  const blocked = (x, y, z) => Math.abs(x) < 8.3 && y < 13.9 && z > ZW - 0.2;
  const spawnSnow = (i, top) => {
    let x, y, z;
    do {
      x = (Math.random() - 0.5) * 80;
      y = top ? 26 + Math.random() * 5 : 4.3 + Math.random() * 26;
      z = -32 + Math.random() * 38;
    } while (blocked(x, y, z));
    snowPos[i * 3] = x;
    snowPos[i * 3 + 1] = y;
    snowPos[i * 3 + 2] = z;
    snowVel[i] = 0.55 + Math.random() * 0.8;
  };
  for (let i = 0; i < SN; i++) spawnSnow(i, false);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  add(new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.17, color: 0xeef4ff, transparent: true, depthWrite: false, opacity: 0.95 })));

  const EN = 28;
  const emPos = new Float32Array(EN * 3);
  const emLife = new Float32Array(EN);
  const spawnEmber = (i) => {
    emPos[i * 3] = -4.6 + (Math.random() - 0.5) * 0.5;
    emPos[i * 3 + 1] = 4.75 + Math.random() * 0.2;
    emPos[i * 3 + 2] = -0.25 + Math.random() * 0.3;
    emLife[i] = Math.random() * 1.6;
  };
  for (let i = 0; i < EN; i++) spawnEmber(i);
  const emGeo = new THREE.BufferGeometry();
  emGeo.setAttribute('position', new THREE.BufferAttribute(emPos, 3));
  const emMat = new THREE.PointsMaterial({ map: flakeTex, color: new THREE.Color(3, 1.3, 0.4), size: 0.08, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  add(new THREE.Points(emGeo, emMat));

  // dust motes in the warm rooms
  const DN = 120;
  const duPos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) {
    const kok = i % 3 === 0;
    duPos[i * 3] = (Math.random() - 0.5) * 13.6;
    duPos[i * 3 + 1] = kok ? -3.8 + Math.random() * 3.2 : 4.1 + Math.random() * 3.4;
    duPos[i * 3 + 2] = -1.5 + Math.random() * 2.7;
  }
  const duGeo = new THREE.BufferGeometry();
  duGeo.setAttribute('position', new THREE.BufferAttribute(duPos, 3));
  add(new THREE.Points(duGeo, new THREE.PointsMaterial({ map: flakeTex, color: new THREE.Color(1.3, 1.05, 0.7), size: 0.04, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));

  // chimney smoke
  const smokeTex = TX.smoke();
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
    add(sp);
    puffs.push({ sp, life: (i / 14) * 5.5 });
  }

  // ---------- Per-frame ----------
  let fireAcc = 0;
  let damp = 0;
  const NIGHT_FOG = new THREE.Color(0x0d1328), DAWN_FOG = new THREE.Color(0x8c7a88);
  const NIGHT_MOON = new THREE.Color(0xa8bcff), DAWN_SUN = new THREE.Color(0xffc49a);
  const NIGHT_SKY = new THREE.Color(0x5a6ea8), DAWN_SKY = new THREE.Color(0xc9b4c8);

  W.update = (dt, t, s) => {
    decor.update(dt, t, s);
    garden.update(dt, t, s);
    messes.update(dt, t);
    const heat = THREE.MathUtils.clamp(s.temp / 68, 0.12, 1.25);
    fireAcc += dt;
    if (fireAcc > 0.08) {
      fireAcc = 0;
      drawFire(Math.min(1.1, heat));
    }
    stoveL.intensity = 16 * heat * (0.84 + 0.16 * Math.sin(t * 13.1) * Math.sin(t * 7.3 + 1));
    stoveL.color.setHSL(0.06 + 0.02 * Math.min(1, heat), 1, 0.6);
    candleL.intensity = 1.8 * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 5.1));
    flame.scale.y = 1.5 + 0.25 * Math.sin(t * 19);
    jarL.intensity = 3.4 * (0.9 + 0.1 * Math.sin(t * 1.3));
    jarGlow.scale.setScalar(0.95 + 0.08 * Math.sin(t * 1.3));
    mushL.intensity = 4 * (0.85 + 0.15 * Math.sin(t * 0.9));
    kokMushL.intensity = 2.5 * (0.85 + 0.15 * Math.sin(t * 0.7 + 1));
    nightLamp.intensity = 2.2 * (0.95 + 0.05 * Math.sin(t * 3));
    kokFill.intensity = 5;

    crackMat.color.copy(s.leak ? CRACK_ON : CRACK_OFF);
    beam.visible = spot.visible = moonPatch.visible = s.leak;
    beam.material.opacity = 0.13 + 0.04 * Math.sin(t * 1.7);
    if (s.leak) moss.visible = false;

    drops.forEach((d, i) => {
      d.visible = s.drip;
      const p = (t * 0.9 + i / 3) % 1;
      d.position.y = 4.92 - p * p * 0.8;
    });
    if (s.drip) {
      bucket.visible = false;
      damp = Math.min(1, damp + dt * 0.12);
    }
    puddle.visible = damp > 0.04;
    puddle.scale.set(0.3 + damp, 1, 0.3 + damp);
    for (const l of leaves) l.m.color.copy(l.base).lerp(DAMP, damp * 0.85);

    for (let i = 0; i < SN; i++) {
      const j = i * 3;
      snowPos[j + 1] -= snowVel[i] * dt * s.snowRate;
      snowPos[j] += (Math.sin(t * 0.6 + i) * 0.35 + s.wind) * dt;
      if (snowPos[j + 1] < 4.1 || blocked(snowPos[j], snowPos[j + 1], snowPos[j + 2]) || Math.abs(snowPos[j]) > 42) spawnSnow(i, true);
    }
    snowGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < EN; i++) {
      emLife[i] -= dt;
      emPos[i * 3 + 1] += dt * (0.4 + (i % 5) * 0.08) * heat;
      emPos[i * 3] += Math.sin(t * 3 + i) * 0.15 * dt;
      emPos[i * 3 + 2] += dt * 0.25;
      if (emLife[i] <= 0) spawnEmber(i);
    }
    emGeo.attributes.position.needsUpdate = true;
    emMat.opacity = Math.min(1, heat);
    for (let i = 0; i < DN; i++) {
      duPos[i * 3] += Math.sin(t * 0.2 + i * 1.7) * 0.04 * dt;
      duPos[i * 3 + 1] += Math.sin(t * 0.3 + i) * 0.05 * dt;
    }
    duGeo.attributes.position.needsUpdate = true;
    for (const p of puffs) {
      p.life = (p.life + dt * (0.6 + heat * 0.5)) % 5.5;
      const k = p.life / 5.5;
      p.sp.position.set(-6.25 + k * 2.2 + s.wind * k * 3 + Math.sin(t + k * 6) * 0.2, 10.45 + k * 5, -0.9);
      p.sp.scale.setScalar(0.5 + k * 2.4);
      p.sp.material.opacity = Math.sin(k * Math.PI) * 0.55 * Math.min(1, heat + 0.2);
    }

    const d = s.dawn;
    skyU.dawn.value = d;
    skyU.time.value = t;
    starU.fade.value = 1 - d;
    for (const m of ridgeMats) m.color.setScalar(1 + d * 2.2);
    moonMat.opacity = 1 - d;
    halo.material.opacity = 0.4 * (1 - d);
    scene.fog.color.copy(NIGHT_FOG).lerp(DAWN_FOG, d);
    hemi.color.copy(NIGHT_SKY).lerp(DAWN_SKY, d);
    hemi.intensity = 0.75 + d * 0.6;
    moonL.color.copy(NIGHT_MOON).lerp(DAWN_SUN, d);
    moonL.intensity = 1.25 + d * 1.2;
    moonL.position.set(16 + d * 4, 26 - d * 12, -14);
  };
  W.fix = (ev) => {
    if (ev === 'leak') moss.visible = true;
    if (ev === 'drip') {
      bucket.visible = true;
      damp = 0;
    }
  };
  W.reset = () => {
    messes.clear();
    moss.visible = false;
    bucket.visible = false;
    damp = 0;
  };
  return W;
}
