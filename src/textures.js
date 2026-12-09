// Procedural pixel textures (placeholder art until the CC0 packs are chosen).
import * as THREE from 'three';

let seed = 1234567;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const ri = (n) => Math.floor(rnd() * n);
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

function make(w, h, draw, { pixel = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (pixel) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const planks = () =>
  make(32, 32, (x, w) => {
    for (let i = 0; i < 4; i++) {
      const v = (rnd() - 0.5) * 26;
      x.fillStyle = rgb(122 + v, 80 + v * 0.8, 48 + v * 0.6);
      x.fillRect(0, i * 8, w, 8);
      x.fillStyle = 'rgba(255,220,170,0.12)';
      x.fillRect(0, i * 8, w, 1);
      x.fillStyle = 'rgba(48,27,14,0.95)';
      x.fillRect(0, i * 8 + 7, w, 1);
      x.fillRect(ri(w), i * 8, 1, 7);
      for (let k = 0; k < 5; k++) {
        x.fillStyle = 'rgba(70,42,22,0.35)';
        x.fillRect(ri(w), i * 8 + 1 + ri(5), 2 + ri(5), 1);
      }
      if (rnd() < 0.5) {
        x.fillStyle = 'rgba(60,34,18,0.8)';
        x.fillRect(ri(w - 2), i * 8 + 2 + ri(3), 2, 2);
      }
    }
  });

export const earth = () =>
  make(32, 32, (x, w, h) => {
    x.fillStyle = '#4a3326';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 140; k++) {
      const v = rnd();
      x.fillStyle = v < 0.5 ? '#3d2a1f' : v < 0.82 ? '#57402f' : '#6a5240';
      x.fillRect(ri(w), ri(h), 1 + ri(2), 1);
    }
    for (let k = 0; k < 5; k++) {
      const px = ri(w - 2), py = ri(h - 2);
      x.fillStyle = '#7d6d5c';
      x.fillRect(px, py, 2, 2);
      x.fillStyle = '#5d4f42';
      x.fillRect(px, py + 1, 2, 1);
    }
  });

export const roots = () =>
  make(32, 32, (x, w, h) => {
    x.fillStyle = '#433024';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 120; k++) {
      x.fillStyle = rnd() < 0.6 ? '#382719' : '#54402f';
      x.fillRect(ri(w), ri(h), 1 + ri(2), 1);
    }
    for (let r = 0; r < 3; r++) {
      let px = ri(w), py = 0;
      x.fillStyle = '#6b4a30';
      while (py < h) {
        x.fillRect(px, py, 2, 1);
        px += ri(3) - 1;
        py += 1;
      }
    }
  });

const barkBase = (dark) => (x, w, h) => {
  x.fillStyle = dark ? '#3d2a1d' : '#5a3f2c';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i++) {
    const v = (rnd() - 0.5) * 20;
    const b = dark ? 0.68 : 1;
    x.fillStyle = rgb((90 + v) * b, (63 + v * 0.8) * b, (44 + v * 0.6) * b);
    x.fillRect(i, 0, 1, h);
  }
  for (let k = 0; k < 16; k++) {
    x.fillStyle = dark ? '#24170f' : '#3a271b';
    x.fillRect(ri(w), ri(h), 1, 3 + ri(7));
  }
  for (let k = 0; k < 6; k++) {
    x.fillStyle = dark ? 'rgba(120,90,60,0.25)' : 'rgba(150,115,80,0.35)';
    x.fillRect(ri(w), ri(h), 1, 2 + ri(4));
  }
};
export const bark = () => make(32, 32, barkBase(false));
export const barkDark = () => make(32, 32, barkBase(true));

export const snow = () =>
  make(32, 32, (x, w, h) => {
    x.fillStyle = '#e6edf7';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k++) {
      x.fillStyle = rnd() < 0.6 ? '#cfdaec' : '#ffffff';
      x.fillRect(ri(w), ri(h), 1, 1);
    }
  });

export const straw = () =>
  make(32, 16, (x, w, h) => {
    x.fillStyle = '#b8913f';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) {
      x.fillStyle = rnd() < 0.5 ? '#d9b45a' : '#8f6d2c';
      x.fillRect(ri(w), ri(h), 2 + ri(5), 1);
    }
  });

export const packed = () =>
  make(32, 32, (x, w, h) => {
    x.fillStyle = '#5d4433';
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) {
      x.fillStyle = rnd() < 0.5 ? '#6c5140' : '#4e382a';
      x.fillRect(ri(w), ri(h), 1 + ri(3), 1);
    }
    for (let k = 0; k < 10; k++) {
      x.fillStyle = '#a98a4a';
      x.fillRect(ri(w), ri(h), 3, 1);
    }
  });

export const rug = () =>
  make(32, 16, (x, w, h) => {
    const cols = ['#7e2f2a', '#a8452f', '#d49a3a', '#7e2f2a', '#3f5d6b', '#7e2f2a'];
    for (let y = 0; y < h; y++) {
      x.fillStyle = cols[Math.floor(y / 3) % cols.length];
      x.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < w; i += 4) {
      x.fillStyle = '#e8d7a8';
      x.fillRect(i, 7, 2, 2);
    }
  });

export const flake = () =>
  make(
    16,
    16,
    (x) => {
      const g = x.createRadialGradient(8, 8, 0, 8, 8, 8);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 16, 16);
    },
    { pixel: false },
  );

export const glow = () =>
  make(
    64,
    64,
    (x) => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    },
    { pixel: false },
  );

export const crack = () =>
  make(8, 24, (x) => {
    let px = 4;
    for (let y = 0; y < 24; y++) {
      const wdt = y < 3 || y > 20 ? 1 : 2;
      x.fillStyle = '#fff';
      x.fillRect(px, y, wdt, 1);
      if (y % 3 === 0) px = Math.max(1, Math.min(5, px + (rnd() < 0.5 ? -1 : 1)));
    }
  });

export const moss = () =>
  make(14, 12, (x) => {
    for (let y = 0; y < 12; y++)
      for (let i = 0; i < 14; i++) {
        const dx = (i - 6.5) / 6.5, dy = (y - 5.5) / 5.5;
        if (dx * dx + dy * dy > 1 - rnd() * 0.25) continue;
        x.fillStyle = rnd() < 0.3 ? '#8fb35a' : rnd() < 0.5 ? '#4f7a3a' : '#6b9446';
        x.fillRect(i, y, 1, 1);
      }
  });

export const stone = () =>
  make(32, 32, (x, w, h) => {
    x.fillStyle = '#4a4a52';
    x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++) {
        const off = r % 2 ? 5 : 0;
        const v = (rnd() - 0.5) * 24;
        x.fillStyle = rgb(108 + v, 106 + v, 112 + v);
        x.fillRect(((c * 11 + off) % w) + 1, r * 8 + 1, 9, 6);
        x.fillStyle = 'rgba(255,255,255,0.12)';
        x.fillRect(((c * 11 + off) % w) + 1, r * 8 + 1, 9, 1);
      }
  });

export const smoke = () =>
  make(
    32,
    32,
    (x) => {
      const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(210,215,230,0.55)');
      g.addColorStop(0.6, 'rgba(180,186,205,0.22)');
      g.addColorStop(1, 'rgba(160,166,185,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 32, 32);
    },
    { pixel: false },
  );

// A 32px pixel moon: lit disc, soft terminator on the lower right, a few craters.
export const moon = () =>
  make(32, 32, (x, w, h) => {
    const r = 15.5, cx = 16, cy = 16;
    const craters = [[11, 10, 3.2], [19, 8, 1.8], [20, 17, 4], [10, 20, 2.2], [15, 25, 1.6], [24, 11, 1.4], [7, 14, 1.3]];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const dx = i + 0.5 - cx, dy = j + 0.5 - cy;
        if (dx * dx + dy * dy > r * r) continue;
        let v = 236 - ((dx + dy) / r) * 26;
        for (const [qx, qy, qr] of craters) {
          const d = Math.hypot(i + 0.5 - qx, j + 0.5 - qy);
          if (d < qr) v -= d < qr - 0.9 ? 30 : -8;
        }
        if (Math.hypot(dx, dy) > r - 1.2) v -= 22;
        x.fillStyle = rgb(v, v * 0.98, v * 0.9);
        x.fillRect(i, j, 1, 1);
      }
  });

// Ocak wallpaper: deep pine green, a gold lattice of little diamonds, faint stripes.
export const wallpaper = () =>
  make(32, 32, (x, w, h) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const v = (rnd() - 0.5) * 6;
        const stripe = i % 16 === 0 ? -10 : i % 16 === 8 ? 4 : 0;
        x.fillStyle = rgb(44 + v + stripe, 74 + v + stripe, 60 + v + stripe);
        x.fillRect(i, j, 1, 1);
      }
    const motif = (cx, cy) => {
      x.fillStyle = '#b8924e';
      for (const [dx, dy] of [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]]) x.fillRect(cx + dx, cy + dy, 1, 1);
      x.fillStyle = '#e6d3a0';
      x.fillRect(cx, cy, 1, 1);
      x.fillStyle = 'rgba(184,146,78,0.55)';
      x.fillRect(cx, cy - 5, 1, 1);
      x.fillRect(cx, cy + 5, 1, 1);
    };
    motif(8, 8);
    motif(24, 24);
  });

// Lower wall panelling: vertical walnut boards with a bevel.
export const wainscot = () =>
  make(32, 32, (x, w, h) => {
    for (let b = 0; b < 4; b++) {
      const v = (rnd() - 0.5) * 18;
      x.fillStyle = rgb(92 + v, 58 + v * 0.8, 34 + v * 0.6);
      x.fillRect(b * 8, 0, 8, h);
      x.fillStyle = 'rgba(255,210,160,0.13)';
      x.fillRect(b * 8 + 1, 0, 1, h);
      x.fillStyle = 'rgba(30,16,8,0.9)';
      x.fillRect(b * 8 + 7, 0, 1, h);
      for (let k = 0; k < 4; k++) {
        x.fillStyle = 'rgba(50,28,14,0.4)';
        x.fillRect(b * 8 + 2 + ri(4), ri(h), 1, 3 + ri(6));
      }
    }
  });

// Roof shingles: overlapping rows of rounded slate-red tiles.
export const shingles = () =>
  make(32, 32, (x, w, h) => {
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 4 : 0;
      for (let c = -1; c < 4; c++) {
        const v = (rnd() - 0.5) * 22;
        const x0 = c * 8 + off;
        x.fillStyle = rgb(122 + v, 52 + v * 0.5, 44 + v * 0.4);
        x.fillRect(x0, row * 8, 8, 8);
        x.fillStyle = 'rgba(255,190,160,0.14)';
        x.fillRect(x0 + 1, row * 8, 6, 1);
        x.fillStyle = 'rgba(40,14,12,0.85)';
        x.fillRect(x0, row * 8 + 7, 8, 1);
        x.fillRect(x0 + 7, row * 8, 1, 7);
        x.fillStyle = 'rgba(40,14,12,0.4)';
        x.fillRect(x0 + 1, row * 8 + 6, 6, 1);
      }
    }
  });

// The inn's hanging sign: carved frame, painted panel, gold letters (drawn small, shown pixel-crisp).
export const innSign = () =>
  make(
    120,
    68,
    (x, w, h) => {
      x.fillStyle = '#3e2615';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#6b4428';
      x.fillRect(2, 2, w - 4, h - 4);
      x.fillStyle = '#2f4f3b';
      x.fillRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#1b3125';
      x.fillRect(6, h - 9, w - 12, 3);
      x.strokeStyle = '#d6a64a';
      x.lineWidth = 1;
      x.strokeRect(8.5, 8.5, w - 17, h - 17);
      x.fillStyle = '#d6a64a';
      for (const [cx, cy] of [[11, 11], [w - 12, 11], [11, h - 12], [w - 12, h - 12]]) x.fillRect(cx, cy, 2, 2);
      // little crescent moon
      x.fillStyle = '#f2d58a';
      x.beginPath();
      x.arc(w / 2, 19, 5, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#2f4f3b';
      x.beginPath();
      x.arc(w / 2 + 2.5, 17.5, 4.4, 0, Math.PI * 2);
      x.fill();
      x.textAlign = 'center';
      x.fillStyle = '#d6a64a';
      x.font = 'italic bold 8px Georgia, serif';
      x.fillText('THE', w / 2, 34);
      x.font = 'bold 15px Georgia, serif';
      x.fillStyle = '#1a1008';
      x.fillText('Sleepy Inn', w / 2, 51);
      x.fillStyle = '#f8e8c6';
      x.fillText('Sleepy Inn', w / 2, 50);
    },
    { pixel: true },
  );
