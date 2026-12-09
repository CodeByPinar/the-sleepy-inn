// DOM overlay: menus, new-game screen, settings, about, pause, HUD, markers, bubble, bellows, morning.
import { STR, genOptions } from './i18n.js';
import { settings, saveSettings, bestScore } from './settings.js';
import { hazelFrames, findikCanvas, LOOKS, OUTFITS } from './pixel.js';
import { fillIcons } from './icons.js';
import { SOCIALS } from './socials.js';

// sign panel and frame colours, for the theme buttons in settings
const THEME_SWATCH = { han: ['#2c4a37', '#6b4428'], kar: ['#dfeaf7', '#aeb7c4'], gece: ['#1c2550', '#3a3d4f'], kizilcik: ['#7c2536', '#4e2a22'] };

const $ = (id) => document.getElementById(id);
const SCREENS = ['menu', 'new', 'wardrobe', 'settings', 'about', 'pause', 'morning'];

export class UI {
  constructor(handlers) {
    this.h = handlers; // onStart, onResume, onRestart, onMainMenu, onAgain, onPause, onSettings, onLook, onScreen, onClick
    this.labels = {};
    this.markers = {};
    this.bubbleT = 0;
    this.lastSay = {};
    this.stack = [];
    this.screen = null;
    this.tip = document.createElement('div');
    this.tip.className = 'tip hidden';
    $('app').appendChild(this.tip);
    this.ring = document.createElement('div');
    this.ring.className = 'ring hidden';
    $('labels').appendChild(this.ring);

    document.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        this.h.onClick?.();
        const to = b.dataset.go;
        if (to === 'back') this.back();
        else this.go(to);
      }),
    );
    $('btn-start').onclick = () => this.h.onStart();
    $('btn-resume').onclick = () => this.h.onResume();
    $('btn-restart').onclick = () => this.h.onRestart();
    $('btn-to-menu').onclick = () => this.h.onMainMenu();
    $('btn-m-menu').onclick = () => this.h.onMainMenu();
    $('btn-again').onclick = () => this.h.onAgain();
    $('btn-pause').onclick = () => this.h.onPause();
    $('name').value = settings.name;
    $('name').addEventListener('input', () => {
      settings.name = $('name').value.trim() || 'Hazel';
      settings.suffix = null;
      this.renderSuffix();
      saveSettings();
    });
    $('btn-random').onclick = () => {
      const r = (n) => Math.floor(Math.random() * n);
      settings.look = { hair: r(LOOKS.hair.length), style: r(LOOKS.styles), scarf: r(LOOKS.scarf.length), skin: r(LOOKS.skin.length), outfit: r(OUTFITS.length) };
      this.renderLook();
    };
    fillIcons();
    this.applyTheme();
    this.buildSettings();
    this.applyTexts();
    this.previewT = 0;
  }

  get lang() {
    return settings.lang;
  }
  t(key, vars = {}) {
    let s = STR[this.lang][key] ?? key;
    if (typeof s !== 'string') return s;
    for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
    return s;
  }
  guestName(id) {
    return STR[this.lang].guests[id];
  }

  // ---------- screens ----------
  go(name, { replace = false } = {}) {
    if (this.screen && !replace && this.screen !== name) this.stack.push(this.screen);
    this.show(name);
  }
  back() {
    this.show(this.stack.pop() || 'menu');
  }
  show(name) {
    for (const s of SCREENS) $(`scr-${s}`).classList.toggle('hidden', s !== name);
    this.screen = name;
    if (name === 'new') {
      $('name').value = settings.name;
      this.renderSuffix();
      this.renderLook();
      this.renderDiff();
      this.renderLength();
    }
    if (name === 'wardrobe') this.renderWardrobe();
    if (name === 'settings') this.syncSettings();
    if (name === 'about') this.renderAbout();
    this.h.onScreen?.(name);
  }
  hideScreens() {
    for (const s of SCREENS) $(`scr-${s}`).classList.add('hidden');
    this.screen = null;
    this.stack = [];
  }

  applyTexts() {
    document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = this.t(el.dataset.t)));
    document.documentElement.lang = this.lang;
    document.title = this.t('title');
    if (this.screen === 'new') {
      this.renderSuffix();
      this.renderLook();
      this.renderDiff();
      this.renderLength();
    }
    if (this.screen === 'about') this.renderAbout();
    if (this.screen === 'wardrobe') this.renderWardrobe();
    this.syncSettings();
  }

  // ---------- new game ----------
  renderSuffix() {
    const row = $('suffix-row');
    if (this.lang !== 'tr') {
      row.style.display = 'none';
      return;
    }
    row.style.display = '';
    const name = settings.name || 'Hazel';
    const opts = genOptions(name);
    if (!settings.suffix || !opts.includes(settings.suffix)) settings.suffix = opts[0];
    const box = $('suffix-opts');
    box.innerHTML = '';
    for (const o of opts) {
      const b = document.createElement('button');
      b.className = 'chip' + (o === settings.suffix ? ' on' : '');
      b.textContent = `${name}'${o} defteri`;
      b.onclick = () => {
        settings.suffix = o;
        saveSettings();
        this.renderSuffix();
      };
      box.appendChild(b);
    }
  }

  renderLook() {
    const L = settings.look;
    const sw = (id, list, key) => {
      const box = $(id);
      box.innerHTML = '';
      list.forEach(([c, d], i) => {
        const b = document.createElement('button');
        b.className = 'swatch' + (L[key] === i ? ' on' : '');
        b.style.background = `linear-gradient(135deg, ${c} 55%, ${d} 55%)`;
        b.onclick = () => {
          L[key] = i;
          this.renderLook();
        };
        box.appendChild(b);
      });
    };
    sw('sw-hair', LOOKS.hair, 'hair');
    sw('sw-scarf', LOOKS.scarf, 'scarf');
    sw('sw-skin', LOOKS.skin, 'skin');
    const st = $('sw-style');
    st.innerHTML = '';
    STR[this.lang].styles.forEach((label, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (L.style === i ? ' on' : '');
      b.textContent = label;
      b.onclick = () => {
        L.style = i;
        this.renderLook();
      };
      st.appendChild(b);
    });
    const on = OUTFITS[(L.outfit ?? 0) % OUTFITS.length];
    $('outfit-name').textContent = STR[this.lang].outfits[on.id][0];
    this.previewFrames = hazelFrames(L);
    this.findik = this.findik || findikCanvas();
    this.drawPreview(0);
    saveSettings();
    this.h.onLook?.();
  }
  drawPreview(frame) {
    const cv = $('hazel-preview');
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, cv.width, cv.height);
    const f = this.previewFrames[frame % this.previewFrames.length];
    const k = 6;
    const w = f.width * k, h = f.height * k;
    const ox = Math.round((cv.width - w) / 2), oy = cv.height - h - 8;
    const g = x.createRadialGradient(cv.width / 2, cv.height * 0.55, 10, cv.width / 2, cv.height * 0.55, 120);
    g.addColorStop(0, 'rgba(255,190,110,0.35)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, cv.width, cv.height);
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.beginPath();
    x.ellipse(cv.width / 2, cv.height - 9, w * 0.38, 6, 0, 0, Math.PI * 2);
    x.fill();
    x.drawImage(f, ox, oy, w, h);
    // Fındık sits on her head (same spot as in the 3D scene: 0.22 units below the top, 0.22 back)
    const fw = this.findik.width * k, fh = this.findik.height * k;
    x.drawImage(this.findik, Math.round(cv.width / 2 - 3 * k - fw / 2), oy + 3 * k - fh, fw, fh);
  }
  // ---------- wardrobe: outfits on little mannequins behind shop glass ----------
  renderWardrobe() {
    const L = settings.look;
    const box = $('vitrin');
    box.innerHTML = '';
    this.vitrin = OUTFITS.map((o, i) => {
      const [name, desc] = STR[this.lang].outfits[o.id];
      const b = document.createElement('button');
      b.className = 'vt-card' + ((L.outfit ?? 0) === i ? ' on' : '');
      b.innerHTML = `<span class="vt-glass"><span class="vt-lamp"></span><canvas width="80" height="128"></canvas><span class="vt-shine"></span><span class="vt-ribbon">${this.t('worn')}</span></span><span class="vt-sill"></span><span class="vt-tag"><b>${name}</b><i>${desc}</i></span>`;
      b.onclick = () => {
        this.h.onClick?.();
        L.outfit = i;
        this.renderLook();
        this.renderWardrobe();
        this.vitrin[i].el.classList.add('pop');
      };
      const card = { el: b, cv: b.querySelector('canvas'), frames: hazelFrames({ ...L, outfit: i }), f: -1 };
      box.appendChild(b);
      this.drawMannequin(card, 0);
      return card;
    });
  }
  drawMannequin(card, frame) {
    if (card.f === frame) return;
    card.f = frame;
    const cv = card.cv, x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, cv.width, cv.height);
    const k = 4;
    // round wooden pedestal
    x.fillStyle = '#3a2414';
    x.beginPath();
    x.ellipse(cv.width / 2, cv.height - 9, 30, 7, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#7a5030';
    x.beginPath();
    x.ellipse(cv.width / 2, cv.height - 12, 30, 7, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#9a6a40';
    x.beginPath();
    x.ellipse(cv.width / 2, cv.height - 13, 24, 4.5, 0, 0, Math.PI * 2);
    x.fill();
    const f = card.frames[frame % card.frames.length];
    const w = f.width * k, h = f.height * k;
    x.drawImage(f, Math.round((cv.width - w) / 2), cv.height - 13 - h + k, w, h);
  }
  tickPreview(dt) {
    if (this.screen === 'wardrobe' && this.vitrin) {
      this.previewT += dt;
      const walk = [0, 1, 0, 2];
      for (const c of this.vitrin) {
        const live = c.el.matches(':hover') || c.el.classList.contains('on');
        this.drawMannequin(c, live ? walk[Math.floor(this.previewT * (c.el.matches(':hover') ? 6 : 2.5)) % 4] : 0);
      }
      return;
    }
    if (this.screen !== 'new') return;
    this.previewT += dt;
    const seq = [0, 0, 0, 0, 1, 0, 2, 0];
    this.drawPreview(seq[Math.floor(this.previewT * 4) % seq.length]);
  }

  renderDiff() {
    const box = $('diff-cards');
    box.innerHTML = '';
    for (const k of ['easy', 'normal', 'hard']) {
      const [name, desc] = STR[this.lang].diff[k];
      const best = bestScore(k);
      const b = document.createElement('button');
      b.className = 'diff' + (settings.difficulty === k ? ' on' : '') + ` d-${k}`;
      b.innerHTML = `<span class="dname">${name}</span><span class="ddesc">${desc}</span>${best != null ? `<span class="dbest">${this.t('best')}: ${this.pct(best)}</span>` : ''}`;
      b.onclick = () => {
        settings.difficulty = k;
        saveSettings();
        this.renderDiff();
      };
      box.appendChild(b);
    }
  }
  renderLength() {
    const box = $('len-cards');
    box.innerHTML = '';
    for (const k of ['short', 'medium', 'long']) {
      const [name, desc] = STR[this.lang].lengths[k];
      const b = document.createElement('button');
      b.className = 'len' + (settings.nightLength === k ? ' on' : '');
      b.innerHTML = `<span class="lmoon m-${k}"></span><span class="lname">${name}</span><span class="ldesc">${desc}</span>`;
      b.onclick = () => {
        settings.nightLength = k;
        saveSettings();
        this.renderLength();
      };
      box.appendChild(b);
    }
  }
  pct(n) {
    return this.lang === 'tr' ? `%${n}` : `${n}%`;
  }
  genitive() {
    return this.lang === 'tr' ? `${settings.name}'${settings.suffix || genOptions(settings.name)[0]}` : `${settings.name}'s`;
  }

  // ---------- settings ----------
  buildSettings() {
    const seg = (id, opts, key, after) => {
      const box = $(id);
      box._key = key;
      box.innerHTML = '';
      for (const val of opts) {
        const b = document.createElement('button');
        b.className = 'chip';
        b.dataset.val = String(val);
        b.onclick = () => {
          settings[key] = val;
          saveSettings();
          this.syncSettings();
          after?.();
          this.h.onSettings?.(key);
        };
        box.appendChild(b);
      }
    };
    seg('set-lang', ['tr', 'en'], 'lang', () => this.applyTexts());
    seg('set-theme', ['han', 'kar', 'gece', 'kizilcik'], 'theme', () => this.applyTheme());
    seg('set-quality', ['low', 'mid', 'high'], 'quality');
    seg('set-camera', ['overview', 'follow', 'close'], 'camera');
    seg('set-camSpeed', ['smooth', 'snappy'], 'camSpeed');
    seg('set-camSway', [true, false], 'camSway');
    seg('set-shake', [true, false], 'shake');
    seg('set-hints', [true, false], 'hints');
    for (const k of ['master', 'sfx', 'ambience']) {
      $(`set-${k}`).addEventListener('input', (e) => {
        settings[k] = Number(e.target.value);
        saveSettings();
        this.h.onSettings?.(k);
      });
    }
  }
  syncSettings() {
    const label = {
      'set-lang': (v) => (v === 'tr' ? 'Türkçe' : 'English'),
      'set-quality': (v) => STR[this.lang].qualities[v],
      'set-shake': (v) => this.t(v ? 'on' : 'off'),
      'set-hints': (v) => this.t(v ? 'on' : 'off'),
      'set-camSway': (v) => this.t(v ? 'on' : 'off'),
      'set-camera': (v) => STR[this.lang].cameras[v],
      'set-camSpeed': (v) => STR[this.lang].camSpeeds[v],
    };
    for (const id in label) {
      const box = $(id);
      for (const b of box.children) {
        const v = b.dataset.val === 'true' ? true : b.dataset.val === 'false' ? false : b.dataset.val;
        b.textContent = label[id](v);
        b.classList.toggle('on', settings[box._key] === v);
      }
    }
    for (const b of $('set-theme').children) {
      const [p, f] = THEME_SWATCH[b.dataset.val];
      b.innerHTML = `<i class="tsw" style="background:linear-gradient(135deg, ${p} 55%, ${f} 55%)"></i>${STR[this.lang].themes[b.dataset.val]}`;
      b.classList.toggle('on', settings.theme === b.dataset.val);
    }
    for (const k of ['master', 'sfx', 'ambience']) $(`set-${k}`).value = settings[k];
  }

  applyTheme() {
    document.body.dataset.theme = settings.theme;
  }

  renderAbout() {
    const S = STR[this.lang];
    $('about-body').innerHTML = `
      ${S.aboutBody.map((p) => `<p>${p}</p>`).join('')}
      <h3>${S.madeBy}</h3><p class="makers">${S.makers}</p>
      ${(() => {
        const links = SOCIALS.filter((s) => s.url.startsWith('https://') || s.url.startsWith('http://'));
        return links.length
          ? `<div class="socials">${links.map((s) => `<a class="soc" href="${s.url}" target="_blank" rel="noopener noreferrer" style="--c:${s.color}"><span class="dot"></span>${s.name}</a>`).join('')}</div>`
          : '';
      })()}
      <h3>${S.credits}</h3><ul>${S.creditLines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <p class="ver">${S.version}</p>`;
  }

  // ---------- markers over guests ----------
  makeLabel(id) {
    const el = document.createElement('div');
    el.className = 'glabel';
    el.innerHTML = '<div class="ico"></div><div class="bar"><div class="fill"></div></div>';
    $('labels').appendChild(el);
    return (this.labels[id] = { el, ico: el.querySelector('.ico'), fill: el.querySelector('.fill'), state: null });
  }
  updateLabels(items, visible) {
    for (const it of items) {
      const L = this.labels[it.id] || this.makeLabel(it.id);
      L.el.style.display = visible ? '' : 'none';
      if (!visible) continue;
      L.el.style.transform = `translate(${it.sx}px, ${it.sy}px) translate(-50%, -100%)`;
      if (L.state !== it.state) {
        L.state = it.state;
        L.el.dataset.state = it.state;
        L.ico.innerHTML =
          it.state === 'awake' ? '?' : it.state === 'stir' ? '!' : it.state === 'calming' ? '♪' : '<span>z</span><span>z</span><span>z</span>';
      }
      L.fill.style.width = `${Math.max(0, it.sleep)}%`;
      L.fill.style.background = it.sleep > 60 ? '#7bc96f' : it.sleep > 30 ? '#e8c14d' : '#e0664f';
    }
  }
  // pulsing "!" over each active trouble; pinned to the screen edge when off-screen
  updateMarkers(list) {
    const seen = new Set();
    const pad = 34, W = innerWidth, H = innerHeight;
    for (const m of list) {
      seen.add(m.id);
      let el = this.markers[m.id];
      if (!el) {
        el = document.createElement('div');
        el.className = `emark k-${m.id}${m.mess ? ' mess' : ''}`;
        el.innerHTML = m.mess ? '<span data-icon="broom"></span>' : '<span>!</span>';
        if (m.mess) fillIcons(el);
        el.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.h.onMarker?.(m.id);
        });
        $('labels').appendChild(el);
        this.markers[m.id] = el;
      }
      let { sx, sy } = m;
      const off = sx < pad || sx > W - pad || sy < pad + 40 || sy > H - pad;
      sx = Math.max(pad, Math.min(W - pad, sx));
      sy = Math.max(pad + 40, Math.min(H - pad, sy));
      el.classList.toggle('edge', off);
      el.classList.toggle('urgent', m.urgent);
      el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
    }
    for (const id in this.markers)
      if (!seen.has(id)) {
        this.markers[id].remove();
        delete this.markers[id];
      }
  }
  setRing(show, k = 0, sx = 0, sy = 0) {
    this.ring.classList.toggle('hidden', !show);
    if (!show) return;
    this.ring.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    this.ring.style.setProperty('--p', `${Math.round(k * 100)}%`);
  }
  ripple(x, y, good = true) {
    const r = document.createElement('div');
    r.className = 'ripple' + (good ? '' : ' bad');
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    $('labels').appendChild(r);
    setTimeout(() => r.remove(), 600);
  }

  // ---------- Fındık's bubble ----------
  say(text, hint = '', { force = false, time = 4.2 } = {}) {
    const now = performance.now();
    if (!force && this.lastSay[text] && now - this.lastSay[text] < 7000) return false;
    this.lastSay[text] = now;
    $('bubble-text').textContent = text;
    $('bubble-hint').textContent = hint;
    $('bubble-hint').style.display = hint ? '' : 'none';
    const b = $('bubble');
    b.classList.remove('hidden', 'pop');
    void b.offsetWidth;
    b.classList.add('pop');
    this.bubbleT = time + (hint ? 1.5 : 0);
    return true;
  }
  placeBubble(sx, sy, dt) {
    $('bubble').style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    if (this.bubbleT > 0) {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) $('bubble').classList.add('hidden');
    }
  }
  hideBubble() {
    this.bubbleT = 0;
    $('bubble').classList.add('hidden');
  }

  hover(data, x, y) {
    if (!data) {
      this.tip.classList.add('hidden');
      return;
    }
    const k = data.kind;
    this.tip.textContent =
      k === 'mess' ? STR[this.lang].messNames[data.mess] : k === 'stove' ? this.t('stoveName') : k === 'crack' ? this.t('crackName') : k === 'drip' ? this.t('dripName') : data.id === 'desk' ? this.t('deskName') : this.guestName(data.id);
    this.tip.style.transform = `translate(${x + 16}px, ${y + 14}px)`;
    this.tip.classList.remove('hidden');
  }

  // ---------- HUD ----------
  showHUD(v) {
    $('hud').classList.toggle('hidden', !v);
    $('btn-pause').classList.toggle('hidden', !v);
  }
  setHUD(clock, temp, coldAt, hotAt, progress, tidy = 100) {
    $('tidy-fill').style.width = `${tidy}%`;
    $('tidy-box').classList.toggle('low', tidy < 60);
    $('clock').textContent = clock;
    $('temp-mark').style.left = `${Math.max(0, Math.min(100, temp))}%`;
    $('temp-box').classList.toggle('cold', temp < coldAt);
    $('temp-box').classList.toggle('hot', temp > hotAt);
    $('night-fill').style.width = `${progress * 100}%`;
  }

  // ---------- bellows ----------
  showBellows(v) {
    $('bellows').classList.toggle('hidden', !v);
  }
  setBellows(needle, c, half, prog, holding) {
    const P = (v) => {
      const a = Math.PI * (1 - v);
      return [100 + 80 * Math.cos(a), 100 - 80 * Math.sin(a)];
    };
    const [x0, y0] = P(Math.max(0, c - half)), [x1, y1] = P(Math.min(1, c + half));
    $('dial-zone').setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)} A80 80 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`);
    const a = Math.PI * (1 - needle);
    $('dial-needle').setAttribute('x2', (100 + 66 * Math.cos(a)).toFixed(1));
    $('dial-needle').setAttribute('y2', (100 - 66 * Math.sin(a)).toFixed(1));
    $('bellows-prog').style.width = `${prog * 100}%`;
    $('bellows').classList.toggle('pump', holding);
    $('dial').classList.toggle('in', Math.abs(needle - c) < half);
  }

  // ---------- captions, notes, fades ----------
  caption(a, b) {
    const c = $('caption');
    c.innerHTML = `<p>${a}</p><p class="b">${b}</p>`;
    c.classList.remove('hidden', 'show');
    void c.offsetWidth;
    c.classList.add('show');
    clearTimeout(this.capT);
    this.capT = setTimeout(() => c.classList.add('hidden'), 4300);
  }
  note(sx, sy) {
    const n = document.createElement('div');
    n.className = 'note';
    n.textContent = Math.random() < 0.5 ? '♪' : '♫';
    n.style.left = `${sx + (Math.random() - 0.5) * 34}px`;
    n.style.top = `${sy}px`;
    $('labels').appendChild(n);
    setTimeout(() => n.remove(), 1700);
  }
  fade(on) {
    $('fade').classList.toggle('on', on);
  }

  // ---------- morning ----------
  showMorning(sum, isBest, best) {
    const L = $('guest-list');
    L.innerHTML = '';
    for (const g of sum.list) {
      const row = document.createElement('div');
      row.className = 'grow';
      row.innerHTML = `<span class="gname">${this.guestName(g.id)}</span><span class="stars">${'★'.repeat(g.stars)}${'☆'.repeat(3 - g.stars)}</span><span class="wk">${g.wakes ? `${g.wakes} ${this.t('wakes')}` : '—'}</span>`;
      L.appendChild(row);
    }
    const v = STR[this.lang].verdicts;
    $('verdict').textContent = v[sum.peace >= 88 ? 3 : sum.peace >= 70 ? 2 : sum.peace >= 45 ? 1 : 0];
    $('night-of').textContent = `${this.t('nightOf', { gen: this.genitive() })} · ${STR[this.lang].diff[sum.difficulty][0]}`;
    $('score-row').innerHTML = `
      <div><span class="k">${this.t('peace')}</span><span class="v">${this.pct(sum.peace)}</span></div>
      <div><span class="k">${this.t('fixedLabel')}</span><span class="v">${sum.fixed}</span></div>
      <div><span class="k">${this.t('tidyLabel')}</span><span class="v">${this.pct(sum.tidy ?? 100)}</span></div>
      <div><span class="k">${this.t('best')}</span><span class="v">${this.pct(best)}${isBest ? ` <em>${this.t('newBest')}</em>` : ''}</span></div>`;
    this.go('morning', { replace: true });
  }
}
