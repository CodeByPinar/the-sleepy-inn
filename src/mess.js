// What a mess looks like in the inn (dust, cobwebs, muddy prints, spilled ash), its click area,
// and a little sparkle when Hazel cleans it away.
import * as THREE from 'three';

function webTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(235,240,255,0.85)';
  g.lineWidth = 1.4;
  const rays = [0.05, 0.3, 0.55, 0.8, 1.05, 1.32, 1.52];
  for (const a of rays) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 170, Math.sin(a) * 170);
    g.stroke();
  }
  g.lineWidth = 1;
  for (let r = 18; r < 125; r += 16) {
    g.beginPath();
    rays.forEach((a, i) => {
      const rr = r + (i % 2) * 3;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.quadraticCurveTo(Math.cos(a - 0.12) * rr * 0.9, Math.sin(a - 0.12) * rr * 0.9, x, y);
    });
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeMessLayer({ add, W, FLOORS }) {
  const live = new Map();
  const poofs = [];
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const dustM = new THREE.MeshStandardMaterial({ color: 0x9a948c, roughness: 1, flatShading: true });
  const fluffM = new THREE.MeshStandardMaterial({ color: 0xc2bcb2, roughness: 1, flatShading: true });
  const webM = new THREE.MeshBasicMaterial({ map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mudM = new THREE.MeshStandardMaterial({ color: 0x3e2a1a, roughness: 0.9, transparent: true, opacity: 0.85, depthWrite: false });
  const snowM = new THREE.MeshStandardMaterial({ color: 0xeef3fb, roughness: 1, flatShading: true });
  const ashM = new THREE.MeshStandardMaterial({ color: 0x6e6a66, roughness: 1, transparent: true, opacity: 0.92, depthWrite: false });
  const sootM = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1, flatShading: true });
  const sparkM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.4), transparent: true, depthWrite: false });
  const flat = (geo, mat, x, y, z, sx = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.set(sx, sz, 1);
    m.renderOrder = 1;
    return m;
  };

  function build(m) {
    const g = new THREE.Group();
    const fy = FLOORS[m.floor].y;
    const R = (k) => (Math.sin(m.x * 12.9898 + k * 78.233) * 43758.5453) % 1;
    const r = (k) => Math.abs(R(k));
    let hx = m.x, hy = fy + 0.45, hw = 1.4, hh = 1.0;
    if (m.kind === 'dust') {
      for (let i = 0; i < 7; i++) {
        const s = 0.09 + r(i) * 0.1;
        const d = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), i % 3 ? dustM : fluffM);
        d.position.set(m.x + (r(i + 9) - 0.5) * 0.7, fy + s * 0.6, 0.45 + (r(i + 20) - 0.5) * 0.6);
        d.scale.y = 0.65;
        g.add(d);
      }
    } else if (m.kind === 'web') {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), webM);
      const right = m.x > 0;
      p.position.set(m.x + (right ? -0.62 : 0.62), m.y - 0.62, -1.15);
      p.scale.x = right ? -1 : 1;
      p.renderOrder = 2;
      g.add(p);
      hx = m.x + (right ? -0.3 : 0.3);
      hy = m.y - 0.55;
      hw = 1.2;
    } else if (m.kind === 'mud') {
      const foot = new THREE.CircleGeometry(0.09, 10);
      for (let i = 0; i < 7; i++) {
        const x = m.x - 1.2 + i * 0.38;
        g.add(flat(foot, mudM, x, fy + 0.012, 0.32 + (i % 2) * 0.28, 1.5, 0.85));
        g.add(flat(foot, mudM, x + 0.12, fy + 0.012, 0.32 + (i % 2) * 0.28, 0.6, 0.6));
      }
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + r(i) * 0.04, 0), i ? mudM : snowM);
        s.position.set(m.x - 0.8 + r(i + 4) * 1.6, fy + 0.03, 0.5 + r(i + 7) * 0.4);
        g.add(s);
      }
      hw = 2.6;
    } else if (m.kind === 'ash') {
      const blob = new THREE.CircleGeometry(1, 12);
      const pos = blob.attributes.position;
      for (let i = 1; i < pos.count; i++) {
        const k = 0.75 + r(i) * 0.4;
        pos.setXY(i, pos.getX(i) * k, pos.getY(i) * k);
      }
      g.add(flat(blob, ashM, m.x, fy + 0.012, 0.45, 0.6, 0.38));
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 + r(i + 3) * 0.04, 0), sootM);
        s.position.set(m.x + (r(i + 11) - 0.5) * 0.9, fy + 0.03, 0.45 + (r(i + 17) - 0.5) * 0.5);
        g.add(s);
      }
    }
    g.traverse((o) => (o.receiveShadow = true));
    add(g);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 0.2), hitMat);
    hit.position.set(hx, hy, 0.85);
    hit.userData = { kind: 'mess', id: m.id, mess: m.kind };
    add(hit);
    W.hit.push(hit);
    return { g, hit, m };
  }

  function drop(id, sparkle) {
    const e = live.get(id);
    if (!e) return;
    e.g.parent?.remove(e.g);
    e.hit.parent?.remove(e.hit);
    const i = W.hit.indexOf(e.hit);
    if (i >= 0) W.hit.splice(i, 1);
    live.delete(id);
    if (!sparkle) return;
    const fy = FLOORS[e.m.floor].y;
    const cy = e.m.kind === 'web' ? e.m.y - 0.5 : fy + 0.3;
    const cx = e.m.kind === 'web' ? e.m.x + (e.m.x > 0 ? -0.5 : 0.5) : e.m.x;
    for (let k = 0; k < 9; k++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), sparkM.clone());
      const a = (k / 9) * Math.PI * 2;
      s.position.set(cx, cy, 0.7);
      add(s);
      poofs.push({ s, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.1 + 0.6, life: 0 });
    }
  }

  return {
    sync(list) {
      const ids = new Set(list.map((m) => m.id));
      for (const id of [...live.keys()]) if (!ids.has(id)) drop(id, true);
      for (const m of list) if (!live.has(m.id)) live.set(m.id, build(m));
    },
    clear() {
      for (const id of [...live.keys()]) drop(id, false);
    },
    update(dt, t) {
      for (const e of live.values()) if (e.m.kind === 'dust') e.g.position.y = Math.sin(t * 2 + e.m.x) * 0.006;
      for (let i = poofs.length - 1; i >= 0; i--) {
        const p = poofs[i];
        p.life += dt;
        p.s.position.x += p.vx * dt;
        p.s.position.y += p.vy * dt;
        p.vy -= dt * 1.5;
        p.s.rotation.z += dt * 6;
        p.s.material.opacity = Math.max(0, 1 - p.life / 0.7);
        if (p.life > 0.7) {
          p.s.parent?.remove(p.s);
          poofs.splice(i, 1);
        }
      }
    },
  };
}
