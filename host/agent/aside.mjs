import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const hypr = async (...args) => (await run('hyprctl', args, { timeout: 2000 })).stdout;
const clients = async () => JSON.parse(await hypr('clients', '-j'));
const lua = text => JSON.stringify(text);
const plain = text => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
let usable = process.env.CBB_WINDOW === 'hidden' && !!process.env.HYPRLAND_INSTANCE_SIGNATURE;
let line = Promise.resolve();

const rule = async fields => {
  const answer = (await hypr('eval', `agent_aside = hl.window_rule({ name = "agent-aside", ${fields} })`)).trim();
  if (answer !== 'ok') throw new Error('the window rule was refused: ' + answer);
};
const leave = async (link, tabId) => {
  const plan = await link.call('asidePlan', { tabId });
  if (!plan.title || plan.active) return false;
  const before = await clients();
  const homes = before.filter(each => each.title.startsWith(plan.front) && /chrom|cbb/i.test(each.initialClass) && !/^chrome-/.test(each.initialClass)).sort((one, other) => one.focusHistoryID - other.focusHistoryID);
  if (!homes.length) return false;
  const [home] = homes;
  const classes = [...new Set(homes.map(each => plain(each.initialClass)))].join('|');
  await rule(`match = { class = ${lua(`^(${classes})$`)}, initial_title = ${lua(`^${plain(plan.title.slice(0, 60))}.*`)} }, workspace = "special:agent silent", no_initial_focus = true, focus_on_activate = false, render_unfocused = true, suppress_event = "activate activatefocus maximize fullscreen", float = true, size = ${lua(`${home.size[0]} ${home.size[1]}`)}`);
  try {
    await link.call('aside', { tabId, on: true });
    let made;
    for (let round = 0; round < 40 && !made; round++) {
      made = (await clients()).find(each => homes.some(old => old.pid === each.pid) && each.initialTitle.startsWith(plan.title.slice(0, 60)) && !before.some(old => old.address === each.address));
      if (!made) await new Promise(done => setTimeout(done, 15));
    }
    if (made?.workspace.name === 'special:agent') return true;
    usable = false;
    await link.call('aside', { tabId, on: false });
    return false;
  } finally {
    await hypr('eval', 'agent_aside:set_enabled(false)').catch(() => {});
  }
};
export const canStepAside = () => usable;
export const stepAside = (link, tabId) => {
  const turn = line.then(() => usable && leave(link, tabId)).catch(() => (usable = false));
  line = turn;
  return turn;
};
export const comeBack = (link, tabId) => link.call('aside', { tabId, on: false });
