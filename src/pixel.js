// Pixel-art characters, drawn in code (placeholders until the CC0 sprite pack is chosen),
// and a helper that turns them into lit, shadow-casting sprites in the 3D scene.
import * as THREE from 'three';

export const PX = 0.08; // world units per sprite pixel
const OUT = '#1c130f';

function hash(x, y, s) {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}
const at = (g, x, y) => (y >= 0 && y < g.length && x >= 0 && x < g[0].length ? g[y][x] : null);

export function toCanvas(grid, outline = OUT) {
  const h = grid.length, w = grid[0].length;
  const c = document.createElement('canvas');
  c.width = w + 2;
  c.height = h + 2;
  const ctx = c.getContext('2d');
  if (outline) {
    ctx.fillStyle = outline;
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++) {
        if (at(grid, x, y)) continue;
        if (at(grid, x - 1, y) || at(grid, x + 1, y) || at(grid, x, y - 1) || at(grid, x, y + 1)) ctx.fillRect(x + 1, y + 1, 1, 1);
      }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const col = grid[y][x];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  return c;
}

export const fromRows = (rows, pal) => rows.map((r) => [...r].map((ch) => (ch === '.' ? null : pal[ch])));

// Shapes: {e:[cx,cy,rx,ry]} ellipse, {r:[x0,y0,x1,y1]} rect, {p:[[x,y],...]} pixels.
// c = colour, hi/lo = top/bottom shade, n = [colour, chance] speckle.
export function raster(w, h, shapes, seed = 3) {
  const g = Array.from({ length: h }, () => Array(w).fill(null));
  for (const s of shapes)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const px = x + 0.5, py = y + 0.5;
        let inside = false, t = 0;
        if (s.e) {
          const [cx, cy, rx, ry] = s.e;
          const dx = (px - cx) / rx, dy = (py - cy) / ry;
          inside = dx * dx + dy * dy <= 1;
          t = dy;
        } else if (s.r) {
          const [x0, y0, x1, y1] = s.r;
          inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
        } else if (s.p) inside = s.p.some(([qx, qy]) => qx === x && qy === y);
        if (!inside) continue;
        let col = s.c;
        if (s.hi && t < -0.5) col = s.hi;
        if (s.lo && t > 0.45) col = s.lo;
        if (s.n && hash(x, y, seed) < s.n[1]) col = s.n[0];
        g[y][x] = col;
      }
  return g;
}

// ---------- Hazel (customisable) ----------
export const LOOKS = {
  hair: [['#7a4526', '#55301a'], ['#2b1d16', '#140e0a'], ['#b0502a', '#7e3418'], ['#d9b25a', '#a8823a'], ['#cfc6b8', '#9a9184']],
  scarf: [['#3f8a55', '#2b6340'], ['#b8443a', '#8a2e26'], ['#3d6fa8', '#2a4f7a'], ['#d9a03a', '#a8742a'], ['#7a4a8a', '#583468']],
  skin: [['#fbe0c6', '#e3b898'], ['#f3c9a4', '#d9a07c'], ['#d9a27a', '#b8805a'], ['#a8724c', '#86553a'], ['#6e4a32', '#553623']],
  styles: 3, // 0 short, 1 bun, 2 long braid
};
const HAZEL_BASE = { e: '#2a1a12', p: '#ee9a92' };
// Head: round face, rosy cheeks. Facing right; hair at the back (left).
const HAZEL_HEAD = [
  '....hhhhh.....',
  '..hhhhhhhhh...',
  '.hhhhhhhhhhhh.',
  '.hhhhhhhhhhhh.',
  '.hhhhhsshssss.',
  '.hhhhsesssess.',
  '.hhhhspsssps..',
  '.hHhhsssSss...',
  '.hHhhHSsssS...',
];
// Hair that falls down the back (only with the braid).
const HAIR_BACK = [[9, 2, 'h'], [9, 3, 'H'], [9, 4, 'h'], [10, 2, 'h'], [10, 3, 'H'], [10, 4, 'h'], [11, 2, 'h'], [11, 3, 'h'], [11, 4, 'h'], [12, 3, 'h'], [12, 4, 'h']];
// Thin legs: L = stockings / trousers, k = shoes.
const HAZEL_LEGS = {
  idle: ['......L..L....', '......L..L....', '......kk.kk...'],
  a: ['.....L....L...', '....L......L..', '....kk.....kk.'],
  b: ['.......LL.....', '.......LL.....', '.......kkk....'],
};
// Outfits: body rows 9-18 (g/G = the chosen scarf colour, s = skin), optional hat over the head.
export const OUTFITS = [
  {
    id: 'hanci',
    pal: { c: '#efe2c6', C: '#cbb994', b: '#5d4e86', B: '#43386a', L: '#cbb994', k: '#4a3324' },
    body: [
      '.....ggggGgg..',
      '.....cGgcccc..',
      '.....cGgccCc..',
      '.....cCccc.c..',
      '.....cCccC.s..',
      '.....bbbbb....',
      '....bbbbbbb...',
      '....bBbbbBb...',
      '...bbbbbbbbb..',
      '...cBcBcBcBc..',
    ],
  },
  {
    id: 'gecelik',
    pal: { a: '#a9c6e8', A: '#86a6cf', w: '#f6f1e6', L: 'skin', k: '#e58aa0' },
    hat: {
      extra: ['.w............', '.waaa.........', '...aaaAa......'],
      over: ['....aAaaaaa...', '..aaAaaaaaAa..', '.wwwwwwwwwwww.'],
    },
    body: [
      '.....wwwwww...',
      '.....aaawaaa..',
      '.....aAaaaAa..',
      '.....awaaa.a..',
      '.....aaaAa.s..',
      '.....aaawa....',
      '....aaaaaaA...',
      '....awaaaaa...',
      '...aaaaAawaa..',
      '...wwwwwwwww..',
    ],
  },
  {
    id: 'kislik',
    pal: { a: '#b8443a', A: '#8a2e26', w: '#f2efe8', L: '#3a2a24', k: '#3a2414' },
    hat: {
      extra: ['......w.......'],
      over: ['....gGgGg.....', '..gGgGgGgGg...', '.wwwwwwwwwwww.'],
    },
    body: [
      '.....ggggGgg..',
      '.....aGgaaaa..',
      '.....aGgaaAa..',
      '.....aAaaa.a..',
      '.....aAaaA.g..',
      '.....kkkkk....',
      '....aaaaaaa...',
      '....aAaaaAa...',
      '...aaaaaaaaa..',
      '...wwwwwwwww..',
    ],
  },
  {
    id: 'onluk',
    pal: { a: '#c77d8a', A: '#9c5a68', w: '#f4efe2', L: '#efe2c6', k: '#4a3324' },
    body: [
      '.....ggggGgg..',
      '.....aGgaaaa..',
      '.....wwwwwAa..',
      '.....wwwww.a..',
      '.....wwwww.s..',
      '.....AwwwA....',
      '....awwwwwa...',
      '....awwwwwa...',
      '...aawwwwwaa..',
      '...AAAAAAAAA..',
    ],
  },
  {
    id: 'tulum',
    pal: { a: '#3d6fa8', A: '#2a4f7a', c: '#efe2c6', C: '#c8503c', y: '#e6c060', L: '#3d6fa8', k: '#4a3324' },
    body: [
      '.....ggggGgg..',
      '.....cGgcccc..',
      '.....aGgaaCC..',
      '.....ayaya.c..',
      '.....aaaaa.s..',
      '.....aaaaa....',
      '.....aaAaa....',
      '.....aaAaa....',
      '.....aa..aa...',
      '.....AA..AA...',
    ],
  },
  {
    id: 'ruya',
    pal: { n: '#2e3a6e', N: '#222a52', y: '#e6c060', L: '#2e3a6e', k: '#2a2238' },
    hat: {
      extra: ['.......y......', '......nn......', '.....nNyn.....', '....nnnnNn....'],
      over: ['...nnnynnnn...', 'yNNNNNNNNNNNNy'],
    },
    body: [
      '.....nnnnnnn..',
      '.....nynnnnn..',
      '.....nnnNnyn..',
      '.....Nnnyn.n..',
      '.....nnnnN.s..',
      '....nnnynnn...',
      '....nNnnnyn...',
      '...nnnnnNnnn..',
      '...nynnnnnyn..',
      '...yyyyyyyyy..',
    ],
  },
];
LOOKS.outfits = OUTFITS.length;

const setAt = (rows, y, x, ch) => {
  const r = [...rows[y]];
  r[x] = ch;
  rows[y] = r.join('');
};
function composeRows(style, O, legs) {
  const head = HAZEL_HEAD.map((r) => r);
  if (O.hat) O.hat.over.forEach((r, i) => (head[i] = r));
  const body = O.body.map((r) => r);
  const rows = [...head, ...body];
  if (style === 1) {
    // bun: hair pulled up off the neck
    rows[8] = rows[8].replace(/^([.hH]{0,5})/, (m) => m.replace(/[hH]/g, '.'));
  } else if (style === 2) {
    // long hair with a braid down the back
    for (const [y, x, ch] of HAIR_BACK) if (rows[y][x] === '.') setAt(rows, y, x, ch);
    for (let y = 13; y <= 16; y++) setAt(rows, y, 3, y % 2 ? 'H' : 'h');
  }
  const top = O.hat ? O.hat.extra : style === 1 ? ['......hH......', '.....hhhH.....'] : [];
  return [...top, ...rows, ...legs];
}
export function hazelFrames(look = {}) {
  const L = { hair: 0, style: 0, scarf: 0, skin: 1, outfit: 0, ...look };
  const [h, H] = LOOKS.hair[L.hair % LOOKS.hair.length];
  const [g, G] = LOOKS.scarf[L.scarf % LOOKS.scarf.length];
  const [s, S] = LOOKS.skin[L.skin % LOOKS.skin.length];
  const O = OUTFITS[(L.outfit ?? 0) % OUTFITS.length];
  const pal = { ...HAZEL_BASE, ...O.pal, h, H, g, G, s, S };
  if (pal.L === 'skin') pal.L = s;
  return ['idle', 'a', 'b'].map((k) => toCanvas(fromRows(composeRows(L.style % LOOKS.styles, O, HAZEL_LEGS[k]), pal)));
}

// ---------- Nine, asleep on her pillow (lying down, facing up-left) ----------
const nine = (breath) =>
  toCanvas(
    raster(16, 9, [
      { e: [8.5, 5.6, 7.4, 3.2], c: '#efe6d6', lo: '#d6cbb6' },
      { e: [6.5, 4.8 - breath * 0.2, 3.3, 3], c: '#f0c8a6', lo: '#d9a782' },
      { e: [9.6, 3.6, 2.6, 2.6], c: '#cfc9c0', hi: '#e6e1d8', lo: '#a8a196' },
      { p: [[4, 5], [5, 5], [7, 5], [8, 5]], c: '#7a5644' },
      { p: [[6, 7]], c: '#c9867a' },
      { e: [12.4, 2.2, 2.4, 1.8], c: '#7a3a4a', hi: '#94485a' },
      { p: [[15, 1], [15, 2]], c: '#efe2c6' },
    ]),
  );
export const nineFrames = () => [nine(0), nine(1)];

// ---------- Sabır Dede, the tortoise ----------
const tortoise = (b) =>
  toCanvas(
    raster(20, 11, [
      { e: [11, 6.2 - b * 0.25, 7.6, 5 + b * 0.25], c: '#6b6a3a', hi: '#8a8648', lo: '#4f4e2a', n: ['#3f3e22', 0.2] },
      { e: [11, 9.6, 8.2, 1.4], c: '#8a7a52' },
      { e: [3, 8.6, 2.6, 1.9], c: '#a8a070', lo: '#8a8258' },
      { p: [[1, 8], [2, 8]], c: '#2a2416' },
      { e: [6, 10.3, 1.4, 0.7], c: '#8a8258' },
      { e: [16, 10.3, 1.4, 0.7], c: '#8a8258' },
      { p: [[9, 3], [13, 3], [11, 5], [8, 6], [14, 6]], c: '#9a9658' },
    ]),
  );
export const tortoiseFrames = () => [tortoise(0), tortoise(1)];

// ---------- Vırak Efendi, the frog, in a nightcap ----------
const frog = (b) =>
  toCanvas(
    raster(13, 11, [
      { e: [6.5, 7.6 - b * 0.2, 5.4, 3.3 + b * 0.2], c: '#5f9a48', hi: '#79b65a', lo: '#4a7a38' },
      { e: [6.5, 8.6, 3.4, 1.8], c: '#c9d98a' },
      { e: [3.8, 4.6, 1.7, 1.5], c: '#5f9a48', hi: '#79b65a' },
      { e: [9.2, 4.6, 1.7, 1.5], c: '#5f9a48', hi: '#79b65a' },
      { p: [[3, 5], [4, 5], [8, 5], [9, 5]], c: '#22301a' },
      { p: [[5, 7], [6, 7], [7, 7]], c: '#3a5a2a' },
      { e: [6.5, 2.2, 2.6, 1.6], c: '#3d6fa8', hi: '#5a8ac0' },
      { p: [[9, 1], [10, 0]], c: '#3d6fa8' },
      { p: [[11, 0]], c: '#efe2c6' },
    ]),
  );
export const frogFrames = () => [frog(0), frog(1)];

// ---------- Fındık (dormouse on Hazel's shoulder) ----------
export const findikCanvas = () =>
  toCanvas(
    raster(9, 7, [
      { e: [2, 3.2, 1.6, 2.7], c: '#a8743f', hi: '#c48a4c' },
      { e: [5, 4.3, 3, 2.4], c: '#cf9152', hi: '#e3b27a', lo: '#b07738' },
      { e: [6, 5.1, 1.8, 1.1], c: '#f1d6ae' },
      { e: [5.7, 1.7, 1, 1.1], c: '#cf9152' },
      { p: [[7, 3]], c: '#1a0f0a' },
      { p: [[8, 4]], c: '#e58a8a' },
    ]),
  );

// ---------- Guests ----------
const bear = (breath) => {
  const r = breath ? 0.6 : 0;
  return toCanvas(
    raster(26, 14, [
      { e: [16, 8.2 - r / 2, 9.5, 5.2 + r / 2], c: '#6e4b2f', hi: '#87603e', lo: '#563921' },
      { e: [16, 10.4, 6.5, 2.6], c: '#8d6a48' },
      { e: [22.5, 11.6, 2.2, 1.6], c: '#563921' },
      { e: [10, 11.8, 2, 1.4], c: '#563921' },
      { e: [6, 8.4, 4.4, 3.9], c: '#6e4b2f', hi: '#87603e', lo: '#563921' },
      { e: [6.4, 4.6, 1.4, 1.3], c: '#563921' },
      { e: [2.6, 9.6, 2.2, 1.6], c: '#c9a27a' },
      { p: [[1, 9], [1, 10]], c: '#1e1410' },
      { p: [[5, 8], [6, 8], [7, 8]], c: '#2a1a10' },
      ...(breath ? [{ p: [[2, 11], [3, 11]], c: '#3a2016' }] : []),
    ]),
  );
};
export const bearFrames = () => [bear(false), bear(true)];

const hedgehog = (b) =>
  toCanvas(
    raster(15, 10, [
      { e: [8.5, 5.4 - b * 0.3, 6, 4.3 + b * 0.3], c: '#6a5240', hi: '#8a6e55', lo: '#4d3a2c', n: ['#3a2a1e', 0.28] },
      { e: [3.2, 6.8, 2.6, 2.2], c: '#e3c69c', lo: '#c9a77a' },
      { p: [[0, 7], [1, 7]], c: '#2a1a12' },
      { p: [[3, 6], [4, 6]], c: '#2a1a12' },
      { e: [4.5, 9.2, 1.2, 0.8], c: '#c9a77a' },
    ]),
  );
export const hedgehogFrames = () => [hedgehog(0), hedgehog(1)];

const BAT_TINTS = {
  L: { wing: '#4a3d52', wingHi: '#5e4f68', body: '#6b5a72', bodyHi: '#82708a' },
  R: { wing: '#3f4458', wingHi: '#535a72', body: '#5f6680', bodyHi: '#767e9a' },
};
const bat = (open, tint) =>
  toCanvas(
    raster(9, 11, [
      { p: [[4, 0], [4, 1]], c: '#2a2026' },
      { e: [4.5, 5.2, open ? 4.2 : 2.8, open ? 3.2 : 3.6], c: tint.wing, hi: tint.wingHi },
      { e: [4.5, 5, 2.1, 3], c: tint.body, hi: tint.bodyHi },
      { e: [4.5, 8.6, 1.7, 1.4], c: tint.body },
      { p: [[3, 10], [6, 10]], c: tint.body },
      { p: [[4, 8], [5, 8]], c: '#1a1016' },
    ]),
  );
export const batFrames = (k) => [bat(false, BAT_TINTS[k]), bat(true, BAT_TINTS[k])];

// ---------- Sprite in the 3D scene ----------
// A 1px light rim around a sprite's silhouette (outside its dark outline), so a character reads on any background.
export function haloCanvas(cv, color) {
  const w = cv.width, h = cv.height;
  const d = cv.getContext('2d').getImageData(0, 0, w, h).data;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128;
  const c = document.createElement('canvas');
  c.width = w + 2;
  c.height = h + 2;
  const g = c.getContext('2d');
  g.fillStyle = color;
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      if (op(x, y)) continue;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (op(x + i, y + j)) n++;
      if (n) g.fillRect(x + 1, y + 1, 1, 1);
    }
  return c;
}

const pixTex = (cv) => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
};

export function makeSprite(canvases, { anchor = 'bottom', glow = 0.22, halo = null } = {}) {
  const texs = canvases.map((cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  });
  const w = canvases[0].width * PX, h = canvases[0].height * PX;
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, anchor === 'top' ? -h / 2 : h / 2, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: texs[0], emissive: 0xffffff, emissiveMap: texs[0], emissiveIntensity: glow,
    alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texs[0], alphaTest: 0.5 });
  mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: texs[0], alphaTest: 0.5 });
  let haloMat = null, haloTexs = null;
  if (halo) {
    haloTexs = canvases.map((cv) => pixTex(haloCanvas(cv, halo.color)));
    const hg = new THREE.PlaneGeometry(w + 2 * PX, h + 2 * PX);
    hg.translate(0, anchor === 'top' ? -h / 2 : h / 2, 0);
    haloMat = new THREE.MeshBasicMaterial({ map: haloTexs[0], transparent: true, opacity: halo.opacity ?? 0.6, depthWrite: false, side: THREE.DoubleSide });
    const hm = new THREE.Mesh(hg, haloMat);
    hm.position.z = -0.004;
    hm.renderOrder = 1;
    mesh.add(hm);
  }
  let cur = 0;
  return {
    mesh, w, h, haloMat,
    setFrame(i) {
      i = ((i % texs.length) + texs.length) % texs.length;
      if (i === cur) return;
      cur = i;
      if (haloMat) haloMat.map = haloTexs[i];
      mat.map = mat.emissiveMap = texs[i];
      mesh.customDepthMaterial.map = texs[i];
      mesh.customDistanceMaterial.map = texs[i];
    },
  };
}

// ---------- Nine's portrait on the hearth wall ----------
export const ninePortraitCanvas = () =>
  toCanvas(
    raster(12, 14, [
      { r: [0, 0, 11, 13], c: '#3d5a6a' },
      { e: [6, 10.5, 5.5, 4.5], c: '#7a3a4a', hi: '#94485a' },
      { e: [6, 6.2, 3.4, 3.8], c: '#f0c8a6', lo: '#d9a782' },
      { e: [6, 3, 4, 2.4], c: '#cfc9c0', hi: '#e6e1d8' },
      { e: [6, 1.2, 1.8, 1.2], c: '#cfc9c0' },
      { p: [[4, 6], [8, 6]], c: '#2a1a12' },
      { p: [[5, 8], [6, 8], [7, 8]], c: '#a8584a' },
      { p: [[3, 7], [9, 7]], c: '#e8a088' },
    ]),
    '#2a1a0e',
  );
