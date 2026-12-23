import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import { pack, reader, SOCKET } from './wire.mjs';

const TICK = 200;
const PATIENCE = 8000;
const pause = ms => new Promise(done => setTimeout(done, ms));
export const coded = (code, text, more = {}) => Object.assign(new Error(text), { code }, more);

let elapsed = 0;
let ticked = performance.now();
const watchers = new Set();
export const awake = () => elapsed + Math.min(performance.now() - ticked, TICK * 2);
setInterval(() => {
  elapsed = awake();
  ticked = performance.now();
  for (const watcher of watchers) watcher(elapsed);
}, TICK).unref();

const running = pid => {
  try {
    return process.kill(pid, 0);
  } catch (error) {
    return error.code === 'EPERM';
  }
};
const { version: WANTED } = JSON.parse(fs.readFileSync(new URL('../../extension/manifest.json', import.meta.url), 'utf8'));
const major = version => +String(version || 0).split('.')[0];
const RELOADED = SOCKET + '.reloaded';
const mayReload = () => {
  try {
    if (Date.now() - fs.statSync(RELOADED).mtimeMs < 600_000 && fs.readFileSync(RELOADED, 'utf8') === WANTED) return false;
  } catch {}
  try {
    fs.rmSync(RELOADED, { force: true });
    fs.writeFileSync(RELOADED, WANTED, { flag: 'wx', mode: 0o600 });
    return true;
  } catch {
    return false;
  }
};
const REPEATABLE = new Set(['getInfo', 'hostInfo', 'hello', 'getUserTabs', 'cdpEvents', 'listFrames', 'listDownloads', 'handoffState', 'openedBy', 'loadState', 'getDialog', 'mend', 'claimTab', 'setFront']);

export function connect({ name = 'agent' } = {}) {
  const agent = crypto.randomUUID();
  const waiting = new Map();
  let next = 0;
  let socket = null;
  let opening = null;
  let browser = null;
  let epoch = 0;
  let generation = 0;
  let failure = null;
  let greeting = null;
  let pinged = 0;
  let title = name;

  const trusted = () => {
    const file = fs.statSync(SOCKET);
    if (process.getuid && file.uid !== process.getuid()) throw coded('off', `${SOCKET} belongs to another user of this computer, so it was not used`);
  };
  const plug = () => new Promise((done, fail) => {
    trusted();
    const made = net.createConnection(SOCKET);
    made.on('connect', () => done(made));
    made.on('error', fail);
    made.on('close', () => {
      if (socket === made) {
        socket = null;
        comeBack(0);
      }
      for (const [id, entry] of waiting) if (entry.socket === made) {
        waiting.delete(id);
        entry.fail(coded('lost', 'the connection to the browser was lost'));
      }
      fail(coded('lost', 'the connection to the browser was lost'));
    });
    made.on('data', reader(message => {
      pinged = 0;
      const entry = waiting.get(message.id);
      if (!entry) return;
      waiting.delete(message.id);
      if (!message.error) return entry.done(message.result);
      const [, code, text] = /^#(\w+)# ([\s\S]*)$/.exec(message.error) || [null, /No tab with (given )?id/i.test(message.error) ? 'noTab' : undefined, message.error];
      entry.fail(coded(code, text.replace(/ — dialog_handle[\s\S]*/, '')));
    }, () => made.destroy()));
  });
  const send = (on, method, params, limit) => new Promise((done, fail) => {
    const id = 'p' + ++next;
    const began = awake();
    waiting.set(id, { socket: on, done, fail, began, end: began + limit, limit, method, params });
    on.write(pack({ id, method, params: { ...params, agent } }));
  });
  watchers.add(now => {
    if (!waiting.size) return void (pinged = 0);
    for (const [id, entry] of waiting) if (now > entry.end) {
      waiting.delete(id);
      entry.fail(coded('late', `${entry.params?.cdpMethod || entry.method} got no answer in ${Math.round(entry.limit / 1000)} s`));
    }
    if (pinged && now - pinged > 3500) {
      failure = coded('frozen', 'the browser does not answer at all: it is frozen, or the computer is overloaded');
      pinged = 0;
      for (const [id, entry] of waiting) {
        waiting.delete(id);
        entry.fail(failure);
      }
    } else if (!pinged && socket && [...waiting.values()].some(entry => now - entry.began > 2500)) {
      pinged = now;
      send(socket, 'getInfo', {}, 60_000).catch(() => {});
    }
  });

  const open = async once => {
    let began = awake();
    let known = browser;
    for (;;) {
      try {
        const made = await plug();
        const host = await send(made, 'hostInfo', {}, 2500).catch(error => {
          if (/unknown method/.test(error.message)) return {};
          throw error;
        });
        greeting = await send(made, 'hello', { name: title, owner: String(process.ppid) }, 3000).catch(error => {
          if (/unknown method/.test(error.message)) return {};
          throw error;
        });
        const { version = '', code } = await send(made, 'getInfo', {}, 3000);
        const apart = major(code) !== major(WANTED);
        if (code !== WANTED && (apart || host.clients === 1) && mayReload()) {
          await send(made, 'reloadExtension', {}, 3000).catch(() => {});
          made.destroy();
          await pause(1500);
          began = awake();
          continue;
        }
        if (apart) {
          made.destroy();
          throw coded('old', `the browser still runs an older version of the extension (${code || version}), and this tool needs ${WANTED}. Nothing was done. Press reload on "Claude Browser Bridge" at chrome://extensions, then call again`);
        }
        if (browser && host.browser && host.browser !== browser) epoch++;
        browser = host.browser || browser;
        socket = made;
        generation++;
        return made;
      } catch (error) {
        if (once || /^(off|old)$/.test(error.code)) throw error;
        const waited = awake() - began;
        const alive = known && running(known);
        if (waited > (known && !alive ? 4500 : PATIENCE) || (known === null && waited > 5000)) {
          throw coded('off', known && !alive ? 'the browser was closed' : alive ? 'the browser runs, but its extension does not answer (it may be switched off or reloading)' : 'no browser is connected: it is not running, or its extension is switched off');
        }
        await pause(120);
      }
    }
  };
  let gone = false;
  const comeBack = attempt => {
    if (gone || attempt > 90) return;
    setTimeout(() => {
      if (gone || socket || opening || waiting.size) return;
      opening = open(true).finally(() => (opening = null));
      opening.catch(() => comeBack(attempt + 1));
    }, attempt < 4 ? 1500 : 20_000).unref();
  };
  const ready = async () => {
    if (failure) throw failure;
    if (socket && !socket.destroyed) return socket;
    if (opening) await opening.catch(() => {});
    if (socket && !socket.destroyed) return socket;
    opening ||= open().catch(error => {
      failure = error;
      throw error;
    }).finally(() => (opening = null));
    return opening;
  };
  const call = async (method, params = {}, { limit = 20_000, again = REPEATABLE.has(method) } = {}) => {
    for (let attempt = 0; ; attempt++) {
      const on = await ready();
      try {
        return await send(on, method, params, limit);
      } catch (error) {
        if (!/^(lost|detached)$/.test(error.code) || !again || attempt > 3) throw error;
      }
    }
  };
  const close = async () => {
    gone = true;
    if (!socket) return;
    await Promise.race([send(socket, 'agentGone', { agent, now: true }, 1000).catch(() => {}), pause(700)]);
    socket?.destroy();
  };
  return { agent, call, close, epoch: () => epoch, generation: () => generation, fresh: () => (failure = null), greeting: () => greeting, rename: name => (title = name), tie: () => ready() };
}
