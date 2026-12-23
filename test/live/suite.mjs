import { spawn } from 'node:child_process';

const here = import.meta.dirname;
const only = process.argv.slice(2);
const SEATS = 6;
const third = (name, base, limit, seconds) => seconds.map((each, part) => ({ name: `${name} ${part + 1}`, file: name, limit, seconds: each, env: { LAB_PART: part + '/3', LAB_INDEX: base } }));
const parts = [
  { name: 'run', file: 'run', limit: 420, seconds: 156, seats: 3, env: {} },
  { name: 'day', file: 'day', limit: 200, seconds: 130, env: { INDEX: 72 } },
  { name: 'work', file: 'work', limit: 200, seconds: 101, env: { INDEX: 74, PORT: 8985 } },
  ...third('breaks', 40, 170, [86, 72, 91]),
  ...third('pages', 44, 170, [50, 89, 96]),
  { name: 'routines', file: 'routines', limit: 150, seconds: 37, env: { INDEX: 54 } },
  { name: 'jobs', file: 'jobs', limit: 100, seconds: 24, env: { LAB_INDEX: 50 } },
  { name: 'crowd', file: 'crowd', limit: 200, seconds: 20, env: { LAB_INDEX: 48 } },
  { name: 'guard', file: 'guard', limit: 200, seconds: 17, env: { LAB_INDEX: 52 } },
  { name: 'dev 1', file: 'dev', limit: 100, seconds: 13, env: { PART: 1, INDEX: 33 } },
  { name: 'dev 2', file: 'dev', limit: 100, seconds: 16, env: { PART: 2, INDEX: 36 } },
  { name: 'shown', file: 'shown', limit: 150, seconds: 13, env: { INDEX: 59 } },
  { name: 'idle', file: 'idle', limit: 60, seconds: 10, env: { LAB_INDEX: 56 } },
  { name: 'stealth', file: 'stealth', limit: 60, seconds: 8, env: { LAB_INDEX: 57 } },
  { name: 'update', file: 'update', limit: 60, seconds: 3, env: { LAB_INDEX: 58 } },
  { name: 'units', file: 'units', limit: 20, seconds: 1, env: {} },
];
const groups = new Set();
const stopGroup = (pid, signal) => {
  try {
    process.kill(-pid, signal);
  } catch {}
};
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  for (const pid of groups) stopGroup(pid, 'SIGTERM');
  process.exit(1);
});
const run = ({ name, file, limit, env }) => new Promise(done => {
  const child = spawn(process.execPath, [`${here}/${file}.mjs`], { env: { ...process.env, ...Object.fromEntries(Object.entries(env).map(([key, value]) => [key, String(value)])) }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  groups.add(child.pid);
  let text = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => (text += data));
  const bell = setTimeout(() => stopGroup(child.pid, 'SIGTERM'), limit * 1000);
  child.once('exit', code => {
    clearTimeout(bell);
    stopGroup(child.pid, 'SIGTERM');
    groups.delete(child.pid);
    const good = (text.match(/^ok/gm) || []).length;
    const bad = text.split('\n').flatMap((line, at, all) => (/^(FAIL|BAD)/.test(line) ? [all.slice(at, at + 6).join('\n').slice(0, 900)] : []));
    const fine = code === 0 && !bad.length && good > 0;
    console.log(`${fine ? 'ok  ' : 'FAIL'} ${name}: ${good} hold${bad.length ? `, ${bad.length} do not` : ''}${code ? `, ended with ${code}` : code === null ? `, stopped after ${limit} s` : ''}`);
    for (const each of bad) console.log(each);
    if (!fine && !bad.length) console.log(text.slice(-900));
    done(fine);
  });
});
const waiting = parts.filter(each => !only.length || only.includes(each.file)).sort((a, b) => b.seconds * (b.seats || 1) - a.seconds * (a.seats || 1));
let fine = true;
let free = SEATS;
await new Promise(done => {
  const fill = () => {
    if (!waiting.length && free === SEATS) return done();
    for (let next = waiting.findIndex(each => (each.seats || 1) <= free); next >= 0; next = waiting.findIndex(each => (each.seats || 1) <= free)) {
      const [part] = waiting.splice(next, 1);
      const seats = part.seats || 1;
      free -= seats;
      run(part).then(good => {
        fine &&= good;
        free += seats;
        fill();
      });
    }
  };
  fill();
});
process.exit(fine ? 0 : 1);
