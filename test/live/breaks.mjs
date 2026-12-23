import { agent, browser, pause, report, site } from './lab.mjs';

const only = process.env.LAB_ONLY || process.argv[2] ? new RegExp(process.env.LAB_ONLY || process.argv[2]) : null;
const [part, parts] = (process.env.LAB_PART || '0/1').split('/').map(Number);
const index = +(process.env.LAB_INDEX || 40) + part;
const shop = await site();
const { check, end } = report();
let lab;
let hand;

const TYPING = [...Array.from({ length: 12 }, (_, at) => ({ do: 'type', on: 'Field ' + (at + 1), text: 'value ' + (at + 1) })), { do: 'click', on: { text: 'Send order', role: 'button' } }, { do: 'expect', see: 'placed', secs: 5 }];
const LIMIT = 10_000;
const user = (words, work) => lab.onPage(words, work);
const tabOf = words => lab.worker(`chrome.tabs.query({}).then(all => all.find(each => (each.url + each.title).includes(${JSON.stringify(words)}))?.id)`);

const table = {
  'worker killed': { hit: () => lab.killWorker(), finishes: true },
  'extension reloaded': { hit: () => lab.worker('setTimeout(() => chrome.runtime.reload(), 20), 1'), finishes: true },
  'native host killed': { hit: () => lab.hosts().forEach(pid => process.kill(pid, 'SIGKILL')), finishes: true },
  'browser closed and restarted': { hit: async () => {
    await lab.stop();
    await lab.start();
  }, says: /browser (was )?(closed|restarted|quit)/i },
  'browser closed for good': { hit: () => lab.stop(), says: /browser was closed/i, after: () => lab.start(), nextMayFail: true },
  'server killed': { hit: () => hand.restart(), says: /SERVER GONE/, resumes: false, nextSays: /was restarted/ },
  'tab crashed': { hit: () => lab.crashPages(), says: /crash/i, finishes: true },
  'tab closed': { hit: async () => {
    const { id } = await lab.target('/work');
    await lab.root(open => open.send('Target.closeTarget', { targetId: id }));
  }, says: /closed/i, nextMayFail: true, resumes: false },
  'tab discarded': { hit: async () => {
    const id = await tabOf('/work');
    await lab.worker(`new Promise(done => chrome.debugger.detach({ tabId: ${id} }, () => done(void chrome.runtime.lastError))).then(() => chrome.tabs.discard(${id})).then(tab => tab?.id)`);
  }, says: /unload|discard/i, finishes: true },
  'user navigates it': { hit: () => user('/work', open => open.send('Page.navigate', { url: shop.url + '/next', transitionType: 'address_bar' })), says: /user|address|somebody/i, resumes: false },
  'user reloads it': { hit: () => user('/work', open => open.send('Page.reload')), says: /user reloaded/i },
  'user switches tabs': { hit: () => lab.worker(`chrome.tabs.create({ url: ${JSON.stringify(shop.url)} + '/next', active: true }).then(() => 1)`), finishes: true },
  'tab moved to another window': { hit: async () => {
    const id = await tabOf('/work');
    await lab.worker(`chrome.windows.create({ tabId: ${id} }).then(() => 1)`);
  }, finishes: true },
  'debugging bar dismissed': { hit: async () => {
    const id = await tabOf('/work');
    await lab.worker(`debuggerGone({ tabId: ${id} }, 'canceled_by_user'), new Promise(done => chrome.debugger.detach({ tabId: ${id} }, () => done(void chrome.runtime.lastError)))`);
  }, says: /debugging|bar/i },
  'devtools opened on it': { hit: () => lab.root(async open => {
    const { id } = await lab.target('/work');
    await open.send('Target.openDevTools', { targetId: id });
  }), finishes: true },
  'user types in it': { hit: () => user('/work', async open => {
    for (const letter of 'zzz') await open.send('Input.dispatchKeyEvent', { type: 'char', text: letter });
  }), says: null, resumes: false },
  'everything paused 12 s': { hit: async () => {
    lab.signal('SIGSTOP');
    hand.signal('SIGSTOP');
    await pause(12_000);
    lab.signal('SIGCONT');
    hand.signal('SIGCONT');
  }, finishes: true },
  'browser frozen': { hit: () => lab.signal('SIGSTOP'), says: /not (answer|respond)/i, after: () => lab.signal('SIGCONT') },
};

const moments = {
  typing: async (name, running) => {
    const open = await lab.page('/work');
    for (let round = 0; round < 1500; round++) if (await open.run('document.querySelector("[name=f5]").value.length > 2')) break;
    else await pause(4);
    open.close();
  },
  sending: () => new Promise(done => (shop.hooks.order = async () => {
    shop.hooks.order = null;
    done();
    await pause(500);
  })),
};
const show = (title, reply) => process.env.LAB_SHOW && console.log(`\n--- ${title} (${reply.ms} ms)\n${reply.text}\n---`);

const straight = async (name, entry, moment) => {
  const label = `${name}, ${moment}`;
  shop.orders.length = 0;
  hand = agent(lab.sock);
  const opened = await hand.call('open', { url: shop.url + '/work', goal: 'place the order' });
  if (opened.error) return check(label + ': opens', false, opened.text);
  const now = moments[moment]();
  const running = hand.act(TYPING);
  await Promise.race([now, running]);
  let broke = performance.now();
  await entry.hit();
  if (/paused|restarted/.test(name)) broke = performance.now();
  const reply = await running;
  const took = Math.round(reply.at - broke);
  show(`${label}, answered ${took} ms after the break`, reply);
  const finished = /Plan finished/.test(reply.text);
  check(`${label}: answers in time`, took < (finished ? 25_000 : LIMIT), `${took} ms\n${reply.text}`);
  if (entry.finishes && moment === 'typing') check(`${label}: carries on to the end`, finished && shop.orders.length === 1, `${shop.orders.length} orders\n${reply.text}`);
  if (!finished) {
    if (entry.says) check(`${label}: says what happened`, entry.says.test(reply.text), reply.text);
    if (moment === 'sending' && !/GONE/.test(reply.text)) check(`${label}: says what became of the order`, /unknown|did arrive|had arrived|waiting inside/.test(reply.text), reply.text);
  }
  await entry.after?.();
  if (!finished) {
    const next = await hand.call('look');
    show(`${label}, next call`, next);
    check(`${label}: the next call answers`, next.ms < LIMIT && (entry.nextMayFail || !next.error), `${next.ms} ms\n${next.text}`);
    if (entry.nextSays) check(`${label}: the next call explains`, entry.nextSays.test(next.text) && (moment === 'typing' || /Send order/.test(next.text)), next.text);
    if (entry.resumes !== false) {
      const resumed = await hand.call('act', { resume: 'retry' });
      show(`${label}, resume`, resumed);
      if (moment === 'typing') check(`${label}: resume ends the job`, /Plan finished/.test(resumed.text) && shop.orders.length === 1, `${shop.orders.length} orders\n${resumed.text}`);
      if (moment === 'sending') check(`${label}: resume does not send it again`, shop.orders.length === 1, resumed.text);
      if (moment === 'sending' && /unknown/.test(resumed.text)) {
        const again = await hand.act([{ do: 'click', on: { text: 'Send order', role: 'button' } }]);
        show(`${label}, blind repeat`, again);
        check(`${label}: refuses a blind repeat`, /still unknown/.test(again.text), again.text);
      }
    }
    const again = await hand.call('open', { url: shop.url + '/next' });
    check(`${label}: opening a page works`, !again.error && /You arrived/.test(again.text), again.text);
  }
  check(`${label}: never two orders`, shop.orders.length <= 1, shop.orders.length);
  const broken = shop.orders[0] && Object.entries(JSON.parse(shop.orders[0].body)).filter(([key, value]) => key !== 'press' && value !== 'value ' + key.slice(1));
  if (broken) check(`${label}: the order holds what was meant`, !broken.length, JSON.stringify(broken));
  if (hand.errors.length) check(`${label}: nothing on stderr`, false, hand.errors.join(''));
  await hand.end();
};

const jobs = Object.entries(table).flatMap(([name, entry]) => Object.keys(moments).map(moment => [name, entry, moment])).filter(([name, , moment]) => !only || only.test(`${name}, ${moment}`));
for (const [at, [name, entry, moment]] of jobs.entries()) {
  if (at % parts !== part) continue;
  try {
    lab = await browser(index);
    await straight(name, entry, moment);
  } catch (error) {
    check(`${name}, ${moment}: test ran`, false, error.stack);
    await hand?.end();
  }
  shop.hooks.order = null;
  await lab?.close().catch(() => {});
}
shop.close();
process.exit(end() ? 1 : 0);
