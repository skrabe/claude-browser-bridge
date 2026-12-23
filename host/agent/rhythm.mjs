import fs from 'node:fs';

const FINGERS = { KeyQ: 'l4', KeyA: 'l4', KeyZ: 'l4', Digit1: 'l4', KeyW: 'l3', KeyS: 'l3', KeyX: 'l3', Digit2: 'l3', KeyE: 'l2', KeyD: 'l2', KeyC: 'l2', Digit3: 'l2', KeyR: 'l1', KeyF: 'l1', KeyV: 'l1', KeyT: 'l1', KeyG: 'l1', KeyB: 'l1', Digit4: 'l1', Digit5: 'l1', KeyY: 'r1', KeyH: 'r1', KeyN: 'r1', KeyU: 'r1', KeyJ: 'r1', KeyM: 'r1', Digit6: 'r1', Digit7: 'r1', KeyI: 'r2', KeyK: 'r2', Comma: 'r2', Digit8: 'r2', KeyO: 'r3', KeyL: 'r3', Period: 'r3', Digit9: 'r3', KeyP: 'r4', Semicolon: 'r4', Slash: 'r4', Quote: 'r4', Minus: 'r4', Equal: 'r4', Digit0: 'r4' };

export const pairOf = (before, now, shifted) => {
  if (shifted) return 'shift';
  if (now === 'Space') return 'toSpace';
  if (before === 'Space') return 'word';
  if (/^(Digit|Numpad)/.test(now)) return 'digit';
  if (!/^Key/.test(now)) return 'symbol';
  if (before === now) return 'twice';
  const [from, to] = [FINGERS[before], FINGERS[now]];
  if (!from || !to || !/^Key/.test(before)) return 'symbol';
  return from === to ? 'finger' : from[0] === to[0] ? 'hand' : 'across';
};

const spread = (middle, wide) => [-1.64, -1.04, -0.67, -0.39, 0, 0.39, 0.67, 1.04, 1.64].map(z => Math.round(middle * Math.exp(wide * z)));
const USUAL = {
  gaps: { across: spread(105, 0.3), hand: spread(125, 0.32), finger: spread(165, 0.3), twice: spread(140, 0.2), word: spread(150, 0.4), toSpace: spread(110, 0.3), shift: spread(230, 0.35), digit: spread(210, 0.35), symbol: spread(240, 0.4) },
  holds: spread(85, 0.25),
  drift: 0.35,
};
const pick = (list, part) => {
  const at = Math.max(0, Math.min(1, part)) * (list.length - 1);
  const low = Math.floor(at);
  return list[low] + (list[Math.min(low + 1, list.length - 1)] - list[low]) * (at - low);
};

export const rhythm = file => {
  let profile = USUAL;
  try {
    const own = JSON.parse(fs.readFileSync(file));
    profile = { ...USUAL, ...own, gaps: { ...USUAL.gaps, ...own.gaps } };
  } catch {}
  let mood = 0.5;
  return {
    gap: (before, now, shifted) => {
      mood = Math.max(0, Math.min(1, profile.drift * mood + (1 - profile.drift) * Math.random()));
      return pick(profile.gaps[pairOf(before, now, shifted)], mood);
    },
    hold: () => pick(profile.holds, Math.random()),
  };
};
