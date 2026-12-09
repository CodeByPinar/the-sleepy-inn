// Opening credits: Fındık the squirrel tells a little bedtime story while the camera flies over
// the sleeping garden, letters bounce in, sleepers puff out z's, and the title drops in letter by
// letter. Then the main menu. Any click, key or the Skip button ends it early.

// Camera keys: [time, x, y, distance], in pairs: the camera drifts slowly over a subject while
// its line is on screen, then glides quickly to the next. Sky → garden → bats → frog → bear → Hazel → the inn.
export const CREDIT_SHOTS = [
  [0, 8, 21, 30], [3.7, 10, 19.5, 28.5],
  [4.6, 16.5, 8.2, 21], [7.9, 18.5, 7.6, 19.5],
  [8.7, 24.1, 9.3, 9.8], [11.9, 24.1, 8.9, 9.0],
  [12.7, 17.9, 4.0, 8.8], [15.9, 17.0, 4.1, 8.2],
  [16.7, 12.7, 5.0, 8.9], [19.9, 11.8, 4.9, 8.4],
  [20.7, 0.2, 5.5, 10.8], [23.0, -1.0, 5.4, 10.2],
  [24.0, 2.5, 8.6, 27], [26.8, 0, 8.4, 31.5],
];

// Text cards: [from, to, key, style, who sleeps in this shot]
const CARDS = [
  [0.9, 3.8, 'cr0', 'small', null],
  [4.6, 7.9, 'cr1', 'say', null],
  [8.6, 11.9, 'cr2', 'say', 'bats'],
  [12.6, 15.9, 'cr3', 'say', 'frog'],
  [16.6, 19.9, 'cr4', 'say', 'bear'],
  [20.5, 23.0, 'cr5', 'say', 'hazel'],
  [23.3, 26.5, 'title', 'title', 'title'],
];
// the music box tune ends its phrase at 26.2 s (16-beat phrases at ~112 bpm); the title leaves with it
export const CREDITS_END = 26.8;

const letters = (text, from = 0) =>
  [...text].map((ch, i) => (ch === ' ' ? '<span class="sp"> </span>' : `<span class="ch" style="--i:${from + i}">${ch}</span>`)).join('');

export class Credits {
  constructor(t, narrator) {
    this.t = t;
    this.time = 0;
    this.active = false;
    this.zT = 0;
    const el = document.createElement('div');
    el.id = 'credits';
    el.innerHTML = `
      <div class="cr-black"></div>
      <div class="lb top"></div><div class="lb bot"></div>
      <div class="cr-cards"></div>
      <div class="cr-zs"></div>
      <button class="cr-skip chip"></button>`;
    document.getElementById('app').appendChild(el);
    this.el = el;
    this.black = el.querySelector('.cr-black');
    this.skipBtn = el.querySelector('.cr-skip');
    this.cardBox = el.querySelector('.cr-cards');
    this.zBox = el.querySelector('.cr-zs');
    this.narrator = narrator; // Fındık's little pixel canvas
  }

  findik() {
    const c = document.createElement('canvas');
    const s = 5;
    c.width = this.narrator.width * s;
    c.height = this.narrator.height * s;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(this.narrator, 0, 0, c.width, c.height);
    c.className = 'cr-findik';
    return c;
  }

  // the first screen: a tap here is what lets the browser play sound
  prompt(text, onGo) {
    const p = document.createElement('div');
    p.className = 'cr-start';
    p.innerHTML = `<span class="cr-moon"></span><span class="cr-start-the">The</span><span class="cr-start-title">Sleepy Inn</span><span class="cr-start-btn"><i>▶</i>${text}</span>`;
    this.el.appendChild(p);
    requestAnimationFrame(() => p.classList.add('show'));
    let gone = false;
    const go = (e) => {
      if (gone) return;
      gone = true;
      e?.stopPropagation?.();
      window.removeEventListener('keydown', key);
      p.classList.remove('show');
      p.classList.add('leave');
      setTimeout(() => p.remove(), 700);
      onGo();
    };
    const key = (e) => {
      if (['Enter', 'Space', 'Escape'].includes(e.code)) {
        e.preventDefault();
        go(e);
      }
    };
    p.addEventListener('click', go);
    window.addEventListener('keydown', key);
  }

  start(onDone, name = 'Hazel') {
    this.onDone = onDone;
    this.time = 0;
    this.active = true;
    this.cards = CARDS.map(([a, b, key, style, who]) => {
      const p = document.createElement('div');
      p.className = `cr-line ${style}`;
      const text = this.t(key).replace('{name}', name);
      if (style === 'title') {
        const main = text.replace(/^The /, '');
        p.innerHTML = `<span class="cr-top"><span class="cr-moon"></span><span class="cr-the">${letters('The')}</span></span><span class="cr-main">${letters(main, 3)}</span>`;
      } else if (style === 'say') {
        p.innerHTML = `<span class="cr-bub"><span class="cr-text">${letters(text)}</span></span>`;
        p.querySelector('.cr-bub').prepend(this.findik());
      } else p.innerHTML = `<span class="cr-star">✦</span>${letters(text)}<span class="cr-star">✦</span>`;
      this.cardBox.appendChild(p);
      return { a, b, p, who, state: 0 };
    });
    this.skipBtn.textContent = this.t('crSkip');
    this.skipBtn.onclick = (e) => {
      e.stopPropagation();
      this.finish();
    };
    this.el.classList.remove('hidden');
    requestAnimationFrame(() => this.el.classList.add('on'));
  }

  // camera target now: a steady drift inside a pair, an eased glide between pairs
  shot() {
    const K = CREDIT_SHOTS;
    const t = Math.min(this.time, K[K.length - 1][0]);
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const u = Math.min(1, Math.max(0, (t - K[i][0]) / (K[i + 1][0] - K[i][0])));
    const s = i % 2 ? u * u * (3 - 2 * u) : u; // odd segments are the glides
    return [1, 2, 3].map((c) => K[i][c] + (K[i + 1][c] - K[i][c]) * s);
  }

  // the card on screen right now
  current() {
    return this.cards?.find((c) => this.time >= c.a && this.time <= c.b) || null;
  }

  zzz(x, y, big) {
    const z = document.createElement('span');
    z.className = 'cr-z' + (big ? ' zbig' : '');
    z.textContent = Math.random() < 0.5 ? 'z' : 'Z';
    z.style.left = `${x + (Math.random() - 0.5) * 16}px`;
    z.style.top = `${y}px`;
    z.style.setProperty('--dx', `${(Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 26)}px`);
    z.style.setProperty('--r', `${(Math.random() - 0.5) * 50}deg`);
    this.zBox.appendChild(z);
    setTimeout(() => z.remove(), 2300);
  }

  // anchors: who → [screen x, screen y] of the sleeper's head
  // clock: the music's own time when it plays, so the pictures never fall behind the tune
  update(dt, anchors = {}, clock = null) {
    if (!this.active) return;
    this.time = clock != null && Math.abs(clock - this.time) < 3 ? Math.max(this.time, clock) : this.time + Math.min(dt, 0.1);
    const t = this.time;
    this.black.style.opacity = String(Math.max(0, 1 - t / 2.2));
    for (const c of this.cards) {
      const want = t < c.a ? 0 : t <= c.b ? 1 : 2;
      if (want !== c.state) {
        c.state = want;
        c.p.classList.toggle('in', want === 1);
        c.p.classList.toggle('out', want === 2);
        if (want === 1 && c.who === 'bear') this.onSnore?.();
      }
    }
    const cur = this.current();
    if (cur?.who) {
      this.zT -= dt;
      const bear = cur.who === 'bear';
      if (this.zT <= 0) {
        this.zT = bear ? 0.28 : cur.who === 'title' ? 0.5 : 0.55;
        let at = anchors[cur.who];
        if (cur.who === 'title') {
          const r = cur.p.querySelector('.cr-main')?.getBoundingClientRect();
          if (r && t > cur.a + 1.2) at = [r.right + 6, r.top + 4];
        }
        if (at) this.zzz(at[0], at[1], bear);
        if (bear && Math.random() < 0.25) this.onSnore?.();
      }
    }
    if (t >= CREDITS_END) this.finish();
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    this.el.classList.remove('on');
    setTimeout(() => {
      this.el.classList.add('hidden');
      this.cardBox.innerHTML = '';
      this.zBox.innerHTML = '';
    }, 900);
    this.onDone?.();
  }
}
