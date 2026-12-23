import { agent, browser, pause, report, site } from './lab.mjs';

const lab = await browser(+(process.env.LAB_INDEX || 40));
const shop = await site();
const { check, end } = report();
const J = JSON.stringify;
const ask = expression => lab.worker(expression);
const groups = () => ask('chrome.tabGroups.query({}).then(all => all.map(each => ({ title: each.title, id: each.id })))');
const tabs = () => ask('chrome.tabs.query({}).then(all => all.map(({ id, url, active, groupId }) => ({ id, url, active, groupId })))');
const attached = () => ask('chrome.debugger.getTargets().then(all => all.filter(each => each.attached && each.type === "page").map(each => each.tabId))');
const front = async () => (await tabs()).filter(tab => tab.active).map(tab => tab.url).join();
const link = text => ({ do: 'click', on: { text, role: 'link' } });
const button = text => ({ do: 'click', on: { text, role: 'button' } });

await ask(`chrome.tabs.query({ active: true }).then(([tab]) => chrome.tabs.update(tab.id, { url: '${shop.url}/orders' })).then(() => 1)`);
await pause(300);
const users = await front();
let stolen = 0;
const watching = setInterval(() => front().then(now => now === users || stolen++, () => {}), 40);

const hands = Array.from({ length: 8 }, () => agent(lab.sock));
const crossed = [];
const slowest = [];
const began = performance.now();
await Promise.all(hands.map(async (hand, who) => {
  const first = who * 100;
  const look = (reply, wanted) => {
    slowest.push(reply.ms);
    const others = hands.map((_, other) => other).filter(other => other !== who && reply.text.includes(`from agent ${other}`));
    if (others.length || reply.error || !wanted.test(reply.text)) crossed.push(`${who}: ${wanted} ${reply.text.slice(0, 400)}`);
  };
  look(await hand.call('open', { url: `${shop.url}/item/${first}`, goal: who < 6 ? `job ${who}` : 'same job' }), new RegExp(`Item ${first}`));
  for (let round = 0; round < 5; round++) {
    look(await hand.act([{ do: 'type', on: 'Note', text: `from agent ${who}` }, button('Add'), { do: 'expect', see: `In basket ${first + round}` }]), new RegExp(`Plan finished[\\s\\S]*from agent ${who}`));
    look(await hand.act([link('Next item')]), new RegExp(`Item ${first + round + 1}\\b`));
  }
}));
check(`8 agents, 80 plans: nothing crossed (${Math.round(performance.now() - began)} ms, slowest ${Math.max(...slowest)} ms)`, !crossed.length, crossed.join('\n'));
const titles = (await groups()).map(each => each.title).sort();
check('each agent has its own group, named by its job', titles.length === 8 && titles.filter(each => /same job/.test(each)).length === 2, J(titles));

const before = (await tabs()).length;
const popped = await Promise.all(hands.slice(0, 4).map((hand, who) => hand.act([link('Details')]).then(reply => ({ who, reply }))));
check('links to a new tab: each agent follows its own', popped.every(({ who, reply }) => new RegExp(`Item ${who * 100 + 1005}\\b`).test(reply.text)), popped.map(({ reply }) => reply.text).join('\n'));
await pause(300);
const now = await tabs();
check('new tabs join the agent\'s group', now.length === before + 4 && now.filter(tab => /item\/1\d\d5$/.test(tab.url)).every(tab => tab.groupId > -1), J(now));
check('the user\'s tab is in front again', (await front()) === users, await front());

const files = await Promise.all(hands.slice(4, 8).map((hand, at) => hand.act([link('Get file')]).then(reply => ({ who: at + 4, reply }))));
check('downloads: each agent gets its own file', files.every(({ who, reply }) => new RegExp(`downloaded: .*report-${who * 100 + 5}(?: \\(\\d+\\))?\\.txt, `).test(reply.text)), files.map(({ reply }) => reply.text).join('\n'));

const thief = await hands[1].call('open', { find: 'item/505' });
check('taking a tab another agent works in is refused, with the reason', thief.error && /another agent/.test(thief.text), thief.text);
const still = await hands[5].act([{ do: 'type', on: 'Note', text: 'mine still' }]);
check('the other agent goes on undisturbed', !still.error && /mine still/.test(still.text), still.text);

await ask(`chrome.tabs.create({ url: '${shop.url}/next', active: false }).then(() => 1)`);
await pause(300);
const taken = await hands[2].call('open', { find: 'Next' });
check('a tab of the user can be taken over', !taken.error && /You arrived/.test(taken.text), taken.text);

clearInterval(watching);
check('the user\'s tab was out of front only for an instant', stolen < 8, stolen + ' of the 40 ms looks');

await hands[5].end();
await pause(500);
const after = await tabs();
check('an agent ends: the tab it worked in stays, among the finished ones', after.some(tab => tab.url.endsWith('/item/505')) && (await groups()).some(each => /finished/.test(each.title)) && !(await groups()).some(each => /job 5/.test(each.title)), J(await groups()));
const later = await hands[1].call('open', { find: 'item/505' });
check('then another agent may take it', !later.error && /Item 505/.test(later.text), later.text);
await hands[6].call('open', { url: shop.url + '/orders' });
await hands[6].call('open', { url: shop.url + '/next' });
process.kill(hands[6].pid(), 'SIGKILL');
await Promise.all([0, 1, 2, 3, 4, 7].map(who => hands[who].end()));
await pause(6500);
const last = await tabs();
const left = await groups();
check('all agents gone: only the finished group is left', left.length === 1 && /finished/.test(left[0].title), J(left));
check('tabs that were only read are closed', last.filter(tab => tab.url.endsWith('/orders')).length === 1, J(last));
check('the tab of the user is back and in no group', last.some(tab => tab.url.endsWith('/next') && tab.groupId === -1), J(last));
check('no debugger stays attached', !(await attached()).length, J(await attached()));
const errors = hands.flatMap(hand => hand.errors);
check('nothing on stderr', !errors.length, errors.join(''));
await lab.close();
shop.close();
process.exit(end() ? 1 : 0);
