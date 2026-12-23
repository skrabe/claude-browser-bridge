import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { keepFile } from './dev.mjs';
import { GUIDE } from './guide.mjs';
import { hide } from './vault.mjs';

const J = JSON.stringify;
const cut = (text, size) => (text.length > size ? `${text.slice(0, size)}\n(cut here: ${size} of ${text.length} characters; set max for more)` : text);
const ALLOWED = new Set(['executeCdp', 'humanInput', 'listFrames', 'frameOffsetOf', 'getDialog', 'handleDialog', 'getHistory', 'getUserTabs', 'claimTab', 'closeAgentTab', 'createTab', 'activateTab', 'release', 'markRef', 'readConsole', 'screenshot', 'waitDownload', 'waitFor']);
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'text/css': 'css', 'text/javascript': 'js', 'application/javascript': 'js', 'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf' };

export const createMore = ({ link, Surprise, resolve, tabs, inPage, markCode, group, listTabs, tabLines, job }) => {
  const secrets = new Map();
  const fail = text => {
    throw new Surprise(text);
  };
  const runInChild = ({ tabId, script, timeoutMs }) => new Promise((done, reject) => {
    const folder = path.join(import.meta.dirname, 'script');
    const child = fork(path.join(folder, 'run.mjs'), [], { execArgv: [process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission', `--allow-fs-read=${folder}/*`, `--allow-fs-read=${folder}`], env: {}, serialization: 'json', stdio: 'ignore' });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs + 3000);
    let over = null;
    const mine = job();
    const watch = setInterval(() => mine?.stop && child.kill('SIGKILL'), 150);
    const rest = () => {
      clearTimeout(timer);
      clearInterval(watch);
    };
    child.on('message', async message => {
      if (message.over) return (over = message.over);
      let answer;
      try {
        if (!ALLOWED.has(message.method)) throw new Error(`${message.method} is not available in a script`);
        answer = { result: await link.call(message.method, message.method === 'createTab' ? { ...message.params, group: group() || message.params?.group } : message.params, { limit: 130_000 }) };
      } catch (error) {
        answer = { error: error.message };
      }
      if (child.connected) child.send({ id: message.id, ...answer });
    });
    child.on('error', error => {
      rest();
      reject(error);
    });
    child.on('exit', () => {
      rest();
      done(over || { error: 'the script did not finish in time', logs: [] });
    });
    child.send({ tabId, script, timeoutMs, secrets: [...secrets].filter(([name]) => script.includes(name)) });
  });

  const steps = {
    async clipboard(page, step) {
      if (step.text == null) return (await link.call('clipboardRead', { tabId: page.tabId })).text || '(the clipboard holds no text)';
      await link.call('clipboardWrite', { tabId: page.tabId, text: String(step.text) });
      return null;
    },
    async mark(page, step, context) {
      if (!step.on || !step.text) fail(GUIDE.mark);
      const id = await resolve(step.on, context, step);
      const wanted = { text: step.text, before: step.before, after: step.after, caret: step.caret, which: step.which };
      if ((await page.handsOn(id, 'editorOf', id)) === 'code') await markCode(id, whole => inPage(page, 'spotIn', whole, wanted));
      else await inPage(page, 'mark', id, wanted);
      if (step.with === '') await page.chord('Delete');
      else if (step.with != null) await page.paste(String(step.with));
      return null;
    },
    async secret(page, step) {
      if (step.name && step.value != null) {
        secrets.set(String(step.name), String(step.value));
        hide(step.value, String(step.name));
      }
      else if (step.clear) step.name ? secrets.delete(step.name) : secrets.clear();
      return secrets.size ? `kept: ${[...secrets.keys()].map(name => `{{secret.${name}}}`).join(', ')}` : 'no secrets kept';
    },
    async credential(page, step) {
      if (!step.fields?.length) fail(GUIDE.credential);
      const { status } = await link.call('requestCredential', { tabId: page.tabId, reason: step.reason || step.ask, fields: step.fields, submit: step.submit, timeoutMs: (step.secs || 180) * 1000 }, { limit: 310_000 });
      if (status !== 'submitted') fail(`the user's sign-in window ended with: ${status}`);
      await page.loaded().catch(() => {});
      return 'the user filled it in';
    },
    async downloads(page, step) {
      const { downloads } = await link.call('listDownloads', { limit: step.max || 10 });
      return downloads.map(({ state, filename, url }) => `${state} ${filename || '(waiting for a place to save)'} from ${url.slice(0, 160)}`).join('\n') || 'no downloads in this session';
    },
    async files(page, step) {
      const found = await link.call('pageAssets', { tabId: page.tabId, kinds: step.kinds });
      if (!step.save) return [`${found.assets.length} files${found.inlineSvgs.length ? ` and ${found.inlineSvgs.length} inline SVGs` : ''}`, ...found.assets.slice(0, step.max || 80).map(({ kind, url, name }) => `${kind} ${url || name}`)].join('\n');
      const { assets, failures } = await link.call('fetchAssets', { tabId: page.tabId, kinds: step.kinds, limit: step.max }, { limit: 190_000 });
      const folder = `files-${Date.now()}`;
      const used = new Set();
      const save = (name, data, type) => {
        let plain = name.replace(/[^\w.-]+/g, '-').replace(/^\.+/, '').slice(0, 80) || 'file';
        if (!/\.\w{1,5}$/.test(plain)) plain += '.' + (EXTENSIONS[String(type).split(';')[0]] || 'bin');
        while (used.has(plain)) plain = plain.replace(/(\.\w+)$/, '-2$1');
        used.add(plain);
        return keepFile(path.join(folder, plain), data);
      };
      const lines = assets.map(({ name, url, contentType, b64, bytes }) => `${save((url.startsWith('data:') ? name : url.split('/').pop().split('?')[0]) || name, Buffer.from(b64, 'base64'), contentType)} (${bytes} bytes) from ${url.slice(0, 160)}`);
      if (!step.kinds || step.kinds.includes('svg')) lines.push(...found.inlineSvgs.map(({ name, markup }) => save(name + '.svg', markup)));
      return [...lines, ...failures.map(({ url, reason }) => `not saved: ${url} (${reason})`)].join('\n');
    },
    async webmcp(page, step) {
      if (step.name) return J((await link.call('webmcpCall', { tabId: page.tabId, name: step.name, arguments: step.args || {} })).result, null, 1);
      const { tools, declarative } = await link.call('webmcpTools', { tabId: page.tabId });
      return [...tools, ...declarative].map(each => J(each)).join('\n') || 'this page offers no tools of its own';
    },
    async cdp(page, step) {
      if (step.events) return (await link.call('cdpEvents', { tabId: page.tabId, limit: 1000, methods: [].concat(step.events) })).events.slice(-(step.max || 30)).map(({ method, params }) => `${method} ${J(params).slice(0, 1500)}`).join('\n') || 'no such events';
      if (!step.method) fail(GUIDE.cdp);
      return cut(J(await link.call('executeCdp', { tabId: page.tabId, cdpMethod: step.method, cdpParams: step.params || {}, ...(step.method === 'Runtime.evaluate' ? { world: 'page' } : {}) })), step.max || 8000);
    },
    async script(page, step) {
      if (!step.code) fail(GUIDE.script);
      const { result, error, logs = [] } = await runInChild({ tabId: page.tabId, script: step.code, timeoutMs: Math.min(step.secs || 60, 300) * 1000 });
      const lines = cut([...logs, ...(result == null ? [] : [typeof result === 'string' ? result : J(result, null, 1)])].join('\n'), step.max || 12_000);
      if (error) fail(`the script failed: ${error}${lines ? '\n' + lines : ''}`);
      await page.run('pageReader.settle(80, 900)');
      return lines || 'done';
    },
    async peek(page, step) {
      const { tabs: open, matches: found } = await listTabs(step.text);
      if (!step.text) return `${open.length} open tabs:\n${tabLines(open, 60)}`;
      if (found.length !== 1) return `${found.length} open tabs match, take one with its number:\n${tabLines(found.length ? found : open)}`;
      const seen = await link.call('peekTab', { tabId: found[0].id, limit: step.max || 12_000 });
      return `${seen.title} · ${seen.url}\n${seen.text}`;
    },
    async browser(page, step) {
      const [namespace, method] = String(step.method || '').split('.');
      if (!namespace) fail(GUIDE.browser);
      return cut(J(await link.call('manage', { namespace, method, args: step.args || [] })), step.max || 8000);
    },
    async history(page, step) {
      const { entries } = await link.call('getHistory', { text: step.text || '', maxResults: step.max || 30 });
      return entries.map(({ url, title, lastVisit }) => `${new Date(lastVisit).toISOString().slice(0, 16)} ${title} · ${url}`).join('\n') || 'nothing found';
    },
    async close(page, step) {
      return tabs.leave(step.tab, 'closeAgentTab');
    },
    async release(page, step) {
      return tabs.leave(step.tab, 'release');
    },
    async show(page, step) {
      await link.call('activateTab', { tabId: step.tab ? tabs.idOf(step.tab) : page.tabId });
      return null;
    },
  };
  return {
    steps,
    secret: name => secrets.get(name),
    secretNames: () => [...secrets.keys()],
  };
};
