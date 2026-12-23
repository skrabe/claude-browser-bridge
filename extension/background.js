// Claude Browser Bridge — extension service worker (v0.3.0).
// A generic CDP proxy + tab manager. The native host sends {id, method, params};
// we execute via chrome.debugger / chrome.tabs and reply {id, result|error}.
// chrome.debugger events are buffered per-tab (console/network) and streamed as onCDPEvent.

const HOST = 'com.claude.browserbridge';
const VERSION = chrome.runtime.getManifest?.().version ?? 'dev'; // one source of truth: the manifest
const CODE = '1.0.0';
let port = null;

// Downloads are browser-wide (not tab-scoped): buffer them so the agent can wait for one and get
// its absolute path to Read in Claude Code.
const downloads = new Map(); // id -> { id, url, filename, state, ts }
try {
  chrome.downloads.onCreated.addListener((d) => { if (downloads.size > 200) downloads.delete(downloads.keys().next().value); downloads.set(d.id, { id: d.id, url: d.url, filename: d.filename || '', state: d.state || 'in_progress', ts: Date.now() }); });
  chrome.downloads.onChanged.addListener((delta) => {
    const e = downloads.get(delta.id) || { id: delta.id, url: '', filename: '', ts: Date.now() };
    if (delta.filename) e.filename = delta.filename.current;
    if (delta.state) { e.state = delta.state.current; e.ts = Date.now(); }
    downloads.set(delta.id, e);
  });
} catch {}

// Secure credential entry: pending requests keyed by a token handed to the popup window. The
// user's secret values live only inside the popup → this worker → the page fill; they are never
// logged, returned to the host/MCP, or exposed to the model.
const pendingCredentials = new Map(); // token -> { spec, tabId, origin, fields, submit, finish }

// per controlled tab: refs: Map<ref, {backendNodeId, sessionId}>, seq, console, network,
// frames: Map<sessionId, {parentSession, ownerBackendNodeId, url}> for cross-origin (OOPIF) frames.
const state = new Map();
function st(tabId) {
  let s = state.get(tabId);
  if (!s) { s = { refs: new Map(), seq: 0, console: [], network: new Map(), frames: new Map() }; state.set(tabId, s); }
  return s;
}
// Which tabs the agent opened.
//
// storage.session was the obvious home, but it is also cleared by an extension *reload*, which
// orphans every agent tab open at that moment. storage.local survives a reload — the catch being
// that Chrome reuses tab ids across browser restarts, so a stale record could name one of the
// user's tabs. Two independent fences make that safe, and a stale id would have to beat both:
//
//   1. A watermark that only a browser start moves. onStartup fires on browser start but NOT on an
//      extension reload, which is exactly the distinction we need; records older than it are ignored
//      (and pruned outright).
//   2. A TTL, so even if onStartup never fires on some build, a record cannot stay dangerous
//      indefinitely.
const AGENT_TABS_KEY = 'cbb.agentTabs';
const RUN_MARK_KEY = 'cbb.browserRunStartedAt';
const AGENT_TAB_TTL_MS = 24 * 60 * 60 * 1000;

let runMark = null;
async function browserRunMark() {
  if (runMark != null) return runMark;
  try {
    const v = (await chrome.storage.local.get(RUN_MARK_KEY))[RUN_MARK_KEY];
    if (runMark != null) return runMark;
    if (typeof v === 'number') return (runMark = v);
    runMark = Date.now(); // first run ever — start the fence here
    await chrome.storage.local.set({ [RUN_MARK_KEY]: runMark });
    return runMark;
  } catch { return (runMark = Date.now()); }
}
// A new browser run: every id from the previous one is now meaningless and possibly reassigned.
async function startBrowserRun() {
  runMark = Date.now();
  for (const [id, agent] of agents) if (!agent.here) agents.delete(id);
  try { await chrome.storage.local.set({ [RUN_MARK_KEY]: runMark, [AGENT_TABS_KEY]: [] }); } catch {}
}
async function readAgentTabs() {
  try {
    const mark = await browserRunMark();
    const floor = Math.max(mark, Date.now() - AGENT_TAB_TTL_MS);
    const cur = (await chrome.storage.local.get(AGENT_TABS_KEY))[AGENT_TABS_KEY] || [];
    return cur.filter((r) => r && typeof r.id === 'number' && (r.at || 0) >= floor);
  } catch { return []; }
}
const PRINT_GUARD = `(() => {
  if (document.readyState === 'complete' || !/^(https?|file|blob|data):/.test(location.protocol)) return;
  const own = Object.getOwnPropertyDescriptor(window, 'print');
  const held = window.print = function print() { dispatchEvent(new Event('beforeprint')); dispatchEvent(new Event('afterprint')); };
  const free = () => { if (window.print === held) try { delete window.print; if (own) Object.defineProperty(window, 'print', own); } catch {} };
  addEventListener('load', () => setTimeout(free, 2500), { once: true });
  setTimeout(free, 15000);
})()`;
const SAVE_STAND = `(() => {
  const own = window.showSaveFilePicker;
  if (typeof own !== 'function' || !navigator.storage?.getDirectory) return;
  const hand = async file => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  };
  const stand = async function showSaveFilePicker(options = {}) {
    const kind = Object.values(options.types?.[0]?.accept || {}).flat()[0] || '';
    const name = String(options.suggestedName || 'untitled' + kind).replace(/[\\\\/:*?"<>|]+/g, '_');
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('saved-' + Date.now(), { create: true });
    const handle = await folder.getFileHandle(name, { create: true });
    const open = handle.createWritable.bind(handle);
    handle.createWritable = async (given) => {
      const inner = await open(given);
      const stream = new WritableStream({
        write: (part) => inner.write(part),
        close: async () => { await inner.close(); await hand(await handle.getFile()); },
        abort: (reason) => inner.abort(reason),
      });
      const send = async (part) => {
        const writer = stream.getWriter();
        try { await writer.write(part); } finally { writer.releaseLock(); }
      };
      Object.setPrototypeOf(stream, FileSystemWritableFileStream.prototype);
      Object.defineProperties(stream, {
        write: { value: send },
        seek: { value: (position) => send({ type: 'seek', position }) },
        truncate: { value: (size) => send({ type: 'truncate', size }) },
      });
      return stream;
    };
    return handle;
  };
  window.showSaveFilePicker = stand;
})()`;
function saveHere(tabId) {
  const s = st(tabId);
  if (s.savesHere || !s.attached) return;
  s.savesHere = true;
  return rawCmd({ tabId }, 'Page.addScriptToEvaluateOnNewDocument', { source: SAVE_STAND, runImmediately: true }).catch(() => { s.savesHere = false; });
}
async function markAgentTab(tabId) {
  st(tabId).createdByAgent = true;
  saveHere(tabId);
  try {
    const cur = await readAgentTabs();
    if (!cur.some((r) => r.id === tabId)) {
      await chrome.storage.local.set({ [AGENT_TABS_KEY]: [...cur, { id: tabId, at: Date.now() }] });
    }
  } catch {}
}
async function isAgentTab(tabId) {
  if (state.get(tabId)?.createdByAgent) return true;
  return (await readAgentTabs()).some((r) => r.id === tabId);
}
async function forgetAgentTab(tabId) {
  // Both halves, or "forgetting" a tab leaves the in-memory flag asserting ownership that storage
  // no longer backs. Today every caller also drops the tab's state, which hides that; a future one
  // might not.
  const s = state.get(tabId); if (s) s.createdByAgent = false;
  try {
    const cur = await readAgentTabs();
    if (cur.some((r) => r.id === tabId)) await chrome.storage.local.set({ [AGENT_TABS_KEY]: cur.filter((r) => r.id !== tabId) });
  } catch {}
}
// Don't let the set grow stale as the user closes tabs themselves.
try { chrome.tabs.onRemoved.addListener((tabId) => { forgetAgentTab(tabId); state.delete(tabId); }); } catch {}
// A tab a page opens because of the agent (a target=_blank link it clicked, a window.open its
// script ran) is the agent's to close as well. The evidence is the browser's own: the controlled
// tab reports Page.windowOpen / a new-tab navigation request, and a tab appears with that URL
// within a few seconds. chrome.tabs' openerTabId cannot be used: Brave sets it to whichever tab is
// active, which for a background agent tab is one of the user's. Only opens while the agent was
// acting on that tab count, so a user's ctrl-click in a claimed tab later stays theirs.
const ADOPT_WINDOW_MS = 4000;
const pendingOpens = []; // { url, ts } announced by controlled tabs
const recentTabs = [];   // { id, url, ts } created, not yet matched
const sameOpenUrl = (a, b) => !a || !b || a === b || a === 'about:blank' || b === 'about:blank';
const prune = (list) => { const floor = Date.now() - ADOPT_WINDOW_MS; while (list.length && list[0].ts < floor) list.shift(); };
function noteAgentOpen(url) {
  prune(recentTabs);
  const hit = recentTabs.findIndex((t) => sameOpenUrl(t.url, url));
  if (hit >= 0) { attach(recentTabs[hit].id).catch(() => {}); markAgentTab(recentTabs[hit].id); recentTabs.splice(hit, 1); return; }
  prune(pendingOpens); pendingOpens.push({ url, ts: Date.now() });
}
async function adoptOpenedTab(tab) {
  if (tab?.id == null) return false;
  const url = tab.pendingUrl || tab.url || '';
  prune(pendingOpens);
  const hit = pendingOpens.findIndex((o) => sameOpenUrl(o.url, url));
  if (hit >= 0) { pendingOpens.splice(hit, 1); attach(tab.id).catch(() => {}); await markAgentTab(tab.id); return true; }
  prune(recentTabs); recentTabs.push({ id: tab.id, url, ts: Date.now() });
  return false;
}
try { chrome.tabs.onCreated.addListener((tab) => { adoptOpenedTab(tab); }); } catch {}

// Route a CDP command to a tab (number) or a specific frame session ({tabId, sessionId}). Chrome 125+
// flat sessions: sendCommand takes {tabId, sessionId} to address an out-of-process child frame.
const dbgOf = (tabId, sessionId) => (sessionId ? { tabId, sessionId } : tabId);
// Pages the agent must never drive/see — browser UI and extension pages (incl. our credential popup).
const PRIVILEGED_URL = /^(chrome|chrome-extension|devtools|edge|brave|about|view-source):/i;

// A named allowlist rather than an open passthrough, so a typo'd method name fails with the list of
// real ones instead of an opaque "not a function" from deep inside the extension API.
const MANAGE_ALLOWED = {
  tabs: new Set(['query', 'get', 'update', 'move', 'group', 'ungroup', 'remove', 'discard', 'reload']),
  windows: new Set(['get', 'getAll', 'getCurrent', 'getLastFocused', 'create', 'update', 'remove']),
  tabGroups: new Set(['query', 'get', 'update', 'move']),
  bookmarks: new Set(['search', 'get', 'getTree', 'getSubTree', 'getChildren', 'getRecent', 'create', 'move', 'update', 'remove', 'removeTree']),
};
const MANAGE_MUTATING = new Set([
  'tabs.update', 'tabs.move', 'tabs.group', 'tabs.ungroup', 'tabs.remove', 'tabs.discard',
  'windows.create', 'windows.update', 'windows.remove',
  'tabGroups.update', 'tabGroups.move',
  'bookmarks.create', 'bookmarks.move', 'bookmarks.update', 'bookmarks.remove', 'bookmarks.removeTree',
]);
const auditTrail = [];
// What the browser looked like immediately before a mutation — enough to describe the change in
// words and to reverse it, without dragging the whole bookmark tree into memory every time.
async function layoutSnapshot(ns) {
  try {
    if (ns === 'bookmarks') return { bookmarks: await chrome.bookmarks.getRecent(25).catch(() => []) };
    const tabs = (await chrome.tabs.query({})).map((t) => ({ id: t.id, index: t.index, windowId: t.windowId, groupId: t.groupId, pinned: t.pinned, url: t.url }));
    const groups = await chrome.tabGroups.query({}).catch(() => []);
    const windows = (await chrome.windows.getAll({})).map((w) => ({ id: w.id, focused: w.focused, state: w.state, left: w.left, top: w.top, width: w.width, height: w.height }));
    return { tabs, groups, windows };
  } catch { return null; }
}

importScripts('keeper.js');

let letGo = null;
let retry = 150;
function connect() {
  if (port) return; // one native-messaging connection only — never spawn a second host
  try { port = chrome.runtime.connectNative(HOST); }
  catch { port = null; setTimeout(connect, 1000); return; }
  const mine = port;
  const pieces = new Map();
  mine.onMessage.addListener(message => {
    clearTimeout(letGo);
    letGo = null;
    retry = 150;
    if (message?.piece === undefined) return onMessage(message, mine);
    const parts = pieces.get(message.key) || [];
    parts[message.piece] = message.text;
    pieces.set(message.key, parts);
    if (message.piece < message.of - 1) return;
    pieces.delete(message.key);
    onMessage(JSON.parse(parts.join('')), mine);
  });
  mine.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    port = null;
    letGo ??= setTimeout(() => {
      letGo = null;
      for (const tabId of [...state.keys()]) detach(tabId).catch(() => {});
    }, 45_000);
    setTimeout(connect, retry);
    retry = Math.min(retry * 2, 10_000);
  });
}
connect();

// Self-heal: MV3 service workers go dormant, so a failed/dropped native-messaging port can get
// stuck. Reconnect on startup/install and via a periodic alarm that wakes the worker.
// onStartup means a new browser run, so it also retires the previous run's agent-tab records —
// their ids may already have been handed to tabs the user opened. An extension reload deliberately
// does NOT come through here, which is what lets those records survive one.
try { chrome.runtime.onStartup.addListener(() => { startBrowserRun(); connect(); }); } catch {}
try { chrome.runtime.onInstalled.addListener(() => connect()); } catch {}
try {
  chrome.alarms.clear('cbb-reconnect');
  for (let turn = 0; turn < 8; turn++) chrome.alarms.create('cbb-reconnect-' + turn, { when: Date.now() + (turn + 1) * 3750, periodInMinutes: 0.5 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name.startsWith('cbb-reconnect') && !port) connect(); });
} catch {}

function reply(id, result, error, to) {
  if (port !== to || id === undefined) return;
  to.postMessage(error ? { id, error: String(error && error.message || error) } : { id, result });
}
async function onMessage(m, from) {
  if (m && m.keepalive !== undefined) return; // host heartbeat — just keeps this worker alive
  const { id, method, params } = m || {};
  try {
    await keeperReady;
    if (keeper[method]) return reply(id, await keeper[method](params || {}), null, from);
    if (params?.agent) {
      const agent = agentOf(params.agent);
      if (params.tabId != null) {
        checkOwner(params.tabId, params.agent);
        if (method === 'executeCdp' && troubles.has(params.tabId) && agent.tabs.has(params.tabId)) throw troubleError(params.tabId);
      }
    }
    reply(id, await handle(method, params || {}), null, from);
  } catch (e) { reply(id, undefined, troubleError(params?.tabId) || (params?.agent ? e : String(e?.message || e).replace(/^#\w+# /, '')), from); }
}

// ---- low-level CDP ----
// target: a tabId (number) → {tabId}, or a debuggee object {tabId, sessionId} for a child frame.
// While a JS dialog (alert/confirm/prompt) is up, the renderer answers neither input nor script
// until someone closes it: a click whose handler calls alert() would wait on its mouseReleased for
// as long as the dialog stays open. Those commands fail fast instead, and any already in flight are
// released the moment Page.javascriptDialogOpening arrives, carrying the dialog so the action can
// report it.
const DIALOG_BLOCKED = /^(Input\.|Runtime\.(evaluate|callFunctionOn|awaitPromise)$)/;
// What still works, or is the remedy, while a dialog is up: answering it, tab and window
// bookkeeping, and reads of what was already captured.
const DIALOG_SAFE = new Set(['handleDialog', 'getDialog', 'getInfo', 'getUserTabs', 'closeAgentTab', 'createTab', 'claimTab', 'activateTab', 'readConsole', 'readNetwork', 'cdpEvents', 'listDownloads', 'waitDownload', 'saveUrl', 'begunDownloads', 'listFrames', 'developerLog', 'developerRequest', 'peekTab', 'reloadExtension']);
const LEAVES_PAGE = /^Page\.(navigate|reload|navigateToHistoryEntry|close)$/;
function dialogError(d) {
  const msg = String(d?.message ?? '').replace(/\s+/g, ' ').replace(/"/g, "'").slice(0, 160);
  if (d?.type === 'beforeunload') {
    const leave = new Error('#dialog# the browser asks whether to leave this page, because changes on it may not be saved (accept leaves and loses them, not accepting stays). A dialog is open and blocks it until answered');
    leave.dialogOpen = d;
    return leave;
  }
  const e = new Error(`#dialog# a JS ${d?.type || 'dialog'} is open on the page${msg ? ` ("${msg}")` : ''} and blocks it until answered — `
    + 'dialog_handle {accept:true|false} (in a script: (await page.getJsDialog()).accept() / .dismiss())');
  e.dialogOpen = d;
  return e;
}
const BLOCKED_FRAME = /about:blank#blocked/;
const emptyBlockedFrames = (tabId) => chrome.scripting.executeScript({
  target: { tabId, allFrames: true },
  injectImmediately: true,
  func: async () => {
    const roots = [document];
    for (const root of roots) for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) roots.push(element.shadowRoot);
      if (!element.matches('iframe[src]')) continue;
      let kind = '';
      try { kind = new URL(element.getAttribute('src'), document.baseURI).protocol; } catch {}
      if (!/^(https?|about|blob|data|javascript|chrome-extension):$/.test(kind)) element.src = 'about:blank';
    }
    await new Promise((done) => setTimeout(done, 150));
  },
}).catch(() => {});
function rawCmd(dbg, method, params = {}) {
  if (dbg.tabId != null && LEAVES_PAGE.test(method)) st(dbg.tabId).leavingTs = Date.now();
  const all = dbg.tabId != null ? state.get(dbg.tabId) : null;
  const s = all && DIALOG_BLOCKED.test(method) ? all : null;
  if (s?.dialog) return Promise.reject(dialogError(s.dialog));
  if (all) {
    if (/^Page\.(navigate|reload|navigateToHistoryEntry)$/.test(method) && !dbg.sessionId) all.ours = Date.now();
    if (/^(mousePressed|mouseReleased|keyDown|rawKeyDown)$/.test(params.type || '')) {
      all.pressedAt = Date.now();
      const [, agent] = ownerOf(dbg.tabId);
      if (agent && !agent.worked.has(dbg.tabId)) { agent.worked.add(dbg.tabId); saveAgents(); }
    }
  }
  const sent = new Promise((res, rej) => {
    const flying = all ? (all.flying ||= new Set()) : null;
    const fail = trouble => { flying?.delete(fail); rej(coded(trouble?.code || 'detached', trouble?.text || 'the debugger was detached')); };
    flying?.add(fail);
    const send = again => chrome.debugger.sendCommand(dbg, method, params, (result) => {
      const problem = chrome.runtime.lastError?.message;
      if (BLOCKED_FRAME.test(problem) && !again && dbg.tabId != null) return void emptyBlockedFrames(dbg.tabId).then(() => send(true));
      flying?.delete(fail);
      if (!problem) return res(result);
      if (/not attached|Detached while/i.test(problem)) { if (all) all.attached = false; return rej(coded('detached', problem)); }
      rej(new Error(problem));
    });
    send(false);
  });
  if (!s) return sent;
  return new Promise((res, rej) => {
    const waiter = (d) => rej(dialogError(d));
    (s.dialogWaiters || (s.dialogWaiters = new Set())).add(waiter);
    sent.then(res, rej).finally(() => s.dialogWaiters.delete(waiter));
  });
}

// A world dies with its document. Its id is cached per (session, frame) and re-created on demand;
// a stale id is detected from the error and retried once.
const WORLD = 'cbb';
const worldKey = (dbg) => (dbg.sessionId || 'main');
async function worldFor(dbg) {
  const s = st(dbg.tabId);
  if (!s.worlds) s.worlds = new Map();
  const key = worldKey(dbg);
  const hit = s.worlds.get(key);
  if (hit) return hit;
  const pending = (async () => {
    const frameId = (await rawCmd(dbg, 'Page.getFrameTree'))?.frameTree?.frame?.id;
    if (!frameId) throw new Error('no frame to evaluate in');
    const { executionContextId } = await rawCmd(dbg, 'Page.createIsolatedWorld', { frameId, worldName: WORLD, grantUniveralAccess: false });
    return executionContextId;
  })();
  s.worlds.set(key, pending);
  try { return await pending; } catch (e) { s.worlds.delete(key); throw e; }
}
// Only errors meaning the call never ran. "Execution context was destroyed" means it started and the
// page navigated mid-await; re-running that could repeat a side effect (a second form submit).
const STALE_CONTEXT = /Cannot find context|Cannot find default execution context|uniqueContextId not found/i;
// Runtime methods that need a context (evaluate) or a node handle tied to one (resolveNode).
// callFunctionOn carries its objectId's context, so it needs nothing as long as the object came
// from our world — which resolveNode below guarantees.
async function inWorld(dbg, method, params, attempt = 0) {
  const ctx = await worldFor(dbg);
  const p = method === 'DOM.resolveNode' ? { ...params, executionContextId: ctx } : { ...params, contextId: ctx };
  try { return await rawCmd(dbg, method, p); }
  catch (e) {
    if (attempt === 0 && STALE_CONTEXT.test(String(e && e.message))) { st(dbg.tabId).worlds?.delete(worldKey(dbg)); return inWorld(dbg, method, params, 1); }
    throw e;
  }
}
// The page's own main world, for the few things that must talk to page-defined JS (WebMCP's
// document.modelContext, a caller's explicit `cdp` Runtime.evaluate with world:"page").
//
// A context-less Runtime.evaluate is not the main world once any isolated world exists in the
// frame (ours, or a content-script extension's), and nothing outside the Runtime domain reports
// the main world's id. So this one path switches Runtime on for the few milliseconds it takes to
// read the default context, then off again — unless console capture already has it on. Only
// these opt-in calls pay that; every ordinary evaluation stays in the isolated world.
async function mainWorldId(dbg) {
  const s = st(dbg.tabId);
  const key = 'main:' + worldKey(dbg);
  if (!s.worlds) s.worlds = new Map();
  const hit = s.worlds.get(key);
  if (hit) return hit;
  const wasOn = !!s.consoleOn;
  const frameId = (await rawCmd(dbg, 'Page.getFrameTree'))?.frameTree?.frame?.id;
  // Contexts are tracked from Runtime events (see the event handler), so this works whether the
  // events arrive now (Runtime was off) or arrived earlier (console capture already on).
  if (!wasOn) await rawCmd(dbg, 'Runtime.enable');
  try {
    const ctxs = s.contexts?.get(dbg.sessionId || 'main') || new Map();
    const hit = [...ctxs.values()].find((c) => c.auxData?.isDefault && (!frameId || c.auxData?.frameId === frameId));
    const id = hit ? hit.id : null;
    if (id == null) throw new Error('could not find the page\'s main JS world');
    s.worlds.set(key, id);
    return id;
  } finally {
    if (!wasOn) await rawCmd(dbg, 'Runtime.disable').catch(() => {});
  }
}
async function pageWorldEval(dbg, params, attempt = 0) {
  const { contextId, uniqueContextId, ...rest } = params || {};
  const ctx = await mainWorldId(dbg);
  try { return await rawCmd(dbg, 'Runtime.evaluate', { ...rest, contextId: ctx }); }
  catch (e) {
    if (attempt === 0 && STALE_CONTEXT.test(String(e && e.message))) { st(dbg.tabId).worlds?.delete('main:' + worldKey(dbg)); return pageWorldEval(dbg, params, 1); }
    throw e;
  }
}
function cmd(target, method, params = {}) {
  const dbg = typeof target === 'number' ? { tabId: target } : target;
  // An explicit context (the `cdp` escape hatch) is honored as given.
  if (method === 'Runtime.evaluate' && params.contextId == null && params.uniqueContextId == null) return inWorld(dbg, method, params);
  if (method === 'DOM.resolveNode' && params.executionContextId == null) return inWorld(dbg, method, params);
  return rawCmd(dbg, method, params);
}
function attach(tabId) {
  const s = st(tabId);
  if (s.attached) return Promise.resolve();
  if (s.attaching) return s.attaching; // dedupe concurrent attaches (parallel tool calls on a cold tab)
  s.attaching = new Promise((res, rej) => {
    chrome.debugger.attach({ tabId }, '1.3', async () => {
      s.attaching = null;
      if (chrome.runtime.lastError) {
        // a racing attach already won — treat as attached, not an error
        if (s.attached || /already attached/i.test(chrome.runtime.lastError.message)) { s.attached = true; return res(); }
        const refused = chrome.runtime.lastError.message;
        if (BLOCKED_FRAME.test(refused) && !s.emptied) {
          s.emptied = true;
          await emptyBlockedFrames(tabId);
          return attach(tabId).then(res, rej).finally(() => { s.emptied = false; });
        }
        return rej(new Error(refused));
      }
      s.attached = true;
      if (ownerOf(tabId)[0]) chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
      rawCmd({ tabId }, 'Page.enable').catch(() => {});
      rawCmd({ tabId }, 'Page.addScriptToEvaluateOnNewDocument', { source: PRINT_GUARD, runImmediately: true }).catch(() => {});
      s.savesHere = false;
      isAgentTab(tabId).then((own) => own && saveHere(tabId)).catch(() => {});
      rawCmd({ tabId }, 'Page.getFrameTree').then((r) => { s.topFrameId = r?.frameTree?.frame?.id; s.empty = /^(about:blank)?$/.test(r?.frameTree?.frame?.url ?? '-'); }).catch(() => {});
      try {
        for (const d of ['Page', 'DOM', 'Accessibility', 'Network', 'Log']) {
          await cmd(tabId, d + '.enable').catch(() => {});
        }
        if (s.consoleOn) await rawCmd({ tabId }, 'Runtime.enable').catch(() => {});
        // Reach into cross-origin (out-of-process) iframes. Chrome 125+ flat sessions; older Chrome
        // just no-ops here and we stay main-frame-only.
        await cmd(tabId, 'Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe', exclude: false }] }).catch(() => {});
        // Let a backgrounded tab behave as focused + stay lifecycle-active, so SPAs that gate
        // rendering on focus/visibility (e.g. the Cloudflare dashboard) load without us stealing the
        // user's foreground. Work on the tab in the background instead of activating it.
        await cmd(tabId, 'Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
        await cmd(tabId, 'Page.setWebLifecycleState', { state: 'active' }).catch(() => {});
      } catch {}
      res();
    });
  });
  return s.attaching;
}
function detach(tabId) {
  return new Promise((res) => {
    if (!state.get(tabId)?.attached) { state.delete(tabId); return res(); }
    chrome.debugger.detach({ tabId }, () => { state.delete(tabId); res(); });
  });
}
async function need(tabId) {
  if (!state.get(tabId)?.attached) await attach(tabId);
}

// Installed before the document loads (Page.addScriptToEvaluateOnNewDocument), so a reload during
// a trace still captures the metrics of that load. Buffered observers give the entries that fired
// before the observer existed. INP is the worst interaction latency seen, which is the definition.
const PERF_COLLECTOR = `(() => {
  const P = window.__cbbPerf = { lcp: null, cls: 0, inp: null, fcp: null, longTasks: [], interactions: 0 };
  const obs = (type, fn, extra) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true, ...(extra || {}) }); } catch {} };
  obs('largest-contentful-paint', (e) => { P.lcp = { ms: e.startTime, size: e.size, url: e.url || null, element: e.element ? (e.element.tagName + (e.element.id ? '#' + e.element.id : '')) : null }; });
  obs('layout-shift', (e) => { if (!e.hadRecentInput) P.cls += e.value; });
  obs('paint', (e) => { if (e.name === 'first-contentful-paint') P.fcp = e.startTime; });
  obs('longtask', (e) => { if (P.longTasks.length < 50) P.longTasks.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); });
  obs('event', (e) => { if (e.interactionId) { P.interactions++; if (!P.inp || e.duration > P.inp.ms) P.inp = { ms: e.duration, type: e.name, target: e.target ? (e.target.tagName + (e.target.id ? '#' + e.target.id : '')) : null }; } }, { durationThreshold: 16 });
})();`;

const TRACE_CATEGORIES = ['-*', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
  'toplevel', 'blink.console', 'blink.user_timing', 'latencyInfo', 'disabled-by-default-devtools.timeline.stack', 'disabled-by-default-v8.cpu_profiler',
  'loading', 'v8.execute', 'disabled-by-default-lighthouse'];

// ---- ref resolution ----
function refNode(tabId, ref) {
  const n = st(tabId).refs.get(ref);
  // A CSS selector passed as a ref is a natural slip (the agent just used it as `selector`); say so
  // rather than send it off to re-read the page.
  if (n == null && /^[#.\[]|[\s>:=]/.test(String(ref))) throw new Error(`"${ref}" looks like a CSS selector, not a ref — pass it as selector:${JSON.stringify(String(ref))}`);
  if (n == null) throw new Error(`unknown ref "${ref}" — take a fresh read_page/dom_query`);
  return n; // { backendNodeId, sessionId }
}
async function objectFor(dbg, backendNodeId) {
  if (typeof dbg === 'number') dbg = { tabId: dbg };
  const { object } = await cmd(dbg, 'DOM.resolveNode', { backendNodeId });
  return object.objectId;
}
// Accumulated top-left offset of a frame chain, in top-level viewport CSS px. In a real
// (non-headless) browser DOM.getBoxModel returns FRAME-LOCAL coords, so an OOPIF element's viewport
// position = its local box + each ancestor <iframe> owner's content-box origin, walked to the top.
async function frameOffset(tabId, sessionId) {
  let ox = 0, oy = 0, sid = sessionId; const s = st(tabId); const guard = new Set();
  while (sid && !guard.has(sid)) {
    guard.add(sid);
    const fr = s.frames.get(sid);
    if (!fr || fr.ownerBackendNodeId == null || !fr.parentSession) break;
    try { const { model } = await cmd(fr.parentSession, 'DOM.getBoxModel', { backendNodeId: fr.ownerBackendNodeId }); ox += model.content[0]; oy += model.content[1]; }
    catch { break; }
    sid = fr.parentSession.sessionId; // undefined at the main frame → stop
  }
  return { ox, oy };
}
// Axis-aligned box of a node in top-level viewport CSS px (translated through any OOPIF chain).
// Does NOT scroll — callers that need the element on screen scroll it themselves first, so this
// stays safe to fan out over every element on the page.
async function nodeBox(tabId, backendNodeId, sessionId, which = 'content') {
  const dbg = dbgOf(tabId, sessionId);
  let model;
  try { ({ model } = await cmd(dbg, 'DOM.getBoxModel', { backendNodeId })); } catch { return null; }
  const q = model[which] || model.content;
  if (!q) return null;
  const { ox, oy } = sessionId ? await frameOffset(tabId, sessionId) : { ox: 0, oy: 0 };
  const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
  const x = Math.min(...xs) + ox, y = Math.min(...ys) + oy;
  return { x, y, width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}
// Box + scroll offset read in ONE evaluation, so the pair is always internally consistent even
// while a smooth scroll is still settling. Returns viewport-space and document-space rects.
// Cross-origin frames fall back to the CDP path, which is the only thing that can reach them.
const MEASURE_FN = `function(){
  const r=this.getBoundingClientRect();
  const sx=window.scrollX||0, sy=window.scrollY||0;
  return { viewport:{x:r.left,y:r.top}, page:{x:r.left+sx,y:r.top+sy},
           width:r.width, height:r.height, scroll:{x:Math.round(sx),y:Math.round(sy)} };
}`;
async function measureNode(tabId, backendNodeId, sessionId) {
  if (!sessionId) {
    try {
      const objectId = await objectFor(tabId, backendNodeId);
      const r = await cmd(tabId, 'Runtime.callFunctionOn', { objectId, functionDeclaration: MEASURE_FN, returnByValue: true });
      const v = r.result?.value;
      if (v && v.width > 0 && v.height > 0) return v;
      if (v) return v; // zero-sized is a real answer; the caller decides what to do with it
    } catch { /* fall through to the CDP path */ }
  }
  const box = await nodeBox(tabId, backendNodeId, sessionId, 'border');
  if (!box) return null;
  const { scroll } = await pageGeometry(tabId);
  return { viewport: { x: box.x, y: box.y }, page: { x: box.x + scroll.x, y: box.y + scroll.y }, width: box.width, height: box.height, scroll };
}
// Center of a ref in top-level viewport coords (translates through any OOPIF chain).
async function absCenter(tabId, backendNodeId, sessionId) {
  await cmd(dbgOf(tabId, sessionId), 'DOM.scrollIntoViewIfNeeded', { backendNodeId }).catch(() => {});
  const b = await nodeBox(tabId, backendNodeId, sessionId, 'content');
  if (!b) throw new Error('element has no layout box (display:none or detached) — take a fresh read_page');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

// Fill user-entered secrets into the page by selector (top document). Values arrive only here from
// the popup; never logged or returned. Returns a status code (browserAuth-style).
async function fillCredentials(pend, values) {
  const { tabId, origin, fields, submit } = pend;
  let curOrigin = ''; try { curOrigin = new URL((await chrome.tabs.get(tabId)).url).origin; } catch {}
  if (origin && curOrigin && origin !== curOrigin) return 'origin_changed';
  await need(tabId);
  const { root } = await cmd(tabId, 'DOM.getDocument', { depth: 0 });
  for (const f of fields) {
    if (values[f.id] == null) continue;
    let nodeId;
    try { nodeId = (await cmd(tabId, 'DOM.querySelector', { nodeId: root.nodeId, selector: f.selector })).nodeId; } catch { return 'locator_invalid'; }
    if (!nodeId) return 'locator_invalid';
    const { node } = await cmd(tabId, 'DOM.describeNode', { nodeId });
    const { object } = await cmd(tabId, 'DOM.resolveNode', { nodeId });
    // Typed, like a password manager's autofill would land: trusted keystrokes, not a value poke.
    await fillField(tabId, tabId, object.objectId, node.backendNodeId, undefined, String(values[f.id]), { fast: true });
  }
  if (submit && submit.selector) {
    let snid;
    try { snid = (await cmd(tabId, 'DOM.querySelector', { nodeId: root.nodeId, selector: submit.selector })).nodeId; } catch { return 'submission_failed'; }
    if (!snid) return 'submission_failed';
    const { object } = await cmd(tabId, 'DOM.resolveNode', { nodeId: snid });
    const fn = submit.action === 'enter'
      ? 'function(){this.focus();const f=this.form;if(f){f.requestSubmit?f.requestSubmit():f.submit();}else{this.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",keyCode:13,bubbles:true}));}}'
      : 'function(){this.click();}';
    await cmd(tabId, 'Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: fn });
  }
  return 'submitted';
}

// ---- human-shaped input ----
//
// CDP input is trusted (isTrusted:true), but its SHAPE is not human: a click with no pointer
// movement before it, a press and release in the same millisecond, text that appears without a
// single keystroke. Behavioral scoring (Turnstile, reCAPTCHA v3, DataDome, HUMAN) reads exactly
// those shapes. So the pointer travels a curved path from where it last was, eases in and out,
// and lands with a short dwell; keys go down and up with a typing rhythm.
const rnd = (a, b) => a + Math.random() * (b - a);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Points along a cubic Bezier from a to b, bowed off the straight line, with ease-in-out spacing.
// Step count grows with distance (Fitts-like), so a long sweep is not a single teleport.
function pointerPath(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  if (dist < 2) return [b];
  const steps = Math.max(6, Math.min(40, Math.round(dist / 14)));
  const nx = -dy / dist, ny = dx / dist;
  const bow = rnd(-0.25, 0.25) * Math.min(dist, 400);
  const c1 = { x: a.x + dx * rnd(0.2, 0.4) + nx * bow, y: a.y + dy * rnd(0.2, 0.4) + ny * bow };
  const c2 = { x: a.x + dx * rnd(0.6, 0.8) + nx * bow * 0.5, y: a.y + dy * rnd(0.6, 0.8) + ny * bow * 0.5 };
  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const u = i / steps, t = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const m = 1 - t;
    pts.push({
      x: m * m * m * a.x + 3 * m * m * t * c1.x + 3 * m * t * t * c2.x + t * t * t * b.x,
      y: m * m * m * a.y + 3 * m * m * t * c1.y + 3 * m * t * t * c2.y + t * t * t * b.y,
    });
  }
  pts[pts.length - 1] = { x: b.x, y: b.y };
  return pts;
}
// Glide the pointer to (x,y) from wherever this tab last left it. `buttons` keeps a held button
// down for drags. The last position is remembered per tab so consecutive actions chain naturally.
async function moveTo(tabId, x, y, opts = {}) {
  const s = st(tabId);
  const from = s.pointer || { x: Math.max(0, x - rnd(80, 260)), y: Math.max(0, y - rnd(40, 160)) };
  // The renderer acknowledges a mouse move only when it next produces a frame, and a background tab
  // produces about one a second. Waiting for each acknowledgement turned a short glide into a
  // ten-second click there. Send the moves on the human cadence without waiting; commands stay in
  // order, and only the last one is awaited.
  const sent = [];
  for (const pt of pointerPath(from, { x, y })) {
    const m = cmd(tabId, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y, ...(opts.buttons ? { button: 'left', buttons: opts.buttons } : {}) });
    m.catch(() => {}); // handled now so an early failure is not an unhandled rejection; the last is awaited below
    sent.push(m);
    await pause(rnd(6, 16));
  }
  // Commands to one target are answered in order, so the last answer means every move landed, and a
  // detach or closed tab surfaces here.
  await sent[sent.length - 1];
  s.pointer = { x, y };
}
// A click that opens a JS dialog has done its job; what remains of it (the release, a second click)
// cannot reach a page the dialog is holding. Returns the dialog so the caller can report it.
async function humanClick(tabId, x, y, opts = {}) {
  const pending = state.get(tabId)?.dialog;
  if (pending) throw dialogError(pending); // already open before this click: not something it opened
  try { await pressAt(tabId, x, y, opts); return null; }
  catch (e) { if (e.dialogOpen) return e.dialogOpen; throw e; }
}
async function pressAt(tabId, x, y, { button = 'left', double = false, modifiers = 0 } = {}) {
  await moveTo(tabId, x, y);
  await pause(rnd(40, 110));
  for (const clickCount of (double ? [1, 2] : [1])) {
    await cmd(tabId, 'Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, clickCount, modifiers });
    await pause(rnd(45, 120));
    await cmd(tabId, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, clickCount, modifiers });
    if (double && clickCount === 1) await pause(rnd(70, 140));
  }
}
// One keystroke per character with a typing rhythm. Characters that a US layout cannot produce
// with a single key (accents, emoji, CJK) go through insertText, which an IME also uses, so the
// field still receives a trusted input event.
const SHIFTED_US = { '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' };
const CODE_US = { '`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash', ' ': 'Space' };
const VK_US = { '`': 192, '-': 189, '=': 187, '[': 219, ']': 221, '\\': 220, ';': 186, "'": 222, ',': 188, '.': 190, '/': 191, ' ': 32 };
function keyFor(ch) {
  if (/^[a-z]$/.test(ch)) return { key: ch, code: 'Key' + ch.toUpperCase(), vk: ch.toUpperCase().charCodeAt(0), shift: false };
  if (/^[A-Z]$/.test(ch)) return { key: ch, code: 'Key' + ch, vk: ch.charCodeAt(0), shift: true };
  if (/^[0-9]$/.test(ch)) return { key: ch, code: 'Digit' + ch, vk: ch.charCodeAt(0), shift: false };
  if (CODE_US[ch]) return { key: ch, code: CODE_US[ch], vk: VK_US[ch], shift: false };
  const base = SHIFTED_US[ch];
  if (base) { const k = keyFor(base); return { ...k, key: ch, shift: true }; }
  return null;
}
async function typeHuman(tabId, text, { fast = false, multiline = true } = {}) {
  let prev = '';
  // A long value types fast regardless, so a paragraph does not outrun the call budget.
  if (String(text).length > 60) fast = true;
  for (const ch of String(text)) {
    // Enter in a single-line input submits its form, which a value with a newline must not do.
    if (ch === '\n') { if (multiline) await pressNamed(tabId, 'Enter'); else await cmd(tabId, 'Input.insertText', { text: ' ' }); prev = ch; continue; }
    const k = keyFor(ch);
    if (!k) { await cmd(tabId, 'Input.insertText', { text: ch }); }
    else {
      const modifiers = k.shift ? 8 : 0;
      await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', modifiers, key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, text: ch, unmodifiedText: ch });
      await pause(fast ? rnd(4, 10) : rnd(25, 70));
      await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: k.key, code: k.code, windowsVirtualKeyCode: k.vk });
    }
    // Inter-key gap: longer after spaces and punctuation, the way people pause between words.
    const base = fast ? rnd(8, 22) : rnd(45, 140);
    await pause(/[\s.,;:!?]/.test(prev) ? base * 1.6 : base);
    prev = ch;
  }
}
async function pressNamed(tabId, name, modifiers = 0) {
  const k = KEYS[name];
  await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', modifiers, ...k, ...(name === 'Enter' ? { text: '\r' } : {}) });
  await pause(rnd(30, 80));
  await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', modifiers, ...k });
}
// Select everything in the focused field and delete it with real keys, so frameworks that track
// edits through key/input events see the clear the same way they would see a user's.
async function clearFocused(tabId) {
  const mac = /Mac/i.test(navigator.userAgent);
  const mod = mac ? 4 : 2;
  await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', modifiers: mod, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, commands: ['selectAll'] });
  await cmd(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', modifiers: mod, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 });
  await pause(rnd(30, 70));
  await pressNamed(tabId, 'Backspace');
}

// Fill a field the way a person does: put the caret in it, clear what is there, type the value.
// Inputs whose value cannot be typed character by character (date/time pickers, color, range,
// file) and anything that is not a text control keep the direct value setter. Returns what the
// field holds afterwards, so callers can report masks and truncation.
// An editor's text, read the way it was typed. innerText puts a blank line between block elements
// (<p>, <div>) that typing Enter once created, so a block boundary counts as one line break. A blank
// line typed inside a block (two <br>) is kept.
const EDITOR_TEXT_BODY = "const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeName === 'BR') out.push('\\n'); else if (c.nodeType === 1) { const block = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE)$/.test(c.nodeName); if (block && out.length && !String(out[out.length - 1]).endsWith('\\n')) out.push('\\n'); walk(c); if (block && !String(out[out.length - 1] || '').endsWith('\\n')) out.push('\\n'); } } }; walk(this); return out.join('').replace(/\\n$/, '');";
const EDITOR_TEXT = '(function(){ ' + EDITOR_TEXT_BODY + ' }).call(this)';
const SETTER_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week', 'color', 'range', 'file', 'checkbox', 'radio', 'hidden', 'submit', 'button', 'reset', 'image']);
const FIELD_INFO_FN = `function(){ const t=(this.type||'').toLowerCase(); return { tag:(this.tagName||'').toLowerCase(), type:t, editable:!!this.isContentEditable,
  text:(this.tagName==='TEXTAREA')||(this.tagName==='INPUT'&&!${JSON.stringify([...SETTER_TYPES])}.includes(t))||!!this.isContentEditable, secret:t==='password', focused:this.ownerDocument.activeElement===this,
  value:this.isContentEditable&&!/^(INPUT|TEXTAREA|SELECT)$/.test(this.tagName)?${EDITOR_TEXT}:'value' in this?String(this.value):null }; }`;
const SET_VALUE_FN = `function(v){
  if (!this.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(this.tagName || '')) return { notField: (this.tagName || '#text').toLowerCase() };
  this.focus && this.focus();
  if (this.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(this.tagName)) {
    const doc = this.ownerDocument, sel = doc.getSelection(); sel.removeAllRanges(); const r = doc.createRange(); r.selectNodeContents(this); sel.addRange(r);
    doc.execCommand("insertText", false, v);
    return { got: ${EDITOR_TEXT}, secret: false, type: "" };
  }
  const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(this), "value");
  if (d && d.set) d.set.call(this, v); else this.value = v;
  this.dispatchEvent(new Event("input", { bubbles: true }));
  this.dispatchEvent(new Event("change", { bubbles: true }));
  return { got: this.value, secret: this.type === "password", type: (this.type || "").toLowerCase() };
}`;
async function fillField(tabId, dbg, objectId, backendNodeId, sessionId, value, { fast = false } = {}) {
  const info = (await cmd(dbg, 'Runtime.callFunctionOn', { objectId, functionDeclaration: FIELD_INFO_FN, returnByValue: true })).result?.value || {};
  if (!info.text) {
    const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, functionDeclaration: SET_VALUE_FN, arguments: [{ value }] });
    const v = r.result?.value || {};
    if (v.notField) throw new Error(`fill: the target is a <${v.notField}>, not a field — target the input, textarea, select or editable region itself (read_page lists them; refs inside an iframe carry frame:true)`);
    return v;
  }
  // Caret into the field with a real click when it is on screen; otherwise focus it directly.
  try { const c = await absCenter(tabId, backendNodeId, sessionId); await humanClick(tabId, c.x, c.y); }
  catch { await cmd(dbg, 'DOM.focus', { backendNodeId }).catch(() => {}); }
  const FOCUS_FN = 'function(){return document.activeElement===this||this.contains(document.activeElement)}';
  const isFocused = async () => (await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, functionDeclaration: FOCUS_FN })).result?.value === true;
  if (!(await isFocused())) await cmd(dbg, 'DOM.focus', { backendNodeId }).catch(() => {});
  // Keystrokes go to whatever has focus. If this field does not, typing could land in another box
  // (a search field that sends as you type), so set the value directly instead.
  if (!(await isFocused())) {
    const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, functionDeclaration: SET_VALUE_FN, arguments: [{ value }] });
    return { ...(r.result?.value || {}), viaSetter: true };
  }
  if (info.value) await clearFocused(tabId);
  // A long value types fast; nobody waits a minute for a pasted paragraph to "type".
  await typeHuman(tabId, value, { fast: fast || value.length > 60, multiline: info.tag === 'textarea' || info.editable });
  const after = (await cmd(dbg, 'Runtime.callFunctionOn', { objectId, functionDeclaration: FIELD_INFO_FN, returnByValue: true })).result?.value || {};
  // Some widgets swallow synthetic keys (a canvas editor, an aggressive key filter). If typing left
  // the field empty, fall back to setting the value so fill still does what it says.
  if (value && !after.value) {
    const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, functionDeclaration: SET_VALUE_FN, arguments: [{ value }] });
    return { ...(r.result?.value || {}), viaSetter: true };
  }
  return { got: after.value, secret: info.secret, type: info.type };
}

// After an action: did it start a top-level navigation? A link, a submit or a location assignment
// asks for one while the click is being handled, so once the renderer has answered one more
// command, a navigation the click caused has already been announced. That round trip costs a few
// ms, where a fixed wait cost a quarter second on every click. A navigation that did start gets up
// to `commitMs` to commit, so the status names the page the action led to. Returns 'committed',
// 'pending' (started, not committed in time) or null.
async function settleNavigation(tabId, t0, { commitMs = 3000 } = {}) {
  const s = state.get(tabId); if (!s) return null;
  const started = () => (s.navStartTs || 0) >= t0 || (s.navCommitTs || 0) >= t0;
  if (!started()) { try { await cmd(tabId, 'Runtime.evaluate', { expression: '0', returnByValue: true }); } catch {} }
  if (!started()) await pause(15); // events emitted with the answer may land a tick after it
  if (!started()) return null;
  if ((s.navCommitTs || 0) >= t0) return 'committed';
  const ok = await new Promise((res) => {
    const timer = setTimeout(() => { s.commitWaiters = (s.commitWaiters || []).filter((w) => w !== wake); res(false); }, commitMs);
    const wake = () => { clearTimeout(timer); res(true); };
    (s.commitWaiters || (s.commitWaiters = [])).push(wake);
  });
  return ok ? 'committed' : 'pending';
}

// ---- anti-bot challenge handoff ----
//
// Detection uses only things the browser reports, never page-provided claims: the frames' URLs,
// the document's title, and Cloudflare's cf-mitigated response header.
// Two kinds of signal. A BLOCKING one means the site served a challenge in place of the page: the
// cf-mitigated header, an interstitial title, or a visible challenge dialog frame (reCAPTCHA's
// bframe, DataDome's captcha page). A WIDGET is a challenge iframe embedded in an ordinary page —
// invisible reCAPTCHA v3, a passed Turnstile on a sign-up form — and many sites carry one on every
// page. A widget alone is reported as information, never as a reason to stop.
const CHALLENGE_FRAMES = [
  { vendor: 'cloudflare', re: /^https:\/\/challenges\.cloudflare\.com\//i },
  { vendor: 'hcaptcha', re: /^https:\/\/([a-z0-9-]+\.)*hcaptcha\.com\/captcha\//i },
  { vendor: 'recaptcha', re: /^https:\/\/(www\.)?(google\.com|recaptcha\.net)\/recaptcha\/(api2|enterprise)\/anchor/i, skip: /[?&]size=invisible/i },
  { vendor: 'recaptcha', re: /^https:\/\/(www\.)?(google\.com|recaptcha\.net)\/recaptcha\/(api2|enterprise)\/bframe/i, blocking: true },
  { vendor: 'datadome', re: /^https:\/\/geo\.captcha-delivery\.com\//i, blocking: true },
  { vendor: 'humansecurity', re: /^https:\/\/([a-z0-9-]+\.)*(px-cloud\.net|px-cdn\.net|perimeterx\.net)\/.*captcha/i, blocking: true },
  { vendor: 'arkose', re: /^https:\/\/([a-z0-9-]+\.)*(arkoselabs\.com|funcaptcha\.com)\//i },
];
const CHALLENGE_TITLES = [
  { vendor: 'cloudflare', re: /^(just a moment\.\.\.|attention required! \| cloudflare|un instant\.\.\.|einen moment\.\.\.|un momento\.\.\.|ちょっと待ってください\.\.\.)$/i },
  { vendor: 'datadome', re: /^(captcha|access denied|blocked)$/i, needsFrame: true },
];
async function detectChallenge(tabId) {
  const s = state.get(tabId);
  const blocking = [], widgets = [];
  let tab = null; try { tab = await chrome.tabs.get(tabId); } catch {}
  // The cf-mitigated header belongs to one document. It stands while the tab still shows that
  // document — attached, until the next document's response replaces it; detached for a handoff,
  // while the tab is still on the URL that carried it.
  const h = s?.challengeHint;
  if (h && Date.now() - h.ts < 600000 && (s.attached || !h.url || (tab && tab.url === h.url))) blocking.push({ vendor: h.vendor, signal: h.signal, fromHeader: true });
  const urls = [];
  if (!s?.attached) { try { urls.push(...await framesWhileDetached(tabId)); } catch {} }
  if (s?.frames) for (const fr of s.frames.values()) if (fr.url) urls.push(fr.url);
  for (const u of urls) for (const c of CHALLENGE_FRAMES) {
    if (!c.re.test(u) || (c.skip && c.skip.test(u))) continue;
    let host = u; try { host = new URL(u).host; } catch {}
    (c.blocking ? blocking : widgets).push({ vendor: c.vendor, signal: 'frame ' + host });
  }
  const title = (tab?.title || '').trim();
  for (const c of CHALLENGE_TITLES) if (c.re.test(title) && (!c.needsFrame || blocking.length || widgets.length)) blocking.push({ vendor: c.vendor, signal: 'title "' + title + '"' });
  if (!blocking.length && !widgets.length) return null;
  const all = blocking.length ? blocking : widgets;
  return { vendor: all[0].vendor, blocking: blocking.length > 0, signals: [...new Set([...blocking, ...widgets].map((f) => f.signal))] };
}
// Frame URLs without the debugger: chrome.scripting can enumerate frames of an http(s) tab via
// allFrames injection, and reports each frame's URL from the browser (not from the page). Nothing
// is left behind: the injected function only returns location.href.
async function framesWhileDetached(tabId) {
  const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: 'ISOLATED', func: () => location.href }).catch(() => []);
  return (res || []).map((r) => r.result).filter((u) => typeof u === 'string');
}

const handoffs = new Map();
const HAND = '\u270B Your turn';
async function showHandoff(tabId) {
  const hand = handoffs.get(tabId);
  if (!hand) return;
  const [front] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
  if (front && front.id !== tabId) hand.back = { tabId: front.id, windowId: front.windowId };
  hand.shown = true;
  const tab = await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}
const WATCH = '\u{1F440} Watching you';
const asides = new Map();
async function sendAside(tabId) {
  if (asides.has(tabId)) return { ok: true };
  const tab = await chrome.tabs.get(tabId);
  const group = tab.groupId > -1 ? await chrome.tabGroups.get(tab.groupId).catch(() => null) : null;
  asides.set(tabId, { windowId: tab.windowId, index: tab.index, group, timer: setTimeout(() => bringBack(tabId), 90_000) });
  await chrome.windows.create({ tabId, focused: false });
  return { ok: true };
}
async function bringBack(tabId) {
  const home = asides.get(tabId);
  if (!home) return { ok: true };
  asides.delete(tabId);
  clearTimeout(home.timer);
  const windowId = (await chrome.windows.get(home.windowId).catch(() => null)) ? home.windowId : (await chrome.windows.getAll({ windowTypes: ['normal'] })).find(each => each.id !== home.windowId)?.id;
  await chrome.tabs.move(tabId, { windowId, index: home.index }).catch(() => chrome.tabs.move(tabId, { windowId, index: -1 }));
  if (home.group) {
    const kept = await chrome.tabGroups.get(home.group.id).catch(() => null);
    const groupId = await chrome.tabs.group({ tabIds: [tabId], ...(kept ? { groupId: kept.id } : { createProperties: { windowId } }) });
    if (!kept) await chrome.tabGroups.update(groupId, { title: home.group.title, color: home.group.color });
  }
  return { ok: true };
}
async function setHandoff({ tabId, ask, on, back, watch }) {
  const note = 'handoff-' + tabId;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  const group = tab && tab.groupId > -1 ? await chrome.tabGroups.get(tab.groupId).catch(() => null) : null;
  if (on) {
    const twin = [...handoffs.values()].find(each => each.groupId === group?.id);
    const hand = { ask, groupId: group?.id, color: (twin || group)?.color, title: twin ? twin.title : [HAND, WATCH].includes(group?.title) ? ownerOf(tabId)[1]?.name || 'Agent' : group?.title, declined: false, done: false, watch: !!watch, shown: false, back: null };
    handoffs.set(tabId, hand);
    if (group) await chrome.tabGroups.update(group.id, { color: 'orange', title: watch ? WATCH : HAND }).catch(() => {});
    await chrome.action.setBadgeBackgroundColor({ color: '#d97706' });
    await chrome.action.setBadgeText({ text: String(handoffs.size) });
    await chrome.action.setTitle({ title: watch ? `Click when you are done: ${ask}` : ask });
    await chrome.notifications?.create(note, { type: 'basic', iconUrl: HAND_ICON, title: (watch ? 'Show me once: ' : 'Your turn: ') + (tab?.title || 'browser'), message: watch ? `${ask}\nPasswords and card data are not recorded.` : ask, buttons: [{ title: 'Show the tab' }, { title: watch ? 'I am done' : 'Skip' }], requireInteraction: true }).catch(() => {});
    return { ok: true };
  }
  const hand = handoffs.get(tabId);
  if (!hand) return { ok: true };
  handoffs.delete(tabId);
  if (group && hand.title != null && ![...handoffs.values()].some(each => each.groupId === group.id)) await chrome.tabGroups.update(group.id, { color: hand.color, title: hand.title }).catch(() => {});
  await chrome.action.setBadgeText({ text: handoffs.size ? String(handoffs.size) : '' });
  if (!handoffs.size) await chrome.action.setTitle({ title: 'Better Claude in Chrome' });
  if ((await chrome.runtime.getPlatformInfo().catch(() => null))?.os === 'linux') {
    await chrome.notifications?.create(note, { type: 'basic', iconUrl: HAND_ICON, title: 'Back with the agent', message: ask || hand.ask || '', silent: true }).catch(() => {});
    await new Promise(done => setTimeout(done, 300));
  }
  await chrome.notifications?.clear(note).catch(() => {});
  if (back && hand.shown && hand.back) {
    const [front] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
    if (front?.id === tabId) {
      await chrome.tabs.update(hand.back.tabId, { active: true }).catch(() => {});
      await chrome.windows.update(hand.back.windowId, { focused: true }).catch(() => {});
    }
  }
  return { ok: true };
}
const handOf = note => +/^handoff-(\d+)$/.exec(note)?.[1];
chrome.notifications?.onClicked.addListener(note => handOf(note) && showHandoff(handOf(note)));
chrome.notifications?.onButtonClicked.addListener((note, button) => {
  const tabId = handOf(note);
  if (!tabId) return;
  if (button === 0) showHandoff(tabId);
  else if (handoffs.has(tabId)) handoffs.get(tabId)[handoffs.get(tabId).watch ? 'done' : 'declined'] = true;
});
chrome.action.onClicked.addListener(tab => {
  if (handoffs.get(tab?.id)?.watch) handoffs.get(tab.id).done = true;
  else if (handoffs.size) showHandoff([...handoffs.keys()][0]);
});
const HAND_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAA4ElEQVR42u3bSRKCQAwFUFde2bN6Gr2AA1Kdoc1LFXv+gwKaTi4XpdLqfrs+jhzjAv8VyKrQ22FEB28LkR28FUR1+DKELsFLILqGT0HoHj4UYZfwIQi7hV+KsGv4ZQirT+hbtQKIuCLZAKcRom7JCoBTCKMBIh9KVQA/IYwGiH4tVQIcQgAwGSDjy6wa4CMCAACDAbJWZx0AXiIAAAAAAAAAAACMBbAWALD/LhCAXf4Ktd4rBDAdwM4QAJujADRIaJEBEIaQCaBRUqusZmnt8gYmjMwYmjI2Z3DS6KxS7+oJcLt4yi0GGyIAAAAASUVORK5CYII=';

const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 },
  Backspace: { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 },
};

const INTERACTIVE = new Set(['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox',
  'radio', 'switch', 'slider', 'spinbutton', 'menuitem', 'menuitemcheckbox', 'menuitemradio',
  'tab', 'option', 'listbox', 'textarea', 'colorwell', 'date', 'datetime']);

// Icon-font glyphs surface as Private-Use-Area codepoints — meaningless to the model. Collapse to [icon].
function cleanName(s) {
  return String(s || '').replace(/[\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]+/gu, '[icon]');
}

// ---- screenshot geometry ----
// Claude's vision limits (~1568px longest edge / ~1.15MP): we downscale to stay under them.
const VISION_MAX_EDGE = 1568, VISION_MAX_PIXELS = 1.15e6;

const b64ToBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
function bytesToB64(buf) { // chunked — a per-byte string concat is quadratic on megapixel PNGs
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < buf.length; i += CH) s += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
  return btoa(s);
}
const decodePng = (b64) => createImageBitmap(new Blob([b64ToBytes(b64)], { type: 'image/png' }));
async function canvasToB64(canvas) {
  return bytesToB64(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()));
}

// Page geometry in CSS px: viewport size, scroll offset, full document size.
async function pageGeometry(tabId) {
  const m = await cmd(tabId, 'Page.getLayoutMetrics').catch(() => ({}));
  const lv = m.cssLayoutViewport || m.layoutViewport || {};
  const vv = m.cssVisualViewport || m.visualViewport || {};
  const cs = m.cssContentSize || m.contentSize || {};
  return {
    viewport: { width: Math.round(vv.clientWidth ?? lv.clientWidth ?? 0), height: Math.round(vv.clientHeight ?? lv.clientHeight ?? 0) },
    scroll: { x: Math.round(vv.pageX ?? lv.pageX ?? 0), y: Math.round(vv.pageY ?? lv.pageY ?? 0) },
    content: { width: Math.round(cs.width ?? 0), height: Math.round(cs.height ?? 0) },
  };
}

// Capture a screenshot AND the exact mapping from its pixels back to CSS pixels.
//
// The scale factor is MEASURED from the decoded bitmap (imageWidth / sourceCssWidth) rather than
// assumed, so device pixel ratio, browser zoom, and CDP's clip semantics can't silently skew it —
// which is the whole reason coordinates read off a screenshot used to miss. `origin` is where the
// image's top-left sits in the space named by `space`, so:
//     cssViewportX = origin.x + imageX / scale   (space "viewport")
//     pageX        = origin.x + imageX / scale   (space "page" — subtract scroll for a click)
async function captureShot(tabId, p = {}) {
  const geo = await pageGeometry(tabId);
  const opts = { format: 'png' };
  let space = 'viewport', origin = { x: 0, y: 0 }, srcW = geo.viewport.width, srcH = geo.viewport.height;

  if (p.ref != null) { // just this element
    const { backendNodeId, sessionId } = refNode(tabId, p.ref);
    const dbg = dbgOf(tabId, sessionId);
    await cmd(dbg, 'DOM.scrollIntoViewIfNeeded', { backendNodeId }).catch(() => {});
    // captureScreenshot's clip is in DOCUMENT space while getBoxModel reports VIEWPORT space, so the
    // scroll offset has to be added or a scrolled page captures the wrong region entirely.
    //
    // Box and scroll must be read together: scrollIntoViewIfNeeded above settles asynchronously, so
    // two separate reads can straddle it and produce a mismatched pair. One evaluation gets both
    // from the same frame.
    const m = await measureNode(tabId, backendNodeId, sessionId);
    if (!m) throw new Error(`ref "${p.ref}" has no layout box (display:none or detached)`);
    geo.scroll = m.scroll;
    opts.clip = { x: m.page.x, y: m.page.y, width: m.width, height: m.height, scale: 1 };
    // origin stays viewport-relative — that is the space the returned coordinates are declared in
    origin = { x: m.viewport.x, y: m.viewport.y }; srcW = m.width; srcH = m.height;
  } else if (p.fullPage) { // whole scrollable page, not just the viewport
    opts.captureBeyondViewport = true;
    if (geo.content.width) opts.clip = { x: 0, y: 0, width: geo.content.width, height: geo.content.height, scale: 1 };
    space = 'page'; srcW = geo.content.width || geo.viewport.width; srcH = geo.content.height || geo.viewport.height;
  }

  const raw = (await cmd(tabId, 'Page.captureScreenshot', opts)).data;
  let bmp = null, data = raw, imgW = srcW, imgH = srcH, marks = null;
  try {
    bmp = await decodePng(raw);
    imgW = bmp.width; imgH = bmp.height;
    if (p.marks) marks = await collectMarks(tabId, { space, origin, srcW, srcH, scroll: geo.scroll });
    // One canvas pass does both the downscale and the mark overlay, so badges stay crisp and the
    // annotation is drawn in FINAL image coordinates (what the model will actually read off).
    const fit = Math.min(1, VISION_MAX_EDGE / Math.max(imgW, imgH), Math.sqrt(VISION_MAX_PIXELS / (imgW * imgH)));
    const needsDraw = fit < 1 || (marks && marks.length);
    if (needsDraw) {
      const outW = Math.max(1, Math.round(imgW * fit)), outH = Math.max(1, Math.round(imgH * fit));
      const canvas = new OffscreenCanvas(outW, outH);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0, outW, outH);
      const toImg = (outW / srcW); // CSS px in the captured rect -> final image px
      if (marks && marks.length) drawMarks(ctx, marks, origin, toImg, outW, outH);
      data = await canvasToB64(canvas);
      imgW = outW; imgH = outH;
    }
  } catch { data = raw; /* fall back to the raw capture on any decode/resize failure */ }
  finally { bmp && bmp.close && bmp.close(); }

  const scale = srcW ? imgW / srcW : 1;
  const shot = {
    space, origin, scale: Number(scale.toFixed(6)),
    imageSize: { width: imgW, height: imgH },
    capturedCssSize: { width: srcW, height: srcH },
    viewport: geo.viewport, scroll: geo.scroll, ts: Date.now(),
  };
  return { image: data, shot, marks };
}

// ---- set-of-mark annotation ----
const MARK_COLORS = ['#e11d48', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2'];

async function collectMarks(tabId, { space, origin, srcW, srcH, scroll }) {
  const s = st(tabId);
  const cands = [];
  for (const sessionId of [undefined, ...s.frames.keys()]) {
    const nodes = await sessionAXNodes(dbgOf(tabId, sessionId));
    if (!nodes) continue;
    for (const n of nodes) {
      if (n.ignored || n.backendDOMNodeId == null) continue;
      const role = n.role?.value; if (!role || !INTERACTIVE.has(role)) continue;
      if (n.properties?.some((pr) => pr.name === 'hidden' && pr.value?.value === true)) continue;
      cands.push({ role, name: cleanName((n.name?.value || '').trim()).slice(0, 120), backendNodeId: n.backendDOMNodeId, sessionId });
      if (cands.length >= 300) break;
    }
  }
  // Boxes in parallel — each is an in-process CDP call, so a page full of controls stays fast.
  const boxes = await Promise.all(cands.map((c) => nodeBox(tabId, c.backendNodeId, c.sessionId, 'border').catch(() => null)));
  const out = [];
  for (let i = 0; i < cands.length; i++) {
    const b = boxes[i]; if (!b || b.width <= 0 || b.height <= 0) continue;
    // Boxes come back viewport-relative; a full-page capture is document-space, so add the scroll.
    const bx = space === 'page' ? b.x + scroll.x : b.x;
    const by = space === 'page' ? b.y + scroll.y : b.y;
    if (bx + b.width < origin.x || by + b.height < origin.y) continue; // fully above/left of the capture
    if (bx > origin.x + srcW || by > origin.y + srcH) continue;        // fully below/right of it
    const c = cands[i];
    const ref = 'm' + (++s.seq);
    s.refs.set(ref, { backendNodeId: c.backendNodeId, sessionId: c.sessionId });
    out.push({ ref, role: c.role, name: c.name, x: Math.round(bx), y: Math.round(by), width: Math.round(b.width), height: Math.round(b.height) });
  }
  return out;
}

// Draw the badges onto the final (already-downscaled) canvas, in image pixels.
//
// A badge that sits ON the element hides the very text that identifies it, which makes the
// screenshot worse than an unmarked one. So each badge is placed OUTSIDE its element's box —
// preferring the left margin, then above, then below — and only lands on top of the element as a
// last resort when nothing else is free.
function drawMarks(ctx, marks, origin, toImg, outW, outH) {
  const F = 10, PAD = 2;
  ctx.font = `bold ${F}px -apple-system, "Segoe UI", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  const placed = [];
  const free = (x, y, w, h) => x >= 0 && y >= 0 && x + w <= outW && y + h <= outH
    && !placed.some((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y);

  const boxes = marks.map((m) => ({
    x: (m.x - origin.x) * toImg, y: (m.y - origin.y) * toImg,
    w: m.width * toImg, h: m.height * toImg,
  }));
  // Place the small elements first: they have the fewest viable spots, and a big element's badge
  // can always fall back to its own wide margin.
  const order = marks.map((_, i) => i).sort((a, b) => (boxes[a].w * boxes[a].h) - (boxes[b].w * boxes[b].h));

  for (const i of order) {
    const m = marks[i], b = boxes[i];
    const bw = ctx.measureText(m.ref).width + PAD * 2, bh = F + PAD * 2;
    const cand = [
      [b.x - bw - 1, b.y + (b.h - bh) / 2],   // left margin — best for wide inline text
      [b.x, b.y - bh - 1],                    // above, left-aligned
      [b.x, b.y + b.h + 1],                   // below, left-aligned
      [b.x + b.w + 1, b.y + (b.h - bh) / 2],  // right margin
      [b.x - bw - 1, b.y - bh - 1],           // diagonally outside the corner
      [b.x, b.y],                             // give up and overlay it
    ];
    let spot = cand.find(([x, y]) => free(x, y, bw, bh)) || cand[cand.length - 1];
    const bx = Math.min(Math.max(0, spot[0]), outW - bw), by = Math.min(Math.max(0, spot[1]), outH - bh);
    placed.push({ x: bx, y: by, w: bw, h: bh, i });
  }

  // Outlines under every badge, so a badge sitting in the margin still reads as belonging to its box.
  for (const p of placed) {
    const b = boxes[p.i], color = MARK_COLORS[p.i % MARK_COLORS.length];
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, Math.max(1, b.w - 1), Math.max(1, b.h - 1));
    // a hairline from badge to box when the badge had to sit away from it
    const bcx = p.x + p.w / 2, bcy = p.y + p.h / 2;
    if (bcx < b.x - 2 || bcx > b.x + b.w + 2 || bcy < b.y - 2 || bcy > b.y + b.h + 2) {
      ctx.globalAlpha = 0.45; ctx.beginPath();
      ctx.moveTo(bcx, bcy); ctx.lineTo(Math.max(b.x, Math.min(bcx, b.x + b.w)), Math.max(b.y, Math.min(bcy, b.y + b.h)));
      ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  for (const p of placed) {
    const color = MARK_COLORS[p.i % MARK_COLORS.length];
    ctx.fillStyle = color; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#fff'; ctx.fillText(marks[p.i].ref, p.x + PAD, p.y + PAD);
  }
}

// Quote the page's own new errors, not a third-party beacon's: those are what an action can cause
// and what the agent can do something about. Errors without a URL (the page's console calls and
// thrown exceptions) count as the page's.
function firstPartyQuotes(errs, pageUrl) {
  let site = null; try { site = siteOf(new URL(pageUrl).hostname); } catch {}
  const own = errs.filter((m) => { if (!m.url || !site) return true; try { return siteOf(new URL(m.url).hostname) === site; } catch { return true; } });
  return own.length ? { firstErrors: own.slice(0, 2).map((m) => String(m.text).slice(0, 160)) } : {};
}

// Registrable-ish site of a host, for first- vs third-party: the last two labels, or three under a
// two-letter second-level like co.uk. Approximate by design; the public suffix list is not here.
function siteOf(host) {
  const h = String(host).toLowerCase().replace(/\.$/, '');
  if (/^[\d.]+$/.test(h) || h.includes(':')) return h;
  const parts = h.split('.');
  const n = parts.length >= 3 && /^(co|com|org|net|gov|ac|edu)$/.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2 ? 3 : 2;
  return parts.slice(-n).join('.');
}

// chrome.tabs.get() reports an EMPTY url for a tab whose navigation hasn't committed yet — which is
// exactly the moment after a fresh attach or a just-started load, so the status header could come
// back with url:null and read as "we lost the page" when nothing was wrong. Fall back to the
// pending url, then to what the page itself says.
async function tabUrl(tabId, tab) {
  const t = tab || await chrome.tabs.get(tabId).catch(() => null);
  if (t?.url) return t.url;
  if (t?.pendingUrl) return t.pendingUrl;
  try {
    const r = await cmd(tabId, 'Runtime.evaluate', { expression: 'location.href', returnByValue: true });
    return r.result?.value || null;
  } catch { return null; }
}

// Every a11y node one session can see: its root document plus each same-site child frame, which
// shares the session but which getFullAXTree without a frameId leaves out. null when the session cannot be read.
async function sessionAXNodes(dbg) {
  let nodes;
  try { nodes = (await cmd(dbg, 'Accessibility.getFullAXTree', {})).nodes; } catch { return null; }
  try {
    const kids = [];
    const walk = (ft) => { for (const c of ft.childFrames || []) { kids.push(c.frame.id); walk(c); } };
    walk((await cmd(dbg, 'Page.getFrameTree')).frameTree);
    for (const frameId of kids) {
      try { nodes = nodes.concat((await cmd(dbg, 'Accessibility.getFullAXTree', { frameId })).nodes); } catch { /* out-of-process child: its own session covers it */ }
    }
  } catch { /* frame tree unavailable — the root document still reads */ }
  return nodes;
}

// Hosts a public page has no business pointing the extension at: loopback, RFC 1918, link-local,
// CGNAT (Tailscale), unique-local IPv6, single-label intranet names, and the suffixes that
// conventionally resolve to them. A public name that resolves to a private address is not caught;
// an extension has no DNS API to check with.
function isPrivateHost(host) {
  host = String(host).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host.includes('.') && !host.includes(':')) return true;
  if (/(^|\.)(localhost|local|internal|lan|home\.arpa|ts\.net)$/.test(host)) return true;
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const a = +v4[1], b = +v4[2];
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (host.includes(':')) return host === '::' || host === '::1' || host.startsWith('::ffff:') || /^f[cd][0-9a-f]{0,2}:/.test(host) || /^fe[89ab][0-9a-f]?:/.test(host);
  return false;
}

const challengeNext = (challenge) => challenge.blocking ? 'an anti-bot check is blocking this page — attempts through the normal browser UI are authorized for the user task unless they said otherwise; verify clearance, and use challenge_wait if you cannot complete it or the user wants to handle it; do not repeat failed attempts' : 'the page embeds a challenge widget but is not blocked; carry on and handle verification only if requested';
async function handle(method, p) {
  // Load new extension code without a trip to chrome://extensions (development: setup and tests).
  if (method === 'reloadExtension') { setTimeout(() => chrome.runtime.reload(), 50); return { ok: true, version: chrome.runtime.getManifest().version }; }
  const tabId = p && p.tabId;
  const track = method === 'handleDialog' && tabId != null;
  if ((track || method === 'humanInput' || method === 'executeCdp') && state.get(tabId)?.attached) st(tabId).lastActionTs = Date.now();
  const before = track ? (state.get(tabId)?.console.length ?? 0) : 0;
  const dialogBefore = tabId != null ? state.get(tabId)?.dialog : null;
  const actionT0 = Date.now();
  // A JS dialog holds the renderer: anything that reads or drives the page would hang, or, where a
  // helper swallows the error, come back looking like an empty page. Refuse up front instead.
  if (dialogBefore && !DIALOG_SAFE.has(method)) throw dialogError(dialogBefore);
  const result = await dispatch(method, p);
  if (track) {
    try {
      const tab = await chrome.tabs.get(tabId);
      const fresh = state.get(tabId)?.console.slice(before) || [];
      const errList = fresh.filter((m) => m.level === 'error');
      const errs = errList.length;
      const warns = fresh.filter((m) => m.level === 'warning' || m.level === 'warn').length;
      const dialog = state.get(tabId)?.dialog;
      const challenge = await detectChallenge(tabId).catch(() => null);
      // chrome.tabs lags the commit: right after a click navigated, tab.url and tab.title still
      // name the page it left. The committed frame URL and the new document's own title do not.
      const st0 = state.get(tabId);
      let url = await tabUrl(tabId, tab), title = tab.title || null;
      if (st0?.navCommitTs >= actionT0 && st0.commitUrl) {
        url = st0.commitUrl;
        try { title = (await cmd(tabId, 'Runtime.evaluate', { expression: 'document.title', returnByValue: true })).result?.value || title; } catch {}
      }
      result.status = { url, title, ...(tab.status === 'loading' ? { loading: true } : {}), ...(errs ? { newConsoleErrors: errs, ...firstPartyQuotes(errList, tab.url) } : {}), ...(warns ? { newConsoleWarnings: warns } : {}), ...(dialog ? { openDialog: dialog } : {}),
        ...(challenge ? { challenge: { ...challenge, next: challengeNext(challenge) } } : {}) };
    } catch { /* status is best-effort — never fail the action over it */ }
  }
  return result;
}

// ---- method dispatch ----
async function grabFrame(tabId, quality, keepAwake, size) {
  const s = st(tabId);
  const small = { format: 'jpeg', quality: 1, maxWidth: 16, maxHeight: 16, everyNthFrame: 1000 };
  let timer;
  try {
    await cmd(tabId, 'Runtime.evaluate', { expression: 'new Promise(done => { setTimeout(done, 250); requestAnimationFrame(() => requestAnimationFrame(done)); })', awaitPromise: true, timeout: 400 }).catch(() => {});
    await rawCmd({ tabId }, 'Page.stopScreencast');
    const shown = new Promise((done) => {
      s.onFrame = done;
      timer = setTimeout(done, 1500);
    });
    await rawCmd({ tabId }, 'Page.startScreencast', { format: 'jpeg', quality, everyNthFrame: 1, ...(size ? { maxWidth: size[0], maxHeight: size[1] } : {}) });
    return (await shown)?.data || null;
  } finally {
    clearTimeout(timer);
    s.onFrame = null;
    await rawCmd({ tabId }, 'Page.stopScreencast').catch(() => {});
    if (keepAwake) await rawCmd({ tabId }, 'Page.startScreencast', small).catch(() => {});
  }
}
async function dispatch(method, p) {
  switch (method) {
    case 'getInfo': return { name: 'ClaudeBrowserBridge', version: VERSION, code: CODE, cdp: '1.3' };

    case 'getUserTabs': {
      const list = await chrome.tabs.query({});
      const out = [];
      const titles = new Map((await chrome.tabGroups.query({}).catch(() => [])).map(each => [each.id, each.title]));
      for (const t of list) {
        if (t.id == null) continue;
        if (t.url && PRIVILEGED_URL.test(t.url)) continue; // hide browser/extension pages (incl. the credential popup)
        const group = titles.get(t.groupId) || null;
        const [owner, busy] = ownerOf(t.id);
        out.push({ id: t.id, title: t.title, url: t.url, ...(owner && owner !== p.agent && !busy.ended ? { agent: busy.name } : {}), windowId: t.windowId, active: t.active, front: t.active && t.windowId === windowNow, lastAccessed: t.lastAccessed, tabGroup: group });
      }
      out.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
      return { tabs: out };
    }

    // Browser organization (windows, groups, bookmarks) — the "tidy my tabs" surface, which is
    // separate from driving a page and needs no debugger at all.
    case 'manage': {
      const ns = String(p.namespace || ''), method = String(p.method || '');
      const api = { tabs: chrome.tabs, windows: chrome.windows, tabGroups: chrome.tabGroups, bookmarks: chrome.bookmarks }[ns];
      if (ns === 'audit') return { changes: auditTrail.slice().reverse() };
      if (!api) throw new Error(`unknown namespace "${ns}" — use tabs, windows, tabGroups, bookmarks, or audit`);
      if (!MANAGE_ALLOWED[ns].has(method)) throw new Error(`"${ns}.${method}" is not available — allowed: ${[...MANAGE_ALLOWED[ns]].join(', ')}`);
      if (typeof api[method] !== 'function') throw new Error(`this browser does not implement ${ns}.${method}`);
      const args = Array.isArray(p.args) ? p.args : [];
      // Snapshot before a mutation so the model can tell the user what changed and put it back.
      // Reads are the common case and must stay cheap, so only mutations pay for this.
      const mutating = MANAGE_MUTATING.has(ns + '.' + method);
      const before = mutating ? await layoutSnapshot(ns) : null;
      const result = await api[method](...args);
      if (mutating) {
        auditTrail.push({ at: new Date().toISOString(), namespace: ns, method, args, before });
        if (auditTrail.length > 100) auditTrail.shift();
      }
      return { ok: true, result: result === undefined ? null : result };
    }

    case 'perfStart': {
      await need(p.tabId);
      const s = st(p.tabId);
      if (s.tracing) throw new Error('a trace is already running on this tab — stop it first');
      // The collector must exist before the page we measure loads, or LCP/FCP of a reload are gone.
      // Installed in our isolated world, not the page's: PerformanceObserver sees the same entries
      // there, and the page never sees a global it did not create.
      const { identifier } = await cmd(p.tabId, 'Page.addScriptToEvaluateOnNewDocument', { source: PERF_COLLECTOR, worldName: WORLD });
      await cmd(p.tabId, 'Runtime.evaluate', { expression: PERF_COLLECTOR }).catch(() => {}); // and for the current document
      await cmd(p.tabId, 'Tracing.start', { categories: TRACE_CATEGORIES.join(','), transferMode: 'ReturnAsStream', options: 'sampling-frequency=10000' });
      s.tracing = { startedAt: Date.now(), scriptId: identifier };
      return { ok: true, tracing: true, note: 'Interact with the page if you want INP; then perf_trace {action:"stop"}.' };
    }

    case 'perfStop': {
      await need(p.tabId);
      const s = st(p.tabId);
      if (!s.tracing) throw new Error('no trace is running on this tab');
      // Collect the observer metrics first, while the document is still the one that was traced.
      const m = await cmd(p.tabId, 'Runtime.evaluate', { returnByValue: true, expression: `(() => {
        const P = window.__cbbPerf || {};
        const nav = performance.getEntriesByType('navigation')[0];
        const res = performance.getEntriesByType('resource').map((r) => ({ url: r.name, ms: Math.round(r.duration), bytes: r.transferSize || 0, type: r.initiatorType, renderBlocking: r.renderBlockingStatus === 'blocking' }))
          .sort((a, b) => b.ms - a.ms);
        return { ...P, url: location.href, navigation: nav ? { ttfb: Math.round(nav.responseStart), domContentLoaded: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), transferBytes: nav.transferSize || 0, protocol: nav.nextHopProtocol } : null,
          resources: { count: res.length, totalBytes: res.reduce((a, r) => a + r.bytes, 0), renderBlocking: res.filter((r) => r.renderBlocking).slice(0, 10), slowest: res.slice(0, 10) } };
      })()` }).then((r) => r.result?.value || {}).catch(() => ({}));
      await cmd(p.tabId, 'Tracing.end');
      // Tracing.end is asynchronous; the data arrives as a Tracing.tracingComplete event carrying an
      // IO stream handle. Wait for it via the event ring, then drain the stream.
      let done = null;
      for (let i = 0; i < 300 && !done; i++) {
        done = (s.events || []).find((e) => e.method === 'Tracing.tracingComplete');
        if (!done) await new Promise((r) => setTimeout(r, 100));
      }
      let trace = '', bytes = 0, truncated = false;
      if (done && done.params && done.params.stream) {
        const handle = done.params.stream;
        for (;;) {
          const chunk = await cmd(p.tabId, 'IO.read', { handle, size: 4 * 1024 * 1024 });
          const part = chunk.base64Encoded ? atob(chunk.data) : chunk.data;
          bytes += part.length;
          if (bytes <= 96 * 1024 * 1024) trace += part; else truncated = true;
          if (chunk.eof) break;
        }
        await cmd(p.tabId, 'IO.close', { handle }).catch(() => {});
      }
      if (s.tracing.scriptId) await cmd(p.tabId, 'Page.removeScriptToEvaluateOnNewDocument', { identifier: s.tracing.scriptId }).catch(() => {});
      const durationMs = Date.now() - s.tracing.startedAt;
      s.tracing = null;
      s.events = (s.events || []).filter((e) => e.method !== 'Tracing.tracingComplete');
      return { metrics: m, durationMs, trace, traceBytes: bytes, ...(truncated ? { truncated: true } : {}) };
    }

    case 'grabFrame': {
      await need(p.tabId);
      const s = st(p.tabId);
      const grab = (s.grabbing || Promise.resolve()).then(() => grabFrame(p.tabId, p.quality || 80, p.keepAwake, p.size));
      s.grabbing = grab.catch(() => {});
      return { data: await grab };
    }

    // Cursor-paged so an observe-act-observe loop reads exactly the events its action caused:
    // read once to learn the cursor, act, then read from that cursor.
    case 'cdpEvents': {
      await need(p.tabId);
      const s = st(p.tabId);
      const all = s.events || [];
      const after = p.afterSequence != null ? Number(p.afterSequence) : null;
      const methods = Array.isArray(p.methods) && p.methods.length ? new Set(p.methods) : null;
      const limit = Math.min(Math.max(Number(p.limit) || 100, 1), 1000);
      let hits = all.filter((e) => (after == null || e.sequence > after) && (!methods || methods.has(e.method)));
      const hasMore = hits.length > limit;
      hits = hits.slice(0, limit);
      return {
        boot: BOOT,
        cursor: all.length ? all[all.length - 1].sequence : (s.evSeq || 0),
        events: hits, hasMore, truncated: !!s.evTruncated,
      };
    }

    case 'markRef': {
      await need(p.tabId);
      const { backendNodeId, sessionId } = refNode(p.tabId, p.ref);
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId);
      const token = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, arguments: [{ value: token }],
        functionDeclaration: 'function(t){ const el = this.nodeType === 3 ? this.parentElement : this; if (!el || !el.setAttribute) return null; if (!el.hasAttribute("data-cbb-ref")) el.setAttribute("data-cbb-ref", t); return el.getAttribute("data-cbb-ref"); }' });
      if (!r.result?.value) throw new Error(`ref "${p.ref}" is not an element a script can target — take a fresh read_page`);
      return { selector: `[data-cbb-ref="${r.result.value}"]` };
    }

    // Read one of the user's tabs WITHOUT claiming it: no debugger attach, so no "being debugged"
    // banner and nothing taken away from them. This is the right tool for "what does that other tab
    // say" — claiming a tab to read one number is disproportionate and visible to the user.
    case 'peekTab': {
      const t = await chrome.tabs.get(p.tabId);
      if (t.url && PRIVILEGED_URL.test(t.url)) throw new Error('cannot read a browser-internal page (' + t.url + ')');
      const limit = Math.min(Math.max(Number(p.limit) || 20000, 500), 200000);
      let res;
      try {
        [res] = await chrome.scripting.executeScript({
          target: { tabId: p.tabId },
          args: [limit],
          func: (max) => {
            const text = (document.body?.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
            return { title: document.title, url: location.href, text: text.slice(0, max), truncated: text.length > max, length: text.length };
          },
        });
      } catch (e) {
        // Chrome reports an injection into a discarded (auto-slept) tab as a *permission* error,
        // which sends you hunting through the manifest for a problem that isn't there. The tab
        // simply has no live document until something wakes it.
        const fresh = await chrome.tabs.get(p.tabId).catch(() => null);
        if (fresh?.discarded || fresh?.status === 'unloaded') {
          throw new Error('that tab is discarded (Chrome unloaded it to save memory), so it has no page to read yet — reload it first, or tab_claim it');
        }
        throw new Error('could not read that tab without claiming it (' + e.message + ') — the page may still be loading, or be a restricted origin; tab_claim gives full access');
      }
      return { peek: true, ...(res?.result || {}), tabGroup: t.groupId != null && t.groupId !== -1 ? (await chrome.tabGroups.get(t.groupId).catch(() => null))?.title || null : null };
    }

    case 'claimTab': {
      const tab = await chrome.tabs.get(p.tabId);
      // Refuse privileged/extension pages — notably our own credential popup, so the secret the user
      // types there can never be read back by claiming it.
      if (tab.url && PRIVILEGED_URL.test(tab.url) && !(tab.url === 'about:blank' && (await isAgentTab(p.tabId)))) throw new Error('cannot claim a browser/extension page');
      if (p.agent) {
        const agent = agentOf(p.agent);
        const [, before] = ownerOf(p.tabId);
        const own = before ? !before.taken.has(p.tabId) : await isAgentTab(p.tabId);
        if (!agent.tabs.has(p.tabId)) { giveTab(p.tabId, p.agent); if (!own) agent.taken.add(p.tabId); saveAgents(); }
        const mended = await mendTab(p);
        if (mended.code === 'closed') throw new Error('No tab with id: ' + p.tabId);
      }
      await attach(p.tabId);
      return { id: p.tabId, title: tab.title, url: tab.url, claimed: true };
    }
    case 'createTab': {
      const tab = await chrome.tabs.create({ url: p.url || 'about:blank', active: !!p.active }).catch(async error => {
        if (!/no current window|no window/i.test(error.message)) throw error;
        const made = await chrome.windows.create({ url: p.url || 'about:blank', focused: false });
        return made.tabs[0];
      });
      if (p.agent) giveTab(tab.id, p.agent);
      await attach(tab.id);
      await markAgentTab(tab.id);
      let grouped = null;
      if (p.group && p.agent) {
        grouped = await groupTab(tab.id, p.agent, String(p.group)).then(() => String(p.group), () => null);
      }
      return { id: tab.id, url: await tabUrl(tab.id, tab), ...(grouped ? { group: grouped } : {}) };
    }
    case 'asidePlan': {
      const tab = await chrome.tabs.get(p.tabId);
      const [front] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
      return { title: tab.title, active: tab.active || tab.pinned, front: front?.title || '' };
    }
    case 'asideKeep': {
      const away = asides.get(p.tabId);
      if (!away) return { away: false };
      clearTimeout(away.timer);
      away.timer = setTimeout(() => bringBack(p.tabId), 90_000);
      return { away: true };
    }
    case 'aside': return p.on ? await sendAside(p.tabId) : await bringBack(p.tabId);
    case 'tabCss': {
      const sheet = { target: { tabId: p.tabId, allFrames: true }, css: String(p.css), origin: 'USER' };
      await (p.on ? chrome.scripting.insertCSS(sheet) : chrome.scripting.removeCSS(sheet));
      return { ok: true };
    }
    case 'handoff': return await setHandoff(p);
    case 'handoffState': return { active: handoffs.has(p.tabId), declined: !!handoffs.get(p.tabId)?.declined, done: !!handoffs.get(p.tabId)?.done, shown: !!handoffs.get(p.tabId)?.shown };
    case 'activateTab': { const t = await chrome.tabs.get(p.tabId); await chrome.windows.update(t.windowId, { focused: true }); await chrome.tabs.update(p.tabId, { active: true }); return { ok: true }; }

    case 'screenshot': {
      await need(p.tabId);
      const shot = await captureShot(p.tabId, p);
      // Geometry per mark is only useful for coordinate work; the badge is clicked by ref. Dropping
      // it by default roughly halves the payload on a link-dense page — pass boxes:true to get it.
      const marks = shot.marks && (p.boxes
        ? shot.marks
        : shot.marks.map((m) => ({ ref: m.ref, role: m.role, ...(m.name ? { name: m.name } : {}) })));
      return {
        __image: shot.image, mimeType: 'image/png',
        __meta: { screenshot: shot.shot, ...(marks ? { markCount: marks.length, marks } : {}) },
      };
    }

    case 'readConsole': {
      // The page's own console.* calls need the Runtime domain, which pages can detect.
      // So it is switched on here, for this tab, only once someone
      // actually asks — network/intervention errors from the Log domain are captured regardless.
      await need(p.tabId);
      const s = st(p.tabId);
      if (!s.consoleOn) {
        s.consoleOn = true;
        await rawCmd({ tabId: p.tabId }, 'Runtime.enable').catch(() => {});
        for (const sid of s.frames.keys()) await rawCmd({ tabId: p.tabId, sessionId: sid }, 'Runtime.enable').catch(() => {});
      }
      const out = s.console.slice(-(p.limit || 50)); if (p.clear) s.console = [];
      return { messages: out };
    }
    case 'readNetwork': { const s = st(p.tabId); const out = [...s.network.values()].slice(-(p.limit || 50)); return { requests: out }; }

    case 'getNetworkBody': {
      await need(p.tabId);
      const r = await cmd(p.tabId, 'Network.getResponseBody', { requestId: p.requestId });
      let body = r.body || '';
      const full = body.length;
      const cap = p.limit || 20000;
      if (body.length > cap) body = body.slice(0, cap);
      return { body, base64Encoded: !!r.base64Encoded, truncated: full > cap, length: full };
    }

    case 'handleDialog': {
      await need(p.tabId);
      await cmd(p.tabId, 'Page.handleJavaScriptDialog', { accept: p.accept !== false, ...(p.promptText != null ? { promptText: String(p.promptText) } : {}) });
      st(p.tabId).dialog = null;
      return { ok: true };
    }
    case 'getDialog': { return { dialog: state.get(p.tabId)?.dialog || null }; }

    case 'closeAgentTab': {
      if (!(await isAgentTab(p.tabId))) throw new Error('refusing to close a tab the agent did not open, or that a page opened outside an agent action — use tab_release to hand it back');
      await detach(p.tabId).catch(() => {});
      await chrome.tabs.remove(p.tabId);
      await forgetAgentTab(p.tabId);
      return { ok: true, closed: p.tabId };
    }

    case 'waitFor': {
      await need(p.tabId);
      const deadline = Date.now() + Math.min(p.timeoutMs || 10000, 25000); // under the 30s host timeout
      const s = st(p.tabId);
      while (Date.now() < deadline) {
        if (s.lastRequestTs && Date.now() - s.lastRequestTs > 500) return { ok: true, matched: 'networkidle' };
        await new Promise((res) => setTimeout(res, 120));
      }
      return { ok: false, timedOut: true };
    }

    case 'begunDownloads': { return { begun: st(p.tabId).begun || [] }; }
    case 'saveUrl': {
      const id = await chrome.downloads.download({ url: p.url, saveAs: false, conflictAction: 'uniquify', ...(p.filename ? { filename: p.filename } : {}) });
      const deadline = Date.now() + 60000;
      for (;;) {
        const [item] = await chrome.downloads.search({ id });
        if (item && (item.state !== 'in_progress' || Date.now() > deadline)) return { state: item.state, filename: item.filename, bytes: item.fileSize, mime: item.mime, error: item.error };
        await new Promise((done) => setTimeout(done, 100));
      }
    }
    case 'listDownloads': { return { downloads: [...downloads.values()].sort((a, b) => b.ts - a.ts).slice(0, p.limit || 10) }; }
    case 'waitDownload': {
      // Wait for a download to COMPLETE (one triggered by the action you just took). Returns its
      // absolute path so Claude Code can Read it. Ignores downloads already complete before now.
      const deadline = Date.now() + Math.min(p.timeoutMs || 30000, 120000);
      const seen = new Set([...downloads.values()].filter((d) => d.state === 'complete').map((d) => d.id));
      while (Date.now() < deadline) {
        const done = [...downloads.values()].filter((d) => d.state === 'complete' && !seen.has(d.id)).sort((a, b) => b.ts - a.ts)[0];
        if (done) {
          let path = done.filename, bytes;
          try { const res = await chrome.downloads.search({ id: done.id }); if (res?.[0]) { path = res[0].filename; bytes = res[0].fileSize; } } catch {}
          return { ok: true, path, url: done.url, ...(bytes != null ? { bytes } : {}) };
        }
        await new Promise((res) => setTimeout(res, 200));
      }
      return { ok: false, timedOut: true };
    }

    case 'requestCredential': {
      await need(p.tabId);
      let origin = ''; try { origin = new URL((await chrome.tabs.get(p.tabId)).url).origin; } catch {}
      const token = (crypto.randomUUID && crypto.randomUUID()) || 't' + Date.now() + Math.random();
      // spec sent to the popup carries labels/types only — never values (there are none yet)
      const spec = { origin, reason: p.reason || '', fields: (p.fields || []).map((f) => ({ id: f.id, label: f.label, type: f.type })) };
      return await new Promise((resolve) => {
        let winId = null;
        const finish = (status) => { if (!pendingCredentials.has(token)) return; pendingCredentials.delete(token); clearTimeout(timer); if (winId != null) chrome.windows.remove(winId).catch(() => {}); resolve({ status }); };
        const timer = setTimeout(() => finish('expired'), Math.min(p.timeoutMs || 180000, 300000));
        pendingCredentials.set(token, { spec, tabId: p.tabId, origin, fields: p.fields || [], submit: p.submit, finish });
        chrome.windows.create({ type: 'popup', url: chrome.runtime.getURL('credential.html') + '?token=' + token, width: 460, height: 440, focused: true }, (w) => { winId = w?.id ?? null; });
      });
    }

    case 'humanInput': {
      await need(p.tabId);
      const k = p.kind;
      if (k === 'move') { await moveTo(p.tabId, p.x, p.y); return { ok: true }; }
      if (k === 'click') {
        const t0 = Date.now();
        const dialog = await humanClick(p.tabId, p.x, p.y, { button: p.button || 'left', double: (p.clickCount || 1) > 1, modifiers: p.modifiers || 0 });
        const nav = dialog ? null : await settleNavigation(p.tabId, t0); // like Playwright: a click's navigation has committed when it returns
        return { ok: true, ...(dialog ? { dialog } : {}), ...(nav ? { nav } : {}) };
      }
      if (k === 'drag') {
        await moveTo(p.tabId, p.from.x, p.from.y); await pause(rnd(60, 140));
        await rawCmd({ tabId: p.tabId }, 'Input.dispatchMouseEvent', { type: 'mousePressed', x: p.from.x, y: p.from.y, button: 'left', clickCount: 1, buttons: 1 });
        await pause(rnd(80, 160)); await moveTo(p.tabId, p.to.x, p.to.y, { buttons: 1 }); await pause(rnd(60, 140));
        await rawCmd({ tabId: p.tabId }, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.to.x, y: p.to.y, button: 'left', clickCount: 1 });
        return { ok: true };
      }
      if (k === 'type') { await typeHuman(p.tabId, String(p.text ?? ''), { fast: !!p.fast }); return { ok: true }; }
      if (k === 'clear') { await clearFocused(p.tabId); return { ok: true }; }
      throw new Error('humanInput: unknown kind ' + k);
    }

    case 'developer': {
      await need(p.tabId);
      const s = st(p.tabId);
      const fresh = !!p.on && !s.dev;
      if (fresh) {
        s.dev = { log: [], requests: new Map(), mocks: [] };
        s.consoleOn = true;
        await rawCmd({ tabId: p.tabId }, 'Network.enable', { maxPostDataSize: 65536, maxTotalBufferSize: 100_000_000, maxResourceBufferSize: 20_000_000 }).catch(() => {});
        await rawCmd({ tabId: p.tabId }, 'Runtime.enable').catch(() => {});
        await rawCmd({ tabId: p.tabId }, 'Runtime.setAsyncCallStackDepth', { maxDepth: 4 }).catch(() => {});
        for (const sessionId of s.frames.keys()) for (const name of ['Runtime.enable', 'Network.enable']) await rawCmd({ tabId: p.tabId, sessionId }, name).catch(() => {});
      }
      return { on: !!s.dev, sequence: s.evSeq || 0, fresh };
    }
    case 'developerLog': {
      const s = state.get(p.tabId);
      if (!s?.dev) return { lost: true, sequence: 0, log: [], requests: [] };
      const after = p.after ?? 0;
      const wanted = [...s.dev.requests.values()].filter(each => p.all || each.sequence > after || each.doneSequence > after);
      await Promise.all(s.dev.log.filter(entry => entry.saving && (p.all || entry.sequence > after)).map(entry => Promise.race([entry.saving, pause(400)]).then(() => delete entry.saving)));
      await Promise.all(wanted.map(each => each.saving).filter(Boolean));
      return { sequence: s.evSeq || 0, log: s.dev.log.filter(entry => p.all || entry.sequence > after), requests: wanted.map(({ saving, messages, headers, responseHeaders, extraHeaders, trace, ...rest }) => ({ ...rest, ...(messages ? { count: messages.length } : {}), ...(responseHeaders?.['server-timing'] || responseHeaders?.['Server-Timing'] ? { serverTiming: responseHeaders['server-timing'] || responseHeaders['Server-Timing'] } : {}) })), mocks: s.dev.mocks };
    }
    case 'developerRequest': {
      const s = state.get(p.tabId);
      const request = [...(s?.dev?.requests.values() || [])].find(each => each.sequence === p.sequence);
      if (!request) throw new Error('that request is no longer in the log');
      const { saving, ...rest } = request;
      if (request.socket || !request.done) return rest;
      const target = request.sessionId ? { tabId: p.tabId, sessionId: request.sessionId } : { tabId: p.tabId };
      const answer = await rawCmd(target, 'Network.getResponseBody', { requestId: request.requestId }).catch(error => ({ gone: error.message }));
      return { ...rest, body: answer.body ?? request.body, base64: !!answer.base64Encoded, ...(answer.gone && request.body == null ? { gone: true } : {}) };
    }
    case 'developerMocks': {
      await need(p.tabId);
      const s = st(p.tabId);
      if (!s.dev) throw new Error('developer mode is off');
      s.dev.mocks = p.mocks.map(each => {
        const known = each.id && s.dev.mocks.find(old => old.id === each.id);
        return known ? { ...each, left: known.left, hits: known.hits } : each;
      });
      const target = { tabId: p.tabId };
      if (p.mocks.length) await rawCmd(target, 'Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
      else await rawCmd(target, 'Fetch.disable').catch(() => {});
      return { ok: true, mocks: s.dev.mocks };
    }

    case 'executeCdp': {
      await need(p.tabId);
      const dbg = dbgOf(p.tabId, p.sessionId);
      if (p.leaving) st(p.tabId).leavingTs = st(p.tabId).ours = Date.now();
      if (p.raw) return await rawCmd(typeof dbg === 'number' ? { tabId: dbg } : dbg, p.cdpMethod, p.cdpParams || {});
      // Runtime.evaluate runs in the bridge's isolated world by default (it shares the DOM, not the
      // page's JS globals). world:"page" reaches page-defined globals, at the cost of running
      // where the page can observe it.
      if (p.cdpMethod === 'Runtime.evaluate' && p.world === 'page') return await pageWorldEval(typeof dbg === 'number' ? { tabId: dbg } : dbg, p.cdpParams || {});
      return await cmd(dbg, p.cdpMethod, p.cdpParams || {});
    }
    case 'listFrames': { await need(p.tabId); return { frames: [...st(p.tabId).frames.entries()].map(([sessionId, fr]) => ({ sessionId, url: fr.url || null })) }; }
    case 'frameOffsetOf': { await need(p.tabId); return await frameOffset(p.tabId, p.sessionId); }
    case 'getHistory': {
      const items = await chrome.history.search({ text: p.text || '', maxResults: Math.min(p.maxResults || 50, 500), ...(p.startTime ? { startTime: p.startTime } : {}), ...(p.endTime ? { endTime: p.endTime } : {}) });
      return { entries: (items || []).map((h) => ({ url: h.url, title: h.title, lastVisit: h.lastVisitTime, visitCount: h.visitCount })) };
    }

    case 'clipboardRead':
    case 'clipboardWrite': {
      await need(p.tabId);
      // The async clipboard API is the wrong tool here. `navigator.clipboard.readText()` requires
      // the clipboard-read permission, and when that permission is in the "prompt" state on a tab
      // the user isn't looking at, the prompt never appears and the promise NEVER SETTLES — the call
      // just hangs until something else times out. (Browser.grantPermissions can't rescue it either:
      // it's a browser-level command that isn't routable on a page-target debugger session.)
      //
      // A real editing command dispatched through CDP is a trusted user action, so it needs no
      // permission at all and always completes. It operates on the focused editable, hence the
      // throwaway textarea.
      const writing = method === 'clipboardWrite';
      const text = String(p.text ?? '');
      const mac = /Mac/i.test(navigator.userAgent);
      const evalIn = (expression) => cmd(p.tabId, 'Runtime.evaluate', { expression, returnByValue: true });
      // The scratch field is held by reference in our isolated world, so it carries no id or
      // attribute a page could look for, and lives only for the length of this call.
      const ready = await evalIn(`(()=>{
        if(!document.body) return false;
        let ta=globalThis.__clip;
        if(!ta||!ta.isConnected){ ta=document.createElement('textarea'); ta.setAttribute('aria-hidden','true');
          ta.style.cssText='position:fixed;left:-9999px;top:0;width:10px;height:10px;opacity:0';
          document.body.appendChild(ta); globalThis.__clip=ta; }
        globalThis.__prevFocus=document.activeElement;
        ta.value=${JSON.stringify(writing ? text : '')};
        ta.focus(); ta.select();
        return document.activeElement===ta;
      })()`);
      if (!ready.result?.value) throw new Error('could not focus a scratch field for the clipboard (page has no body yet?)');

      const restore = () => evalIn(`(()=>{const ta=globalThis.__clip; if(ta)ta.remove(); delete globalThis.__clip;
        try{ globalThis.__prevFocus&&globalThis.__prevFocus.focus&&globalThis.__prevFocus.focus(); }catch{}
        delete globalThis.__prevFocus; return true;})()`).catch(() => {});
      try {
        await cmd(p.tabId, 'Input.dispatchKeyEvent', {
          type: 'keyDown', key: writing ? 'c' : 'v', code: writing ? 'KeyC' : 'KeyV',
          windowsVirtualKeyCode: writing ? 67 : 86, nativeVirtualKeyCode: writing ? 67 : 86,
          modifiers: mac ? 4 : 2, commands: [writing ? 'copy' : 'paste'],
        });
        await cmd(p.tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', key: writing ? 'c' : 'v', code: writing ? 'KeyC' : 'KeyV', windowsVirtualKeyCode: writing ? 67 : 86, modifiers: mac ? 4 : 2 });
        if (writing) { await restore(); return { ok: true, length: text.length }; }
        const got = await evalIn(`(globalThis.__clip||{}).value ?? ''`);
        await restore();
        return { text: got.result?.value ?? '' };
      } catch (e) { await restore(); throw e; }
    }

    case 'pageAssets': {
      await need(p.tabId);
      const before = (await cmd(p.tabId, 'Page.getFrameTree'))?.frameTree?.frame || {};
      const r = await cmd(p.tabId, 'Runtime.evaluate', {
        expression: `(()=>{
          const abs=(u)=>{try{return new URL(u,location.href).href}catch{return null}};
          const seen=new Map(), svgs=[];
          const add=(url,kind,name)=>{const u=abs(url); if(!u||u.startsWith('data:')&&u.length>512) return;
            if(!seen.has(u)) seen.set(u,{url:u,kind,name:name||u.split('/').pop().split('?')[0]||kind});};
          for(const e of document.querySelectorAll('img')){ add(e.currentSrc||e.src,'image',e.alt||null);
            if(e.srcset) for(const part of e.srcset.split(',')) add(part.trim().split(/\\s+/)[0],'image',e.alt||null); }
          for(const e of document.querySelectorAll('video,audio,source')) add(e.currentSrc||e.src,'video',null);
          for(const e of document.querySelectorAll('link[rel~="stylesheet"]')) add(e.href,'stylesheet',null);
          for(const e of document.querySelectorAll('link[rel~="icon"],link[rel~="apple-touch-icon"]')) add(e.href,'image',null);
          for(const e of document.querySelectorAll('script[src]')) add(e.src,'script',null);
          // CSS background images and @font-face files actually in use
          for(const e of document.querySelectorAll('*')){
            const bg=getComputedStyle(e).backgroundImage;
            if(bg&&bg!=='none') for(const m of bg.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)) add(m[1],'image',null);
          }
          try{ for(const f of document.fonts){ if(f.status==='loaded'&&f.family) seen.set('font:'+f.family+f.weight+f.style,{url:null,kind:'font',name:f.family+' '+f.style+' '+f.weight}); } }catch{}
          document.querySelectorAll('svg').forEach((s,i)=>{ if(svgs.length<40){const m=s.outerHTML; if(m.length<20000) svgs.push({name:(s.getAttribute('aria-label')||s.id||'svg-'+i),markup:m});} });
          const assets=[...seen.values()].slice(0,400);
          const byKind={}; for(const a of assets) byKind[a.kind]=(byKind[a.kind]||0)+1;
          return {pageUrl:location.href,assets,inlineSvgs:svgs,summary:{byKind,total:assets.length,inlineSvgCount:svgs.length}};
        })()`,
        returnByValue: true,
      });
      const v = r.result?.value || { assets: [], inlineSvgs: [] };
      const after = (await cmd(p.tabId, 'Page.getFrameTree'))?.frameTree?.frame || {};
      if (!before.loaderId || before.loaderId !== after.loaderId) throw new Error('the page navigated during page_assets — call it again');
      const s = st(p.tabId);
      v.assets.forEach((a, i) => { a.id = 'a' + i; });
      s.assets = new Map(v.assets.filter((a) => a.url).map((a) => [a.id, a]));
      s.assetsDoc = { loaderId: after.loaderId, origin: after.securityOrigin || null };
      if (p.kinds && p.kinds.length) v.assets = v.assets.filter((a) => p.kinds.includes(a.kind));
      return v;
    }
    case 'fetchAssets': {
      // Fetch asset BYTES and hand them back for the host to write.
      //
      // This deliberately does not use chrome.downloads. That API drives the browser's user-facing
      // download machinery, which means the user's own "ask where to save each file" setting opens a
      // native save panel per asset — and nobody is there to answer it during an automated bundle.
      // Fetching here and writing in the host has no UI, no permission gate, and doesn't litter the
      // user's Downloads folder.
      //
      // The page chose every URL in the inventory, and this fetch runs with the extension's
      // <all_urls> reach, so it must not hand the page more than it already has. Only the page's own
      // origin gets the user's cookies, which the page could already read with its own fetch.
      // Anything else goes out without cookies, a public page can't aim it at a private address, and
      // no redirect is followed: a hop can't be checked before the browser takes it, so a
      // same-origin URL could otherwise bounce the session, or the fetch, anywhere.
      const s = st(p.tabId);
      if (!s.assets || !s.assets.size) throw new Error('no asset inventory for this tab — call page_assets first');
      await need(p.tabId);
      const frame = (await cmd(p.tabId, 'Page.getFrameTree'))?.frameTree?.frame || {};
      if (!s.assetsDoc || !frame.loaderId || frame.loaderId !== s.assetsDoc.loaderId) {
        s.assets = null; s.assetsDoc = null;
        throw new Error('the page has navigated since page_assets — call it again');
      }
      const pageOrigin = s.assetsDoc.origin;
      let pagePrivate = false;
      try { pagePrivate = isPrivateHost(new URL(pageOrigin).hostname); } catch {}
      let picked = [...s.assets.values()];
      if (p.kinds && p.kinds.length) picked = picked.filter((a) => p.kinds.includes(a.kind));
      picked = picked.filter((a) => a.url).slice(0, Math.min(p.limit || 60, 200));

      const PER_ASSET_CAP = 12 * 1024 * 1024, TOTAL_CAP = 64 * 1024 * 1024;
      const out = [], failures = [];
      let total = 0;
      for (const a of picked) {
        const fail = (reason) => failures.push({ id: a.id, url: a.url.slice(0, 120), reason });
        let u;
        try { u = new URL(a.url); } catch { fail('not a valid URL'); continue; }
        let init;
        if (u.protocol === 'data:') init = { credentials: 'omit' };
        else if (u.protocol !== 'http:' && u.protocol !== 'https:') { fail(`${u.protocol} URLs are not fetched`); continue; }
        else if (u.origin === pageOrigin) init = { credentials: 'include', redirect: 'manual' };
        else if (!pagePrivate && isPrivateHost(u.hostname)) { fail('private-network address on a public page; not fetched'); continue; }
        else init = { credentials: 'omit', redirect: 'manual' };
        try {
          const res = await fetch(u.href, init);
          if (res.type === 'opaqueredirect') { fail('the URL redirects; bundle_assets does not follow redirects'); continue; }
          if (!res.ok) { fail(`HTTP ${res.status}` + (init.credentials === 'omit' && u.protocol !== 'data:' ? " (fetched without cookies: not the page's origin)" : '')); continue; }
          const buf = new Uint8Array(await res.arrayBuffer());
          if (buf.length > PER_ASSET_CAP) { failures.push({ id: a.id, url: a.url.slice(0, 120), reason: `${(buf.length / 1e6).toFixed(1)} MB exceeds the 12 MB per-asset cap` }); continue; }
          if (total + buf.length > TOTAL_CAP) { failures.push({ id: a.id, url: a.url.slice(0, 120), reason: 'total bundle size cap (64 MB) reached' }); continue; }
          total += buf.length;
          out.push({ id: a.id, url: a.url.slice(0, 300), kind: a.kind, name: a.name || 'asset',
            contentType: res.headers.get('content-type') || null, bytes: buf.length, b64: bytesToB64(buf) });
        } catch (e) { failures.push({ id: a.id, url: a.url.slice(0, 120), reason: String(e && e.message || e) }); }
      }
      return { requested: picked.length, assets: out, failures, totalBytes: total };
    }

    case 'webmcpTools': {
      // WebMCP (W3C proposal): a page publishes its own semantic tools. When one covers the task,
      // calling it beats driving the UI entirely.
      //
      // Agent-side surface is document.modelContext.getTools() / .executeTool(tool, params). The
      // spec moved from navigator to document, and the MCP-B polyfill still ships the older
      // listTools/callTool pair, so probe both rather than betting on either.
      await need(p.tabId);
      const r = await pageWorldEval({ tabId: p.tabId }, {
        expression: `(async()=>{
          const ctx = (typeof document!=='undefined'&&document.modelContext)
                   || (typeof navigator!=='undefined'&&navigator.modelContext) || null;
          const surface = (typeof document!=='undefined'&&document.modelContext) ? 'document.modelContext'
                        : (typeof navigator!=='undefined'&&navigator.modelContext) ? 'navigator.modelContext' : null;
          let tools=[], error=null;
          if(ctx){
            try{
              // also reach tools registered inside cross-origin iframes on this page
              const origins=[...new Set([...document.querySelectorAll('iframe[src]')]
                .map(f=>{try{return new URL(f.src).origin}catch{return null}}).filter(Boolean))];
              let t;
              if(ctx.getTools) t = await (origins.length ? ctx.getTools({fromOrigins:origins}).catch(()=>ctx.getTools()) : ctx.getTools());
              else if(ctx.listTools) t = await ctx.listTools();
              else t = ctx.tools;
              if(Array.isArray(t)) tools=t;
              else if(t&&Array.isArray(t.tools)) tools=t.tools;
            }catch(e){ error=String(e&&e.message||e); }
          }
          const declarative=[...document.querySelectorAll('[toolname]')].map(e=>({
            name:e.getAttribute('toolname'), description:e.getAttribute('tooldescription')||null,
            autoSubmit:e.hasAttribute('toolautosubmit'), declarative:true,
            fields:[...e.querySelectorAll('input,select,textarea')].map(i=>({
              name:i.name||i.id||null, type:i.type||i.tagName.toLowerCase(), required:!!i.required,
              description:i.getAttribute('toolparamdescription')||null,
            })).filter(f=>f.name),
          })).filter(t=>t.name);
          return { supported: !!ctx || declarative.length>0, surface, ...(error?{error}:{}),
                   tools: tools.map(t=>({name:t.name,description:t.description||null,
                                         inputSchema:t.inputSchema||t.input_schema||null})),
                   declarative };
        })()`,
        awaitPromise: true, returnByValue: true,
      });
      return r.result?.value || { supported: false, tools: [], declarative: [] };
    }
    case 'webmcpCall': {
      await need(p.tabId);
      // executeTool takes the registered tool OBJECT, not its name — so discovery and invocation
      // have to happen inside one evaluation; the object cannot survive the CDP boundary.
      const r = await pageWorldEval({ tabId: p.tabId }, {
        expression: `(async()=>{
          const ctx=(document.modelContext)||(navigator.modelContext)||null;
          if(!ctx) throw new Error('this page does not expose WebMCP tools');
          const name=${JSON.stringify(String(p.name || ''))}, args=${JSON.stringify(p.arguments || {})};
          if(ctx.getTools&&ctx.executeTool){
            const origins=[...new Set([...document.querySelectorAll('iframe[src]')]
              .map(f=>{try{return new URL(f.src).origin}catch{return null}}).filter(Boolean))];
            const tools=await (origins.length ? ctx.getTools({fromOrigins:origins}).catch(()=>ctx.getTools()) : ctx.getTools());
            const tool=(tools||[]).find(t=>t.name===name);
            if(!tool) throw new Error('no WebMCP tool named "'+name+'" on this page (have: '+(tools||[]).map(t=>t.name).join(', ')+')');
            // the typings say params is a string; the reference agent passes the object — try both
            try { return await ctx.executeTool(tool,args); }
            catch(e){ return await ctx.executeTool(tool,JSON.stringify(args)); }
          }
          if(ctx.callTool) return await ctx.callTool({name,arguments:args}); // MCP-B polyfill
          throw new Error('this page exposes modelContext but neither executeTool nor callTool');
        })()`,
        awaitPromise: true, returnByValue: true, userGesture: true,
      });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'WebMCP call failed');
      return { result: r.result?.value ?? null };
    }

    default: throw new Error('unknown method: ' + method);
  }
}

// ---- event buffering ----
const FAILED_BODY = 6000;
const frameLines = trace => (trace?.callFrames || []).slice(0, 12).map(({ functionName, url, lineNumber, columnNumber }) => ({ name: functionName, url, line: lineNumber, column: columnNumber }));
const deepTrace = trace => frameLines(trace).concat(trace?.parent ? frameLines(trace.parent) : []).slice(0, 20);
const previewText = preview => {
  const part = ({ name, value, type, valuePreview }) => (preview.subtype === 'array' ? '' : name + ': ') + (valuePreview ? previewText(valuePreview) : type === 'string' ? JSON.stringify(value) : value);
  const inside = (preview.properties || []).map(part).join(', ') + (preview.overflow ? ', …' : '');
  return preview.subtype === 'array' ? `[${inside}]` : preview.subtype === 'error' ? preview.description : `${preview.description && preview.description !== 'Object' ? preview.description + ' ' : ''}{${inside}}`;
};
const loggedText = args => {
  const texts = (args || []).map(each => (each.type === 'string' ? each.value : each.subtype === 'error' || !each.preview ? String(each.unserializableValue ?? each.value ?? each.description ?? each.type) : previewText(each.preview)));
  if (!/%[sdifoOc]/.test(texts[0] || '')) return texts.join(' ');
  const rest = texts.slice(1);
  return [texts[0].replace(/%([sdifoOc%])/g, (whole, kind) => (kind === '%' ? '%' : kind === 'c' ? (rest.shift(), '') : rest.length ? rest.shift() : whole)), ...rest].join(' ');
};
function recordForDevelopers(tabId, s, source, method, params) {
  const { log, requests } = s.dev;
  const write = entry => {
    log.push({ sequence: s.evSeq, at: Date.now(), ...entry });
    if (log.length > 1500) log.shift();
  };
  const key = (source.sessionId || '') + params?.requestId;
  if (method === 'Runtime.consoleAPICalled') {
    if (/^(clear|startGroup|startGroupCollapsed|endGroup|profile|profileEnd)$/.test(params.type)) return;
    const entry = { kind: 'console', level: params.type, text: loggedText(params.args).slice(0, 8000), trace: deepTrace(params.stackTrace) };
    write(entry);
    const deep = (params.args || []).filter(({ objectId, subtype, preview }) => objectId && preview && !/^(error|node|promise|proxy|weakmap|weakset)$/.test(subtype) && (preview.overflow || preview.properties?.some(({ type, value }) => type === 'object' && value !== 'null')));
    const kept = log.at(-1);
    if (deep.length && deep.length < 6) kept.saving = Promise.all(deep.map(async arg => {
      const { result } = await rawCmd(source, 'Runtime.callFunctionOn', { objectId: arg.objectId, returnByValue: true, functionDeclaration: 'function() { try { return (this instanceof Map ? "Map " + JSON.stringify([...this]) : this instanceof Set ? "Set " + JSON.stringify([...this]) : JSON.stringify(this)).slice(0, 4000); } catch { return ""; } }' });
      if (result?.value) Object.assign(arg, { type: 'string', value: result.value });
    })).then(() => { kept.text = loggedText(params.args).slice(0, 8000); }, () => {});
  } else if (method === 'Runtime.exceptionThrown') {
    const { exception, text, url, lineNumber, columnNumber, stackTrace } = params.exceptionDetails || {};
    const trace = deepTrace(stackTrace);
    write({ kind: 'exception', level: 'error', id: params.exceptionDetails?.exceptionId, text: ((/in promise/.test(text || '') ? 'Unhandled rejection: ' : '') + (exception?.description || (exception?.value !== undefined ? String(exception.value) : exception?.preview ? previewText(exception.preview) : text) || 'exception')).slice(0, 8000), trace: trace.length ? trace : url ? [{ name: '', url, line: lineNumber, column: columnNumber }] : [] });
  } else if (method === 'Runtime.exceptionRevoked') {
    const found = log.findLast(entry => entry.id === params.exceptionId);
    if (found) found.revoked = true;
  } else if (method === 'Log.entryAdded') {
    const { level, source: from, text, url, networkRequestId, lineNumber } = params.entry || {};
    if (level === 'verbose' || from === 'violation') return;
    write({ kind: 'browser', level: level === 'info' ? 'info' : level, text: String(text).slice(0, 2000), url, request: networkRequestId, trace: url && lineNumber != null && from !== 'network' ? [{ name: '', url, line: lineNumber, column: 0 }] : [] });
  } else if (method === 'Network.requestWillBeSent') {
    if (/^data:|^blob:|^chrome-extension:/.test(params.request.url)) return;
    const old = requests.get(key);
    if (old && params.redirectResponse) {
      requests.delete(key);
      requests.set(key + '>' + s.evSeq, { ...old, status: params.redirectResponse.status, responseHeaders: params.redirectResponse.headers, ended: params.timestamp, done: true, redirectedTo: params.request.url });
    }
    const request = { sequence: s.evSeq, at: Date.now(), requestId: params.requestId, sessionId: source.sessionId, url: params.request.url, method: params.request.method, type: params.type, started: params.timestamp, headers: params.request.headers, payload: params.request.postData?.slice(0, 20000), hasPayload: !!params.request.hasPostData, initiator: params.initiator?.type, trace: deepTrace(params.initiator?.stack), loaderId: params.loaderId, document: params.type === 'Document' && !source.sessionId && params.frameId === s.topFrameId };
    if (request.hasPayload && request.payload == null) rawCmd(source, 'Network.getRequestPostData', { requestId: params.requestId }).then(answer => (request.payload = answer.postData?.slice(0, 20000)), () => {});
    requests.set(key, request);
    if (requests.size > 1200) requests.delete(requests.keys().next().value);
  } else if (method === 'Network.requestWillBeSentExtraInfo') {
    const request = requests.get(key);
    if (request) request.headers = params.headers;
  } else if (method === 'Network.responseReceivedExtraInfo') {
    const request = requests.get(key);
    if (request) {
      request.extraHeaders = params.headers;
      if (params.statusCode === 304) request.revalidated = true;
    }
  } else if (method === 'Network.requestServedFromCache') {
    const request = requests.get(key);
    if (request) request.cached = 'memory';
  } else if (method === 'Network.responseReceived') {
    const request = requests.get(key);
    if (!request) return;
    const { status, statusText, headers, mimeType, fromDiskCache, fromServiceWorker, protocol, timing, remoteIPAddress } = params.response;
    Object.assign(request, { status, statusText, responseHeaders: headers, mime: mimeType, protocol, remote: remoteIPAddress, type: params.type || request.type, answered: params.timestamp, timing: timing && { wait: Math.round(timing.receiveHeadersEnd - timing.sendEnd), connect: timing.connectEnd > 0 ? Math.round(timing.connectEnd - timing.connectStart) : 0 } });
    if (fromDiskCache) request.cached = 'disk';
    if (fromServiceWorker) request.cached = 'service worker';
  } else if (method === 'Network.loadingFinished') {
    const request = requests.get(key);
    if (!request) return;
    Object.assign(request, { done: true, ended: params.timestamp, size: params.encodedDataLength, doneSequence: s.evSeq });
    if (request.status >= 400 && /^(XHR|Fetch|Document)$/.test(request.type || '')) {
      request.saving = rawCmd(source, 'Network.getResponseBody', { requestId: params.requestId }).then(({ body, base64Encoded }) => {
        if (!base64Encoded) request.body = body.slice(0, FAILED_BODY);
      }, () => {}).finally(() => delete request.saving);
    }
  } else if (method === 'Network.loadingFailed') {
    const request = requests.get(key);
    if (request) Object.assign(request, { done: true, ended: params.timestamp, doneSequence: s.evSeq, failure: params.canceled ? 'canceled' : params.corsErrorStatus?.corsError ? 'CORS: ' + params.corsErrorStatus.corsError : params.blockedReason ? 'blocked: ' + params.blockedReason : params.errorText });
  } else if (method === 'Network.webSocketCreated') {
    requests.set(key, { sequence: s.evSeq, at: Date.now(), requestId: params.requestId, url: params.url, method: 'WS', type: 'WebSocket', started: 0, done: false, socket: true, messages: [] });
  } else if (method === 'Network.webSocketFrameSent' || method === 'Network.webSocketFrameReceived') {
    const socket = requests.get(key);
    if (!socket) return;
    socket.messages.push({ at: Date.now(), from: method.endsWith('Sent') ? 'page' : 'server', text: String(params.response?.payloadData).slice(0, 2000) });
    if (socket.messages.length > 200) socket.messages.shift();
  } else if (method === 'Network.webSocketFrameError' || method === 'Network.webSocketClosed') {
    const socket = requests.get(key);
    if (socket) Object.assign(socket, method.endsWith('Error') ? { failure: params.errorMessage } : { done: true, doneSequence: s.evSeq });
  } else if (method === 'Page.frameNavigated' && !source.sessionId && !params.frame?.parentId) {
    write({ kind: 'document', level: 'info', text: params.frame.url, loaderId: params.frame.loaderId });
  } else if (method === 'Fetch.requestPaused') answerMocked(source, s, params);
}
const globToTest = glob => new RegExp(glob.includes('*') ? '^' + glob.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$' : glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
async function answerMocked(source, s, { requestId, request }) {
  const rule = (s.dev.mocks || []).findLast(each => (!each.method || each.method.toUpperCase() === request.method) && (each.left == null || each.left > 0) && globToTest(each.url).test(request.url));
  const send = (method, params) => rawCmd(source, method, { requestId, ...params }).catch(() => {});
  if (!rule) return send('Fetch.continueRequest', {});
  rule.hits = (rule.hits || 0) + 1;
  if (rule.left != null) rule.left--;
  if (rule.delay) await pause(rule.delay);
  if (rule.fail) return send('Fetch.failRequest', { errorReason: rule.fail === true ? 'ConnectionRefused' : rule.fail });
  if (rule.body == null && rule.status == null) return send('Fetch.continueRequest', {});
  const text = typeof rule.body === 'string' ? rule.body : JSON.stringify(rule.body ?? {});
  const headers = { 'content-type': typeof rule.body === 'string' && !/^\s*[[{]/.test(rule.body) ? 'text/plain; charset=utf-8' : 'application/json', 'access-control-allow-origin': '*', ...rule.headers };
  return send('Fetch.fulfillRequest', { responseCode: rule.status || 200, responseHeaders: Object.entries(headers).map(([name, value]) => ({ name, value: String(value) })), body: bytesToB64(new TextEncoder().encode(text)) });
}
chrome.debugger.onEvent.addListener((source, cdpMethod, cdpParams) => {
  const tabId = source.tabId; if (tabId == null) return;
  const s = state.get(tabId); if (!s) return;
  if (cdpMethod === 'Page.screencastFrame') {
    s.onFrame?.(cdpParams);
    return;
  }
  if (cdpMethod === 'Page.downloadWillBegin') s.begun = [...(s.begun || []).slice(-49), { guid: cdpParams.guid, url: cdpParams.url, name: cdpParams.suggestedFilename || cdpParams.url }];
  if (!s.events) { s.events = []; s.evSeq = 0; }
  if (cdpParams?.request?.postData?.length > 4000) cdpParams = { ...cdpParams, request: { ...cdpParams.request, postData: cdpParams.request.postData.slice(0, 4000), postDataCut: true } };
  s.events.push({ sequence: ++s.evSeq, method: cdpMethod, params: cdpParams, ...(source.sessionId ? { sessionId: source.sessionId } : {}) });
  if (s.events.length > (s.dev ? 4000 : 1000)) { s.events.shift(); s.evTruncated = true; }
  if (s.dev) recordForDevelopers(tabId, s, source, cdpMethod, cdpParams);
  watchTab(s, tabId, cdpMethod, cdpParams, !source.sessionId);
  if (cdpMethod === 'Runtime.executionContextCreated' || cdpMethod === 'Runtime.executionContextDestroyed' || cdpMethod === 'Runtime.executionContextsCleared') {
    if (!s.contexts) s.contexts = new Map();
    const key = source.sessionId || 'main';
    if (!s.contexts.has(key)) s.contexts.set(key, new Map());
    const m = s.contexts.get(key);
    if (cdpMethod === 'Runtime.executionContextCreated') m.set(cdpParams.context.id, cdpParams.context);
    else if (cdpMethod === 'Runtime.executionContextDestroyed') m.delete(cdpParams.executionContextId);
    else m.clear();
  }
  if (cdpMethod === 'Runtime.consoleAPICalled') {
    s.console.push({ level: cdpParams.type, text: (cdpParams.args || []).map(a => a.value ?? a.description ?? '').join(' '), ts: cdpParams.timestamp });
    if (s.console.length > 500) s.console.shift();
  } else if (cdpMethod === 'Runtime.exceptionThrown') {
    s.console.push({ level: 'error', text: cdpParams.exceptionDetails?.exception?.description || cdpParams.exceptionDetails?.text || 'exception' });
    if (s.console.length > 500) s.console.shift();
  } else if (cdpMethod === 'Network.requestWillBeSent') {
    s.network.set(cdpParams.requestId, { requestId: cdpParams.requestId, url: cdpParams.request?.url, method: cdpParams.request?.method, ...(cdpParams.request?.postData ? { sent: cdpParams.request.postData.slice(0, 20000) } : {}) });
    if (s.network.size > 1000) s.network.delete(s.network.keys().next().value);
    s.lastRequestTs = Date.now(); // for networkidle in waitFor
  } else if (cdpMethod === 'Network.responseReceived') {
    const e = s.network.get(cdpParams.requestId); if (e) { e.status = cdpParams.response?.status; e.type = cdpParams.type; }
    // Cloudflare marks the document it serves in place of the page with this header.
    // Only the top frame's document (its frameId equals the loaderId's frame — an in-process
    // iframe's document arrives on this same session and must not clear the hint).
    if (cdpParams.type === 'Document' && !source.sessionId && (!cdpParams.frameId || !s.topFrameId || cdpParams.frameId === s.topFrameId)) {
      const h = cdpParams.response?.headers || {};
      const mitigated = h['cf-mitigated'] || h['Cf-Mitigated'];
      // Tied to the document it came with (loaderId): a later document replaces it, and while the
      // debugger is detached the hint only stands if the tab still shows that same document.
      if (mitigated) s.challengeHint = { vendor: 'cloudflare', signal: 'cf-mitigated: ' + mitigated, ts: Date.now(), loaderId: cdpParams.loaderId || null, url: cdpParams.response?.url || null };
      else if (s.challengeHint) s.challengeHint = null;
    }
  } else if (cdpMethod === 'Page.javascriptDialogOpening') {
    s.dialog = { type: cdpParams.type, message: cdpParams.message, defaultPrompt: cdpParams.defaultPrompt };
    if (cdpParams.type !== 'beforeunload' && dialogOpened(s, tabId, cdpParams)) s.dialog = null;
    else if (cdpParams.type === 'beforeunload' && (Date.now() - (s.leavingTs || 0) < 10000 || !ownerOf(tabId)[0])) { cmd(tabId, 'Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); s.dialog = null; }
    else if (s.dialogWaiters) for (const w of [...s.dialogWaiters]) w(s.dialog);
  } else if (cdpMethod === 'Page.javascriptDialogClosed') {
    s.dialog = null; s.dialogClosedAt = Date.now();
  } else if (cdpMethod === 'Log.entryAdded') {
    // Network and browser-intervention errors (failed loads, CSP, mixed content). This is the part
    // of the old console stream that needs no Runtime domain.
    const e = cdpParams.entry || {};
    if (e.level === 'error' || e.level === 'warning') {
      s.console.push({ level: e.level, text: (e.source ? e.source + ': ' : '') + (e.text || ''), ts: e.timestamp, ...(e.url ? { url: e.url } : {}) });
      if (s.console.length > 500) s.console.shift();
    }
  } else if (cdpMethod === 'Page.frameStartedNavigating' && !source.sessionId && (!s.topFrameId || cdpParams.frameId === s.topFrameId)) {
    s.navStartTs = Date.now();
  } else if (cdpMethod === 'Page.windowOpen' || (cdpMethod === 'Page.frameRequestedNavigation' && /^new/.test(cdpParams.disposition || ''))) {
    if (s.lastActionTs && Date.now() - s.lastActionTs < ADOPT_WINDOW_MS) noteAgentOpen(cdpParams.url);
  } else if ((cdpMethod === 'Page.frameRequestedNavigation' || cdpMethod === 'Page.frameStartedLoading') && !source.sessionId && (!s.topFrameId || cdpParams.frameId === s.topFrameId)) {
    s.navStartTs = Date.now();
  } else if (cdpMethod === 'Page.navigatedWithinDocument' && !source.sessionId && (!s.topFrameId || cdpParams.frameId === s.topFrameId)) {
    s.navCommitTs = Date.now(); s.commitUrl = cdpParams.url;
    if (s.commitWaiters) { for (const w of s.commitWaiters) w(); s.commitWaiters = []; }
  } else if (cdpMethod === 'Page.frameNavigated') {
    if (!cdpParams.frame?.parentId && !source.sessionId) { s.leavingTs = 0; s.empty = /^(about:blank)?$/.test(cdpParams.frame?.url ?? '-'); s.topFrameId = cdpParams.frame?.id; s.navCommitTs = Date.now(); s.commitUrl = (cdpParams.frame?.url || '') + (cdpParams.frame?.urlFragment || ''); if (s.commitWaiters) { for (const w of s.commitWaiters) w(); s.commitWaiters = []; } }
    // A new document in some frame: the isolated world we made in its old document is gone.
    if (s.worlds) { s.worlds.delete(source.sessionId || 'main'); s.worlds.delete('main:' + (source.sessionId || 'main')); }
    if (!cdpParams.frame?.parentId) {
      s.assets = null; s.assetsDoc = null;
      if (s.contexts) s.contexts.delete('main');
    }
  } else if (cdpMethod === 'Target.attachedToTarget') {
    // A cross-origin child frame attached. Enable its domains, resolve its owner <iframe> in the
    // parent (needed for coordinate translation), and recurse auto-attach for nested frames.
    const child = { tabId, sessionId: cdpParams.sessionId };
    (async () => {
      for (const d of ['DOM', 'Accessibility', 'Page']) await cmd(child, d + '.enable').catch(() => {});
      let ownerBackendNodeId = null;
      try {
        const frameId = (await cmd(child, 'Page.getFrameTree'))?.frameTree?.frame?.id;
        if (frameId) ownerBackendNodeId = (await cmd(source, 'DOM.getFrameOwner', { frameId }))?.backendNodeId ?? null;
      } catch {}
      s.frames.set(cdpParams.sessionId, { parentSession: source, ownerBackendNodeId, url: cdpParams.targetInfo?.url });
      if (s.consoleOn) await cmd(child, 'Runtime.enable').catch(() => {});
      if (s.dev) await cmd(child, 'Network.enable').catch(() => {});
      await cmd(child, 'Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe', exclude: false }] }).catch(() => {});
    })();
  } else if (cdpMethod === 'Target.detachedFromTarget') {
    s.frames.delete(cdpParams.sessionId);
    if (s.worlds) s.worlds.delete(cdpParams.sessionId);
  }
});
const debuggerGone = (source, reason) => {
  if (source.tabId == null) return;
  if (reason === 'canceled_by_user') setTrouble(source.tabId, 'bar', 'the user closed the browser\'s "is debugging this browser" bar, which took control of the tab away');
  state.delete(source.tabId);
};
chrome.debugger.onDetach.addListener(debuggerGone);

// Popup ↔ worker channel for secure credential entry. Secret values arrive here and go straight to
// the page fill (fillCredentials); they are never logged or forwarded to the host/MCP side.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return; // only our own popup/pages — never another extension or (absent externally_connectable) a web page
  if (!msg || !msg.token) return;
  const pend = pendingCredentials.get(msg.token);
  if (msg.type === 'cbb-cred-getspec') { sendResponse(pend ? pend.spec : { error: 'This request expired.' }); return; }
  if (!pend) { sendResponse({ status: 'expired' }); return; }
  if (msg.type === 'cbb-cred-cancel') { pend.finish('declined'); sendResponse({ status: 'declined' }); return; }
  if (msg.type === 'cbb-cred-submit') {
    (async () => {
      let status; try { status = await fillCredentials(pend, msg.values || {}); } catch { status = 'submission_failed'; }
      pend.finish(status);
      sendResponse({ status });
    })();
    return true; // async response
  }
});
