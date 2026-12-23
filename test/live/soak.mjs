import fs from 'node:fs';
import os from 'node:os';
import { agent, browser, pause, report, session, site } from './lab.mjs';

const [part] = (process.env.LAB_PART || '0/3').split('/').map(Number);
const SECS = +(process.env.LAB_SECS || 50);
const index = +(process.env.LAB_INDEX || 40) + part;
const lab = await browser(index);
const shop = await site();
const { check, end } = report();
const box = fs.mkdtempSync(os.tmpdir() + '/sturdy-soak-');
const inspect = 9700 + index;
const env = { NODE_OPTIONS: `--inspect=127.0.0.1:${inspect}`, TMPDIR: box, CBB_NOTES: box + '/notes', CBB_MAPS: box + '/maps' };
shop.pages['/live'] = () => shop.shell('Live', `<h1>Live</h1><label>Note <input id=n></label><button id=go>Shuffle</button><p id=out></p><ul id=list></ul><script>
  let turn=0;const draw=()=>{turn++;out.textContent='Turn '+turn;list.innerHTML=Array.from({length:40},(_,i)=>'<li><button>Row '+(turn*40+i)+'</button> <a href="#'+i+'">More '+turn+'</a></li>').join('')};go.onclick=draw;draw()</script>`);
const kinds = [
  { name: 'one page that keeps redrawing', plan: round => ({ steps: Array.from({ length: 8 }, (_, at) => [{ do: 'type', on: 'Note', text: `note ${round} ${at}` }, { do: 'click', on: { text: 'Shuffle', role: 'button' } }, { do: 'read', on: { text: 'Turn' }, as: 'turn' }]).flat() }), start: '/live' },
  { name: 'page after page', plan: round => ({ steps: Array.from({ length: 6 }, (_, at) => [{ do: 'goto', url: `/item/${round * 6 + at}` }, { do: 'type', on: 'Note', text: `note ${round}` }, { do: 'click', on: { text: 'Add', role: 'button' } }]).flat() }), start: '/item/1' },
  { name: 'tabs, agents and lost connections', plan: round => ({ steps: [{ do: 'tabs', urls: Array.from({ length: 4 }, (_, at) => `${shop.url}/item/${round * 4 + at}`), as: 'pages' }, { do: 'click', on: { text: 'Shuffle', role: 'button' } }] }), start: '/live' },
];
const kind = kinds[part % kinds.length];
let hand = agent(lab.sock, env);
let steps = 0;
let failed = [];
await hand.call('open', { url: shop.url + kind.start });

const heapOf = async (address, collect = true) => {
  const open = await session(address);
  try {
    if (collect) {
      await open.send('HeapProfiler.enable');
      await open.send('HeapProfiler.collectGarbage');
      await open.send('HeapProfiler.collectGarbage');
    }
    return Math.round((await open.send('Runtime.getHeapUsage')).usedSize / 1024);
  } finally {
    open.close();
  }
};
const measure = async () => {
  const [node] = await (await fetch(`http://127.0.0.1:${inspect}/json`)).json();
  const worker = (await lab.targets()).find(each => each.type === 'service_worker');
  const page = await lab.target(kind.start === '/live' ? '/live' : '/item/');
  const metrics = await (async () => {
    const open = await session(page.webSocketDebuggerUrl);
    try {
      await open.send('HeapProfiler.collectGarbage');
      await open.send('Performance.enable');
      const { metrics: list } = await open.send('Performance.getMetrics');
      return Object.fromEntries(list.map(({ name, value }) => [name, value]));
    } finally {
      open.close();
    }
  })();
  const counts = await lab.worker(`(async () => ({ state: state.size, events: [...state.values()].reduce((sum, each) => sum + (each.events?.length || 0), 0), agents: agents.size, troubles: troubles.size, attached: (await chrome.debugger.getTargets()).filter(each => each.attached && each.type === 'page').length, tabs: (await chrome.tabs.query({})).length }))()`);
  return {
    steps, server: await heapOf(node.webSocketDebuggerUrl), worker: await heapOf(worker.webSocketDebuggerUrl), page: Math.round(metrics.JSHeapUsedSize / 1024), listeners: metrics.JSEventListeners, nodes: metrics.Nodes,
    ...counts, sockets: fs.readdirSync(`/proc/${hand.pid()}/fd`).length, host: lab.hosts().reduce((sum, pid) => sum + fs.readdirSync(`/proc/${pid}/fd`).length, 0), files: fs.readdirSync(box).length + fs.readdirSync(hand.receipts).length,
  };
};
const samples = [];
const began = performance.now();
let slowest = 0;
for (let round = 1; performance.now() - began < SECS * 1000; round++) {
  const plan = kind.plan(round);
  const reply = await hand.call('act', plan);
  slowest = Math.max(slowest, reply.ms);
  if (!/^(\(|Plan finished)/.test(reply.text)) failed.push(reply.text.slice(0, 300));
  steps += plan.steps.length + (part === 2 ? 4 : 0);
  if (part === 2 && round % 4 === 0) for (const pid of lab.hosts()) process.kill(pid, 'SIGKILL');
  if (part === 2 && round % 3 === 0) {
    const guest = agent(lab.sock);
    await guest.call('open', { url: shop.url + '/next' });
    await guest.end();
  }
  if (performance.now() - began > (samples.length + 1) * SECS * 160 - 1) samples.push(await measure());
}
if (process.env.LAB_SHOW) console.table(samples);
const first = samples[2] || samples[0];
first.worker = samples.find(each => each.worker > 400)?.worker || first.worker;
const last = samples.at(-1);
const done = last.steps - first.steps;
console.log(`${kind.name}: ${steps} steps, slowest plan ${slowest} ms, over the last ${done}: server ${first.server} -> ${last.server} KB, extension ${first.worker} -> ${last.worker} KB, page ${first.page} -> ${last.page} KB, listeners ${first.listeners} -> ${last.listeners}`);
check(`${kind.name}: every plan finished`, failed.length === 0, failed.slice(0, 3).join('\n'));
for (const [what, room] of [['server', 3000], ['worker', 3000], ['page', 4000], ['listeners', 60], ['nodes', 1500], ['sockets', 2], ['host', 3], ['files', 1], ['state', 1], ['agents', 3], ['troubles', 1], ['attached', 1], ['tabs', 2]]) check(`${kind.name}: ${what} does not grow (${first[what]} -> ${last[what]})`, last[what] - first[what] <= room, samples.map(each => each[what]).join(' '));
const mine = last.tabs;
await hand.call('look');
await hand.end();
await pause(6500);
const after = await lab.worker(`(async () => ({ attached: (await chrome.debugger.getTargets()).filter(each => each.attached && each.type === 'page').length, tabs: (await chrome.tabs.query({})).length, groups: (await chrome.tabGroups.query({})).map(each => each.title).join() }))()`);
check(`${kind.name}: nothing stays attached when the agent has ended`, after.attached === 0, JSON.stringify(after));
check(`${kind.name}: few tabs are left (${mine} -> ${after.tabs})`, after.tabs <= 7, JSON.stringify(after));
if (hand.errors.some(each => !/Debugger|inspector/.test(each))) check(`${kind.name}: nothing on stderr`, false, hand.errors.filter(each => !/Debugger|inspector/.test(each)).join('').slice(0, 1500));
await lab.close();
shop.close();
fs.rmSync(box, { recursive: true, force: true });
process.exit(end() ? 1 : 0);
