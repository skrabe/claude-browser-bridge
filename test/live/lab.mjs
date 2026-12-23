import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chrome } from './chrome.mjs';
import { EXTENSION, HOST, SERVER } from './where.mjs';

const OURS = 'chrome-extension://fejdlcnoenbffnjelifjljifbdnbnbjc/background.js';
export const pause = ms => new Promise(done => setTimeout(done, ms));
export const session = async address => {
  const socket = new WebSocket(address);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(new Error('no devtools at ' + address));
  });
  let next = 0;
  const waiting = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) waiting.get(message.id)?.(message);
  };
  socket.onclose = () => {
    for (const answer of waiting.values()) answer({ error: { message: 'closed' } });
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const id = ++next;
    waiting.set(id, message => {
      waiting.delete(id);
      if (message.error) fail(new Error(`${method}: ${message.error.message}`));
      else done(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const run = async expression => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  return { send, run, close: () => socket.close() };
};

export async function browser(index, { profile = fs.mkdtempSync((fs.mkdirSync(os.homedir() + '/.cache/cbb-bench', { recursive: true }), os.homedir() + '/.cache/cbb-bench/sturdy-')), flags = [], extensions = [] } = {}) {
  const port = 9600 + index;
  const sock = `/tmp/cbb-${path.basename(profile)}.sock`;
  fs.mkdirSync(profile + '/NativeMessagingHosts', { recursive: true });
  fs.writeFileSync(profile + '/host.sh', `#!/bin/sh\nexport CBB_SOCK="${sock}"\nexec "${process.execPath}" "${HOST}" --native-host\n`, { mode: 0o755 });
  fs.writeFileSync(profile + '/NativeMessagingHosts/com.claude.browserbridge.json', JSON.stringify({ name: 'com.claude.browserbridge', description: 'test', path: profile + '/host.sh', type: 'stdio', allowed_origins: ['chrome-extension://fejdlcnoenbffnjelifjljifbdnbnbjc/'] }));
  fs.mkdirSync(profile + '/Default', { recursive: true });
  if (!fs.existsSync(profile + '/Default/Preferences')) fs.writeFileSync(profile + '/Default/Preferences', JSON.stringify({ extensions: { ui: { developer_mode: true } }, download: { default_directory: profile + '/downloads' }, savefile: { default_directory: profile + '/downloads' } }));
  let child;
  const answers = () => fetch(`http://127.0.0.1:${port}/json/version`).then(reply => reply.ok, () => false);
  const start = async () => {
    child = spawn(chrome(), ['--headless=new', '--user-data-dir=' + profile, '--load-extension=' + [EXTENSION, ...extensions].join(), '--disable-features=DisableLoadExtensionCommandLineSwitch', '--no-first-run', '--disk-cache-size=1000000', '--remote-debugging-port=' + port, '--window-size=1440,900', ...flags, 'about:blank'], { env: { ...process.env, CBB_SOCK: sock }, stdio: 'ignore' });
    for (let round = 0; round < 200; round++) {
      if (fs.existsSync(sock) && (await answers())) return;
      await pause(100);
    }
    throw new Error('browser did not start');
  };
  const stop = (signal = 'SIGTERM') => new Promise(done => {
    if (child.exitCode !== null || child.signalCode) return done();
    child.once('exit', () => setTimeout(done, 200));
    child.kill(signal);
  });
  const targets = async () => (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const target = async words => {
    let list = [];
    for (let round = 0; round < 20; round++) {
      list = await targets();
      const found = list.find(each => each.type === 'page' && (each.url + ' ' + each.title).includes(words));
      if (found) return found;
      await pause(50);
    }
    throw new Error(`no page with ${words} among ${list.map(each => each.type + ' ' + each.url).join(', ')}`);
  };
  const page = async words => session((await target(words)).webSocketDebuggerUrl);
  const onPage = async (words, work) => {
    const open = await page(words);
    try {
      return await work(open);
    } finally {
      open.close();
    }
  };
  const root = async work => {
    const open = await session((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
    try {
      return await work(open);
    } finally {
      open.close();
    }
  };
  const worker = async expression => {
    const found = (await targets()).find(each => each.type === 'service_worker' && each.url === OURS);
    if (!found) throw new Error('the extension worker is not running');
    const open = await session(found.webSocketDebuggerUrl);
    try {
      return await open.run(expression);
    } finally {
      open.close();
    }
  };
  const foreign = async expression => {
    const found = (await targets()).find(each => each.type === 'service_worker' && each.url.endsWith('/other.js'));
    if (!found) throw new Error('the other extension is not running');
    const open = await session(found.webSocketDebuggerUrl);
    try {
      return await open.run(expression);
    } finally {
      open.close();
    }
  };
  const killWorker = async () => {
    const found = (await targets()).find(each => each.type === 'service_worker' && each.url === OURS);
    await root(open => open.send('Target.closeTarget', { targetId: found.id }));
  };
  const hosts = () => {
    try {
      return execFileSync('pgrep', ['-P', String(child.pid), '-f', 'native-host'], { encoding: 'utf8' }).trim().split('\n').map(Number).filter(Boolean);
    } catch {
      return [];
    }
  };
  const family = (root = child.pid) => {
    const list = execFileSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
    const out = [root];
    for (let at = 0; at < out.length; at++) for (const [pid, parent] of list) if (parent === out[at]) out.push(pid);
    return out;
  };
  const crashPages = () => {
    for (const pid of family()) {
      let line = '';
      try {
        line = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ');
      } catch {}
      if (/--type=renderer/.test(line) && !/--extension-process/.test(line)) process.kill(pid, 'SIGKILL');
    }
  };
  const signal = name => {
    for (const pid of family()) {
      try {
        process.kill(pid, name);
      } catch {}
    }
  };
  const close = async () => {
    signal('SIGCONT');
    await stop();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    fs.rmSync(sock, { force: true });
  };
  await start();
  return { port, sock, profile, start, stop, targets, target, page, onPage, root, worker, foreign, killWorker, crashPages, hosts, family, signal, close, pid: () => child.pid };
}

export function agent(sock, env = {}, name = 'claude-code') {
  let child;
  let next = 0;
  let buffer = '';
  const waiting = new Map();
  const errors = [];
  const receipts = fs.mkdtempSync(os.tmpdir() + '/sturdy-receipts-');
  const start = () => {
    child = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, CBB_SOCK: sock, CBB_NOTES: '0', CBB_RECEIPTS: receipts, ...env } });
    buffer = '';
    child.stderr.on('data', data => errors.push(String(data)));
    child.stdin.on('error', () => {});
    child.stdout.on('data', data => {
      buffer += data;
      for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
        const message = JSON.parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 1);
        waiting.get(message.id)?.(message);
        waiting.delete(message.id);
      }
    });
    child.on('exit', () => {
      for (const answer of waiting.values()) answer({ gone: true });
      waiting.clear();
    });
    return rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '1' } });
  };
  const rpc = (method, params) => new Promise(done => {
    const id = ++next;
    waiting.set(id, done);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const call = async (tool, args = {}, limit = 30_000) => {
    const started = performance.now();
    const reply = await Promise.race([rpc('tools/call', { name: tool, arguments: args }), pause(limit).then(() => ({ hung: true }))]);
    const at = performance.now();
    const text = reply.hung ? 'HUNG' : reply.gone ? 'SERVER GONE' : (reply.result?.content || [{ text: JSON.stringify(reply) }]).map(part => part.text || '<image>').join('\n');
    return { text, error: !!reply.result?.isError, ms: Math.round(at - started), at };
  };
  const ready = start();
  return {
    cancel: () => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: next, reason: 'user' } }) + '\n'),
    ask: async (method, params = {}) => (await ready, rpc(method, params)),
    call: async (...args) => (await ready, call(...args)),
    act: async (steps, more = {}) => (await ready, call('act', { steps, ...more })),
    restart: async (signal = 'SIGKILL') => {
      child.kill(signal);
      await new Promise(done => child.once('exit', done));
      await start();
    },
    errors, receipts, pid: () => child.pid, signal: name => child.kill(name),
    end: () => new Promise(done => {
      const over = () => done(fs.rmSync(receipts, { recursive: true, force: true }));
      if (child.exitCode !== null) return over();
      child.once('exit', over);
      child.stdin.end();
      setTimeout(() => child.kill('SIGKILL'), 8000).unref();
    }),
  };
}

export function site(port = 0) {
  const orders = [];
  const held = [];
  const hits = [];
  const hooks = { order: null };
  const flags = { delay: 0, drop: false, status: 200 };
  const shell = (title, body) => `<!doctype html><meta charset=utf-8><title>${title}</title><style>body{font:16px sans-serif;margin:24px}label{display:block;margin:6px}</style>${body}`;
  const fields = count => Array.from({ length: count }, (_, index) => `<label>Field ${index + 1} <input name=f${index + 1}></label>`).join('');
  const pages = {
    '/': () => shell('Start', '<h1>Start</h1><a href=/work>Work</a> <a href=/shop>Shop</a>'),
    '/work': () => shell('Work', `<h1>Work order</h1><form onsubmit="event.preventDefault();send()">${fields(12)}<button>Send order</button></form><p id=out role=status></p><script>
      async function send(){const out=document.getElementById('out');out.textContent='Sending...';const body=JSON.stringify({...Object.fromEntries(new FormData(document.forms[0])),press:Math.random()});
      try{const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body});const j=await r.json();out.textContent=r.ok?'Order '+j.number+' placed':'Failed: '+j.error}catch(e){out.textContent='Could not reach the shop'}}</script>`),
    '/shop': () => shell('Shop', '<h1>Checkout</h1><form method=post action=/pay><label>Name <input name=name></label><label>Card <input name=card autocomplete=cc-number></label><button>Place order</button></form>'),
    '/orders': () => shell('Your orders', `<h1>Your orders</h1><ul>${orders.map(each => `<li>Order ${each.number}</li>`).join('')}</ul>`),
    '/hog': () => shell('Hog', '<h1>Hog</h1><button id=b onclick="hog(+(new URLSearchParams(location.search).get(\'ms\')||60000))">Compute</button><p id=out></p><script>function hog(ms){const end=performance.now()+ms;while(performance.now()<end);document.getElementById("out").textContent="Computed"}</script>'),
    '/alerts': () => shell('Alerts', '<h1>Alerts</h1><button onclick="for(let i=0;;i++)alert(\'Notice \'+i)">Go</button>'),
    '/alerts-timer': () => shell('Alerts timer', '<h1>Alerts timer</h1><button onclick="setInterval(()=>alert(\'Again\'),30)">Go</button><p>Fine print</p>'),
    '/confirm': () => shell('Confirm', '<h1>Confirm</h1><button onclick="out.textContent=confirm(\'Really delete?\')?\'Deleted\':\'Kept\'">Delete</button><p id=out></p>'),
    '/login': () => shell('Login', '<h1>Login</h1><form onsubmit="event.preventDefault();out.textContent=\'Wrong password: \'+this.p.value"><label>Email <input name=e></label><label>Password <input name=p type=password></label><button>Sign in</button></form><p id=out></p>'),
    '/next': () => shell('Next', '<h1>Next page</h1><p>You arrived.</p>'),
  };
  const huge = count => shell('Huge', `<h1>Huge</h1><button onclick="out.textContent='Pressed'">Top button</button><p id=out></p><label>Note <input name=note></label><div id=box></div><script>
    const box=document.getElementById('box');let html='';for(let i=0;i<${Math.floor(count / 5)};i++)html+='<div class=row><span>Item '+i+'</span><a href="/item/'+i+'">Open '+i+'</a><b>'+i*3+' EUR</b><i>x</i></div>';box.innerHTML=html</script>`);
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://x');
    hits.push(request.method + ' ' + request.url);
    if (hits.length > 2000) hits.shift();
    response.setHeader('connection', 'close');
    let body = '';
    for await (const chunk of request) body += chunk;
    const html = text => {
      response.setHeader('content-type', 'text/html');
      response.end(text);
    };
    if (request.method === 'POST' && /^\/(api\/order|pay)$/.test(url.pathname)) {
      const same = url.pathname !== '/pay' && /"press"/.test(body) && orders.find(each => each.body === body);
      if (same) return response.destroy();
      const order = { number: orders.length + 1, body, at: performance.now() };
      orders.push(order);
      await hooks.order?.(order);
      if (flags.delay) await pause(flags.delay);
      if (flags.drop) return response.destroy();
      if (url.pathname === '/pay') return html(shell('Thank you', `<h1>Thank you</h1><p>Order ${order.number} placed</p>`));
      response.statusCode = flags.status;
      response.setHeader('content-type', 'application/json');
      return response.end(JSON.stringify(flags.status < 400 ? { number: order.number } : { error: 'server trouble' }));
    }
    if (url.pathname === '/never') return held.push(response);
    if (url.pathname === '/half') {
      response.setHeader('content-type', 'text/html');
      response.write(shell('Half', '<h1>Half a page</h1><p>The rest never comes.</p><button onclick="this.textContent=\'Pressed\'">Press</button>'));
      return held.push(response);
    }
    if (url.pathname === '/slow') await pause(+(url.searchParams.get('ms') || 3000));
    if (url.pathname === '/huge') return html(huge(+(url.searchParams.get('n') || 500000)));
    if (url.pathname.startsWith('/file/')) {
      await pause(120);
      response.setHeader('content-disposition', `attachment; filename="report-${url.pathname.slice(6)}.txt"`);
      response.setHeader('content-type', 'application/octet-stream');
      return response.end('file ' + url.pathname.slice(6));
    }
    if (url.pathname.startsWith('/item/')) return html(shell('Item ' + url.pathname.slice(6), `<h1>Item ${url.pathname.slice(6)}</h1><button onclick="this.textContent='In basket ${url.pathname.slice(6)}'">Add</button><label>Note <input name=note></label><a href=/item/${+url.pathname.slice(6) + 1}>Next item</a><a target=_blank href=/item/${+url.pathname.slice(6) + 1000}>Details</a> <a href=/file/${url.pathname.slice(6)}>Get file</a>`));
    const page = pages[url.pathname];
    if (page) return html(page());
    if (url.pathname === '/slow') return html(shell('Slow', '<h1>Slow page</h1>'));
    response.statusCode = 404;
    response.end('nope');
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done({
    url: `http://127.0.0.1:${server.address().port}`, orders, hits, hooks, flags, pages, shell,
    close: () => {
      for (const each of held) each.destroy();
      server.closeAllConnections();
      server.close();
    },
  })));
}

export const report = () => {
  const lines = [];
  let bad = 0;
  return {
    check(name, holds, detail = '') {
      if (!holds) bad++;
      lines.push({ name, holds: !!holds });
      console.log(`${holds ? 'ok  ' : 'FAIL'} ${name}${detail && (!holds || process.env.LAB_VERBOSE) ? '\n       ' + String(detail).slice(0, 1500).replaceAll('\n', '\n       ') : ''}`);
      return holds;
    },
    end() {
      console.log(`\n${lines.length - bad} of ${lines.length} hold`);
      return bad;
    },
  };
};
