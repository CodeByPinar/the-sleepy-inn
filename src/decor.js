// The inn's dressing: gable roof, hanging sign and door lantern, wallpaper and panelling,
// trim beams on the cut-away edges, curtains, and strings of twinkling lights.
import * as THREE from 'three';
import * as TX from './textures.js';

export function buildDecor({ add, box, mesh, light, M, std, ZB, ZF, ZW }) {
  const tex = (t, rx, ry) => {
    t.repeat.set(rx, ry);
    return t;
  };

  // ---------- Ocak: panelling, wallpaper, stone behind the stove, curtains ----------
  const wallM = std(TX.wallpaper());
  const wainM = std(TX.wainscot());
  box(-7.0, 7.0, 5.17, 7.3, ZB, ZB + 0.006, wallM, false);
  box(-7.0, 7.0, 4.0, 5.17, ZB, ZB + 0.03, wainM, false);
  box(-7.0, 7.0, 5.12, 5.24, ZB, ZB + 0.08, M.woodLight, false); // chair rail
  box(-7.0, 7.0, 7.18, 7.3, ZB, ZB + 0.07, M.woodLight, false); // picture rail
  box(-4.45, -2.55, 4.0, 7.3, ZB, ZB + 0.05, M.stone, false); // hearth stones
  box(-4.6, -2.4, 6.95, 7.08, ZB, ZB + 0.22, M.wood, false); // mantel shelf
  const curtM = std(null, 0x8c2f36, { roughness: 1 });
  const curtD = std(null, 0x6a2128, { roughness: 1 });
  box(-2.75, -1.0, 6.86, 6.9, ZB + 0.02, ZB + 0.12, M.iron, false); // rod
  for (const [x0, x1] of [[-2.68, -2.34], [-1.26, -0.92]]) {
    box(x0, x1, 5.3, 6.84, ZB + 0.06, ZB + 0.12, curtM, false);
    for (let k = 0; k < 3; k++) box(x0 + 0.05 + k * 0.11, x0 + 0.08 + k * 0.11, 5.3, 6.84, ZB + 0.12, ZB + 0.13, curtD, false); // folds
  }
  box(-2.55, -1.05, 5.25, 5.31, ZB, ZB + 0.2, M.woodLight, false); // sill

  // ---------- trim beams on the cut, so floors read as a dollhouse, not black slabs ----------
  const trimM = std(null, 0x8a5a34, { emissive: 0x3a2210, emissiveIntensity: 0.55, roughness: 0.85 });
  const trimD = std(null, 0x5e3a20, { emissive: 0x24140a, emissiveIntensity: 0.5, roughness: 0.9 });
  const beam = (x0, x1, y0, y1) => {
    box(x0, x1, y0, y1, ZF - 0.02, ZF + 0.09, trimM);
    box(x0, x1, y0, y0 + 0.05, ZF + 0.09, ZF + 0.11, trimD, false);
  };
  beam(-7.6, 7.6, -0.44, 0.03);
  beam(-7.95, 7.95, 3.56, 4.04);
  beam(-7.95, 7.95, 7.56, 8.04);
  // pegs along the beams
  const pegM = std(null, 0x3a2414);
  for (const y of [-0.2, 3.8, 7.8]) for (let x = -7.2; x <= 7.2; x += 1.8) mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), pegM, x, y, ZF + 0.12, { cast: false }).rotation.x = Math.PI / 2;

  // ---------- gable roof over the trunk, with an attic window ----------
  const shape = new THREE.Shape();
  shape.moveTo(-5.55, 0);
  shape.lineTo(5.55, 0);
  shape.lineTo(0, 1.75);
  shape.closePath();
  const depth = ZF + 0.3 - (ZW - 0.2);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  const gableM = std(tex(TX.planks(), 0.5, 0.5));
  const shingleM = std(tex(TX.shingles(), 0.5, 0.5), 0xffffff, { roughness: 0.8 });
  const roof = mesh(roofGeo, [gableM, shingleM], 0, 12.2, ZW - 0.2);
  roof.castShadow = true;
  const ang = Math.atan2(1.75, 5.55), len = Math.hypot(5.55, 1.75);
  for (const sgn of [1, -1]) {
    const s = mesh(new THREE.BoxGeometry(len + 0.25, 0.2, depth + 0.16), M.snow, sgn * (2.775 + 0.06 * Math.sin(ang)), 12.2 + 0.875 + 0.1 * Math.cos(ang), (ZW - 0.2 + ZF + 0.3) / 2);
    s.rotation.z = -sgn * ang;
  }
  box(-0.3, 0.3, 13.85, 14.05, ZW - 0.25, ZF + 0.38, M.snow); // ridge snow
  // eave board and attic window
  box(-5.6, 5.6, 12.12, 12.26, ZF + 0.28, ZF + 0.36, M.wood);
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.0, 0.45) });
  mesh(new THREE.CircleGeometry(0.3, 20), glowM, 0, 12.78, ZF + 0.31, { cast: false, receive: false });
  mesh(new THREE.RingGeometry(0.3, 0.4, 20), M.wood, 0, 12.78, ZF + 0.32, { cast: false });
  box(-0.02, 0.02, 12.48, 13.08, ZF + 0.3, ZF + 0.34, M.wood, false);
  box(-0.3, 0.3, 12.76, 12.8, ZF + 0.3, ZF + 0.34, M.wood, false);
  light(0xffb860, 1.6, 5, 0, 12.7, ZF + 1.2);

  // ---------- the hanging inn sign and a lantern by the door ----------
  const sign = new THREE.Group();
  sign.position.set(9.2, 7.3, 0.7);
  add(sign);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.07), M.iron);
  bar.position.set(-0.05, 0, 0);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.05), M.iron);
  brace.position.set(-0.6, -0.3, 0);
  brace.rotation.z = 0.6;
  add(bar);
  bar.position.add(sign.position);
  add(brace);
  brace.position.add(sign.position);
  const swing = new THREE.Group();
  sign.add(swing);
  const signTex = TX.innSign();
  signTex.wrapS = signTex.wrapT = THREE.ClampToEdgeWrapping;
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.19, 0.08), [M.wood, M.wood, M.wood, M.wood, std(signTex), std(signTex)]);
  board.position.y = -0.88;
  board.castShadow = true;
  swing.add(board);
  for (const cx of [-0.85, 0.85]) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), M.iron);
    ch.position.set(cx, -0.14, 0);
    swing.add(ch);
  }
  const signSnow = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.09, 0.14), M.snow);
  signSnow.position.y = -0.24;
  swing.add(signSnow);
  // lantern on a bracket
  box(7.9, 8.35, 6.15, 6.2, 0.95, 1.0, M.iron);
  mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), M.iron, 8.3, 6.05, 0.97);
  mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.6) }), 8.3, 5.9, 0.97, { cast: false, receive: false });
  mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), M.iron, 8.3, 5.77, 0.97);
  light(0xffb868, 3.2, 7, 8.6, 5.9, 1.6);

  // ---------- strings of fairy lights ----------
  const PAL = [
    [1.7, 1.25, 0.65], [1.7, 1.25, 0.65], [1.6, 0.85, 0.35], [1.4, 0.4, 0.38], [0.55, 1.2, 0.6], [0.55, 0.8, 1.6], [1.7, 1.25, 0.65],
  ].map((c) => new THREE.Color(...c));
  const bulbs = [];
  const wires = [];
  const string = (pts, sag, z, every = 0.32) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, y0] = pts[s], [x1, y1] = pts[s + 1];
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / every));
      const line = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - sag * 4 * k * (1 - k);
        line.push(new THREE.Vector3(x, y, z));
        if (i > 0 && i < n) bulbs.push({ p: new THREE.Vector3(x, y - 0.06, z), c: PAL[bulbs.length % PAL.length], ph: Math.random() * 6.28, sp: 0.8 + Math.random() * 1.6 });
      }
      wires.push(...line.slice(0, -1).flatMap((v, i) => [v, line[i + 1]]));
    }
  };
  // inside: under the ceilings, behind the guests
  string([[-6.8, 7.2], [-3.4, 7.2], [0, 7.2], [3.4, 7.2], [6.8, 7.2]], 0.32, -1.25);
  string([[-7.0, 3.45], [-3.5, 3.45], [0, 3.45], [3.5, 3.45], [7.0, 3.45]], 0.28, -1.3);
  string([[-7.0, -0.55], [-2.4, -0.55], [2.2, -0.55], [7.0, -0.55]], 0.3, -1.3);
  // outside: along the shoulder eaves and the roof edge
  string([[-7.9, 8.35], [-6.4, 8.35], [-4.95, 8.35]], 0.18, ZF + 0.05);
  string([[4.95, 8.35], [6.4, 8.35], [7.9, 8.35]], 0.18, ZF + 0.05);
  string([[-5.5, 12.15], [-2.75, 12.15], [0, 12.15], [2.75, 12.15], [5.5, 12.15]], 0.16, ZF + 0.42);

  const wireGeo = new THREE.BufferGeometry().setFromPoints(wires);
  add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x1a120c })));
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
  const m4 = new THREE.Matrix4();
  bulbs.forEach((b, i) => {
    m4.makeTranslation(b.p.x, b.p.y, b.p.z);
    bulbMesh.setMatrixAt(i, m4);
    bulbMesh.setColorAt(i, b.c);
  });
  add(bulbMesh);
  const tmp = new THREE.Color();

  return {
    update(dt, t, s) {
      // the lights breathe, each at its own pace
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        const k = 0.62 + 0.38 * Math.sin(t * b.sp + b.ph);
        bulbMesh.setColorAt(i, tmp.copy(b.c).multiplyScalar(k * (1 - s.dawn * 0.6)));
      }
      bulbMesh.instanceColor.needsUpdate = true;
      // the sign swings in the wind
      swing.rotation.z = Math.sin(t * 1.4) * 0.035 * (1 + s.wind * 2) + Math.sin(t * 0.53) * 0.02;
    },
  };
}
