const KEEPER_KEY = 'cbb.agents';
const BOOT = crypto.randomUUID();
const FINISHED = 'Agents: finished';
const COLORS = ['blue', 'purple', 'cyan', 'green', 'pink', 'yellow', 'red'];
const coded = (code, text) => new Error(`#${code}# ${text}`);
const agents = new Map();
const troubles = new Map();
const opens = [];
const front = new Map();

const keeperReady = (async () => {
  const mark = await browserRunMark();
  const saved = (await chrome.storage.local.get(KEEPER_KEY).catch(() => ({})))[KEEPER_KEY];
  if (!saved || saved.mark !== mark || mark !== (await browserRunMark())) return;
  for (const [id, each] of saved.agents) if (!agents.has(id)) agents.set(id, { ...each, groups: each.groups || {}, tabs: new Set(each.tabs), worked: new Set(each.worked), taken: new Set(each.taken), here: false });
  setTimeout(() => {
    for (const [id, each] of agents) if (!each.here && !each.ended) finishAgent(id);
  }, 300_000);
})();
let saving = null;
const saveAgents = () => {
  saving ||= setTimeout(async () => {
    saving = null;
    const list = [...agents].map(([id, each]) => [id, { name: each.name, owner: each.owner, groups: each.groups, front: each.front, ended: each.ended, closed: each.closed, tabs: [...each.tabs], worked: [...each.worked], taken: [...each.taken] }]);
    await chrome.storage.local.set({ [KEEPER_KEY]: { mark: await browserRunMark(), agents: list } }).catch(() => {});
  }, 150);
};
const agentOf = id => {
  if (!id) return null;
  if (!agents.has(id)) agents.set(id, { name: 'agent', owner: '', groups: {}, front: null, ended: 0, tabs: new Set(), worked: new Set(), taken: new Set(), here: true });
  const agent = agents.get(id);
  agent.here = true;
  agent.ended = 0;
  agent.closed = false;
  clearTimeout(agent.leaving);
  return agent;
};
const ownerOf = tabId => {
  for (const [id, agent] of agents) if (agent.tabs.has(tabId)) return [id, agent];
  return [null, null];
};
const giveTab = (tabId, id) => {
  for (const [other, agent] of agents) if (other !== id && agent.tabs.delete(tabId)) {
    agent.worked.delete(tabId);
    agent.taken.delete(tabId);
  }
  agentOf(id).tabs.add(tabId);
  saveAgents();
};
const checkOwner = (tabId, id) => {
  const [owner, agent] = ownerOf(tabId);
  if (owner && owner !== id && !agent.ended) throw coded('taken', `another agent (${agent.name}) is working in that tab`);
};

const groupTab = async (tabId, id, title) => {
  const agent = agentOf(id);
  const tab = await chrome.tabs.get(tabId);
  if (tab.windowId != null && (await chrome.windows.get(tab.windowId)).type !== 'normal') return;
  const name = title || agent.name;
  if (agent.groups[name] != null) {
    const kept = await chrome.tabs.group({ tabIds: [tabId], groupId: agent.groups[name] }).then(() => true, () => false);
    if (kept) return;
  }
  const group = agent.groups[name] = await chrome.tabs.group({ tabIds: [tabId], createProperties: { windowId: tab.windowId } });
  const color = COLORS[[...agents.keys()].indexOf(id) % COLORS.length];
  await chrome.tabGroups.update(group, { title: name, color });
  agent.name = name;
  saveAgents();
};

async function finishAgent(id) {
  const agent = agents.get(id);
  if (!agent || agent.ended) return;
  agent.ended = Date.now();
  saveAgents();
  const left = [];
  for (const tabId of agent.tabs) {
    await setHandoff({ tabId, on: false }).catch(() => {});
    await detach(tabId).catch(() => {});
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) agent.tabs.delete(tabId);
    else if (agent.taken.has(tabId)) continue;
    else if (!tab.active && (/^about:blank$|^$/.test(tab.url || '') || (tabId !== agent.front && !agent.worked.has(tabId)))) {
      await chrome.tabs.remove(tabId).catch(() => {});
      agent.tabs.delete(tabId);
    } else left.push(tab);
  }
  for (const tab of left) {
    await chrome.tabs.update(tab.id, { autoDiscardable: true }).catch(() => {});
    if (!Object.values(agent.groups).includes(tab.groupId)) continue;
    const [old] = (await chrome.tabGroups.query({ windowId: tab.windowId, title: FINISHED }).catch(() => []));
    const group = await chrome.tabs.group(old ? { tabIds: [tab.id], groupId: old.id } : { tabIds: [tab.id], createProperties: { windowId: tab.windowId } }).catch(() => null);
    if (group != null) await chrome.tabGroups.update(group, { title: FINISHED, color: 'grey', collapsed: !tab.active }).catch(() => {});
  }
  await tidyFinished();
  saveAgents();
}
const KEEP_READ = 4;
const KEEP_WORKED = 15;
const tidyFinished = async () => {
  const gone = [...agents].filter(([, each]) => each.ended).sort((a, b) => b[1].ended - a[1].ended);
  const kept = { read: 0, worked: 0 };
  for (const [, each] of gone) for (const tabId of [...each.tabs]) {
    if (each.taken.has(tabId)) continue;
    const kind = each.worked.has(tabId) ? 'worked' : 'read';
    if (++kept[kind] <= (kind === 'worked' ? KEEP_WORKED : KEEP_READ)) continue;
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    const group = tab?.groupId > -1 ? await chrome.tabGroups.get(tab.groupId).catch(() => null) : null;
    if (tab && !tab.active && !tab.pinned && group?.title === FINISHED && ![...front.values()].some(list => list.includes(tabId))) await chrome.tabs.remove(tabId).catch(() => {});
    each.tabs.delete(tabId);
  }
  for (const [old, each] of gone) if (each.ended && (!each.tabs.size || [...each.tabs].every(tabId => each.taken.has(tabId)))) agents.delete(old);
};

const nudge = tabId => {
  const s = state.get(tabId);
  for (const reject of s?.flying || []) reject(troubles.get(tabId));
};
const setTrouble = (tabId, code, text, more = {}) => {
  if (!ownerOf(tabId)[0]) return;
  troubles.set(tabId, { code, text, at: Date.now(), ...more });
  nudge(tabId);
};
const troubleError = tabId => {
  const trouble = troubles.get(tabId);
  return trouble ? coded(trouble.code, trouble.text) : null;
};

async function mendTab({ tabId, agent }) {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return { code: 'closed', text: 'the tab was closed', at: Date.now() };
  checkOwner(tabId, agent);
  if (tab.discarded && !troubles.has(tabId)) setTrouble(tabId, 'discarded', 'the browser had unloaded this tab to save memory');
  const trouble = troubles.get(tabId) || null;
  troubles.delete(tabId);
  const flood = state.get(tabId)?.flood || null;
  if (flood) state.get(tabId).flood = null;
  if (trouble?.code === 'crashed' || trouble?.code === 'discarded') {
    await detach(tabId).catch(() => {});
    st(tabId).ours = Date.now();
    const loaded = new Promise(done => {
      const watch = (id, change) => id === tabId && change.status === 'complete' && end();
      const end = () => {
        chrome.tabs.onUpdated.removeListener(watch);
        done();
      };
      chrome.tabs.onUpdated.addListener(watch);
      setTimeout(end, 5000);
    });
    await chrome.tabs.reload(tabId);
    await loaded;
  }
  if (trouble?.code === 'bar') await detach(tabId).catch(() => {});
  return { ...(trouble || {}), ...(flood ? { flood } : {}), attached: !!state.get(tabId)?.attached, boot: BOOT };
}

const keeper = {
  async hello({ agent: id, name, owner }) {
    const agent = agentOf(id);
    agent.name = name || agent.name;
    agent.owner = owner || '';
    saveAgents();
    const orphans = [];
    for (const [other, each] of agents) {
      if (other === id || each.closed || (each.here && !each.ended) || each.owner !== agent.owner || (each.ended && Date.now() - each.ended > 3_600_000)) continue;
      const tabs = (await Promise.all([...each.tabs].map(tabId => chrome.tabs.get(tabId).catch(() => null)))).filter(Boolean);
      if (tabs.length) orphans.push({ agent: other, name: each.name, ended: each.ended || Date.now(), front: each.front, tabs: tabs.map(({ id: tabId, url, title }) => ({ id: tabId, url, title })) });
    }
    return { boot: BOOT, siblings: [...agents].filter(([other, each]) => other !== id && each.here && !each.ended && each.owner === agent.owner).length, orphans: orphans.sort((a, b) => b.ended - a.ended) };
  },
  async inherit({ agent: id, from }) {
    const old = agents.get(from);
    if (!old || (old.here && !old.ended)) return { tabs: [] };
    clearTimeout(old.leaving);
    const tabs = [...old.tabs];
    const next = agentOf(id);
    for (const tabId of tabs) {
      if (old.worked.has(tabId)) next.worked.add(tabId);
      if (old.taken.has(tabId)) next.taken.add(tabId);
    }
    for (const tabId of tabs) giveTab(tabId, id);
    next.front = old.front;
    agents.delete(from);
    for (const tabId of tabs) if (!next.taken.has(tabId)) await groupTab(tabId, id, old.name).catch(() => {});
    saveAgents();
    return { tabs };
  },
  async agentGone({ agent: id, now }) {
    const agent = agents.get(id);
    if (!agent || agent.ended) return {};
    agent.here = false;
    agent.closed = !!now;
    clearTimeout(agent.leaving);
    if (now) await finishAgent(id);
    else agent.leaving = setTimeout(() => finishAgent(id), 5000);
    return {};
  },
  async release({ agent: id, tabId }) {
    const agent = agents.get(id);
    await setHandoff({ tabId, on: false }).catch(() => {});
    await detach(tabId).catch(() => {});
    troubles.delete(tabId);
    const mine = agent?.tabs.has(tabId) && !agent.taken.has(tabId);
    for (const kind of ['tabs', 'worked', 'taken']) agent?.[kind].delete(tabId);
    await chrome.tabs.update(tabId, { autoDiscardable: true }).catch(() => {});
    if (mine) await chrome.tabs.ungroup(tabId).catch(() => {});
    saveAgents();
    return { ok: true };
  },
  async dropIdle({ agent: id, tabId, idle }) {
    const agent = agents.get(id);
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!agent || !tab || !agent.tabs.has(tabId) || agent.taken.has(tabId)) return { closed: false };
    if (tab.active || tab.pinned || tab.audible || Date.now() - (tab.lastAccessed || 0) < idle || !Object.values(agent.groups).includes(tab.groupId)) return { closed: false };
    await detach(tabId).catch(() => {});
    await chrome.tabs.remove(tabId);
    await forgetAgentTab(tabId);
    return { closed: true };
  },
  async setFront({ agent: id, tabId }) {
    const known = agents.get(id);
    const same = known && known.front === tabId && !known.ended && known.here;
    agentOf(id).front = tabId;
    if (!same) saveAgents();
    return {};
  },
  mend: mendTab,
  async openedBy({ tabId, since = 0 }) {
    return { tabs: opens.filter(each => each.from === tabId && each.at >= since).map(each => ({ id: each.tabId, url: each.url })) };
  },
  async loadState({ tabId }) {
    return { pending: state.get(tabId)?.pending || null, dialog: state.get(tabId)?.dialog || null };
  },
};

chrome.tabs.onActivated.addListener(({ tabId, windowId }) => {
  front.set(windowId, [tabId, ...(front.get(windowId) || []).filter(each => each !== tabId)].slice(0, 30));
});
chrome.windows.onRemoved.addListener(windowId => front.delete(windowId));
chrome.tabs.query({ active: true }).then(tabs => {
  for (const tab of tabs) if (!front.has(tab.windowId)) front.set(tab.windowId, [tab.id]);
}).catch(() => {});
let windowNow = null;
let windowBefore = null;
chrome.windows.onFocusChanged.addListener(windowId => {
  if (windowId === chrome.windows.WINDOW_ID_NONE || windowId === windowNow) return;
  windowBefore = windowNow;
  windowNow = windowId;
});
chrome.windows.getLastFocused().then(window => (windowNow ??= window?.id ?? null)).catch(() => {});

chrome.webNavigation?.onCreatedNavigationTarget.addListener(async ({ sourceTabId, tabId, url }) => {
  await keeperReady;
  const [id, agent] = ownerOf(sourceTabId);
  if (!id || agent.ended) return;
  const pressed = Date.now() - (state.get(sourceTabId)?.pressedAt || 0) < 6000;
  if (!pressed) return;
  st(tabId).bornAt = Date.now();
  opens.push({ from: sourceTabId, tabId, url, at: Date.now() });
  if (opens.length > 100) opens.shift();
  giveTab(tabId, id);
  await markAgentTab(tabId);
  const source = await chrome.tabs.get(sourceTabId).catch(() => null);
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;
  if (tab.windowId !== source?.windowId) {
    if (windowNow === tab.windowId && windowBefore != null && windowBefore !== tab.windowId && !(source?.active && windowBefore === source.windowId)) await chrome.windows.update(windowBefore, { focused: true }).catch(() => {});
    return;
  }
  const popped = new Set(opens.map(each => each.tabId));
  const old = (front.get(tab.windowId) || []).find(each => !popped.has(each));
  if (tab.active && old != null && old !== sourceTabId) await chrome.tabs.update(old, { active: true }).catch(() => {});
  if (!agent.taken.has(sourceTabId)) await (source?.groupId > -1 ? chrome.tabs.group({ tabIds: [tabId], groupId: source.groupId }) : groupTab(tabId, id)).catch(() => {});
});
chrome.tabs.onRemoved.addListener(tabId => {
  troubles.delete(tabId);
  for (const [windowId, list] of front) front.set(windowId, list.filter(each => each !== tabId));
  for (const agent of agents.values()) if (agent.tabs.delete(tabId)) {
    agent.worked.delete(tabId);
    agent.taken.delete(tabId);
    saveAgents();
  }
});
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.discarded) setTrouble(tabId, 'discarded', 'the browser unloaded this tab to save memory');
});

const watchTab = (s, tabId, method, params, top) => {
  if (method === 'Inspector.targetCrashed' && top) return setTrouble(tabId, 'crashed', 'the page crashed (its process ended, for example because it ran out of memory)');
  if (!top) return;
  const mainFrame = !s.topFrameId || params.frameId === s.topFrameId || params.frame?.id === s.topFrameId;
  if (method === 'Page.frameNavigated' && !params.frame?.parentId) s.pending = null;
  if (method === 'Page.frameStoppedLoading' && mainFrame) s.pending = null;
  if (method === 'Page.frameStartedNavigating' && mainFrame && !/samedocument/i.test(params.navigationType || '')) s.pending = { url: params.url, at: Date.now() };
  if (method === 'Page.frameRequestedNavigation' && (!s.topFrameId || params.frameId === s.topFrameId)) s.ours = Date.now();
  if (method !== 'Page.frameStartedNavigating' || (s.topFrameId && params.frameId !== s.topFrameId) || /samedocument/i.test(params.navigationType || '')) return;
  const ours = s.empty || Date.now() - (s.bornAt || 0) < 8000 || Date.now() - (s.ours || 0) < 5000 || (/^history/i.test(params.navigationType || '') && Date.now() - (s.pressedAt || 0) < 3000);
  s.ours = 0;
  if (ours || /^about:blank/.test(params.url || '')) return;
  setTrouble(tabId, 'outside', /^reload/i.test(params.navigationType || '') ? 'the user reloaded this tab' : `the user took this tab to ${params.url}`, { url: params.url });
};

const FLOOD = 4;
const dialogOpened = (s, tabId, params) => {
  const again = Date.now() - (s.dialogClosedAt || 0) < 500;
  s.dialogRun = again && s.dialogType === params.type && (params.type === 'alert' || s.dialogText === params.message) ? s.dialogRun + 1 : 1;
  s.dialogType = params.type;
  s.dialogText = params.message;
  if (s.dialogRun < FLOOD) return false;
  s.flood = { count: s.dialogRun, type: params.type, message: String(params.message || '').slice(0, 160) };
  rawCmd({ tabId }, 'Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  if (s.dialogRun % 25 !== FLOOD) return true;
  rawCmd({ tabId }, 'Runtime.terminateExecution').catch(() => {});
  setTimeout(() => rawCmd({ tabId }, 'Runtime.evaluate', { expression: 'window.alert = () => {}; window.confirm = () => false; window.prompt = () => null; 1' }).catch(() => {}), 30);
  return true;
};
