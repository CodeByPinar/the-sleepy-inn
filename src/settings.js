// Player settings, saved in the browser, plus the difficulty table.
const KEY = 'kis-uykusu-hani/settings/v1';

const DEFAULTS = {
  lang: 'tr',
  master: 0.8,
  sfx: 0.8,
  ambience: 0.7,
  quality: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'mid' : 'high', // low | mid | high
  shake: true,
  hints: true,
  theme: 'han', // han | kar | gece | kizilcik
  camera: 'overview', // overview | follow | close
  camSpeed: 'smooth', // smooth | snappy
  camSway: true,
  difficulty: 'normal',
  nightLength: 'medium', // short | medium | long
  name: 'Hazel',
  suffix: null,
  look: { hair: 0, style: 0, scarf: 0, skin: 1, outfit: 0 },
};

export const settings = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { ...DEFAULTS, ...s, look: { ...DEFAULTS.look, ...(s.look || {}) } };
  } catch {
    return structuredClone(DEFAULTS);
  }
})();

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* private mode: settings live for this visit only */
  }
}

const BEST = 'kis-uykusu-hani/best/v1';
export function bestScore(diff) {
  try {
    return JSON.parse(localStorage.getItem(BEST) || '{}')[diff] ?? null;
  } catch {
    return null;
  }
}
export function saveBest(diff, peace) {
  try {
    const b = JSON.parse(localStorage.getItem(BEST) || '{}');
    if (b[diff] == null || peace > b[diff]) {
      b[diff] = peace;
      localStorage.setItem(BEST, JSON.stringify(b));
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

// How hard a night is.
//   gap: seconds between troubles; maxActive: troubles at once
//   messGap: seconds between new dust or cobwebs; maxMess: messes at once
//   drain: how fast sleep falls; recover: how fast it comes back
//   decay: how fast the stove cools; zone: half-width of the bellows' green zone
//   gusts: cold draughts that suddenly cool the stove
export const DIFFICULTY = {
  easy: { gap: [22, 30], maxActive: 1, drain: 0.6, recover: 7, decay: 0.2, zone: 0.15, gusts: 0, firstEvent: 14, messGap: [42, 58], maxMess: 2 },
  normal: { gap: [16, 24], maxActive: 2, drain: 1, recover: 5, decay: 0.28, zone: 0.11, gusts: 0, firstEvent: 11, messGap: [34, 48], maxMess: 3 },
  hard: { gap: [12, 18], maxActive: 2, drain: 1.3, recover: 3.5, decay: 0.36, zone: 0.085, gusts: 2, firstEvent: 9, messGap: [26, 38], maxMess: 4 },
};

// How long a night lasts, in real seconds from 22:00 to 06:00.
export const NIGHT_LENGTH = { short: 150, medium: 240, long: 360 };
