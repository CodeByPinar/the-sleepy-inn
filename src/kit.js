// Kenney Nature Kit (CC0) models: loading, winter recolouring and a snow shader.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = `${import.meta.env.BASE_URL}models/`;

// Kenney's colours are bright summer ones; these turn them into a winter night.
// snow = how much white settles on upward faces (outdoors only).
const OUTDOOR = {
  leafsDark: { color: 0x1f4636, snow: 1 },
  woodBarkDark: { color: 0x4a3324, snow: 0.7 },
  woodBark: { color: 0x6b4a32, snow: 0.9 },
  woodInner: { color: 0xc9a77a, snow: 0.6 },
  grass: { color: 0xe6edf7 },
  dirt: { color: 0x5e5048, snow: 1 },
  stone: { color: 0x7d838e, snow: 1 },
};
const INDOOR = {
  // Furniture Kit
  carpet: { color: 0x8a3a34 },
  carpetDarker: { color: 0x5e2a26 },
  carpetWhite: { color: 0xe9dcc0 },
  fur: { color: 0x9a6a42 },
  lamp: { color: 0xffe2a8, emissive: 0xffb860, emissiveIntensity: 1.4 },
  metal: { color: 0x6a6460 },
  metalDark: { color: 0x2d2a28 },
  plant: { color: 0x4f7a3a },
  glass: { color: 0x9fb8d8 },
  // Nature Kit
  woodBark: { color: 0x7a5233 },
  woodInner: { color: 0xd9b88a },
  woodDark: { color: 0x4a3324 },
  wood: { color: 0x93633c },
  woodBarkDark: { color: 0x5a3d28 },
  grass: { color: 0x4f7a3a },
  _defaultMat: { color: 0xe9dcc8 },
  colorRed: { color: 0xb8443a },
  colorTan: { color: 0xc9a27a },
};
const GLOW = { colorTan: { color: 0x2a6a80, emissive: 0x4fd8ff, emissiveIntensity: 1.8 } };
// Furniture Kit's woods are pale; tint them to the inn's warm wood.
const WOOD_TINT = { wood: 0x9a6a40, woodDark: 0x5e3e26 };
// per-placement overrides, e.g. a patchwork quilt colour for one bed
export const QUILT = { carpet: { color: 0x7a3a4a }, carpetDarker: { color: 0x4f2a3a } };
export const NINE_QUILT = { carpet: { color: 0x3d5a7a }, carpetDarker: { color: 0x2a3e58 } };

function snowify(mat, amt) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowN;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSnowN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowN;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float snowK = smoothstep(0.12, 0.45, vSnowN.y) * ${amt.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.88, 0.96), snowK);`,
      );
  };
  mat.customProgramCacheKey = () => `snow${amt}`;
}

const matCache = new Map();
const WOOD_TINT_T = Object.fromEntries(Object.entries(WOOD_TINT).map(([k, v]) => [k, { color: v }]));
function winterMat(src, style, over, tag) {
  const key = `${style}|${tag || ''}|${src.name}|${src.map ? src.map.uuid : ''}`;
  if (matCache.has(key)) return matCache.get(key);
  const table = style === 'outdoor' ? OUTDOOR : style === 'glow' ? { ...INDOOR, ...GLOW } : { ...INDOOR, ...WOOD_TINT_T };
  const r = (over && over[src.name]) || table[src.name] || {};
  const m = new THREE.MeshStandardMaterial({ color: src.color, map: src.map || null, roughness: 0.95, metalness: 0, flatShading: true });
  if (m.map) {
    m.map.magFilter = THREE.NearestFilter;
    m.map.minFilter = THREE.NearestFilter;
    m.map.generateMipmaps = false;
    m.map.needsUpdate = true;
  }
  if (r.color !== undefined) m.color.setHex(r.color);
  if (r.emissive !== undefined) {
    m.emissive.setHex(r.emissive);
    m.emissiveIntensity = r.emissiveIntensity;
  }
  if (r.snow && style === 'outdoor') snowify(m, r.snow);
  matCache.set(key, m);
  return m;
}

export function loadKit(names) {
  const loader = new GLTFLoader();
  // names are 'folder/model'; a model that fails is skipped, the rest still load
  return Promise.all(
    names.map((n) =>
      loader
        .loadAsync(`${BASE}${n}.glb`)
        .then((g) => [n.split('/').pop(), g.scene])
        .catch(() => null),
    ),
  ).then((list) => new Map(list.filter(Boolean)));
}

// A placed copy: bottom-centred on (x, y, z), scaled by s, recoloured for its place.
export function placer(kit, add) {
  return (name, { x = 0, y = 0, z = 0, s = 1, sx, sy, sz, ry = 0, rx = 0, rz = 0, style = 'indoor', over = null, tag = '', cast = true, center = true, parent = null } = {}) => {
    const src = kit.get(name);
    if (!src) return null;
    const inner = src.clone(true);
    inner.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map((m) => winterMat(m, style, over, tag)) : winterMat(o.material, style, over, tag);
      o.castShadow = cast;
      o.receiveShadow = true;
    });
    if (center) {
      const b = new THREE.Box3().setFromObject(inner);
      inner.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    }
    const g = new THREE.Group();
    g.name = `kit:${name}`;
    g.add(inner);
    g.position.set(x, y, z);
    g.scale.set(sx ?? s, sy ?? s, sz ?? s);
    g.rotation.set(rx, ry, rz);
    if (parent) parent.add(g);
    else add(g);
    return g;
  };
}
