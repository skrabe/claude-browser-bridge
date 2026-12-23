// Every action handler, run once against a stubbed debugger. Not a behaviour test: it proves each
// handler's code path is wired (no name used before it is defined, no block left inside the wrong
// function). Both such slips passed every other unit test and only showed up in a live browser.
import vm from 'node:vm';
import { complete, source } from './source.mjs';

const code = source();
const L = () => ({ addListener() {}, removeListener() {} });
function reply(method, params) {
  switch (method) {
    case 'DOM.resolveNode': return { object: { objectId: 'o1' } };
    case 'DOM.getBoxModel': return { model: { content: [10, 10, 110, 10, 110, 30, 10, 30], border: [10, 10, 110, 10, 110, 30, 10, 30] } };
    case 'Page.getFrameTree': return { frameTree: { frame: { id: 'F' }, childFrames: [] } };
    case 'Page.createIsolatedWorld': return { executionContextId: 9 };
    case 'Page.getLayoutMetrics': return { cssLayoutViewport: { clientWidth: 800, clientHeight: 600, pageX: 0, pageY: 0 }, cssVisualViewport: { clientWidth: 800, clientHeight: 600, pageX: 0, pageY: 0, scale: 1 } };
    case 'Accessibility.getFullAXTree': return { nodes: [{ nodeId: '1', role: { value: 'textbox' }, name: { value: 'Email' }, backendDOMNodeId: 5 }] };
    case 'Runtime.callFunctionOn': return { result: { value: 'token' } };
    case 'Runtime.evaluate': return { result: { value: true } };
    default: return {};
  }
}
const chrome = {
  storage: { local: { async get() { return {}; }, async set() {} }, session: { async get() { return {}; }, async set() {} } },
  runtime: { connectNative() { throw new Error('no host'); }, getManifest: () => ({ version: 'test' }), onStartup: L(), onInstalled: L(), onMessage: L(), lastError: null, getURL: (p) => p },
  downloads: { onCreated: L(), onChanged: L() },
  tabs: { onRemoved: L(), onCreated: L(), async get(id) { return { id, url: 'https://x.test/', title: 'X', status: 'complete' }; }, async query() { return []; } },
  tabGroups: { async query() { return []; } }, windows: { async getAll() { return []; } }, bookmarks: {},
  alarms: { create() {}, onAlarm: L() },
  debugger: { onEvent: L(), onDetach: L(), attach(t, v, cb) { cb(); }, sendCommand(d, m, p, cb) { setTimeout(() => cb(reply(m, p)), 0); } },
  scripting: {},
};
const ctx = vm.createContext({ crypto, chrome: complete(chrome), setTimeout, clearTimeout, setInterval() {}, clearInterval() {}, console, Date, JSON, Math, Promise, Map, Set, Object, Array, String, Number, Boolean, RegExp, Error, NodeFilter: {}, navigator: { userAgent: 'Mac' } });
vm.runInContext(code, ctx);

let pass = 0, fail = 0;
const ok = (name, cond, why) => { console.log((cond ? '  ok   ' : '  FAIL ') + name + (cond ? '' : '  ' + why)); cond ? pass++ : fail++; };
const tab = 42;
ctx.st(tab).refs.set('m1', { backendNodeId: 5 });
const calls = [
  ['getInfo', {}], ['getUserTabs', {}], ['cdpEvents', { tabId: tab }], ['markRef', { tabId: tab, ref: 'm1' }], ['screenshot', { tabId: tab, ref: 'm1' }], ['screenshot', { tabId: tab, marks: true }],
  ['humanInput', { tabId: tab, kind: 'click', x: 20, y: 20 }], ['humanInput', { tabId: tab, kind: 'type', text: 'hi\n' }], ['humanInput', { tabId: tab, kind: 'clear' }], ['humanInput', { tabId: tab, kind: 'drag', from: { x: 1, y: 1 }, to: { x: 9, y: 9 } }],
  ['readConsole', { tabId: tab, clear: true }], ['readNetwork', { tabId: tab }], ['getNetworkBody', { tabId: tab, requestId: '1' }], ['getDialog', { tabId: tab }], ['handleDialog', { tabId: tab }], ['waitFor', { tabId: tab, state: 'networkidle', timeoutMs: 1 }],
  ['clipboardRead', { tabId: tab }], ['clipboardWrite', { tabId: tab, text: 'x' }], ['developer', { tabId: tab, on: true }], ['developerLog', { tabId: tab }], ['developerMocks', { tabId: tab, mocks: [] }],
  ['executeCdp', { tabId: tab, cdpMethod: 'Runtime.evaluate', cdpParams: { expression: '1' } }], ['listFrames', { tabId: tab }], ['frameOffsetOf', { tabId: tab }], ['perfStart', { tabId: tab }], ['handoffState', { tabId: tab }],
];
// A wiring slip surfaces as a ReferenceError or TypeError on an undefined name; anything else is a
// stub that could not answer a real browser question, which is fine here.
const WIRING = /is not defined|Cannot access .* before initialization|is not a function|Cannot read properties of undefined \(reading '(?:has|get|set|tag|ariaDisabled)'\)/;
for (const [m, p] of calls) {
  let err = null;
  try { await ctx.handle(m, p); } catch (e) { err = e; }
  ok(`${m}${p.kind ? ' ' + p.kind : ''} is wired`, !(err && WIRING.test(String(err.message))), err && err.message);
}
{
  const { status } = await ctx.handle('handleDialog', { tabId: tab });
  ok('answering a dialog says where the page is', status?.url === 'https://x.test/' && status.title, JSON.stringify(status));
  ctx.st(77).dialog = { type: 'alert', message: 'hi' };
  let msg = '';
  try { await ctx.handle('screenshot', { tabId: 77 }); } catch (e) { msg = e.message; }
  ok('a page call while a dialog is open fails naming it', /JS alert is open/.test(msg), msg);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
