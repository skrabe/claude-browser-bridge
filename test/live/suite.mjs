import { spawn } from 'node:child_process';

const here = import.meta.dirname;
const only = process.argv.slice(2);
const parts = (name, base, limit) => [0, 1, 2].map(part => ({ name: `${name} ${part + 1}`, file: name, limit, env: { LAB_PART: part + '/3', LAB_INDEX: base } }));
const rounds = [
  [
    { name: 'run', file: 'run', limit: 300, env: {} },
    { name: 'units', file: 'units', limit: 20, env: {} },
    { name: 'idle', file: 'idle', limit: 60, env: { LAB_INDEX: 56 } },
    { name: 'jobs', file: 'jobs', limit: 100, env: { LAB_INDEX: 44 } },
    { name: 'guard', file: 'guard', limit: 200, env: { LAB_INDEX: 40 } },
    { name: 'routines', file: 'routines', limit: 150, env: { INDEX: 54 } },
  ],
  [
    { name: 'dev 1', file: 'dev', limit: 100, env: { PART: 1, INDEX: 33 } },
    { name: 'dev 2', file: 'dev', limit: 100, env: { PART: 2, INDEX: 36 } },
    { name: 'shown', file: 'shown', limit: 150, env: { INDEX: 59 } },
    { name: 'stealth', file: 'stealth', limit: 60, env: { LAB_INDEX: 57 } },
    { name: 'update', file: 'update', limit: 60, env: { LAB_INDEX: 58 } },
    { name: 'crowd', file: 'crowd', limit: 200, env: { LAB_INDEX: 48 } },
  ],
  [...parts('breaks', 40, 170), { name: 'day', file: 'day', limit: 200, env: { INDEX: 72 } }],
  [...parts('pages', 40, 170), { name: 'work', file: 'work', limit: 200, env: { INDEX: 74, PORT: 8985 } }],
];
const run = ({ name, file, limit, env }) => new Promise(done => {
  const child = spawn(process.execPath, [`${here}/${file}.mjs`], { env: { ...process.env, ...Object.fromEntries(Object.entries(env).map(([key, value]) => [key, String(value)])) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => (text += data));
  const bell = setTimeout(() => child.kill(), limit * 1000);
  child.once('exit', code => {
    clearTimeout(bell);
    const good = (text.match(/^ok/gm) || []).length;
    const bad = text.split('\n').flatMap((line, at, all) => (/^(FAIL|BAD)/.test(line) ? [all.slice(at, at + 6).join('\n').slice(0, 900)] : []));
    const fine = code === 0 && !bad.length && good > 0;
    console.log(`${fine ? 'ok  ' : 'FAIL'} ${name}: ${good} hold${bad.length ? `, ${bad.length} do not` : ''}${code ? `, ended with ${code}` : code === null ? `, stopped after ${limit} s` : ''}`);
    for (const each of bad) console.log(each);
    if (!fine && !bad.length) console.log(text.slice(-900));
    done(fine);
  });
});
let fine = true;
for (const round of rounds) {
  const chosen = round.filter(each => !only.length || only.includes(each.file));
  for (const good of await Promise.all(chosen.map(run))) fine &&= good;
}
process.exit(fine ? 0 : 1);
