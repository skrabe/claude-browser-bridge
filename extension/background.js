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
  if (!s) { s = { refs: new Map(), seq: 0, console: [], network: new Map(), domains: new Set(), frames: new Map(), ax: null }; state.set(tabId, s); }
  return s;
}
// Which tabs the agent opened.
//
// This cannot live only in `state`: an MV3 service worker is evicted routinely, and when it comes
// back that map is empty — so tab_close would refuse to close a tab the agent itself had opened,
// orphaning it in the user's window with no way to clean up.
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
//      indefinitely. Expiry only ever makes tab_close refuse — it fails in the safe direction.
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

// ---- browser organization (browser_manage) ----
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
const DIALOG_SAFE = new Set(['handleDialog', 'getDialog', 'pageStatus', 'getInfo', 'getUserTabs', 'release', 'closeAgentTab', 'createTab', 'claimTab', 'activateTab', 'readConsole', 'readNetwork', 'cdpEvents', 'listDownloads', 'waitDownload', 'saveUrl', 'begunDownloads', 'listFrames', 'developerLog', 'developerRequest', 'browserManage', 'peekTab', 'reloadExtension']);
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

// ---- stealth: our own JS world ----
//
// The Runtime domain is the loudest thing a CDP client can turn on. With it enabled, every
// console.* call on the page is serialized for the debugger — which reads getters on the logged
// objects (the classic "is a debugger listening" bait) and makes logging a large object measurably
// slower. So Runtime is never enabled. Instead every evaluation runs in an isolated world: a
// separate JS global over the same DOM, created per frame with Page.createIsolatedWorld. Page
// scripts cannot see anything we define there, and we get a stable contextId without the
// executionContextCreated events Runtime.enable would have given us.
//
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
    // Without the Runtime domain, V8 installs a named binding only into worlds that exist when
    // addBinding is called. Re-adding it here covers every world created later (each navigation).
    if (s.userRec) await rawCmd(dbg, 'Runtime.addBinding', { name: '__cbbUserEvent', executionContextName: WORLD }).catch(() => {});
    return executionContextId;
  })();
  s.worlds.set(key, pending);
  try { return await pending; } catch (e) { s.worlds.delete(key); throw e; }
}
// The isolated world for one child frame in a session. Keyed by frame id, so it is created once per
// child document; a stale id is dropped and recreated on the next miss.
const frameWorldKey = (dbg, frameId) => (typeof dbg === 'number' ? 'main' : worldKey(dbg)) + '#' + frameId;
async function worldForFrame(dbg, frameId) {
  const d = typeof dbg === 'number' ? { tabId: dbg } : dbg;
  const s = st(d.tabId);
  if (!s.worlds) s.worlds = new Map();
  const key = frameWorldKey(dbg, frameId);
  const hit = s.worlds.get(key);
  if (hit) return hit;
  const pending = rawCmd(d, 'Page.createIsolatedWorld', { frameId, worldName: WORLD, grantUniveralAccess: false }).then((r) => r.executionContextId);
  s.worlds.set(key, pending);
  try { return await pending; } catch (e) { s.worlds?.delete(key); throw e; }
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
    if (!wasOn) {
      await rawCmd(dbg, 'Runtime.disable').catch(() => {});
      // Runtime.disable drops stored bindings; put the recorder's back.
      if (s.userRec) await rawCmd(dbg, 'Runtime.addBinding', { name: '__cbbUserEvent', executionContextName: WORLD }).catch(() => {});
    }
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
      s.attached = true; s.paused = false;
      if (ownerOf(tabId)[0]) chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
      rawCmd({ tabId }, 'Page.enable').catch(() => {});
      rawCmd({ tabId }, 'Page.addScriptToEvaluateOnNewDocument', { source: PRINT_GUARD, runImmediately: true }).catch(() => {});
      s.savesHere = false;
      isAgentTab(tabId).then((own) => own && saveHere(tabId)).catch(() => {});
      rawCmd({ tabId }, 'Page.getFrameTree').then((r) => { s.topFrameId = r?.frameTree?.frame?.id; s.empty = /^(about:blank)?$/.test(r?.frameTree?.frame?.url ?? '-'); }).catch(() => {});
      try {
        // No Runtime here — see "stealth: our own JS world". Log carries network and
        // intervention errors without serializing the page's own console calls.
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
  const s = state.get(tabId);
  if (s?.detaching) await s.detaching; // a handoff detach still in flight would race the attach
  if (!state.get(tabId)?.attached) await attach(tabId);
}
// Let go of the debugger without forgetting the tab. Refs (backendNodeIds) stay valid for the
// document, so work resumes where it stopped once need() re-attaches.
function pauseTab(tabId, { keepHint = false } = {}) {
  const s = state.get(tabId);
  if (!s) return Promise.resolve();
  s.paused = true;
  const hint = keepHint ? s.challengeHint : null;
  // Mark detached up front: everything that reads `attached` while the handoff runs (challenge
  // detection, the next need()) must treat the tab as detached even before the callback lands.
  const was = s.attached; s.attached = false; s.worlds = null; s.contexts = null; s.frames = new Map(); s.challengeHint = hint;
  // Debugger-scoped work does not survive a detach; say so rather than leave flags that lie.
  s.tracing = null; s.userRec = null; s.consoleOn = false; s.pointer = null;
  if (!was) return Promise.resolve();
  s.detaching = new Promise((res) => chrome.debugger.detach({ tabId }, () => { void chrome.runtime.lastError; s.detaching = null; res(); }));
  return s.detaching;
}

// ---- page geometry + attributes, in one CDP call ----
//
// The accessibility tree knows what an element IS but not where it sits or what is painted over it,
// so on its own it will happily offer you a button that a cookie modal is covering. DOMSnapshot
// answers all of that at once — bounds, paint order, attributes and the styles we need to tell a
// real occluder from a transparent one — for the price of a single round trip.
const OCCLUSION_STYLES = ['background-color', 'opacity', 'cursor'];

// ---- emulation + performance ----
// Network presets are Puppeteer's PredefinedNetworkConditions, which are what DevTools' throttling
// menu uses: bytes/second and milliseconds.
const NETWORK_PRESETS = {
  'offline': { offline: true, downloadThroughput: 0, uploadThroughput: 0, latency: 0 },
  'slow 3g': { offline: false, downloadThroughput: 50000, uploadThroughput: 50000, latency: 2000 },
  'fast 3g': { offline: false, downloadThroughput: 180000, uploadThroughput: 84375, latency: 562.5 },
  'slow 4g': { offline: false, downloadThroughput: 180000, uploadThroughput: 84375, latency: 562.5 },
  'fast 4g': { offline: false, downloadThroughput: 450000, uploadThroughput: 337500, latency: 75 },
  'none': { offline: false, downloadThroughput: -1, uploadThroughput: -1, latency: 0 },
};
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
// Framework click handlers (React onClick, Vue @click) leave no trace in the DOM or the a11y tree.
// DevTools' console helper getEventListeners is not reachable through chrome.debugger — it is a
// frontend helper, not part of V8's command-line API — so this uses the CDP primitive behind it,
// DOMDebugger.getEventListeners, one object at a time. Bounded by only asking about the role-less
// elements read_page already parked as promotion candidates, and capped.
const CLICKY_EVENTS = new Set(['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']);
async function harvestListenerBids(tabId, candidateBids) {
  const bids = new Set();
  const list = [...candidateBids].slice(0, 150);
  await Promise.all(list.map(async (bid) => {
    let objectId = null;
    try {
      objectId = (await cmd(tabId, 'DOM.resolveNode', { backendNodeId: bid })).object.objectId;
      // pierce:true reports listeners from every world; our object comes from the isolated one,
      // while the page's handlers live in its main world.
      const { listeners } = await cmd(tabId, 'DOMDebugger.getEventListeners', { objectId, depth: 0, pierce: true });
      if ((listeners || []).some((l) => CLICKY_EVENTS.has(l.type))) bids.add(bid);
    } catch {}
    if (objectId) cmd(tabId, 'Runtime.releaseObject', { objectId }).catch(() => {});
  }));
  return bids;
}

// Installed in every document while recording the user. Captures clicks, the final value of each
// edited field (keystrokes coalesced at change/blur), select changes, Enter, and form submits;
// computes a durable locator for the target on the spot. Password values are never captured.
const USER_RECORDER = `(() => {
  if (window.__cbbUserRecStop) return;
  const send = (e) => { try { window.__cbbUserEvent(JSON.stringify(e)); } catch {} };
  const uniq = (sel) => { try { return document.querySelectorAll(sel).length === 1; } catch { return false; } };
  const esc = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : v);
  const label = (el) => {
    const a = el.getAttribute('aria-label'); if (a) return a.trim();
    if (el.labels && el.labels[0]) { let t = el.labels[0].textContent || ''; const own = el.textContent || ''; if (own && t.includes(own)) t = t.replace(own, ''); t = t.replace(/\\s+/g, ' ').trim(); if (t) return t.slice(0, 80); }
    const t = (el.innerText || el.textContent || el.value || el.getAttribute('placeholder') || el.getAttribute('title') || '').replace(/\\s+/g, ' ').trim();
    return t.slice(0, 80);
  };
  const roleOf = (el) => el.getAttribute('role') || ({ A: 'link', BUTTON: 'button', SELECT: 'combobox', TEXTAREA: 'textbox', INPUT: ({ checkbox: 'checkbox', radio: 'radio', submit: 'button', button: 'button' })[(el.type || '').toLowerCase()] || 'textbox' })[el.tagName] || null;
  const locator = (el) => {
    const tid = el.getAttribute('data-testid') || el.getAttribute('data-test-id') || el.getAttribute('data-test');
    if (tid && uniq('[data-testid="' + tid + '"]')) return { selector: '[data-testid="' + tid + '"]' };
    if (el.id && !/^[0-9]|:r[0-9a-z]+:|^[0-9a-f]{8,}$/i.test(el.id) && uniq('#' + esc(el.id))) return { selector: '#' + esc(el.id) };
    const name = el.getAttribute('name'); const tag = el.tagName.toLowerCase();
    if (name && uniq(tag + '[name="' + name + '"]')) return { selector: tag + '[name="' + name + '"]' };
    const href = el.getAttribute('href'); if (href && uniq('a[href="' + href + '"]')) return { selector: 'a[href="' + href + '"]' };
    const r = roleOf(el), l = label(el); if (r && l) return { role: r, name: l };
    return { fragile: true, hint: tag + ' "' + l + '"' };
  };
  const PROSE = new Set(['P','H1','H2','H3','H4','H5','H6','LI','UL','OL','MAIN','ARTICLE','SECTION','BODY','HTML','TD','TH','BLOCKQUOTE','PRE','CODE','FIGCAPTION','LEGEND','TIME','EM','STRONG','B','I','SMALL']);
  // A framework-handled <div> shows no sign of being a control, so the fallback keeps it; a click
  // that lands on prose or a layout container is the user reading, not acting, and is dropped.
  const control = (el) => { if (!el || !el.closest) return null; const c = el.closest('button, a, [role=button], [role=link], [role=menuitem], [role=tab], [role=option], [role=checkbox], [role=radio], [role=switch], input, select, textarea, summary, label, [onclick], [tabindex]'); if (c) return c;
    if (PROSE.has(el.tagName)) return null; try { if (getComputedStyle(el).cursor === 'pointer') return el; } catch {} return el.tagName === 'DIV' || el.tagName === 'SPAN' || el.tagName === 'IMG' || el.tagName === 'SVG' ? el : null; };
  const pending = new Map(); // element -> last value, flushed on change/blur
  const flush = (el) => { if (!pending.has(el)) return; const v = pending.get(el); pending.delete(el);
    send({ type: el.type === 'password' ? 'fill-secret' : 'fill', target: locator(el), label: label(el), ...(el.type === 'password' ? { field: el.name || el.id || 'password' } : { value: v }), t: Date.now() }); };
  const onClick = (ev) => { const el = control(ev.target); if (!el || !el.tagName) return; if (el.tagName === 'INPUT' && /^(text|email|search|tel|url|password|number)$|^$/.test(el.type)) return; // typing follows; the click was just focus
    for (const k of [...pending.keys()]) flush(k);
    send({ type: el.tagName === 'SELECT' ? 'noop' : 'click', target: locator(el), label: label(el), role: roleOf(el), t: Date.now() }); };
  const onInput = (ev) => { const el = ev.target; if (!el || !('value' in el) || el.tagName === 'SELECT') return; if (el.type === 'checkbox' || el.type === 'radio') return; pending.set(el, el.value); };
  const onChange = (ev) => { const el = ev.target; if (!el) return;
    if (el.tagName === 'SELECT') { send({ type: 'select', target: locator(el), label: label(el), value: el.value, t: Date.now() }); return; }
    if (el.type === 'checkbox' || el.type === 'radio') return; // the click already recorded it
    flush(el); };
  const onKey = (ev) => { if (ev.key === 'Enter' && ev.target && 'value' in ev.target) { flush(ev.target); send({ type: 'press', key: 'Enter', target: locator(ev.target), label: label(ev.target), t: Date.now() }); } };
  const onBlur = (ev) => { if (ev.target && pending.has(ev.target)) flush(ev.target); };
  const onSubmit = (ev) => { for (const k of [...pending.keys()]) flush(k); send({ type: 'submit', t: Date.now() }); };
  document.addEventListener('click', onClick, true);
  document.addEventListener('input', onInput, true);
  document.addEventListener('change', onChange, true);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('blur', onBlur, true);
  document.addEventListener('submit', onSubmit, true);
  window.__cbbUserRecStop = () => { for (const k of [...pending.keys()]) flush(k);
    document.removeEventListener('click', onClick, true); document.removeEventListener('input', onInput, true); document.removeEventListener('change', onChange, true);
    document.removeEventListener('keydown', onKey, true); document.removeEventListener('blur', onBlur, true); document.removeEventListener('submit', onSubmit, true); delete window.__cbbUserRecStop; };
  send({ type: 'document', url: location.href, t: Date.now() });
})();`;

const TRACE_CATEGORIES = ['-*', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
  'toplevel', 'blink.console', 'blink.user_timing', 'latencyInfo', 'disabled-by-default-devtools.timeline.stack', 'disabled-by-default-v8.cpu_profiler',
  'loading', 'v8.execute', 'disabled-by-default-lighthouse'];
async function domSnapshotIndex(tabId, sessionId) {
  let snap;
  try {
    snap = await cmd(dbgOf(tabId, sessionId), 'DOMSnapshot.captureSnapshot', {
      computedStyles: OCCLUSION_STYLES, includePaintOrder: true, includeDOMRects: false,
    });
  } catch { return null; }
  const S = snap.strings || [];
  const str = (i) => (i == null || i < 0 ? undefined : S[i]);
  const out = new Map();  // backendNodeId -> { tag, attrs, rect, paint, doc }
  const painted = [];     // { rect, paint, opaque } for the occlusion pass — top document only
  // Paint order is per document: a same-site iframe's nodes number their own paint from zero, and
  // their bounds sit in a different coordinate space. Mixing them in made an iframe's input look
  // buried under a top-page bar it does not touch. So occlusion is judged in the top document, and
  // a node in a child document is covered exactly when the <iframe> that holds it is.
  const ownerOfDoc = new Map(); // child document index -> owner <iframe> backendNodeId
  (snap.documents || []).forEach((doc, di) => {
    const nodes = doc.nodes || {};
    const cdi = nodes.contentDocumentIndex || {};
    (cdi.index || []).forEach((ni, k) => { const bid = (nodes.backendNodeId || [])[ni]; if (bid != null) ownerOfDoc.set(cdi.value[k], { bid, parentDoc: di }); });
  });
  for (const [di, doc] of (snap.documents || []).entries()) {
    const nodes = doc.nodes || {}, layout = doc.layout || {};
    const bids = nodes.backendNodeId || [];
    const byNodeIndex = new Map();
    for (let i = 0; i < (layout.nodeIndex || []).length; i++) {
      const ni = layout.nodeIndex[i];
      const b = (layout.bounds || [])[i];
      const paint = (layout.paintOrders || [])[i];
      if (!b || paint == null) continue;
      const rect = { x1: b[0], y1: b[1], x2: b[0] + b[2], y2: b[1] + b[3] };
      byNodeIndex.set(ni, { rect, paint });
      if (di !== 0 || b[2] <= 0 || b[3] <= 0) continue;
      // Only something you cannot see through actually hides what is behind it. A transparent
      // layout wrapper spanning the page is the common case, and treating it as an occluder marks
      // the whole page unclickable — which is exactly the false positive this guards against.
      const st = (layout.styles || [])[i] || [];
      const bg = str(st[0]) ?? '', op = str(st[1]) ?? '1';
      const opaque = !/^rgba\(.*,\s*0\)$/.test(bg) && bg !== 'transparent' && bg !== '' && parseFloat(op || '1') >= 0.8;
      byNodeIndex.get(ni).cursor = str(st[2]);
      painted.push({ rect, paint, opaque });
    }
    for (let ni = 0; ni < bids.length; ni++) {
      const bid = bids[ni];
      if (bid == null) continue;
      const attrs = {};
      const a = (nodes.attributes || [])[ni] || [];
      for (let k = 0; k + 1 < a.length; k += 2) {
        const name = str(a[k]); if (name) attrs[name] = str(a[k + 1]) ?? '';
      }
      const geo = byNodeIndex.get(ni);
      out.set(bid, { tag: (str((nodes.nodeName || [])[ni]) || '').toLowerCase(), attrs, rect: geo?.rect, paint: geo?.paint, cursor: geo?.cursor, doc: di });
    }
  }
  // The top-document <iframe> each child document ultimately sits in.
  const topOwner = (di) => { let o = ownerOfDoc.get(di), guard = 0; while (o && o.parentDoc !== 0 && guard++ < 16) o = ownerOfDoc.get(o.parentDoc); return o ? o.bid : null; };
  for (const g of out.values()) if (g.doc) g.frameOwner = topOwner(g.doc);
  return { nodes: out, painted };
}

// A disjoint union of rectangles, so an element buried under SEVERAL stacked panels is caught, not
// just one covering it outright. Capped, because each insert can fragment existing rects into four
// and a page of translucent layers would otherwise grow this without bound; past the cap it simply
// reports nothing as covered, which errs toward silence rather than a wrong warning.
const MAX_UNION_RECTS = 5000;
const rIntersects = (a, b) => !(a.x2 <= b.x1 || b.x2 <= a.x1 || a.y2 <= b.y1 || b.y2 <= a.y1);
const rContains = (a, b) => a.x1 <= b.x1 && a.y1 <= b.y1 && a.x2 >= b.x2 && a.y2 >= b.y2;
// a minus b, as up to four rectangles.
function rSplit(a, b) {
  const parts = [];
  if (a.y1 < b.y1) parts.push({ x1: a.x1, y1: a.y1, x2: a.x2, y2: b.y1 });
  if (b.y2 < a.y2) parts.push({ x1: a.x1, y1: b.y2, x2: a.x2, y2: a.y2 });
  const lo = Math.max(a.y1, b.y1), hi = Math.min(a.y2, b.y2);
  if (a.x1 < b.x1) parts.push({ x1: a.x1, y1: lo, x2: b.x1, y2: hi });
  if (b.x2 < a.x2) parts.push({ x1: b.x2, y1: lo, x2: a.x2, y2: hi });
  return parts;
}
class RectUnion {
  constructor() { this.rects = []; }
  covers(r) {
    if (!this.rects.length) return false;
    let stack = [r];
    for (const s of this.rects) {
      const next = [];
      for (const piece of stack) {
        if (rContains(s, piece)) continue;
        if (rIntersects(piece, s)) next.push(...rSplit(piece, s));
        else next.push(piece);
      }
      if (!next.length) return true; // every part of r was eaten
      stack = next;
    }
    return false;
  }
  add(r) {
    if (this.rects.length >= MAX_UNION_RECTS || this.covers(r)) return;
    let pending = [r];
    for (const s of this.rects) {
      const next = [];
      for (const piece of pending) {
        if (rIntersects(piece, s)) next.push(...rSplit(piece, s));
        else next.push(piece);
      }
      pending = next;
      if (!pending.length) return;
    }
    this.rects.push(...pending);
  }
}

// Which nodes are buried? Walk paint order from the top down: everything at one level is tested
// against what is already above it before any of that level is added, so siblings never occlude
// each other.
function occludedNodes(geo) {
  const covered = new Set();
  if (!geo) return covered;
  const levels = new Map();
  for (const p of geo.painted) {
    if (!levels.has(p.paint)) levels.set(p.paint, []);
    levels.get(p.paint).push(p);
  }
  const union = new RectUnion();
  const byBid = new Map();
  // A zero-area box (a static <a> wrapping an absolutely placed image, say) has nothing to cover:
  // any rect "contains" a point, which used to flag such links on every page.
  for (const [bid, g] of geo.nodes) if (!g.doc && g.rect && g.paint != null && g.rect.x2 > g.rect.x1 && g.rect.y2 > g.rect.y1) byBid.set(bid, g);
  for (const paint of [...levels.keys()].sort((a, b) => b - a)) {
    const group = levels.get(paint);
    for (const [bid, g] of byBid) if (g.paint === paint && union.covers(g.rect)) covered.add(bid);
    for (const p of group) if (p.opaque) union.add(p.rect);
  }
  for (const [bid, g] of geo.nodes) if (g.doc && g.frameOwner != null && covered.has(g.frameOwner)) covered.add(bid);
  return covered;
}

// Chrome renders a date/time input by locale but only accepts a value in one wire format, so a model
// typing "03/15/2026" into a date field it can see as "MM/DD/YYYY" silently sets nothing. Naming the
// format it must actually type is the whole fix.
const DATE_FORMATS = { date: 'YYYY-MM-DD', month: 'YYYY-MM', week: 'YYYY-Www', time: 'HH:MM', 'datetime-local': 'YYYY-MM-DDTHH:MM' };

// ---- ref resolution ----
function refNode(tabId, ref) {
  const n = st(tabId).refs.get(ref);
  // A CSS selector passed as a ref is a natural slip (the agent just used it as `selector`); say so
  // rather than send it off to re-read the page.
  if (n == null && /^[#.\[]|[\s>:=]/.test(String(ref))) throw new Error(`"${ref}" looks like a CSS selector, not a ref — pass it as selector:${JSON.stringify(String(ref))}`);
  if (n == null) throw new Error(`unknown ref "${ref}" — take a fresh read_page/dom_query`);
  return n; // { backendNodeId, sessionId }
}
// A node inside an in-process child frame (a same-site iframe) shares the top session but lives in
// its own document. Resolving it in the top frame's world succeeds yet hands back a wrapper whose
// `document` is the TOP document, so focus checks, elementFromPoint and execCommand all act on the
// wrong page. read_page records which child frame each such node came from; resolve it there.
async function objectFor(dbg, backendNodeId, frameId) {
  if (typeof dbg === 'number') dbg = { tabId: dbg };
  if (frameId) {
    const ctx = await worldForFrame(dbg, frameId);
    try {
      const { object } = await rawCmd(dbg, 'DOM.resolveNode', { backendNodeId, executionContextId: ctx });
      return object.objectId;
    } catch (e) {
      // The child frame navigated since its world was made: drop it and make a fresh one, once.
      st(dbg.tabId).worlds?.delete(frameWorldKey(dbg, frameId));
      const fresh = await worldForFrame(dbg, frameId);
      const { object } = await rawCmd(dbg, 'DOM.resolveNode', { backendNodeId, executionContextId: fresh });
      return object.objectId;
    }
  }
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
async function refPoint(tabId, ref) { const { backendNodeId, sessionId } = refNode(tabId, ref); return absCenter(tabId, backendNodeId, sessionId); }

// ---- hit testing ----
// What the browser would actually deliver a click at this point to. Pierces open shadow roots and
// same-origin iframes so the answer names the real target, not the outer host/frame element.
const HIT_TEST_FN = `function(x,y){
  const desc=(e)=>{ if(!e) return null;
    const a=(n)=>e.getAttribute&&e.getAttribute(n)||null;
    const label=(a('aria-label')||e.title||(e.tagName==='INPUT'?(a('placeholder')||a('name')||''):'')||(e.innerText||e.textContent||'').trim()).replace(/\\s+/g,' ').slice(0,120);
    // Build the most specific selector the element actually supports, preferring stable hooks.
    // A bare tag+class is often ambiguous, so try distinguishing attributes before falling back,
    // and report how many elements the result matches so ambiguity is visible rather than assumed.
    const tag=e.tagName?e.tagName.toLowerCase():'';
    const q=(s)=>{try{return document.querySelectorAll(s).length}catch{return null}};
    const cand=[];
    if(e.id&&!/^[0-9]/.test(e.id)&&/^[\\w-]+$/.test(e.id)) cand.push('#'+CSS.escape(e.id));
    for(const at of ['data-testid','data-test-id','data-test','data-qa','name']){ const v=a(at); if(v) cand.push(tag+'['+at+'="'+CSS.escape(v)+'"]'); }
    // any other data-* attribute with a short, distinctive value
    if(e.attributes) for(const at of e.attributes){ if(/^data-/.test(at.name)&&at.value&&at.value.length<=40&&!/^data-(testid|test-id|test|qa)$/.test(at.name)) cand.push(tag+'['+at.name+'="'+CSS.escape(at.value)+'"]'); }
    const ar=a('aria-label'); if(ar&&ar.length<=60) cand.push(tag+'[aria-label="'+CSS.escape(ar)+'"]');
    if(e.classList&&e.classList.length){const c=[...e.classList].filter(c=>/^[\\w-]+$/.test(c)).slice(0,3);if(c.length)cand.push(tag+'.'+c.map(x=>CSS.escape(x)).join('.'));}
    cand.push(tag);
    let sel=cand[cand.length-1], n=q(sel);
    for(const c of cand){ const k=q(c); if(k===1){ sel=c; n=1; break; } if(k!=null&&(n==null||k<n)){ sel=c; n=k; } }
    const r=e.getBoundingClientRect?e.getBoundingClientRect():null;
    return { tag, role:a('role')||null, label:label||null, selector:sel, selectorMatches:n,
             href:a('href'), disabled:!!(e.disabled),
             box:r?{x:Math.round(r.left),y:Math.round(r.top),width:Math.round(r.width),height:Math.round(r.height)}:null };
  };
  let doc=document, el=doc.elementFromPoint(x,y), fx=x, fy=y, frames=0;
  if(!el) return { hit:null, outside:true };
  // descend through same-origin iframes and open shadow roots to the innermost real target
  for(let i=0;i<12;i++){
    if(el.shadowRoot){ const inner=el.shadowRoot.elementFromPoint(fx,fy); if(inner&&inner!==el){ el=inner; continue; } }
    if((el.tagName==='IFRAME'||el.tagName==='FRAME')&&el.contentDocument){
      const r=el.getBoundingClientRect(); const inner=el.contentDocument.elementFromPoint(fx-r.left,fy-r.top);
      if(inner){ fx-=r.left; fy-=r.top; el=inner; frames++; continue; }
    }
    break;
  }
  // the nearest clickable ancestor is usually what the user "meant" (text node inside a button)
  let act=el; for(let i=0;i<8&&act;i++){ const t=act.tagName; if(t==='A'||t==='BUTTON'||t==='INPUT'||t==='SELECT'||t==='TEXTAREA'||t==='LABEL'||act.getAttribute('role')||act.hasAttribute('onclick')||act.tabIndex>=0) break; act=act.parentElement; }
  const out={ hit:desc(el) };
  if(act&&act!==el) out.clickable=desc(act);
  if(frames) out.crossedFrames=frames;
  return out;
}`;
async function hitTest(tabId, x, y) {
  try {
    const r = await cmd(tabId, 'Runtime.evaluate', {
      expression: `(${HIT_TEST_FN})(${Number(x)},${Number(y)})`, returnByValue: true,
    });
    return r.result?.value ?? null;
  } catch { return null; } // hit-testing is advisory — never fail an action because it didn't work
}
// Same shape as a hitTest entry, for the element a ref points at — so the two are comparable.
const DESCRIBE_FN = `function(){
  const e=this,a=(n)=>e.getAttribute&&e.getAttribute(n)||null;
  const label=(a('aria-label')||e.title||(e.tagName==='INPUT'?(a('placeholder')||a('name')||''):'')||(e.innerText||e.textContent||'').trim()).replace(/\\s+/g,' ').slice(0,120);
  const r=e.getBoundingClientRect?e.getBoundingClientRect():null;
  // disabled: the browser will not deliver the click (the attribute, or a disabled fieldset).
  // ariaDisabled: only announced as disabled; the element still gets the click and may act on it.
  let dis=!!e.disabled; if(!dis&&e.closest){const fs=e.closest('fieldset[disabled]'); if(fs&&/^(BUTTON|INPUT|SELECT|TEXTAREA|OPTGROUP|OPTION)$/.test(e.tagName)){const lg=fs.querySelector(':scope>legend'); dis=!(lg&&lg.contains(e));}}
  return { tag:e.tagName?e.tagName.toLowerCase():'', role:a('role')||null, label:label||null, disabled:dis, ariaDisabled:!dis&&a('aria-disabled')==='true',
           box:r?{x:Math.round(r.left),y:Math.round(r.top),width:Math.round(r.width),height:Math.round(r.height)}:null };
}`;
async function describeNode(tabId, backendNodeId, sessionId, frameId) {
  try {
    const dbg = dbgOf(tabId, sessionId);
    const objectId = await objectFor(dbg, backendNodeId, frameId);
    const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, functionDeclaration: DESCRIBE_FN, returnByValue: true });
    return r.result?.value ?? null;
  } catch { return null; }
}
// Would a click at this point actually reach the ref's element?
//
// Judged by DOM relationship, not geometry: an overlay that covers the target CONTAINS its area, so
// an overlap test calls that a hit and misses the very case worth reporting. Whereas the element
// really under the cursor is either the target, inside it (its own label/icon), or the wrapper
// around it — anything else is something sitting on top.
const COVERED_FN = `function(x,y){
  const hit=document.elementFromPoint(x,y);
  if(!hit) return {covered:true,by:null};
  if(hit===this||this.contains(hit)||hit.contains(this)) return {covered:false};
  const a=(n)=>hit.getAttribute&&hit.getAttribute(n)||null;
  const label=(a('aria-label')||hit.title||(hit.innerText||hit.textContent||'').trim()).replace(/\\s+/g,' ').slice(0,80);
  return {covered:true,by:{tag:hit.tagName?hit.tagName.toLowerCase():'',label:label||null}};
}`;
async function checkCovered(tabId, backendNodeId, sessionId, x, y, frameId) {
  if (sessionId) return null; // cross-origin frame: the point would need frame-local coords — skip
  try {
    // A node in a same-site child frame is covered or not as its <iframe> is: the top document's
    // elementFromPoint stops at the frame element. Ask about the owner instead.
    if (frameId) backendNodeId = (await cmd(tabId, 'DOM.getFrameOwner', { frameId })).backendNodeId;
    const objectId = await objectFor(tabId, backendNodeId);
    const r = await cmd(tabId, 'Runtime.callFunctionOn', {
      objectId, functionDeclaration: COVERED_FN,
      arguments: [{ value: Number(x) }, { value: Number(y) }], returnByValue: true,
    });
    return r.result?.value ?? null;
  } catch { return null; }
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

// A rich-text editor (TinyMCE, CKEditor 4, old Gmail) is an <iframe> whose document body is the
// editable region, and the a11y tree offers the iframe as the thing to fill. Filling the iframe
// element itself only sets a stray property, so step into the frame's document and take its
// editable body, or its one editable element. Anything else passes through unchanged.
const FRAME_EDITABLE_FN = `function(){
  const d = this.ownerDocument ? this.ownerDocument : this; const doc = this.nodeType === 9 ? this : d;
  const b = doc.body; if (b && b.isContentEditable) return b;
  const c = [...doc.querySelectorAll('[contenteditable=""],[contenteditable=true],textarea,input:not([type=hidden]):not([type=button]):not([type=submit])')].filter((e) => e.getClientRects().length);
  return c.length === 1 ? c[0] : null;
}`;
async function editableTarget(tabId, node) {
  let desc;
  try { desc = (await cmd(dbgOf(tabId, node.sessionId), 'DOM.describeNode', { backendNodeId: node.backendNodeId, depth: 1, pierce: true })).node; } catch { return node; }
  if (!/^I?FRAME$/.test(desc?.nodeName || '')) return node;
  const notFound = new Error('fill: this ref is an <iframe> with no single editable region inside — read_page lists the fields in the frame (frame:true); fill one of those');
  let docDbg, docBid, frameId;
  if (desc.contentDocument) { docDbg = dbgOf(tabId, node.sessionId); docBid = desc.contentDocument.backendNodeId; frameId = desc.frameId; }
  else {
    // Out-of-process frame: its document lives in its own session.
    const sid = [...st(tabId).frames.entries()].find(([, f]) => f.ownerBackendNodeId === node.backendNodeId)?.[0];
    if (!sid) throw notFound;
    docDbg = { tabId, sessionId: sid };
    docBid = (await cmd(docDbg, 'DOM.getDocument', { depth: 0 })).root.backendNodeId;
  }
  const objectId = await objectFor(docDbg, docBid, frameId);
  const r = await cmd(docDbg, 'Runtime.callFunctionOn', { objectId, functionDeclaration: FRAME_EDITABLE_FN });
  if (!r.result?.objectId) throw notFound;
  const { node: target } = await cmd(docDbg, 'DOM.describeNode', { objectId: r.result.objectId });
  return { backendNodeId: target.backendNodeId, sessionId: typeof docDbg === 'number' ? node.sessionId : docDbg.sessionId, ...(frameId ? { frameId } : {}) };
}

// ERR_ABORTED means "this navigation did not finish", which is both a refusal (a top-frame data:
// URL) and a navigation the page itself superseded (a JS redirect, a second navigate). The browser
// tells them apart: a superseding one starts under a different loaderId, or commits. Wait briefly
// for either; comparing URLs instead misjudged a redirect still in flight as a refusal.
async function replacedNavigation(s, t0, loaderId, ms = 600) {
  const other = () => (s.navCommitTs || 0) >= t0 || (s.lastNavStart && s.lastNavStart.ts >= t0 && s.lastNavStart.loaderId !== loaderId);
  for (let waited = 0; !other() && waited < ms; waited += 30) await pause(30);
  return other();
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

// Resolve once a load event newer than t0 has fired, or after ms. Event-driven, so it returns the
// moment the page loads rather than on the next poll tick.
function loadAfter(s, t0, ms) {
  if ((s.lastLoadTs || 0) > t0) return Promise.resolve(true);
  return new Promise((res) => {
    const timer = setTimeout(() => { s.loadWaiters = (s.loadWaiters || []).filter((w) => w !== wake); res(false); }, ms);
    const wake = () => { clearTimeout(timer); res(true); };
    (s.loadWaiters || (s.loadWaiters = [])).push(wake);
  });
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
// Wait out a challenge: detach, give an invisible check its chance, then hand the tab to the user
// and wait for the challenge to clear. Polls with chrome.* only, so no debugger is attached while
// the challenge page runs.
async function waitOutChallenge(tabId, { timeoutMs = 120000, notify = true } = {}) {
  const start = Date.now();
  let ch = await detectChallenge(tabId);
  if (!ch || !ch.blocking) return { cleared: true, challenge: null, waitedMs: 0, ...(ch ? { widget: ch, note: 'the page embeds a challenge widget but is not blocked by it — carry on' } : {}) };
  await pauseTab(tabId, { keepHint: true });
  // Detached, the response header of the next document is not visible to us. The browser still
  // reports each new document committing in the top frame, which is enough: once one has, the
  // header that marked the old document no longer describes the page.
  const onCommit = (d) => { if (d.tabId === tabId && d.frameId === 0) { const st0 = state.get(tabId); if (st0) st0.challengeHint = null; } };
  try { chrome.webNavigation?.onCommitted?.addListener(onCommit); } catch {}
  const tabWatch = (id, info) => { if (id === tabId && info.status === 'loading') { const st0 = state.get(tabId); if (st0) st0.challengeHint = null; } };
  try { chrome.tabs.onUpdated.addListener(tabWatch); } catch {}
  const deadline = start + Math.min(timeoutMs, 600000);
  let handedOff = false;
  while (Date.now() < deadline) {
    await pause(1000);
    ch = await detectChallenge(tabId);
    if (!ch || !ch.blocking) break;
    // Most invisible checks finish within a few seconds. After that a person is needed.
    if (!handedOff && Date.now() - start > 6000) {
      handedOff = true;
      if (notify) {
        try { const t = await chrome.tabs.get(tabId); await chrome.windows.update(t.windowId, { focused: true, drawAttention: true }); await chrome.tabs.update(tabId, { active: true }); } catch {}
        try { await chrome.action.setBadgeBackgroundColor({ color: '#d97706', tabId }); await chrome.action.setBadgeText({ text: '!', tabId }); await chrome.action.setTitle({ title: 'Claude is waiting for you to complete the check on this page', tabId }); } catch {}
      }
    }
  }
  try { chrome.webNavigation?.onCommitted?.removeListener(onCommit); } catch {}
  try { chrome.tabs.onUpdated.removeListener(tabWatch); } catch {}
  const s = state.get(tabId); if (s) s.challengeHint = null;
  try { await chrome.action.setBadgeText({ text: '', tabId }); await chrome.action.setTitle({ title: 'Better Claude in Chrome', tabId }); } catch {}
  if (ch && ch.blocking) return { cleared: false, challenge: ch, handedOff, waitedMs: Date.now() - start, note: 'the challenge is still up — the user has not completed it. The debugger stays detached until the next action on this tab.' };
  return { cleared: true, handedOff, waitedMs: Date.now() - start };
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

// ---- key map for press_key ----
const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 },
  Tab: { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  Backspace: { key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 },
  Delete: { key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  Home: { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 },
  End: { key: 'End', code: 'End', windowsVirtualKeyCode: 35 },
  PageUp: { key: 'PageUp', code: 'PageUp', windowsVirtualKeyCode: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', windowsVirtualKeyCode: 34 },
};

const INTERACTIVE = new Set(['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox',
  'radio', 'switch', 'slider', 'spinbutton', 'menuitem', 'menuitemcheckbox', 'menuitemradio',
  'tab', 'option', 'listbox', 'textarea', 'colorwell', 'date', 'datetime',
  'clickable']); // our own role for a role-less element that the page makes clickable (see readPage)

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
    const { backendNodeId, sessionId, frameId } = refNode(tabId, p.ref);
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
    const needsDraw = fit < 1 || (marks && marks.length) || p.point;
    if (needsDraw) {
      const outW = Math.max(1, Math.round(imgW * fit)), outH = Math.max(1, Math.round(imgH * fit));
      const canvas = new OffscreenCanvas(outW, outH);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0, outW, outH);
      const toImg = (outW / srcW); // CSS px in the captured rect -> final image px
      if (marks && marks.length) drawMarks(ctx, marks, origin, toImg, outW, outH);
      if (p.point) drawProbePoint(ctx, (p.point.x - origin.x) * toImg, (p.point.y - origin.y) * toImg);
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
  st(tabId).lastShot = shot; // lets a later {space:"image"} coordinate be translated exactly
  return { image: data, shot, marks };
}

// ---- coordinate spaces ----
// "viewport" (default) = CSS px from the viewport's top-left — what CDP Input actually consumes.
// "page"              = CSS px from the document's top-left (a full-page screenshot's space).
// "image"             = pixels in the last screenshot returned for this tab.
async function toViewport(tabId, x, y, space) {
  const sp = space || 'viewport';
  if (sp === 'viewport') return { x, y };
  if (sp === 'page') { // document coords — the LIVE scroll offset, not whatever a stale shot recorded
    const { scroll } = await pageGeometry(tabId);
    return { x: x - scroll.x, y: y - scroll.y };
  }
  if (sp === 'image') {
    const shot = state.get(tabId)?.lastShot;
    if (!shot) throw new Error('space:"image" refers to the last screenshot of this tab — take one first');
    const cx = shot.origin.x + x / shot.scale, cy = shot.origin.y + y / shot.scale;
    if (shot.space !== 'page') return { x: cx, y: cy };
    // The shot was document-space; convert through the live scroll so a scroll since the capture
    // shifts the point instead of silently aiming at the wrong row.
    const { scroll } = await pageGeometry(tabId);
    return { x: cx - scroll.x, y: cy - scroll.y };
  }
  throw new Error(`unknown coordinate space "${sp}" — use "viewport", "page" or "image"`);
}
// Resolve a tool's target point to viewport CSS px, whatever space it was expressed in.
async function pointOf(tabId, p) {
  if (p.x == null || p.y == null) return null;
  return toViewport(tabId, p.x, p.y, p.space);
}

// ---- set-of-mark annotation ----
// Label every interactable element in the shot with the SAME ref that `click{ref}` takes. This
// turns "read a pixel off the picture and hope" into "name the badge you can see" — the model gets
// to work visually while the actual click still resolves through the element, so it cannot miss.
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

// Crosshair + ring marking exactly where a probed/clicked point landed.
function drawProbePoint(ctx, x, y) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (const r of [11, 9]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#e11d48'; }
  ctx.beginPath();
  ctx.moveTo(x - 18, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 18, y);
  ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 18);
  ctx.stroke();
  ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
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

// The page's visible text, frames included: same-origin iframes are read through contentDocument
// (recursively), cross-origin ones through their own sessions. Each part is innerText, so hidden
// text, <script> and <style> stay out of it.
const FRAME_TEXT_EXPR = `(()=>{const out=[];const walk=(d,depth)=>{if(!d||depth>8)return;out.push(d.body?d.body.innerText:'');for(const f of d.querySelectorAll('iframe,frame')){let c=null;try{c=f.contentDocument;}catch{}if(c)walk(c,depth+1);}};walk(document,0);return out;})()`;
async function pageTexts(tabId) {
  const parts = [];
  const read = async (dbg) => { try { const r = await cmd(dbg, 'Runtime.evaluate', { expression: FRAME_TEXT_EXPR, returnByValue: true }); for (const t of r.result?.value || []) if (t) parts.push(t); } catch {} };
  await read(tabId);
  for (const sessionId of st(tabId).frames.keys()) await read({ tabId, sessionId });
  return parts;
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

// Actions that change page/UI state — attach a cheap status header (post-action url/title + new
// console error/warning counts) so the model can often skip a follow-up read_page. Best-effort:
// a failure here never affects the action's own result.
const ACTION_METHODS = new Set(['click', 'fill', 'typeText', 'pressKey', 'selectOption', 'scroll', 'drag', 'navigate', 'reload', 'hover', 'goBack', 'goForward', 'setFiles', 'handleDialog']);
// Heuristic over the a11y tree (main + cross-origin frames): rank interactive nodes by fuzzy match
// against the words of a query. Refs minted here use an 'f' prefix with the same monotonic seq, so
// they never clobber read_page's.
// Words that say how to refer to an element, not which one: "the Delete account button" names the
// element by "delete account". Scoring them let "button" match every button and "the" match most
// names, so a request for something absent came back "ambiguous" with unrelated buttons.
const QUERY_STOPWORDS = new Set(['the', 'a', 'an', 'this', 'that', 'my', 'on', 'in', 'of', 'to', 'for', 'and', 'or', 'with', 'at', 'by', 'from', 'field', 'input', 'box', 'element', 'control', 'icon']);
const ROLE_WORDS = { button: ['button'], btn: ['button'], link: ['link'], checkbox: ['checkbox'], radio: ['radio'], textbox: ['textbox', 'searchbox'], tab: ['tab'], menu: ['menu', 'menuitem'], option: ['option'], switch: ['switch'], slider: ['slider'], dropdown: ['combobox', 'listbox'], combobox: ['combobox'], select: ['combobox', 'listbox'], heading: ['heading'], image: ['image', 'img'] };
// Every a11y node one session can see: its root document plus each same-site child frame, which
// shares the session but which getFullAXTree without a frameId leaves out. Child-frame nodes carry
// __frameId so their refs resolve in that frame's document. null when the session cannot be read.
async function sessionAXNodes(dbg) {
  let nodes;
  try { nodes = (await cmd(dbg, 'Accessibility.getFullAXTree', {})).nodes; } catch { return null; }
  try {
    const kids = [];
    const walk = (ft) => { for (const c of ft.childFrames || []) { kids.push(c.frame.id); walk(c); } };
    walk((await cmd(dbg, 'Page.getFrameTree')).frameTree);
    for (const frameId of kids) {
      try { nodes = nodes.concat((await cmd(dbg, 'Accessibility.getFullAXTree', { frameId })).nodes.map((n) => ({ ...n, __frameId: frameId }))); } catch { /* out-of-process child: its own session covers it */ }
    }
  } catch { /* frame tree unavailable — the root document still reads */ }
  return nodes;
}
async function findCandidates(tabId, query) {
  const s = st(tabId);
  const q = String(query || '').toLowerCase().trim();
  const words = q.split(/[\s"'“”‘’]+/).filter(Boolean);
  // Role words only steer: they boost a candidate with that role, never make a match on their own.
  const roleHints = new Set(words.flatMap((w) => ROLE_WORDS[w] || []));
  let terms = words.filter((w) => !QUERY_STOPWORDS.has(w) && !ROLE_WORDS[w]);
  // A query that is only role words ("the button") still needs something to match on.
  const roleOnly = !terms.length && roleHints.size > 0;
  if (!terms.length && !roleOnly) terms = words;
  const scored = [];
  for (const sessionId of [undefined, ...s.frames.keys()]) {
    const nodes = await sessionAXNodes(dbgOf(tabId, sessionId));
    if (!nodes) continue;
    for (const n of nodes) {
      if (n.ignored || n.backendDOMNodeId == null) continue;
      const role = n.role?.value || ''; const name = (n.name?.value || '').trim();
      if (!INTERACTIVE.has(role) && !name) continue;
      const hay = name.toLowerCase();
      let score = 0, full = false;
      if (roleOnly) { if (!roleHints.has(role.toLowerCase())) continue; score = 1; }
      else {
        let hits = 0;
        for (const t of terms) if (hay.includes(t)) { score += t.length; hits++; }
        if (score <= 0) continue; // the name must carry the match; a role alone is not one
        full = hits === terms.length;
        if (hay && q.includes(hay)) score += 5;
        if (roleHints.has(role.toLowerCase())) score += 3;
      }
      const ref = 'f' + (++s.seq); s.refs.set(ref, { backendNodeId: n.backendDOMNodeId, sessionId, ...(n.__frameId ? { frameId: n.__frameId } : {}) });
      scored.push({ ref, role, name: cleanName(name).slice(0, 160), score, full: roleOnly || full, ...(sessionId || n.__frameId ? { frame: true } : {}) });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

// Rank the interactive elements an intent could mean. Controls first: a button's label is also
// published as a StaticText, and letting the twin compete makes every intent look ambiguous.
// Only a candidate whose name carries EVERY content word of the intent counts: "Delete account"
// sharing "delete" with "Delete order" is exactly the near miss that must never be clicked.
async function intentCandidates(tabId, intent) {
  const all = await findCandidates(tabId, intent);
  const controls = all.filter((c) => INTERACTIVE.has(c.role));
  const pool = controls.length ? controls : all;
  const full = pool.filter((c) => c.full);
  full.near = pool.filter((c) => !c.full).slice(0, 3);
  full.pool = pool; // every ranked candidate, for confirming a selector against the intent
  return full;
}

// Let any ref-taking tool accept a CSS `selector` instead, resolved here so all of them gain it at
// once. With an `intent` as well, the selector is checked against what it hit and, if it hits
// nothing, the intent is searched for — so a step written yesterday survives a renamed id today. Saves the dom_query round trip when you already know the selector — and it is strict on
// purpose: matching several elements is an ambiguous instruction, not a licence to take the first.
const REF_TOOLS = new Set(['click', 'fill', 'typeText', 'pressKey', 'selectOption', 'scroll', 'hover', 'drag', 'setFiles', 'selectText', 'generateLocator', 'screenshot', 'validate']);
const NEEDS_TARGET = new Set(['fill', 'selectOption', 'selectText', 'setFiles', 'generateLocator', 'markRef']);
async function resolveSelector(method, p) {
  if (p && NEEDS_TARGET.has(method) && p.ref == null && !p.selector && !p.intent) {
    throw new Error('pass a target: ref (from read_page/dom_query/find), a unique CSS selector, or an intent like "the Email field"');
  }
  if (!p || !REF_TOOLS.has(method) || p.tabId == null || p.ref) return p;
  if (!p.selector && !p.intent) return p;
  await need(p.tabId);
  const s = st(p.tabId);
  const byIntent = async (why) => {
    const cands = await intentCandidates(p.tabId, p.intent);
    const top = cands[0], second = cands[1];
    // Take the intent only when it is unambiguous: a single hit, or a clear leader.
    // A clear leader: half again the runner-up, or three points clear of it. "save the order"
    // scores Save 9 to Delete 5 — a clear pick, and a 2x rule would have called that ambiguous.
    if (top && (!second || top.score >= second.score * 1.5 || top.score - second.score >= 3)) return { ...p, ref: top.ref, resolvedBy: 'intent', ...(why ? { note: why } : {}) };
    const list = cands.slice(0, 5).map((c) => `${c.ref} ${c.role} "${c.name}"`).join('; ');
    if (!top) {
      const near = (cands.near || []).map((c) => `${c.ref} ${c.role} "${c.name}"`).join('; ');
      throw new Error(`${why ? why + '; and ' : ''}nothing on the page matches intent ${JSON.stringify(p.intent)}${near ? ` (partial matches, not taken: ${near})` : ''} — read_page or find to see what is there, and target by ref`);
    }
    throw new Error(`${why ? why + '; and ' : ''}intent ${JSON.stringify(p.intent)} is ambiguous — candidates: ${list}. Pick one by ref.`);
  };
  if (!p.selector) return byIntent('');
  const { root } = await cmd(p.tabId, 'DOM.getDocument', { depth: 0 });
  const { nodeIds } = await cmd(p.tabId, 'DOM.querySelectorAll', { nodeId: root.nodeId, selector: p.selector });
  if (!nodeIds.length) {
    if (p.intent) return byIntent(`selector ${JSON.stringify(p.selector)} matched nothing`);
    throw new Error(`selector ${JSON.stringify(p.selector)} matched no element — check it with dom_query, or target by ref from read_page (a selector cannot cross into a cross-origin frame)`);
  }
  if (nodeIds.length > 1) throw new Error(`selector ${JSON.stringify(p.selector)} matched ${nodeIds.length} elements — narrow it, or pick one with dom_query and act by ref`);
  const { node } = await cmd(p.tabId, 'DOM.describeNode', { nodeId: nodeIds[0] });
  if (p.intent) {
    // The selector narrows; the intent confirms. Confirmation means: among everything on the page
    // the intent could mean, the selector's element ranks first. A shared word is not agreement —
    // "save the order" overlaps "Delete order" on "order", and that is exactly the click that does
    // damage when a stale id now points at the wrong control.
    const cands = (await intentCandidates(p.tabId, p.intent)).pool;
    const mine = cands.find((c) => s.refs.get(c.ref)?.backendNodeId === node.backendNodeId);
    const best = cands[0];
    if (mine) {
      if (best && best.score > mine.score) throw new Error(`selector ${JSON.stringify(p.selector)} resolves to "${mine.name}", but ${JSON.stringify(p.intent)} points more strongly at ${best.ref} ${best.role} "${best.name}". Refusing; re-target by ref.`);
    } else {
      // Not in the a11y candidates at all. That is what a role-less clickable looks like, not
      // evidence of disagreement — so judge by the element's own label, strictly: one text must
      // contain the other. A label that says something else entirely is the stale-id case.
      let label = '';
      try { const objectId = await objectFor(p.tabId, node.backendNodeId); const r = await cmd(p.tabId, 'Runtime.callFunctionOn', { objectId, functionDeclaration: DESCRIBE_FN, returnByValue: true }); label = String(r.result?.value?.label || '').toLowerCase().trim(); } catch {}
      const want = String(p.intent).toLowerCase().trim();
      if (label && !label.includes(want) && !want.includes(label)) throw new Error(`selector ${JSON.stringify(p.selector)} resolves to "${label}", which does not look like ${JSON.stringify(p.intent)}${best ? ` — the intent points at ${best.ref} ${best.role} "${best.name}"` : ''}. Refusing; re-target by ref from a fresh read_page.`);
    }
  }
  const ref = 's' + (++s.seq);
  s.refs.set(ref, { backendNodeId: node.backendNodeId, sessionId: undefined });
  return { ...p, ref };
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
  p = await resolveSelector(method, p);
  const tabId = p && p.tabId;
  const track = ACTION_METHODS.has(method) && tabId != null;
  if ((track || method === 'humanInput' || method === 'executeCdp') && state.get(tabId)?.attached) st(tabId).lastActionTs = Date.now();
  const before = track ? (state.get(tabId)?.console.length ?? 0) : 0;
  const dialogBefore = tabId != null ? state.get(tabId)?.dialog : null;
  const actionT0 = Date.now();
  // A JS dialog holds the renderer: anything that reads or drives the page would hang, or, where a
  // helper swallows the error, come back looking like an empty page. Refuse up front instead.
  if (dialogBefore && !DIALOG_SAFE.has(method)) throw dialogError(dialogBefore);
  let result;
  try { result = await dispatch(method, p); }
  catch (e) {
    // A key or keystroke whose handler opened a dialog did land; report it like a click does. Only
    // when the dialog appeared during this call — one that was already up is a plain error.
    if (!e.dialogOpen || dialogBefore || !(method === 'pressKey' || method === 'typeText')) throw e;
    result = { ok: true, openedDialog: { ...e.dialogOpen, next: 'the page is frozen until you answer it: dialog_handle {accept:true|false, promptText?}' }, ...(method === 'typeText' ? { note: 'typing stopped when the dialog opened' } : {}) };
  }
  if (method === 'pageStatus') return result;
  // Say when the target came from a fallback: the caller asked for a selector and got the intent.
  if (p && p.resolvedBy && result && typeof result === 'object' && !result.__image) result = { ...result, resolvedBy: p.resolvedBy, ...(p.note ? { note: p.note } : {}) };
  if (track && result && typeof result === 'object' && !result.__image) {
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
      for (const t of list) {
        if (t.id == null) continue;
        if (t.url && PRIVILEGED_URL.test(t.url)) continue; // hide browser/extension pages (incl. the credential popup)
        let group = null;
        if (t.groupId != null && t.groupId !== -1) {
          try { group = (await chrome.tabGroups.get(t.groupId)).title || null; } catch {}
        }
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

    // Read one of the user's tabs WITHOUT claiming it: no debugger attach, so no "being debugged"
    // banner and nothing taken away from them. This is the right tool for "what does that other tab
    // say" — claiming a tab to read one number is disproportionate and visible to the user.
    // Cursor-paged so an observe-act-observe loop reads exactly the events its action caused:
    // read once to learn the cursor, act, then read from that cursor.
    // Emulation is a set of independent overrides; each key given is applied, `reset:true` clears
    // them all. Unlike screenshots, nothing here is undone for you at the end of a task.
    case 'emulate': {
      await need(p.tabId);
      const applied = {};
      if (p.reset) {
        await cmd(p.tabId, 'Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
        await cmd(p.tabId, 'Network.emulateNetworkConditions', NETWORK_PRESETS.none).catch(() => {});
        await cmd(p.tabId, 'Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: '' }] }).catch(() => {});
        await cmd(p.tabId, 'Emulation.setUserAgentOverride', { userAgent: '' }).catch(() => {});
        await cmd(p.tabId, 'Emulation.clearGeolocationOverride').catch(() => {});
        await cmd(p.tabId, 'Network.setExtraHTTPHeaders', { headers: {} }).catch(() => {});
        await cmd(p.tabId, 'Emulation.clearDeviceMetricsOverride').catch(() => {});
        await cmd(p.tabId, 'Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {});
        applied.reset = true;
      }
      if (p.cpuThrottlingRate != null) { await cmd(p.tabId, 'Emulation.setCPUThrottlingRate', { rate: Math.max(1, Number(p.cpuThrottlingRate)) }); applied.cpuThrottlingRate = Number(p.cpuThrottlingRate); }
      if (p.networkConditions != null) {
        const key = String(p.networkConditions).toLowerCase();
        const preset = NETWORK_PRESETS[key]; if (!preset) throw new Error(`networkConditions must be one of: ${Object.keys(NETWORK_PRESETS).join(', ')}`);
        await cmd(p.tabId, 'Network.emulateNetworkConditions', preset); applied.networkConditions = key;
      }
      if (p.colorScheme != null) { const v = String(p.colorScheme); await cmd(p.tabId, 'Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: v === 'auto' ? '' : v }] }); applied.colorScheme = v; }
      if (p.userAgent != null) { await cmd(p.tabId, 'Emulation.setUserAgentOverride', { userAgent: String(p.userAgent) }); applied.userAgent = String(p.userAgent) || '(cleared)'; }
      if (p.geolocation != null) {
        if (p.geolocation === '' || p.geolocation === null) { await cmd(p.tabId, 'Emulation.clearGeolocationOverride'); applied.geolocation = '(cleared)'; }
        else { const [lat, lng] = String(p.geolocation).split(',').map(Number); if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error('geolocation must be "lat,lng"'); await cmd(p.tabId, 'Emulation.setGeolocationOverride', { latitude: lat, longitude: lng, accuracy: 10 }); applied.geolocation = { lat, lng }; }
      }
      if (p.extraHttpHeaders != null) { await cmd(p.tabId, 'Network.setExtraHTTPHeaders', { headers: p.extraHttpHeaders || {} }); applied.extraHttpHeaders = Object.keys(p.extraHttpHeaders || {}); }
      if (p.viewport != null) {
        if (!p.viewport) { await cmd(p.tabId, 'Emulation.clearDeviceMetricsOverride'); applied.viewport = '(cleared)'; }
        else {
          // "WxHxDPR[,mobile][,touch][,landscape]" — the same shorthand Chrome DevTools MCP takes.
          const [dims, ...flags] = String(p.viewport).split(',').map((x) => x.trim().toLowerCase());
          const [w, h, dpr] = dims.split('x').map(Number);
          if (!(w > 0 && h > 0)) throw new Error('viewport must be "WIDTHxHEIGHT[xDPR][,mobile][,touch][,landscape]"');
          const mobile = flags.includes('mobile'), landscape = flags.includes('landscape');
          await cmd(p.tabId, 'Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr > 0 ? dpr : 1, mobile, screenOrientation: landscape ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
          if (flags.includes('touch') || mobile) await cmd(p.tabId, 'Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
          applied.viewport = { width: w, height: h, dpr: dpr > 0 ? dpr : 1, mobile, touch: flags.includes('touch') || mobile, landscape };
        }
      }
      if (!Object.keys(applied).length) throw new Error('emulate: nothing to apply — pass cpuThrottlingRate / networkConditions / colorScheme / userAgent / geolocation / extraHttpHeaders / viewport, or reset:true');
      return { ok: true, applied };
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
      let loaded = null;
      if (p.reload) {
        // Measuring a load means waiting for it. Return only once the load event has fired and the
        // largest paint has had a moment to settle, so a stop immediately afterwards is meaningful.
        const t0 = Date.now();
        await cmd(p.tabId, 'Page.reload', { ignoreCache: !!p.ignoreCache });
        for (let i = 0; i < 300; i++) { if ((s.lastLoadTs || 0) > t0) break; await new Promise((r) => setTimeout(r, 100)); }
        loaded = (s.lastLoadTs || 0) > t0;
        await new Promise((r) => setTimeout(r, 1500));
      }
      return { ok: true, tracing: true, ...(p.reload ? { reloaded: true, loaded } : {}), note: (p.reload && !loaded ? 'load event not seen within 30s — metrics may be partial. ' : '') + 'Interact with the page if you want INP; then perf_trace {action:"stop"}.' };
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

    // Watch the USER drive, and turn it into a script. Events reach the extension through a
    // Runtime binding, so nothing is lost when the page navigates; the binding is reinstalled on
    // every new document. The durable locator is computed in the page at event time, because by
    // the time anyone asks later the element may be gone.
    case 'userRecordStart': {
      await need(p.tabId);
      const s = st(p.tabId);
      if (s.userRec) throw new Error('already recording the user on this tab');
      // Binding and recorder both live in our isolated world: the page shares the DOM events it
      // fires but cannot see the binding or the recorder's state.
      await cmd(p.tabId, 'Runtime.addBinding', { name: '__cbbUserEvent', executionContextName: WORLD });
      const { identifier } = await cmd(p.tabId, 'Page.addScriptToEvaluateOnNewDocument', { source: USER_RECORDER, worldName: WORLD });
      await cmd(p.tabId, 'Runtime.evaluate', { expression: USER_RECORDER }).catch(() => {});
      s.userRec = { scriptId: identifier, events: [], startedAt: Date.now(), startUrl: (await chrome.tabs.get(p.tabId)).url };
      return { ok: true, recording: true, note: 'Recording what the user does in this tab. Stop with user_record {action:"stop"}.' };
    }
    case 'userRecordStop': {
      const s = st(p.tabId);
      if (!s.userRec) throw new Error('not recording the user on this tab');
      const rec = s.userRec; s.userRec = null;
      await cmd(p.tabId, 'Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.scriptId }).catch(() => {});
      await cmd(p.tabId, 'Runtime.removeBinding', { name: '__cbbUserEvent' }).catch(() => {});
      await cmd(p.tabId, 'Runtime.evaluate', { expression: 'window.__cbbUserRecStop && window.__cbbUserRecStop()' }).catch(() => {});
      return { events: rec.events, startUrl: rec.startUrl, durationMs: Date.now() - rec.startedAt, ...(p.cancel ? { cancelled: true } : {}) };
    }

    case 'grabFrame': {
      await need(p.tabId);
      const s = st(p.tabId);
      const grab = (s.grabbing || Promise.resolve()).then(() => grabFrame(p.tabId, p.quality || 80, p.keepAwake, p.size));
      s.grabbing = grab.catch(() => {});
      return { data: await grab };
    }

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
        ...(p.clear ? (s.events = [], s.evTruncated = false, { cleared: true }) : {}),
      };
    }

    // A ref is a pointer into THIS session's tree — it dies with the page. A locator is a rule for
    // finding the element again tomorrow, in a `run` script or a saved flow. This converts one to
    // the other, walking the durability ladder and reporting how many elements each candidate
    // actually matches, so a suggestion that is already ambiguous is visibly ambiguous.
    // Hand a read_page/dom_query ref to a run script: tag its element so the script's own locator
    // engine can find it by CSS. The attribute is unique per call and only marks the node.
    // The status header an action carries, on demand: for a run script (which drives the page
    // through many calls and reports once) and for read_page, so a blocking challenge surfaces there too.
    case 'pageStatus': {
      const tab = await chrome.tabs.get(p.tabId);
      const challenge = await detectChallenge(p.tabId).catch(() => null);
      const dialog = state.get(p.tabId)?.dialog;
      return { url: await tabUrl(p.tabId, tab), title: tab.title || null, ...(dialog ? { openDialog: dialog } : {}), ...(challenge ? { challenge: { ...challenge, next: challengeNext(challenge) } } : {}) };
    }
    case 'markRef': {
      await need(p.tabId);
      const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId, frameId);
      const token = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, arguments: [{ value: token }],
        functionDeclaration: 'function(t){ const el = this.nodeType === 3 ? this.parentElement : this; if (!el || !el.setAttribute) return null; if (!el.hasAttribute("data-cbb-ref")) el.setAttribute("data-cbb-ref", t); return el.getAttribute("data-cbb-ref"); }' });
      if (!r.result?.value) throw new Error(`ref "${p.ref}" is not an element a script can target — take a fresh read_page`);
      return { selector: `[data-cbb-ref="${r.result.value}"]` };
    }
    // Remove the marks page.ref left, once the script that needed them has finished.
    case 'clearRefMarks': {
      await need(p.tabId);
      await cmd(p.tabId, 'Runtime.evaluate', { expression: 'for (const d of [document, ...[...document.querySelectorAll("iframe")].map((f) => { try { return f.contentDocument; } catch { return null; } })]) if (d) for (const el of d.querySelectorAll("[data-cbb-ref]")) el.removeAttribute("data-cbb-ref"); true', returnByValue: true }).catch(() => {});
      return { ok: true };
    }
    case 'generateLocator': {
      await need(p.tabId);
      const s = st(p.tabId);
      const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId, frameId);
      const r = await cmd(dbg, 'Runtime.callFunctionOn', {
        objectId, returnByValue: true,
        functionDeclaration: `function(){
          const el = this.nodeType === 3 ? this.parentElement : this;
          if (!el || !el.tagName) return null;
          const doc = el.ownerDocument;
          const count = (sel) => { try { return doc.querySelectorAll(sel).length; } catch { return -1; } };
          const esc = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\\\]/g, '\\\\$&'));
          const at = (n) => (el.getAttribute ? el.getAttribute(n) : null);
          const tag = el.tagName.toLowerCase();
          const cands = [];
          const add = (kind, selector) => { if (selector) cands.push({ kind, selector, count: count(selector) }); };
          const testid = at('data-testid') || at('data-test-id') || at('data-test');
          if (testid) add('testid', '[data-testid="' + testid + '"]');
          // An id that looks generated (long hex, framework churn) is not durable, so don't lead with it.
          if (el.id && !/^[0-9]|:r[0-9a-z]+:|^[0-9a-f]{8,}$/i.test(el.id)) add('id', '#' + esc(el.id));
          for (const a of ['data-cy', 'data-qa', 'data-id', 'name']) { const v = at(a); if (v) add('attr', tag + '[' + a + '="' + v + '"]'); }
          const href = at('href');
          if (href && !/^https?:\\/\\/|^#$/.test(href)) add('href', 'a[href="' + href + '"]');
          const type = at('type'); if (type && /^(input|button)$/.test(tag)) add('type', tag + '[type="' + type + '"]');
          add('tag', tag);
          return {
            tag, text: (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80),
            ariaLabel: at('aria-label'), candidates: cands,
          };
        }`,
      });
      const info = r.result?.value;
      if (!info) throw new Error('that ref no longer resolves to an element — take a fresh read_page');

      // Role + accessible name is usually the most readable durable locator, and its uniqueness is
      // free: the tree from the last read_page already says how many elements share the pair.
      const ax = s.ax;
      let semantic = null;
      if (ax) {
        const me = [...ax.values()].find((e) => e.ref === p.ref);
        if (me && me.name) {
          const same = [...ax.values()].filter((e) => e.role === me.role && e.name === me.name).length;
          semantic = { kind: 'role', locator: `page.getByRole(${JSON.stringify(String(me.role).toLowerCase())}, { name: ${JSON.stringify(me.name)} })`, count: same };
        }
      }
      const unique = info.candidates.filter((c) => c.count === 1);
      const best = (semantic && semantic.count === 1)
        ? semantic.locator
        : unique.length ? `page.locator(${JSON.stringify(unique[0].selector)})` : null;
      return {
        best,
        ...(best ? {} : { warning: 'nothing here resolves to exactly one element — scope it to a container first (page.getByRole("row", {hasText:…}).getByRole(…))' }),
        ...(semantic ? { semantic } : {}),
        candidates: info.candidates,
        element: { tag: info.tag, text: info.text, ariaLabel: info.ariaLabel },
      };
    }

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
      await markAgentTab(tab.id); // tab_close may only close tabs the agent opened
      let grouped = null;
      if (p.group && p.agent) {
        grouped = await groupTab(tab.id, p.agent, String(p.group)).then(() => String(p.group), () => null);
      } else if (p.group) { // put the tab in a topic group — reuse an existing group of that name, else create one
        try {
          const existing = (await chrome.tabGroups.query({ windowId: tab.windowId })).filter(each => each.title === String(p.group) || [...handoffs.values()].some(hand => hand.groupId === each.id && hand.title === String(p.group)));
          if (existing && existing.length) { await chrome.tabs.group({ tabIds: [tab.id], groupId: existing[0].id }); grouped = String(p.group); }
          else { const gid = await chrome.tabs.group({ tabIds: [tab.id] }); await chrome.tabGroups.update(gid, { title: String(p.group) }); grouped = String(p.group); }
        } catch {}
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
    case 'reload': { await need(p.tabId); await cmd(p.tabId, 'Page.reload', {}); return { ok: true }; }
    case 'release': { await detach(p.tabId); return { ok: true }; }

    case 'navigate': {
      await need(p.tabId);
      const cur = (await chrome.tabs.get(p.tabId)).url;
      const s = st(p.tabId);
      // A failed load leaves Chrome's error page committed AT the target URL, so "already there" is
      // only true when the last load of this URL succeeded. Otherwise a retry must load it again.
      if (cur === p.url && s.navError?.url !== p.url) return { ok: true, skipped: 'already on url' };
      const t0 = Date.now();
      const nav = await cmd(p.tabId, 'Page.navigate', { url: p.url });
      if (nav?.isDownload) return { ok: true, download: true, note: 'the URL started a download; the page did not change — download_wait for the file' };
      // Chrome reports a navigation it refused (a top-frame data: URL, a blocked scheme or port) as
      // an errorText while the tab stays where it was. ERR_ABORTED is also what a navigation the page
      // itself redirected looks like, so that one only fails when the tab really did not move.
      if (nav?.errorText && nav.errorText !== 'net::ERR_ABORTED') {
        // A network or TLS failure commits Chrome's own error page for that URL (it does not stay on
        // the previous page). Say what the tab shows, so a retry or a read is not misread.
        s.navError = { url: p.url, error: nav.errorText };
        throw new Error(`navigation to ${p.url} failed: ${nav.errorText} — the tab now shows Chrome's error page for it, not the site. `
          + (/CERT|SSL/.test(nav.errorText) ? 'The site\'s certificate is not trusted; do not bypass the warning unless the user says to.' : 'Retry navigate (it reloads), or report the site unreachable.'));
      }
      s.navError = null;
      if (nav?.errorText && !(await replacedNavigation(s, t0, nav.loaderId))) {
        throw new Error(`navigation to ${p.url} was refused (net::ERR_ABORTED) — the tab is still on ${cur}.`
          + (/^data:/i.test(p.url) ? ' Chrome does not let a page navigate its top frame to a data: URL; open it with tab_create instead.' : ''));
      }
      // A same-document (hash) navigation or a download commits no new document and fires no load.
      if (p.waitUntil !== 'none' && nav && nav.loaderId) { // settle so the next read isn't racing the load
        // Woken by Page.loadEventFired instead of polling readyState every 120 ms.
        await loadAfter(s, t0, 10000);
      }
      return { ok: true };
    }

    case 'readPage': {
      await need(p.tabId);
      const s = st(p.tabId);
      // `ignore` is remembered per tab and applied BEFORE the delta baseline. If it only filtered the
      // output, the ignored region would still churn the baseline and everything in it would come
      // back as "added" on the next read — the opposite of the point. Pass ignore:[] to clear.
      if (Array.isArray(p.ignore)) s.axIgnore = p.ignore.map(String).filter(Boolean);
      const ignoreSel = s.axIgnore || [];
      const ignoredBids = new Set();
      if (ignoreSel.length) {
        try {
          const { root } = await cmd(p.tabId, 'DOM.getDocument', { depth: 0 });
          for (const sel of ignoreSel) {
            const { nodeIds } = await cmd(p.tabId, 'DOM.querySelectorAll', { nodeId: root.nodeId, selector: sel }).catch(() => ({ nodeIds: [] }));
            for (const nodeId of nodeIds.slice(0, 50)) {
              const d = await cmd(p.tabId, 'DOM.describeNode', { nodeId }).catch(() => null);
              if (d?.node?.backendNodeId != null) ignoredBids.add(d.node.backendNodeId);
            }
          }
        } catch {}
      }
      const interactOnly = p.mode === 'interact';

      // Identity is the DOM node (backendDOMNodeId within its frame session), not the position in
      // the tree. That is what makes both halves of this work: a ref stays valid for as long as its
      // element lives — so the model can act on an element it saw two reads ago — and "what changed
      // since the last read" becomes a set operation instead of a guess.
      const cur = new Map();
      let anon = 0;
      const generics = [];   // role-less main-frame nodes with a DOM node, to be promoted by geometry
      let mainById = null;   // AX nodes of the main frame by id, for ancestor walks
      outer: for (const sessionId of [undefined, ...s.frames.keys()]) { // main frame + each cross-origin iframe
        const nodes = await sessionAXNodes(dbgOf(p.tabId, sessionId));
        if (!nodes) continue;
        const byId = new Map(nodes.map((n) => [n.nodeId, n]));
        if (!sessionId) mainById = byId;
        for (const n of nodes) {
          if (n.ignored) continue;
          const role = n.role?.value; if (!role) continue;
          // A <div onclick> has the AX role "generic" and no accessible name, so the tree alone
          // would drop it and the element could never be targeted. Park it; the geometry pass
          // decides whether the page actually treats it as clickable.
          if (role === 'none' || role === 'generic') {
            if (n.backendDOMNodeId != null && !sessionId) generics.push(n);
            continue;
          }
          // Chrome's per-line layout boxes. They have no DOM node, so they can never be targeted,
          // and they restate the StaticText directly above them — on a text-heavy page that is a
          // third of the tree spent saying everything twice.
          if (role === 'InlineTextBox') continue;
          const name = (n.name?.value || '').trim();
          const interactive = INTERACTIVE.has(role);
          if (!interactive && !name) continue;
          // interact mode: controls plus headings for orientation; prose and landmarks are noise here.
          if (interactOnly && !interactive && role !== 'heading') continue;
          if (ignoredBids.size) {
            let up = n, hops = 0, hidden = false;
            while (up && hops++ < 40) { if (up.backendDOMNodeId != null && ignoredBids.has(up.backendDOMNodeId)) { hidden = true; break; } up = byId.get(up.parentId); }
            if (hidden) continue;
          }
          // A control's label is also published as a StaticText child, so a button arrives as two
          // entries that mean the same thing — and the model has to pick, with only one of them
          // clickable. Keep the control.
          if (role === 'StaticText' && name) {
            let up = byId.get(n.parentId), hops = 0, dup = false;
            while (up && hops++ < 4) {
              if (INTERACTIVE.has(up.role?.value) && (up.name?.value || '').trim() === name) { dup = true; break; }
              up = byId.get(up.parentId);
            }
            if (dup) continue;
          }
          const bid = n.backendDOMNodeId;
          // A node with no DOM backing can never be targeted, so it gets no ref and an identity that
          // is only good for this read — it shows up as page structure, never as a click target.
          const key = bid != null ? (sessionId || '-') + ':' + bid : 'anon:' + (++anon);
          if (cur.has(key)) continue;
          const val = n.value?.value;
          cur.set(key, {
            role, name: cleanName(name).slice(0, 160),
            ...(val != null ? { value: String(val).slice(0, 80) } : {}),
            ...(sessionId ? { frame: true } : {}),
            __bid: bid, __sid: sessionId, __fid: n.__frameId,
          });
          if (cur.size >= 500) break outer;
        }
      }

      // Enrich the main frame with geometry + attributes. Best-effort: if the snapshot fails we
      // still return a perfectly usable tree, just without the covered/format annotations.
      const prev = s.ax; // Map(key -> {ref, role, name, value, frame}) from the previous read
      const geo = await domSnapshotIndex(p.tabId);
      let coveredCount = 0, listenerHits = 0;
      if (geo) {
        const buried = occludedNodes(geo);
        for (const e of cur.values()) {
          if (e.__bid == null) continue;
          const g = geo.nodes.get(e.__bid);
          if (!g) continue;
          const type = (g.attrs.type || '').toLowerCase();
          // A password's value must never reach the transcript, whatever the AX tree offers.
          if (type === 'password') delete e.value;
          if (DATE_FORMATS[type] && !e.value) e.format = DATE_FORMATS[type];
          // Only worth saying about something you would actually try to click. A landmark or a
          // container being overlapped is normal page layout, not a problem to report.
          if (INTERACTIVE.has(e.role) && buried.has(e.__bid)) { e.covered = true; coveredCount++; }
        }
        // Promote role-less elements the page makes clickable: cursor:pointer, or an onclick /
        // tabindex attribute. cursor inherits, so a span inside a link qualifies too — the ancestor
        // walk keeps those out, and an element inside something already promoted is skipped so a
        // clickable card does not bring every child along with it. Capped: on a page where
        // everything is a pointer target this would otherwise undo the pruning win entirely.
        // Listener harvest is the expensive perception step, so it runs on full reads only — the
        // first read of a page is always full — and is cached until the next navigation.
        if (!prev || p.full || !s.listenerBids) s.listenerBids = await harvestListenerBids(p.tabId, generics.map((n) => n.backendDOMNodeId));
        const listenerBids = s.listenerBids || new Set();
        listenerHits = listenerBids.size;
        let promoted = 0;
        const promotedIds = new Set();
        const labelOf = (n) => {
          const out = []; const q = [...(n.childIds || [])]; let seen = 0;
          while (q.length && seen++ < 16 && out.join(' ').length < 80) {
            const c = mainById.get(q.shift()); if (!c) continue;
            const r = c.role?.value;
            if (r === 'StaticText') { const t = (c.name?.value || '').trim(); if (t) out.push(t); }
            else if (r !== 'InlineTextBox') q.push(...(c.childIds || []));
          }
          return cleanName(out.join(' ')).slice(0, 80);
        };
        for (const n of generics) {
          if (promoted >= 80) break;
          const g = geo.nodes.get(n.backendDOMNodeId); if (!g) continue;
          const clickable = g.cursor === 'pointer' || 'onclick' in g.attrs || ('tabindex' in g.attrs && g.attrs.tabindex !== '-1') || listenerBids.has(n.backendDOMNodeId);
          if (!clickable) continue;
          if (ignoredBids.size) { let a = n, h = 0, hid = false; while (a && h++ < 40) { if (a.backendDOMNodeId != null && ignoredBids.has(a.backendDOMNodeId)) { hid = true; break; } a = mainById.get(a.parentId); } if (hid) continue; }
          let up = mainById.get(n.parentId), hops = 0, inside = false;
          while (up && hops++ < 8) {
            if (INTERACTIVE.has(up.role?.value) || promotedIds.has(up.nodeId)) { inside = true; break; }
            up = mainById.get(up.parentId);
          }
          if (inside) continue;
          const label = (g.attrs['aria-label'] || g.attrs.title || '').trim() || labelOf(n);
          if (!label) continue; // nothing to name it by, and a nameless target is not usable
          const key = '-:' + n.backendDOMNodeId;
          if (cur.has(key)) continue;
          promotedIds.add(n.nodeId);
          promoted++;
          const e = { role: 'clickable', name: label, __bid: n.backendDOMNodeId, __sid: undefined };
          if (buried.has(e.__bid)) { e.covered = true; coveredCount++; }
          cur.set(key, e);
        }
      }

      // Retire refs whose element is gone, so a stale ref errors instead of silently re-aliasing
      // onto whatever node inherited its id.
      if (prev) for (const [k, e] of prev) if (!cur.has(k) && e.ref) s.refs.delete(e.ref);

      const next = new Map();
      const added = [], changed = [];
      let unchanged = 0;
      for (const [k, e] of cur) {
        const was = prev && prev.get(k);
        let ref = was && was.ref;
        if (e.__bid != null) {
          if (!ref) ref = 'e' + (++s.seq);
          s.refs.set(ref, { backendNodeId: e.__bid, sessionId: e.__sid, ...(e.__fid ? { frameId: e.__fid } : {}) });
        } else ref = null;
        const shown = { ref, role: e.role, name: e.name, ...(e.value != null ? { value: e.value } : {}), ...(e.format ? { format: e.format } : {}), ...(e.covered ? { covered: true } : {}), ...(e.frame ? { frame: true } : {}) };
        next.set(k, shown);
        if (!was) added.push(shown);
        else if (was.name !== e.name || was.value !== e.value || was.role !== e.role) {
          changed.push({ ...shown, was: { ...(was.name !== e.name ? { name: was.name } : {}), ...(was.value !== e.value ? { value: was.value } : {}), ...(was.role !== e.role ? { role: was.role } : {}) } });
        } else unchanged++;
      }
      const removed = [];
      if (prev) for (const [k, e] of prev) if (!cur.has(k)) removed.push({ role: e.role, name: e.name });
      s.ax = next;

      const url = (await chrome.tabs.get(p.tabId)).url;
      const frames = { ...(s.frames.size ? { frames: s.frames.size } : {}), ...(ignoreSel.length ? { ignoring: ignoreSel } : {}), ...(interactOnly ? { mode: 'interact' } : {}) };
      // An overlay is the single most common reason a click does nothing, and the a11y tree gives no
      // hint of it. Say it once, as a count, rather than flipping a flag on every buried element.
      // The explanation once per change in the count; after that the bare count is enough.
      const overlay = coveredCount ? { covered: coveredCount, ...(s.coveredSaid !== coveredCount ? { hint: coveredCount + ' element(s) are painted over by an overlay (modal, dropdown, cookie banner) and cannot be clicked until it is dismissed. They are marked covered:true.' } : {}) } : {};
      s.coveredSaid = coveredCount;
      // A page with almost nothing on it is usually mid-load, not genuinely empty — worth saying,
      // because the alternative is the model concluding the content does not exist.
      const thin = next.size < 10 ? { note2: 'Very few elements — the page is probably still loading or rendering. wait_for a known element before concluding anything is missing.' } : {};
      // Full tree on the first read of a tab, or on demand. Otherwise only the delta — in an
      // act-then-look loop almost every element is unchanged, and re-sending the whole tree each
      // time is the single biggest source of wasted tokens in a browser session.
      if (!prev || p.full) {
        return { url, count: next.size, elements: [...next.values()], ...(listenerHits ? { listenerHits } : {}), ...overlay, ...thin, ...frames };
      }
      if (!added.length && !changed.length && !removed.length) {
        return { url, diff: true, unchanged: true, total: next.size, ...overlay, ...thin, note: 'No accessibility change since the last read_page. Refs from the previous read are still valid. Do not repeat this call without acting first — if you expected a change, the action did not land: look for an overlay/disabled control (screenshot:true), or the page may still be loading (wait_for).', ...frames };
      }
      return {
        url, diff: true, total: next.size, unchanged, ...overlay, ...thin,
        ...(added.length ? { added } : {}), ...(changed.length ? { changed } : {}), ...(removed.length ? { removed } : {}),
        note: 'Delta since the last read_page; unchanged elements are omitted and their refs remain valid. Pass full:true for the whole tree.',
        ...frames,
      };
    }

    case 'readText': {
      await need(p.tabId);
      const [main, ...frames] = await pageTexts(p.tabId);
      return { text: [main ?? '', ...frames.map((t) => '\n— frame —\n' + t)].join('') };
    }

    case 'domQuery': {
      await need(p.tabId);
      const s = st(p.tabId);
      const limit = Math.min(p.limit || 30, 100);
      const { root } = await cmd(p.tabId, 'DOM.getDocument', { depth: 0 });
      const { nodeIds } = await cmd(p.tabId, 'DOM.querySelectorAll', { nodeId: root.nodeId, selector: p.selector });
      const matches = [];
      for (const nodeId of nodeIds.slice(0, limit)) {
        let desc; try { desc = (await cmd(p.tabId, 'DOM.describeNode', { nodeId })).node; } catch { continue; }
        const backendNodeId = desc.backendNodeId;
        const ref = 'q' + (++s.seq); s.refs.set(ref, { backendNodeId, sessionId: undefined });
        const attrs = {}; const a = desc.attributes || [];
        for (let i = 0; i < a.length; i += 2) attrs[a[i]] = a[i + 1];
        matches.push({ ref, tag: (desc.nodeName || '').toLowerCase(), href: attrs.href, id: attrs.id, class: attrs.class });
      }
      return { count: nodeIds.length, returned: matches.length, matches };
    }

    case 'find': {
      await need(p.tabId);
      const scored = await findCandidates(p.tabId, p.query);
      return { candidates: scored.slice(0, 10).map(({ score, full, ...c }) => c) };
    }

    case 'click': {
      await need(p.tabId);
      let x, y, node = null, intended = null;
      if (p.ref != null) {
        node = refNode(p.tabId, p.ref);
        const c = await absCenter(p.tabId, node.backendNodeId, node.sessionId);
        x = c.x; y = c.y;
        intended = await describeNode(p.tabId, node.backendNodeId, node.sessionId, node.frameId);
        // A disabled control ignores the click; saying ok here is how a stuck form looks like progress.
        if (intended?.disabled) throw new Error(`the ref's <${intended.tag}>${intended.label ? ` "${intended.label}"` : ''} is disabled, so a click does nothing — complete whatever enables it first (validate {ref, enabled:true} or wait_for), or check you have the right element`);
      } else {
        const pt = await pointOf(p.tabId, p);
        if (!pt) throw new Error('click needs a ref or {x,y}');
        x = pt.x; y = pt.y;
      }
      const geo = await pageGeometry(p.tabId);
      if (x < 0 || y < 0 || x > geo.viewport.width || y > geo.viewport.height) {
        throw new Error(`point (${Math.round(x)},${Math.round(y)}) is outside the ${geo.viewport.width}x${geo.viewport.height} viewport`
          + ' — scroll it into view, or pass space:"image"/"page" if the coordinate came from a screenshot');
      }
      // What is really under the cursor BEFORE we press. This is the receipt: a click swallowed by
      // an overlay/cookie banner says so instead of reporting a bare ok.
      const [before, covered] = await Promise.all([
        hitTest(p.tabId, x, y),
        node ? checkCovered(p.tabId, node.backendNodeId, node.sessionId, x, y, node.frameId) : Promise.resolve(null),
      ]);
      const button = p.button === 'right' ? 'right' : p.button === 'middle' ? 'middle' : 'left';
      const clickT0 = Date.now();
      const dialog = await humanClick(p.tabId, x, y, { button, double: !!p.double });
      const nav = dialog ? null : await settleNavigation(p.tabId, clickT0);
      // Lead with what took the click: the button, not the <svg><path> or <i> icon under the cursor.
      // The innermost element follows as `via` when it differs, which is where an overlay shows up.
      const leaf = before?.hit || null, target = before?.clickable || leaf;
      const brief = (d) => d && { tag: d.tag, ...(d.role ? { role: d.role } : {}), ...(d.label ? { label: d.label } : {}), ...(d.href ? { href: d.href } : {}), ...(d.disabled ? { disabled: true } : {}), selector: d.selector, ...(d.selectorMatches > 1 ? { selectorMatches: d.selectorMatches } : {}) };
      const out = { ok: true, point: { x: Math.round(x), y: Math.round(y) }, landedOn: brief(target), ...(before?.clickable ? { via: { tag: leaf.tag, ...(leaf.label && leaf.label !== target.label ? { label: leaf.label } : {}) } } : {}) };
      if (dialog) out.openedDialog = { ...dialog, next: 'the page is frozen until you answer it: dialog_handle {accept:true|false, promptText?}' };
      if (intended?.ariaDisabled) out.note = `the ref's <${intended.tag}> is aria-disabled: it took the click, but the page marks it unavailable — check what it did (read_page / validate)`;
      if (nav === 'committed') out.navigated = true;
      else if (nav === 'pending') out.navigating = true; // started, still loading: status.url may be the old page
      if (covered?.covered) {
        const by = covered.by;
        out.intercepted = `click at (${Math.round(x)},${Math.round(y)}) was over `
          + (by ? `<${by.tag}>${by.label ? ` "${by.label}"` : ''}` : 'nothing hit-testable')
          + `, not the ref's <${intended?.tag || '?'}>${intended?.label ? ` "${intended.label}"` : ''}`
          + ' — something is covering the target (modal, cookie banner, sticky header). Clear it and retry.';
      }
      return out;
    }

    case 'probePoint': {
      // Point-to-element: hand back what is really at a coordinate, with a ref you can click and a
      // selector you can reuse — so a coordinate guess converts into a reliable semantic target
      // instead of a blind retry.
      await need(p.tabId);
      const pt = await pointOf(p.tabId, p);
      if (!pt) throw new Error('probe_point needs {x,y}');
      const geo = await pageGeometry(p.tabId);
      const outside = pt.x < 0 || pt.y < 0 || pt.x > geo.viewport.width || pt.y > geo.viewport.height;
      const info = outside ? null : await hitTest(p.tabId, pt.x, pt.y);
      const out = {
        requested: { x: p.x, y: p.y, space: p.space || 'viewport' },
        viewportPoint: { x: Math.round(pt.x), y: Math.round(pt.y) },
        viewport: geo.viewport, scroll: geo.scroll,
        ...(outside ? { outsideViewport: true } : {}),
        ...(info || {}),
      };
      // Register a ref for the element actually there, so the next call can target it properly.
      if (info?.hit) {
        try {
          const { backendNodeId } = await cmd(p.tabId, 'DOM.getNodeForLocation', { x: Math.round(pt.x), y: Math.round(pt.y), includeUserAgentShadowDOM: false });
          if (backendNodeId != null) { const s = st(p.tabId); const ref = 'p' + (++s.seq); s.refs.set(ref, { backendNodeId, sessionId: undefined }); out.ref = ref; }
        } catch {}
      }
      if (p.annotate) { // picture of exactly where that point is, so a miss is visible not inferred
        const shot = await captureShot(p.tabId, { point: pt, marks: !!p.marks });
        return { __image: shot.image, mimeType: 'image/png', __meta: { ...out, screenshot: shot.shot, ...(shot.marks ? { marks: shot.marks } : {}) } };
      }
      return out;
    }

    case 'fill': {
      await need(p.tabId);
      const { backendNodeId, sessionId, frameId } = await editableTarget(p.tabId, refNode(p.tabId, p.ref));
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId, frameId);
      // Read the value back in the same call. A phone/date/currency/card field with an input mask
      // silently rewrites what you set, and a maxlength quietly truncates it — so "fill succeeded"
      // is not the same as "the field holds what you asked for". Reporting the difference here is
      // what turns a wrong value discovered three steps later into one you see immediately.
      const want = String(p.value ?? '');
      const { got, secret, type, viaSetter } = await fillField(p.tabId, dbg, objectId, backendNodeId, sessionId, want);
      // A date/time input silently rejects anything not in its wire format, leaving the field empty
      // while the page still displays a locale mask like mm/dd/yyyy. Without this the model sets a
      // perfectly reasonable-looking value, sees no error, and moves on with an empty field.
      if (DATE_FORMATS[type] && got === '' && want !== '') {
        throw new Error(`this is an <input type="${type}"> — it only accepts ${DATE_FORMATS[type]}, and rejected ${JSON.stringify(want)}, leaving the field empty. The mm/dd/yyyy you see is just how Chrome displays it. Re-fill using ${DATE_FORMATS[type]}.`);
      }
      // viaSetter: keystrokes could not reach the field, so the value was set directly. Frameworks
      // that listen for key events may not have seen the edit; say so instead of a bare ok.
      const how = viaSetter ? { viaSetter: true, note: 'set directly, not typed — the field could not take keyboard focus' } : {};
      if (got === want || got === undefined) return { ok: true, ...how };
      // Never echo a password back, even to report a mismatch.
      if (secret) return { ok: true, mismatch: 'the field did not keep the value exactly (length ' + String(got).length + ' vs ' + want.length + ')' };
      return { ok: true, mismatch: 'the field now holds ' + JSON.stringify(String(got).slice(0, 120)) + ', not what you set — an input mask or maxlength rewrote it. Reconcile before continuing.', value: got };
    }
    // Put the caret somewhere specific inside existing text, instead of the only two positions a
    // click gives you (wherever you happened to hit) or fill gives you (everything replaced).
    // This is what makes "change just this word" a single action rather than clear-and-retype.
    case 'selectText': {
      await need(p.tabId);
      const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId, frameId);
      const r = await cmd(dbg, 'Runtime.callFunctionOn', {
        objectId, returnByValue: true,
        functionDeclaration: `function(text, prefix, suffix, how){
          // A StaticText ref from read_page resolves to a TEXT NODE, not an element. A TreeWalker
          // rooted at a text node yields nothing, so climb to the containing element first.
          const host = this.nodeType === 3 ? this.parentElement : this;
          if (!host) return { ok: false, reason: 'this ref no longer has a containing element' };
          host.focus && host.focus();
          const editable = host.value !== undefined && (host.tagName === 'INPUT' || host.tagName === 'TEXTAREA');
          const hay = editable ? String(host.value) : (host.innerText || host.textContent || '');
          // prefix/suffix disambiguate which occurrence is meant when the text repeats.
          const needle = (prefix || '') + text + (suffix || '');
          const at = hay.indexOf(needle);
          if (at < 0) return { ok: false, reason: 'text not found in this element', length: hay.length, sample: hay.slice(0, 200) };
          if (hay.indexOf(needle, at + 1) >= 0) return { ok: false, reason: 'ambiguous — that text appears more than once; add prefix/suffix to pin the occurrence' };
          const s = at + (prefix || '').length, e = s + text.length;
          const from = how === 'after' ? e : s;
          const to = how === 'before' ? s : how === 'after' ? e : e;
          if (editable) { host.setSelectionRange(from, to); return { ok: true, start: from, end: to }; }
          // contenteditable / static text: walk text nodes to convert the string offset into a Range.
          const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
          let seen = 0, a = null, b = null, n;
          while ((n = walker.nextNode())) {
            const len = n.nodeValue.length;
            if (!a && seen + len >= from) a = [n, from - seen];
            if (!b && seen + len >= to) { b = [n, to - seen]; break; }
            seen += len;
          }
          if (!a || !b) return { ok: false, reason: 'could not map the offset onto the rendered text nodes' };
          const range = document.createRange();
          range.setStart(a[0], a[1]); range.setEnd(b[0], b[1]);
          const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
          return { ok: true, start: from, end: to };
        }`,
        arguments: [{ value: String(p.text ?? '') }, { value: String(p.prefix ?? '') }, { value: String(p.suffix ?? '') }, { value: String(p.selectionType || 'select') }],
      });
      const out = r.result?.value || {};
      if (!out.ok) throw new Error('select_text: ' + (out.reason || 'failed') + (out.sample ? ' — element text starts: ' + JSON.stringify(out.sample) : ''));
      return out;
    }
    case 'typeText': { // real per-char keystrokes so search-as-you-type / key-filtered / per-key OTP widgets fire
      await need(p.tabId);
      await typeHuman(p.tabId, String(p.text ?? ''));
      return { ok: true };
    }
    case 'pressKey': {
      await need(p.tabId);
      // support modifier chords like "Meta+A", "Ctrl+Shift+K"
      const parts = String(p.key).split('+');
      const base = parts.pop();
      let modifiers = 0;
      for (const m of parts) { const ml = m.toLowerCase(); if (ml === 'alt') modifiers |= 1; else if (ml === 'ctrl' || ml === 'control') modifiers |= 2; else if (ml === 'meta' || ml === 'cmd' || ml === 'command') modifiers |= 4; else if (ml === 'shift') modifiers |= 8; }
      const k = KEYS[base] || (base.length === 1
        ? { key: base, code: 'Key' + base.toUpperCase(), windowsVirtualKeyCode: base.toUpperCase().charCodeAt(0) }
        : { key: base, code: base, windowsVirtualKeyCode: 0 });
      // A printable key with no Alt/Ctrl/Meta must carry `text`, or CDP fires the event without
      // inserting the character (a chord like Ctrl+A intentionally omits text — it's a shortcut).
      const printable = base.length === 1 && !(modifiers & (1 | 2 | 4));
      const textField = printable ? { text: base } : {};
      const keyT0 = Date.now();
      await cmd(p.tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', modifiers, ...k, ...textField });
      await cmd(p.tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', modifiers, ...k });
      const nav = base === 'Enter' ? await settleNavigation(p.tabId, keyT0) : null;
      return { ok: true, ...(nav === 'committed' ? { navigated: true } : nav === 'pending' ? { navigating: true } : {}) };
    }
    case 'scroll': {
      await need(p.tabId);
      if (p.ref != null) { const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref); await cmd(dbgOf(p.tabId, sessionId), 'DOM.scrollIntoViewIfNeeded', { backendNodeId }); return { ok: true }; }
      const pt = (await pointOf(p.tabId, p)) || { x: 100, y: 100 };
      await cmd(p.tabId, 'Input.dispatchMouseEvent', { type: 'mouseWheel', x: pt.x, y: pt.y, deltaX: p.dx || 0, deltaY: p.dy || 300 });
      return { ok: true };
    }
    case 'selectOption': {
      await need(p.tabId);
      const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
      const dbg = dbgOf(p.tabId, sessionId);
      const objectId = await objectFor(dbg, backendNodeId, frameId);
      const r = await cmd(dbg, 'Runtime.callFunctionOn', {
        objectId,
        // match by option value OR visible label/text (doctrine advertises both)
        functionDeclaration: 'function(v){const o=[...(this.options||[])];const m=o.find(x=>x.value===v)||o.find(x=>(x.label||x.text||x.textContent||"").trim()===v);this.value=m?m.value:v;this.dispatchEvent(new Event("input",{bubbles:true}));this.dispatchEvent(new Event("change",{bubbles:true}));return !!m;}',
        arguments: [{ value: String(p.value ?? '') }],
        returnByValue: true,
      });
      return { ok: true, matched: !!r?.result?.value };
    }
    case 'drag': {
      await need(p.tabId);
      const from = p.fromRef != null ? await refPoint(p.tabId, p.fromRef) : await toViewport(p.tabId, p.fromX, p.fromY, p.space);
      const to = p.toRef != null ? await refPoint(p.tabId, p.toRef) : await toViewport(p.tabId, p.toX, p.toY, p.space);
      await moveTo(p.tabId, from.x, from.y);
      await pause(rnd(60, 140));
      await cmd(p.tabId, 'Input.dispatchMouseEvent', { type: 'mousePressed', x: from.x, y: from.y, button: 'left', clickCount: 1, buttons: 1 });
      await pause(rnd(80, 160));
      await moveTo(p.tabId, to.x, to.y, { buttons: 1 });
      await pause(rnd(60, 140));
      await cmd(p.tabId, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', clickCount: 1 });
      return { ok: true };
    }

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

    case 'findText': {
      await need(p.tabId);
      const q = String(p.query ?? '');
      if (!q) throw new Error('find_text needs a non-empty query');
      const max = Math.min(p.limit || 20, 50);
      let re = null;
      if (p.regex) { try { re = new RegExp(q, 'gi'); } catch (e) { throw new Error('find_text: invalid regex — ' + e.message); } }
      const texts = await pageTexts(p.tabId);
      const out = []; let count = 0, inFrames = 0;
      texts.forEach((t, part) => {
        const push = (i, len) => { if (out.length < max) { const st0 = Math.max(0, i - 40); out.push(t.slice(st0, i + len + 40).replace(/\s+/g, ' ').trim()); } };
        const before = count;
        if (re) { re.lastIndex = 0; let m; while ((m = re.exec(t)) && count < 10000) { count++; push(m.index, m[0].length); if (m.index === re.lastIndex) re.lastIndex++; } }
        else { const hay = t.toLowerCase(), n = q.toLowerCase(); let i = 0; while ((i = hay.indexOf(n, i)) >= 0 && count < 10000) { count++; push(i, n.length); i += n.length; } }
        if (part > 0) inFrames += count - before;
      });
      return { query: q, count, ...(inFrames ? { inFrames } : {}), matches: out };
    }

    // "Did it land?" as one cheap, deterministic call. Every check runs and reports its evidence, so
    // a failed assertion says what the page actually shows rather than just "no". No model is
    // consulted here on purpose: the outer model reads the evidence, and a nested classifier would
    // add cost and a second opinion without adding facts.
    case 'validate': {
      await need(p.tabId);
      const checks = [];
      const t = await chrome.tabs.get(p.tabId);
      const url = t.url || '';
      if (p.urlIncludes != null) checks.push({ check: 'urlIncludes', want: p.urlIncludes, ok: url.includes(String(p.urlIncludes)), got: url });
      if (p.urlMatches != null) { let ok = false; try { ok = new RegExp(String(p.urlMatches)).test(url); } catch { checks.push({ check: 'urlMatches', want: p.urlMatches, ok: false, got: 'invalid regex' }); }
        if (!checks.some((c) => c.check === 'urlMatches')) checks.push({ check: 'urlMatches', want: p.urlMatches, ok, got: url }); }
      if (p.titleIncludes != null) checks.push({ check: 'titleIncludes', want: p.titleIncludes, ok: String(t.title || '').includes(String(p.titleIncludes)), got: t.title });
      let texts = null;
      const textCount = async (q) => {
        if (!texts) texts = (await pageTexts(p.tabId)).map((t) => t.toLowerCase());
        const n = String(q).toLowerCase(); let c = 0;
        for (const t of texts) { let i = 0; while (n && (i = t.indexOf(n, i)) >= 0 && c < 1000) { c++; i += n.length; } }
        return c;
      };
      for (const q of [].concat(p.text ?? [])) { const c = await textCount(q); checks.push({ check: 'text', want: q, ok: c > 0, got: c + ' occurrence(s)' }); }
      for (const q of [].concat(p.textAbsent ?? [])) { const c = await textCount(q); checks.push({ check: 'textAbsent', want: q, ok: c === 0, got: c + ' occurrence(s)' }); }
      if (p.ref) {
        const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
        const dbg = dbgOf(p.tabId, sessionId);
        const objectId = await objectFor(dbg, backendNodeId, frameId);
        const r = await cmd(dbg, 'Runtime.callFunctionOn', { objectId, returnByValue: true, functionDeclaration: `function(){
          const el = this.nodeType === 3 ? this.parentElement : this; if (!el) return null;
          const cs = getComputedStyle(el), b = el.getBoundingClientRect();
          const visible = cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0 && b.width > 0 && b.height > 0;
          const checked = typeof el.checked === 'boolean' ? el.checked : el.getAttribute('aria-checked') === 'true';
          const enabled = !(el.disabled || el.getAttribute('aria-disabled') === 'true');
          return { visible, checked, enabled, value: el.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? (function(){ ${EDITOR_TEXT_BODY} }).call(el) : 'value' in el ? String(el.value) : null, text: (el.innerText || el.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 300), secret: el.type === 'password' };
        }` });
        const e = r.result?.value;
        if (!e) checks.push({ check: 'element', ok: false, got: 'ref no longer resolves to an element' });
        else {
          if (p.visible != null) checks.push({ check: 'visible', want: p.visible, ok: e.visible === !!p.visible, got: e.visible });
          if (p.enabled != null) checks.push({ check: 'enabled', want: p.enabled, ok: e.enabled === !!p.enabled, got: e.enabled });
          if (p.checked != null) checks.push({ check: 'checked', want: p.checked, ok: e.checked === !!p.checked, got: e.checked });
          if (p.value != null) checks.push({ check: 'value', want: e.secret ? '(secret)' : p.value, ok: e.value === String(p.value), got: e.secret ? '(secret, length ' + String(e.value ?? '').length + ')' : e.value });
          if (p.textContains != null) checks.push({ check: 'textContains', want: p.textContains, ok: e.text.toLowerCase().includes(String(p.textContains).toLowerCase()), got: e.text.slice(0, 120) });
        }
      }
      if (!checks.length) throw new Error('validate: nothing to check — pass urlIncludes/urlMatches/titleIncludes/text/textAbsent, or a ref/selector with visible/enabled/checked/value/textContains');
      const failed = checks.filter((c) => !c.ok);
      return { ok: failed.length === 0, passed: checks.length - failed.length, ...(failed.length ? { failed } : {}), checks };
    }

    case 'hover': {
      await need(p.tabId);
      const c = p.ref != null ? await refPoint(p.tabId, p.ref) : await pointOf(p.tabId, p);
      if (!c) throw new Error('hover needs a ref or {x,y}');
      await moveTo(p.tabId, c.x, c.y);
      return { ok: true };
    }

    case 'readConsole': {
      // The page's own console.* calls need the Runtime domain, which pages can detect (see
      // "stealth: our own JS world"). So it is switched on here, for this tab, only once someone
      // actually asks — network/intervention errors from the Log domain are captured regardless.
      await need(p.tabId);
      const s = st(p.tabId);
      let note;
      if (!s.consoleOn) {
        s.consoleOn = true;
        await rawCmd({ tabId: p.tabId }, 'Runtime.enable').catch(() => {});
        for (const sid of s.frames.keys()) await rawCmd({ tabId: p.tabId, sessionId: sid }, 'Runtime.enable').catch(() => {});
        note = 'console capture is now on for this tab (page console.* calls are recorded from here on, plus any Chrome still held from earlier). Turning it on is detectable by anti-bot scripts — call read_console with stop:true when done.';
      }
      if (p.stop) {
        s.consoleOn = false;
        await rawCmd({ tabId: p.tabId }, 'Runtime.disable').catch(() => {});
        for (const sid of s.frames.keys()) await rawCmd({ tabId: p.tabId, sessionId: sid }, 'Runtime.disable').catch(() => {});
        note = 'console capture is off for this tab again.';
      }
      // Third-party noise (an analytics beacon failing 50 times) drowns the errors that matter.
      // firstPartyOnly keeps messages whose source URL is on the page's own site, plus the ones that
      // carry no URL (the page's own console calls and thrown errors).
      let list = s.console;
      let dropped = 0;
      if (p.firstPartyOnly || p.level) {
        let site = null;
        try { site = siteOf(new URL((await chrome.tabs.get(p.tabId)).url).hostname); } catch {}
        list = list.filter((m) => {
          if (p.level && m.level !== p.level && !(p.level === 'warning' && m.level === 'warn')) return false;
          if (p.firstPartyOnly && m.url && site) { let h = ''; try { h = new URL(m.url).hostname; } catch {} if (h && siteOf(h) !== site) { dropped++; return false; } }
          return true;
        });
      }
      const out = list.slice(-(p.limit || 50)); if (p.clear) s.console = [];
      return { messages: out, ...(dropped ? { thirdPartyHidden: dropped } : {}), ...(note ? { note } : {}) };
    }
    case 'readNetwork': { const s = st(p.tabId); const out = [...s.network.values()].slice(-(p.limit || 50)); if (p.clear) s.network.clear(); return { requests: out }; }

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

    case 'setFiles': {
      await need(p.tabId);
      const { backendNodeId, sessionId, frameId } = refNode(p.tabId, p.ref);
      const files = Array.isArray(p.paths) ? p.paths : [p.paths];
      await cmd(dbgOf(p.tabId, sessionId), 'DOM.setFileInputFiles', { files, backendNodeId });
      return { ok: true, files };
    }

    case 'closeAgentTab': {
      if (!(await isAgentTab(p.tabId))) throw new Error('refusing to close a tab the agent did not open, or that a page opened outside an agent action — use tab_release to hand it back');
      await detach(p.tabId).catch(() => {});
      await chrome.tabs.remove(p.tabId);
      await forgetAgentTab(p.tabId);
      return { ok: true, closed: p.tabId };
    }

    case 'goBack': { await need(p.tabId); await cmd(p.tabId, 'Runtime.evaluate', { expression: 'history.back()' }); return { ok: true }; }
    case 'goForward': { await need(p.tabId); await cmd(p.tabId, 'Runtime.evaluate', { expression: 'history.forward()' }); return { ok: true }; }

    case 'waitFor': {
      await need(p.tabId);
      const deadline = Date.now() + Math.min(p.timeoutMs || 10000, 25000); // under the 30s host timeout
      const s = st(p.tabId);
      const ev = (expr) => cmd(p.tabId, 'Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }).then((r) => r.result?.value).catch(() => undefined);
      // A DOM condition is checked inside the page and re-checked on each mutation, so it returns
      // the moment it becomes true. The in-page wait is capped well under the call budget and the
      // loop survives navigations (a new document just means a new world on the next round).
      const domWait = (cond, ms) => ev(`new Promise((res)=>{const ok=()=>{try{return ${cond}}catch{return false}};if(ok())return res(true);
        let done=false;const fin=(v)=>{if(done)return;done=true;try{mo.disconnect()}catch{}clearTimeout(t);res(v)};
        const mo=new MutationObserver(()=>{if(ok())fin(true)});try{mo.observe(document,{subtree:true,childList:true,characterData:true,attributes:true})}catch{}
        const t=setTimeout(()=>fin(ok()),${Math.max(50, Math.min(ms, 5000))});})`);
      const cond = p.selector ? `!!document.querySelector(${JSON.stringify(p.selector)})`
        : p.textGone != null ? `!(document.body?.innerText||'').includes(${JSON.stringify(p.textGone)})`
        : p.text != null ? `(document.body?.innerText||'').includes(${JSON.stringify(p.text)})` : null;
      const matched = p.selector ? 'selector' : p.textGone != null ? 'textGone' : 'text';
      while (Date.now() < deadline) {
        const left = deadline - Date.now();
        if (cond) { if (await domWait(cond, left)) return { ok: true, matched }; if (Date.now() < deadline) await new Promise((res) => setTimeout(res, 50)); continue; }
        if (p.urlIncludes != null) { const t = await chrome.tabs.get(p.tabId); if ((t.url || '').includes(p.urlIncludes)) return { ok: true, matched: 'url', url: t.url }; }
        else if (p.state === 'networkidle') { if (s.lastRequestTs && Date.now() - s.lastRequestTs > 500) return { ok: true, matched: 'networkidle' }; }
        else { if ((await ev('document.readyState')) === 'complete') return { ok: true, matched: 'load' }; await loadAfter(s, Date.now() - 1, Math.min(left, 1000)); continue; }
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

    case 'challengeWait': {
      // Optional pre-check without waiting, so a caller can ask "is there one?" cheaply.
      if (p.check) return { challenge: await detectChallenge(p.tabId) };
      return await waitOutChallenge(p.tabId, { timeoutMs: p.timeoutMs || 120000, notify: p.notify !== false });
    }

    // Human-shaped input for the host-side `page` API (run tool), so scripted clicks and typing get
    // the same pointer paths, dwell and key rhythm as the atomic tools, sharing one pointer per tab.
    case 'humanInput': {
      await need(p.tabId);
      const k = p.kind;
      if (k === 'move') { await moveTo(p.tabId, p.x, p.y, p.buttons ? { buttons: p.buttons } : {}); return { ok: true }; }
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
    // Frame plumbing for the host-side programmable `page` API (run tool): enumerate cross-origin
    // frame sessions and get a frame's accumulated top-viewport offset for coordinate translation.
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
      // The origin bundle_assets trusts comes from the browser, not from the page: the page
      // controls every value the expression above returns. Bracketing it with two reads also
      // catches a navigation that lands mid-inventory.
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
      if (p.assetIds && p.assetIds.length) picked = picked.filter((a) => p.assetIds.includes(a.id));
      else if (p.kinds && p.kinds.length) picked = picked.filter((a) => p.kinds.includes(a.kind));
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
  // Generic event ring, on top of the console/network digests below. read_console and read_network
  // cover the usual questions; this is for the rest of the protocol — a lifecycle event, a CSS or
  // Animation domain you enabled yourself via `cdp` — which otherwise fires and is gone.
  if (cdpMethod === 'Page.downloadWillBegin') s.begun = [...(s.begun || []).slice(-49), { guid: cdpParams.guid, url: cdpParams.url, name: cdpParams.suggestedFilename || cdpParams.url }];
  if (!s.events) { s.events = []; s.evSeq = 0; }
  if (cdpParams?.request?.postData?.length > 4000) cdpParams = { ...cdpParams, request: { ...cdpParams.request, postData: cdpParams.request.postData.slice(0, 4000), postDataCut: true } };
  s.events.push({ sequence: ++s.evSeq, method: cdpMethod, params: cdpParams, ...(source.sessionId ? { sessionId: source.sessionId } : {}) });
  if (s.events.length > (s.dev ? 4000 : 1000)) { s.events.shift(); s.evTruncated = true; }
  if (s.dev) recordForDevelopers(tabId, s, source, cdpMethod, cdpParams);
  watchTab(s, tabId, cdpMethod, cdpParams, !source.sessionId);
  if (cdpMethod === 'Runtime.bindingCalled' && cdpParams.name === '__cbbUserEvent' && s.userRec) {
    try { const e = JSON.parse(cdpParams.payload); if (e.type !== 'noop' && s.userRec.events.length < 2000) s.userRec.events.push(e); } catch {}
    return;
  }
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
    // A dialog freezes the page's CDP — record it so the agent sees it in the status header and can
    // clear it (dialog_handle). beforeunload we auto-accept when the agent itself navigates; after a
    // click it stays open, since leaving would drop what was typed.
    s.dialog = { type: cdpParams.type, message: cdpParams.message, defaultPrompt: cdpParams.defaultPrompt };
    if (cdpParams.type !== 'beforeunload' && dialogOpened(s, tabId, cdpParams)) s.dialog = null;
    else if (cdpParams.type === 'beforeunload' && (Date.now() - (s.leavingTs || 0) < 10000 || !ownerOf(tabId)[0])) { cmd(tabId, 'Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); s.dialog = null; }
    else if (s.dialogWaiters) for (const w of [...s.dialogWaiters]) w(s.dialog);
  } else if (cdpMethod === 'Page.javascriptDialogClosed') {
    s.dialog = null; s.dialogClosedAt = Date.now();
  } else if (cdpMethod === 'Page.loadEventFired' && !source.sessionId) {
    s.lastLoadTs = Date.now();
    if (s.loadWaiters) { for (const w of s.loadWaiters) w(); s.loadWaiters = []; }
  } else if (cdpMethod === 'Log.entryAdded') {
    // Network and browser-intervention errors (failed loads, CSP, mixed content). This is the part
    // of the old console stream that needs no Runtime domain.
    const e = cdpParams.entry || {};
    if (e.level === 'error' || e.level === 'warning') {
      s.console.push({ level: e.level, text: (e.source ? e.source + ': ' : '') + (e.text || ''), ts: e.timestamp, ...(e.url ? { url: e.url } : {}) });
      if (s.console.length > 500) s.console.shift();
    }
  } else if (cdpMethod === 'Page.frameStartedNavigating' && !source.sessionId && (!s.topFrameId || cdpParams.frameId === s.topFrameId)) {
    s.navStartTs = Date.now(); s.lastNavStart = { loaderId: cdpParams.loaderId, ts: Date.now() };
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
    if (s.worlds) { s.worlds.delete(source.sessionId || 'main'); s.worlds.delete('main:' + (source.sessionId || 'main')); if (cdpParams.frame?.id) s.worlds.delete((source.sessionId || 'main') + '#' + cdpParams.frame.id); }
    if (!cdpParams.frame?.parentId) {
      // New main-frame document: every backendDOMNodeId from the old one is dead, so a delta against
      // it would be pure noise. Drop the baseline and let the next read_page return a full tree. The
      // asset inventory goes too: its URLs and origin belong to the old document.
      s.ax = null; s.listenerBids = null; s.assets = null; s.assetsDoc = null; s.challenge = null;
      if (s.contexts) s.contexts.delete('main');
      // The user recorder's document-start script runs in the new document's world; give that world
      // the binding it reports through (bindings reach only worlds that exist when added).
      if (s.userRec) rawCmd({ tabId }, 'Runtime.addBinding', { name: '__cbbUserEvent', executionContextName: WORLD }).catch(() => {});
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
  const s = state.get(source.tabId);
  if (reason === 'canceled_by_user') setTrouble(source.tabId, 'bar', 'the user closed the browser\'s "is debugging this browser" bar, which took control of the tab away');
  if (s?.paused) { s.attached = false; s.worlds = null; return; }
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
