import fs from 'node:fs';
import http from 'node:http';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { report, session } from './lab.mjs';
import { SERVER } from './where.mjs';

const html = fs.readFileSync(import.meta.dirname + '/stealth.html');
const site = http.createServer((request, response) => response.setHeader('content-type', 'text/html; charset=utf-8').end(html));
await new Promise(done => site.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${site.address().port}/`;
const { check, end } = report();
const lab = await launch(+(process.env.LAB_INDEX || 57));
const agent = client(SERVER, { CBB_SOCK: lab.sock, CBB_NOTES: '0', CBB_MAPS: '0', CBB_PACE: 'person' });
try {
  await agent.call('open', { url, dev: false });
  await agent.call('look', { text: 'Stealth' });
  await agent.call('find', { queries: ['name'] });
  const ran = await agent.call('act', { steps: [
    { do: 'type', on: 'Name', text: 'Ada Lovelace' },
    { do: 'type', on: 'Password', text: 'hunter2' },
    { do: 'click', on: { text: 'Go', role: 'button' } },
    { do: 'click', on: { text: 'Go', role: 'button' } },
    { do: 'wait', secs: 1 },
  ] });
  check('the plan ran', /Plan finished/.test(ran.s), ran.s);
  const target = (await (await fetch(lab.cdp + '/json')).json()).find(each => each.url === url);
  const page = await session(target.webSocketDebuggerUrl);
  const seen = JSON.parse(await page.run('document.getElementById("out").textContent'));
  page.close();
  const middle = list => [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.9)] ?? 0;
  const keys = seen.keys.filter(key => key.id === 'name');
  const gaps = keys.slice(1).map((key, at) => key.t - keys[at].t);
  check('what the page logs is not read by a debugger', seen.runtimeLeak === false, seen.runtimeLeak);
  check('logging takes the page no longer than usual', middle(seen.consoleMs) < 0.5, middle(seen.consoleMs) + ' ms');
  check('nothing of ours is left in the page', !seen.ownGlobals.length, seen.ownGlobals);
  check('typing is real input', seen.inputs.length > 10 && seen.inputs.every(each => each.trusted), JSON.stringify(seen.inputs.slice(0, 3)));
  check('every character has its key', keys.filter(key => key.trusted).length >= 12, keys.length);
  check('keys come at the pace of a hand', [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] >= 45 && new Set(gaps.map(Math.round)).size > 4, gaps.map(Math.round));
  check('clicks are real and the mouse travels to them', seen.clicks.length === 2 && seen.clicks.every(each => each.trusted) && seen.clicks[0].moves >= 5, JSON.stringify(seen.clicks));
} finally {
  agent.end();
  await lab.close();
  site.close();
}
process.exit(end() ? 1 : 0);
