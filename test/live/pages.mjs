import { agent, browser, pause, report, site } from './lab.mjs';

const only = process.env.LAB_ONLY ? new RegExp(process.env.LAB_ONLY) : null;
const [part, parts] = (process.env.LAB_PART || '0/1').split('/').map(Number);
const lab = await browser(+(process.env.LAB_INDEX || 40) + part);
const shop = await site();
const { check, end } = report();
const LIMIT = 10_000;
let hand;
const show = (title, reply) => process.env.LAB_SHOW && console.log(`\n--- ${title} (${reply.ms} ms)\n${reply.text.slice(0, 2500)}\n---`);
const say = async (title, work, wanted, { limit = LIMIT, fails } = {}) => {
  const reply = await work;
  show(title, reply);
  check(`${title}: in time`, reply.ms < limit, reply.ms + ' ms');
  if (wanted) check(`${title}: says so`, wanted.test(reply.text), reply.text);
  if (fails === false) check(`${title}: no error`, !reply.error, reply.text);
  return reply;
};
const open = (path, more = {}) => hand.call('open', { url: shop.url + path, ...more });
const click = text => ({ do: 'click', on: { text, role: 'button' } });
const works = title => say(`${title}, then a normal page`, open('/next'), /You arrived/, { fails: false });

const sending = async ways => {
  const hits = { 'host killed': () => lab.hosts().forEach(pid => process.kill(pid, 'SIGKILL')), 'worker killed': () => lab.killWorker(), 'tab crashed': () => lab.crashPages() };
    for (const [way, step] of Object.entries(ways)) for (const [name, hit] of Object.entries(hits)) {
      shop.orders.length = 0;
      await open('/work');
      const arrived = new Promise(done => (shop.hooks.order = async () => {
        shop.hooks.order = null;
        done();
        await pause(400);
      }));
      const plan = hand.act([{ do: 'type', on: 'Field 1', text: 'one' }, step, { do: 'expect', see: 'placed', secs: 3 }]);
      await Promise.race([arrived, plan]);
      await hit();
      await say(`${way}, ${name}`, plan, /unknown|did arrive|had arrived|Plan finished/, { limit: 20_000 });
      await say(`${way}, ${name}: resume`, hand.call('act', { resume: 'retry' }));
      check(`${way}, ${name}: one order`, shop.orders.length === 1, shop.orders.length);
    }
};

const cases = {
  async 'never answers'() {
    await say('page that never answers', open('/never'), /not answered|still loading/i);
    await say('look at it', hand.call('look'), /not answered|goes on loading/i);
    await works('never answers');
  },
  async 'half a page'() {
    await say('half a page', open('/half'), /Half a page/, { fails: false });
    await say('press in half a page', hand.act([click('Press')]), /Pressed/, { fails: false });
  },
  async 'slow server'() {
    await say('slow server', open('/slow?ms=14000'), /not answered|still loading/i);
    await pause(5500);
    await say('slow server later', hand.call('look'), /Slow page/, { fails: false });
  },
  async 'busy page'() {
    await open('/hog?ms=25000');
    await say('page that hogs', hand.act([click('Compute'), { do: 'expect', see: 'Computed' }]), /busy|does not react/);
    await say('look while it hogs', hand.call('look'), /busy|does not react/);
    await works('hogging');
  },
  async 'busy page that ends'() {
    await open('/hog?ms=14000');
    await say('page that hogs 14 s', hand.act([click('Compute'), { do: 'expect', see: 'Computed' }]), /waiting inside the page/);
    await say('resume with a wait', hand.act([{ do: 'wait', secs: 8 }], { resume: 'retry' }), /Plan finished[\s\S]*Computed/, { limit: 16_000 });
  },
  async 'alerts without end'() {
    await open('/alerts');
    await say('alert loop', hand.act([click('Go')]), /dialog|alert/i);
    await say('answer the alert loop', hand.call('dialog', { accept: true }), /without end|Alerts/);
    await say('after the alert loop', hand.call('look'), /Alerts|same screen/, { fails: false });
    await open('/alerts-timer');
    await say('alert timer', hand.act([click('Go')]), /dialog|alert/i);
    await say('answer the alert timer', hand.call('dialog', { accept: true }), /without end|Alerts timer/);
    await say('after the alert timer', hand.act([{ do: 'read', on: 'Fine print' }]), /Fine print/, { fails: false });
  },
  async 'a dialog is left open'() {
    await open('/confirm');
    await say('confirm', hand.act([click('Delete')]), /Really delete/);
    await say('look with it open', hand.call('look'), /Really delete/);
    await say('answer no', hand.call('dialog', { accept: false }), /Kept/, { fails: false });
    await say('confirm again', hand.act([click('Delete')]), /Really delete/);
    await works('open dialog');
  },
  async 'huge page'() {
    await say('500000 elements', open('/huge?n=500000'), /Huge/, { fails: false, limit: 15_000 });
    await say('press in it', hand.act([click('Top button')]), /Pressed/, { fails: false });
    await say('type in it', hand.act([{ do: 'type', on: 'Note', text: 'hello there' }]), /hello there/, { fails: false, limit: 15_000 });
    await say('find in it', hand.call('find', { queries: ['Open 4321'] }), /4321/, { fails: false });
    await works('huge');
  },
  async 'network gone'() {
    await open('/work');
    await lab.onPage('/work', async user => {
      await user.send('Network.enable');
      await user.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
      await say('order without network', hand.act([click('Send order')]), /did not leave this computer/);
      check('order without network: none arrived', shop.orders.length === 0);
      await user.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await say('resume with network', hand.call('act', { resume: 'retry' }), /placed/, { fails: false });
      check('resume with network: one order', shop.orders.length === 1, shop.orders.length);
    });
    await say('address without a server', hand.call('open', { url: 'http://127.0.0.1:9/' }), /did not load|refused/i);
    await works('network');
  },
  async 'answer lost'() {
    shop.orders.length = 0;
    await open('/work');
    shop.flags.drop = true;
    await say('answer lost', hand.act([click('Send order')]), /unknown whether/);
    shop.flags.drop = false;
    await say('blind repeat', hand.act([click('Send order')]), /still unknown/);
    await say('blind resume', hand.call('act', { resume: 'retry' }), /unknown|no paused/);
    check('answer lost: one order', shop.orders.length === 1, shop.orders.length);
    await say('meant repeat', hand.act([{ ...click('Send order'), again: true }]), /placed/);
    check('meant repeat: two orders', shop.orders.length === 2, shop.orders.length);
    shop.orders.length = 0;
    await open('/shop');
    shop.flags.drop = true;
    await say('form post, answer lost', hand.act([{ do: 'type', on: 'Name', text: 'Mila' }, click('Place order')]), /unknown whether/);
    shop.flags.drop = false;
    check('form post: sent once', new Set(shop.orders.map(each => each.body)).size === 1, JSON.stringify(shop.orders));
  },
  async 'slow answer'() {
    shop.orders.length = 0;
    await open('/work');
    shop.flags.delay = 6000;
    await say('slow answer', hand.act([click('Send order')]), /no answer yet/);
    await say('and then', hand.act([{ do: 'expect', see: 'placed', secs: 6 }]), /placed/, { fails: false });
    shop.flags.delay = 0;
    check('slow answer: one order', shop.orders.length === 1, shop.orders.length);
  },
  async 'the user takes over'() {
    const go = path => lab.worker(`chrome.tabs.query({}).then(all => chrome.tabs.update(all.findLast(tab => /\\/(work|next)$/.test(tab.url)).id, { url: '${shop.url}${path}' })).then(() => 1)`);
    const badge = () => lab.worker('chrome.action.getBadgeText({})');
    const titles = () => lab.worker('chrome.tabGroups.query({}).then(all => all.map(each => each.title).join())');
    await open('/work', { goal: 'hand' });
    await say('hand over', hand.act([{ do: 'handoff', ask: 'Open your orders', until: { url: '/orders' } }, { do: 'read', on: 'main', as: 'then' }]), /Waiting for the user/);
    await go('/next');
    await pause(700);
    for (let round = 0; round < 20 && !(await hand.call('look', { text: true })).text.includes('You arrived'); round++) await pause(200);
    await say('still waiting after another page', hand.call('look', { text: true }), /You arrived/);
    await lab.killWorker();
    await pause(6000);
    check('asked again after the extension restarted', (await badge()) === '1' && /Your turn/.test(await titles()), `${await badge()} ${await titles()}`);
    await go('/orders');
    await say('done by going elsewhere', hand.call('act', { resume: 'wait' }), /Plan finished[\s\S]*what you waited for is on the page/, { fails: false });
    check('its mark is gone', (await badge()) === '' && !/Your turn/.test(await titles()), `${await badge()} ${await titles()}`);
    await open('/work');
    await say('hand over again', hand.act([{ do: 'handoff', ask: 'Look here', until: { url: '/never-there' } }]), /Waiting for the user/);
    await hand.restart();
    await pause(6500);
    check('a dead agent leaves no request behind', (await badge()) === '' && !/Your turn/.test(await titles()), `${await badge()} ${await titles()}`);
  },
  async 'sending with Enter'() {
    await sending({ enter: { do: 'type', on: 'Field 3', text: 'last', enter: true } });
  },
  async 'sending with the form step'() {
    await sending({ form: { do: 'form', answers: Array.from({ length: 12 }, (_, at) => ({ q: `Field ${at + 1}`, a: `value ${at + 1}` })), next: 'Send order', until: 'placed' } });
  },
  async 'form step on a slow server'() {
    const form = { do: 'form', answers: Array.from({ length: 12 }, (_, at) => ({ q: `Field ${at + 1}`, a: `value ${at + 1}` })), next: 'Send order' };
    const run = async (name, slow, wanted, more = {}, then) => {
      shop.orders.length = 0;
      await open('/work');
      let asked = 0;
      shop.hooks.order = async () => {
        asked++;
        await pause(slow);
      };
      const reply = await say(`form, ${name}`, hand.act([{ ...form, ...more }]), wanted, { limit: 25_000 });
      if (then) await then();
      check(`form, ${name}: sent once`, asked === 1, `${asked}\n${reply.text}`);
      shop.hooks.order = null;
    };
    await run('answer after 6 s', 6000, /Plan finished/, { until: 'placed' });
    await run('answer after 6 s, no until', 6000, /Plan finished[\s\S]*not pressed again/);
    await run('answer at once, no until', 0, /Plan finished[\s\S]*not pressed again/);
    await run('answered, but until never shows', 0, /did not appear; it was not pressed again/, { until: 'Never shown' });
    await run('answer after 19 s', 19_000, /has not answered yet; it was not pressed again/, { until: 'placed' }, () => say('form, answer after 19 s: resume', hand.call('act', { resume: 'retry' }), /arrived|unknown/));
  },
  async 'check first, then resume'() {
    const lose = async () => {
      shop.orders.length = 0;
      await open('/work');
      shop.flags.drop = true;
      await hand.act([{ do: 'type', on: 'Field 1', text: 'one' }, { ...click('Send order'), again: true }, { do: 'expect', see: 'placed' }]);
      shop.flags.drop = false;
    };
    const again = () => hand.call('act', { resume: 'retry', again: true });
    await lose();
    await say('check in a side tab', hand.act([{ do: 'tabs', urls: [shop.url + '/orders'] }]), /Order 1/, { fails: false });
    await say('then press again', again(), /Plan finished[\s\S]*placed/, { fails: false });
    check('then press again: exactly one more', shop.orders.length === 2, shop.orders.length);
    await lose();
    await say('check by leaving the page', hand.act([{ do: 'goto', url: '/orders' }]), /Order 1/, { fails: false });
    await say('then resume', again(), /has been left since[\s\S]*\/work/);
    check('then resume: nothing pressed', shop.orders.length === 1, shop.orders.length);
    await lose();
    await say('pressed again by hand', hand.act([{ ...click('Send order'), again: true }]), /placed/);
    await say('then resume too', again(), /pressed again since|no paused plan/);
    check('then resume too: nothing pressed', shop.orders.length === 2, shop.orders.length);
    await lose();
    await say('it had arrived', hand.act([{ do: 'tabs', urls: [shop.url + '/orders'] }]), /Order 1/);
    await say('then skip', hand.call('act', { resume: 'skip' }), /expected|Plan finished/);
    check('then skip: nothing pressed', shop.orders.length === 1, shop.orders.length);
  },
  async 'an answer lost by another host'() {
    shop.orders.length = 0;
    const far = shop.url.replace('127.0.0.1', 'localhost');
    shop.pages['/far'] = () => shop.shell('Far', `<h1>Far</h1><button onclick="fetch('${far}/api/order',{method:'POST',body:JSON.stringify({press:Math.random()})}).then(()=>out.textContent='fine',()=>out.textContent='Try later')">Send order</button><p id=out></p>`);
    await open('/far');
    shop.flags.drop = true;
    await say('other host, answer lost', hand.act([click('Send order')]), /unknown whether/);
    await say('other host, blind repeat', hand.act([click('Send order')]), /still unknown/);
    shop.flags.drop = false;
    check('other host: one order', shop.orders.length === 1, shop.orders.length);
  },
  async 'side tabs break'() {
    const urls = Array.from({ length: 4 }, (_, at) => `${shop.url}/work?tab=${at}`);
    const then = [{ do: 'type', on: 'Field 1', text: 'side' }, click('Send order'), { do: 'expect', see: 'placed', secs: 4 }, { do: 'read', on: { text: 'placed' }, as: 'said' }];
    for (const [name, hit, wanted] of [['host killed', () => lab.hosts().forEach(pid => process.kill(pid, 'SIGKILL')), 4], ['worker killed', () => lab.killWorker(), 4], ['tabs crashed', () => lab.crashPages(), 0]]) {
      shop.orders.length = 0;
      await open('/next');
      let count = 0;
      const second = new Promise(done => (shop.hooks.order = async () => {
        if (++count === 2) done();
        await pause(300);
      }));
      const plan = hand.act([{ do: 'tabs', urls, then, as: 'each' }]);
      await Promise.race([second, plan]);
      await hit();
      const reply = await say(`side tabs, ${name}`, plan, wanted ? /Plan finished/ : /Plan finished[\s\S]*unknown whether|Plan finished[\s\S]*did arrive/, { limit: 20_000 });
      const told = (reply.text.match(/Order \d+ placed/g) || []).length;
      check(`side tabs, ${name}: never more orders than tabs`, shop.orders.length <= 4, `${shop.orders.length}\n${reply.text}`);
      if (wanted) check(`side tabs, ${name}: each sent once and says so`, shop.orders.length === 4 && (told === 4 || (reply.text.match(/Order \d+ placed|unknown whether|had arrived/g) || []).length >= 4), `${shop.orders.length} ${told}\n${reply.text}`);
      shop.hooks.order = null;
    }
  },
  async 'a script that sends'() {
    shop.orders.length = 0;
    await open('/work');
    const send = hand.act([{ do: 'js', code: "await fetch('/api/order', { method: 'POST', body: 'x' }); await new Promise(done => setTimeout(done, 1500)); return 'ran'", as: 'script' }]);
    await pause(700);
    for (const pid of lab.hosts()) process.kill(pid, 'SIGKILL');
    await say('the link broke during a script', send, /may have happened/);
    check('the script ran once', shop.orders.length === 1, shop.orders.length);
  },
};
for (const [at, [name, work]] of Object.entries(cases).filter(([each]) => !only || only.test(each)).entries()) {
  if (at % parts !== part) continue;
  hand = agent(lab.sock);
  try {
    await work();
    if (hand.errors.length) check(`${name}: nothing on stderr`, false, hand.errors.join(''));
  } catch (error) {
    check(`${name}: test ran`, false, error.stack);
  }
  await hand.end();
}
await lab.close();
shop.close();
process.exit(end() ? 1 : 0);
