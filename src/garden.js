// The Sleep Garden beside the inn, cut away like the inn itself: the bear's den under a snowy mound,
// a frozen pond with a footbridge (the frog dozes in the mud below the ice), a hedgehog house,
// an old oak with a bat box, the tortoise's burrow in the soil, lamps, a snowman and a fence.
import * as THREE from 'three';

export function buildGarden({ add, box, mesh, light, M, std, ZB, ZF, ZW, G }) {
  const PI = Math.PI;
  let rs = 91;
  const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const { x0: P0, x1: P1 } = G.pond;
  const END = G.fence;

  // ---------- ground: a gravel path in front, snow banks behind and before it ----------
  const pathM = std(M.packed.map, 0xc9b9a4, { roughness: 1 });
  for (const [a, b] of [[7.9, P0 - 0.25], [P1 + 0.25, END]]) {
    box(a, b, 3.93, 4.004, -0.3, 1.15, pathM, false);
    box(a, b, 4.0, 4.3, ZW, -0.3, M.snow);
    box(a, b, 4.0, 4.13, 1.15, ZF, M.snow);
  }
  box(END, 34, 4.0, 4.3, ZW, ZF, M.snow);
  // stepping stones
  const stoneM = std(M.stone.map, 0xb8b4ac);
  for (let x = 8.3; x < END - 0.3; x += 0.62 + rnd() * 0.2) {
    if (x > P0 - 0.5 && x < P1 + 0.5) continue;
    const s = mesh(new THREE.CylinderGeometry(0.2 + rnd() * 0.06, 0.22, 0.04, 9), stoneM, x, 4.01, 0.2 + rnd() * 0.5, { cast: false });
    s.scale.z = 0.7;
  }

  // ---------- the pond: water in section, mud, ice, weeds, fish, reeds ----------
  box(P0, P1, 2.55, 4.0, ZW, ZB, M.earth); // the far bank
  box(P0, P1, 2.55, 2.72, ZB, ZF - 0.01, std(null, 0x3b2a1f, { roughness: 1 }));
  const waterM = new THREE.MeshStandardMaterial({
    color: 0x1f5a74, transparent: true, opacity: 0.58, roughness: 0.12, emissive: 0x0d3446, emissiveIntensity: 0.7, depthWrite: false,
  });
  const water = mesh(new THREE.BoxGeometry(P1 - P0 - 0.01, 1.06, ZF - ZB - 0.03), waterM, (P0 + P1) / 2, 3.25, (ZB + ZF) / 2 - 0.01, { cast: false });
  water.renderOrder = 2;
  const iceM = new THREE.MeshStandardMaterial({ color: 0xd6ecff, transparent: true, opacity: 0.82, roughness: 0.06, metalness: 0.1, emissive: 0x2a4a6a, emissiveIntensity: 0.35 });
  box(P0, P1, 3.78, 3.9, ZW, ZF, iceM, false).renderOrder = 3;
  const crackLine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 6; i++) {
    const c = mesh(new THREE.BoxGeometry(0.5 + rnd() * 0.6, 0.004, 0.02), crackLine, P0 + 0.6 + rnd() * (P1 - P0 - 1.2), 3.903, ZB + 0.3 + rnd() * 2.4, { cast: false, receive: false });
    c.rotation.y = rnd() * PI;
  }
  for (let i = 0; i < 5; i++) {
    const p = mesh(new THREE.CylinderGeometry(0.3 + rnd() * 0.3, 0.35, 0.03, 12), M.snow, P0 + 0.5 + rnd() * (P1 - P0 - 1), 3.915, ZB + 0.2 + rnd() * 1.2, { cast: false });
    p.scale.z = 0.5;
  }
  // pebbles and weeds on the bottom
  const pebM = std(null, 0x6f6a64, { flatShading: true });
  for (let i = 0; i < 14; i++) mesh(new THREE.IcosahedronGeometry(0.06 + rnd() * 0.07, 0), pebM, P0 + 0.2 + rnd() * (P1 - P0 - 0.4), 2.75, ZB + 0.4 + rnd() * 2.6, { cast: false });
  const weedM = std(null, 0x3f7a4a, { emissive: 0x0c2a14, emissiveIntensity: 0.6 });
  const weeds = [];
  for (let i = 0; i < 12; i++) {
    const h = 0.35 + rnd() * 0.55;
    const g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.05), weedM);
    w.position.y = h / 2;
    g.add(w);
    g.position.set(P0 + 0.3 + rnd() * (P1 - P0 - 0.6), 2.72, ZB + 0.25 + rnd() * 2.9);
    add(g);
    weeds.push({ g, ph: rnd() * 6 });
  }
  // a few sleepy fish
  const fish = [[0xe8823a, 0.12], [0xf2eadc, 0.1], [0xd9a03a, 0.09]].map(([c, s], i) => {
    const g = new THREE.Group();
    const m = std(null, c, { roughness: 0.4, emissive: c, emissiveIntensity: 0.15 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m);
    b.scale.set(s * 2.1, s, s * 0.7);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(s * 0.8, s * 1.3, 6), m);
    tail.rotation.z = PI / 2;
    tail.position.x = -s * 2.4;
    g.add(b, tail);
    add(g);
    return { g, y: 3.0 + i * 0.18, z: 0.5 + i * 0.35, sp: 0.18 + i * 0.05, ph: i * 2.1 };
  });
  // bubbles from the frog
  const bubM = new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.6 });
  const bubbles = [0, 1, 2].map((i) => ({ m: mesh(new THREE.SphereGeometry(0.035, 6, 5), bubM, G.frog[0], 3, G.frog[2], { cast: false, receive: false }), k: i / 3 }));
  light(0x55c8d8, 2.6, 5, (P0 + P1) / 2, 3.3, 1.5);
  // reeds and bulrushes at the back corners, poking up through the ice
  const reedM = std(null, 0x7a7a42), headM = std(null, 0x5e3a22);
  for (const [cx, n] of [[P0 + 0.4, 6], [P1 - 0.45, 5]])
    for (let i = 0; i < n; i++) {
      const h = 1.2 + rnd() * 0.9;
      const x = cx + (rnd() - 0.5) * 0.7, z = ZB + 0.15 + rnd() * 0.5;
      const r = mesh(new THREE.CylinderGeometry(0.018, 0.025, h, 5), reedM, x, 2.72 + h / 2, z, { cast: false });
      r.rotation.z = (rnd() - 0.5) * 0.2;
      if (i % 2 === 0) {
        mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 7), headM, x + r.rotation.z * -h * 0.5, 2.72 + h - 0.2, z, { cast: false });
        mesh(new THREE.SphereGeometry(0.05, 6, 4), M.snow, x + r.rotation.z * -h * 0.5, 2.72 + h - 0.05, z, { cast: false });
      }
    }

  // ---------- footbridge over the pond ----------
  const deckM = std(null, 0x8a5a34), deckD = std(null, 0x5e3a20);
  const B0 = P0 - 0.45, B1 = P1 + 0.45;
  for (let x = B0; x < B1 - 0.05; x += 0.25) box(x, x + 0.21, 3.92, 4.006, -0.32, 1.18, deckM);
  box(B0, B1, 3.8, 3.92, -0.3, -0.18, deckD);
  box(B0, B1, 3.8, 3.92, 1.04, 1.16, deckD);
  for (const x of [B0 + 0.1, (B0 + B1) / 2, B1 - 0.1]) {
    box(x - 0.06, x + 0.06, 3.9, 4.95, -0.42, -0.3, deckD);
    box(x - 0.08, x + 0.08, 4.95, 5.02, -0.44, -0.28, M.snow, false);
    box(x - 0.05, x + 0.05, 3.9, 4.25, 1.18, 1.28, deckD);
  }
  box(B0 + 0.1, B1 - 0.1, 4.72, 4.8, -0.41, -0.32, deckM);
  box(B0 + 0.1, B1 - 0.1, 4.8, 4.85, -0.42, -0.31, M.snow, false);

  // ---------- the bear's den: a snowy mound, cut open ----------
  const { x: DX, rx: DR } = G.den;
  const domeGeo = new THREE.SphereGeometry(1, 36, 18, PI, PI, 0, PI / 2);
  const outer = mesh(domeGeo, M.snow, DX, 4.0, -0.25);
  outer.scale.set(DR, 2.05, 1.65);
  const innerM = M.earth.clone();
  innerM.side = THREE.BackSide;
  innerM.color.set(0x9a7a62);
  const inner = mesh(domeGeo, innerM, DX, 4.0, -0.26, { cast: false });
  inner.scale.set(DR - 0.08, 1.97, 1.58);
  const rimPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * PI;
    rimPts.push(new THREE.Vector3(DX + Math.cos(a) * (DR - 0.03), 4.0 + Math.sin(a) * 2.02, -0.25));
  }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts), 48, 0.12, 8), M.snow, 0, 0, 0);
  const straw = mesh(new THREE.CylinderGeometry(1, 1, 0.1, 28), M.straw, DX, 4.03, -0.95, { cast: false });
  straw.scale.set(1.75, 1, 0.68);
  const rootM = std(null, 0x5a3d28);
  for (const [rx, rl] of [[-1.0, 0.5], [-0.3, 0.7], [0.5, 0.45], [1.1, 0.35]]) mesh(new THREE.BoxGeometry(0.05, rl, 0.05), rootM, DX + rx, 4.0 + 1.9 - rl / 2 - Math.abs(rx) * 0.5, -1.2, { cast: false });
  for (const [sx, s] of [[DX - DR - 0.05, 0.28], [DX + DR + 0.05, 0.22], [DX + DR - 0.2, 0.15]]) mesh(new THREE.IcosahedronGeometry(s, 0), std(null, 0x7a7670, { flatShading: true }), sx, 4.0 + s * 0.5, 0.0);
  const denL = light(0xffb070, 2.6, 4.2, DX, 5.3, 0.3);

  // ---------- the soil in section ----------
  light(0x9a7458, 11, 16, 12, 1.2, 5.5, 1.4);
  light(0x9a7458, 11, 16, 22, 1.2, 5.5, 1.4);
  const soilRoot = std(null, 0x4a3020);
  for (let i = 0; i < 26; i++) {
    const x = 8.3 + rnd() * (END - 8.6);
    if (x > P0 - 0.2 && x < P1 + 0.2) continue;
    const l = 0.3 + rnd() * 0.9;
    const r = mesh(new THREE.BoxGeometry(0.05, l, 0.02), soilRoot, x, 4.0 - l / 2 - rnd() * 0.1, ZF + 0.006, { cast: false });
    r.rotation.z = (rnd() - 0.5) * 0.6;
  }
  const rockM = std(M.stone.map, 0x8c8478, { roughness: 1 });
  for (let i = 0; i < 18; i++) {
    const x = 8.3 + rnd() * (END - 8.6), y = -1.5 + rnd() * 4.6;
    if (x > P0 - 0.4 && x < P1 + 0.4 && y > 2.2) continue;
    if (Math.abs(x - G.tortoise[0]) < 1.5 && y > 2.0) continue;
    const r = mesh(new THREE.CircleGeometry(0.12 + rnd() * 0.22, 7), rockM, x, y, ZF + 0.005, { cast: false });
    r.scale.y = 0.6 + rnd() * 0.3;
    r.rotation.z = rnd() * 3;
  }
  // frost creeping into the top of the soil
  const frost = mesh(new THREE.PlaneGeometry(END - 7.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xc8dcff, transparent: true, opacity: 0.12, depthWrite: false }), (7.9 + END) / 2, 3.75, ZF + 0.004, { cast: false, receive: false });
  frost.renderOrder = 1;

  // ---------- the tortoise's burrow in the soil, under the arch ----------
  const bx = G.tortoise[0];
  const hole = mesh(new THREE.CircleGeometry(1, 28), std(null, 0x24160d, { roughness: 1 }), bx, 3.02, ZF + 0.004, { cast: false });
  hole.scale.set(1.18, 0.62, 1);
  const holeRim = mesh(new THREE.RingGeometry(0.92, 1.0, 28), std(null, 0x6b4a32), bx, 3.02, ZF + 0.006, { cast: false });
  holeRim.scale.set(1.18, 0.62, 1);
  const hay = mesh(new THREE.CircleGeometry(1, 20, PI, PI), M.straw, bx, 2.7, ZF + 0.008, { cast: false });
  hay.scale.set(1.0, 0.22, 1);
  light(0xffa860, 1.2, 2.4, bx, 3.1, ZF + 0.8);

  // ---------- hedgehog house ----------
  const hx = G.hog.x;
  box(hx - 0.75, hx + 0.75, 4.0, 4.08, -1.1, -0.2, M.wood);
  box(hx - 0.75, hx + 0.75, 4.08, 5.0, -1.1, -1.0, M.planks);
  box(hx - 0.75, hx - 0.65, 4.08, 5.0, -1.1, -0.2, M.planks);
  box(hx + 0.65, hx + 0.75, 4.08, 5.0, -1.1, -0.2, M.planks);
  const gable = new THREE.Shape();
  gable.moveTo(-0.85, 0);
  gable.lineTo(0.85, 0);
  gable.lineTo(0, 0.62);
  gable.closePath();
  const roofG = new THREE.ExtrudeGeometry(gable, { depth: 1.05, bevelEnabled: false });
  const roof = mesh(roofG, [std(null, 0x7a4a2c), std(null, 0x9c3f32)], hx, 5.0, -1.15);
  roof.castShadow = true;
  const ang = Math.atan2(0.62, 0.85), len = Math.hypot(0.85, 0.62);
  for (const sg of [1, -1]) {
    const s = mesh(new THREE.BoxGeometry(len + 0.12, 0.09, 1.15), M.snow, hx + sg * 0.43, 5.0 + 0.31 + 0.06, -0.62);
    s.rotation.z = -sg * ang;
  }
  // a name plaque and a little round door drawn on the side
  mesh(new THREE.CircleGeometry(0.16, 14), std(null, 0x2a1a0e), hx - 0.76, 4.4, -0.65, { cast: false }).rotation.y = -PI / 2;
  light(0xffb878, 1.6, 3.2, hx, 4.9, 0.4);
  // snowy bushes around it
  const bushM = std(null, 0x2f5a3a, { flatShading: true });
  for (const [bx2, bz, s] of [[hx - 1.25, -1.35, 0.55], [hx + 1.15, -1.5, 0.45], [hx - 1.0, -2.0, 0.6]]) {
    const b = mesh(new THREE.IcosahedronGeometry(s, 1), bushM, bx2, 4.0 + s * 0.6, bz);
    b.scale.y = 0.8;
    const cap = mesh(new THREE.IcosahedronGeometry(s * 0.8, 1), M.snow, bx2, 4.0 + s * 0.95, bz + 0.04);
    cap.scale.y = 0.45;
  }

  // ---------- the old oak with the bat box ----------
  const T = G.tree;
  const trunk = mesh(new THREE.CylinderGeometry(0.3, 0.5, 8.6, 10), M.bark, T.x, 8.3, T.z);
  trunk.castShadow = true;
  for (const [a, b] of [[-0.6, 0.5], [0.7, 0.4], [-0.2, 0.35]]) {
    const r = mesh(new THREE.BoxGeometry(0.9, 0.22, 0.4), M.bark, T.x + a, 4.08, T.z + 0.1);
    r.rotation.set(0, b, a > 0 ? -0.25 : 0.25);
  }
  const twig = (x, y, l, rz, ry = 0) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.18, 0.18), M.bark);
    b.position.x = l / 2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(l * 0.85, 0.07, 0.2), M.snow);
    s.position.set(l * 0.48, 0.12, 0);
    g.add(b, s);
    g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    g.position.set(x, y, T.z);
    g.rotation.set(0, ry, rz);
    add(g);
  };
  twig(T.x, 11.0, 2.1, 0.5);
  twig(T.x, 11.6, 1.9, 2.5);
  twig(T.x, 12.2, 1.4, 1.2);
  twig(T.x, 10.4, 1.6, 2.8, 0.4);
  twig(T.x, 12.4, 1.2, 1.9);
  box(T.x - 0.32, T.x + 0.32, 12.55, 12.75, T.z - 0.3, T.z + 0.3, M.snow);
  const bb = G.box;
  box(bb.x0, bb.x1, bb.y0, bb.y1, -1.12, -1.02, M.planks);
  for (let y = bb.y0 + 0.2; y < bb.y1 - 0.1; y += 0.22) box(bb.x0 + 0.1, bb.x1 - 0.1, y, y + 0.03, -1.02, -1.0, std(null, 0x4a3020), false);
  box(bb.x0, bb.x0 + 0.08, bb.y0, bb.y1, -1.02, -0.2, M.wood);
  box(bb.x1 - 0.08, bb.x1, bb.y0, bb.y1, -1.02, -0.2, M.wood);
  box(bb.x0 - 0.1, bb.x1 + 0.1, bb.y1, bb.y1 + 0.1, -1.15, -0.1, M.wood);
  box(bb.x0 - 0.12, bb.x1 + 0.12, bb.y1 + 0.1, bb.y1 + 0.22, -1.15, -0.08, M.snow);
  const batL = light(0xa8b8ff, 3.2, 6, (bb.x0 + bb.x1) / 2, bb.y0 - 0.4, 1.4);
  // a ladder leaning on the trunk
  const lad = new THREE.Group();
  const lh = 4.6;
  for (const sx of [-0.25, 0.25]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, lh, 0.06), M.woodLight);
    r.position.set(sx, lh / 2, 0);
    lad.add(r);
  }
  for (let y = 0.3; y < lh; y += 0.36) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.05), M.woodLight);
    r.position.y = y;
    lad.add(r);
  }
  lad.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  lad.position.set(bb.x0 - 0.75, 4.0, -1.0);
  lad.rotation.z = -0.16;
  add(lad);

  // ---------- lamp posts, a snowman, the fence ----------
  const lamps = [];
  for (const lx of G.lamps) {
    box(lx - 0.05, lx + 0.05, 4.0, 5.95, -0.6, -0.5, M.iron);
    box(lx - 0.14, lx + 0.14, 5.95, 6.0, -0.69, -0.41, M.iron);
    const bulb = mesh(new THREE.BoxGeometry(0.17, 0.22, 0.17), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.6) }), lx, 6.12, -0.55, { cast: false, receive: false });
    box(lx - 0.16, lx + 0.16, 6.23, 6.28, -0.71, -0.39, M.iron);
    box(lx - 0.17, lx + 0.17, 6.28, 6.36, -0.72, -0.38, M.snow, false);
    lamps.push({ l: light(0xffb868, 3.4, 7, lx, 6.0, 0.2), bulb });
  }
  const snowman = new THREE.Group();
  for (const [r, y] of [[0.5, 0.42], [0.36, 1.12], [0.26, 1.6]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M.snow);
    s.position.y = y;
    snowman.add(s);
  }
  const coal = std(null, 0x1a1a1a);
  for (const [x, y] of [[-0.09, 1.68], [0.09, 1.68], [0, 1.25], [0, 1.08], [0, 0.92]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), coal);
    c.position.set(x, y, y > 1.5 ? 0.24 : 0.35);
    snowman.add(c);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 8), std(null, 0xe0782a));
  nose.rotation.x = PI / 2;
  nose.position.set(0, 1.6, 0.33);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 6, 16), std(null, 0xb8443a));
  scarf.rotation.x = PI / 2;
  scarf.position.y = 1.4;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), coal);
  hat.position.y = 1.92;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), coal);
  brim.position.y = 1.8;
  snowman.add(nose, scarf, hat, brim);
  for (const sg of [1, -1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.04), std(null, 0x4a3020));
    arm.position.set(sg * 0.55, 1.2, 0);
    arm.rotation.z = sg * 0.45;
    snowman.add(arm);
  }
  snowman.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  snowman.position.set(G.snowman, 4.3, -2.5);
  snowman.rotation.y = 0.2;
  add(snowman);

  const fenceM = std(null, 0xe9dcc4);
  const postG = new THREE.BoxGeometry(0.1, 1.0, 0.07), capG = new THREE.BoxGeometry(0.14, 0.08, 0.11);
  const fenceZ = ZW - 0.75;
  for (let x = 8.1; x <= END; x += 0.5) {
    mesh(postG, fenceM, x, 4.8, fenceZ);
    mesh(capG, M.snow, x, 5.33, fenceZ, { cast: false });
  }
  for (const y of [4.6, 5.05]) box(8.1, END, y, y + 0.08, fenceZ - 0.06, fenceZ - 0.035, fenceM);
  for (let z = fenceZ + 0.5; z <= 1.3; z += 0.5) {
    mesh(postG, fenceM, END, 4.8, z);
    mesh(capG, M.snow, END, 5.33, z, { cast: false });
  }
  for (const y of [4.6, 5.05]) box(END + 0.035, END + 0.06, y, y + 0.08, fenceZ, 1.3, fenceM);

  return {
    update(dt, t, s) {
      for (const w of weeds) w.g.rotation.z = Math.sin(t * 0.7 + w.ph) * 0.12;
      for (const f of fish) {
        const cx = (P0 + P1) / 2, span = (P1 - P0) / 2 - 0.6;
        const p = Math.sin(t * f.sp + f.ph);
        f.g.position.set(cx + p * span, f.y + Math.sin(t * 0.9 + f.ph) * 0.05, f.z);
        f.g.scale.x = Math.cos(t * f.sp + f.ph) >= 0 ? 1 : -1;
      }
      for (const b of bubbles) {
        b.k = (b.k + dt * 0.22) % 1;
        b.m.position.set(G.frog[0] + 0.25 + Math.sin(t * 3 + b.k * 9) * 0.04, 3.05 + b.k * 0.7, G.frog[2]);
        b.m.visible = b.k < 0.96;
      }
      const lampK = 1 - s.dawn * 0.7;
      for (const [i, L] of lamps.entries()) L.l.intensity = 3.4 * lampK * (0.93 + 0.07 * Math.sin(t * 9 + i * 2));
      denL.intensity = 2.6 * (0.9 + 0.1 * Math.sin(t * 1.1));
      batL.intensity = 3.2 * (1 - s.dawn * 0.5);
    },
  };
}
