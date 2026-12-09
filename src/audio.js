// Placeholder sound, synthesised with Web Audio until Suno music and CC0 effects are in.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.vol = { master: 0.8, sfx: 0.8, ambience: 0.7 };
  }

  // master → (effects, ambience)
  setVolumes(v) {
    Object.assign(this.vol, v);
    if (!this.ctx) return;
    const n = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master * 0.9, n, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, n, 0.05);
    this.ambBus.gain.setTargetAtTime(this.vol.ambience, n, 0.05);
  }

  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.setVolumes({});

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;

    // wind outside
    const wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    this.windF = ctx.createBiquadFilter();
    this.windF.type = 'bandpass';
    this.windF.frequency.value = 380;
    this.windF.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0.06;
    wind.connect(this.windF).connect(wg).connect(this.ambBus);
    this.windG = wg;
    wind.start();

    // the bear's snore: each breath is rendered ahead of time from a soft-palate flutter
    // (a jittery 25-35 Hz pulse train) through throat and nose resonances, then a breathy exhale
    this.snoreBus = ctx.createGain();
    this.snoreBus.gain.value = 0;
    this.snoreLP = ctx.createBiquadFilter();
    this.snoreLP.type = 'lowpass';
    this.snoreLP.frequency.value = 4000;
    this.snoreBus.connect(this.snoreLP).connect(this.ambBus);
    const verb = ctx.createConvolver();
    verb.buffer = this.roomIR(0.9);
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    this.snoreLP.connect(verb).connect(wet).connect(this.ambBus);
    this.inhales = Array.from({ length: 5 }, () => this.renderInhale());
    this.exhales = Array.from({ length: 4 }, () => this.renderExhale());
    this.snoreK = -1;

    this.nextCrackle = 0;
    this.nextDrip = 0;
    this.loadSamples();
  }

  // Music (the opening credits' music box tune): fetched early, decoded once the sound is on,
  // played straight into the master so the volume slider and mute apply.
  loadMusic(url) {
    this.musicData = this.musicData || fetch(url).then((r) => r.arrayBuffer());
    return this.musicData;
  }
  // at(): where to start in the tune, in seconds (so a late decode still lines up with the picture)
  async playMusic(url, vol = 0.6, at = () => 0) {
    if (!this.ctx) return;
    const data = await this.loadMusic(url);
    this.musicBuf = this.musicBuf || (await this.ctx.decodeAudioData(data.slice(0)));
    const offset = Math.max(0, at());
    if (offset >= this.musicBuf.duration - 0.5) return;
    this.stopMusic(0);
    const s = this.ctx.createBufferSource();
    s.buffer = this.musicBuf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(g).connect(this.master);
    s.start(0, offset);
    this.music = { s, g, t0: this.ctx.currentTime - offset };
    s.onended = () => {
      if (this.music?.s === s) this.music = null;
    };
  }
  // seconds into the tune right now (the audio clock never drifts), or null when none is playing
  musicTime() {
    return this.music && this.ctx ? this.ctx.currentTime - this.music.t0 : null;
  }
  stopMusic(fade = 1) {
    const m = this.music;
    if (!m || !this.ctx) return;
    this.music = null;
    const n = this.ctx.currentTime;
    m.g.gain.cancelScheduledValues(n);
    m.g.gain.setValueAtTime(m.g.gain.value, n);
    m.g.gain.linearRampToValueAtTime(0, n + fade);
    m.s.stop(n + fade + 0.05);
  }

  // Kenney RPG Audio (CC0) one-shots
  loadSamples() {
    this.samples = {};
    const names = ['footstep00', 'footstep01', 'footstep02', 'footstep03', 'footstep04', 'creak1', 'creak2', 'creak3', 'cloth1', 'cloth2', 'cloth3',
      'bookOpen', 'bookFlip1', 'bookClose', 'doorOpen_1', 'doorClose_1', 'metalPot1', 'metalLatch', 'chop', 'dropLeather'];
    const base = `${import.meta.env.BASE_URL}sfx/`;
    for (const n of names)
      fetch(`${base}${n}.ogg`)
        .then((r) => r.arrayBuffer())
        .then((b) => this.ctx.decodeAudioData(b))
        .then((buf) => (this.samples[n] = buf))
        .catch(() => {});
  }

  // name may be a prefix ("footstep") to pick one of several at random
  play(name, { vol = 0.5, rate = 1, jitter = 0.06 } = {}) {
    if (!this.ctx) return;
    const pool = this.samples[name] ? [name] : Object.keys(this.samples).filter((k) => k.startsWith(name));
    if (!pool.length) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.samples[pool[Math.floor(Math.random() * pool.length)]];
    s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * jitter);
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(g).connect(this.sfxBus);
    s.start();
  }

  setMuted(m) {
    this.muted = m;
    this.setVolumes({});
  }

  burst(vol, freq, dur = 0.03) {
    const c = this.ctx;
    if (!c) return;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = freq;
    const g = c.createGain();
    const n = c.currentTime;
    g.gain.setValueAtTime(vol, n);
    g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    s.connect(f).connect(g).connect(this.ambBus);
    s.start(n, Math.random() * 1.5, dur + 0.02);
  }

  tone(freq, dur, { type = 'triangle', vol = 0.1, when = 0, slide = 0 } = {}) {
    const c = this.ctx;
    if (!c) return;
    const n = c.currentTime + when;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, n);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, n + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, n);
    g.gain.exponentialRampToValueAtTime(vol, n + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(n);
    o.stop(n + dur + 0.05);
  }

  tap() {
    this.tone(660, 0.07, { type: 'square', vol: 0.025 });
  }
  chime() {
    [784, 988, 1319].forEach((f, i) => this.tone(f, 0.5, { vol: 0.06, when: i * 0.09, type: 'sine' }));
  }
  alert() {
    this.tone(880, 0.12, { vol: 0.04 });
    this.tone(660, 0.16, { vol: 0.04, when: 0.12 });
  }
  lullaby() {
    [523, 659, 784, 659, 587, 523, 587, 659].forEach((f, i) => this.tone(f, 0.42, { vol: 0.07, when: i * 0.28, type: 'sine' }));
  }

  // ---------- snore rendering ----------
  roomIR(sec) {
    const sr = this.ctx.sampleRate, n = Math.floor(sr * sec);
    const b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / sr) * 7) * (i < sr * 0.008 ? 0.2 : 1);
    }
    return b;
  }
  // RBJ band-pass (0 dB peak), applied in place into out with a weight
  static bp(src, out, sr, f, q, w) {
    const w0 = (2 * Math.PI * f) / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al;
    const b0 = al / a0, b2 = -al / a0, a1 = (-2 * Math.cos(w0)) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < src.length; i++) {
      const x = src[i], y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1, x1 = x, y2 = y1, y1 = y;
      out[i] += y * w;
    }
  }
  toBuffer(arr) {
    let peak = 0;
    for (const v of arr) peak = Math.max(peak, Math.abs(v));
    const b = this.ctx.createBuffer(1, arr.length, this.ctx.sampleRate);
    const d = b.getChannelData(0), k = 0.9 / (peak || 1);
    for (let i = 0; i < arr.length; i++) d[i] = arr[i] * k;
    return b;
  }
  renderInhale() {
    const sr = this.ctx.sampleRate, dur = 1.2 + Math.random() * 0.3, n = Math.floor(sr * dur);
    const ex = new Float32Array(n), R = Math.random;
    const env = (x) => Math.pow(Math.min(1, x / 0.32), 1.6) * (1 - Math.pow(Math.max(0, (x - 0.62) / 0.38), 1.4));
    const base = 19 + R() * 6, rise = 0.1 + R() * 0.15, pl = Math.floor(sr * 0.014);
    // the flutter: each pulse a short decaying burst, its timing and strength a little off
    for (let i = 0; i < n; ) {
      const x = i / n, e = env(x);
      const amp = e * (0.65 + 0.35 * R());
      for (let j = 0; j < pl && i + j < n; j++) ex[i + j] += amp * (j < sr * 0.0015 ? 1.4 : 0) + amp * (R() * 2 - 1) * Math.exp(-j / (sr * 0.004));
      const f = base * (1 + rise * Math.sin(Math.PI * x)) * (1 + (R() - 0.5) * 0.16);
      i += Math.floor(sr / f);
    }
    for (let i = 0; i < n; i++) ex[i] += env(i / n) * 0.16 * (R() * 2 - 1); // the air itself
    const out = new Float32Array(n), B = Sound.bp;
    B(ex, out, sr, 95 + R() * 25, 1.1, 1.0); // chest
    B(ex, out, sr, 290 + R() * 70, 2.4, 0.95); // throat
    B(ex, out, sr, 680 + R() * 160, 3.0, 0.5); // mouth
    B(ex, out, sr, 1500 + R() * 400, 4.0, 0.14); // nose
    return this.toBuffer(out);
  }
  renderExhale() {
    const sr = this.ctx.sampleRate, dur = 1.0 + Math.random() * 0.3, n = Math.floor(sr * dur);
    const ex = new Float32Array(n), R = Math.random, lips = R() < 0.5, lf = 14 + R() * 8;
    for (let i = 0; i < n; i++) {
      const x = i / n, ts = i / sr;
      let e = Math.min(1, x / 0.08) * Math.pow(1 - x, 1.8);
      if (lips && ts < 0.4) e *= 0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * lf * ts)) * (1 + (1 - ts / 0.4));
      ex[i] = e * (R() * 2 - 1);
    }
    const out = new Float32Array(n), B = Sound.bp;
    B(ex, out, sr, 520 + R() * 120, 0.9, 1.0);
    B(ex, out, sr, 1250 + R() * 250, 1.6, 0.45);
    B(ex, out, sr, 180, 1.0, 0.35);
    return this.toBuffer(out);
  }
  playBuf(buf, vol, rate) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(g).connect(this.snoreBus);
    s.start();
  }

  update(dt, t, s) {
    if (!this.ctx) return;
    const n = this.ctx.currentTime;
    this.windF.frequency.setTargetAtTime(330 + 110 * Math.sin(t * 0.31) + 50 * Math.sin(t * 1.3), n, 0.2);
    this.windG.gain.setTargetAtTime(0.06 + (s.gust || 0) * 0.14, n, 0.3);
    // breaths on the same 3.2 s cycle as the bear's animation: inhale-snore, then exhale
    const ph = (t % 3.2) / 3.2, k = Math.floor(t / 3.2);
    const sv = s.snoring ? s.snoreVol : 0;
    this.snoreBus.gain.setTargetAtTime(sv ? 0.42 * sv : 0, n, sv ? 0.05 : 0.18);
    this.snoreLP.frequency.setTargetAtTime(450 + 4200 * sv * sv, n, 0.2); // muffled through the floors
    if (k !== this.snoreK) {
      this.snoreK = k;
      this.exhaled = false;
      if (s.snoring && ph < 0.08) {
        const pick = this.inhales[Math.floor(Math.random() * this.inhales.length)];
        this.playBuf(pick, 0.85 + Math.random() * 0.3, 0.9 + Math.random() * 0.14);
      }
    }
    if (s.snoring && !this.exhaled && ph >= 0.52) {
      this.exhaled = true;
      const pick = this.exhales[Math.floor(Math.random() * this.exhales.length)];
      this.playBuf(pick, 0.3 + Math.random() * 0.12, 0.92 + Math.random() * 0.12);
    }
    if (t > this.nextCrackle) {
      this.burst(0.012 + 0.06 * s.fireVol * Math.random(), 1500 + Math.random() * 3500, 0.02 + Math.random() * 0.03);
      this.nextCrackle = t + 0.04 + Math.random() * 0.3 * (1.5 - Math.min(1, s.fireVol));
    }
    if (s.drip && t > this.nextDrip) {
      this.tone(1500, 0.18, { type: 'sine', vol: 0.05 * s.dripVol, slide: 0.5 });
      this.nextDrip = t + 0.8 + Math.random() * 0.7;
    }
  }
}
