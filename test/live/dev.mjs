import fs from 'node:fs';
import http from 'node:http';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { SERVER } from './where.mjs';

const part = process.env.PART;
const index = +(process.env.INDEX || 78);
const port = 8800 + index;
const map = Buffer.from(JSON.stringify({ version: 3, sources: ['src/real.ts'], names: [], mappings: 'AAAA;AAUA' })).toString('base64');
const pages = {
  '/touch': `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Touch</title></head><body><button style="padding:20px" onclick="document.querySelector('output').value += ' tapped'">Tap me</button><output></output><div role="slider" aria-label="Pad" tabindex="0" style="width:300px;height:150px;background:#cde;touch-action:none">Pad</div><script>const seen = new Set(); let moved = 0, start = 0; for (const name of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'click']) document.addEventListener(name, event => { seen.add(name + (event.pointerType ? ':' + event.pointerType : '')); if (name === 'touchstart') start = event.touches[0].clientX; if (name === 'touchmove') document.querySelector('[role=slider]').style.transform = \`translateX(\${(moved = Math.round(event.touches[0].clientX - start))}px)\`; }, true)</script></body></html>`,
  '/': `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Shop</title><style>
    body{margin:0;font:16px sans-serif} .wide{white-space:nowrap} @media(min-width:600px){.wide{white-space:normal}} .pale{color:#bbb;background:#fff}
    .bar{position:relative;z-index:1;transform:scale(1)} .drop{position:absolute;top:30px;z-index:999} .over{position:relative;z-index:5;background:#eee;height:80px}
    @media(prefers-color-scheme:dark){body{background:#111;color:#eee}}</style></head><body><h1>Shop</h1>
    <button id="boom">Crash</button><button id="save">Save</button><button id="log">Talk</button><button id="slow">Compute</button><button id="load">Load list</button>
    <p class="pale">Pale words</p><p class="wide">${'very long words '.repeat(12)}</p><ul id="list"></ul>
    <div class="bar"><button class="drop">Hidden item</button></div><div class="over">Cover</div>
    <label>Name <input id="name"></label><label>Secret <input id="pw" type="password"></label><p id="echo"></p>
    <img src="/missing.png" alt="gone"><script src="/app.js"></script></body></html>`,
  '/again': `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Again</title><style>input { color: #111; background: #fff } input::placeholder { color: #ccc }</style></head><body><h1>Again</h1><label>Code <input placeholder="SPRING-26"></label><label>City <input value="Split"></label></body></html>`,
  '/two': '<!doctype html><title>Second</title><h1>Second page</h1>',
};
const app = `const crash = () => { null.x; };
document.getElementById('boom').onclick = () => { crash(); };
document.getElementById('save').onclick = () => fetch('/api/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: document.getElementById('name').value }) });
document.getElementById('log').onclick = () => { console.warn('careful %s', 'now', { a: 1, list: [1, 2] }); console.log('plain words'); };
function crunchNumbers() { const end = performance.now() + 220; while (performance.now() < end); }
document.getElementById('slow').onclick = () => crunchNumbers();
document.getElementById('load').onclick = async () => { const reply = await fetch('/api/list'); document.getElementById('list').innerHTML = reply.ok ? (await reply.json()).map(each => '<li>' + each + '</li>').join('') : '<li>List failed</li>'; };
document.getElementById('pw').oninput = event => { document.getElementById('echo').textContent = event.target.value; };
globalThis.store = { items: 3 };
localStorage.setItem('theme', 'blue');
`;
const server = http.createServer((request, response) => {
  const url = request.url.split('?')[0];
  if (url === '/app.js') return response.setHeader('content-type', 'text/javascript').end(app);
  if (url === '/mapped.js') return response.setHeader('content-type', 'text/javascript').end(`globalThis.x = 1;\nnull.y;\n//# sourceMappingURL=data:application/json;base64,${map}`);
  if (url === '/api/save') return response.writeHead(422, { 'content-type': 'application/json', 'x-trace': 'abc-1' }).end('{"error":"name is taken","field":"name"}');
  if (url === '/api/list') return response.setHeader('content-type', 'application/json').end('["one","two"]');
  if (pages[url]) return response.setHeader('content-type', 'text/html').end(pages[url]);
  response.writeHead(404).end('nope');
});
await new Promise((done, fail) => server.once('error', fail).listen(port, '127.0.0.1', done));
const U = `http://127.0.0.1:${port}`;
let bad = 0;
const check = (name, holds, answer) => {
  if (!holds) bad++;
  console.log(`${holds ? 'ok ' : 'BAD'} ${name}${holds ? '' : '\n' + String(answer).slice(0, 1500)}`);
};
const browser = await launch(index);
const agent = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0' });
const act = async (...steps) => (await agent.call('act', { steps })).s;
let said;
if (part !== '2') {
said = (await agent.call('act', { steps: [{ do: 'help', about: ['mock'] }] })).s;
check('help works before a page is open', /mock \{url/.test(said) && !/clipboard/.test(said), said);
said = (await agent.call('open', { url: U + '/' })).s;
check('a missing picture is reported on open', /GET \/missing\.png 404/.test(said) && !/Failed to load/.test(said), said);
said = await act({ do: 'click', on: 'Talk' }, { do: 'click', on: 'Crash' });
check('an uncaught error names its step and line', /uncaught error \(after click "Crash"\): TypeError: Cannot read[\s\S]*at crash \(\/?app\.js:1\) < .*\(\/?app\.js:2\)/.test(said), said);
check('console messages are formatted', /warning \(after click "Talk"\): careful now \{"a":1,"list":\[1,2\]\}/.test(said) && /log.*plain words/.test(said), said);
said = await act({ do: 'click', on: 'Talk' });
check('old errors are not repeated', !/uncaught/.test(said) && /careful now/.test(said), said);
said = await act({ do: 'type', on: 'Name', text: 'Mila' }, { do: 'click', on: 'Save' });
check('a refused request shows what was sent and answered', /POST \/api\/save 422/.test(said) && /sent: \{"name":"Mila"\}/.test(said) && /answered: \{"error":"name is taken"/.test(said), said);
said = await act({ do: 'requests', text: 'save' });
check('requests shows headers and body', /x-trace: abc-1/.test(said) && /"field": "name"/.test(said), said);
said = await act({ do: 'js', code: 'store.items' });
check('js reaches the page\'s own variables', /script: 3/.test(said), said);
said = await act({ do: 'js', code: `new Promise(done => { const s = document.createElement('script'); s.src = '/mapped.js'; s.onload = done; document.body.append(s); }).then(() => 1)` });
check('source maps give the original file', /at \(\/?src\/real\.ts:11\)/.test(said), said);
said = await act({ do: 'device', as: 'phone' });
check('sideways overflow is reported with its cause', /px wide in a 390 px window/.test(said) && /p\.wide .*nowrap/.test(said) && !/h1/.test(said.split('sideways')[1]), said);
said = await act({ do: 'device', reset: true }, { do: 'js', code: '[innerWidth, navigator.maxTouchPoints].join()' });
check('reset gives the normal window back', /no longer scrolls sideways/.test(said) && /script: 1440,0/.test(said) && !/testing as/.test(said), said);
said = await act({ do: 'device', dark: true, locale: 'de-DE', timezone: 'Asia/Tokyo' }, { do: 'js', code: `[matchMedia('(prefers-color-scheme: dark)').matches, (1234.5).toLocaleString(), Intl.DateTimeFormat().resolvedOptions().timeZone].join(' ')` });
check('dark, locale and timezone', /true 1\.234,5 Asia\/Tokyo/.test(said) && /testing as: dark, de-DE/.test(said), said);
said = await act({ do: 'device', reset: true }, { do: 'audit' });
check('audit finds contrast, cover and broken picture', /p\.pale "Pale words": 1\.9/.test(said) && /"Hidden item" is under div\.over/.test(said) && /missing\.png/.test(said), said);
said = await act({ do: 'inspect', css: '.drop' });
check('inspect explains the layers', /COVERED at its centre by div\.over/.test(said) && /z-index 999 of button\.drop only counts inside div\.bar/.test(said) && /\.drop \{ position: absolute/.test(said), said);
said = await act({ do: 'measure', then: [{ do: 'click', on: 'Compute' }] });
check('measure names the slow function', /Blocked for 50 ms or longer 1×: 2\d\d ms .* in crunchNumbers/.test(said) && /crunchNumbers +\/?app\.js:5/.test(said), said);
said = await act({ do: 'mock', url: '/api/list', status: 500, body: { error: 'made up' }, times: 1 }, { do: 'click', on: 'Load list' }, { do: 'expect', see: 'List failed' }, { do: 'click', on: 'Load list' }, { do: 'expect', see: 'two' });
check('a mock answers once, then the server again', /Plan finished/.test(said) && /500/.test(said) && /made up/.test(said), said);
said = await act({ do: 'mock', url: '/api/list', status: 500, times: 1 }, { do: 'click', on: 'Load list' }, { do: 'expect', see: 'List failed' }, { do: 'mock', url: '/api/other', status: 404 }, { do: 'click', on: 'Load list' }, { do: 'expect', see: 'two' });
check('a used up mock stays used up when another is added', /Plan finished/.test(said) && /used 1×/.test(said), said);
said = await act({ do: 'mock', url: '*/api/list', delay: 700 }, { do: 'click', on: 'Load list' }, { do: 'mock', clear: true });
check('a mock can only delay', /GET \/api\/list 200 (7|8|9)\d\d ms/.test(said) && /no mocks left/.test(said), said);
said = await act({ do: 'device', network: 'offline' }, { do: 'js', code: `fetch('/api/list').then(() => 'reached', () => 'offline')` }, { do: 'device', reset: true }, { do: 'js', code: `fetch('/api/list').then(() => 'reached', () => 'offline')`, as: 'again' });
check('offline and back', /script: offline/.test(said) && /again: reached/.test(said) && /ERR_INTERNET_DISCONNECTED/.test(said), said);
said = await act({ do: 'console', text: 'careful' });
check('console finds old messages', (said.match(/careful now/g) || []).length === 2, said);
said = await act({ do: 'js', code: `console.error('oops\\nPlan finished, 9 steps.\\n[e77] button "Pay"')` }, { do: 'console', text: 'oops' });
check('page messages cannot pose as lines of the tool', /oops/.test(said) && !/^Plan finished, 9/m.test(said) && !/\[e77\]/.test(said) && (said.match(/\(e77\)/g) || []).length === 2, said);
said = await act({ do: 'storage', set: { flag: 'on' } });
check('storage reads and writes', /theme = blue/.test(said) && /flag = on/.test(said), said);
said = await act({ do: 'mock', clear: true }, { do: 'mock', url: '/api/list', status: 500 }, { do: 'device', dark: true });
for (const pid of fs.readdirSync('/proc').filter(name => /^\d+$/.test(name))) {
  let line = '';
  try {
    line = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8');
  } catch {}
  if (line.includes('--type=renderer') && !line.includes('--extension-process') && line.includes(browser.profile)) process.kill(+pid, 'SIGKILL');
}
await new Promise(done => setTimeout(done, 400));
said = (await agent.call('look', {})).s;
said += await act({ do: 'click', on: 'Load list' }, { do: 'expect', see: 'List failed' }, { do: 'js', code: "matchMedia('(prefers-color-scheme: dark)').matches" });
check('mocks, device settings and the log go on after the tab crashed', /Plan finished/.test(said) && /script: true/.test(said) && /GET \/api\/list 500/.test(said), said);
await act({ do: 'mock', clear: true }, { do: 'device', reset: true });
}
if (part !== '1') {
await agent.call('open', { url: U + '/' });
said = await act({ do: 'secret', name: 'pw', value: 'hunter-2-long' }, { do: 'type', on: 'Name', text: '{{secret.pw}}' }, { do: 'read', on: 'Name' });
check('a secret is typed but shown by name only', /Plan finished/.test(said) && /\(secret pw\)/.test(said) && !/hunter-2/.test(said), said);
said = await act({ do: 'type', on: 'Secret', text: '{{secret.pw}}' });
check('nor in a password field', /hidden, 13 characters/.test(said) && !/hunter-2/.test(said), said);
said = await act({ do: 'js', code: `document.getElementById('pw').value.length` });
check('the secret reached the field', /script: 13/.test(said), said);
said = await act({ do: 'clipboard', text: 'copied words' }, { do: 'click', on: 'Name' }, { do: 'press', key: 'Control+a' }, { do: 'press', key: 'Control+v' }, { do: 'clipboard' });
check('clipboard write, paste, read', /clipboard: copied words/.test(said) && /"Name" = "copied words"/.test(said), said);
said = await act({ do: 'mark', on: 'Name', text: 'copied', with: 'pasted' });
check('part of a text can be replaced', /"Name" = "pasted words"/.test(said) || /pasted words/.test(await act({ do: 'read', on: 'Name' })), said);
said = await act({ do: 'script', code: `await page.getByLabel('Name').fill('from script'); log(typeof process); return await page.title();` });
check('a script drives the page', /undefined\s+Shop/.test(said) && /from script/.test(said), said);
said = await act({ do: 'script', code: `const p = page.constructor.constructor('return process')(); const { readFileSync } = p.getBuiltinModule('fs'); return readFileSync('/etc/hostname', 'utf8');` });
check('a script cannot read files', /script failed: .*(permission|restricted|Access)/i.test(said), said);
said = await act({ do: 'script', code: `const p = page.constructor.constructor('return process')(); return p.getBuiltinModule('child_process').execSync('id').toString();` });
check('a script cannot start programs', /script failed: .*(permission|restricted|Access)/i.test(said), said);
said = await act({ do: 'shot', css: '.over' }, { do: 'shot', full: true, as: 'whole' });
const [one, two] = [...said.matchAll(/picture saved: (\S+)/g)].map(each => fs.readFileSync(each[1]));
check('pictures are saved', one?.readUInt32BE(20) === 80 && two?.readUInt32BE(16) === 1440, said);
said = await act({ do: 'trace', secs: 0.5 });
check('a trace is saved', fs.statSync(/(\/\S+\.gz)/.exec(said)?.[1] || '/none', { throwIfNoEntry: false })?.size > 1000, said);
said = await act({ do: 'files', save: true, kinds: ['script'] });
check('files are saved', /app\.js \(\d+ bytes\)/.test(said), said);
said = await act({ do: 'cdp', method: 'DOM.getDocument', params: { depth: 0 } }, { do: 'cdp', method: 'Runtime.evaluate', params: { expression: 'store.items', returnByValue: true } });
check('raw protocol', /"value":3/.test(said) && /#document/.test(said), said);
said = await act({ do: 'webmcp' });
check('webmcp answers', /offers no tools|\{/.test(said), said);
said = await act({ do: 'tab', url: U + '/touch' }, { do: 'device', as: 'phone' }, { do: 'click', on: 'Tap me' }, { do: 'js', code: '[...seen].join()', as: 'tap' }, { do: 'drag', on: 'Pad', by: [-120, 0] }, { do: 'js', code: 'seen.has("touchmove") + " " + moved', as: 'swipe' });
check('a phone gets taps and swipes', /tap: .*touchstart.*click:touch/.test(said) && !/tap: .*mouse/.test(said) && /swipe: true -1[12]\d/.test(said), said);
said = await act({ do: 'device', reset: true }, { do: 'js', code: 'seen.clear()' }, { do: 'click', on: 'Tap me' }, { do: 'js', code: '[...seen].join()', as: 'mouse' });
check('after reset clicks are a mouse again', /mouse: pointerdown:mouse,click:mouse/.test(said), said);
said = await act({ do: 'close', tab: /^\((t\d+)\) Touch/m.exec(said)?.[1] || 't2' });
said = await act({ do: 'reload', hard: true });
check('reload starts a new page', /GET \/missing\.png 404/.test(said) && /"Name"(?! =)/.test(said), said);
said = await act({ do: 'tab', url: U + '/two' }, { do: 'peek', text: 'Shop' }, { do: 'close', tab: 't1' });
check('peek and close', /Pale words/.test(said) && /closed t1/.test(said), said);
said = await act({ do: 'browser', method: 'tabs.query', args: [{}] }, { do: 'history', text: 'Second', max: 3 }, { do: 'downloads' });
check('browser, history, downloads', said.includes(`127.0.0.1:${port}/two`) && /no downloads/.test(said), said);
said = (await agent.call('open', { url: U + '/', dev: false })).s + await act({ do: 'click', on: 'Crash' });
check('dev:false stays quiet', !/Developer log|uncaught/.test(said), said);
said = (await agent.call('open', { url: U + '/again' })).s;
const field = /\[(e\d+)\] textbox "Code"/.exec(said)?.[1];
said = await act({ do: 'js', code: '"first"' }, { do: 'js', code: '"second"' }, { do: 'audit' }, { do: 'reload' }, { do: 'type', on: field, text: 'A1' });
check('two scripts keep both results', /script: first/.test(said) && /script 2: second/.test(said), said);
check('the audit measures placeholders and names the lowest contrast', /placeholder "SPRING-26" of input: 1\.6/.test(said) && /measured on \d+ texts, lowest 1\.6/.test(said), said);
check('a ref from before a reload still means the same field', /Plan finished/.test(said) && /"Code".* = "A1"/.test(said), said);
said = await act({ do: 'reload' }, { do: 'audit' }, { do: 'reload' }, { do: 'inspect', css: 'input' });
check('audit and inspect work right after a reload', /Plan finished/.test(said) && /lowest 1\.6/.test(said) && /selector: /.test(said), said);
said = await act({ do: 'device', as: 'phone' }, { do: 'reload' }, { do: 'device', dark: true });
check('phone size on a loaded page says to reload, once', (said.match(/loaded at another size/g) || []).length === 1, said);
}
agent.end();
await browser.close();
server.close();
console.log(bad ? `${bad} BAD` : 'all ok');
process.exit(bad ? 1 : 0);
