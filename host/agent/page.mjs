import os from 'node:os';
import { rhythm } from './rhythm.mjs';
import { canStepAside, stepAside, comeBack } from './aside.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { awake, coded, ifUnknown, wait } from './link.mjs';

const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
const SOURCE = read('./page/reader.js') + '\n;' + read('./page/hands.js') + '\n//# sourceURL=page-reader.js';
const WORLD = 'page-reader';
const LISTENER_KINDS = {
  click: 'click', dblclick: 'click', mousedown: 'press', mouseup: 'press', pointerdown: 'press', pointerup: 'press', touchend: 'press',
  contextmenu: 'menu',
  keydown: 'key', keyup: 'key', keypress: 'key',
};
const MOVED = /Cannot find context|context was destroyed|navigated or closed|Cannot find default execution context|uniqueContextId not found|No frame with given id|Frame with the given id|frame.*(not found|detached)|session with given id|session is gone|Detached while handling/i;

const J = JSON.stringify;
export { wait };
export const callOf = (holder, name, args) => `${holder}.${name}(${args.map(arg => (arg === undefined ? 'undefined' : J(arg))).join(',')})`;
const between = (low, high) => low + Math.random() * (high - low);

const KEYS = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Backspace: 8, Delete: 46, ' ': 32, Home: 36, End: 35, PageUp: 33, PageDown: 34 };
const KEY_NAMES = { space: ' ', esc: 'Escape', return: 'Enter', enter: 'Enter', tab: 'Tab', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', del: 'Delete', backspace: 'Backspace' };
const PLAIN = {
  ';': ['Semicolon', 186], '=': ['Equal', 187], ',': ['Comma', 188], '-': ['Minus', 189], '.': ['Period', 190], '/': ['Slash', 191], '`': ['Backquote', 192],
  '[': ['BracketLeft', 219], '\\': ['Backslash', 220], ']': ['BracketRight', 221], "'": ['Quote', 222],
};
const SHIFTED = { ':': ';', '+': '=', '<': ',', '_': '-', '>': '.', '?': '/', '~': '`', '{': '[', '|': '\\', '}': ']', '"': "'", '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0' };
const keyOf = key => {
  if (key === ' ') return { code: 'Space', number: 32, shift: false };
  if (key.length > 1) return { code: key, number: KEYS[key] ?? 0, shift: false };
  if (/[a-z]/i.test(key)) return { code: 'Key' + key.toUpperCase(), number: key.toUpperCase().charCodeAt(0), shift: key !== key.toLowerCase() };
  const base = SHIFTED[key] ?? key;
  if (/\d/.test(base)) return { code: 'Digit' + base, number: base.charCodeAt(0), shift: base !== key };
  const [code, number] = PLAIN[base] || ['', 0];
  return { code, number, shift: base !== key };
};
const DIRECT = { č: ['Semicolon', 186], ć: ['Quote', 222], š: ['BracketLeft', 219], đ: ['BracketRight', 221], ž: ['Backslash', 220], ß: ['Minus', 189] };
const ACCENTS = { '\u0301': ['Quote', 222, false], '\u0300': ['Backquote', 192, false], '\u0302': ['Digit6', 54, true], '\u0303': ['Backquote', 192, true], '\u0308': ['Quote', 222, true] };
const strokesOf = letter => {
  if (/^[\x20-\x7e]$/.test(letter)) return [{ key: letter, ...keyOf(letter) }];
  const small = letter.toLowerCase();
  const shift = small !== letter;
  if (DIRECT[small]) return [{ key: letter, code: DIRECT[small][0], number: DIRECT[small][1], shift }];
  const [base, mark, more] = letter.normalize('NFD');
  if (more || !ACCENTS[mark] || !/^[a-z]$/i.test(base)) return null;
  const [code, number, high] = ACCENTS[mark];
  return [{ key: 'Dead', code, number, shift: high }, { ...keyOf(base), key: letter }];
};
const MODIFIER_KEYS = [[2, 'Control', 'ControlLeft', 17], [1, 'Alt', 'AltLeft', 18], [8, 'Shift', 'ShiftLeft', 16], [4, 'Meta', 'MetaLeft', 91]];
const MODIFIERS = { alt: 1, control: 2, ctrl: 2, meta: 4, cmd: 4, shift: 8 };

const dash = (from, to) => {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.max(3, Math.min(9, Math.round(2 + Math.log2(1 + distance / 12))));
  const bow = between(-0.12, 0.12) * distance;
  return along(from, to, count, 8, bow, part => (part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2));
};
const along = (from, to, count, gap, bow, ease) => {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const across = [-(to[1] - from[1]) / distance, (to[0] - from[0]) / distance];
  let due = 0;
  return Array.from({ length: count }, (_, index) => {
    const part = ease((index + 1) / count);
    const side = index + 1 === count ? 0 : Math.sin(Math.PI * part) * bow;
    due += gap * between(0.85, 1.15);
    return [from[0] + (to[0] - from[0]) * part + across[0] * side, from[1] + (to[1] - from[1]) * part + across[1] * side, due];
  });
};
const quick = part => {
  const early = part ** 0.62;
  return early ** 3 * (10 - 15 * early + 6 * early * early);
};
const stroll = (from, to, size) => {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const lasts = (170 + 115 * Math.log2(distance / Math.max(8, Math.min(120, size)) + 1)) * between(0.8, 1.25);
  const bow = (Math.random() < 0.5 ? -1 : 1) * between(0.04, 0.26) * distance;
  const past = distance > 120 && Math.random() < 0.6 ? between(0.02, 0.12) * distance : 0;
  if (!past) return along(from, to, Math.max(4, Math.round(lasts / 8)), 8, bow, quick);
  const beyond = [to[0] + ((to[0] - from[0]) / distance) * past + between(-3, 3), to[1] + ((to[1] - from[1]) / distance) * past + between(-3, 3)];
  const first = along(from, beyond, Math.max(4, Math.round((lasts * 0.72) / 8)), 8, bow, quick);
  const pause = first.at(-1)[2] + between(10, 45);
  return first.concat(along(beyond, to, Math.max(3, Math.round((lasts * 0.28) / 8)), 8, between(-1, 1), quick).map(([x, y, due]) => [x, y, due + pause]));
};
const NOTCH = 120;
const notches = (by, calm) => {
  const total = Math.max(1, Math.round(Math.abs(by) / NOTCH));
  const each = calm ? 1 : Math.max(1, Math.ceil(total / 20));
  const steps = [];
  let due = 0;
  for (let done = 0; done < total; ) {
    const take = Math.min(each, total - done);
    done += take;
    steps.push([Math.sign(by) * take * NOTCH, due]);
    const burst = (steps.length % 7) / 7;
    due += calm ? (steps.length % 7 ? between(14, 24) + 50 * burst ** 3 : between(120, 260)) : between(7, 11);
  }
  return steps;
};
const hand = rhythm(process.env.CBB_RHYTHM || os.homedir() + '/.claude-browser-bridge/rhythm.json');
export const address = (wanted, base) => {
  const text = String(wanted ?? '').trim();
  const local = /^(localhost|\[::1\]|\d+(\.\d+){3})(:\d+)?([/?#]|$)/i.test(text);
  let url = '';
  try {
    url = new URL(local ? 'http://' + text : /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(text) ? 'https://' + text : text, base).href;
  } catch {}
  if (!/^(https?:|data:|blob:|about:blank$)/i.test(url) && !/^file:\/\/\//i.test(text)) throw Object.assign(new Error(`"${text.slice(0, 80)}" cannot be opened: give an address that starts with http://, https:// or file:///`), { fromPage: true });
  return url;
};
export function createPage({ link, tabId, ids }) {
  const epoch = link.epoch();
  let generation = link.generation();
  let broken = null;
  let sending = null;
  let pressed = 0;
  let keysSent = 0;
  const command = async (method, params, { limit = 8000, again = false } = {}) => {
    if (broken) throw broken;
    if (generation !== link.generation()) {
      generation = link.generation();
      await prepare();
    }
    if (link.epoch() !== epoch) throw (broken = coded('restarted', 'the browser was closed and started again, so this tab is gone'));
    try {
      return await link.call(method, { tabId, ...params }, { limit, again });
    } catch (error) {
      if (error.code === 'late' && params.cdpMethod === 'Page.captureScreenshot') throw Object.assign(new Error('the browser draws no pictures right now, because its window is not being shown'), { fromPage: true, undrawn: true });
      const { pending } = error.code === 'late' ? await link.call('loadState', { tabId }, { limit: 1500 }).catch(() => ({})) : {};
      const real = pending ? coded('slow', `${pending.url} has not answered yet (${Math.round((Date.now() - pending.at) / 1000)} s so far) and goes on loading`)
        : link.epoch() !== epoch ? coded('restarted', 'the browser was closed and started again, so this tab is gone')
        : error.code === 'late' ? (params.cdpMethod === 'Page.navigate' ? coded('slow', `${params.cdpParams.url} has not answered yet and goes on loading`) : coded('busy', 'the page does not react: its own script keeps it busy')) : error;
      if (real.code) broken ||= real;
      throw real;
    }
  };
  const CHANGES = /^(Input\.|DOM\.setFileInputFiles$|Page\.reload$)|pageHands\.(forceClick|handOver)\(/;
  const direct = (method, params, sessionId, more = {}) => command('executeCdp', { cdpMethod: method, cdpParams: params, sessionId }, { again: ![method, params.expression || ''].some(text => CHANGES.test(text)), ...more });
  const cdp = (method, params = {}, sessionId, more = {}) => {
    const answer = direct(method, params, sessionId, more);
    if (!sessionId) return answer;
    let open = true;
    const settled = answer.finally(() => (open = false));
    const lost = (async () => {
      while (open) {
        await wait(600);
        if (!open) return new Promise(() => {});
        const { frames } = await link.call('listFrames', { tabId }).catch(() => ({ frames: null }));
        if (open && frames && !frames.some(each => each.sessionId === sessionId)) throw new Error('the frame session is gone');
      }
      return new Promise(() => {});
    })();
    lost.catch(() => {});
    settled.catch(() => {});
    return Promise.race([settled, lost]);
  };
  const mend = async () => {
    if (link.epoch() !== epoch) return { code: 'restarted' };
    const was = await link.call('mend', { tabId }, { limit: 9000 }).catch(ifUnknown);
    if (link.epoch() !== epoch) return { code: 'restarted' };
    if (was.code === 'closed') return was;
    const before = broken;
    broken = null;
    awakeNow = false;
    if (was.code || !was.attached || before) {
      knownSessions.clear();
      frameSessions.clear();
      discovered = 0;
      await prepare().catch(() => {});
      const inner = [...worlds.values()].filter(world => world.session);
      for (let round = 0; round < 8 && inner.some(world => !frameSessions.has(world.frame)); round++) {
        if (round) await wait(60);
        await refreshFrames().catch(() => {});
      }
      for (const world of inner) world.session = frameSessions.get(world.frame) || world.session;
    }
    return was;
  };
  const worlds = new Map();
  const prefixes = new Map();
  const frameSessions = new Map();
  const knownSessions = new Set();
  let mainFrame = null;
  let pointer = null;
  let hovering = false;
  let discovered = 0;

  let apart = false;
  let awakeNow = false;
  let nap = null;
  const wake = async () => {
    clearTimeout(nap);
    if (apart) return;
    if (awakeNow) return;
    awakeNow = true;
    await cdp('Page.startScreencast', { format: 'jpeg', quality: 1, maxWidth: 16, maxHeight: 16, everyNthFrame: 1000 }).catch(() => (awakeNow = false));
  };
  const rest = (after = 0) => {
    clearTimeout(nap);
    nap = setTimeout(() => {
      awakeNow = false;
      cdp('Page.stopScreencast').catch(() => {});
    }, after);
    nap.unref();
  };
  const prepare = async () => {
    await wake();
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: SOURCE, worldName: WORLD }).catch(() => {});
  };

  const script = (params, apart) => command('executeCdp', { cdpMethod: 'Runtime.evaluate', cdpParams: params, ...(apart ? {} : { world: 'page' }) }, { limit: 20_000 });
  const holdPrint = () => script({ expression: `(() => {
    const views = [window, ...[...document.querySelectorAll('iframe')].map(frame => { try { return frame.contentDocument && frame.contentWindow; } catch { return null; } }).filter(Boolean)];
    const held = views.map(view => [view, Object.getOwnPropertyDescriptor(view, 'print')]);
    const asked = [];
    const opens = views.map(view => [view, Object.getOwnPropertyDescriptor(view, 'open')]);
    for (const [view] of opens) {
      const open = view.open;
      view.open = function (...given) {
        const child = open.apply(this, given);
        try {
          const own = Object.getOwnPropertyDescriptor(child, 'print');
          const hold = child.print = () => { asked.push(2); child.dispatchEvent(new Event('beforeprint')); child.dispatchEvent(new Event('afterprint')); };
          setTimeout(() => { try { if (child.print === hold) Object.defineProperty(child, 'print', own); } catch {} }, 15000);
        } catch {}
        return child;
      };
    }
    for (const [view] of held) view.print = () => { asked.push(1); view.dispatchEvent(new Event('beforeprint')); view.dispatchEvent(new Event('afterprint')); };
    const free = () => { for (const [view, own] of opens) try { delete view.open; if (own) Object.defineProperty(view, 'open', own); } catch {} for (const [view, own] of held) try { delete view.print; if (own) Object.defineProperty(view, 'print', own); } catch {} };
    const late = setTimeout(free, 8000);
    return { done: () => { clearTimeout(late); free(); return asked.includes(1) ? 1 : asked[0] || 0; } };
  })()` }).then(({ result }) => async () => {
    const { result: answer } = await link.call('executeCdp', { tabId, cdpMethod: 'Runtime.callFunctionOn', cdpParams: { objectId: result.objectId, functionDeclaration: 'function() { return this.done(); }', returnByValue: true }, raw: true }, { limit: 5000 });
    return answer.value;
  });
  const toPdf = async () => (await cdp('Page.printToPDF', { printBackground: true, preferCSSPageSize: true })).data;
  const back = () => command('executeCdp', { cdpMethod: 'Runtime.evaluate', cdpParams: { expression: 'history.back()' }, leaving: true });
  const warnedLeaving = async after => (await seenSince(after, 'Page.javascriptDialogOpening'))?.type === 'beforeunload';
  const rawEvaluate = async (world, expression, extra = {}, more = {}) => {
    const answer = await cdp('Runtime.evaluate', { contextId: world.context, expression, returnByValue: true, awaitPromise: true, ...extra }, world.session, more);
    if (answer.exceptionDetails) {
      const text = answer.exceptionDetails.exception?.description || answer.exceptionDetails.text;
      if (/^ReferenceError: page(Hands|Reader) is not defined/.test(text)) throw new Error('context was destroyed');
      throw Object.assign(new Error(text.split('\n')[0].replace(/^\w*Error: /, '')), { fromPage: true, detail: text });
    }
    return extra.returnByValue === false ? answer.result : answer.result.value;
  };
  const openWorld = async (frame, session) => {
    const known = worlds.get(frame);
    if (known && known.session === session) return known;
    const { executionContextId } = await cdp('Page.createIsolatedWorld', { frameId: frame, worldName: WORLD }, session);
    const world = { frame, session, context: executionContextId, listeners: new Set() };
    if (frame !== mainFrame && !prefixes.has(frame)) prefixes.set(frame, 'f' + ++ids.frames.count);
    const ready = await rawEvaluate(world, '!!globalThis.pageHands');
    if (!ready) await rawEvaluate(world, SOURCE);
    await rawEvaluate(world, `pageReader.setPrefix(${J(prefixes.get(frame) || '')}),pageReader.startAt(${ids.top}, ${ids.edge}, ${ids.beyond})`);
    worlds.set(frame, world);
    return world;
  };
  const mainWorld = async () => {
    mainFrame ||= (await cdp('Page.getFrameTree')).frameTree.frame.id;
    return openWorld(mainFrame, undefined);
  };
  const forget = () => {
    worlds.clear();
    mainFrame = null;
  };
  const surviving = async work => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await work();
      } catch (error) {
        if (error.fromPage || error.code || attempt >= 40 || !MOVED.test(error.message)) throw error;
        forget();
        await wait(Math.min(250, 40 + attempt * 20));
      }
    }
  };
  const counted = async (world, expression) => {
    const [value, top, none] = await rawEvaluate(world, `(async () => { const value = await (${expression}); return [value, pageReader.lastId(), value === undefined]; })()`);
    ids.top = Math.max(ids.top, top);
    return none ? undefined : value;
  };
  const run = expression => surviving(async () => counted(await mainWorld(), expression));
  const hands = (name, ...args) => run(callOf('pageHands', name, args));
  const worldOf = id => {
    const prefix = /^(f\d+)e/.exec(id)?.[1];
    if (!prefix) return null;
    const frame = [...prefixes].find(([, value]) => value === prefix)?.[0];
    if (!worlds.has(frame)) throw new Error(`${id} is in a frame that is no longer on this page`);
    return worlds.get(frame);
  };
  const handsOn = async (id, name, ...args) => {
    const world = worldOf(id);
    if (!world) return hands(name, ...args);
    return counted(world, callOf('pageHands', name, args)).catch(error => {
      if (error.fromPage || !MOVED.test(error.message)) throw error;
      dropWorld(world);
      throw Object.assign(new Error(`${id} is gone from the page: its frame loaded another page`), { fromPage: true });
    });
  };
  const force = async id => {
    await handsOn(id, 'isText', id);
    await counted(worldOf(id) || (await mainWorld()), callOf('pageHands', 'forceClick', [id])).catch(error => {
      if (error.fromPage || error.code || !MOVED.test(error.message)) throw error;
    });
  };
  const owns = id => {
    const [, prefix, digits] = /^(f\d+)?e(\d+)$/.exec(id) || [];
    if (prefix) return [...prefixes.values()].includes(prefix);
    return (+digits > ids.edge - 999 && +digits <= ids.edge) || Math.floor(+digits / ids.beyond) === 1 && +digits < ids.beyond + 1_000_000;
  };
  const dropWorld = world => {
    if (worlds.get(world.frame) === world) worlds.delete(world.frame);
    discovered = 0;
  };
  const framesUnder = async id => {
    const { objectId } = await rawEvaluate(worldOf(id) || (await mainWorld()), `pageReader.resolve(${J(id)})`, { returnByValue: false });
    const { node } = await cdp('DOM.describeNode', { objectId }, worldOf(id)?.session);
    const parents = new Map();
    const walk = tree => {
      if (tree.frame.parentId) parents.set(tree.frame.id, tree.frame.parentId);
      for (const child of tree.childFrames || []) {
        parents.set(child.frame.id, tree.frame.id);
        walk(child);
      }
    };
    for (const session of [undefined, ...frameSessions.values()]) walk((await cdp('Page.getFrameTree', {}, session)).frameTree);
    return [...worlds.keys()].filter(frame => {
      for (let at = frame; at; at = parents.get(at)) if (at === node.frameId) return true;
      return false;
    });
  };
  const eachFrame = async (name, ...args) => eachOf([...worlds.keys()], name, ...args);
  const eachOf = async (wanted, name, ...args) => {
    const out = [];
    for (const world of worlds.values()) if (world.frame !== mainFrame && wanted.includes(world.frame)) {
      const value = await counted(world, `pageHands.${name}(${args.map(J).join(',')})`).catch(error => {
        if (!error.fromPage && MOVED.test(error.message)) dropWorld(world);
        return null;
      });
      if (value != null) out.push(value);
    }
    return out;
  };

  const refreshFrames = async () => {
    const { frames } = await command('listFrames', {}, { again: true });
    const live = new Set(frames.map(each => each.sessionId));
    for (const session of knownSessions) if (!live.has(session)) knownSessions.delete(session);
    for (const [frame, session] of frameSessions) if (!live.has(session)) frameSessions.delete(frame);
    for (const world of [...worlds.values()]) if (world.session && !live.has(world.session)) worlds.delete(world.frame);
    for (const { sessionId } of frames) {
      if (knownSessions.has(sessionId)) continue;
      const tree = await cdp('Page.getFrameTree', {}, sessionId).catch(() => null);
      if (!tree) continue;
      knownSessions.add(sessionId);
      frameSessions.set(tree.frameTree.frame.id, sessionId);
    }
  };

  const heardFrames = new Set();
  const hearFrame = async id => {
    const world = worldOf(id);
    if (world?.session && !heardFrames.has(world.session)) {
      await cdp('Network.enable', { maxTotalBufferSize: 1_000_000, maxResourceBufferSize: 100_000 }, world.session);
      heardFrames.add(world.session);
    }
    return world ? rawEvaluate(world, 'location.origin') : '';
  };
  const discover = async now => {
    if (!now && Date.now() - discovered < 700) return;
    discovered = Date.now();
    await refreshFrames().catch(() => {});
    const main = (await cdp('Page.getFrameTree')).frameTree;
    const flat = (tree, session) => (tree.childFrames || []).flatMap(child => [[child.frame, session], ...flat(child, session)]);
    const found = flat(main).concat(await Promise.all([...frameSessions].map(async ([id, session]) => {
      const tree = await cdp('Page.getFrameTree', {}, session).catch(() => null);
      return tree ? [[tree.frameTree.frame, session], ...flat(tree.frameTree, session)] : [];
    })).then(lists => lists.flat()));
    await Promise.all(found.filter(([each]) => /^(https?|about:srcdoc|blob)/.test(each.url)).slice(0, 25).map(([each, session]) => openWorld(each.id, session).catch(() => {})));
  };
  const listObjects = async (world, expression, group) => {
    const list = await rawEvaluate(world, `(() => { const found = ${expression}; return found.length ? found : null; })()`, { returnByValue: false, objectGroup: group });
    if (!list.objectId) return [];
    const { result } = await cdp('Runtime.getProperties', { objectId: list.objectId, ownProperties: true }, world.session);
    return result.filter(property => /^\d+$/.test(property.name)).map(property => property.value.objectId);
  };
  const learnListeners = async world => {
    const group = WORLD + '-listeners';
    const roots = await listObjects(world, 'pageReader.listenerRoots()', group);
    if (!roots.length) return;
    const answers = await Promise.all(roots.map(async isolated => {
      try {
        const { node } = await cdp('DOM.describeNode', { objectId: isolated, depth: 0 }, world.session);
        const main = await mainObject(world, node.backendNodeId, group);
        return await cdp('DOMDebugger.getEventListeners', { objectId: main, depth: -1, pierce: false }, world.session);
      } catch {
        return { listeners: [] };
      }
    }));
    const wanted = { menu: new Set(), click: new Set(), press: new Set(), key: new Set() };
    for (const { type, backendNodeId } of answers.flatMap(answer => answer.listeners)) {
      const kind = LISTENER_KINDS[type];
      if (wanted[kind] && backendNodeId && !world.listeners.has(kind + backendNodeId)) wanted[kind].add(backendNodeId);
    }
    await Promise.all(Object.entries(wanted).map(async ([kind, nodes]) => {
      const batch = [...nodes].slice(0, 1500);
      if (!batch.length) return;
      const objects = await Promise.all(batch.map(backendNodeId => {
        world.listeners.add(kind + backendNodeId);
        return cdp('DOM.resolveNode', { backendNodeId, executionContextId: world.context, objectGroup: group }, world.session).then(answer => answer.object.objectId, () => null);
      }));
      await cdp('Runtime.callFunctionOn', {
        executionContextId: world.context,
        functionDeclaration: 'function(kind, ...elements) { return pageReader.markListeners(kind, elements); }',
        arguments: [{ value: kind }, ...objects.filter(Boolean).map(objectId => ({ objectId }))],
      }, world.session);
    }));
    await cdp('Runtime.releaseObjectGroup', { objectGroup: group }, world.session);
  };
  const mainObject = async (world, backendNodeId, group) => {
    const { object } = await command('executeCdp', { cdpMethod: 'DOM.resolveNode', cdpParams: { backendNodeId, objectGroup: group }, sessionId: world.session, raw: true }, { again: true });
    return object.objectId;
  };
  const openClosedRoots = async world => {
    for (let level = 0; level < 12; level++) {
      const hosts = await listObjects(world, `pageReader.suspectHosts(${level === 0})`, WORLD);
      if (!hosts.length) return;
      let opened = 0;
      await Promise.all(hosts.map(async objectId => {
        const { node } = await cdp('DOM.describeNode', { objectId, depth: 0 }, world.session);
        const closed = node.shadowRoots?.find(root => root.shadowRootType === 'closed');
        if (!closed) return;
        const { object } = await cdp('DOM.resolveNode', { backendNodeId: closed.backendNodeId, executionContextId: world.context, objectGroup: WORLD }, world.session);
        await cdp('Runtime.callFunctionOn', { executionContextId: world.context, functionDeclaration: 'function(host, root) { pageReader.addClosedRoot(host, root); }', arguments: [{ objectId }, { objectId: object.objectId }] }, world.session);
        opened++;
      }));
      await cdp('Runtime.releaseObjectGroup', { objectGroup: WORLD }, world.session);
      if (!opened) return;
    }
  };
  const study = async world => {
    await openClosedRoots(world);
    await learnListeners(world);
  };

  const frameAt = async (world, index) => {
    const owner = await rawEvaluate(world, `pageReader.frameElement(${index})`, { returnByValue: false });
    const { node } = await cdp('DOM.describeNode', { objectId: owner.objectId, depth: 0 }, world.session);
    return node.frameId;
  };
  const readFrame = async (world, options, depth = 0) => {
    await study(world);
    let answer = await counted(world, `pageReader.read(${J(options)})`);
    if (!answer.waiting) return answer;
    if (depth === 0) await refreshFrames().catch(() => {});
    const children = {};
    const childIds = {};
    await Promise.all(answer.waiting.map(async ({ frame: index, clip, origin }) => {
      if (depth > 3) return;
      try {
        const frameId = await frameAt(world, index);
        if (!frameId) return;
        let child;
        for (let attempt = 0; !child; attempt++) {
          const inner = await openWorld(frameId, frameSessions.get(frameId) || world.session);
          child = await readFrame(inner, { ...options, clip, linesOnly: true }, depth + 1).catch(async error => {
            if (error.fromPage || attempt >= 8 || !MOVED.test(error.message)) throw error;
            dropWorld(inner);
            await wait(80);
            await refreshFrames().catch(() => {});
            return null;
          });
        }
        children[index] = child.lines.length || (clip.right - clip.left) * (clip.bottom - clip.top) < 60000 ? child.lines : ['(this frame is empty: still loading, or it failed)'];
        for (const [id, entry] of Object.entries(child.ids)) childIds[id] = { ...entry, blind: undefined };
      } catch {
        children[index] = ['(this frame could not be read)'];
      }
    }));
    answer = await counted(world, `pageReader.finish(${J(children)})`);
    Object.assign(answer.ids, childIds);
    answer.framed = true;
    return answer;
  };
  const readPage = (options = {}) => surviving(async () => readFrame(await mainWorld(), options));
  let sheet = null;
  const slowRun = expression => surviving(async () => rawEvaluate(await mainWorld(), expression, {}, { limit: 30_000 }));
  const paper = async () => {
    const url = await run('document.contentType === "application/pdf" ? location.href.split("#")[0] : ""').catch(() => '');
    if (!url) return null;
    const born = await run('performance.timeOrigin').catch(() => 0);
    if (sheet?.url !== url || sheet.born !== born) {
      const load = () => slowRun(`fetch(${J(url)}, { credentials: 'include' }).then(async reply => {
        const blob = await reply.blob();
        if (blob.size > 40e6) return { error: 'it is ' + Math.round(blob.size / 1e6) + ' MB' };
        return new Promise(done => {
          const reader = new FileReader();
          reader.onload = () => done({ data: reader.result.split(',')[1] });
          reader.readAsDataURL(blob);
        });
      }).catch(error => ({ error: error.message }))`);
      let answer = await load();
      for (let round = 0; answer.error === 'Failed to fetch' && round < 3; round++) {
        await wait(400);
        answer = await load();
      }
      if (answer.error) return { url, error: answer.error, pages: [], sign: url };
      const { extractText, getDocumentProxy } = await import('./vendor/unpdf/dist/index.mjs');
      let fields = 0;
      const sheets = await getDocumentProxy(new Uint8Array(Buffer.from(answer.data, 'base64')), { verbosity: 0 }).then(async file => {
        for (let number = 1; number <= Math.min(file.numPages, 10) && !fields; number++) fields = (await (await file.getPage(number)).getAnnotations().catch(() => [])).filter(note => note.fieldType && !note.readOnly).length;
        return (await extractText(file)).text;
      }).catch(error => error);
      sheet = { url, born, ...(Array.isArray(sheets) ? { fields, pages: sheets, sign: crypto.createHash('sha1').update(url + sheets.join('\f')).digest('hex') } : { error: sheets.message, pages: [], sign: url }) };
    }
    return sheet;
  };
  const openInner = async (world, depth = 0) => {
    await openClosedRoots(world);
    const { waiting = [] } = await rawEvaluate(world, 'pageReader.read({linesOnly:true})');
    if (!waiting.length || depth > 3) return;
    if (depth === 0) await refreshFrames().catch(() => {});
    await Promise.all(waiting.map(async ({ frame: index }) => {
      try {
        const frameId = await frameAt(world, index);
        if (frameId) await openInner(await openWorld(frameId, frameSessions.get(frameId) || world.session), depth + 1);
      } catch {}
    }));
  };
  const learn = () => surviving(async () => {
    const world = await mainWorld();
    await study(world);
    await openInner(world);
  }).catch(() => {});

  const throughFrame = `function(x, y, bring) {
    let spot = { x, y, k: 1, seen: true };
    const shows = (frame, { x, y }) => {
      const root = frame.getRootNode();
      const hit = (root.elementFromPoint ? root : frame.ownerDocument).elementFromPoint(x, y);
      return !hit || hit === frame || hit.contains(frame) || getComputedStyle(hit).pointerEvents === 'none';
    };
    const out = frame => {
      const box = frame.getBoundingClientRect();
      const style = getComputedStyle(frame);
      const view = frame.ownerDocument.defaultView;
      const k = frame.offsetWidth ? box.width / frame.offsetWidth : 1;
      const next = { x: box.left + (frame.clientLeft + parseFloat(style.paddingLeft) + spot.x) * k, y: box.top + (frame.clientTop + parseFloat(style.paddingTop) + spot.y) * k };
      let left = bring && (next.y < 8 || next.y > view.innerHeight - 8) ? next.y - view.innerHeight / 2 : 0;
      for (let node = frame.parentElement; node && Math.abs(left) > 1; node = node.parentElement) {
        const before = node.scrollTop;
        if (node === view.document.scrollingElement || /auto|scroll|overlay/.test(getComputedStyle(node).overflowY)) node.scrollBy({ top: left, behavior: 'instant' });
        const went = node.scrollTop - before;
        left -= went;
        next.y -= went;
        spot.scrolled ||= Math.abs(went) > 1;
      }
      spot = { ...next, k: spot.k * k, scrolled: spot.scrolled, seen: spot.seen && next.x > 0 && next.y > 0 && next.x < view.innerWidth && next.y < view.innerHeight && next.x < box.right && next.y < box.bottom && shows(frame, next) };
      return view;
    };
    for (let view = out(this); view !== globalThis && view.frameElement;) view = out(view.frameElement);
    return spot;
  }`;
  const frameOrigin = async (frame, x = 0, y = 0, bring = false) => {
    const origin = { x, y, k: 1, seen: true, scrolled: false };
    for (let current = frame, depth = 0; current !== mainFrame && depth < 5; depth++) {
      let parent = null;
      for (const world of worlds.values()) {
        if (world.frame === current) continue;
        const owner = await cdp('DOM.getFrameOwner', { frameId: current }, world.session).catch(() => null);
        if (!owner) continue;
        const { object } = await cdp('DOM.resolveNode', { backendNodeId: owner.backendNodeId, executionContextId: world.context }, world.session).catch(() => ({}));
        if (!object) continue;
        const { result } = await cdp('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: throughFrame, arguments: [{ value: origin.x }, { value: origin.y }, { value: bring }] }, world.session);
        parent = { frame: world.frame, ...result.value };
        break;
      }
      if (!parent) break;
      Object.assign(origin, { x: parent.x, y: parent.y, k: origin.k * parent.k, seen: origin.seen && parent.seen, scrolled: origin.scrolled || !!parent.scrolled });
      current = parent.frame;
    }
    return origin;
  };
  const pointOf = async (id, at, lean, text, idle = false) => {
    if (at === 'code') await handsOn(id, 'scrollGap', id);
    const world = worldOf(id);
    const expression = at === 'code' ? `pageHands.face(${J(id)})` : at ? `pageHands.spot(${J(id)},${J(at)})` : lean && text ? `(point => pageHands.aimText(${J(id)},${J(text)}) || pageHands.aim(${J(id)},${lean}) || point)(pageReader.point(${J(id)}))` : lean ? `(point => pageHands.aim(${J(id)},${lean}) || point)(pageReader.point(${J(id)}))` : `pageReader.point(${J(id)},${idle})`;
    if (!world) return run(expression);
    for (let round = 0; ; round++) {
      const spot = await frameOrigin(world.frame, ...(await rawEvaluate(world, expression)));
      if (spot.seen || round > 1) return [spot.x, spot.y];
      await handsOn(id, 'scrollTo', id);
      await wait(90);
    }
  };
  const optionPoint = async (id, index, lean) => {
    const world = worldOf(id);
    const spot = await handsOn(id, 'optionSpot', id, index, lean);
    if (!spot) throw Object.assign(new Error(`option ${index} of ${id} is not on screen`), { fromPage: true });
    if (!world) return spot;
    const { x, y } = await frameOrigin(world.frame, ...spot);
    return [x, y];
  };
  let fingers = false;
  const touch = (type, points) => cdp('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y, radiusX: 8, radiusY: 8, force: 0.5 })) });
  const mouse = (type, x, y, extra = {}) => cdp('Input.dispatchMouseEvent', { type, x, y, ...extra });
  const unhurried = async () => process.env.CBB_PACE === 'person' || (await hands('guarded').catch(() => false));
  const glideInside = async (id, x, y, confirm = false) => {
    const across = pointer && !worldOf(id) ? await handsOn(id, 'crossMenu', id, pointer, [x, y]).catch(() => null) : null;
    const stops = across || (hovering && pointer && !worldOf(id)?.session ? await handsOn(id, 'pathInside', id, pointer, [x, y]).catch(() => null) : null);
    if (!stops) return glide(x, y, confirm);
    for (const [index, [stopX, stopY]] of stops.entries()) await glide(stopX, stopY, confirm && index === stops.length - 1, 24, true);
  };
  const glide = async (x, y, confirm = false, size = 24, straight = false) => {
    const from = pointer || [between(200, 900), between(0, 6)];
    const distance = Math.hypot(x - from[0], y - from[1]);
    if (pointer && distance < 6 && !confirm) return;
    const calm = await unhurried();
    const path = straight ? along(from, [x, y], Math.max(4, Math.min(calm ? 40 : 9, Math.round(distance / (calm ? 9 : 40)))), 8, 0, quick) : calm ? stroll(from, [x, y], size) : dash(from, [x, y]);
    let last;
    const began = performance.now();
    for (const [toX, toY, due] of path) {
      const early = began + due - performance.now();
      if (early > 0) await wait(early);
      last = mouse('mouseMoved', Math.max(0, toX), Math.max(0, toY));
      last.catch(() => {});
    }
    pointer = [x, y];
    if (confirm) await Promise.race([last, frame()]).then(() => last);
  };
  const withdraw = async () => {
    if (apart && (await link.call('asideKeep', { tabId })).away) return;
    apart = false;
    if (!canStepAside() || !(await unhurried())) return;
    clearTimeout(nap);
    awakeNow = false;
    await cdp('Page.stopScreencast').catch(() => {});
    apart = await stepAside(link, tabId);
    if (apart) await run('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    else await wake();
  };
  const settleHome = async () => {
    if (!apart) return;
    apart = false;
    await comeBack(link, tabId);
    awakeNow = false;
    await wake();
  };
  const frame = async () => {
    if (apart) return wait(60);
    await wait(40);
    await screenshot(1500).catch(() => {});
  };
  const turn = async (x, y, by, sideways = false) => {
    let last;
    const began = performance.now();
    for (const [deltaY, due] of notches(by, await unhurried())) {
      const early = began + due - performance.now();
      if (early > 0) await wait(early);
      last = mouse('mouseWheel', x, y, sideways ? { deltaX: deltaY, deltaY: 0 } : { deltaX: 0, deltaY });
      last.catch(() => {});
    }
    return [last];
  };
  const shielded = scroll => async (id, ...rest) => {
    const both = on => Promise.all([hands('shield', on).catch(() => {}), id && worldOf(id) ? handsOn(id, 'shield', on).catch(() => {}) : null]);
    await both(true);
    try {
      return await scroll(id, ...rest);
    } finally {
      await both(false);
    }
  };
  const wheelTo = async (id, at) => {
    for (let round = 0; round < 4; round++) {
      const gap = await handsOn(id, 'scrollGap', id, at);
      if (!gap || Math.abs(gap) > 9000) return;
      const [x, y] = pointer || [600, 400];
      if (!(await hands('wheelable', x, y, worldOf(id) ? null : id))) return handsOn(id, 'scrollTo', id);
      await turn(x, y, gap);
      await run('pageReader.settle(40, 250)');
      if ((await handsOn(id, 'scrollGap', id, at)) === gap) return;
    }
  };
  const scrollFrom = async (id, pages, sideways = false) => {
    await withdraw();
    const world = id ? worldOf(id) : null;
    const ask = name => (id ? handsOn(id, name, id, pages, sideways) : hands(name, null, pages, sideways));
    const plan = await ask('scrollPlan');
    if (Math.abs(plan.by) < 2) return false;
    const { x, y } = world ? await frameOrigin(world.frame, plan.x, plan.y) : plan;
    await glide(x, y);
    const [last] = await turn(x, y, plan.by, sideways);
    await Promise.race([last.catch(() => {}), frame()]);
    let now = await ask('scrollPlan');
    for (let round = 0; round < 25; round++) {
      await wait(30);
      const next = await ask('scrollPlan');
      if (Math.abs(next.top - now.top) < 1 && (round > 1 || Math.abs(next.top - plan.top - plan.by) < 3)) break;
      now = next;
    }
    return Math.abs(now.top - plan.top) > 2 || (await ask('scrollBox'));
  };
  const wheel = async (id, at) => {
    const spot = Array.isArray(at) ? at : null;
    return (await handsOn(id, 'scrollGap', id, spot)) && shieldedWheel(id, spot);
  };
  const shieldedWheel = shielded(wheelTo);
  const scrollBy = shielded(scrollFrom);
  const heard = () => hands('heardSoFar').catch(() => null);
  const isDeaf = async () => {
    const [before, spots] = [await heard(), await hands('openSpots').catch(() => [])];
    if (!before || spots.length < 2) return false;
    for (const [index, [x, y]] of spots.entries()) {
      for (const shift of [0, 1]) await mouse('mouseMoved', x + shift, y + shift).catch(() => {});
      await frame();
      const now = await heard();
      if (!now || now.moves !== before.moves || (await hands('hovered', index).catch(() => true))) return false;
    }
    pointer = null;
    return true;
  };
  const listened = async (before, kind) => {
    if (!before || (kind === 'keys' && before.elsewhere)) return;
    for (let round = 0; round < 3; round++) {
      const now = await heard();
      if (!now || now[kind] !== before[kind]) return;
      await wait(40);
    }
    if (await isDeaf()) throw Object.assign(new Error('the tab does not take clicks or keys'), { deaf: true });
  };
  const revive = async () => {
    const { entries, currentIndex } = await cdp('Page.getNavigationHistory');
    const address = () => cdp('Runtime.evaluate', { expression: 'location.href', returnByValue: true }).then(({ result }) => result.value, () => '');
    await cdp('Page.navigate', { url: 'about:blank' });
    for (let round = 0; round < 50 && (await address()) !== 'about:blank'; round++) await wait(40);
    await cdp('Page.navigateToHistoryEntry', { entryId: entries[currentIndex].id });
    forget();
    for (let round = 0; round < 100 && /^(about:blank)?$/.test(await address()); round++) await wait(60);
    await loaded();
    return !(await isDeaf());
  };
  let brisk = false;
  const press = async (id, options = {}) => {
    await withdraw();
    let moved = '';
    const world = worldOf(id);
    if (!world?.session) {
      const heardBefore = await heard();
      for (let attempt = 0; ; attempt++) {
        if (attempt) await options.again?.();
        const start = await handsOn(id, 'presses', id);
        try {
          brisk = /being redrawn/.test(moved);
          await pressOnce(id, options);
        } catch (error) {
          if (attempt && moved === 'empty space' && /no visible area|is gone from the page/.test(error.message)) return { moved, over: true };
          throw error;
        } finally {
          brisk = false;
        }
        if (!world && !attempt) await listened(heardBefore, 'presses');
        const stray = options.at || options.option !== undefined || /^(right|middle)$/.test(options.button) ? '' : await handsOn(id, 'strayed', id, start).catch(() => '');
        if (stray === 'gone') return { moved: 'empty space', over: true };
        if (!stray) return attempt ? { moved } : undefined;
        if (attempt > 2) throw Object.assign(new Error(`${id} keeps moving away from under the mouse; the last click landed on ${J(stray)}`), { fromPage: true });
        moved = stray;
        await run('pageReader.settle(120, 700)');
      }
    }
    if (!world.drawn) await frame();
    world.drawn = true;
    const before = await handsOn(id, 'presses', id);
    await pressOnce(id, options);
    const reached = async () => {
      for (let round = 0; round < 8; round++) {
        const now = await handsOn(id, 'presses', id).catch(() => null);
        if (now !== before) return true;
        await wait(40);
      }
      return false;
    };
    if (await reached()) return;
    await frame();
    await pressOnce(id, options);
    if (!(await reached()) && (await isDeaf())) throw Object.assign(new Error('the tab does not take clicks or keys'), { deaf: true });
    if (!(await reached())) throw Object.assign(new Error(`the click on ${id} did not reach its frame`), { fromPage: true });
  };
  const rollPaper = async pages => {
    const [width, height] = await run('[innerWidth, innerHeight]');
    const count = Math.max(1, Math.ceil(Math.abs(pages) * 4));
    for (let step = 0; step < count; step++) {
      await mouse('mouseWheel', width * 0.6, height / 2, { deltaX: 0, deltaY: (pages * (height - 60)) / count });
      await wait(30);
    }
    await wait(250);
  };
  const pressOnce = async (id, { at, text, button = 'left', count = 1, option, modifiers = 0, again } = {}) => {
    if (option === undefined) {
      const rest = await handsOn(id, 'moving', id);
      if (rest) {
        await wait(Math.min(rest, 1500));
        await screenshot().catch(() => {});
      }
      await wheel(id, at);
    }
    const aimed = lean => (option === undefined ? pointOf(id, at, lean, text) : optionPoint(id, option, lean));
    if (fingers && button === 'left') {
      const point = await aimed([between(-0.25, 0.25), between(-0.25, 0.25)]);
      for (let tap = 0; tap < count; tap++) {
        if (tap) await wait(between(60, 100));
        sending = { at: Date.now(), what: 'click', inner: /^f/.test(id) };
        await touch('touchStart', [point]);
        await wait(between(45, 80));
        await touch('touchEnd', []);
        sending = null;
        pressed++;
      }
      await wait(30);
      return wake();
    }
    let x;
    let y;
    const lean = [between(-0.25, 0.25), between(-0.25, 0.25)];
    for (let attempt = 0; attempt < 4; attempt++) {
      [x, y] = await aimed(lean);
      if (option === undefined) await glideInside(id, x, y);
      else await glide(x, y);
      hovering = false;
      await wait(between(12, 36));
      const [nowX, nowY] = await aimed(lean);
      const rest = option === undefined ? await handsOn(id, 'moving', id, true).catch(() => 0) : 0;
      if (Math.hypot(nowX - x, nowY - y) < 6 && !rest) break;
      if (rest) await wait(Math.min(rest, 700));
    }
    if (await again?.()) return pressOnce(id, { at, text, button, count, option, modifiers });
    await clickHere(x, y, button, count, modifiers, /^f/.test(id), count > 1 && option === undefined ? () => handsOn(id, 'editorOpened', id).catch(() => false) : null);
    wake();
  };
  const clickHere = async (x, y, button = 'left', count = 1, modifiers = 0, inner = false, enough = null) => {
    for (let click = 1; click <= count; click++) {
      sending = { at: Date.now(), what: button === 'right' ? 'contextmenu' : button === 'middle' ? 'auxclick' : 'click', inner };
      const down = mouse('mousePressed', x, y, { button, buttons: button === 'right' ? 2 : button === 'middle' ? 4 : 1, force: 0.5, clickCount: click, modifiers });
      down.catch(() => {});
      const calm = !brisk && (await unhurried());
      const held = brisk ? between(10, 20) : calm ? hand.hold() : between(42, 78);
      if (calm && button === 'left' && Math.random() < 0.5) {
        await wait(held * 0.3);
        x += between(-0.8, 0.8);
        y += between(-0.8, 0.8);
        mouse('mouseMoved', x, y, { button, buttons: 1, force: 0.5 }).catch(() => {});
        await wait(held * 0.7);
        pointer = [x, y];
      } else await wait(held);
      const up = mouse('mouseReleased', x, y, { button, clickCount: click, modifiers });
      up.catch(() => {});
      await down;
      await up;
      sending = null;
      pressed++;
      if (click < count) await wait(between(50, 90));
      if (click < count && (await enough?.())) return;
    }
  };
  const isPaper = () => run('document.contentType === "application/pdf"').catch(() => false);
  const pressSpot = async (across, down, options = {}) => {
    await glide(across / shrunk, down / shrunk);
    await clickHere(across / shrunk, down / shrunk, options.button, options.count);
    await wait(120);
  };
  const stepOff = async turn => glide(...(await hands('offSpot', turn)));
  const hover = async (id, at) => {
    await withdraw();
    await wheel(id, at);
    await glideInside(id, ...(await pointOf(id, at, null, null, true)), true);
    hovering = true;
  };
  const seenSince = async (after, method) => (await link.call('cdpEvents', { tabId, afterSequence: after.seq, limit: 20, methods: [method] })).events.at(-1)?.params;
  const follow = async (move, [x, y], where, path, aim) => {
    if (path) for (const [across, down] of path) await move(x + across, y + down, path.length > 2 ? 5 : 14);
    else for (let round = 0; round < 12; round++) {
      const goal = await aim(round);
      const [nowX, nowY] = where();
      const far = Math.hypot(goal.x - nowX, goal.y - nowY);
      if (round && far < 3 && !goal.scrolled) break;
      await move(goal.x, goal.y, round && far < 60 ? 3 : 14);
      await wait(60);
    }
  };
  const swipe = async (id, { from, path, aim }) => {
    const [x, y] = await pointOf(id, from);
    let [nowX, nowY] = [x, y];
    const move = async (toX, toY, count) => {
      const [startX, startY] = [nowX, nowY];
      for (let step = 1; step <= count; step++) {
        [nowX, nowY] = [startX + ((toX - startX) * step) / count, startY + ((toY - startY) * step) / count];
        await touch('touchMove', [[nowX, nowY]]);
        await wait(between(8, 14));
      }
    };
    sending = { at: Date.now(), what: 'drag' };
    try {
      await touch('touchStart', [[x, y]]);
      await wait(between(60, 110));
      await follow(move, [x, y], () => [nowX, nowY], path, aim);
      await wait(between(30, 60));
      await touch('touchEnd', []);
      sending = null;
      pressed++;
    } catch (error) {
      await touch('touchCancel', []).catch(() => {});
      throw error;
    }
  };
  const drag = async (id, { from, path, aim }) => {
    await withdraw();
    await wheel(id, from);
    if (fingers) return swipe(id, { from, path, aim });
    if (path && !worldOf(id)) await handsOn(id, 'fitPath', id, from ?? null, path);
    let [x, y] = await pointOf(id, from);
    for (let attempt = 0; attempt < 6; attempt++) {
      await glide(x, y);
      await wait(40);
      const [nowX, nowY] = await pointOf(id, from);
      const still = Math.hypot(nowX - x, nowY - y) < 2;
      [x, y] = [nowX, nowY];
      if (still) break;
    }
    const started = await cursor();
    const natives = await handsOn(id, 'dragStarts', id);
    const intercepting = await cdp('Input.setInterceptDrags', { enabled: true }).then(() => true, () => false);
    let carried = null;
    let [nowX, nowY] = [x, y];
    const room = await run('({ width: innerWidth, height: innerHeight })');
    const carry = (type, toX, toY) => cdp('Input.dispatchDragEvent', { type, x: toX, y: toY, data: carried });
    const move = async (toX, toY, count) => {
      const [startX, startY] = [nowX, nowY];
      if (carried) [toX, toY] = [Math.max(1, Math.min(room.width - 2, toX)), Math.max(1, Math.min(room.height - 2, toY))];
      let last;
      for (let step = 1; step <= count; step++) {
        const [stepX, stepY] = [startX + ((toX - startX) * step) / count, startY + ((toY - startY) * step) / count];
        last = carried ? carry('dragOver', stepX, stepY) : mouse('mouseMoved', stepX, stepY, { button: 'left', buttons: 1, force: 0.5 });
        last.catch(() => {});
        await wait(between(12, 20));
      }
      [nowX, nowY] = [toX, toY];
      await Promise.race([last.catch(() => {}), frame()]);
    };
    const letGo = async () => {
      if (carried) await carry('dragCancel', nowX, nowY).catch(() => {});
      else await chord('Escape').catch(() => {});
      await mouse('mouseReleased', nowX, nowY, { button: 'left', clickCount: 1 }).catch(() => {});
    };
    try {
      sending = { at: Date.now(), what: 'drag' };
      await mouse('mousePressed', x, y, { button: 'left', buttons: 1, force: 0.5, clickCount: 1 });
      await wait(between(280, 330));
      const lead = path?.[0] || [0, 14];
      const reach = Math.max(1, Math.hypot(...lead));
      const nudge = path ? Math.min(14, reach / 2) : 14;
      await move(x + (lead[0] / reach) * nudge, y + (lead[1] / reach) * nudge, 4);
      if (intercepting && (await handsOn(id, 'dragStarts', id).catch(() => natives)) !== natives) {
        for (let round = 0; round < 25 && !carried; round++) {
          carried = (await seenSince(started, 'Input.dragIntercepted'))?.data || null;
          if (!carried) await wait(30);
        }
        if (carried) await carry('dragEnter', nowX, nowY);
      }
      await follow(move, [x, y], () => [nowX, nowY], path, aim);
      await wait(between(60, 110));
      if (carried) await carry('drop', nowX, nowY);
      await mouse('mouseReleased', nowX, nowY, { button: 'left', clickCount: 1 });
      sending = null;
      pressed++;
    } catch (error) {
      await letGo();
      throw error;
    } finally {
      pointer = [nowX, nowY];
      if (intercepting) await cdp('Input.setInterceptDrags', { enabled: false }).catch(() => {});
    }
  };
  const dropAim = async (id, onto, at) => {
    const [mine, theirs] = [worldOf(id), worldOf(onto)];
    return async round => {
      const spot = await handsOn(onto, 'dropSpot', mine === theirs ? id : null, onto, at ?? null, round === 0);
      if (!theirs) return spot;
      const through = await frameOrigin(theirs.frame, spot.x, spot.y, true);
      return { x: through.x, y: through.y, scrolled: spot.scrolled || through.scrolled };
    };
  };
  const modifierKey = (down, [bit, key, code, number], held) => cdp('Input.dispatchKeyEvent', { type: down ? 'rawKeyDown' : 'keyUp', key, code, windowsVirtualKeyCode: number, location: 1, modifiers: down ? held | bit : held & ~bit });
  const press1 = async (key, modifiers = 0, holding = false, hold = 0, stroke = keyOf(key)) => {
    const { code, number, shift } = stroke;
    const typed = key !== 'Dead' && [...key].length === 1 && !(modifiers & 7);
    const wanted = modifiers | ((typed || key === 'Dead') && shift ? 8 : 0);
    const extra = holding ? [] : MODIFIER_KEYS.filter(([bit]) => wanted & bit);
    const all = [];
    const sent = { push: promise => {
      promise.catch(() => {});
      all.push(promise);
    } };
    keysSent++;
    let held = 0;
    for (const each of extra) {
      sent.push(modifierKey(true, each, held));
      held |= each[0];
      await wait(between(4, 9));
    }
    const base = { key, code, windowsVirtualKeyCode: number, modifiers: wanted };
    sent.push(cdp('Input.dispatchKeyEvent', { type: typed || key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...base, ...(modifiers & 6 && key.toLowerCase() === 'a' ? { commands: ['selectAll'] } : {}), ...(key === 'Enter' ? { text: '\r' } : typed ? { text: key } : {}) }));
    await wait(hold || between(12, 24));
    sent.push(cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base }));
    for (const each of extra.reverse()) {
      sent.push(modifierKey(false, each, held));
      held &= ~each[0];
    }
    return Promise.all(all);
  };
  const slide = async (id, wanted) => {
    const value = () => handsOn(id, 'slideValue', id, wanted);
    await wheel(id);
    const [startX, startY] = await pointOf(id);
    const { now: first, upright } = await value();
    let now = first;
    if (now === wanted) return now;
    let rate = 0;
    for (let attempt = 0; attempt < 2 && !rate && now !== wanted; attempt++) {
      if (attempt) await wait(300);
      await glide(startX, startY);
      await mouse('mousePressed', startX, startY, { button: 'left', buttons: 1, force: 0.5, clickCount: 1 });
      let at = 0;
      for (let round = 0; round < 14 && (rate || round < 5) && now !== wanted; round++) {
        const shift = rate ? (wanted - now) / rate : Math.sign(wanted - now) * 14 * (round + 1);
        if (Math.abs(shift) < 0.4) break;
        const next = Math.max(-1500, Math.min(1500, at + shift));
        await mouse('mouseMoved', upright ? startX : startX + next, upright ? startY - next : startY, { button: 'left', buttons: 1, force: 0.5 });
        await wait(40);
        const seen = (await value()).now;
        if (seen !== now && next !== at) rate = Math.abs((seen - now) / (next - at)) || rate;
        else if (rate && Math.abs(shift) < 3) break;
        at = next;
        now = seen;
      }
      await mouse('mouseReleased', upright ? startX : startX + at, upright ? startY - at : startY, { button: 'left', clickCount: 1 });
      pointer = null;
      await wait(60);
      now = (await value()).now;
    }
    await handsOn(id, 'focus', id, true).catch(() => {});
    for (let tap = 0; tap < (rate ? 40 : 200) && now !== wanted; tap++) {
      await chord(now < wanted ? 'ArrowRight' : 'ArrowLeft');
      await wait(rate ? 25 : 8);
      const seen = (await value()).now;
      if (Math.abs(seen - wanted) >= Math.abs(now - wanted)) {
        if (seen !== now) await chord(now < wanted ? 'ArrowLeft' : 'ArrowRight');
        break;
      }
      now = seen;
    }
    return (await value()).now;
  };
  const chord = async text => {
    const parts = text === '+' ? ['+'] : text.split('+');
    const last = parts.pop() || '+';
    const modifiers = parts.reduce((sum, part) => sum | (MODIFIERS[part.trim().toLowerCase()] || 0), 0);
    let key = KEY_NAMES[last.trim().toLowerCase()] || (last === ' ' ? ' ' : last.trim());
    if (key.length === 1 && modifiers & 8) key = key.toUpperCase();
    if (key.length > 1 && !(key in KEYS)) key = key[0].toUpperCase() + key.slice(1);
    const mine = (sending = { at: Date.now(), what: 'key:' + key });
    await press1(key, modifiers);
    if (sending === mine) sending = null;
    pressed++;
  };
  const paste = text => cdp('Input.insertText', { text });
  const type = async (text, steady) => {
    const calm = await unhurried();
    const letters = [...text.normalize('NFC')];
    if (letters.length > (calm ? 240 : 60) || /[\x00-\x1f]/.test(text)) return paste(text);
    let before = null;
    let sent = [];
    for (const [index, letter] of letters.entries()) {
      const strokes = strokesOf(letter);
      if (!strokes) {
        await Promise.all(sent);
        sent = [];
        await paste(letter);
        before = null;
      }
      for (const { key, ...stroke } of strokes || []) {
        if (before && calm) await wait(hand.gap(before, stroke.code, stroke.shift));
        const strike = press1(key, 0, false, calm ? hand.hold() : 0, stroke);
        strike.catch(() => {});
        sent.push(strike);
        if (stroke.shift || key === 'Dead' || !index) await strike;
        if (broken) throw broken;
        if (!calm && index) await wait(between(6, 14));
        before = stroke.code;
      }
      if (!index && letters.length > 1 && steady && !(await steady(letter))) return false;
    }
    await Promise.all(sent);
  };

  const choose = async (id, wanted) => {
    const plan = await handsOn(id, 'nativePlan', id, wanted);
    if (plan.same) return plan.name;
    const byScript = () => handsOn(id, 'chooseNative', id, wanted);
    if (!plan.real) return byScript();
    if (plan.list) {
      for (const [turnOf, index] of plan.picks.entries()) await press(id, { option: index, modifiers: turnOf ? plan.more : 0 });
      return (await handsOn(id, 'nativePlan', id, wanted)).same ? plan.name : byScript();
    }
    const css = `:is(select:hover,select:open),:is(select:hover,select:open)::picker(select){appearance:base-select !important}:is(select:hover,select:open){${plan.look}}`;
    const style = on => link.call('tabCss', { tabId, css, on }, { limit: 4000 });
    try {
      await wheel(id);
      await style(true);
      await press(id);
      let open = false;
      for (let round = 0; round < 10 && !(open = await handsOn(id, 'pickerOpen', id)); round++) await wait(15);
      if (open) {
        if (await handsOn(id, 'optionSpot', id, plan.picks[0])) await press(id, { option: plan.picks[0] });
        else for (let round = 0; round < 80; round++) {
          const at = await handsOn(id, 'pickerAt', id);
          if (at === plan.picks[0]) {
            await press1('Enter');
            break;
          }
          await press1(at < plan.picks[0] ? 'ArrowDown' : 'ArrowUp');
        }
        await wait(20);
        if (await handsOn(id, 'pickerOpen', id)) await press1('Escape');
      }
    } catch (error) {
      if (!error.fromPage && !/tabCss|CSS/i.test(error.message)) throw error;
    } finally {
      await style(false).catch(() => {});
    }
    const done = await handsOn(id, 'nativePlan', id, wanted).catch(() => ({ same: true }));
    return done.same ? plan.name : byScript();
  };

  const cursor = async () => {
    const { cursor: seq, boot } = await command('cdpEvents', { limit: 1, methods: ['none'] }, { again: true });
    return { seq, boot };
  };
  const events = async after => {
    const { events: seen, boot } = await eventsFrom(after?.seq || 0);
    return !after?.seq || boot === after.boot ? seen : (await eventsFrom(0)).events;
  };
  const eventsFrom = afterSequence => command('cdpEvents', { afterSequence, limit: 1000, methods: ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.loadingFinished', 'Network.loadingFailed', 'Page.windowOpen', 'Page.frameRequestedNavigation', 'Page.downloadWillBegin'] }, { again: true });
  let watcher = null;
  const watchUser = async values => {
    const start = `globalThis.pageHands?.watchUser(${J(values)})`;
    await cdp('Runtime.addBinding', { name: 'pageSaw', executionContextName: WORLD });
    watcher = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: start, worldName: WORLD })).identifier;
    await discover(true).catch(() => {});
    await run(start);
    await eachFrame('watchUser', values);
  };
  const stopWatching = async () => {
    await run('pageHands.stopWatching()').catch(() => {});
    await eachFrame('stopWatching').catch(() => {});
    await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: watcher }).catch(() => {});
    await cdp('Runtime.removeBinding', { name: 'pageSaw' }).catch(() => {});
  };
  const userActions = async after => {
    const wanted = afterSequence => command('cdpEvents', { afterSequence, limit: 1000, methods: ['Runtime.bindingCalled', 'Network.requestWillBeSent'] }, { again: true });
    let { events: seen, cursor: seq, boot } = await wanted(after?.seq || 0);
    if (after?.seq && boot !== after.boot) ({ events: seen, cursor: seq, boot } = await wanted(0));
    return { seen: seen.filter(each => each.method !== 'Runtime.bindingCalled' || each.params.name === 'pageSaw'), at: { seq: seen.at(-1)?.sequence ?? (after?.boot === boot ? after.seq : seq), boot } };
  };
  let undrawn = 0;
  const PICTURE_SIDE = 1568;
  let shrunk = 1;
  const screenshot = async (limit = 6000, plain = false) => {
    await settleHome();
    await wake();
    const [wide, high] = plain ? [0, 0] : await run('[innerWidth, innerHeight]').catch(() => [0, 0]);
    if (wide) shrunk = Math.min(1, PICTURE_SIDE / Math.max(wide, high));
    const size = wide ? [Math.round(wide * shrunk), Math.round(high * shrunk)] : null;
    const { data } = await link.call('grabFrame', { tabId, quality: 80, keepAwake: true, size }, { limit: 6000 }).catch(() => ({}));
    if (data) return data;
    const shot = cdp('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    shot.catch(() => {});
    const drawn = await Promise.race([shot, wait(Date.now() < undrawn ? Math.min(limit, 400) : limit)]);
    if (drawn) undrawn = 0;
    else {
      undrawn = Date.now() + 30_000;
      throw Object.assign(new Error('the browser draws no pictures right now, because its window is not being shown'), { fromPage: true, undrawn: true });
    }
    return size ? hands('resized', drawn.data, size).catch(() => drawn.data) : drawn.data;
  };
  let endless = false;
  const wasEndless = () => endless && !(endless = false);
  const loaded = async () => {
    const began = awake();
    for (let kind = ''; awake() - began < 8000; await wait(30)) {
      if (broken) throw broken;
      kind = await run('(location.href === "about:blank" && !document.body?.childElementCount) || !(document.body || document.rootElement) ? "" : document.readyState !== "loading" ? "ready" : /html/.test(document.contentType) ? (document.body.innerText.length > 200 || (document.body.innerText.trim() && performance.now() - pageReader.lastMutation() > 1800) ? "partial" : "") : "raw"').catch(() => '');
      if (kind === 'ready' || (kind === 'partial' && awake() - began > 2000)) break;
      if (kind === 'raw' && awake() - began > 2500) {
        await cdp('Page.stopLoading');
        endless = true;
        break;
      }
    }
    awakeNow = false;
    await wake();
    await run('pageReader.settle(80, 1200)');
    const started = awake();
    while (awake() - started < 1500 && !(await run('document.readyState === "complete"').catch(() => false))) await wait(40);
    while (awake() - started < 8000 && (await run('location.href').catch(() => '')) !== 'about:blank') {
      if (broken) throw broken;
      const blank = await hands('blank').catch(() => true);
      if (!blank && !(awake() - started < 4000 && (await hands('busy').catch(() => false)))) break;
      await wait(60);
    }
    if (awake() - started > 60) await run('pageReader.settle(150, 1500)');
  };
  const pending = async (after, counts) => {
    const seen = await events(after);
    const running = new Map();
    for (const { method, params } of seen) {
      if (method === 'Network.requestWillBeSent' && counts(params)) running.set(params.requestId, params);
      if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') running.delete(params.requestId);
    }
    const inner = [...running.values()].filter(params => params.type === 'Document' && params.frameId && params.frameId !== mainFrame);
    if (inner.length) {
      await refreshFrames().catch(() => {});
      for (const params of inner) if (frameSessions.has(params.frameId)) running.delete(params.requestId);
    }
    return { seen, running };
  };
  const framesReady = async limit => {
    const started = awake();
    if (!(await hands('hasFrames').catch(() => false))) return;
    while (awake() - started < limit) {
      if (broken) throw broken;
      await discover(true).catch(() => {});
      if (!(await eachFrame('unready')).includes(true)) return;
      await wait(80);
    }
  };
  const arrived = async (after, limit) => {
    const started = awake();
    while (awake() - started < limit) {
      const { running } = await pending(after, params => /^(XHR|Fetch|Script|Document)$/.test(params.type || ''));
      if (!running.size) break;
      await wait(60);
    }
    if (awake() - started > 60) await run('pageReader.settle(80, 800)');
  };
  const ready = async (limit = 6000) => {
    const end = awake() + limit;
    while (!(await hands('ready').catch(() => false))) {
      if (broken) throw broken;
      if (awake() > end) return false;
      await wait(60);
    }
    return true;
  };
  const go = async url => {
    const after = await cursor();
    const answer = await cdp('Page.navigate', { url }, undefined, { limit: 9000, again: true });
    if (/^data:/i.test(url) && answer.errorText) throw Object.assign(new Error('the browser opens a data: page only in a new tab: use open'), { fromPage: true });
    if (answer.errorText && answer.errorText !== 'net::ERR_ABORTED') throw new Error(`${url} did not load: ${answer.errorText}`);
    if (answer.loaderId) forget();
    await loaded();
    await arrived(after, 2500);
    await framesReady(1500);
  };
  const dropFiles = async (id, files, lead = '') => {
    await wheel(id);
    const [x, y] = await pointOf(id);
    const before = await handsOn(id, 'changes');
    const data = { items: [], files, dragOperationsMask: 1 };
    for (const type of ['dragEnter', 'dragOver', 'dragOver', 'dragOver']) {
      await cdp('Input.dispatchDragEvent', { type, x, y, data });
      await wait(60);
    }
    await cdp('Input.dispatchDragEvent', { type: 'drop', x, y, data });
    pointer = [x, y];
    if (!(await handsOn(id, 'quietAfter', before, 900))) throw Object.assign(new Error(`${lead}nothing happened when the files were dropped on ${id}`), { fromPage: true });
  };
  const reload = async hard => {
    const after = await cursor();
    forget();
    await cdp('Page.reload', { ignoreCache: hard });
    for (let round = 0; round < 40; round++) {
      const { events: seen } = await link.call('cdpEvents', { tabId, afterSequence: after.seq, limit: 50, methods: ['Page.frameNavigated'] });
      if (seen.some(each => !each.params.frame.parentId)) break;
      await wait(50);
    }
    forget();
    await loaded();
    await arrived(after, 2500);
  };
  const object = expression => surviving(async () => rawEvaluate(await mainWorld(), expression, { returnByValue: false }));
  const upload = async (id, files) => {
    const world = worldOf(id) || (await mainWorld());
    const { input, many, pressable } = await handsOn(id, 'intake', id);
    if (input && files.length > 1 && !many) throw Object.assign(new Error(`${id} takes one file at a time`), { fromPage: true });
    if (!input && !pressable) return dropFiles(id, files);
    if (!input) {
      const start = await cursor();
      await cdp('Page.setInterceptFileChooserDialog', { enabled: true });
      const asInput = `(() => {
        if (!window.showOpenFilePicker || window.showOpenFilePicker.before) return;
        const before = window.showOpenFilePicker;
        const stand = (options = {}) => new Promise((done, fail) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.multiple = !!options.multiple;
          input.onchange = () => done([...input.files].map(file => ({ kind: 'file', name: file.name, getFile: async () => file, isSameEntry: async other => other?.name === file.name, queryPermission: async () => 'granted', requestPermission: async () => 'granted', createWritable: async () => { throw new DOMException('read only', 'NotAllowedError'); } })));
          input.oncancel = () => fail(new DOMException('The user aborted a request.', 'AbortError'));
          input.click();
        });
        stand.before = before;
        window.showOpenFilePicker = stand;
      })()`;
      const inPage = expression => link.call('executeCdp', { tabId, cdpMethod: 'Runtime.evaluate', cdpParams: { expression }, sessionId: world.session, world: 'page' }).catch(() => {});
      await inPage(asInput);
      try {
        await press(id);
        for (let round = 0; round < 25; round++) {
          const { events: seen } = await command('cdpEvents', { afterSequence: start.seq, limit: 20, methods: ['Page.fileChooserOpened'] });
          const opened = seen.at(-1)?.params;
          if (opened?.backendNodeId) {
            if (files.length > 1 && opened.mode === 'selectSingle') throw Object.assign(new Error(`${id} takes one file at a time`), { fromPage: true });
            return await cdp('DOM.setFileInputFiles', { files, backendNodeId: opened.backendNodeId });
          }
          await wait(60);
        }
      } finally {
        await cdp('Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => {});
        await inPage('window.showOpenFilePicker?.before && (window.showOpenFilePicker = window.showOpenFilePicker.before)');
      }
      return dropFiles(id, files, `clicking ${id} did not open a file chooser, and `);
    }
    const { objectId } = await rawEvaluate(world, `pageReader.resolve(${J(input)})`, { returnByValue: false });
    await cdp('DOM.setFileInputFiles', { files, objectId }, world.session);
  };

  const botCheck = async () => {
    const top = await hands('botCheck');
    if (!top) return null;
    let box = false;
    if (!top.passed) await openInner(await mainWorld()).catch(() => {});
    for (const world of worlds.values()) if (world.frame !== mainFrame) {
      await openClosedRoots(world).catch(() => {});
      box ||= !!(await rawEvaluate(world, 'pageHands.checkBoxShown()').catch(() => false));
    }
    return { ...top, box };
  };
  const arrival = async ({ at, what, inner }) => {
    const heard = [];
    let same = false;
    let blind = false;
    const ask = async world => heard.push(...(await rawEvaluate(world, `pageHands.tapsSince(${at - 3})`)));
    try {
      await ask(worlds.get(mainFrame));
      same = true;
    } catch {
      if (broken) throw broken;
    }
    for (const world of worlds.values()) if (world.frame !== mainFrame) await ask(world).catch(() => (blind = true));
    if (broken) throw broken;
    const born = await hands('birth');
    const requests = await hands('traffic', at).catch(() => []);
    const answer = { requests, url: born.url, title: born.title };
    if (what === 'drag') return { ...answer, arrived: !same || heard.includes('pointerdown') ? null : false };
    if (heard.some(each => each.toLowerCase() === what.toLowerCase())) return { ...answer, arrived: true };
    if (same && born.at < at) return { ...answer, arrived: blind && inner !== false ? null : requests.length ? null : false };
    if (born.at >= at && born.kind === 'navigate') return { ...answer, arrived: true, moved: true };
    return { ...answer, arrived: null };
  };
  const title = async () => {
    if (broken) return null;
    const { pending } = await link.call('loadState', { tabId }, { limit: 1500 }).catch(() => ({}));
    if (pending) return `still loading ${pending.url}`;
    const answer = await link.call('executeCdp', { tabId, cdpMethod: 'Runtime.evaluate', cdpParams: { expression: 'document.title || location.href', returnByValue: true } }, { limit: 1200 });
    return answer.result?.value;
  };
  const paperDoc = () => epoch + ':' + (worlds.get(mainFrame)?.context ?? '');
  const mutationsInFrames = async () => (await eachFrame('changes')).join(',');

  return {
    mend, arrival, title, doc: paperDoc, broken: () => broken, unblock: () => broken?.code === 'dialog' && (broken = null),
    sending: () => sending, pressed: () => pressed, keysSent: () => keysSent, startStep: () => ((sending = null), (pressed = 0), (keysSent = 0)), epoch,
    settleHome, wasEndless, paper, wake, rest, scrollBy, botCheck, mutationsInFrames, tabId, cdp, prepare, owns, alone: () => worlds.size < 2, run, url: () => run('location.href'), mutations: () => run('pageReader.mutations()'), settle: (...limits) => run(`pageReader.settle(${limits.join(', ')})`), hands, handsOn, force, eachFrame, eachOf, framesUnder, readPage, discover, learn, press, choose, hover, drag, slide, ready, pointOf, chord, type, paste, cursor, events, watchUser, stopWatching, userActions, screenshot, loaded, go, upload, forgetPointer: () => (pointer = null), dropAim, script, holdPrint, toPdf, back, warnedLeaving, pending, hearFrame, heard, listened, revive, reload, object, useFingers: on => (fingers = on), isPaper, shrunk: () => shrunk, stepOff, pressSpot, rollPaper };
}
