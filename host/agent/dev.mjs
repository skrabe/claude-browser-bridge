import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { callOf, wait } from './page.mjs';
import { isMine, forgetMaps, pathOf, place, framesIn, traceText } from './frames.mjs';
import { GUIDE, guide } from './guide.mjs';
import { ownFolder, withoutPasswords } from './vault.mjs';
import { tidy as flat } from './text.mjs';

const J = JSON.stringify;
const SCRIPT = fs.readFileSync(new URL('./page/devpage.js', import.meta.url), 'utf8') + '\n//# sourceURL=page-developer.js';
const OWN_NOISE = /^\[vite\]|^\[HMR\]|^\[Fast Refresh\]|Download the React DevTools|^\[webpack-dev-server\]|^\[next\]/;
const API = /^(XHR|Fetch|EventSource|WebSocket|Ping)$/;
const INTERNAL = /\/@vite\/|\/@react-refresh|\/__vite_ping|\/_next\/(static\/(webpack|development)|webpack-hmr)|\/sockjs-node|\.hot-update\.|\/__nextjs|\/favicon\.ico(\?|$)/;
const PHONES = {
  phone: { width: 390, height: 844, scale: 3, mobile: true },
  tablet: { width: 820, height: 1180, scale: 2, mobile: true },
  desktop: { width: 1440, height: 900, scale: 1, mobile: false },
};
const LINES = {
  offline: [true, 0, 0, 0], 'slow 3g': [false, 50000, 50000, 2000], 'fast 3g': [false, 180000, 84375, 562.5], 'slow 4g': [false, 180000, 84375, 562.5], 'fast 4g': [false, 450000, 337500, 75], none: [false, -1, -1, 0],
};
const clip = (text, size) => (text.length > size ? text.slice(0, size) + `… (${text.length - size} more characters)` : text);
const number = value => Math.round(value).toLocaleString('en');
const shelf = path.join(os.tmpdir(), `browser-files-${os.userInfo().username}`);
const written = new Set();
export const keepFile = (name, data, again) => {
  ownFolder(shelf);
  for (const old of fs.readdirSync(shelf)) if (Date.now() - fs.statSync(path.join(shelf, old)).mtimeMs > 43_200_000) fs.rmSync(path.join(shelf, old), { recursive: true, force: true });
  const file = path.isAbsolute(name) ? name : path.join(shelf, name);
  if (!written.has(file) && fs.existsSync(file) && !again) throw Object.assign(new Error(`${file} already exists and is not from this session. Nothing was saved. Give another name, or again:true to replace it`), { fromPage: true });
  written.add(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data, { mode: 0o600 });
  return file;
};
const stamp = () => new Date().toISOString().slice(11, 23).replace(/[:.]/g, '-');

export const createDev = ({ link, Surprise, unmarked, runSteps, resolve }) => {
  const states = new WeakMap();
  const stateOf = page => {
    if (!states.has(page)) states.set(page, { on: false, seen: 0, device: null, wide: '', told: 0, shown: false, overlay: '', mocks: [], origin: 0 });
    return states.get(page);
  };
  const fail = text => {
    throw new Surprise(text);
  };
  const inPage = async (page, name, ...args) => {
    const call = callOf('pageDev', name, args);
    if (!(await page.run('!!globalThis.pageDev'))) await page.run(`(() => {\n${SCRIPT}\n})()`);
    return page.run(call);
  };
  const turnOn = async page => {
    const state = stateOf(page);
    const { sequence, fresh } = await link.call('developer', { tabId: page.tabId, on: true });
    if (!state.on || fresh) state.seen = state.told = 0;
    const lost = state.on && fresh;
    state.on = true;
    if (lost && state.mocks.length) await sendMocks(page);
    if (lost && state.device) await setDevice(page, state.device);
    return sequence;
  };
  const sendMocks = async page => {
    const state = stateOf(page);
    const { mocks } = await link.call('developerMocks', { tabId: page.tabId, mocks: state.mocks });
    if (mocks) state.mocks = mocks;
  };
  const begin = async (page, url, wanted) => {
    if (wanted === false) return (stateOf(page).off = true);
    if (stateOf(page).off && !wanted) return;
    if (wanted || isMine(url)) await turnOn(page);
  };
  const active = page => !!page && stateOf(page).on;
  const mark = async page => (active(page) ? turnOn(page) : 0);
  const logOf = async (page, options) => {
    let log = await link.call('developerLog', { tabId: page.tabId, ...options });
    if (log.lost) {
      await turnOn(page);
      log = await link.call('developerLog', { tabId: page.tabId, ...options });
    }
    if (log.mocks?.length) stateOf(page).mocks = log.mocks;
    return log;
  };

  const shortUrl = (url, base) => {
    try {
      const parsed = new URL(url);
      return parsed.origin === base ? parsed.pathname + parsed.search : url.length > 160 ? url.slice(0, 157) + '…' : url;
    } catch {
      return url;
    }
  };
  const outcome = request => (request.failure ? `FAILED (${request.failure})` : request.status ? `${request.status}${request.revalidated ? ' (304 from the server)' : ''}` : request.socket ? (request.done ? 'closed' : 'open') : 'no answer yet');
  const took = request => (request.ended && request.started ? `${number((request.ended - request.started) * 1000)} ms` : '');
  const bytes = size => (size == null ? '' : size < 1000 ? `${size} B` : size < 1e6 ? `${(size / 1000).toFixed(1)} kB` : `${(size / 1e6).toFixed(1)} MB`);
  const bad = request => (request.status >= 400 || (request.failure && request.failure !== 'canceled'));
  const requestLine = (request, base) => [`${request.method} ${shortUrl(request.url, base)}`, outcome(request), took(request), request.cached ? `from ${request.cached} cache` : ''].filter(Boolean).join(' ');

  const scriptsOf = page => () => page.run(`performance.getEntriesByType('resource').map(each => each.name).filter(name => /\\.m?js(\\?|$)/.test(name))`).catch(() => []);

  const messageText = async (page, { text, trace = [], kind }, size = 700) => {
    const inside = framesIn(text);
    const plain = text.replace(/\n\s+at .*(?=\n|$)/g, '').trim();
    const frames = await traceText(inside.length ? inside : trace, 4, scriptsOf(page)).catch(() => '');
    return clip(plain, size) + (frames ? `\n    at ${frames}` : '');
  };
  const hotFiles = log => [...new Set(log.filter(entry => /^\[vite\] (hot updated|css hot updated|hmr update)|^\[Fast Refresh\] done|^\[HMR\].*updated/i.test(entry.text)).map(entry => entry.text.replace(/^\[vite\] (css )?(hot updated|hmr update):?\s*/i, '').replace(/^\[(HMR|Fast Refresh)\].*/, 'modules').split('?')[0].replace(/^\//, '')))];

  const newPart = (state, { method, url }, body) => {
    const key = `${method} ${url.split('?')[0]}`;
    const before = (state.bodies ||= new Map()).get(key);
    state.bodies.set(key, body.slice(0, 200_000));
    if (!before || body.length <= 500) return clip(body, 500);
    if (before === body) return `the same as last time (${body.length} characters)`;
    let from = 0;
    while (from < body.length && body[from] === before[from]) from++;
    let tail = 0;
    while (tail < Math.min(body.length, before.length) - from && body.at(-1 - tail) === before.at(-1 - tail)) tail++;
    const start = Math.max(0, from - 120);
    return `${start ? '…' : ''}${clip(body.slice(start, Math.max(from + 40, body.length - tail + 40)), 700)}… (the part that differs from the last one, ${body.length} characters in all)`;
  };
  const report = async (page, marks = []) => {
    const state = stateOf(page);
    if (!state.on) return '';
    try {
      const { sequence, log, requests } = await logOf(page, { after: state.seen });
      const from = state.seen;
      state.seen = sequence;
      const base = await page.run('location.origin').catch(() => '');
      const because = at => {
        const step = marks.length > 1 && marks.findLast(each => each.sequence < at);
        return step ? ` (after ${step.name})` : '';
      };
      const lines = [];
      const files = hotFiles(log);
      if (files.length || log.some(entry => entry.kind === 'document')) forgetMaps();
      if (files.length) lines.push(`hot reload applied: ${files.slice(0, 6).join(', ')}`);
      const known = new Map();
      for (const entry of log) {
        if (entry.revoked || entry.kind === 'document' || OWN_NOISE.test(entry.text) || (entry.kind === 'browser' && /^Failed to load resource/.test(entry.text) && (entry.request || INTERNAL.test(entry.url || '')))) continue;
        const key = entry.level + entry.text;
        if (known.has(key)) known.get(key).count++;
        else known.set(key, { ...entry, count: 1 });
      }
      const rank = { error: 0, assert: 0, warning: 1, warn: 1 };
      const messages = [...known.values()];
      const overlay = await inPage(page, 'overlay');
      const newOverlay = overlay && overlay !== state.overlay;
      const onlyRuntime = /^\W*(unhandled )?(runtime|console)\b/i.test(overlay);
      const letters = text => String(text).replace(/[^\p{L}\p{N}]+/gu, '');
      const onOverlay = letters(overlay);
      const headOf = entry => letters(entry.text.split('\n').filter(line => !/^\s+at /.test(line)).slice(0, 2).join(' ').replace(/^\W*(Uncaught )?\w*Error: /, ''));
      const alsoOnOverlay = entry => overlay && headOf(entry).length > 7 && onOverlay.includes(headOf(entry));
      const loud = messages.filter(entry => entry.level in rank && !(newOverlay && !onlyRuntime && alsoOnOverlay(entry)));
      const quiet = messages.filter(entry => !(entry.level in rank));
      for (const entry of loud.slice(0, 8)) lines.push(`${entry.kind === 'exception' ? 'uncaught ' : ''}${entry.level}${entry.count > 1 ? ` ×${entry.count}` : ''}${because(entry.sequence)}: ${await messageText(page, entry)}`);
      if (loud.length > 8) lines.push(`and ${loud.length - 8} more errors or warnings (console step)`);
      for (const entry of quiet.slice(0, 6)) lines.push(`${entry.level}${entry.count > 1 ? ` ×${entry.count}` : ''}${because(entry.sequence)}: ${clip(flat(entry.text), 300)}`);
      if (quiet.length > 6) lines.push(`and ${quiet.length - 6} more messages (console step)`);

      const mine = requests.filter(each => (each.sequence > state.told || bad(each)) && !INTERNAL.test(each.url) && !each.socket && (API.test(each.type || '') || bad(each) || !/^(GET|HEAD)$/.test(each.method)) && each.type !== 'Ping' && each.type !== 'Preflight');
      const groups = new Map();
      for (const each of mine) {
        const key = bad(each) || !/^(GET|HEAD)$/.test(each.method) ? each.sequence : `${each.method} ${each.url} ${outcome(each)}`;
        groups.set(key, [...(groups.get(key) || []), each]);
      }
      const rows = [...groups.values()];
      const byPath = new Map();
      for (const each of mine.filter(request => /^GET$/.test(request.method) && request.done && request.status < 400 && request.url.includes('?'))) byPath.set(each.url.split('?')[0], [...(byPath.get(each.url.split('?')[0]) || []), each]);
      const overtaken = [...byPath.values()].map(list => {
        const last = list.at(-1);
        const late = list.filter(each => each.url !== last.url && each.ended > last.ended).toSorted((a, b) => b.ended - a.ended)[0];
        return late ? `answers arrived out of order: ${shortUrl(late.url, base)} came ${number((late.ended - last.ended) * 1000)} ms after the answer to the newer ${shortUrl(last.url, base)}` : '';
      }).filter(Boolean);
      const important = rows.filter(([each]) => bad(each) || !/^(GET|HEAD)$/.test(each.method));
      const plain = rows.filter(row => !important.includes(row));
      const kept = new Set([...important.slice(0, 10), ...plain.slice(0, Math.max(3, 12 - important.length))]);
      for (const row of rows) {
        if (!kept.has(row)) continue;
        const [each] = row;
        const slow = row.length > 1 ? ` ×${row.length}` : '';
        lines.push(`#${each.sequence} ${requestLine(each, base)}${slow}${because(each.sequence)}${each.sequence <= from ? ' (sent earlier)' : ''}${each.payload && !/^(GET|HEAD)$/.test(each.method) ? `\n    sent: ${newPart(state, each, flat(withoutPasswords(each.payload)))}` : ''}${bad(each) && each.body ? `\n    answered: ${clip(flat(each.body), 900)}` : ''}`);
      }
      if (rows.length > kept.size) lines.push(`and ${rows.length - kept.size} more requests (requests step)`);
      lines.push(...overtaken);

      const size = await inPage(page, 'size');
      const where = `${size.width}|${await page.run('location.pathname')}`;
      const wide = await inPage(page, 'overflow');
      const layout = wide ? `the page is ${wide.wide} px wide in a ${wide.view} px window${wide.cut ? ', the rest is cut off' : ' and scrolls sideways'}:\n${wide.lines.map(line => '    ' + line).join('\n')}${wide.more ? `\n    and ${wide.more} more (audit step)` : ''}` : '';
      if (layout && state.wide !== where + layout) lines.push(layout);
      if (!layout && state.wide) lines.push('the page no longer scrolls sideways at this width');
      state.wide = layout ? where + layout : '';
      if (newOverlay) lines.push(onlyRuntime ? `the dev server's error screen is open over the page${loud.some(alsoOnOverlay) ? '' : `:\n${overlay}`}` : `THE DEV SERVER SHOWS A BUILD ERROR:\n${overlay}`);
      state.overlay = overlay;

      const settings = describeDevice(state.device);
      const notes = [settings ? `testing as: ${settings}` : '', state.mocks.length ? `mocked: ${state.mocks.map(each => `${each.url}${each.hits ? ` (used ${each.hits}×)` : ''}`).join(', ')}` : ''].filter(Boolean);
      if (!lines.length) return state.shown ? notes.join('; ') : ((state.shown = true), ['Developer log: no errors, no requests.', ...notes].join(' '));
      state.shown = true;
      return [`Developer log since the last reply${notes.length ? ` (${notes.join('; ')})` : ''}:`, ...lines.map(line => '  ' + unmarked(line).replace(/\n(?! {2})/g, '\n    '))].join('\n');
    } catch {
      return '';
    }
  };

  const describeDevice = device => (device ? [device.width ? `${device.width}×${device.height}${device.mobile ? ' phone' : ''}` : '', device.dark != null ? (device.dark ? 'dark' : 'light') : '', device.network, device.cpu > 1 ? `CPU ${device.cpu}× slower` : '', device.motion === false ? 'reduced motion' : '', device.print ? 'print' : '', device.contrast ? 'more contrast' : '', device.locale, device.timezone, device.location ? `at ${device.location}` : '', device.userAgent ? 'other user agent' : '', device.headers ? `headers ${Object.keys(device.headers).join(', ')}` : ''].filter(Boolean).join(', ') : '');
  const setDevice = async (page, step) => {
    const state = stateOf(page);
    const given = step.as || step.name;
    if (given && !PHONES[given]) fail(`device knows "phone", "tablet" and "desktop"; for anything else give width and height`);
    if (step.network && !LINES[String(step.network).toLowerCase()]) fail(`network can be ${Object.keys(LINES).join(', ')}`);
    const wanted = Object.fromEntries(['width', 'height', 'scale', 'mobile', 'dark', 'network', 'cpu', 'motion', 'print', 'contrast', 'locale', 'timezone', 'location', 'userAgent', 'headers'].filter(name => step[name] !== undefined).map(name => [name, step[name]]));
    if (!given && !Object.keys(wanted).length && !step.reset) fail('device needs at least one of: as, width, height, dark, network, cpu, motion, print, contrast, locale, timezone, location, userAgent, headers, or reset:true');
    const next = step.reset ? { ...PHONES[given], ...wanted } : { ...state.device, ...PHONES[given], ...wanted };
    if (next.width && !next.height) next.height = next.width < 600 ? 844 : 900;
    if (next.height && !next.width) next.width = (await inPage(page, 'size')).width;
    if (wanted.width && !given && step.mobile == null) next.mobile = next.width < 600;
    const send = (method, params) => page.cdp(method, params);
    const old = state.device || {};
    if (next.width) {
      await send('Emulation.setDeviceMetricsOverride', { width: next.width, height: next.height, deviceScaleFactor: next.scale || (next.mobile ? 3 : 1), mobile: !!next.mobile, screenOrientation: next.width > next.height ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
      await send('Emulation.setTouchEmulationEnabled', { enabled: !!next.mobile, maxTouchPoints: next.mobile ? 5 : 1 });
    } else if (old.width) {
      await send('Emulation.clearDeviceMetricsOverride');
      await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    }
    const features = [next.dark != null && { name: 'prefers-color-scheme', value: next.dark ? 'dark' : 'light' }, next.motion === false && { name: 'prefers-reduced-motion', value: 'reduce' }, next.contrast && { name: 'prefers-contrast', value: 'more' }].filter(Boolean);
    await send('Emulation.setEmulatedMedia', { media: next.print ? 'print' : '', features });
    if (next.cpu || old.cpu) await send('Emulation.setCPUThrottlingRate', { rate: Math.max(1, +next.cpu || 1) });
    if (next.network || old.network) {
      const [offline, downloadThroughput, uploadThroughput, latency] = LINES[String(next.network || 'none').toLowerCase()];
      await send('Network.emulateNetworkConditions', { offline, downloadThroughput, uploadThroughput, latency });
      if (next.network === 'none') delete next.network;
    }
    if (next.locale || old.locale) await send('Emulation.setLocaleOverride', next.locale ? { locale: next.locale } : {});
    if (next.timezone || old.timezone) await send('Emulation.setTimezoneOverride', { timezoneId: next.timezone || '' });
    if (next.location) {
      const [latitude, longitude] = String(next.location).split(',').map(Number);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) fail('location is "latitude,longitude"');
      await send('Emulation.setGeolocationOverride', { latitude, longitude, accuracy: 10 });
    } else if (old.location) await send('Emulation.clearGeolocationOverride');
    if (next.userAgent || old.userAgent) await send('Emulation.setUserAgentOverride', { userAgent: next.userAgent || '' });
    if (next.headers || old.headers) await send('Network.setExtraHTTPHeaders', { headers: next.headers || {} });
    state.device = Object.keys(next).length ? next : null;
    page.forgetPointer();
    page.useFingers(!!next.mobile);
    await page.run('pageReader.settle(120, 1200)');
    const loaded = !!next.mobile !== !!old.mobile && /^http/.test(await page.run('location.href').catch(() => ''));
    if (next.mobile && loaded) return 'phone size set on a page loaded at another size; widths can be a little off until it is loaded again (reload)';
    return describeDevice(state.device) ? null : 'back to the normal window';
  };

  const pick = async (page, step) => {
    const { requests } = await logOf(page, { all: true });
    const base = await page.run('location.origin').catch(() => '');
    const words = flat(step.text ?? step.url ?? '').toLowerCase();
    const all = requests.filter(each => !INTERNAL.test(each.url));
    const by = {
      number: /^#?(\d+)$/.exec(words)?.[1],
      status: /^(\d)xx$|^(\d{3})$/.exec(words),
    };
    let found = all;
    if (by.number && all.some(each => each.sequence === +by.number)) found = all.filter(each => each.sequence === +by.number);
    else if (by.status) found = all.filter(each => String(each.status).startsWith(by.status[1] || by.status[2]));
    else if (words === 'failed') found = all.filter(bad);
    else if (words) found = all.filter(each => words.split(' ').every(word => `${each.method} ${each.url} ${each.type}`.toLowerCase().includes(word)));
    else if (!step.all) {
      const start = all.findLast(each => each.document);
      const recent = start ? all.filter(each => each.sequence >= start.sequence) : all;
      found = recent.filter(each => API.test(each.type || '') || each.document || bad(each));
      if (!found.length) found = recent;
    }
    return { found, all, base };
  };
  const pretty = (body, type) => {
    if (!/json/.test(type || '') && !/^\s*[[{]/.test(body)) return body;
    try {
      return J(JSON.parse(body), null, body.length < 3000 ? 1 : 0);
    } catch {
      return body;
    }
  };
  const detail = async (page, request, base, step) => {
    const full = await link.call('developerRequest', { tabId: page.tabId, sequence: request.sequence });
    const headers = list => Object.entries(list || {}).filter(([name]) => !/^(sec-|:|accept-(language|encoding)$|user-agent$|connection$|keep-alive$|date$|upgrade-insecure)/i.test(name)).map(([name, value]) => `    ${name.toLowerCase()}: ${/^(cookie|authorization)$/i.test(name) && !step.full ? clip(String(value), 60) : clip(String(value), 400)}`).join('\n');
    const lines = [`#${request.sequence} ${requestLine(full, base)}${full.size != null ? ', ' + bytes(full.size) : ''}${full.timing ? `, server took ${full.timing.wait} ms` : ''}${full.redirectedTo ? `, redirects to ${full.redirectedTo}` : ''}`];
    const starter = await traceText(full.trace || [], 3, scriptsOf(page));
    if (starter) lines.push(`  started by ${starter}`);
    if (full.socket) {
      lines.push(`  ${full.messages.length} messages, newest last:`, ...full.messages.slice(-(step.max || 20)).map(each => `    ${each.from === 'page' ? '→' : '←'} ${clip(flat(each.text), 400)}`));
      return lines.join('\n');
    }
    lines.push('  request headers:', headers(full.headers));
    if (full.payload) lines.push('  sent:', clip(pretty(withoutPasswords(full.payload), full.headers?.['content-type'] || full.headers?.['Content-Type']), step.max || 6000));
    if (full.responseHeaders) lines.push('  response headers:', headers({ ...full.responseHeaders, ...full.extraHeaders }));
    if (full.body != null && full.body !== '') {
      if (step.file) lines.push(`  body saved: ${keepFile(typeof step.file === 'string' ? step.file : `body-${stamp()}`, Buffer.from(full.body, full.base64 ? 'base64' : 'utf8'), step.again)}`);
      else lines.push('  body:', full.base64 ? `(binary, ${bytes(full.body.length * 0.75)}; file:true saves it)` : clip(pretty(full.body, full.mime), step.max || 6000));
    } else if (full.gone) lines.push('  body: the browser no longer has it (the page moved on). Do it again and ask right after.');
    return lines.join('\n');
  };

  const requestsStep = async (page, step) => {
    if (!active(page)) {
      const { requests } = await link.call('readNetwork', { tabId: page.tabId, limit: 1000 });
      await turnOn(page);
      const words = flat(step.text ?? step.url ?? '').toLowerCase().split(' ').filter(Boolean);
      const found = requests.filter(each => (words.length || step.all || API.test(each.type || '') || each.type === 'Document') && words.every(word => (word === 'failed' ? !each.status || each.status >= 400 : `${each.method} ${each.url} ${each.type} ${each.status}`.toLowerCase().includes(word))));
      const base = await page.run('location.origin').catch(() => '');
      const later = 'From now on headers, timing and console messages are recorded too, in every reply; nothing has to be repeated for what is below.';
      if (!found.length) return `no request matches (${requests.length} seen so far). ${later}`;
      if (words.length && found.length === 1) {
        const [one] = found;
        const answer = await link.call('getNetworkBody', { tabId: page.tabId, requestId: one.requestId, limit: step.max || 6000 }).catch(() => null);
        return [`${one.method} ${shortUrl(one.url, base)} ${one.status || 'no answer yet'}`, one.sent ? `  sent: ${clip(pretty(withoutPasswords(one.sent)), step.max || 6000)}` : '', answer?.body ? `  body: ${answer.base64Encoded ? '(binary)' : clip(pretty(answer.body), step.max || 6000)}` : '  body: the browser no longer has it', later].filter(Boolean).join('\n');
      }
      const max = step.max || 40;
      return [`${found.length > max ? `the last ${max} of ${found.length}` : found.length} requests so far, in order:`, ...found.slice(-max).map(each => `${each.method} ${shortUrl(each.url, base)} ${each.status || 'no answer yet'} ${each.type || ''}`), later].join('\n');
    }
    const { found, all, base } = await pick(page, step);
    if (!found.length) return `no request matches (${all.length} recorded)`;
    const asked = step.text ?? step.url;
    const same = new Set(found.map(each => each.method + each.url.split('?')[0])).size === 1;
    if (asked && (found.length === 1 || step.full || (same && found.length <= 3))) return (await Promise.all(found.slice(-(step.full ? 6 : 3)).map(each => detail(page, each, base, step)))).join('\n');
    const start = Math.min(...found.map(each => each.started || Infinity));
    const max = step.max || 40;
    const lines = found.slice(-max).map(each => `#${each.sequence} ${each.started ? `+${number((each.started - start) * 1000)} ms ` : ''}${requestLine(each, base)} ${each.type || ''} ${bytes(each.size)}${each.serverTiming ? ` server-timing: ${each.serverTiming}` : ''}`);
    return `${found.length > max ? `the last ${max} of ${found.length}` : found.length} requests, with the time each started${asked ? '' : ` (${all.length} recorded, all:true or text also shows files)`}. For headers and bodies: requests {text:"#${found.at(-1).sequence}"}\n${lines.join('\n')}`;
  };
  const consoleStep = async (page, step) => {
    if (!active(page)) await turnOn(page).then(() => wait(120));
    const { log } = await logOf(page, { all: true });
    const start = step.all ? 0 : log.findLastIndex(entry => entry.kind === 'document');
    const words = flat(step.text).toLowerCase();
    const found = log.slice(start < 0 ? 0 : start).filter(entry => entry.kind !== 'document' && (step.all || !OWN_NOISE.test(entry.text)) && (!words || `${entry.level} ${entry.text}`.toLowerCase().includes(words)));
    if (!found.length) return `no messages${words ? ` with "${step.text}"` : ''} since this page loaded`;
    const max = step.max || 40;
    return (found.length > max ? `the last ${max} of ${found.length}:\n` : '') + (await Promise.all(found.slice(-max).map(async entry => `${entry.kind === 'exception' ? 'uncaught ' : ''}${entry.level}: ${await messageText(page, entry, step.full ? 8000 : 1200)}${entry.url && entry.kind === 'browser' ? ` ${entry.url}` : ''}`))).join('\n');
  };

  const componentsOf = async (page, where) => {
    const { selector } = where;
    const answer = await page.script({ expression: `(() => {
      const element = document.querySelector(${J(selector)});
      const key = element && Object.keys(element).find(name => name.startsWith('__reactFiber$'));
      if (key) {
        const names = [];
        for (let fiber = element[key]; fiber && names.length < 6; fiber = fiber.return) {
          const type = fiber.type?.type || fiber.type?.render || fiber.type;
          const name = typeof type === 'function' ? type.displayName || type.name : '';
          if (name && names.at(-1) !== name) names.push(name);
        }
        return names.length ? 'React: ' + names.reverse().join(' > ') : '';
      }
      const vue = element?.__vueParentComponent;
      if (vue) {
        const names = [];
        for (let each = vue; each && names.length < 6; each = each.parent) names.push(each.type.__name || each.type.name || '');
        return 'Vue: ' + names.filter(Boolean).reverse().join(' > ') + (vue.type.__file ? ' (' + vue.type.__file + ')' : '');
      }
      const svelte = element?.__svelte_meta?.loc;
      return svelte ? 'Svelte: ' + svelte.file + ':' + svelte.line : '';
    })()`, returnByValue: true }).catch(() => null);
    return answer?.result?.value || '';
  };
  const rulesOf = async (page, call) => {
    const { seq: before } = await page.cursor();
    await page.cdp('CSS.disable').catch(() => {});
    await page.cdp('CSS.enable');
    try {
      const { objectId } = await page.run('1').then(() => page.object(call));
      await page.cdp('DOM.getDocument', { depth: 0 });
      const { nodeId } = await page.cdp('DOM.requestNode', { objectId });
      const [{ matchedCSSRules = [], inlineStyle }, { events }] = await Promise.all([page.cdp('CSS.getMatchedStylesForNode', { nodeId }), link.call('cdpEvents', { tabId: page.tabId, afterSequence: before, limit: 1000, methods: ['CSS.styleSheetAdded'] })]);
      const sheets = new Map(events.map(({ params: { header } }) => [header.styleSheetId, header]));
      const owners = new Map();
      const nameOf = async header => {
        if (!header) return '';
        if (header.sourceURL && !header.isInline) return pathOf(header.sourceURL);
        if (!header.ownerNode) return '';
        if (!owners.has(header.ownerNode)) owners.set(header.ownerNode, page.cdp('DOM.describeNode', { backendNodeId: header.ownerNode }).then(({ node }) => {
          const at = (node.attributes || []).indexOf('data-vite-dev-id');
          return at >= 0 ? node.attributes[at + 1].replace(/^.*?(?=\/src\/)\//, '') : '<style>';
        }, () => ''));
        return owners.get(header.ownerNode);
      };
      const taken = new Map();
      const all = [...matchedCSSRules.map(({ rule }) => rule), ...(inlineStyle?.cssProperties?.length ? [{ selectorList: { text: 'style attribute' }, style: inlineStyle, origin: 'regular' }] : [])].filter(rule => rule.origin !== 'user-agent').reverse();
      for (const important of [true, false]) for (const rule of all) for (const { name, value, disabled, important: strong, parsedOk } of rule.style.cssProperties) if (!disabled && parsedOk !== false && !!strong === important && !taken.has(name) && value) taken.set(name, rule);
      return await Promise.all(all.slice(0, 14).map(async rule => {
        const declared = rule.style.cssProperties.filter(each => each.range && !each.disabled && each.text !== '');
        const media = (rule.media || []).map(each => each.text).filter(Boolean).map(text => `@media ${text} `).join('');
        const file = await nameOf(sheets.get(rule.styleSheetId || rule.style.styleSheetId));
        const line = rule.style.range ? rule.style.range.startLine + 1 + (sheets.get(rule.style.styleSheetId)?.sourceURL ? sheets.get(rule.style.styleSheetId).startLine : 0) : 0;
        return `  ${media}${rule.selectorList.text} { ${declared.map(({ name, value, important }) => `${taken.get(name) === rule || !taken.has(name) ? '' : 'OVERRIDDEN '}${name}: ${value}${important && !/!important/.test(value) ? ' !important' : ''}`).join('; ')} }${file ? `  ${file}${line ? ':' + line : ''}` : ''}`;
      }));
    } finally {
      await page.cdp('CSS.disable').catch(() => {});
    }
  };
  const whereOf = async (step, context, page) => {
    if (step.css) return { css: step.css };
    if (step.at && !step.on) return { at: step.at };
    if (!step.on) return fail(`${step.do} needs on (an id or a description), css, or at:[x, y]`);
    return { id: await resolve(step.on, context, step) };
  };
  const inspectStep = async (page, step, context) => {
    const where = await whereOf(step, context, page);
    if (where.id && /^f/.test(where.id)) return fail('inspect works in the main page only, not inside frames');
    const lines = await inPage(page, 'inspect', { ...where, styles: step.styles });
    const [rules, components] = await Promise.all([rulesOf(page, `pageDev.element(${J(where)})`).catch(error => [`  (not readable: ${error.message})`]), componentsOf(page, { selector: lines[1].replace(/^selector: /, '') })]);
    if (components) lines.splice(2, 0, components);
    if (rules.length) lines.push('css rules, strongest first:', ...rules);
    return lines.join('\n');
  };

  const analyse = async (page, { profile, duration }) => {
    const nodes = new Map(profile.nodes.map(node => [node.id, { ...node, self: 0, total: 0 }]));
    for (const node of nodes.values()) for (const child of node.children || []) nodes.get(child).parent = node;
    const kindOf = node => {
      const { functionName } = node.callFrame;
      if (functionName === '(idle)' || functionName === '(root)') return 'idle';
      if (functionName === '(program)') return 'program';
      if (functionName === '(garbage collector)') return 'gc';
      for (let each = node; each?.callFrame.functionName !== '(root)' && each; each = each.parent) if (/page-reader|page-developer/.test(each.callFrame.url) || (!each.callFrame.url && each.parent?.callFrame.functionName === '(root)')) return 'tool';
      return 'app';
    };
    const kinds = new Map([...nodes.values()].map(node => [node.id, kindOf(node)]));
    const functions = new Map();
    const blocks = [];
    let block = null;
    let clock = 0;
    let busy = 0;
    let collecting = 0;
    const keyOf = ({ callFrame: { functionName, url, lineNumber, columnNumber } }) => `${functionName}|${url}|${lineNumber}|${columnNumber}`;
    profile.samples.forEach((id, index) => {
      const delta = (profile.timeDeltas[index + 1] ?? profile.timeDeltas[index] ?? 0) / 1000;
      const node = nodes.get(id);
      const kind = kinds.get(id);
      if (kind === 'gc') collecting += delta;
      if (kind === 'app' || (block && kind === 'gc')) {
        busy += delta;
        block ||= { from: clock, ms: 0, inside: new Map(), quiet: 0 };
        block.ms += delta;
        block.quiet = 0;
        const seen = new Set();
        for (let each = node; each && kind === 'app'; each = each.parent) {
          if (/^\((root|program|idle)/.test(each.callFrame.functionName) || (!each.callFrame.url && each !== node)) continue;
          const key = keyOf(each);
          if (seen.has(key)) continue;
          seen.add(key);
          const entry = functions.get(key) || { frame: each.callFrame, self: 0, total: 0 };
          entry.total += delta;
          if (each === node) entry.self += delta;
          functions.set(key, entry);
          block.inside.set(key, (block.inside.get(key) || 0) + delta);
        }
      } else if (block) {
        block.quiet += delta;
        if (kind !== 'program' || block.quiet > 4) {
          blocks.push(block);
          block = null;
        }
      }
      clock += delta;
    });
    if (block) blocks.push(block);
    const label = async frame => {
      const spot = await place({ url: frame.url, line: frame.lineNumber, column: frame.columnNumber }, scriptsOf(page));
      return { name: frame.functionName || '(anonymous)', library: !spot || spot.library, where: spot ? `${spot.file}:${spot.line}` : 'built in' };
    };
    const ranked = await Promise.all([...functions.entries()].filter(([, entry]) => entry.total >= Math.max(4, busy * 0.02)).sort((a, b) => b[1].total - a[1].total).slice(0, 80).map(async ([key, entry]) => ({ key, ...entry, ...(await label(entry.frame)) })));
    const own = ranked.filter(entry => !entry.library);
    const names = new Map(ranked.map(entry => [entry.key, entry]));
    const lines = [`Main thread: ${number(busy)} ms of JavaScript in ${number(duration)} ms${collecting > 10 ? `, ${number(collecting)} ms of it clearing memory` : ''}.`];
    const long = blocks.filter(each => each.ms >= 50).sort((a, b) => b.ms - a.ms);
    if (long.length) lines.push(`Blocked for 50 ms or longer ${long.length}×: ` + long.slice(0, 6).map(each => {
      const inside = [...each.inside].map(([key, ms]) => [names.get(key), ms]).filter(([entry, ms]) => entry && !entry.library && ms > each.ms * 0.4);
      const deepest = inside.sort((a, b) => a[1] - b[1] || a[0].self - b[0].self)[0]?.[0];
      return `${number(each.ms)} ms at +${number(each.from)}${deepest ? ` in ${deepest.name}` : ''}`;
    }).join(', '));
    if (own.length) lines.push('Your functions by time (total, own share):', ...own.slice(0, 9).map(entry => `  ${number(entry.total)} ms, ${number(entry.self)} ms  ${entry.name}  ${entry.where}`));
    const others = ranked.filter(entry => entry.library && entry.self >= Math.max(8, busy * 0.05)).sort((a, b) => b.self - a.self).slice(0, 4);
    if (others.length) lines.push('Libraries and built-ins (own share): ' + others.map(entry => `${entry.name} ${number(entry.self)} ms${entry.where === 'built in' ? '' : ` (${entry.where.split('/').at(-1)})`}`).join(', '));
    return lines;
  };
  const measureStep = async (page, step, context) => {
    await turnOn(page);
    await inPage(page, 'size');
    const before = await inPage(page, 'vitals', 0);
    const { identifier } = await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: SCRIPT, worldName: 'page-reader' });
    const from = await mark(page);
    let refused = null;
    try {
      await page.cdp('Profiler.enable');
      await page.cdp('Profiler.setSamplingInterval', { interval: 500 });
      await page.cdp('Profiler.start');
    } catch (error) {
      refused = error;
    }
    const began = Date.now();
    let stopped = null;
    let result;
    try {
      if (step.then?.length) await runSteps(step.then, context);
      if (step.secs || !step.then?.length) await wait(Math.min(step.secs || 2, 60) * 1000);
      else await wait(250);
    } finally {
      stopped = refused ? { error: refused } : await page.cdp('Profiler.stop').catch(error => ({ error }));
      await page.cdp('Profiler.disable').catch(() => {});
      await page.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier }).catch(() => {});
    }
    const duration = Date.now() - began;
    const lines = stopped.profile ? await analyse(page, { profile: stopped.profile, duration }) : [`(no JavaScript profile: ${stopped.error?.message})`];
    const after = await inPage(page, 'vitals', before.now).catch(() => null);
    const fresh = after && after.origin !== before.origin ? await inPage(page, 'vitals', 0) : null;
    const now = fresh || after;
    if (fresh) {
      const { paint, largest, load, blocking } = fresh;
      lines.push(`Page load: ${[load && `first byte ${number(load.first)} ms`, paint['first-contentful-paint'] && `first content ${number(paint['first-contentful-paint'])} ms`, largest && `largest content ${number(largest.at)} ms (${largest.what || largest.url})`, load && `loaded ${number(load.load)} ms`].filter(Boolean).join(', ')}.`);
      if (blocking.length) lines.push('Files that hold up the first picture: ' + blocking.slice(0, 6).map(each => `${pathOf(each.url)} ${each.ms} ms`).join(', '));
    }
    if (now?.events.length) {
      const worst = now.events.toSorted((a, b) => b.ms - a.ms);
      lines.push(`Reaction to input until the next picture: slowest ${number(worst[0].ms)} ms (${worst[0].name} on ${worst[0].what}, ${number(worst[0].work)} ms of it in handlers), median ${number(worst[Math.floor(worst.length / 2)].ms)} ms, ${worst.length} events.`);
    }
    const shift = now?.shifts.reduce((sum, each) => sum + each.value, 0) || 0;
    if (shift > 0.01) lines.push(`Layout shift ${shift.toFixed(3)}${shift > 0.1 ? ' (over 0.1 is bad)' : ''}: ${[...new Set(now.shifts.flatMap(each => each.what))].slice(0, 6).join(', ')}`);
    const { requests } = await logOf(page, { after: from });
    const base = await page.run('location.origin').catch(() => '');
    const seen = requests.filter(each => !INTERNAL.test(each.url) && !each.socket && each.sequence > from);
    if (!seen.length) lines.push('Requests: none.');
    else {
      const start = Math.min(...seen.map(each => each.started));
      const counts = new Map();
      for (const each of seen) counts.set(`${each.method} ${shortUrl(each.url, base).split('?')[0]}`, (counts.get(`${each.method} ${shortUrl(each.url, base).split('?')[0]}`) || 0) + 1);
      lines.push(`Requests: ${seen.length} in ${(duration / 1000).toFixed(1)} s (${(seen.length / (duration / 1000)).toFixed(1)} per second)${[...counts].some(([, count]) => count > 2) ? ': ' + [...counts].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => `${name} ×${count}`).join(', ') : ''}`);
      const single = seen.filter(each => counts.get(`${each.method} ${shortUrl(each.url, base).split('?')[0]}`) <= 2);
      const slow = new Set(single.toSorted((a, b) => ((b.ended || Infinity) - b.started) - ((a.ended || Infinity) - a.started)).slice(0, 14));
      for (const each of single.filter(request => slow.has(request))) {
        const previous = seen.filter(other => other !== each && other.ended && other.ended <= each.started && each.started - other.ended < 0.05).toSorted((a, b) => b.ended - a.ended)[0];
        lines.push(`  +${number((each.started - start) * 1000)} ms  ${requestLine(each, base)}${each.timing?.wait > 100 ? `, server ${number(each.timing.wait)} ms` : ''}${each.serverTiming ? ` [server-timing: ${each.serverTiming}]` : ''}${previous && (previous.ended - previous.started) > 0.1 ? `, started only after ${shortUrl(previous.url, base)}` : ''}`);
      }
      if (single.length > slow.size) lines.push(`  and ${single.length - slow.size} faster ones`);
    }
    stateOf(page).told = await mark(page);
    if (step.file) lines.push(`Profile saved for DevTools: ${keepFile(typeof step.file === 'string' ? step.file : `profile-${stamp()}.cpuprofile`, J(stopped.profile))}`);
    return lines.join('\n');
  };

  const mockStep = async (page, step) => {
    const state = stateOf(page);
    await turnOn(page);
    if (step.clear) state.mocks = step.url ? state.mocks.filter(each => each.url !== step.url) : [];
    else {
      if (!step.url) fail(`mock needs url. ${GUIDE.mock}`);
      if (step.status == null && step.body === undefined && !step.delay && !step.fail) fail(`mock needs status, body, delay or fail. ${GUIDE.mock}`);
      state.mocks = [...state.mocks.filter(each => each.url !== step.url || each.method !== step.method), { url: step.url, method: step.method, status: step.status, body: step.body, headers: step.headers, delay: step.delay, fail: step.fail, left: step.times, id: crypto.randomUUID() }];
    }
    await sendMocks(page);
    return state.mocks.length ? `mocked: ${state.mocks.map(each => each.url).join(', ')}` : 'no mocks left';
  };
  const shotStep = async (page, step, context) => {
    let clipArea;
    if (step.on || step.css) {
      const where = await whereOf(step, context, page);
      clipArea = { ...(await inPage(page, 'boxFor', where)), scale: 1 };
    } else if (step.full) {
      const { cssContentSize } = await page.cdp('Page.getLayoutMetrics');
      clipArea = { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 16000), scale: 1 };
    }
    await page.wake();
    let kind = 'png';
    const { data } = await page.cdp('Page.captureScreenshot', { format: 'png', ...(clipArea ? { clip: clipArea, captureBeyondViewport: true } : {}) }, undefined, { limit: clipArea ? 5000 : 2000 }).catch(async error => {
      if (clipArea) throw error;
      kind = 'jpg';
      return { data: await page.screenshot() };
    });
    if (step.see) context.images.push({ type: 'image', data, mimeType: kind === 'png' ? 'image/png' : 'image/jpeg' });
    return `picture saved: ${keepFile(step.file && typeof step.file === 'string' ? step.file : `shot-${stamp()}.${kind}`, Buffer.from(data, 'base64'), step.again)}`;
  };
  const traceStep = async (page, step, context) => {
    await link.call('perfStart', { tabId: page.tabId, reload: false });
    let answer;
    try {
      if (step.then?.length) await runSteps(step.then, context);
      else await wait((step.secs || 3) * 1000);
    } finally {
      answer = await link.call('perfStop', { tabId: page.tabId }, { limit: 120_000 });
    }
    return `trace saved, open it in DevTools or Perfetto: ${keepFile(typeof step.file === 'string' ? step.file : `trace-${stamp()}.json.gz`, zlib.gzipSync(Buffer.from(answer.trace, 'latin1')))} (${bytes(answer.traceBytes)} unpacked)`;
  };
  const storageStep = async (page, step) => {
    const mine = isMine(await page.run('location.href'));
    const lines = [await inPage(page, 'storage', { clear: !!step.clear, set: step.set })];
    if (step.clear) {
      const { cookies } = await page.cdp('Network.getCookies');
      if (mine) for (const { name, domain, path: folder } of cookies) await page.cdp('Network.deleteCookies', { name, domain, path: folder });
    }
    const { cookies } = await page.cdp('Network.getCookies');
    lines.push('cookies:', ...cookies.map(({ name, value, path: folder, expires, httpOnly, secure, sameSite }) => `  ${name} = ${mine || step.full || value.length < 9 ? clip(value, step.full ? 4000 : 80) : `${value.slice(0, 4)}… (${value.length} characters, full:true shows it)`} (${[folder, expires > 0 ? 'until ' + new Date(expires * 1000).toISOString().slice(0, 16) : 'session', httpOnly && 'httpOnly', secure && 'secure', sameSite].filter(Boolean).join(', ')})`));
    return lines.join('\n');
  };

  const steps = {
    device: setDevice,
    requests: requestsStep,
    console: consoleStep,
    inspect: inspectStep,
    measure: measureStep,
    async audit(page) {
      return (await inPage(page, 'audit')).join('\n');
    },
    async reload(page, step) {
      await page.reload(!!step.hard);
      return null;
    },
    mock: mockStep, shot: shotStep, trace: traceStep, storage: storageStep,
    help: (page, step) => guide(step.about || step.text || step.name),
  };
  return {
    begin, active, mark, report, steps, inPage,
    async heard(page, step) {
      if (!active(page) || !step) return false;
      const { log, requests } = await logOf(page, { after: step.sequence });
      return log.length > 0 || requests.length > 0;
    },
    async whyCovered(page, id) {
      if (!active(page) || !id || /^f/.test(id)) return '';
      return inPage(page, 'cover', id).catch(() => '');
    },
  };
};
