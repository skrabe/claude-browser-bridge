import vm from 'node:vm';
import { complete, source } from './source.mjs';

const timers = [];
const silent = { addListener() {} };
let lost;
let heard;
const chrome = complete({
  storage: { local: { async get() { return {}; }, async set() {} }, session: { async get() { return {}; }, async set() {} } },
  runtime: { connectNative: () => ({ onMessage: { addListener: listener => (heard = listener) }, onDisconnect: { addListener: listener => (lost = listener) }, postMessage() {} }), getURL: path => path },
  alarms: { create() {}, clear() {}, onAlarm: silent },
  tabs: { async query() { return []; }, async get() { return {}; } },
});
const context = vm.createContext({
  chrome, crypto, console, Date, JSON, Math, Promise, Map, Set, Object, Array, String, Number, Boolean, RegExp, Error, URL, NodeFilter: {}, setInterval() {}, clearInterval() {},
  setTimeout: (work, delay) => timers.push({ work, delay }) && timers.at(-1),
  clearTimeout: timer => timer && (timer.cleared = true),
});
vm.runInContext(source(), context, { filename: 'background.js' });

let failed = 0;
const ok = (name, good) => {
  console.log((good ? '  ok   ' : '  FAIL ') + name);
  if (!good) failed++;
};
const connects = () => timers.filter(timer => timer.work.name === 'connect');
const letsGo = () => timers.filter(timer => timer.delay === 45_000);
for (let round = 0; round < 12; round++) {
  lost();
  connects().at(-1).work();
}
const delays = connects().map(timer => timer.delay);
ok('waits longer after each failed start of the host, up to 10 s', delays[0] === 150 && delays[1] === 300 && delays.at(-1) === 10_000);
ok('failed starts do not put off letting go of the tabs', letsGo().length === 1 && !letsGo()[0].cleared);
heard({ id: 1, method: 'none' });
ok('an answer from the host keeps the tabs', !!letsGo()[0].cleared);
lost();
ok('after a good connection the first try comes soon again', connects().at(-1).delay === 150 && letsGo().length === 2);
console.log(failed ? `${failed} failed` : `${4 - failed} passed, 0 failed`);
process.exit(failed ? 1 : 0);
