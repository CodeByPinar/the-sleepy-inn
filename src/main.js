// The Sleepy Inn · prototype: menus, a customisable innkeeper and one night of keeping watch.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, FLOORS, LADDERS, SPOTS, SEATS, GARDEN } from './world.js';
import { makeSprite, hazelFrames, findikCanvas, bearFrames, hedgehogFrames, batFrames, nineFrames, tortoiseFrames, frogFrames } from './pixel.js';
import { Game, COLD_AT, HOT_AT } from './game.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Credits } from './credits.js';
import { STR } from './i18n.js';
import { settings, saveBest, bestScore, saveSettings } from './settings.js';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const world = buildWorld(scene);
const game = new Game();
const sound = new Sound();

// ---------- characters ----------
const hazel = {
  group: new THREE.Group(),
  sprite: null,
  x: -2.6, y: 4, floor: 2, facing: -1, spd: 0,
  queue: [], onArrive: null, action: null, walkT: 0,
};
const HS = 1.0; // Hazel's scale
const findik = makeSprite([findikCanvas()], { glow: 0.34 });
hazel.group.add(findik.mesh);
const lantern = new THREE.Group();
const ironM = new THREE.MeshStandardMaterial({ color: 0x2d2620, metalness: 0.5, roughness: 0.5 });
const lcap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), ironM);
lcap.position.y = 0.09;
const lbase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), ironM);
lbase.position.y = -0.09;
const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.2, 0.62) }));
const lanternL = new THREE.PointLight(0xffc27a, 1.7, 6.5, 1.6);
lanternL.position.set(0, 0.1, 0.75); // in front of her, so the glow falls on the room, not as a hot spot on her
lantern.add(lcap, lbase, bulb, lanternL);
lantern.position.set(0.38, 0.6, 0.1);
hazel.group.add(lantern);
const broom = new THREE.Group();
{
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.9 }));
  stick.position.y = -0.52;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 1 }));
  head.position.y = -1.12;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0xb8443a }));
  band.position.y = -0.98;
  broom.add(stick, head, band);
}
broom.position.set(0.3, 0.95, 0.12);
broom.visible = false;
hazel.group.add(broom);
scene.add(hazel.group);
// soft contact shadow under her feet
const hazelShadow = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(10,5,2,0.75)');
  r.addColorStop(1, 'rgba(10,5,2,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  scene.add(m);
  return m;
})();

function setHazelLook() {
  if (hazel.sprite) {
    hazel.group.remove(hazel.sprite.mesh);
    hazel.sprite.mesh.geometry.dispose();
  }
  hazel.sprite = makeSprite(hazelFrames(settings.look), { glow: 0.36 });
  hazel.group.add(hazel.sprite.mesh);
}
setHazelLook();

const G3 = {
  bear: makeSprite(bearFrames()),
  hedgehog: makeSprite(hedgehogFrames()),
  batL: makeSprite(batFrames('L'), { anchor: 'top' }),
  batR: makeSprite(batFrames('R'), { anchor: 'top' }),
  nine: makeSprite(nineFrames(), { glow: 0.3 }),
  tortoise: makeSprite(tortoiseFrames()),
  frog: makeSprite(frogFrames()),
};
for (const id in G3) {
  G3[id].mesh.position.set(...SEATS[id]);
  scene.add(G3[id].mesh);
}
G3.nine.mesh.scale.setScalar(0.72);
let bearTurned = false;

// ---------- state ----------
let mode = 'credits'; // credits → menu → intro → night ⇄ paused → morning
const calm = () => mode === 'menu' || mode === 'credits';
let pausedFrom = null;
let introT = 0;
let dawn = 0;
let shake = 0;
let gustWind = 0;
// camera views: how close the camera starts each night (the wheel still zooms freely)
const CAM_ZOOM = { overview: 1, follow: 0.72, close: 0.5 };
let zoom = 1, zoomTarget = 1;
let hovered = null;
const hinted = new Set();
const clock = new THREE.Timer();
clock.connect(document);

// ---------- UI ----------
const ui = new UI({
  onStart: () => {
    sound.start();
    applyVolumes();
    game.setDifficulty(settings.difficulty);
    game.setLength(settings.nightLength);
    setHazelLook();
    ui.hideScreens();
    startNight();
  },
  onResume: resume,
  onRestart: () => {
    ui.hideScreens();
    startNight();
  },
  onMainMenu: toMenu,
  onAgain: () => {
    ui.hideScreens();
    startNight();
  },
  onPause: pause,
  onSettings: (k) => {
    if (k === 'quality') applyQuality();
    if (k === 'camera') zoomTarget = CAM_ZOOM[settings.camera];
    if (['master', 'sfx', 'ambience'].includes(k)) applyVolumes();
  },
  onLook: () => setHazelLook(),
  onMarker: (id) => {
    if (mode !== 'night' || hazel.action || bellows.open) return;
    const kind = id === 'snore' ? 'guest' : id === 'leak' ? 'crack' : id === 'drip' ? 'drip' : id === 'cold' ? 'stove' : 'mess';
    sound.tap();
    panX = 0;
    handleClick({ object: { userData: { kind, id: id === 'snore' ? 'bear' : id } } });
  },
  onClick: () => sound.tap(),
});
// opening credits first, then the menu
const credits = new Credits((k) => ui.t(k), findikCanvas());
credits.onSnore = () => addShake(0.5);
document.body.classList.add('in-credits');
// Browsers only allow sound after a tap, so the credits open with a "tap to start" card;
// that tap turns the sound on and starts the music box tune together with the story.
const CREDITS_MUSIC = `${import.meta.env.BASE_URL}music/credits.mp3`;
sound.loadMusic(CREDITS_MUSIC).catch(() => {});
// wait (briefly) for the storybook font so the first letters don't jump
Promise.race([document.fonts?.load('600 30px Fredoka') ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]).then(() =>
  credits.prompt(ui.t(matchMedia('(pointer: coarse)').matches ? 'crTap' : 'crClick'), () => {
    sound.start();
    applyVolumes();
    // start the story the moment the tune starts; if decoding is slow, the story begins anyway
    // and the tune joins in at the matching spot
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      credits.start(onCreditsEnd, settings.name || 'Hazel');
    };
    sound
      .playMusic(CREDITS_MUSIC, 0.6, () => (begun ? credits.time : 0))
      .catch(() => {})
      .then(begin);
    setTimeout(begin, 1200);
  }),
);
function onCreditsEnd() {
  if (credits.time < 25.5) sound.stopMusic(1.4); // skipped: let the tune fade out
  mode = 'menu';
  document.body.classList.remove('in-credits');
  ui.show('menu');
}
window.addEventListener('pointerdown', (e) => {
  if (mode === 'credits' && !e.target.closest?.('#corner') && credits.time > 0.6) credits.finish();
});

function applyVolumes() {
  sound.setVolumes({ master: settings.master, sfx: settings.sfx, ambience: settings.ambience });
}

// ---------- Fındık's lines ----------
game.onMessage = (kind, g) => {
  if (mode !== 'night') return;
  let text;
  if (kind === 'awake') text = ui.t('awake', { guest: ui.guestName(g.id) });
  else if (kind === 'stir') text = ui.t('stir', { guest: ui.guestName(g.id) });
  else text = ui.t(kind);
  const H = STR[settings.lang].hint;
  const hint = settings.hints && H[kind] && !hinted.has(kind) ? H[kind] : '';
  if (ui.say(text, hint)) {
    if (hint) hinted.add(kind);
    sound.alert();
  }
  if (kind === 'awake') addShake(0.35);
  if (kind === 'gust') {
    gustWind = 3;
    addShake(0.25);
  }
};
function addShake(v) {
  if (settings.shake) shake = Math.max(shake, v);
}

// ---------- movement ----------
function goTo(floor, x, onArrive) {
  const path = [];
  let f = hazel.floor;
  if (hazel.queue[0]?.type === 'climb') {
    path.push(hazel.queue[0]);
    f = hazel.queue[0].floor;
  }
  while (f !== floor) {
    const dir = floor > f ? 1 : -1;
    const lad = LADDERS.find((l) => (dir > 0 ? l.from === f : l.to === f));
    path.push({ type: 'walk', x: lad.x });
    path.push({ type: 'climb', floor: f + dir });
    f += dir;
  }
  path.push({ type: 'walk', x: clamp(x, FLOORS[floor].minX, FLOORS[floor].maxX) });
  hazel.queue = path;
  hazel.onArrive = onArrive;
}

const APPROACH = {
  bear: { floor: 2, x: GARDEN.den.x + GARDEN.den.rx + 0.35, face: -1 },
  hedgehog: { floor: 2, x: GARDEN.hog.x - 1.05, face: 1 },
  batL: { floor: 2, x: GARDEN.box.x0 - 0.45, face: 1 },
  batR: { floor: 2, x: FLOORS[2].maxX, face: -1 },
  nine: { floor: 0, x: -3.4, face: -1 },
  tortoise: { floor: 2, x: GARDEN.tortoise[0] + 0.8, face: -1 },
  frog: { floor: 2, x: GARDEN.frog[0] - 0.6, face: 1 },
  desk: { floor: 2, x: 1.25, face: 1 },
};

function startAction(dur, kind, done, extra = {}) {
  hazel.action = { dur, t: 0, kind, done, noteT: 0, ...extra };
}

function cleanMess(id) {
  const m = game.messes.find((q) => q.id === id);
  if (!m) return;
  const F = FLOORS[m.floor];
  const side = hazel.floor === m.floor ? Math.sign(hazel.x - m.x) || 1 : m.x > 0 ? -1 : 1;
  const ax = clamp(m.x + side * (m.kind === 'web' ? 0.3 : m.kind === 'mud' ? 0.5 : 0.75), F.minX, F.maxX);
  goTo(m.floor, ax, () => {
    if (!game.messes.includes(m)) return;
    hazel.facing = m.x >= hazel.x ? 1 : -1;
    if (m.kind === 'web') hazel.facing = m.x > 0 ? 1 : -1;
    sound.play('cloth', { vol: 0.25 });
    startAction(m.kind === 'mud' ? 1.1 : 0.85, 'clean', () => {
      if (game.clean(m.id)) {
        world.syncMesses(game.messes);
        sound.chime();
      }
    }, { web: m.kind === 'web' });
  });
}

function actOn(gid, face) {
  hazel.facing = face;
  const g = game.guests[gid];
  if (g.state === 'awake') {
    g.state = 'calming';
    sound.lullaby();
    startAction(2.2, 'lullaby', () => {
      game.lullaby(g);
      sound.chime();
    });
    return;
  }
  const ev = { bear: 'snore', hedgehog: 'drip', batL: 'leak', batR: 'leak' }[gid];
  if (game.events[ev]) {
    sound.play(ev === 'snore' ? 'cloth' : 'creak', { vol: 0.35 });
    startAction(1.1, ev, () => {
      game.resolve(ev);
      world.fix(ev);
      if (ev === 'snore') bearTurned = !bearTurned;
      sound.play(ev === 'snore' ? 'cloth' : 'dropLeather', { vol: 0.5 });
      sound.chime();
    });
    return;
  }
  sound.play('cloth', { vol: 0.3 });
  startAction(0.7, 'tuck', () => {
    if (g.state !== 'awake') g.sleep = Math.min(100, g.sleep + 15);
  });
}

function visit(id) {
  const a = APPROACH[id];
  goTo(a.floor, a.x, () => {
    hazel.facing = a.face;
    const V = STR[settings.lang].visit;
    ui.say(id === 'desk' ? V.desk.replace('{n}', game.fixed) : V[id], '', { force: true });
    if (id === 'desk') sound.play('bookFlip1', { vol: 0.4 });
  });
}

function handleClick(hit) {
  const { kind, id } = hit.object.userData;
  if (kind === 'floor') {
    goTo(id, hit.point.x, null);
    return;
  }
  if (kind === 'stove') {
    goTo(2, SPOTS.stove.x, () => {
      hazel.facing = -1;
      openBellows();
    });
    return;
  }
  if (kind === 'visit') {
    visit(id);
    return;
  }
  if (kind === 'mess') {
    cleanMess(id);
    return;
  }
  const gid = kind === 'crack' ? 'batL' : kind === 'drip' ? 'hedgehog' : id;
  const a = APPROACH[gid];
  goTo(a.floor, a.x, () => actOn(gid, a.face));
}

// ---------- bellows mini-game ----------
const bellows = { open: false, needle: 0.3, vel: 0, prog: 0, t: 0, holding: false };
function openBellows() {
  Object.assign(bellows, { open: true, needle: clamp(game.temp / 100, 0.05, 0.95), vel: 0, prog: 0, t: 0, holding: false });
  ui.showBellows(true);
  sound.play('metalLatch', { vol: 0.4 });
}
function closeBellows(success) {
  if (!bellows.open) return;
  bellows.open = false;
  ui.showBellows(false);
  game.stoke(success, bellows.prog);
  if (mode === 'night') game.ashOut();
  if (success) {
    sound.chime();
    sound.play('dropLeather', { vol: 0.3, rate: 0.8 });
  }
}
function updateBellows(dt) {
  const b = bellows;
  b.t += dt;
  const sp = game.diffKey === 'hard' ? 1.25 : game.diffKey === 'easy' ? 0.8 : 1;
  const c = 0.52 + 0.25 * Math.sin(b.t * 0.85 * sp) + 0.07 * Math.sin(b.t * 2.1 * sp + 1);
  const half = game.D.zone;
  b.vel += (b.holding ? 2.4 : -1.9) * dt;
  b.vel *= Math.pow(0.2, dt);
  b.needle += b.vel * dt;
  if (b.needle < 0) { b.needle = 0; b.vel = Math.max(0, b.vel); }
  if (b.needle > 1) { b.needle = 1; b.vel = Math.min(0, b.vel); }
  const inZone = Math.abs(b.needle - c) < half;
  b.prog = clamp(b.prog + (inZone ? 0.3 : -0.1) * dt, 0, 1);
  if (b.holding && Math.random() < dt * 8) sound.burst(0.03, 400, 0.08);
  ui.setBellows(b.needle, c, half, b.prog, b.holding);
  if (b.prog >= 1) closeBellows(true);
  else if (b.t > 16) closeBellows(false);
}

// ---------- input ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(world.hit, false)[0] || null;
}
// touch: a tap acts on release, a drag pans the view, two fingers pinch-zoom
const touches = new Map();
let drag = null, pinch0 = 0, zoom0 = 1, panX = 0, panIdle = 0;
const unitsPerPx = () => (2 * camT.z * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / innerHeight;
function tap(e) {
  if (mode !== 'night' || hazel.action || bellows.open) return;
  const h = pick(e);
  ui.ripple(e.clientX, e.clientY, !!h);
  if (!h) return;
  sound.tap();
  handleClick(h);
}
function touchMove(e) {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size >= 2) {
    const [a, b] = [...touches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0 > 0 && (mode === 'night' || mode === 'paused')) zoomTarget = clamp((zoom0 * pinch0) / Math.max(20, d), 0.42, 1);
    return;
  }
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (Math.hypot(dx, dy) > 12) drag.moved = true;
  if (drag.moved && mode === 'night') {
    panX = clamp(drag.pan0 - dx * unitsPerPx(), -30, 30);
    panIdle = 0;
  }
}
function touchEnd(e) {
  if (!touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch0 = 0;
  if (drag && drag.id === e.pointerId) {
    if (!drag.moved && !drag.multi && e.type === 'pointerup') tap(e);
    drag = null;
  }
}
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return touchMove(e);
  if (mode !== 'night' || bellows.open) {
    canvas.style.cursor = 'default';
    ui.hover(null);
    hovered = null;
    return;
  }
  const h = pick(e);
  const d = h && h.object.userData.kind !== 'floor' ? h.object.userData : null;
  canvas.style.cursor = d ? 'pointer' : h ? 'default' : 'not-allowed';
  ui.hover(d, e.clientX, e.clientY);
  hovered = d && d.kind !== 'mess' ? (d.kind === 'crack' ? 'batL' : d.kind === 'drip' ? 'hedgehog' : d.id) : null;
});
canvas.addEventListener('pointerdown', (e) => {
  sound.start();
  applyVolumes();
  if (e.pointerType === 'mouse') return tap(e);
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* the pointer may already be gone */
  }
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size === 1) drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, pan0: panX, moved: false, multi: false };
  else {
    if (drag) drag.multi = true;
    const [a, b] = [...touches.values()];
    pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
    zoom0 = zoomTarget;
  }
});
canvas.addEventListener('pointerup', touchEnd);
canvas.addEventListener('pointercancel', touchEnd);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// iOS only lets sound start inside a real touch
document.addEventListener('touchend', () => { sound.start(); applyVolumes(); }, { passive: true });
canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'night' && mode !== 'intro') return;
    zoomTarget = clamp(zoomTarget + Math.sign(e.deltaY) * 0.08, 0.42, 1);
    e.preventDefault();
  },
  { passive: false },
);
window.addEventListener('pointerdown', (e) => {
  if (bellows.open && !e.target.closest?.('button')) bellows.holding = true;
});
window.addEventListener('pointerup', () => {
  bellows.holding = false;
});
window.addEventListener('pointercancel', () => {
  bellows.holding = false;
});
window.addEventListener('blur', () => {
  bellows.holding = false;
});
window.addEventListener('keydown', (e) => {
  const typing = document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text';
  if (e.code === 'Space' && !typing) {
    if (bellows.open) bellows.holding = true;
    e.preventDefault();
  }
  if (e.code === 'Escape') {
    if (bellows.open) closeBellows(false);
    else if (mode === 'night' || mode === 'intro') pause();
    else if (mode === 'paused') {
      if (ui.screen === 'pause') resume();
      else ui.back();
    } else if (mode === 'menu' && ui.screen && ui.screen !== 'menu') ui.back();
    else if (mode === 'credits') credits.finish();
  }
  if (!typing && e.code === 'KeyH') document.body.classList.toggle('clean');
  if (!typing && (e.code === 'Equal' || e.code === 'NumpadAdd')) zoomTarget = clamp(zoomTarget - 0.1, 0.42, 1);
  if (!typing && (e.code === 'Minus' || e.code === 'NumpadSubtract')) zoomTarget = clamp(zoomTarget + 0.1, 0.42, 1);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') bellows.holding = false;
});
document.getElementById('btn-mute').addEventListener('click', (e) => {
  sound.start();
  sound.setMuted(!sound.muted);
  applyVolumes();
  e.currentTarget.style.opacity = sound.muted ? 0.45 : 1;
});

// ---------- flow ----------
let portraitTipShown = false;
function startNight() {
  panX = 0;
  if (!portraitTipShown && innerWidth / innerHeight < 0.9 && matchMedia('(pointer: coarse)').matches) {
    portraitTipShown = true;
    setTimeout(() => ui.say(ui.t('tipDrag'), ui.t('tipRotate'), { force: true, time: 6 }), 4500);
  }
  game.reset();
  world.reset();
  Object.assign(hazel, { x: -2.6, y: 4, floor: 2, facing: -1, spd: 0, queue: [], onArrive: null, action: null });
  bearTurned = false;
  dawn = 0;
  introT = 0;
  zoom = zoomTarget = CAM_ZOOM[settings.camera] ?? 1;
  hinted.clear();
  closeBellows(false);
  mode = 'intro';
  ui.showHUD(false);
  sound.play('doorClose_1', { vol: 0.35, jitter: 0 });
  ui.caption(ui.t('introA'), ui.t('introB', { name: settings.name }));
}
function pause() {
  if (mode !== 'night' && mode !== 'intro') return;
  pausedFrom = mode;
  mode = 'paused';
  bellows.holding = false;
  ui.go('pause');
}
function resume() {
  if (mode !== 'paused') return;
  mode = pausedFrom || 'night';
  ui.hideScreens();
}
function toMenu() {
  closeBellows(false);
  game.reset();
  world.reset();
  Object.assign(hazel, { x: -2.6, y: 4, floor: 2, facing: -1, queue: [], onArrive: null, action: null });
  bearTurned = false;
  dawn = 0;
  mode = 'menu';
  ui.showHUD(false);
  ui.hideBubble();
  ui.setRing(false);
  ui.hideScreens();
  ui.show('menu');
}
function startMorning() {
  mode = 'morning';
  closeBellows(false);
  ui.showHUD(false);
  ui.hideBubble();
  ui.setRing(false);
  sound.chime();
  setTimeout(() => {
    if (mode !== 'morning') return;
    const sum = game.summary();
    const isBest = saveBest(sum.difficulty, sum.peace);
    ui.showMorning(sum, isBest, bestScore(sum.difficulty));
    sound.play('bookOpen', { vol: 0.5, jitter: 0 });
    setTimeout(() => sound.play('bookFlip1', { vol: 0.45 }), 450);
  }, 2600);
}

// ---------- quality ----------
function applyQuality() {
  const q = settings.quality;
  renderer.setPixelRatio(q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'mid' ? Math.min(devicePixelRatio, 1.25) : 1);
  const sh = q !== 'low';
  if (renderer.shadowMap.enabled !== sh) {
    renderer.shadowMap.enabled = sh;
    scene.traverse((o) => {
      if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true));
    });
  }
  for (const l of world.shadowLights) {
    l.castShadow = sh;
    const size = q === 'high' ? (l.isDirectionalLight ? 2048 : 512) : l.isDirectionalLight ? 1024 : 256;
    if (l.shadow.mapSize.x !== size) {
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.dispose();
      l.shadow.map = null;
    }
  }
  bloom.enabled = q !== 'low';
  resize();
}

// ---------- per-frame ----------
const dbg = { cam: null };
const v3 = new THREE.Vector3();
function toScreen(x, y, z) {
  v3.set(x, y, z).project(camera);
  return [(v3.x * 0.5 + 0.5) * innerWidth, (-v3.y * 0.5 + 0.5) * innerHeight];
}

function updateHazel(dt, t) {
  const h = hazel;
  let walking = false;
  if (h.action) {
    h.action.t += dt;
    if (h.action.kind === 'lullaby') {
      h.action.noteT -= dt;
      if (h.action.noteT <= 0) {
        h.action.noteT = 0.35;
        const [sx, sy] = toScreen(h.x, h.y + 2.1, 0.45);
        ui.note(sx, sy);
      }
    }
    if (h.action.kind === 'clean') {
      const up = h.action.web;
      broom.rotation.z = up ? Math.PI - 0.5 + Math.sin(h.action.t * 11) * 0.3 : 0.45 + Math.sin(h.action.t * 12) * 0.35;
      h.action.noteT -= dt;
      if (h.action.noteT <= 0) {
        h.action.noteT = 0.2;
        sound.burst(0.035, 2400 + Math.random() * 2200, 0.07);
      }
    }
    if (h.action.t >= h.action.dur) {
      const a = h.action;
      h.action = null;
      a.done();
    }
  } else if (h.queue.length) {
    const st = h.queue[0];
    if (st.type === 'walk') {
      const d = st.x - h.x;
      if (Math.abs(d) < 0.02) {
        h.x = st.x;
        h.queue.shift();
        if (h.queue[0]?.type !== 'walk') h.spd = 0;
      } else {
        if (Math.sign(d) !== h.facing) h.spd = Math.min(h.spd, 1.2);
        h.facing = Math.sign(d);
        // ease in, and ease out over the last half unit
        h.spd = Math.min(4.3, h.spd + 14 * dt);
        const v = Math.max(1.0, Math.min(h.spd, Math.abs(d) * 6));
        h.x += Math.sign(d) * Math.min(Math.abs(d), v * dt);
        walking = true;
      }
    } else {
      const ty = FLOORS[st.floor].y;
      const d = ty - h.y;
      if (Math.abs(d) < 0.02) {
        h.y = ty;
        h.floor = st.floor;
        h.queue.shift();
        h.spd = 1.5;
      } else {
        h.y += Math.sign(d) * Math.min(Math.abs(d), 3.4 * dt);
        h.creakT = (h.creakT || 0) - dt;
        if (h.creakT <= 0) {
          h.creakT = 0.5;
          sound.play('creak', { vol: 0.12, rate: 1.1 });
        }
      }
    }
  } else if (h.onArrive) {
    const cb = h.onArrive;
    h.onArrive = null;
    cb();
  }
  let bob = 0;
  if (walking) {
    h.walkT += dt * (6 + h.spd * 1.2);
    const f = [1, 0, 2, 0][Math.floor(h.walkT) % 4];
    if (f !== 0 && f !== h.lastStep) sound.play('footstep', { vol: 0.13, rate: 1.15 });
    h.lastStep = f;
    h.sprite.setFrame(f);
    bob = f === 0 ? 0.04 : 0;
  } else {
    h.sprite.setFrame(0);
    if (h.action) bob = Math.abs(Math.sin(t * (h.action.kind === 'lullaby' ? 4 : 10))) * 0.05;
    else bob = Math.sin(t * 2) * 0.008;
  }
  h.group.position.set(h.x, h.y + bob, 0.45);
  h.group.scale.set(h.facing * HS, HS, 1);
  findik.mesh.position.set(-0.22, h.sprite.h - 0.22 + (Math.sin(t * 3.1) > 0.95 ? 0.03 : 0), 0.02);
  lanternL.intensity = 1.7 * (0.92 + 0.08 * Math.sin(t * 11));
  hazelShadow.position.set(h.x, h.y + 0.012, 0.45);
  hazelShadow.scale.setScalar(1 - bob * 3);
  hazelShadow.visible = Math.abs(h.y - FLOORS[h.floor].y) < 0.05;
}

function updateGuests(t) {
  const snoring = game.events.snore && !calm();
  const bs = game.guests.bear;
  const ph = snoring ? (t % 3.2) / 3.2 : (t % 4.6) / 4.6;
  G3.bear.setFrame(ph < 0.45 ? 1 : 0);
  G3.bear.mesh.scale.x = bearTurned ? -1 : 1;
  G3.bear.mesh.position.y = SEATS.bear[1] + (bs.state === 'awake' ? Math.abs(Math.sin(t * 6)) * 0.1 : 0);

  const hs = game.guests.hedgehog;
  G3.hedgehog.setFrame((t % 3.6) / 3.6 < 0.5 ? 1 : 0);
  G3.hedgehog.mesh.position.x = SEATS.hedgehog[0] + (hs.state === 'stir' ? Math.sin(t * 40) * 0.025 : 0);
  G3.hedgehog.mesh.position.y = SEATS.hedgehog[1] + (hs.state === 'awake' ? Math.abs(Math.sin(t * 7)) * 0.12 : 0);

  for (const id of ['batL', 'batR']) {
    const s = G3[id], st = game.guests[id];
    const fast = st.state === 'awake' ? 14 : st.state === 'stir' ? 7 : 0;
    s.setFrame(fast ? (Math.sin(t * fast) > 0 ? 1 : 0) : 0);
    s.mesh.rotation.z = st.state === 'awake' ? Math.sin(t * 5) * 0.18 : Math.sin(t * 0.8 + (id === 'batL' ? 0 : 2)) * 0.035;
  }
  G3.nine.setFrame((t % 5.2) / 5.2 < 0.5 ? 1 : 0);
  G3.tortoise.setFrame((t % 6.5) / 6.5 < 0.5 ? 1 : 0);
  G3.frog.setFrame((t % 2.8) / 2.8 < 0.4 ? 1 : 0);
  for (const id in G3) G3[id].mesh.material.emissiveIntensity = hovered === id ? 0.55 : id === 'nine' ? 0.3 : 0.22;
}

const camT = new THREE.Vector3(0, 4.7, 40);
const ease = (k) => k * k * (3 - 2 * k);
function updateCamera(dt, t) {
  const sway = settings.camSway ? 1 : 0;
  const aspect = innerWidth / innerHeight;
  const half = THREE.MathUtils.degToRad(camera.fov) / 2;
  const wide = aspect >= 1.2;
  const tall = aspect < 0.9; // phone held upright: show every floor, follow Hazel sideways
  const HW = wide ? 18.6 : 11.8; // half the width to keep in view
  const full = tall ? 9.8 / Math.tan(half) : Math.max(9.4 / Math.tan(half), HW / (Math.tan(half) * aspect));
  const fullInn = Math.max(9.4 / Math.tan(half), 11.8 / (Math.tan(half) * aspect));
  // a dragged view drifts back to Hazel a little while after the finger lifts
  panIdle += dt;
  if (!drag && panIdle > 2.5) panX *= 1 - Math.min(1, dt * 1.8);
  if (mode !== 'night' && mode !== 'paused') panX = 0;
  const halfW = 9.8 * aspect * zoom;
  const cx = tall
    ? clamp(hazel.x + panX, -8 + halfW, GARDEN.fence + 1 - halfW)
    : clamp((wide ? 9.0 : clamp(hazel.x * 0.9, 0, GARDEN.fence - 11.8)) + panX, -12, GARDEN.fence + 4);
  zoom += (zoomTarget - zoom) * Math.min(1, dt * 6);
  const k = (1 - zoom) / (1 - 0.42); // 0 = whole inn, 1 = close on Hazel
  let dist = full * zoom;
  let tx = tall ? cx : lerp(cx + (hazel.x - cx) * (wide ? 0.04 : 0.1), hazel.x + panX, k);
  let ty = tall ? lerp(4.3, hazel.y + 1.1, k) : lerp(4.7 + (hazel.y + 0.8 - 4.7) * 0.1, hazel.y + 1.1, k);
  if (mode === 'menu') {
    // slow drift, the inn framed to the right of the menu column
    if (aspect < 0.9) {
      // tall screen: the sign hangs at the top, the inn sits below it
      // the inn fills the lower half of the screen, the whole width of it in view
      const th = Math.tan(half);
      dist = Math.max(18 / th, 7.9 / (th * aspect));
      tx = sway * Math.sin(t * 0.08) * 0.3;
      ty = 4.65 + 0.44 * dist * th + sway * Math.sin(t * 0.05) * 0.2;
    } else {
      tx = -4.6 + sway * Math.sin(t * 0.08) * 0.6;
      ty = 4.6 + sway * Math.sin(t * 0.05) * 0.3;
      dist = fullInn * 1.02;
    }
  } else if (mode === 'credits') {
    [tx, ty, dist] = credits.shot();
    // tall screens see less sideways: back off so each shot keeps its width
    dist *= Math.max(1, 1.3 / aspect);
    tx += sway * Math.sin(t * 0.1) * 0.15;
  } else if (mode === 'intro') {
    const e = ease(Math.min(1, introT / 4));
    tx = lerp(hazel.x, tx, e);
    ty = lerp(hazel.y + 1.2, ty, e);
    dist *= 0.42 + 0.58 * e;
  } else if (mode === 'morning') {
    ty = 5.4 + dawn * 2;
    dist = full * (1 + dawn * 0.12);
  }
  const follow = settings.camSpeed === 'snappy' ? 5.5 : 2.4;
  const f = mode === 'credits' ? 1 : Math.min(1, dt * (mode === 'intro' ? 6 : follow));
  camT.x += (tx - camT.x) * f;
  camT.y += (ty - camT.y) * f;
  camT.z += (dist - camT.z) * f;
  scene.fog.near = camT.z + 6;
  scene.fog.far = camT.z + 80;
  camera.far = camT.z + 340;
  camera.updateProjectionMatrix();
  shake = Math.max(0, shake - dt * 1.6);
  const sk = shake * shake * 0.35;
  const sx = (Math.random() - 0.5) * sk, sy = (Math.random() - 0.5) * sk;
  camera.position.set(camT.x + sway * Math.sin(t * 0.13) * 0.25 + sx, camT.y + 0.7 + sy, camT.z);
  camera.lookAt(camT.x + sx, camT.y + sy, 0);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
applyQuality();

let lastX = 0;
const floorVol = (f) => 1 / (1 + Math.abs(hazel.floor - f) * 1.6);
// how loud a garden sound is, from where Hazel stands
const near = (x) => (hazel.floor === 2 ? 1 / (1 + Math.abs(hazel.x - x) * 0.16) : 0.35 * floorVol(2));
const guestHead = {
  bear: () => [SEATS.bear[0], 6.5, -0.25],
  hedgehog: () => [SEATS.hedgehog[0], 5.95, -0.6],
  batL: () => [SEATS.batL[0], 8.55, -0.6],
  batR: () => [SEATS.batR[0], 8.55, -0.6],
};
const EVENT_AT = {
  snore: [GARDEN.den.x - 1.3, 6.1, 0],
  leak: [GARDEN.box.x0 + 0.45, 10.55, 0.2],
  drip: [GARDEN.hog.x + 0.6, 5.85, 0.2],
};

const perf = { t: 0, n: 0, drops: 0, rest: 0 };
function watchFrameRate(raw) {
  if (document.hidden || mode === 'credits' || raw > 0.25) {
    perf.t = perf.n = 0;
    return;
  }
  perf.rest = Math.max(0, perf.rest - raw);
  perf.t += raw;
  perf.n++;
  if (perf.t < 5) return;
  const fps = perf.n / perf.t;
  perf.t = perf.n = 0;
  if (fps < 34 && settings.quality !== 'low' && perf.drops < 2 && perf.rest <= 0) {
    settings.quality = settings.quality === 'high' ? 'mid' : 'low';
    perf.drops++;
    perf.rest = 4;
    saveSettings();
    applyQuality();
    ui.syncSettings();
  }
}
function frame(now) {
  clock.update(now);
  const raw = clock.getDelta();
  watchFrameRate(raw);
  const dt = Math.min(0.05, raw);
  const t = clock.getElapsed();

  if (mode === 'intro') {
    introT += dt;
    if (introT > 4.3) {
      mode = 'night';
      ui.showHUD(true);
    }
  }
  if (mode === 'night') {
    game.update(dt);
    if (bellows.open) updateBellows(dt);
    if (game.over) startMorning();
  }
  if (mode === 'morning') dawn = Math.min(1, dawn + dt / 3.5);
  gustWind = Math.max(0, gustWind - dt);

  if (mode !== 'paused') updateHazel(dt, t);
  updateGuests(t);
  const sweeping = hazel.action?.kind === 'clean';
  broom.visible = sweeping;
  lcap.visible = lbase.visible = bulb.visible = !sweeping;
  // boots from the snowy garden: crossing the doorstep inward can leave muddy prints
  if (mode === 'night' && hazel.floor === 2 && lastX > 7.3 && hazel.x <= 7.3) game.mudIn();
  lastX = hazel.x;
  world.syncMesses(calm() ? [] : game.messes);
  const live = mode === 'night' || mode === 'paused';
  world.update(dt, t, {
    temp: calm() ? 62 : game.temp,
    leak: game.events.leak && live,
    drip: game.events.drip && live,
    dawn,
    wind: 0.2 + gustWind * 0.9,
    snowRate: (game.diffKey === 'hard' && !calm() ? 1.35 : 1) + gustWind * 0.2,
  });
  sound.update(dt, t, {
    snoring: game.events.snore && mode === 'night',
    snoreVol: near(GARDEN.den.x),
    fireVol: ((calm() ? 62 : game.temp) / 70) * floorVol(2),
    drip: game.events.drip && mode === 'night',
    dripVol: near(GARDEN.hog.x),
    gust: gustWind / 3,
  });
  if (dbg.cam) {
    camera.position.set(...dbg.cam.pos);
    camera.lookAt(...dbg.cam.at);
    camera.far = 400;
    camera.updateProjectionMatrix();
  } else updateCamera(dt, t);
  ui.tickPreview(dt);
  if (mode === 'credits') {
    const at = (x, y, z) => toScreen(x, y, z);
    credits.update(dt, {
      bats: at(GARDEN.box.x0 + 0.7, 9.7, -0.6),
      frog: at(GARDEN.frog[0] + 0.2, GARDEN.frog[1] + 0.4, GARDEN.frog[2]),
      bear: at(SEATS.bear[0] + 0.4, 5.9, 0),
      hazel: at(hazel.x + 0.1, hazel.y + 2.0, 0.3),
    }, sound.musicTime());
  }

  // overlay
  const showLabels = mode === 'night' || mode === 'paused';
  const labels = Object.keys(guestHead).map((id) => {
    const [sx, sy] = toScreen(...guestHead[id]());
    const g = game.guests[id];
    return { id, sx, sy, state: g.state, sleep: g.sleep };
  });
  ui.updateLabels(labels, showLabels);
  const marks = [];
  if (showLabels) {
    for (const k in EVENT_AT)
      if (game.events[k]) {
        const [sx, sy] = toScreen(...EVENT_AT[k]);
        marks.push({ id: k, sx, sy, urgent: game.eventAge[k] > 8 });
      }
    for (const m of game.messes) {
      const y = m.kind === 'web' ? m.y - 0.2 : FLOORS[m.floor].y + 1.0;
      const x = m.kind === 'web' ? m.x + (m.x > 0 ? -0.45 : 0.45) : m.x;
      const [sx, sy] = toScreen(x, y, 0.5);
      marks.push({ id: m.id, sx, sy, urgent: false, mess: true });
    }
    if (game.temp < COLD_AT) {
      const [sx, sy] = toScreen(-4.6, 6.6, 0);
      marks.push({ id: 'cold', sx, sy, urgent: game.temp < 30 });
    }
  }
  ui.updateMarkers(marks);
  const [hx, hy] = toScreen(hazel.x, hazel.y + 2.25, 0.45);
  ui.placeBubble(hx, hy, dt);
  ui.setRing(mode === 'night' && !!hazel.action, hazel.action ? hazel.action.t / hazel.action.dur : 0, hx, hy - 4);
  if (mode === 'night') ui.setHUD(game.clock(), game.temp, COLD_AT, HOT_AT, game.progress(), game.tidy);

  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for debugging in the console
window.__inn = { dbg, game, hazel, ui, scene, camera, world, sound, settings, credits, get mode() { return mode; } };
