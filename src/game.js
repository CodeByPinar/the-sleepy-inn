// One night at the inn: guests' sleep, the stove's heat and the night's troubles.
import { DIFFICULTY, NIGHT_LENGTH } from './settings.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How much each guest minds each kind of trouble.
const SENS = {
  bear: { noise: 0, light: 0.15, damp: 0.2, cold: 0.45, heat: 0.7 },
  hedgehog: { noise: 0.95, light: 0.25, damp: 1.3, cold: 0.9, heat: 0.5 },
  batL: { noise: 0.8, light: 1.3, damp: 0.1, cold: 0.25, heat: 1.1 },
  batR: { noise: 0.8, light: 1.3, damp: 0.1, cold: 0.25, heat: 1.1 },
};

// Little messes around the inn for Hazel to clean: [floor, x, y (webs only)].
export const MESS_SPOTS = {
  dust: [[0, -0.8], [0, 3.2], [1, -1.0], [1, 2.0], [1, 5.6], [2, -0.6], [2, 3.4], [3, -1.4], [3, 1.6]],
  web: [[0, -6.4, -0.75], [0, 6.4, -0.75], [1, -6.5, 3.2], [1, 6.5, 3.2], [2, -6.5, 7.05], [3, -3.55, 11.3], [3, 3.55, 11.3]],
  mud: [[2, 5.3], [2, 3.6]],
  ash: [[2, -2.6]],
};

export const COLD_AT = 45;
export const HOT_AT = 76;

export class Game {
  constructor() {
    this.onMessage = null;
    this.setDifficulty('normal');
    this.reset();
  }

  setLength(key) {
    this.lengthKey = NIGHT_LENGTH[key] ? key : 'medium';
  }

  setDifficulty(d) {
    this.diffKey = DIFFICULTY[d] ? d : 'normal';
    this.D = DIFFICULTY[this.diffKey];
  }

  reset() {
    const D = this.D;
    this.t = 0;
    this.duration = NIGHT_LENGTH[this.lengthKey ?? 'medium'];
    this.over = false;
    this.temp = 62;
    this.stoked = 0;
    this.coldWarned = false;
    this.events = { snore: false, leak: false, drip: false };
    this.eventAge = { snore: 0, leak: 0, drip: 0 };
    this.nextEvent = D.firstEvent;
    this.firstEvent = true;
    this.nextGust = D.gusts ? 30 + Math.random() * 20 : Infinity;
    this.fixed = 0;
    this.messes = [];
    this.messSeq = 0;
    this.nextMess = D.firstEvent + D.messGap[0] * 0.6;
    this.tidy = 100;
    this.tidyAcc = 0;
    this.cleaned = 0;
    this.guests = {};
    for (const id of Object.keys(SENS)) this.guests[id] = { id, sens: SENS[id], sleep: 100, state: 'asleep', wakes: 0, acc: 0 };
  }

  clock() {
    const m = Math.floor(22 * 60 + (this.t / this.duration) * 8 * 60) % (24 * 60);
    const mm = m % 60 - ((m % 60) % 10);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  progress() {
    return this.t / this.duration;
  }

  trigger(kind) {
    this.events[kind] = true;
    this.eventAge[kind] = 0;
    this.onMessage?.(kind);
  }
  activeCount() {
    return Object.values(this.events).filter(Boolean).length;
  }

  update(dt) {
    if (this.over) return;
    const D = this.D;
    this.t += dt;
    if (this.t >= this.duration) {
      this.t = this.duration;
      this.over = true;
      return;
    }

    // the stove cools; a stoked fire cools slower
    this.stoked = Math.max(0, this.stoked - dt);
    this.temp = Math.max(8, this.temp - (this.stoked > 0 ? D.decay * 0.4 : D.decay) * dt);
    this.nextGust -= dt;
    if (this.nextGust <= 0) {
      this.temp = Math.max(8, this.temp - 12);
      this.nextGust = 22 + Math.random() * 18;
      this.onMessage?.('gust');
    }
    if (this.temp < COLD_AT && !this.coldWarned) {
      this.coldWarned = true;
      this.onMessage?.('cold');
    }
    if (this.temp >= COLD_AT + 5) this.coldWarned = false;

    // troubles; later in the night they come a little faster
    for (const k in this.events) if (this.events[k]) this.eventAge[k] += dt;
    this.nextEvent -= dt * (1 + this.progress() * 0.35);
    if (this.nextEvent <= 0) {
      const free = Object.keys(this.events).filter((k) => !this.events[k]);
      if (this.firstEvent) {
        this.firstEvent = false;
        this.trigger('snore');
      } else if (this.activeCount() < D.maxActive && free.length) this.trigger(free[Math.floor(Math.random() * free.length)]);
      this.nextEvent = D.gap[0] + Math.random() * (D.gap[1] - D.gap[0]);
    }

    // dust settles and spiders spin, now and then
    this.nextMess -= dt;
    if (this.nextMess <= 0) {
      this.spawnMess(Math.random() < 0.6 ? 'dust' : 'web');
      this.nextMess = D.messGap[0] + Math.random() * (D.messGap[1] - D.messGap[0]);
    }
    let dirt = 0;
    for (const m of this.messes) {
      m.age += dt;
      dirt += 11 + Math.min(10, m.age / 6);
    }
    this.tidy = clamp(100 - dirt, 0, 100);
    this.tidyAcc += this.tidy * dt;

    const cold = clamp((COLD_AT - this.temp) / 30, 0, 1);
    const hot = clamp((this.temp - HOT_AT) / 18, 0, 1);
    for (const g of Object.values(this.guests)) {
      g.acc += g.sleep * dt;
      if (g.state === 'awake' || g.state === 'calming') continue;
      // a trouble starts gently and grows the longer it is left
      const ramp = (k) => (this.events[k] ? clamp(0.25 + this.eventAge[k] / 30, 0, 1) : 0);
      const f = {
        noise: ramp('snore') * (g.id === 'hedgehog' ? 1 : g.id === 'bear' ? 0 : 0.75),
        light: g.id.startsWith('bat') ? ramp('leak') : 0,
        damp: g.id === 'hedgehog' ? ramp('drip') : 0,
        cold,
        heat: hot,
      };
      let d = 0;
      for (const k in f) d += f[k] * g.sens[k];
      if (d > 0.04) g.sleep -= d * 2.3 * D.drain * dt;
      else g.sleep = Math.min(100, g.sleep + D.recover * dt);
      if (g.sleep <= 0) {
        g.sleep = 0;
        g.state = 'awake';
        g.wakes++;
        this.onMessage?.('awake', g);
      } else if (g.sleep < 50 && g.state === 'asleep') {
        g.state = 'stir';
        this.onMessage?.('stir', g);
      } else if (g.sleep > 60 && g.state === 'stir') g.state = 'asleep';
    }
  }

  resolve(kind) {
    if (this.events[kind]) this.fixed++;
    this.events[kind] = false;
  }

  spawnMess(kind) {
    if (this.over || this.messes.length >= this.D.maxMess) return null;
    const free = MESS_SPOTS[kind].filter(([f, x]) => !this.messes.some((m) => m.floor === f && Math.abs(m.x - x) < 0.5));
    if (!free.length) return null;
    const [floor, x, y] = free[Math.floor(Math.random() * free.length)];
    const m = { id: `m${++this.messSeq}`, kind, floor, x, y, age: 0 };
    this.messes.push(m);
    this.onMessage?.(`mess_${kind}`);
    return m;
  }
  // Hazel came in from the snowy garden: sometimes her boots leave a trail
  mudIn() {
    if (!this.messes.some((m) => m.kind === 'mud') && Math.random() < 0.3) this.spawnMess('mud');
  }
  // stoking the stove can spill ash on the floor
  ashOut() {
    if (!this.messes.some((m) => m.kind === 'ash') && Math.random() < 0.35) this.spawnMess('ash');
  }
  clean(id) {
    const i = this.messes.findIndex((m) => m.id === id);
    if (i < 0) return false;
    this.messes.splice(i, 1);
    this.cleaned++;
    return true;
  }

  lullaby(g) {
    g.state = 'asleep';
    g.sleep = 60;
  }

  stoke(success, prog) {
    if (success) {
      this.temp = 64;
      this.stoked = 26;
    } else this.temp = Math.min(84, this.temp + 4 + prog * 12);
  }

  summary() {
    const list = Object.values(this.guests).map((g) => {
      const avg = g.acc / Math.max(1, this.t);
      return { id: g.id, avg, stars: avg > 80 ? 3 : avg > 58 ? 2 : 1, wakes: g.wakes };
    });
    const peace = Math.round(list.reduce((a, b) => a + b.avg, 0) / list.length);
    const tidy = Math.round(this.tidyAcc / Math.max(1, this.t));
    return { list, peace, fixed: this.fixed, tidy, cleaned: this.cleaned, difficulty: this.diffKey };
  }
}
