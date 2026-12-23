import http from 'node:http';
import fs from 'node:fs';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { SERVER } from './where.mjs';

const here = import.meta.dirname;
const argument = name => process.argv.find(each => each.startsWith(name + '='))?.slice(name.length + 1);
const index = +(argument('index') || 10);
const only = (argument('only') || '').split(',').filter(Boolean);
const verbose = process.argv.includes('-v');
const PORT = 9300 + index;
const HOME = `http://127.0.0.1:${PORT}`;
const AWAY = `http://localhost:${PORT}`;

const pages = new Map();
const families = [];
for (const file of fs.readdirSync(here + '/families').sort()) {
  const name = file.replace('.mjs', '');
  if (only.length && !only.some(each => name === each.split(':')[0])) continue;
  const family = await import(`./families/${file}`);
  for (const [path, body] of Object.entries(family.pages)) pages.set(`/${name}/${path}`, body);
  families.push({ name, cases: family.cases });
}
const posted = [];
const server = http.createServer((request, response) => {
  const path = request.url.split(/[?#]/)[0];
  if (path.startsWith('/vendor/')) {
    response.setHeader('content-type', path.endsWith('.css') ? 'text/css' : path.endsWith('.webm') ? 'video/webm' : 'text/javascript');
    const file = fs.readFileSync(here + path);
    const part = /bytes=(\d+)-(\d*)/.exec(request.headers.range || '');
    if (!part) return response.end(file);
    const end = part[2] ? +part[2] : file.length - 1;
    response.writeHead(206, { 'accept-ranges': 'bytes', 'content-range': `bytes ${part[1]}-${end}/${file.length}` });
    return response.end(file.subarray(+part[1], end + 1));
  }
  if (request.method === 'POST') {
    request.resume();
    posted.push(path);
    if (path.endsWith('/refused')) response.statusCode = 429;
    return response.end('ok');
  }
  const body = pages.get(path);
  if (typeof body === 'function') return body(response);
  response.setHeader('content-type', 'text/html; charset=utf-8');
  if (body === undefined) response.statusCode = 404;
  response.end(body === undefined ? 'nothing here' : '<!doctype html>' + body.replaceAll('AWAY', AWAY).replaceAll('HOME', HOME));
}).listen(PORT);

const jobs = [];
for (const { name, cases } of families) for (const [label, page, work] of cases) {
  const filter = only.find(each => each.startsWith(name + ':'));
  if (!filter || label.includes(filter.slice(name.length + 1))) jobs.push({ name, label, page, work });
}
let failed = 0;
let passed = 0;
const slow = [];

const lane = async number => {
  const browser = await launch(number);
  const agent = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0' });
  const evaluate = async (url, expression) => {
    const list = await (await fetch(browser.cdp + '/json')).json();
    const target = list.filter(each => each.type === 'page' || each.type === 'iframe').find(each => each.url.split(/[?#]/)[0].endsWith(url));
    if (!target) return `(no page ${url})`;
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise(done => (socket.onopen = done));
    socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    const answer = await Promise.race([new Promise(done => (socket.onmessage = event => JSON.parse(event.data).id === 1 && done(JSON.parse(event.data)))), new Promise(done => setTimeout(() => done({}), 4000))]);
    socket.close();
    return answer.result?.result?.value ?? JSON.stringify(answer).slice(0, 300);
  };
  const blocked = async (url, work) => {
    const list = await (await fetch(browser.cdp + '/json')).json();
    const socket = new WebSocket(list.find(each => each.type === 'page' && each.url.endsWith(url)).webSocketDebuggerUrl);
    await new Promise(done => (socket.onopen = done));
    let id = 0;
    const send = (method, params) => socket.send(JSON.stringify({ id: ++id, method, params }));
    socket.onmessage = event => /"Page.frameNavigated"/.test(event.data) && /about:blank/.test(event.data) && send('Input.setIgnoreInputEvents', { ignore: false });
    send('Page.enable', {});
    send('Input.setIgnoreInputEvents', { ignore: true });
    try {
      return await work();
    } finally {
      send('Input.setIgnoreInputEvents', { ignore: false });
      setTimeout(() => socket.close(), 200);
    }
  };
  const clear = async () => {
    const list = await (await fetch(browser.cdp + '/json')).json();
    for (const each of list) if (each.type === 'page' && each.url.startsWith('http')) await fetch(`${browser.cdp}/json/close/${each.id}`).catch(() => {});
  };
  const shut = async url => {
    const list = await (await fetch(browser.cdp + '/json')).json();
    for (const each of list) if (each.type === 'page' && each.url.endsWith(url)) await fetch(`${browser.cdp}/json/close/${each.id}`);
  };
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name, label, page, work } = job;
    const log = [];
    const problems = [];
    const call = async (tool, args) => {
      const reply = await Promise.race([agent.call(tool, args), new Promise(done => setTimeout(() => done({ ms: 40000, s: '(no answer in 40 s)', err: true }), 40000))]);
      log.push(`-- ${tool} ${JSON.stringify(args).slice(0, 400)} (${reply.ms} ms${reply.err ? ', error' : ''})\n${reply.s}`);
      return reply;
    };
    const tools = {
      HOME, AWAY, posted, call, shut, blocked,
      act: (...steps) => call('act', { steps }),
      find: query => call('find', { queries: [query] }),
      look: (args = {}) => call('look', args),
      open: url => call('open', { url }),
      js: (expression, url = `/${name}/${page}`) => evaluate(url, expression),
      ok: (what, good, detail = '') => {
        if (!good) problems.push(what + (detail === '' ? '' : `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`));
      },
    };
    const started = Date.now();
    try {
      tools.first = await call('open', { url: `${HOME}/${name}/${page}` });
      await work(tools);
    } catch (error) {
      problems.push('threw ' + error.message);
    }
    if (problems.length) failed++;
    else passed++;
    slow.push([Date.now() - started, label]);
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}: ${label} (${Date.now() - started} ms)${problems.map(each => '\n       ' + each).join('')}`);
    if (verbose || (problems.length && process.argv.includes('-f'))) console.log(log.join('\n').replace(/^/gm, '     | '));
    await clear();
  }
  agent.end();
  await browser.close();
};
await Promise.all(Array.from({ length: Math.min(+(argument('lanes') || 3), jobs.length) }, (_, number) => lane(index + number)));
console.log(`${passed} passed, ${failed} failed`);
server.close();
process.exit(failed ? 1 : 0);
