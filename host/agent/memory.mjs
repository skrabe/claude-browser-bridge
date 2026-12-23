import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { alikeness, harmless, distil, listing, matching, place, worthKeeping } from './routines.mjs';
import { store } from './vault.mjs';

const DIR = process.env.CBB_NOTES === '0' ? null : process.env.CBB_NOTES || path.join(os.homedir(), '.claude-browser-bridge/sites');
const TIPS = 8;
const squeeze = (text, size) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, size);
const today = () => new Date().toISOString().slice(0, 10);

const written = ({ site, tips, routines }) => {
  const line = value => JSON.stringify(value);
  const routine = ({ steps, ...head }) => `  {\n${Object.entries(head).map(([key, value]) => `   ${line(key)}: ${line(value)},`).join('\n')}\n   "steps": [\n${steps.map(step => '    ' + line(step)).join(',\n')}\n   ]\n  }`;
  return `{\n "site": ${line(site)},\n "tips": [${tips.length ? '\n' + tips.map(tip => '  ' + line(tip)).join(',\n') + '\n ' : ''}],\n "routines": [${routines.length ? '\n' + routines.map(routine).join(',\n') + '\n ' : ''}]\n}\n`;
};
const valid = routine => routine && typeof routine.name === 'string' && Array.isArray(routine.steps) && routine.steps.length && routine.steps.every(step => step && typeof step.do === 'string');

export function createMemory() {
  const numbers = new Map();
  let next = 0;
  const hostOf = address => {
    try {
      const url = new URL(address);
      return /^https?:$/.test(url.protocol) ? url.host : '';
    } catch {
      return '';
    }
  };
  const fileOf = host => path.join(DIR, host.replace(/[^\w.-]/g, '_') + '.json');
  const load = host => {
    let text;
    try {
      text = fs.readFileSync(fileOf(host), 'utf8');
    } catch {
      return { site: host, tips: [], routines: [] };
    }
    try {
      const saved = JSON.parse(text);
      return { site: host, tips: (saved.tips || []).filter(tip => typeof tip === 'string'), routines: (saved.routines || []).filter(valid) };
    } catch (error) {
      return { site: host, tips: [], routines: [], broken: `${fileOf(host)} is not valid JSON (${error.message}); nothing is read from it or saved to it until it is repaired` };
    }
  };
  const save = notes => {
    if (notes.broken) return false;
    return store(fileOf(notes.site), written(notes));
  };
  const idOf = (host, routine) => {
    const key = host + ' ' + routine.name;
    if (!numbers.has(key)) numbers.set(key, 'r' + ++next);
    return numbers.get(key);
  };

  const tip = (address, text) => {
    const host = DIR && hostOf(address);
    if (!host) return false;
    const notes = load(host);
    const line = squeeze(text, 160);
    notes.tips = [line, ...notes.tips.filter(each => each !== line)].slice(0, TIPS);
    return save(notes);
  };
  const recall = (address, goal, shown) => {
    const host = DIR && hostOf(address);
    if (!host || shown.has(host + ' ' + goal)) return '';
    const again = [...shown].some(each => each.startsWith(host + ' '));
    shown.add(host + ' ' + goal);
    const notes = load(host);
    const fit = matching(notes.routines, goal);
    const rest = notes.routines.filter(each => !fit.includes(each)).slice(0, 4);
    const parts = [
      notes.broken || '',
      notes.tips.length && !again ? `Tips an agent noted on earlier visits to ${host}:\n${notes.tips.map(each => '- ' + harmless(each, 160)).join('\n')}` : '',
      listing(fit.map(each => [idOf(host, each), each]), rest.map(each => [idOf(host, each), each])),
    ];
    return parts.filter(Boolean).join('\n');
  };
  const routine = (address, id) => {
    const host = DIR && hostOf(address);
    if (!host) return null;
    const { routines } = load(host);
    return routines.find(each => numbers.get(host + ' ' + each.name) === id) || routines.find(each => each.name === id) || null;
  };
  const describe = (address, each) => listing([[idOf(hostOf(address), each), each]], []).split('\n').slice(1).join('\n');
  const names = address => {
    const host = DIR && hostOf(address);
    return host ? load(host).routines.map(each => `${idOf(host, each)} ${each.name}`) : [];
  };
  const learn = lesson => {
    const { goal, trail, start, values, calls, ran, clean, from } = lesson;
    const host = DIR && hostOf(start);
    if (!host || !trail.length) return null;
    const notes = load(host);
    const used = (ran && notes.routines.find(each => each.name === ran)) || null;
    const extra = trail.some(each => each.own && each.kind !== 'goto');
    const same = used && alikeness(used.name, goal) >= 0.8;
    const own = lesson.kept && notes.routines.find(each => each.name === lesson.kept);
    if (used && clean && !lesson.counted) {
      Object.assign(used, { worked: (used.worked || 0) + 1, stopped: 0, last: today() });
      lesson.counted = true;
      save(notes);
    }
    if (used && clean && !extra) return used;
    const fresh = distil({ goal, trail, start, values });
    if (!worthKeeping(fresh, calls, goal)) return null;
    notes.routines = place(notes.routines, { ...fresh, from }, { replaces: used && (same || !clean) ? used : null, own, day: today(), counted: lesson.counted });
    lesson.counted = true;
    save(notes);
    const kept = notes.routines.find(each => each.steps === fresh.steps);
    lesson.kept = kept?.name;
    return kept;
  };
  const stopped = (address, name) => {
    const host = DIR && hostOf(address);
    if (!host) return;
    const notes = load(host);
    const found = notes.routines.find(each => each.name === name);
    if (!found) return;
    found.stopped = (found.stopped || 0) + 1;
    if (found.stopped > 2) notes.routines = notes.routines.filter(each => each !== found);
    save(notes);
  };
  const forget = (address, id) => {
    const found = routine(address, id);
    if (!found) return null;
    const notes = load(hostOf(address));
    notes.routines = notes.routines.filter(each => each.name !== found.name);
    save(notes);
    return found.name;
  };
  return { on: !!DIR, folder: DIR, forget, tip, recall, routine, names, describe, learn, stopped };
}
