import fs from 'node:fs';
import os from 'node:os';
import { AsyncLocalStorage } from 'node:async_hooks';
import { awake, connect, WANTED as VERSION } from './link.mjs';
import { createReceipts } from './receipts.mjs';
import { echo, hide, isCard, isPrivate, scrub } from './vault.mjs';
import { address, createPage, wait } from './page.mjs';
import { createMemory } from './memory.mjs';
import { INSTRUCTIONS, TOOLS } from './tools.mjs';
import { createAtlas, readMap } from './appmap.mjs';
import { fill, placeOf, plainValue, readGoal, samePlace, unroll } from './routines.mjs';
import { createDev } from './dev.mjs';
import { createMore } from './more.mjs';
import { GUIDE, guide } from './guide.mjs';
import { cutAt, literal, unmarked } from './text.mjs';

const J = JSON.stringify;
const bounded = (made, most) => {
  const name = made instanceof Map ? 'set' : 'add';
  const plain = made[name].bind(made);
  made[name] = (key, value) => {
    made.delete(key);
    plain(key, value);
    if (made.size > most) made.delete(made.keys().next().value);
    return made;
  };
  return made;
};
const clipped = (value, most) => cutAt(value === undefined ? 'done' : typeof value === 'string' ? value : J(value), most || 4000, 'set max for more, or return less');
process.on('unhandledRejection', error => console.error('unhandled: ' + (error?.stack || error)));
process.on('uncaughtException', error => console.error('uncaught: ' + (error?.stack || error)));
const link = connect();
const receipts = createReceipts();
const frames = { count: 0 };
const BLOCK = 1000;
const slots = [];
const numbersOf = key => {
  const mine = slots.find(each => each.key === key);
  if (mine) return mine;
  let at = slots.findIndex(each => !pages.has(each.key) && !each.coming);
  if (at < 0) at = slots.push({ top: slots.length * BLOCK, edge: (slots.length + 1) * BLOCK - 1, beyond: (slots.length + 1) * 1_000_000, frames }) - 1;
  return Object.assign(slots[at], { key, coming: true });
};
const pages = new Map();
const newTask = (goal = '', group = process.env.CBB_GROUP || '') => ({ goal, group, lesson: null, answers: [], asked: bounded(new Set(), 500), spent: bounded(new Map(), 500), shown: new Set(), told: bounded(new Set(), 2000), used: Date.now() });
const tasks = new Map();
const slowPaths = bounded(new Set(), 500);
const known = bounded(new Map(), 6000);
const NOTES = process.env.CBB_NOTES || os.homedir() + '/.claude-browser-bridge/sites';
const MAPS = process.env.CBB_MAPS || (NOTES === '0' ? '0' : NOTES + '/maps');
const atlas = MAPS === '0' ? null : createAtlas(MAPS);
const views = new Map();
const view = () => {
  const key = here().tab;
  if (!views.has(key)) views.set(key, { url: '', map: null, full: '', seen: '' });
  return views.get(key);
};
let opened = 0;
const lanes = new AsyncLocalStorage();
let front = { tab: null, task: newTask() };
const here = () => lanes.getStore() || front;
const task = () => tasks.get(here().tab) || here().task;
const paused = new Map();
const away = new Map();
const memory = createMemory();
let patience = +(process.env.CBB_PATIENCE || 50);

class Surprise extends Error {}
const halted = () => {
  const stop = here().job?.stop;
  if (stop) throw Object.assign(new Surprise(stop), { halted: true });
};
const OURS = /^(\s*)(?=(?:Plan finished|Stopped after|Notes: |Read:|Waiting for the user|The user (?:finished|had closed|chose)|Since the last reply|This tool was|An earlier run|The last (?:thing it did|press)|The browser was closed|Everything before it ran|To carry on from here|Answer it with|Answered\.|No dialog is open|Then it showed|Tips an agent|(?:Other r|R)outines (?:that worked|saved|here:)|Developer log|Map of .* not on screen|For your goal:|elsewhere on this site|The page draws these|Appeared (?:and|outside)|Changes on screen|Opened as|Closed t\d|Map, new|\((?:the same|nothing|the dialog is closed|t\d+\)|image:|no screenshot)|t\d+ \())/gm;
const theirs = text => String(text ?? '').replace(OURS, '$1page text: ');
const oneLine = text => unmarked(text).replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, 300);
const page = () => pages.get(here().tab);
const isId = value => typeof value === 'string' && /^(f\d+)?e\d+$/.test(value);
const PLACES = /^(main|nav|navigation|header|footer|aside|dialog)$/;
const FILLS = /^(type|select|check|upload|form)$/;
const POINTED = /^(click|hover|check|select|type|drag|read|upload|scroll|press)$/;
const SAME_SETTING = { selector: 'css', ref: 'on', id: 'on', target: 'on', element: 'on' };
const aimed = step => {
  if (!POINTED.test(step.do)) return step;
  for (const [other, name] of Object.entries({ ...SAME_SETTING, ...(/^(type|select)$/.test(step.do) && { value: 'text' }), ...(step.do === 'upload' && { file: 'files', text: 'files' }) })) {
    if (step[other] === undefined || step[name] !== undefined) continue;
    step[name] = step[other];
    delete step[other];
  }
  if (step.on != null) return step;
  const { css, text, ...rest } = step;
  if (css != null) return { ...rest, ...(text != null && { text }), on: { css } };
  if (typeof text === 'string' && /^(click|hover|check)$/.test(step.do)) return { ...rest, on: { text } };
  if (/^(click|hover)$/.test(step.do) && step.at?.length === 2) return { ...rest, on: { point: step.at } };
  if (/^(click|hover|check|type|select|upload)$/.test(step.do) && (step.role || step.near)) return { ...step, on: {} };
  return step;
};
const targetOf = on => (typeof on === 'string' ? (isId(on) ? { id: on } : PLACES.test(on) ? { role: on } : { text: on }) : on);
const say = target => target.id || (target.point ? `point ${target.point}` : '') || [target.role || 'control', target.css != null ? `matching ${target.css}` : '', target.text != null ? `containing "${target.text}"` : '', target.is ? `that is ${target.is}` : '', target.near ? `near "${target.near}"` : '', target.label ? `labelled "${target.label}"` : '', target.in ? `in ${typeof target.in === 'string' ? `"${target.in}"` : say(target.in)}` : ''].filter(Boolean).join(' ');

const forgetTab = key => {
  clearTimeout(views.get(key)?.timer);
  for (const each of [pages, tasks, views, paused, stopped, openers, shownAt, waitedFor, busySince, calm]) each.delete(key);
};
const newTabNotes = () => ({ caret: '', celled: 0, drew: 0, opener: null, typed: null, typedIn: 0, stale: null, days: new Map(), filled: [], last: null, usedAt: 0 });
const adopt = async tabId => {
  for (const [key, known] of pages) if (known.tabId === tabId) return key;
  const key = 't' + ++opened;
  const made = createPage({ link, tabId, ids: numbersOf(key) });
  tasks.set(key, task());
  await made.prepare();
  made.notes = newTabNotes();
  made.notes.usedAt = Date.now();
  pages.set(key, made);
  slots.find(each => each.key === key).coming = false;
  return key;
};
const newTab = async (url = 'about:blank') => {
  const mine = task();
  mine.group ||= 'Agent' + (mine.goal ? ': ' + mine.goal.slice(0, 28) : ' ' + process.pid);
  return (await link.call('createTab', { url, active: false, group: mine.group }, { limit: 9000 })).id;
};
const ownPage = url => {
  if (/^(chrome|edge|brave|devtools|chrome-extension|view-source):|^https:\/\/chromewebstore\.google\.com/i.test(url)) throw new Error(`${url} cannot be opened: it is one of the browser's own pages, which extensions may not open or read. ${/downloads/.test(url) ? 'Downloads are reported in the reply to the step that starts them, with their full path.' : 'Only the user can work there.'}`);
};
const travel = async url => {
  await dev.begin(page(), url);
  await page().go(url);
};
const open = async (wanted, developer) => {
  ownPage(wanted);
  const url = address(wanted);
  const written = /^data:/i.test(url);
  here().tab = await adopt(await newTab(written ? url : undefined));
  await dev.begin(page(), url, developer);
  if (!written) await page().go(url);
};

const freshMatches = () => {
  const { map } = view();
  const { goal, told } = task();
  if (!atlas || !map || !goal) return '';
  const fresh = atlas.search(atlas.load(map.site), goal, 6).filter(entry => !told.has(entry.key));
  for (const entry of fresh) told.add(entry.key);
  return fresh.length ? 'Map, new for your goal (goto): ' + fresh.map(entry => atlas.line(map, entry)).join(' | ') : '';
};
const mapOf = (tabId, budget) => readMap((cdpMethod, cdpParams = {}) => link.call('executeCdp', { tabId, cdpMethod, cdpParams, raw: true }, { limit: 4000 }), { budget });
const revisit = () => {
  const mapped = view();
  clearTimeout(mapped.timer);
  const mine = page();
  const again = async waits => {
    try {
      const map = await mapOf(mine.tabId, 90);
      if (page() !== mine) return;
      atlas.merge(map);
      mapped.map = map;
    } catch {}
    if (waits.length) mapped.timer = setTimeout(again, waits[0], waits.slice(1));
  };
  mapped.timer = setTimeout(again, 1000, [2500]);
};
const survey = async (asked, lead) => {
  if (!atlas) return '';
  try {
    const map = await mapOf(page().tabId);
    const known = atlas.merge(map, asked);
    revisit();
    const mapped = view();
    mapped.map = map;
    mapped.url = await page().url();
    if (lead) {
      for (const entry of atlas.search(known, task().goal)) task().told.add(entry.key);
      return atlas.render(map, { goal: task().goal });
    }
    return freshMatches();
  } catch {
    return '';
  }
};
const withMap = (content, text) => {
  if (text) content[0].text += '\n' + text;
  return content;
};

const photo = () => page().screenshot().then(data => ({ type: 'image', data, mimeType: 'image/jpeg' }), error => {
  if (!error.undrawn) throw error;
  return { type: 'text', text: `(no screenshot: ${error.message}. Everything else works; use the text)` };
});
const stillness = async () => {
  const rest = await page().hands('animating').catch(() => 0);
  if (!rest) return;
  await wait(Math.min(rest, 700));
  await page().screenshot(1500).catch(() => {});
};
const checkSettled = async (seconds, gone = false) => {
  const end = awake() + seconds * 1000;
  let left = !gone;
  let failures = 0;
  for (;;) {
    let check;
    try {
      check = await page().botCheck();
      failures = 0;
    } catch (error) {
      if (++failures > 20) throw error;
      check = { kind: '', gate: true, passed: false, box: false };
    }
    if (!check || check.passed || check.puzzle) return check;
    if (!check.box) left = true;
    if (check.box && left) return { ...check, again: gone };
    if (awake() > end) return check;
    await wait(250);
  }
};
const awaited = bounded(new Set(), 200);
const checkLine = check => {
  if (!check || check.passed) return '';
  if (check.puzzle) return `(${check.kind} shows a picture puzzle: that one is for the user, tell them)`;
  if (check.box) return `(${check.kind} asks for a tick in its box before this page goes on: click that checkbox)`;
  return `(${check.kind} is still checking this browser)`;
};
const shownAt = bounded(new Map(), 200);
const spinnerGone = async () => {
  const url = await page().url().catch(() => '');
  if (shownAt.get(here().tab) === url) return;
  shownAt.set(here().tab, url);
  const end = awake() + 2500;
  while (awake() < end && (await page().hands('spinning').catch(() => false))) await wait(80);
};
const waitedFor = new Map();
const framesLoaded = async none => {
  const url = await page().url().catch(() => '');
  if (waitedFor.get(here().tab) === url) return false;
  waitedFor.set(here().tab, url);
  if (none) return false;
  const end = Date.now() + 8000;
  let waited = false;
  for (let calm = 0; Date.now() < end && calm < 3; ) {
    await page().learn();
    calm = (await page().eachFrame('frameBusy')).some(Boolean) ? 0 : calm + 1;
    if (!calm) waited = true;
    else if (!waited) return false;
    await wait(200);
  }
  return waited;
};
const picture = async ({ full, see, touched, context } = {}) => {
  await popupOver(context);
  await page().settleHome();
  const filled = await page().ready();
  await spinnerGone();
  await page().settle(80, 1000, true);
  await stillness();
  let screen = await page().readPage({ full: !!full });
  if (screen.mode === 'full' && (await framesLoaded(!screen.framed && page().alone()))) screen = await page().readPage({ full: true });
  let check = await page().botCheck().catch(() => null);
  if (check && !check.passed && !check.box && (check.gate || !awaited.has(check.url))) {
    awaited.add(check.url);
    check = await checkSettled(check.empty ? 4 : 8).catch(() => null);
    await page().settle(80, 1000);
    screen = await page().readPage({ full: true });
  }
  for (const [id, entry] of Object.entries(screen.ids)) known.set(id, { ...entry, peers: screen.ids });
  let image = null;
  let unseen = '';
  const blind = screen.mode === 'full' || touched?.size ? Object.entries(screen.ids).filter(([id, entry]) => (entry.blind && screen.mode === 'full') || (entry.area && touched?.has(id))).slice(0, 24).map(([id, entry]) => ({ id, ...(entry.blind || entry.area) })) : [];
  if (see || blind.length) {
    const shot = await page().screenshot(6000, !see).catch(error => {
      if (!error.undrawn) throw error;
      if (see) unseen = error.message;
      return null;
    });
    image = see || !shot ? shot : await page().hands('sheet', shot, blind, await page().run('devicePixelRatio')).catch(() => null);
  }
  const behind = await page().hands('newBehind').catch(() => []);
  screen.seen = see;
  return { screen, image, blind, behind, check, unseen, blank: !filled };
};
const told = bounded(new Set(), 200);
const paperText = ({ pages: sheets, fields, error, url }, limit) => {
  const head = `This is a PDF${sheets.length ? ` of ${sheets.length} page${sheets.length > 1 ? 's' : ''}` : ''}, shown in the browser's own viewer. ${fields ? 'It is a form to fill in. ' : ''}Go to a page with goto "${url}#page=3"; look {see:true} shows it as a picture. Nothing in it has an id: click {at:[across, down]} and type {at, text} take pixels of that picture, for its ${fields ? 'fields and the ' : ''}viewer's buttons.${fields ? ' Saving a filled copy opens the computer\'s own save window, so leave that click to the user.' : ''}`;
  if (error) return `${head}\nIts text could not be read (${error}). Use look {see:true}.`;
  const body = sheets.map((sheet, index) => `--- page ${index + 1}\n${sheet.trim()}`).join('\n');
  if (!sheets.join('').trim()) return `${head}\nIt holds no text, only pictures (a scan). Use look {see:true}.`;
  return `${head}\n${body.slice(0, limit)}${body.length > limit ? `\n(cut here, ${body.length - limit} more characters: look {text:true} returns up to 100000, find searches all of it)` : ''}`;
};
const titled = text => theirs(unmarked(text).replace(/\s+/g, ' ').trim());
const busySince = new Map();
const stillNew = sign => {
  const place = here().tab;
  if (!sign) return void busySince.delete(place);
  const was = busySince.get(place);
  if (was?.sign !== sign) busySince.set(place, { sign, at: Date.now() });
  return Date.now() - busySince.get(place).at < 12_000 ? sign : '';
};
const STATES = { slow: ' (still loading)', busy: ' (does not react)', late: ' (does not react)', frozen: ' (does not react)', crashed: ' (crashed)', discarded: ' (unloaded to save memory)' };
const stampNow = async () => (await page().run('pageReader.mutations() + "|" + location.href + "|" + scrollY').catch(() => 'unread ' + Math.random())) + '|' + (await page().mutationsInFrames().catch(() => ''));
const show = async ({ screen, image, blind, behind = [], check, unseen, blank }, lead) => {
  if (unseen) lead = [lead, `(no screenshot: ${unseen}. Everything else works; use the text)`].filter(Boolean).join('\n');
  const paper = await page().paper();
  const sheet = paper && +(await page().run('/page=(\\d+)/.exec(location.hash)?.[1] || 0'));
  const fresh = paper && !told.has(paper.sign + '#' + sheet);
  const again = paper && told.has(paper.sign) && (fresh && paper.pages[sheet - 1] ? `PDF ${paper.url}\n--- page ${sheet} of ${paper.pages.length}\n${paper.pages[sheet - 1].trim()}` : `(the same PDF as before: ${paper.url}, ${paper.pages.length} pages)`);
  if (paper) told.add(paper.sign).add(paper.sign + '#' + sheet);
  if (paper) return [{ type: 'text', text: [lead, again || paperText(paper, 12_000)].filter(Boolean).join('\n') }, ...(image ? [{ type: 'image', data: image, mimeType: 'image/jpeg' }] : [])];
  page().notes.last = { url: screen.url, title: screen.title };
  const mine = view();
  mine.full = screen.mode === 'full' ? await stampNow() : screen.mode === 'same' ? mine.full : '';
  mine.seen = await stampNow();
  const others = [];
  if (pages.size > 1) for (const [key, other] of pages) if (key !== here().tab) {
    let code = other.broken()?.code;
    const name = await other.title().catch(error => void (code = error.code || 'busy'));
    if (/^(noTab|closed)$/.test(code)) forgetTab(key);
    else others.push(`${key} ${name != null ? titled(name).slice(0, 50) : `${titled(other.notes.last?.title || other.notes.last?.url || '')}${STATES[code] || ''}`}`);
  }
  const loadingNow = stillNew((await page().hands('busyWith').catch(() => '')) || (await page().eachFrame('frameBusy').catch(() => [])).find(Boolean));
  const text = [
    lead,
    loadingNow ? `(part of this page is still loading: "${loadingNow}"; use wait {see} with what you expect to come)` : '',
    page().wasEndless() ? '(this address never stops sending; loading was stopped after 2.5 s so that it can be read)' : '',
    `(${here().tab}) ${titled(screen.title)} · ${screen.url}${others.length ? ` · other tabs: ${others.join('; ')}` : ''}`,
    checkLine(check),
    screen.url === 'about:blank' && !screen.text ? '(an empty tab)' : blank && !check ? '(the page is still blank after 6 s: it may still be loading, or refuses this browser)' : '',
    screen.outside?.length ? 'The page draws these outside the window, where a mouse cannot reach them; a click on them is done by script:\n' + screen.outside.join('\n') : '',
    screen.vanished.length ? 'Appeared and already gone: ' + screen.vanished.map(each => `"${each}"`).join(', ') : '',
    screen.mode === 'delta' ? 'Changes on screen (+ new, ~ changed, - gone, > moved):' : '',
    screen.mode === 'same' ? screen.text : screen.mode === 'delta' && screen.text.startsWith('(the dialog is closed') ? screen.text.replace(/\n[\s\S]*/, rest => theirs(rest)) : theirs(screen.text),
    behind.length ? 'Appeared outside the dialog (if it covers them, click with force:true):\n' + behind.join('\n') : '',
    image && screen.seen && page().shrunk() < 1 ? `(the picture shows the page at ${page().shrunk().toFixed(2)} of its size: divide its pixels by that for at)` : '',
    image && blind.length ? '(image: ' + (screen.mode === 'full' ? 'the unnamed controls and canvases above, labelled by id' : 'what ' + blind.map(each => each.id).join(', ') + ' shows now') + ')' : '',
  ].filter(Boolean).join('\n');
  const developer = await dev.report(page(), here().marks);
  here().marks = [];
  const text2 = [memory.recall(screen.url, task().lesson?.goal || '', task().shown), text, developer].filter(Boolean).join('\n\n');
  return [{ type: 'text', text: text2 }, ...(image ? [{ type: 'image', data: image, mimeType: 'image/jpeg' }] : [])];
};

const calm = new Map();
const nag = async context => {
  const tab = here().tab;
  const known = calm.get(tab) || { mutations: -1, walls: false, asked: 0 };
  let found = await page().hands('nag', known.mutations);
  if (found) Object.assign(known, found);
  calm.set(tab, known);
  if (!found?.id && known.walls && Date.now() - known.asked > 400) {
    known.asked = Date.now();
    await page().discover().catch(() => {});
    found = (await page().eachFrame('nag', -1)).find(each => each?.id);
  }
  if (!found?.id) return;
  try {
    await page().press(found.id);
    context.log.push(`closed on the way: "${found.name}" (${found.why})`);
    context.closed.push(found.name.toLowerCase());
    calm.delete(tab);
    await page().settle(40, 400);
    await page().run('pageReader.forgetVanished()');
  } catch {}
};
const keepingRest = async (work, rest) => {
  try {
    await work();
  } catch (error) {
    error.where?.rest.push(...rest);
    throw error;
  }
};
const interrupts = async context => {
  await nag(context);
  for (const watcher of context.watch) {
    if (watcher.used >= (watcher.times || 1)) continue;
    if (await sees(watcher.see)) {
      watcher.used++;
      context.log.push(`handled "${typeof watcher.see === 'string' ? watcher.see : say(watcher.see)}"`);
      try {
        await steps(watcher.then, { ...context, watch: [], mute: true });
      } catch (error) {
        if (error.where) error.where.interrupted = true;
        throw error;
      }
    }
  }
};
const CONDITION = new Set(['text', 'role', 'near', 'id', 'is', 'in', 'css', 'url', 'title', 'which', 'gone']);
const STEP = TOOLS.find(tool => tool.name === 'act').inputSchema.properties.steps.items.properties;
const SETTINGS = new Set(Object.keys(STEP));
const KINDS = new Set(STEP.do.enum);
const NEEDS = { upload: ['files'], type: ['text'], select: ['text'], press: ['key'], goto: ['url'], js: ['code'], each: ['on', 'then'], repeat: ['then'], first_of: ['cases'], if: ['see'], expect: ['see'] };
const conditionOf = value => {
  if (typeof value !== 'object' || !value) return typeof value === 'string' && value.trim() ? value : wrongCondition(value);
  const { see, on, not, ...rest } = value;
  if (not) return { ...asObject(conditionOf(not)), gone: true };
  const inner = see ?? on;
  const whole = inner === undefined ? rest : { ...asObject(conditionOf(inner)), ...rest };
  if (!Object.keys(whole).some(key => key !== 'gone' && key !== 'which') || Object.keys(whole).some(key => !CONDITION.has(key))) wrongCondition(value);
  return whole;
};
const asObject = value => (typeof value === 'string' ? (isId(value) ? { id: value } : { text: value }) : value);
const wrongCondition = value => {
  throw new Error(`${J(value)} is not something to look for. Nothing was done. Give text that is on the page, or {text, role, near, in, is, css, url, title, gone}`);
};
const tidy = (list, notes) => [].concat(list || []).map(given => {
  if (!given || typeof given !== 'object') throw new Error(`${J(given)} is not a step. Nothing was done. A step looks like {do:"click", on:"e12"}`);
  const step = aimed({ ...given });
  if (!KINDS.has(step.do)) throw new Error(`there is no step ${J(step.do ?? '')}. Nothing was done. The steps are: ${[...KINDS].join(', ')}`);
  if (/^(if|wait|expect)$/.test(step.do) && step.see === undefined && step.on !== undefined) {
    step.see = step.on;
    delete step.on;
  }
  const missing = (NEEDS[step.do] || []).filter(name => step[name] == null);
  if (missing.length) throw new Error(`${step.do} needs ${missing.map(name => `"${name}"`).join(' and ')}: ${J(given)}. Nothing was done`);
  for (const key of Object.keys(step)) if (!SETTINGS.has(key) && !new RegExp(`\\b${key}\\b`).test(GUIDE[step.do] || '')) notes.push(`"${key}" means nothing on ${step.do} and was ignored`);
  if (step.see !== undefined && typeof step.see !== 'boolean') step.see = conditionOf(step.see);
  if (step.until !== undefined) step.until = conditionOf(step.until);
  for (const key of ['then', 'else']) if (step[key]) step[key] = tidy(step[key], notes);
  if (step.urls) step.urls = [].concat(step.urls).map(each => (each?.then ? { ...each, then: tidy(each.then, notes) } : each));
  if (step.cases) step.cases = step.cases.map(({ on, ...each }) => ({ ...each, see: conditionOf(each.see ?? on), then: tidy(each.then, notes) }));
  return step;
});
const sees = async condition => {
  if (framed(condition)) return page().handsOn(framed(condition), 'sees', condition);
  if (await page().hands('sees', condition)) return true;
  if (condition.gone || condition.url || condition.title) return false;
  await page().discover().catch(() => {});
  return (await page().eachFrame('sees', condition)).includes(true);
};
const loading = async cursor => {
  return (await page().pending(cursor, counted)).running.size > 0;
};
const until = async (condition, seconds, patient = true) => {
  const started = awake();
  const cursor = patient ? 0 : await page().cursor();
  for (;;) {
    halted();
    if (await sees(condition)) return true;
    const waited = awake() - started;
    if (waited > seconds * 1000) return false;
    if (!patient && waited > 1000 && (await page().run('document.readyState === "complete" && performance.now() - pageReader.lastMutation() > 1400')) && !(await loading(cursor))) return false;
    await wait(80);
  }
};
const fixedNote = async id => ((await page().handsOn(id, 'locked', id).catch(() => false)) ? ' because it is read-only' : '');
const framed = target => [target?.in, target?.near].map(each => (typeof each === 'string' ? each : each?.id)).find(each => /^f\d+e\d+$/.test(each || ''));
const pickAnywhere = async target => {
  const inner = !target.id && framed(target);
  if (inner) return page().handsOn(inner, 'pick', target);
  const found = target.id ? await page().handsOn(target.id, 'pick', target) : await page().hands('pick', target);
  if (target.id || (found.n && !found.rank && !found.loose)) return found;
  if (!found.n) await page().discover().catch(() => {});
  const frame = !found.n && target.in && (await page().hands('frameIn', target.in).catch(() => null));
  const best = answers => {
    const [first, ...rest] = answers.filter(each => each.n).sort((a, b) => a.loose - b.loose || a.rank - b.rank);
    const level = first && target.which == null ? [first, ...rest.filter(each => each.loose === first.loose && each.rank === first.rank)] : [];
    const equal = level.filter(each => each.layer === Math.min(...level.map(other => other.layer)));
    return equal.length > 1 ? { ...first, id: null, disabled: false, n: equal.reduce((sum, each) => sum + each.n, 0), list: equal.flatMap(each => each.list).slice(0, 8) } : first || found;
  };
  if (frame) return best(await page().eachOf(await page().framesUnder(frame), 'pick', { ...target, in: undefined }));
  return best([found, ...(await page().eachFrame('pick', target))]);
};
const hiddenAnywhere = async target => framed(target) ? page().handsOn(framed(target), 'hiddenMatch', target).catch(() => null) : (await page().hands('hiddenMatch', target).catch(() => null)) || (await page().eachFrame('hiddenMatch', target)).find(Boolean) || null;
const bringUp = async (host, target) => {
  try {
    await page().hover(host);
    for (let round = 0; round < 8; round++) {
      await wait(60);
      await page().handsOn(host, 'refresh');
      if (!target) {
        if (round) break;
      } else if ((await pickAnywhere(target)).n || (await hiddenAnywhere(target))?.host !== host) break;
    }
    await stillness();
    return true;
  } catch {
    return false;
  }
};
const resolve = async (on, context, { maybe, secs, idle, asleep, do: act } = {}) => {
  let begun = awake();
  const target = targetOf(on) && { ...targetOf(on), ...(idle && { area: true }), ...(maybe && { picky: true }) };
  if (!target) throw new Surprise('this step needs a target in "on"');
  let end = awake() + (secs ?? (maybe ? 1.2 : 5)) * 1000;
  const patience = awake() + Math.min((secs ?? 1.5) * 1000, 5000);
  let before = null;
  let learned = -1000;
  let hidden = null;
  let revealed = 0;
  let turned = 0;
  const hosts = new Map();
  for (;;) {
    let found;
    try {
      found = await pickAnywhere(target);
      if (/^(hover|read)$/.test(act)) found.disabled = false;
    } catch (error) {
      if (!error.fromPage) throw error;
      const again = target.id && /gone from the page|earlier one/.test(error.message) && known.get(target.id);
      const alike = again ? Object.values(again.peers).filter(other => other.role === again.role && other.name === again.name) : [];
      const only = alike.length === 1;
      if (again?.name && (again.row || only || alike.filter(other => other.section === again.section).length === 1)) {
        for (const near of new Set([again.row || again.section || undefined, ...(only ? [undefined] : [])])) {
          const twin = await page().hands('pick', { text: again.name, role: again.role, near, exact: true }).catch(() => null);
          if (twin?.n === 1 && !twin.disabled) return twin.id;
          if (twin?.n > 1) break;
        }
      }
      if (target.id && /gone from the page|earlier one/.test(error.message) && awake() < patience) {
        await interrupts(context);
        await wait(80);
        continue;
      }
      if (maybe) return null;
      throw new Surprise(error.message);
    }
    if ((found.wide || (found.loose && /^(click|upload)$/.test(act))) && learned < 0) {
      learned = awake();
      await page().learn();
      continue;
    }
    if (found.n === 1 && (idle || asleep || !found.disabled) && (target.id || before === found.id || found.still >= 45)) return found.id;
    if (found.n > 1 && maybe && found.rank >= 3 && before === 'many') return null;
    if (found.n > 1 && before === 'many') throw Object.assign(new Surprise(`${found.n} controls match ${say(target)}. Nothing was clicked. Say which one:\n${found.list.join('\n')}`), { choices: found.list.map(line => /\[((?:f\d+)?e\d+)\]/.exec(line)?.[1]).filter(Boolean) });
    before = found.n > 1 ? 'many' : found.id;
    await interrupts(context);
    if (!found.n && !maybe && !target.id && revealed < 10 && awake() - begun > (revealed ? 120 : 350) && (revealed || found.still > 120)) {
      revealed++;
      hidden = await hiddenAnywhere(target);
      const key = hidden && act === 'press' && (await page().hands('keyTarget', target).catch(() => ''));
      if (key) return key;
      if (hidden?.host && hidden.n === 1 && (hosts.get(hidden.host) || 0) < 2 && (await bringUp(hidden.host, target))) {
        hosts.set(hidden.host, (hosts.get(hidden.host) || 0) + 1);
        begun = awake();
        end = Math.max(end, begun + 1500);
        continue;
      }
    }
    if (!found.n && target.role && turned < 60 && awake() - begun > 200 && (await page().hands('turnOffered', target.role, false).catch(() => false))) {
      turned++;
      end = Math.max(end, awake() + 1000);
      await wait(90);
      continue;
    }
    if (!found.n && awake() - learned > 900) {
      learned = awake();
      await page().learn();
      await stillness();
      continue;
    }
    if (awake() > end || ((!found.n || found.disabled) && secs == null && found.still > 1500 && awake() - begun > 1500)) {
      if (found.n === 1 && found.disabled) throw new Surprise(`${say(target)} is disabled${found.called ? ` (the only match is "${found.called}")` : ''}`);
      if (maybe) return null;
      if (turned) await page().hands('turnOffered', target.role, true).catch(() => {});
      if (hidden) throw new Surprise(`${say(target)} is on the page but not shown${hidden.n > 1 ? `, in ${hidden.n} places${hidden.places.length ? ' (' + hidden.places.join('; ') + ')' : ''}: say which one with near` : ', also not when the mouse is over its place'}${hidden.opener ? `. It is probably opened by ${hidden.opener}` : ''}`);
      const like = await page().hands('similar', target);
      throw new Surprise(`no ${say(target)} appeared${like.length ? '. Closest:\n' + like.join('\n') : ''}`);
    }
    await wait(70);
  }
};

const watchTraffic = async id => ({ shown: id ? await page().handsOn(id, 'shownCount').catch(() => -1) : -1, inner: id && !/^e/.test(id) ? { id, changes: await page().handsOn(id, 'changes').catch(() => 0), origin: await page().hearFrame(id).catch(() => '') } : null, activity: id ? await page().handsOn(id, 'activity', id).catch(() => 0) : 0, cursor: await page().cursor(), url: await page().url(), mutations: await page().mutations() });
const pathOf = url => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};
const TRACKING = /\/(collect|produce|produce_batch|monorail|beacon|rum|track(ing)?|telemetry|analytics|metrics|events?|pixel|logs?|csp-report|cdn-cgi)(\/|$)/i;
const isSensor = path => {
  const parts = path.split('/').filter(Boolean);
  return parts.length > 3 && parts.filter(part => /[a-z]/.test(part) && /[A-Z]/.test(part) && !/^[A-Z]?[a-z]+([A-Z][a-z]+)*$/.test(part)).length >= Math.ceil(parts.length / 2);
};
const REPORTS = /\/(monitoring|sentry|envelope|heartbeats?|keepalive|ping|diagnostics|perf(ormance)?|stats|usage|impressions?|insights|client-?(logs?|errors?|events?))(\/|$)/i;
const isMedia = url => /\.(ts|m4s|mp4|m4a|m4v|webm|aac|mp3|m3u8|mpd|vtt)$/i.test(url.split(/[?#]/)[0]);
const TORN = /EMPTY_RESPONSE|CONNECTION_(RESET|CLOSED|ABORTED)|TIMED_OUT|NETWORK_CHANGED|NETWORK_IO_SUSPENDED|HTTP2|QUIC/;
const siteOf = url => {
  try {
    const { hostname } = new URL(url);
    if (/^[\d.]+$|^\[/.test(hostname)) return hostname;
    const parts = hostname.split('.');
    return parts.slice(parts.length > 2 && parts.at(-2).length < 4 && parts.at(-1).length === 2 ? -3 : -2).join('.');
  } catch {
    return url;
  }
};
const sentOf = (seen, from, inner) => {
  const status = new Map(seen.filter(each => each.method === 'Network.responseReceived').map(each => [each.params.requestId, each.params.response.status]));
  const refused = new Set(seen.filter(each => each.method === 'Network.loadingFailed' && each.params.corsErrorStatus).map(each => each.params.requestId));
  const failed = new Map(seen.filter(each => each.method === 'Network.loadingFailed' && !each.params.canceled).map(each => [each.params.requestId, each.params.errorText || 'failed']));
  const loaded = new Set(seen.filter(each => each.method === 'Network.requestWillBeSent' && each.params.type === 'Document' && status.get(each.params.requestId) < 400).map(each => each.params.loaderId));
  const sent = [];
  for (const { method, params } of seen) {
    if (method !== 'Network.requestWillBeSent' || /^(GET|HEAD|OPTIONS)$/.test(params.request.method) || TRACKING.test(pathOf(params.request.url)) || isSensor(pathOf(params.request.url))) continue;
    const [answer, broke] = [status.get(params.requestId), failed.get(params.requestId)];
    const near = siteOf(params.request.url) === siteOf(from) || (!!inner && params.request.url.startsWith(inner));
    if (!near && (answer || !/^(XHR|Fetch|Document)$/.test(params.type || '') || !TORN.test(broke || ''))) continue;
    if (refused.has(params.requestId) || (near && /BLOCKED_BY_CLIENT/.test(broke || ''))) continue;
    sent.push({ text: `${params.request.method} ${near ? '' : new URL(params.request.url).host}${pathOf(params.request.url)}`, status: answer, failed: broke, own: params.type === 'Ping' || REPORTS.test(pathOf(params.request.url)) || (params.type !== 'Document' && loaded.has(params.loaderId)) });
  }
  return sent;
};
const counted = params => /^(XHR|Fetch|Document)$/.test(params.type || '') && !isMedia(params.request.url) && !slowPaths.has(pathOf(params.request.url));
const windowsIn = events => events.filter(each => each.method === 'Page.windowOpen' || each.params?.disposition === 'newTab').map(each => each.params.url);
const downloadsIn = events => events.filter(each => each.method === 'Page.downloadWillBegin').map(each => ({ guid: each.params.guid, url: each.params.url, name: each.params.suggestedFilename || each.params.url }));
const aftermath = async start => {
  const started = awake();
  let changed = await (start.inner ? page().handsOn(start.inner.id, 'quietAfter', start.inner.changes) : page().hands('quietAfter', start.mutations, 450, start.activity)).catch(() => true);
  if (start.inner) changed ||= (await page().mutations().catch(() => -1)) !== start.mutations;
  let seen = [];
  let waited = false;
  for (;;) {
    const now = await page().pending(start.cursor, counted);
    seen = now.seen;
    const { running } = now;
    if (!running.size) {
      if (!waited) break;
      waited = false;
      changed = true;
      await page().settle(50, 1200);
      continue;
    }
    if (awake() - started > 3500) {
      for (const { request } of running.values()) slowPaths.add(pathOf(request.url));
      break;
    }
    waited = true;
    await wait(20);
  }
  const url = await page().url();
  const sent = sentOf(seen, start.url, start.inner?.origin);
  return {
    url, sent, moved: url !== start.url, changed: changed || (await page().mutations()) !== start.mutations || url !== start.url,
    windows: windowsIn(seen),
    downloads: downloadsIn(seen),
  };
};
const REPLY_ROOM = 42_000;
const fitted = notes => {
  const lengths = Object.values(notes).flat().map(each => String(each).length).sort((a, b) => a - b);
  let room = REPLY_ROOM;
  let share = Infinity;
  if (lengths.reduce((sum, each) => sum + each, 0) > room) lengths.some((length, index) => {
    share = Math.floor(room / (lengths.length - index));
    room -= length;
    return length > share;
  });
  const cut = each => (String(each).length > share ? `${String(each).slice(0, share)} (cut here: the whole reply is limited, ${String(each).length - share} more characters. Read this one alone, or a smaller part of it)` : each);
  return Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, Array.isArray(value) ? value.map(cut) : cut(value)]));
};
const toldDownloads = bounded(new Set(), 500);
const toldFiles = bounded(new Set(), 500);
const landed = async begun => {
  const fresh = begun.filter(each => !toldDownloads.has(each.guid));
  for (const { guid } of fresh) toldDownloads.add(guid);
  const out = [];
  const plain = file => file.split(/[/\\]/).at(-1).replace(/ \(\d+\)(?=\.|$)/, '');
  for (const { url, name } of fresh) {
    let last = null;
    for (let round = 0; round < 100; round++) {
      const { downloads } = await link.call('listDownloads', { limit: 100 });
      const free = downloads.filter(each => !toldFiles.has(each.id) && Date.now() - each.ts < 60_000);
      const alone = free.filter(each => Date.now() - each.ts < 5000);
      last = free.find(each => each.url === url) || free.find(each => plain(each.filename) === name) || (round > 15 && alone.length === 1 ? alone[0] : null);
      if (last && last.state !== 'in_progress') break;
      await wait(100);
    }
    if (last) toldFiles.add(last.id);
    out.push(last || { state: 'unknown', filename: name });
  }
  return out.map(({ state, filename }, index) => {
    if (state !== 'complete') return `a download started: ${fresh[index].name} (${state === 'in_progress' ? 'still running after 10 s' : state})`;
    let size = '';
    try {
      size = `, ${fs.statSync(filename).size} bytes`;
    } catch {}
    return `downloaded: ${filename}${size}`;
  });
};
const openers = new Map();
const popupOver = async context => {
  const from = openers.get(here().tab);
  if (!from || !pages.has(from)) return false;
  const { tabs } = await link.call('getUserTabs', {}).catch(() => ({}));
  if (!tabs || tabs.some(tab => tab.id === page().tabId)) return false;
  if ((await page().run('1').catch(() => 0)) === 1) return false;
  const closed = here().tab;
  forgetTab(closed);
  here().tab = from;
  if (context) closeReceipt(context);
  context?.log.push(`the window ${closed} closed itself, back on ${from}`);
  await page().settle(60, 600).catch(() => {});
  return true;
};
const lateEffect = async start => {
  for (let round = 0; round < 9; round++) {
    await wait(100);
    const seen = await page().events(start.cursor);
    const windows = windowsIn(seen);
    const changed = (await page().mutations().catch(() => -1)) !== start.mutations || (await page().url().catch(() => '')) !== start.url;
    if (windows.length || changed) return { windows, changed };
  }
  return { windows: [], changed: false };
};
const followPopup = async (urls, listed, since) => {
  const { tabId } = page();
  let before;
  let exact = true;
  for (let round = 0; round < 25; round++) {
    const opened = exact && (await link.call('openedBy', { tabId, since }).catch(() => (exact = false)));
    const { tabs = [] } = opened || (await link.call('getUserTabs', {}));
    if (!opened) before ??= new Set(((await listed).tabs || []).map(tab => tab.id));
    const fresh = opened ? tabs.at(-1) : tabs.find(tab => !before.has(tab.id) && urls.some(url => !url || !tab.url || tab.url === 'about:blank' || tab.url.startsWith(url) || url.startsWith(tab.url)));
    if (fresh) {
      const from = here().tab;
      await link.call('claimTab', { tabId: fresh.id });
      here().tab = await adopt(fresh.id);
      openers.set(here().tab, from);
      await dev.begin(page(), fresh.url || urls.find(Boolean) || '');
      await page().loaded().catch(() => {});
      return here().tab;
    }
    await wait(60);
  }
  return null;
};
const STILL_EMPTY = /fill (in|out)|required|missing|please (enter|select|choose)|^(enter|select|choose) |must (enter|select|choose)|can.?t be (empty|blank)|pflichtfeld|ausfüllen|bitte (geben|wählen|füllen)|obligatoire|obligatori|veuillez|verplicht/i;
const WRONG = /\bvalid\b|invalid|incorrect|wrong|not valid|not found|no (match|result)|format|ungültig|nicht gefunden|unknown|too (long|short)/i;
const newProblems = async (before, context) => {
  const now = (await page().hands('problems', before.fields || undefined)).filter(problem => !before.has(problem));
  if (!now.length) return;
  if (FILLS.test(context.next?.do) && now.every(problem => STILL_EMPTY.test(problem) && !WRONG.test(problem.replace('is marked invalid', '')))) return void context.log.push('the page now asks: ' + unmarked(now.join('; ')));
  throw new Surprise('the page reported a problem: ' + unmarked(now.join('; ')));
};
const note = (context, key, value) => {
  if (context.looping) (context.notes[key] = [].concat(context.notes[key] ?? [])).push(value);
  else {
    if (key in context.notes && context.notes[key] !== value) context.notes[`${key} (before step ${context.count.done + 1})`] = context.notes[key];
    context.notes[key] = value;
  }
};
const recordSent = (context, sent) => {
  for (const { text, status, failed, own } of sent) {
    const line = `${text} ${status || (failed ? '(connection broke)' : '(no answer yet)')}${own && status >= 400 ? ' (a request the page makes by itself, so the plan went on)' : ''}`;
    context.sent.set(line, (context.sent.get(line) || 0) + 1);
  }
};

const bound = (value, id) => {
  if (typeof value === 'string') return value.replace(/\$it(?!\w)/g, id);
  if (Array.isArray(value)) return value.map(each => bound(each, id));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, value.do === 'each' && key === 'then' ? inner : bound(inner, id)]));
};
const logic = {
  async if(step, context) {
    const holds = step.secs ? await until(step.see, step.secs) : await sees(step.see);
    const chosen = (holds ? step.then : step.else) || [];
    if (!holds && !chosen.length && step.then?.length && !context.looping) context.log.push(`${J(step.see)} was not there, so its steps were left out`);
    return steps(chosen, context);
  },
  async first_of(step, context) {
    const end = awake() + (step.secs || 15) * 1000;
    while (awake() < end) {
      halted();
      for (const each of step.cases) if (await sees(each.see)) {
        context.log.push('saw ' + J(each.see));
        if (each.stop) throw new Surprise(typeof each.stop === 'string' ? each.stop : 'reached a case marked stop');
        return steps(each.then || [], context);
      }
      await interrupts(context);
      await wait(80);
    }
    throw new Surprise('none of the expected cases appeared: ' + step.cases.map(each => J(each.see)).join(', '));
  },
  async each(step, context) {
    if (!step.rows) await until(targetOf(step.on), step.secs || 2);
    const found = step.rows || (await page().hands('ids', targetOf(step.on)));
    const count = Math.min(found.length, step.max || 40);
    context.log.push(`each: ${count} of ${found.length} matches`);
    if (!count) return;
    for (let index = 0; index < count; index++) await keepingRest(() => steps(bound(step.then, found[index]), { ...context, looping: true }), index + 1 < count ? [{ ...step, rows: found.slice(index + 1, count) }] : []);
  },
  async repeat(step, context) {
    const max = Math.min(step.times || step.max || 60, 500);
    const end = awake() + (step.secs || 90) * 1000;
    let idle = 0;
    for (let round = 0; ; round++) {
      if (step.until && (await sees(step.until))) return context.log.push(`saw ${J(step.until)} after ${round} rounds`);
      if (round >= max || awake() > end) {
        if (step.until) throw new Surprise(`${J(step.until)} did not show up in ${round} rounds`);
        return;
      }
      const now = async () => (await page().run('pageReader.mutations() + "|" + location.href + "|" + scrollY')) + '|' + (await page().mutationsInFrames().catch(() => ''));
      const before = await now();
      const left = max - round - 1;
      await keepingRest(() => steps(step.then, { ...context, looping: true }), left > 0 ? [{ ...step, [step.times ? 'times' : 'max']: left }] : step.until ? [{ do: 'expect', see: step.until }] : []);
      let same = before === (await now());
      for (let wait100 = 0; same && wait100 < 10; wait100++) {
        await wait(100);
        same = before === (await now());
      }
      if (!same && step.until) await page().settle(60, 600);
      idle = same ? idle + 1 : 0;
      if (idle > 1 && !(step.times && !step.until)) throw new Surprise(`after ${round + 1} rounds, repeating changes nothing on the page any more`);
    }
  },
  async wait(step, context) {
    if (!step.see) {
      const before = await page().run('pageReader.mutations() + "|" + location.href');
      const secs = Math.min(step.secs || 1, 60);
      for (const end = awake() + secs * 1000; awake() < end; await wait(Math.min(200, Math.max(1, end - awake())))) halted();
      if (step.secs > secs) context.log.push(`waited only ${secs} s of the ${step.secs} s asked for: one step waits at most ${secs} s`);
      if (before === (await page().run('pageReader.mutations() + "|" + location.href'))) context.log.push(`waited ${secs} s and nothing changed; steps already wait for the page by themselves`);
      return;
    }
    const seen = await until(step.see, step.secs || (step.maybe ? 2 : 10), !!step.secs);
    if (!seen && step.maybe) context.log.push(`did not see ${J(step.see)}`);
    else if (!seen) throw new Surprise(`${J(step.see)} did not happen${step.secs ? ` in ${step.secs}s` : ', and the page has stopped changing'}`);
  },
  async expect(step, context) {
    if (await until(step.see, step.secs || 2)) return;
    if (step.maybe) return void context.log.push(`did not see ${J(step.see)}`);
    const words = typeof step.see === 'string' ? step.see : !step.see.gone && !step.see.role && !step.see.near && !step.see.in && step.see.text;
    const fields = words ? await page().hands('inField', words).catch(() => []) : [];
    if (fields.length) throw new Surprise(`expected ${J(step.see)}, but it stands only in a field: ${fields.join(', ')}. To check a field: {do:"expect", see:{text:${J(words)}, in:"its id"}}, or read it`);
    throw new Surprise(step.see?.gone ? `${J({ ...step.see, gone: undefined })} should be gone but is still there` : `expected ${J(step.see)} but it is not there`);
  },
  async form(step, context) {
    const mine = task();
    const { origin, href } = await page().run('({ origin: location.origin, href: location.href })');
    const at = /^http/.test(href) ? placeOf(href) : href;
    const another = each => each.done && each.origin === origin && (each.at === at || (step.answers || []).some(answer => answer.q === each.q && answer.a !== each.a));
    if (mine.answers.some(another)) {
      mine.answers = mine.answers.filter(each => !each.done || each.origin !== origin);
      mine.asked.clear();
      mine.spent.clear();
    }
    const old = mine.answers.filter(each => each.origin === origin && !(step.answers || []).some(answer => answer.q === each.q)).map(each => ({ ...each, fresh: false }));
    const answers = [...(step.answers || []).map(answer => ({ ...answer, origin, at, fresh: true })), ...old];
    const masked = new Set();
    mine.answers = answers.filter(each => !isPrivate(each.q)).slice(0, 300);
    try {
      await interview({ ...step, answers: step.in || !step.next ? step.answers || old : answers }, { ...context, masked });
      mine.answers = mine.answers.map(each => ({ ...each, done: true }));
    } finally {
      mine.answers = mine.answers.filter(each => !masked.has(each.a));
    }
  },
  async save(step, context) {
    const id = step.on ? await resolve(step.on, context, step) : null;
    if (step.on && !id) return context.log.push(`skipped: no ${say(targetOf(step.on))}`);
    const here = await page().url();
    const url = id ? await page().handsOn(id, 'fileOf', id) : new URL(step.url || here, here).href;
    if (!/^(https?|data|blob):/.test(url)) throw new Surprise(`${id || url} holds no link or picture to save`);
    if (url.startsWith('blob:')) {
      const start = await watchTraffic();
      await page().cdp('Runtime.evaluate', { userGesture: true, expression: `(() => { const link = document.createElement('a'); link.href = ${J(url)}; link.download = ${J(step.as || '')}; link.click(); })()` });
      const lines = await landed((await aftermath(start)).downloads);
      if (!lines.length) throw new Surprise('the page did not hand over the file');
      return context.log.push(...lines);
    }
    const saved = await link.call('saveUrl', { url, ...(step.as ? { filename: step.as.replace(/^[/~.]+|[<>:"|?*\\]/g, '') } : {}) }, { limit: 65_000 });
    if (saved.state === 'interrupted') throw new Surprise(`saving ${url.slice(0, 200)} failed: ${saved.error}`);
    context.log.push(saved.state === 'complete' ? `downloaded: ${saved.filename}, ${saved.bytes} bytes, ${saved.mime}` : `a download started: ${saved.filename} (still running after 60 s)`);
  },
  async goto(step, context) {
    ownPage(step.url);
    const mark = await page().cursor();
    const href = address(step.url, await page().url());
    await travel(href);
    if (await page().warnedLeaving(mark).catch(() => false)) context.log.push('the page left had warned that its changes were not saved');
    keep(context, { kind: 'goto', to: href });
  },
  async handoff(step, context) {
    const id = step.on ? await resolve(step.on, context, step) : null;
    const place = async () => page().run('location.origin + location.pathname');
    const from = await place();
    const over = async () => {
      if (step.until) return sees(step.until);
      if (id && (await page().handsOn(id, 'dead', [id]).catch(() => [id])).length) return true;
      return (await place()) !== from;
    };
    if (step.until && (await sees(step.until))) return context.log.push('nothing to hand over, the page already shows ' + J(step.until));
    const { tabId } = page();
    await page().settleHome();
    await link.call('handoff', { tabId, ask: step.ask || 'Your turn on this page', on: true });
    const started = Date.now();
    context.job?.hand(step.ask || 'finish this step');
    let answer = null;
    try {
      while (!answer) {
        halted();
        if (page().broken()) {
          link.fresh();
          const { code, text } = await page().mend().catch(() => ({}));
          if (/^(closed|restarted)$/.test(code)) throw Object.assign(new Error(said[code]), { code });
          if (/^(crashed|discarded)$/.test(code)) context.log.push(`${text}; it was loaded again while the user had it`);
        }
        if (await over().catch(() => false)) {
          answer = 'done';
          continue;
        }
        if (Date.now() - started > (step.secs || 1800) * 1000) {
          answer = 'late';
          continue;
        }
        const state = await link.call('handoffState', { tabId }).catch(() => {
          link.fresh();
          return {};
        });
        if (state.declined) answer = 'declined';
        else if (state.active === false) await link.call('handoff', { tabId, ask: step.ask || 'Your turn on this page', on: true }).catch(() => {});
        else await wait(250);
      }
    } finally {
      await link.call('handoff', { tabId, on: false, back: answer === 'done' }).catch(() => {});
    }
    if (answer === 'declined') throw Object.assign(new Surprise(`the user chose "Skip" when asked: ${step.ask}`), { refused: true });
    if (answer === 'late') throw new Surprise(`the user has not done this yet: ${step.ask}`);
    await page().loaded();
    keep(context, { kind: 'handoff', ask: step.ask || 'finish this step', until: step.until });
    context.log.push(`${step.until ? 'what you waited for is on the page' : 'the page moved on'} after ${Math.round((Date.now() - started) / 1000)} s`);
  },
  async learn(step, context) {
    if (!memory.on) throw new Surprise('notes are switched off, so nothing could be kept');
    const { tabId } = page();
    const ask = step.ask || 'Do the job once in this tab';
    const at = await page().url();
    const old = task().lesson;
    const lesson = task().lesson = { goal: old?.goal || ask, template: old?.template || ask, values: old?.values || {}, start: at, trail: [], calls: 2, ran: '', clean: true, from: 'user' };
    const before = memory.names(at).length;
    let cursor = await page().cursor();
    await page().watchUser(Object.values(lesson.values).filter(Boolean));
    await link.call('handoff', { tabId, ask, on: true, watch: true });
    context.job?.hand(ask);
    const started = Date.now();
    const gather = async () => {
      const { seen, at: next } = await page().userActions(cursor);
      cursor = next;
      for (const each of seen) sawUser(lesson, each);
    };
    let ended = '';
    try {
      while (!ended) {
        halted();
        await gather();
        const state = await link.call('handoffState', { tabId });
        if (state.active === false) await link.call('handoff', { tabId, ask, on: true, watch: true });
        if (state.done || (step.until && (await sees(step.until).catch(() => false)))) ended = 'done';
        else if (Date.now() - started > (step.secs || 1800) * 1000) ended = 'late';
        else await wait(300);
      }
      await wait(300);
    } finally {
      await page().stopWatching();
      await gather().catch(() => {});
      await link.call('handoff', { tabId, on: false, back: ended === 'done' }).catch(() => {});
    }
    await page().loaded();
    const kept = memory.learn(lesson);
    const count = lesson.trail.filter(each => each.kind !== 'page').length;
    task().lesson = null;
    if (!kept) throw new Surprise(`the user did ${count} things, too few or too particular to keep as a routine`);
    context.log.push(`${before < memory.names(at).length ? 'learned' : 'updated'} the routine "${kept.name}" from the user. ${memory.describe(at, kept)}`);
  },
  async tabs(step, context) {
    let list = [].concat(step.urls || []);
    if (!list.length && step.on) {
      await until(targetOf(step.on), step.secs || 3);
      const found = await page().hands('hrefs', targetOf(step.on));
      if (!found.length) throw new Surprise(`${say(targetOf(step.on))} matches no links`);
      list = found;
    }
    for (const [index, each] of list.entries()) {
      const url = typeof each === 'string' ? each : each.url;
      if (!isId(url)) continue;
      const [href] = await page().handsOn(url, 'hrefs', { id: url });
      if (!href) throw new Surprise(`${url} is not a link, so tabs cannot open it`);
      list[index] = typeof each === 'string' ? href : { ...each, url: href };
    }
    if (!list.length) throw new Surprise('tabs needs urls, or on = links on this page');
    const all = list.length;
    const base = await page().url().catch(() => '');
    list = list.slice(0, step.max || 12).map(each => (typeof each === 'string' ? { url: each } : each)).map(each => (typeof each.url === 'string' && /^[/?#]|^\.\.?\//.test(each.url) ? { ...each, url: address(each.url, base) } : each));
    if (all > list.length) context.log.push(`tabs: ${list.length} of ${all} links, set max for more`);
    const results = [];
    let next = 0;
    const began = Date.now();
    const span = Math.max(TABS_LIMIT, (step.secs || 0) * 1500);
    const lane = async () => {
      while (next < list.length && Date.now() - began < span) {
        const index = next++;
        const entry = list[index];
        results[index] = await lanes.run({ tab: null, task: task(), job: here().job }, () => aside(entry, entry.then || step.then, step, context));
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, list.length) }, lane));
    const missing = list.filter((_, index) => results[index] === undefined).map(each => each.url);
    if (missing.length) context.log.push(`tabs: time ran out after ${Math.round((Date.now() - began) / 1000)} s, so ${missing.length} of ${list.length} pages were not opened; ask for them in a new step: ${missing.join(' ')}`);
    const alone = list.map((_, index) => index).filter(index => results[index] === null);
    let again = 0;
    for (const index of alone) {
      const entry = list[index];
      if (Date.now() - began > span) results[index] = `${entry.url}: hung while open with the others, and no time was left to try it alone; ask for it in a new step`;
      else {
        again++;
        results[index] = await lanes.run({ tab: null, task: task(), job: here().job }, () => aside(entry, entry.then || step.then, step, context, true));
      }
    }
    if (again) context.log.push(`tabs: ${again} of ${list.length} pages hung while open together and were read one at a time`);
    note(context, step.as || 'tabs', results.filter(each => each !== undefined));
  },
  async tab(step, context) {
    keep(context, { kind: 'end' });
    if (step.url) return open(step.url, step.dev);
    if (!pages.has(step.tab)) throw new Surprise(`there is no tab ${step.tab}. Tabs: ${[...pages.keys()].join(', ')}`);
    here().tab = step.tab;
  },
  async back(step, context) {
    await page().back().catch(() => {});
    await wait(80);
    await page().loaded();
    keep(context, { kind: 'goto', to: await page().url() });
  },
  async forward(step, context) {
    const from = await page().url();
    await page().run('history.forward()').catch(() => {});
    await wait(150);
    await page().loaded();
    const to = await page().url();
    if (to === from) throw new Surprise('there is no later page to go forward to');
    keep(context, { kind: 'goto', to });
  },
  async forget(step, context) {
    const at = await page().url();
    if (!step.routine) return note(context, 'routines', `${memory.names(at).join('\n') || 'none for this site'}\nThey are kept in ${memory.folder}, one file per site.`);
    const gone = memory.forget(at, step.routine);
    if (!gone) throw new Surprise(`no routine "${step.routine}" for this site. ${memory.names(at).join(' | ') || 'None is saved'}`);
    context.log.push(`forgot the routine "${gone}"`);
  },
  async press(step, context) {
    const mutations = await page().mutations();
    const id = step.on ? await resolve(step.on, context, { maybe: step.maybe, secs: step.secs, do: 'press' }) : null;
    if (step.on && !id) return void context.log.push(`skipped: no ${say(targetOf(step.on))} to press ${step.key} in`);
    const met = await meet(id, context);
    if (id) await page().handsOn(id, 'focus', id, true);
    if (await page().isPaper()) context.touched.add('pdf');
    const counts = /(^|\+)(enter|return)$/i.test(step.key);
    if (counts) await stake(context, step.key, 'key:Enter', step.again || context.looping);
    const before = await page().heard();
    for (let count = 0; count < Math.min(step.times || 1, 500); count++) await page().chord(step.key);
    page().notes.caret = 'placed';
    gone(context);
    await page().hands('quietAfter', mutations);
    await page().listened(before, 'keys');
    closeReceipt(context);
    keep(context, met && { ...met, kind: 'press', key: step.key });
  },
  async scroll(step, context) {
    if (await page().isPaper()) {
      context.touched.add('pdf');
      return page().rollPaper(step.pages ?? 0.85);
    }
    if (step.to && !/^(the )?(very )?(top|bottom|start|end|left|right)$/i.test(step.to)) step = { ...step, on: step.on ? { ...targetOf(step.to), in: step.on } : step.to, to: undefined };
    const id = step.on ? await resolve(step.on, context, targetOf(step.on).role === 'main' && !targetOf(step.on).text ? { maybe: true, secs: 0.4 } : { maybe: step.maybe, secs: step.secs }) : null;
    if (step.on && !id && step.maybe) return void context.log.push(`skipped: no ${say(targetOf(step.on))} to scroll to`);
    if (typeof step.to === 'string') {
      await (id ? page().handsOn(id, 'scrollEdge', id, step.to.toLowerCase()) : page().hands('scrollEdge', null, step.to.toLowerCase()));
      return page().settle(80, 1200);
    }
    if (step.by) {
      const [across, down] = [].concat(step.by).length > 1 ? step.by : step.sideways ? [step.by, 0].flat() : [0, step.by].flat();
      for (const [px, sideways] of [[down, false], [across, true]]) if (px) await page().scrollBy(id, { px }, sideways);
      return;
    }
    if (!id || step.pages || step.sideways) return page().scrollBy(id, step.pages ?? 0.85, !!step.sideways);
    return page().handsOn(id, 'scrollTo', id).then(() => null, () => null);
  },
};

const nameOf = (id, on) => {
  const target = on == null ? null : targetOf(on);
  return known.get(id)?.name || target?.text || target?.role || id;
};
const stake = async (context, label, how, again) => {
  const mine = page();
  const url = await mine.url();
  const old = receipts.doubted({ url, label });
  if (old && !again && !context.again) {
    throw Object.assign(new Surprise(`"${label}" was already pressed at ${clockOf(old.at)} and it is still unknown whether that arrived. Nothing was pressed now. Check first (${CHECKS}). If it did not arrive, add again:true to this step`), { held: true });
  }
  if (old) receipts.end(old);
  const { seq, boot } = await mine.cursor();
  mine.startStep();
  context.open.receipt = receipts.start({ label, how, url, tabId: mine.tabId, seq, boot });
};
const gone = context => {
  if (context.open.receipt) context.open.receipt.state = 'gone';
};
const closeReceipt = context => {
  receipts.end(context.open.receipt);
  context.open.receipt = null;
};
const CHECKS = 'the result on the page, the list of orders, sent items or entries, a confirmation mail';
const clockOf = time => new Date(time).toTimeString().slice(0, 8);
const NEVER_LEFT = /INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|CONNECTION_REFUSED|ADDRESS_UNREACHABLE|PROXY_CONNECTION|BLOCKED_BY/;
const answered = (context, sent) => {
  const torn = sent.find(each => !each.status && each.failed);
  if (!torn) return;
  const { receipt } = context.open;
  if (NEVER_LEFT.test(torn.failed)) throw new Surprise(`${torn.text} did not leave this computer (${torn.failed.replace('net::', '')}), so nothing was sent`);
  if (receipt) receipts.doubt(receipt);
  context.open.receipt = null;
  throw Object.assign(new Surprise(`${torn.text} was sent, but the connection broke before the site answered (${torn.failed.replace('net::', '')}). ${unknown(receipt?.label || torn.text)}`), { doubt: receipt || { label: torn.text } });
};
const unknown = label => `It is unknown whether "${label}" arrived. Check before you repeat it: ${CHECKS}. If it did not arrive, act {resume:"retry", again:true} presses it again; if it did, act {resume:"skip"} goes on with the rest.`;

const remember = (step, before) => {
  const mine = page();
  if (!mine || !/^(type|select|check|upload|form|click|press|drag|js)$/.test(step.do)) return;
  const doc = mine.doc();
  if (before && doc !== before) return void (mine.notes.filled = []);
  mine.notes.filled = mine.notes.filled.filter(each => each.doc === doc);
  const safe = FILLS.test(step.do) && !step.next && !step.enter && !step.append && (step.do !== 'type' || step.on);
  if (safe || !mine.notes.filled.at(-1)?.pressed) mine.notes.filled.push(safe ? { doc, step } : { doc, pressed: true });
  if (mine.notes.filled.length > 400) mine.notes.filled = [{ doc, pressed: true }, ...mine.notes.filled.slice(-200)];
};
const lostFields = mine => {
  const doc = mine.doc();
  const all = mine.notes.filled;
  const list = all.filter(each => each.doc === (/:$/.test(doc) ? all.at(-1).doc : doc));
  return { count: list.filter(each => each.step).length, refill: list.some(each => each.pressed) ? null : list.map(each => each.step) };
};
const evidence = async receipt => {
  const { events: seen = [], boot } = await link.call('cdpEvents', { tabId: receipt.tabId, afterSequence: receipt.seq, limit: 1000, methods: ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.loadingFailed'] }, { limit: 3000 }).catch(() => ({}));
  return boot && boot === receipt.boot ? sentOf(seen, receipt.url) : [];
};
const GENTLE = /^(lost|detached|crashed|discarded)$/;
const said = { closed: 'the tab was closed', restarted: 'the browser was closed and started again, so its tabs are gone' };
const risky = (receipt, mine) => !!receipt && !!(mine.sending() || receipt.state === 'gone' || mine.pressed() > 0);
const rescue = async (error, step, context) => {
  const mine = page();
  const { receipt } = context.open;
  const first = error.code || mine?.broken()?.code;
  context.open.receipt = null;
  if (receipt) receipt.sending = mine.sending() || { at: receipt.at, what: receipt.how };
  if (first === 'slow' && risky(receipt, mine)) {
    const sent = await evidence(receipt);
    const torn = sent.find(each => !each.status);
    if (torn) receipts.doubt(receipt);
    else receipts.end(receipt);
    throw Object.assign(new Surprise(mine.broken()?.message || error.message), { trouble: 'slow', delivered: !torn, doubt: torn ? receipt : null, proof: torn ? '' : `"${receipt.label}" was pressed and led there.` });
  }
  if (!first || !mine || /^(slow|taken|dialog)$/.test(first)) {
    receipts.end(receipt);
    throw error;
  }
  context.open.rescues = (context.open.rescues || 0) + 1;
  const sending = mine.sending();
  const pressed = risky(receipt, mine);
  const fields = lostFields(mine);
  let code = first;
  let why = error.code ? error.message : mine.broken().message;
  if (receipt) receipt.sending = sending || { at: receipt.at, what: receipt.how };
  let sent = [];
  if (pressed && !/^(frozen|closed|off|restarted)$/.test(first)) sent = await evidence(receipt);
  if (!/^(frozen|busy|bar|closed|off|noTab|restarted)$/.test(first)) {
    try {
      const was = await mine.mend();
      if (was.code) {
        code = was.code;
        why = was.text || said[was.code];
      }
    } catch (worse) {
      code = worse.code || code;
      why = worse.message;
    }
  }
  if (code === 'noTab') [code, why] = ['closed', 'the tab was closed'];
  const stop = more => {
    throw Object.assign(new Surprise(why), { trouble: code, fields, ...more });
  };
  let arrived = false;
  let result = null;
  if (pressed) {
    const known = sent.find(each => each.status) || null;
    arrived = known ? true : null;
    if (!known && /^(lost|detached|crashed|discarded|outside)$/.test(code)) {
      result = await mine.arrival(receipt.sending).catch(() => null);
      if (sent.length) arrived = null;
      if (!sent.length || code === 'lost' || code === 'detached') arrived = result ? result.arrived : null;
      if (/^(crashed|discarded|outside)$/.test(code)) arrived = null;
    }
    const proof = known ? `${known.text} was answered with ${known.status}` : result?.requests.filter(each => each.status).map(each => `${pathOf(each.url)} was answered with ${each.status}`)[0];
    if (arrived === true) {
      receipts.end(receipt);
      if (/^(lost|detached)$/.test(code)) {
        await mine.settle(150, 1500);
        context.log.push(`the connection to the browser was lost for a moment right after "${receipt.label}" was pressed; that press had arrived${proof ? ` (${proof})` : ''} and was not repeated`);
        return 'done';
      }
      stop({ delivered: true, proof: `The press on "${receipt.label}" before that did arrive${proof ? ` (${proof})` : ''}.` });
    }
    if (arrived === null) {
      receipts.doubt(receipt);
      stop({ doubt: receipt });
    }
  }
  receipts.end(receipt);
  if (!GENTLE.test(code) || context.open.rescues > 5) stop({});
  const { script } = context.open;
  context.open.script = false;
  const untouched = !script && !mine.pressed() && !sending && !mine.keysSent();
  const repeatable = receipt || untouched || (FILLS.test(step.do) && !step.append && (step.do !== 'type' || step.on)) || /^(read|wait|expect|goto|tab|tabs|hover|scroll|if|first_of|handoff)$/.test(step.do);
  if (!repeatable) stop({ half: true });
  if (/^(crashed|discarded)$/.test(code)) {
    if (!fields.refill) stop({});
    context.log.push(`${why}; it was loaded again${fields.refill.length ? ` and the ${fields.refill.length} fields filled before were filled again` : ''}`);
    mine.notes.filled = [];
    if (fields.refill.length) await steps(fields.refill, { ...context, looping: true });
  } else {
    if (!untouched) await wait(250);
    context.log.push('the connection to the browser was lost for a moment and is back');
  }
  return 'again';
};

const contentOf = async (id, options) => {
  const read = () => page().handsOn(id, 'valueOf', id, options);
  let value = await read();
  const blank = title => ['', title].includes(String(value).replace(/\s+/g, ' ').trim());
  const { title } = (await page().handsOn(id, 'mayFill', id)) || {};
  if (title == null || !blank(title)) return value;
  await page().handsOn(id, 'scrollTo', id);
  for (let round = 0; round < 12 && blank(title); round++) {
    await wait(150);
    value = await read();
  }
  return value;
};
const pressSafely = (id, context, options) => reachSafely(() => page().press(id, options), context, id);
const reachSafely = async (work, context, id) => {
  let shut = false;
  let loading = false;
  const patience = awake() + 3000;
  for (let attempt = 0; ; attempt++) {
    try {
      const { moved, over } = (await work()) || {};
      if (over) {
        context.open.slipped = true;
        context.log.push(`${id} moved away while it was clicked and then left the page, so the click may have missed it: check that it did what you wanted`);
      }
      else if (moved) context.log.push(`the page moved while clicking: the first click landed on ${moved === 'empty space' ? moved : J(moved)}, then ${id} was clicked`);
      return;
    } catch (error) {
      if (!error.code && /drawn outside the window/.test(error.message)) {
        await page().force(id);
        context.log.push(`the page draws ${id} outside the window, so it was clicked by script`);
        return;
      }
      if (!error.code && /no visible area|ignores clicks/.test(error.message) && attempt < 2) {
        const host = await page().handsOn(id, 'hiddenHost', id).catch(() => null);
        if (host && (await bringUp(host))) continue;
      }
      const before = loading;
      const notice = !shut && /covered by/.test(error.message) && awake() > patience - 2200 ? await page().handsOn(id, 'noticeOver', id).catch(() => null) : null;
      loading = /covered by/.test(error.message) && (!!notice || !!(await page().hands('busyWith').catch(() => '')));
      if (notice?.close) {
        shut = true;
        await page().press(notice.close).then(() => context.log.push(`${error.message}; that message was closed`), () => {});
        continue;
      }
      if (error.code || !/covered by|scrolled|is disabled|ignores clicks|no visible area/.test(error.message) || awake() > (loading || before ? patience + 12_000 : patience)) {
        const why = /covered by/.test(error.message) ? await dev.whyCovered(page(), id) : '';
        throw error.fromPage ? new Surprise(error.message + (why ? `\n${why}` : '')) : error;
      }
      if (!shut && /covered by/.test(error.message) && (await page().handsOn(id, 'underList', id).catch(() => false))) {
        shut = true;
        await page().chord('Escape');
        context.log.push(`a list still open lay over ${id}, so it was closed with Escape`);
      }
      if (attempt > 1 && attempt % 2 === 0 && /covered by/.test(error.message)) await page().stepOff(attempt / 2 - 1);
      await wait(120);
      await interrupts(context);
    }
  }
};
const selectFrom = async (id, wanted, context) => {
  if (await page().handsOn(id, 'isNativeSelect', id)) {
    const start = await page().mutations();
    await page().choose(id, wanted);
    await page().hands('quietAfter', start, 150);
    return;
  }
  for (const each of [].concat(wanted)) {
    await stillness();
    const open = await page().handsOn(id, 'isOpen', id);
    await page().handsOn(id, 'markOptions', open, id);
    let start = await page().mutations();
    if (!open) await pressSafely(id, context);
    await page().hands('quietAfter', start);
    await page().handsOn(id, 'bless', id).catch(() => {});
    const typable = await page().handsOn(id, 'typable', id);
    let option = null;
    const search = async rounds => {
      for (let round = 0; round < rounds && !option; round++) {
        option = await page().handsOn(id, 'option', each, id, round < rounds - 1);
        if (option) break;
        if (round === 2) await page().learn();
        await wait(80);
      }
    };
    await search(typable ? 4 : 14);
    if (!option && !typable) {
      await stillness();
      await search(6);
    }
    if (!option && typable) {
      await page().type(String(each));
      await search(16);
    }
    if (!option && !(await page().handsOn(id, 'optionNames', id)).length) {
      await pressSafely(id, context);
      await search(12);
    }
    if (!option) throw new Surprise(`opened ${id} but no option "${each}" showed up. Options now: ${(await page().handsOn(id, 'optionNames', id)).join(' | ') || 'none'}`);
    if (option.many) throw new Surprise(`several options match "${each}":\n${option.many.join('\n')}`);
    if (option.twins > 1) context.log.push(`${option.twins} options read alike for "${each}", so the first was taken: check that it is the right one`);
    start = await page().mutations();
    for (let attempt = 0; ; attempt++) {
      try {
        await pressSafely(option.id, context);
        break;
      } catch (error) {
        if (attempt > 2 || !/gone from the page/.test(error.message)) throw error;
        option = null;
        await page().settle(80, 900);
        await search(14);
        if (!option?.id) throw error;
      }
    }
    await page().hands('quietAfter', start);
    await page().handsOn(id, 'bless', id).catch(() => {});
    const patience = Date.now() + 2500;
    let shows = await page().handsOn(id, 'showsChoice', id, each);
    while (shows === false && Date.now() < patience) {
      await wait(100);
      shows = await page().handsOn(id, 'showsChoice', id, each).catch(() => null);
    }
    if (shows === false) throw new Surprise(`picked "${each}" but ${id} does not show it`);
  }
};
const turnDial = async (id, text, context) => {
  const wanted = Number(String(text).replace(/[^\d.+-]/g, ''));
  let dial = await page().handsOn(id, 'dialOf', id);
  if (Number.isNaN(wanted) || dial.now == null) throw new Surprise(`${id} is a dial at ${dial.text || dial.now} (${dial.min} to ${dial.max}); give a number, or drag it`);
  await page().handsOn(id, 'focus', id, true);
  const tap = async (key, times = 1) => {
    const changes = await page().handsOn(id, 'changes');
    for (let count = 0; count < times; count++) await page().chord(key);
    await page().handsOn(id, 'quietAfter', changes, 200);
    const before = dial.now;
    dial = await page().handsOn(id, 'dialOf', id);
    return dial.now - before;
  };
  const pull = async () => {
    const reached = await page().slide(id, wanted);
    if (reached !== wanted) context.log.push(`slider ${id} stands at ${reached}, not ${wanted}: its steps or limits allow no closer`);
  };
  if ((dial.max != null && wanted > dial.max) || (dial.min != null && wanted < dial.min)) return pull();
  const steps = {};
  for (const key of ['ArrowRight', 'ArrowUp']) {
    const up = dial.now < dial.max;
    const moved = Math.abs(await tap(up ? key : key === 'ArrowRight' ? 'ArrowLeft' : 'ArrowDown'));
    if (moved) {
      Object.assign(steps, { size: moved, up: key, down: key === 'ArrowRight' ? 'ArrowLeft' : 'ArrowDown' });
      break;
    }
  }
  if (!steps.size || Math.abs(dial.now - wanted) / steps.size > 60) return pull();
  for (let round = 0; round < 12 && Math.abs(dial.now - wanted) > steps.size / 2; round++) {
    const [low, high] = [Math.abs(wanted - dial.min), Math.abs(dial.max - wanted)];
    const far = Math.abs(dial.now - wanted);
    if (round === 0 && Math.min(low, high) + steps.size * 5 < far && dial.min != null && dial.max != null) await tap(low < high ? 'Home' : 'End');
    const left = Math.round((wanted - dial.now) / steps.size);
    if (left) await tap(left > 0 ? steps.up : steps.down, Math.min(Math.abs(left), 300));
  }
  if (Math.abs(dial.now - wanted) > steps.size / 2) throw new Surprise(`${id} stopped at ${dial.text || dial.now}, not ${wanted} (${dial.min} to ${dial.max})`);
};
const setInto = async (id, text, context) => {
  const { problem, note: told, value } = await page().handsOn(id, 'setField', id, text);
  if (problem) throw new Surprise(problem);
  if (told) context.log.push(told);
  return value;
};
const enterCode = async id => {
  for (let attempt = 0; ; attempt++) {
    try {
      await page().press(id, { at: 'code' });
      break;
    } catch (error) {
      if (!/is covered by/.test(error.message)) throw error;
      if (attempt > 3) throw new Surprise(error.message);
      await page().stepOff(attempt);
      await wait(150);
    }
  }
  await wait(60);
};
const pasteOnce = async (id, text, sheet) => {
  const hand = (name, ...args) => (id ? page().handsOn(id, name, ...args) : page().hands(name, ...args));
  const value = async () => (id ? (await hand('typedOk', id, '').catch(() => ({}))).value : '');
  const [changes, before] = [await hand('changes'), await value()];
  for (const keyed of sheet ? [false, true] : [false]) {
    if (!(await hand('handOver', 'paste', text, keyed)).taken) return { taken: false };
    for (const end = awake() + 2000; awake() < end; ) if ((await hand('quietAfter', changes)) || (await value()) !== before) return { taken: true, changed: true };
  }
  return { taken: true, changed: false };
};
const UNSEEN = 'the page took the text but has shown no change for seconds. Look before you type it again: it may still come';
const readCode = async id => {
  await enterCode(id);
  await page().chord('Control+a');
  await wait(60);
  const { text } = await page().handsOn(id, 'handOver', 'copy');
  return text || (await page().handsOn(id, 'editorText', id));
};
const markCode = async (id, spotIn) => {
  const whole = (await readCode(id)).replace(/\r/g, '');
  const [from, to] = await spotIn(whole);
  const lines = whole.slice(0, from).split('\n');
  const tap = async (key, times) => {
    for (let count = 0; count < times; count++) await page().chord(key);
  };
  const copied = async () => (await page().handsOn(id, 'handOver', 'copy')).text?.replace(/\r/g, '') ?? '';
  await page().chord('Control+Home');
  await tap('ArrowDown', lines.length - 1);
  await tap('ArrowRight', lines.at(-1).length);
  let settled = !from;
  for (let round = 0; round < 4 && !settled; round++) {
    await page().chord('Control+Shift+Home');
    await wait(40);
    const off = from - (await copied()).length;
    await page().chord('ArrowRight');
    settled = !off;
    if (settled) break;
    await tap(off > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(Math.abs(off), 400));
  }
  if (to === from && !settled) throw new Surprise('the cursor could not be placed in the editor. Nothing was typed');
  if (to === from) return;
  await tap('Shift+ArrowRight', to - from);
  await wait(60);
  const text = await copied();
  if (text !== whole.slice(from, to)) throw new Surprise(`the editor selected ${J(text.slice(0, 80))} instead of ${J(whole.slice(from, to).slice(0, 80))}. Nothing was typed; type the whole text into ${id} instead`);
};
const bare = text => String(text ?? '').replace(/[^\p{L}\p{N}]+/gu, '');
const typeInEditor = async (id, kind, step, text, context) => {
  const squash = value => String(value ?? '').replace(/\s+/g, '');
  if (!step.here) {
    if (kind === 'code') await enterCode(id);
    else await page().handsOn(id, 'focus', id, !!step.append);
    if (kind === 'code') await page().chord(step.append ? 'Control+End' : 'Control+a');
    else if (step.append) await page().handsOn(id, 'caretToEnd', id);
  }
  await wait(80);
  if (text === '') return page().chord('Delete');
  const changes = await page().handsOn(id, 'changes');
  const shown = kind === 'code' ? await page().handsOn(id, 'editorText', id) : '';
  const stays = kind === 'code' && !step.here && !step.append ? shown.split('\n').map(bare).filter(line => line.length > 3 && !bare(text).includes(line)) : [];
  const modal = 'Control+A does not select everything in this editor (Vim keys?)';
  if (stays.length > 1) {
    const chosen = bare((await page().handsOn(id, 'handOver', 'copy')).text);
    if (chosen && !stays.some((line, index) => index && chosen.includes(line))) throw new Surprise(`${modal}, so typing would leave the old text in place. Nothing was typed. Empty it with the editor's own keys first, then type with append:true`);
  }
  const { taken, changed } = kind === 'rich' ? await pasteOnce(id, text, !squash(await page().handsOn(id, 'editorText', id))) : await page().handsOn(id, 'handOver', 'paste', text);
  if (!taken) await page().paste(text);
  await page().handsOn(id, 'quietAfter', changes);
  if (taken && changed === false && !squash(await page().handsOn(id, 'editorText', id))) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
  if (taken && kind === 'code') {
    const patience = Date.now() + 2000;
    let seen = 0;
    while (Date.now() < patience && (seen || squash(await page().handsOn(id, 'editorText', id)) === squash(shown))) {
      const stuck = await page().handsOn(id, 'pasteStuck', id, seen > 5);
      if (seen > 5 || (seen && !stuck)) break;
      if (stuck) seen++;
      await wait(100);
    }
    if (seen) await wait(300);
  }
  await page().handsOn(id, 'bless', id).catch(() => {});
  if (kind === 'code' && step.here) return;
  if (stays.length > 1) {
    const left = bare(await page().handsOn(id, 'editorText', id));
    if (stays.filter(line => left.includes(line)).length > stays.length / 2) throw Object.assign(new Surprise(`${modal}: the text went in, but the old text is still there beside it. Empty it with the editor's own keys, then type with append:true`), { delivered: true });
  }
  const now = kind === 'code' ? await readCode(id) : await page().handsOn(id, 'editorText', id);
  if (kind === 'code') await page().chord('Control+End');
  if (taken && !squash(now) && !(await fixedNote(id))) return void context.log.push(`the page took the text from ${id} and put it where its own cursor is`);
  if (!squash(now).includes(squash(text))) throw new Surprise(`${id} did not take the text${await fixedNote(id)}, it now holds: ${now.slice(0, 300)}`);
};
const cellByCell = async rows => {
  const spot = () => page().hands('cellSpot');
  const down = async start => {
    for (let round = 0; round < 6; round++) {
      if ((await spot()) !== start) return;
      await wait(40);
    }
    await page().chord('ArrowDown');
  };
  for (let column = 0; column < Math.max(...rows.map(row => row.length)); column++) {
    if (column) {
      for (let row = 0; row < rows.length; row++) await page().chord('ArrowUp');
      await page().chord('ArrowRight');
    }
    for (const row of rows) {
      const start = await spot();
      if (row[column]) {
        await page().type(row[column], async () => true);
        await page().chord('Enter');
        await down(start);
      } else await page().chord('ArrowDown');
    }
  }
};
const pasteBlock = async (held, text, context) => {
  if (!/[\t\n]/.test(text)) return false;
  const editor = await page().handsOn(held, 'editorOf', held);
  if (editor && (editor !== 'rich' || !text.includes('\t'))) return false;
  const { taken, changed } = await pasteOnce(held, text, editor === 'rich');
  if (!taken) return false;
  if (!changed) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
  context.log.push('pasted at the cursor');
  return true;
};
const typeInCell = async (cell, step, context) => {
  const text = String(step.text);
  const changes = await page().hands('changes');
  if (/[\t\n]/.test(text)) {
    const { taken, changed } = await pasteOnce(null, text, true);
    if (taken && !changed) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
    if (!taken) {
      await page().hands('looseCaret');
      await page().paste(text);
      const rows = text.replace(/\n+$/, '').split('\n').map(line => line.split('\t'));
      if (!(await page().hands('quietAfter', changes, 300)) && (await page().hands('cellSpot')) && rows.flat().length <= 300) {
        await cellByCell(rows);
        context.log.push('this sheet does not take a pasted block, so it was typed cell by cell');
      }
    }
  } else {
    const plainKeys = text.length <= 60 && /^[\x20-\x7e]+$/.test(text);
    const editing = async () => {
      for (const end = Date.now() + 400; Date.now() < end; await wait(20)) if ((await page().hands('holder')) || (await page().eachFrame('holder')).find(Boolean)) return true;
      return false;
    };
    if (text === '') await page().chord('Delete');
    else if (plainKeys) await page().type(text, async () => (await editing()) || true);
    else {
      await page().chord('x');
      if (!(await editing())) throw new Surprise(`the cell "${cell}" does not open for typing`);
      await page().chord('Backspace');
      await page().paste(text);
    }
    if (step.enter) await page().chord('Enter');
  }
  await page().hands('quietAfter', changes);
  const changed = (await page().hands('changes')) !== changes;
  if (!changed && context.left) throw new Surprise(`typing changed nothing; the selected cell is "${cell}"`);
  context.log.push(changed ? `typed into the selected cell, which held "${cell}"` : `typing changed nothing; the selected cell is "${cell}"`);
};
const pickDates = async (id, days, context, moment) => {
  const field = () => page().handsOn(id, 'dateField', id).catch(() => ({ value: '' }));
  if (!(await page().handsOn(id, 'calendarOpen', id))) await pressSafely(id, context);
  for (const day of days) {
    let last = '';
    for (let round = 0, idle = 0; ; round++) {
      const next = await page().handsOn(id, 'calendarStep', id, day, idle > 6);
      if (!next) {
        if (idle++ < 12) {
          await wait(60);
          continue;
        }
        return false;
      }
      if (next.closed) throw new Surprise(`${day} cannot be chosen in the calendar of ${id}`);
      if (next.day) {
        await page().press(next.day);
        await page().settle(60, 600);
        break;
      }
      if (round > 80 || (last === next.shown && idle++ > 8)) throw new Surprise(`the calendar of ${id} stays at ${next.shown}, so ${day} could not be reached`);
      if (last !== next.shown) {
        idle = 0;
        last = next.shown;
        await page().press(next.turn);
      }
      await wait(50);
    }
  }
  let left = '';
  if (moment?.hour && days.length === 1) {
    const parts = await page().handsOn(id, 'timeParts', id).catch(() => []);
    const half = parts.find(each => each.part === 'half');
    const wanted = { hour: half ? String(+moment.hour % 12 || 12) : moment.hour, minute: moment.minute };
    for (const { part, id: box } of parts) if (wanted[part]) await typeInto(box, { text: wanted[part] }, context);
    if (half && /p/i.test(half.shows) !== +moment.hour > 11) await page().press(half.id);
    if (parts.length) await page().chord(parts.some(each => each.sends) ? 'Tab' : 'Enter');
    else left = `. The time ${moment.hour}:${moment.minute} was not set: its calendar shows no field for it`;
  }
  const after = await field();
  context.log.push(`${id} takes no typing, so ${days.join(' and ')} was chosen in its calendar${after.value ? `; it now shows "${after.value}"` : ', and the field is still empty: it may want a confirmation'}${left}`);
  return true;
};
const typeParts = async (id, parts, moment, text, context) => {
  const half = parts.find(each => each.part === 'half');
  const values = { ...moment };
  if (half && moment.hour) {
    values.half = +moment.hour < 12 ? 'AM' : 'PM';
    values.hour = String(+moment.hour % 12 || 12).padStart(2, '0');
  }
  const lost = parts.filter(each => !values[each.part] && !/second/.test(each.part)).map(each => each.part);
  const given = parts.filter(each => values[each.part]);
  if (!given.length) throw new Surprise(`"${text}" has no ${lost.join(', ')} for ${id}`);
  for (const each of given) {
    await page().press(each.id);
    await page().handsOn(each.id, 'focus', each.id, true);
    await page().type(each.part === 'half' ? values.half[0] : values[each.part]);
    await wait(40);
  }
  await page().settle(60, 500);
  const shown = [];
  for (const each of given) {
    const now = await page().handsOn(each.id, 'partShown', each.id).catch(() => '');
    shown.push(now);
    const digits = Number(/\d+/.exec(now)?.[0]);
    if (each.part !== 'half' && each.part !== 'month' ? digits !== +values[each.part] : each.part === 'month' && !Number.isNaN(digits) && !/[\p{L}]/u.test(now) && digits !== +values.month) throw new Surprise(`${each.part} of ${id} shows "${now}" after typing "${values[each.part]}"`);
  }
  if (lost.length) context.log.push(`"${text}" gives no ${lost.join(', ')}; the rest of ${id} was filled`);
};
const typeByKeys = async (id, step, text, before, context) => {
  if (!step.here) {
    if (!step.append && before.face) await pressSafely(before.face, context);
    await page().handsOn(id, 'focus', id, true);
    await page().chord(step.append || !before.shows ? 'End' : 'Control+a');
  }
  const changes = await page().handsOn(id, 'changes');
  const [first, ...rest] = [...text];
  await page().type(first);
  await wait(60);
  const kept = await page().handsOn(id, 'typedOk', id, '');
  if (kept.gone || kept.value || !kept.focused || (before.face && (await page().handsOn(id, 'changes')) === changes)) {
    if (!kept.gone && kept.value) await page().chord('Backspace');
    return false;
  }
  for (const letter of rest) {
    if (letter === '\n' || letter === '\t') await page().chord(letter === '\n' ? 'Enter' : 'Tab');
    else await page().type(letter);
  }
  await page().handsOn(id, 'quietAfter', changes, 200);
  const after = await page().handsOn(id, 'catches', id).catch(() => null);
  const said = after && (after.called !== before.called ? after.called : after.shows);
  const line = `${id} takes keys one at a time and draws them itself${said ? `; it now reads "${said}"` : ''}`;
  if (!context.log.includes(line)) context.log.push(line);
  return true;
};
const typeInto = async (id, step, context) => {
  if (await page().handsOn(id, 'isNativeSelect', id)) return selectFrom(id, String(step.text), context);
  const { kind, secret } = await page().handsOn(id, 'inputKind', id);
  const text = String(step.text);
  if (secret || isCard(text)) hide(text);
  const moment = text && !step.append && kind !== 'set' ? await page().handsOn(id, 'momentIn', text) : null;
  if (moment) {
    const parts = await page().handsOn(id, 'dateParts', id);
    if (parts.length) return typeParts(id, parts, moment, text, context);
  }
  if (kind === 'dial') return turnDial(id, text, context);
  if (kind === 'set') return setInto(id, text, context);
  const face = text && !(await page().handsOn(id, 'editorOf', id) === 'code') && (await page().handsOn(id, 'catches', id).catch(() => null));
  if (face && (await typeByKeys(id, step, text, face, context))) return;
  const cells = step.append ? 0 : await page().handsOn(id, 'cellCount', id, text.length);
  if (cells) {
    for (const [position, letter] of [...text].entries()) {
      await page().handsOn(id, 'intoCell', id, cells, position);
      await page().type(letter);
      await wait(25);
    }
    const now = await page().handsOn(id, 'cellText', id, cells).catch(() => text);
    if (now !== text) throw new Surprise(`typed "${text}" one character per box from ${id} on, but the boxes hold "${now}"`);
    return;
  }
  const editor = await page().handsOn(id, 'editorOf', id);
  if (editor === 'code' || (editor === 'rich' && text.includes('\n'))) {
    if (editor === 'rich' && !step.append) await pressSafely(id, context);
    return typeInEditor(id, editor, step, text, context).catch(async error => {
      if (!(error instanceof Surprise) || step.append || error.delivered) throw error;
      await wait(400);
      return typeInEditor(id, editor, step, text, context);
    });
  }
  const field = text && !step.append ? await page().handsOn(id, 'dateField', id) : {};
  if (field.opens) {
    const days = await page().handsOn(id, 'datesIn', text);
    if (days && (await pickDates(id, days, context, moment))) return;
    if (days) throw new Surprise(`${id} is a button, and pressing it opened no calendar that could be read. It was pressed once`);
  }
  if (field.fixed) {
    const days = await page().handsOn(id, 'datesIn', text);
    if (days && (await pickDates(id, days, context, moment))) return;
    throw new Surprise(`${id} is read-only: nothing can be typed into it${days ? ', and clicking it opened no calendar that could be read' : '. Click it to see what it opens'}`);
  }
  const old = (await page().handsOn(id, 'typedOk', id, '')).value;
  await page().handsOn(id, 'markOptions', false);
  let now;
  for (let attempt = 0; attempt < (field.opens ? 1 : 3); attempt++) {
    const placed = step.here || (step.inPlace && !attempt) || (step.append && (await page().handsOn(id, 'caretToEnd', id)));
    if (!placed) {
      await pressSafely(id, context);
      await page().handsOn(id, 'bless', id).catch(() => {});
      await page().handsOn(id, 'focus', id, !!step.append);
      await wait(40);
      const next = await page().handsOn(id, 'heir', id).catch(() => '');
      if (next) {
        id = next;
        await page().handsOn(id, 'focus', id, !!step.append);
      }
    }
    if (placed) await wait(40);
    if (step.append && !placed) await page().chord('End');
    if (text === '') await page().chord('Delete');
    else if (attempt) await page().paste(text);
    else {
      const channel = await page().handsOn(id, 'isChannel', id).catch(() => false);
      if (channel && !step.append) await page().chord('Control+a');
      const start = await page().handsOn(id, 'changes');
      const passedOn = async state => channel && !state.value && state.focused && (await page().handsOn(id, 'changes')) !== start;
      await page().type(text, async first => {
        await wait(channel ? 60 : 0);
        const early = await page().handsOn(id, 'typedOk', id, first);
        return early.focused && (early.whole || (await passedOn(early)));
      });
      if (await passedOn(await page().handsOn(id, 'typedOk', id, text))) return;
    }
    now = await page().handsOn(id, 'typedOk', id, text, old);
    const spaced = !attempt && !step.append && text.length <= 60 && /\S\s+\S/.test(text) && now.value && now.value !== '(hidden)' && now.value !== text.replace(/\s+/g, ' ').trim();
    if ((now.whole && !spaced) || now.gone || step.append) break;
    await interrupts(context);
  }
  await page().handsOn(id, 'bless', id).catch(() => {});
  if (now.whole || now.gone) return;
  if (now.masked && !step.append) {
    await page().handsOn(id, 'focus', id);
    await page().chord('Control+a');
    await page().chord('Delete');
    throw new Surprise(`${id} was given "${text.slice(0, 60)}", but the field wants its parts typed one by one and made "${now.value}" of it. Choose the day in its calendar, or type each part on its own`);
  }
  if (!now.value) throw new Surprise(`${id} stayed empty after typing "${text.slice(0, 60)}"`);
  if (!(await page().handsOn(id, 'isText', id).catch(() => true))) {
    const options = await page().handsOn(id, 'optionNames', id).catch(() => []);
    throw new Surprise(`${id} is not a text field${options.length ? `, it opened a list: ${options.join(' | ')}. Use {"do":"select","on":"${id}","text":...}` : ''}`);
  }
  if (now.value === old) throw new Surprise(`${id} did not take "${text.slice(0, 60)}"${await fixedNote(id)}, it still shows "${old}"`);
  context.log.push(`${id} now shows "${now.value}"`);
};

const meet = async (id, context, kind = '') => {
  const { lesson } = task();
  if (!lesson || context.mute) return null;
  if (!id) return { before: await page().hands('stateKey').catch(() => ''), url: await page().url().catch(() => '') };
  return page().handsOn(id, 'recipe', id, Object.values(lesson.values), kind).catch(() => ({ on: null }));
};
const keep = (context, entry) => {
  const { lesson } = task();
  if (!lesson || context.mute || !entry) return;
  lesson.trail.push({ ...entry, own: !context.routine });
};
const sawUser = (into, { method, params }) => {
  const { trail } = into;
  const last = trail.at(-1);
  if (method === 'Network.requestWillBeSent') {
    if (last && last.kind !== 'page' && !/^(GET|HEAD|OPTIONS)$/.test(params.request.method) && !TRACKING.test(pathOf(params.request.url)) && params.request.url.startsWith(new URL(into.start).origin)) last.effect = 'saved';
    return;
  }
  const saw = JSON.parse(params.payload);
  if (saw.kind === 'page') {
    const caused = last && Date.now() - last.at < 8000 && /^(click|check|type|select)$/.test(last.kind);
    if (trail.length && !caused) trail.push({ kind: 'goto', to: saw.url, own: true, at: Date.now() });
    return;
  }
  if (saw.turn) {
    const index = trail.findIndex(each => each.number === saw.number);
    if (index < 0) return;
    const { number, turn, ...more } = saw;
    if (turn === 'check') Object.assign(trail[index], { kind: 'check', to: saw.to });
    else {
      const opener = trail.slice(0, index).findLastIndex(each => each.kind === 'click');
      Object.assign(trail[index], more, { kind: 'select' });
      if (opener >= 0) trail.splice(opener, 1);
    }
    return;
  }
  trail.push({ ...saw, ...(saw.secret ? { text: `\u0000${saw.label}` } : {}), own: true, at: Date.now() });
};
const keptText = (met, text) => (met.secret ? `\u0000${met.label}` : String(text));
const expected = async step => {
  const end = Date.now() + 6000;
  for (;;) {
    const now = placeOf(await page().url());
    const title = step.dialog ? await page().hands('dialogTitle') : '';
    const away = step.page && !samePlace(step.page, now);
    const other = step.dialog && !title.toLowerCase().startsWith(step.dialog.toLowerCase());
    if (!away && !other) return;
    const quiet = end - Date.now() < 4000 && (await page().run('document.readyState === "complete" && performance.now() - pageReader.lastMutation() > 1200'));
    if (quiet || Date.now() > end) throw new Surprise(away ? `the routine was on ${step.page} at this point, but this is ${now}` : `the routine had the dialog "${step.dialog}" open at this point, but ${title ? `"${title}" is open` : 'none is open'}`);
    await wait(80);
  }
};
const TABS_LIMIT = +process.env.CBB_TABS_LIMIT || 90_000;
const LOOKS = /^(read|js|wait|scroll|expect|hover)$/;
const pause = (context, error) => {
  const { step, rest = [], delivered, refused, trouble, doubt, fields } = error.where || {};
  const { watch, values, blanks } = context;
  const reload = /^(crashed|discarded|outside|restarted|off)$/.test(trouble);
  paused.set(here().tab, { step, rest, delivered: delivered || refused, given: { ...context.given, ...context.notes }, watch, values, blanks, doubt, trouble, mine: page(), doc: page()?.doc(), url: page()?.notes.last?.url, choices: error.choices, fields: reload ? fields : null });
};
const aside = async (entry, then, step, context, alone) => {
  let key = '';
  const limit = { over: false, secs: Math.min(step.secs || 60, 600), loading: true };
  const own = { ...context, touched: new Set(), log: [], closed: [], notes: {}, given: { ...context.given, ...context.notes }, open: {}, watch: context.watch.map(each => ({ ...each, used: 0 })), looping: false, job: null, left: 0, limit, mute: true };
  const list = then?.length ? then : null;
  const looksOnly = !list || list.every(each => LOOKS.test(each.do));
  const drop = async () => {
    const { tabId } = page();
    forgetTab(here().tab);
    await link.call('closeAgentTab', { tabId }).catch(() => {});
  };
  const timed = work => {
    if (list?.some(each => each.do === 'handoff')) return work;
    const bells = [];
    const late = new Promise((_, fail) => {
      const end = secs => {
        limit.over = true;
        fail(new Surprise(`not finished after ${secs} s`));
      };
      bells.push(setTimeout(end, limit.secs * 1000, limit.secs));
      if (!alone && looksOnly) bells.push(setTimeout(() => limit.loading && end(20), 20000));
    });
    return Promise.race([work, late]).finally(() => bells.forEach(clearTimeout));
  };
  const work = async url => {
    await travel(url);
    const title = oneLine(await page().run('document.title'));
    limit.loading = false;
    if (list) await steps(list, own);
    else own.notes.text = cutAt(unmarked(await page().hands('mainText')), 3000, 'give then:[{do:"read", on:…}] to read a part');
    return title;
  };
  const told = () => Object.entries(own.notes).map(([name, value]) => (Object.keys(own.notes).length > 1 ? `${name}: ` : '') + ([].concat(value).join(' | ') || '(empty)'));
  try {
    const url = address(entry.url);
    here().tab = key = await adopt(await newTab());
    const title = await timed(work(url));
    const lines = told();
    if (!step.keep) await drop();
    return `${title} (${entry.url}${step.keep ? ', open in ' + here().tab : ''}): ${lines.join(' · ') || 'done'}${own.log.length ? ' [' + own.log.join('; ') + ']' : ''}`;
  } catch (error) {
    if (!(error instanceof Surprise) && !error.where) {
      if (key && here().tab === key) await drop();
      if (error.code === 'busy' && looksOnly && !step.keep && !alone) return null;
      return `${entry.url}: failed, ${error.message}`;
    }
    const { step: at, trouble, doubt, fields, proof, half } = error.where || {};
    const last = page()?.notes.last || { url: entry.url };
    if (looksOnly && !step.keep && (limit.over || trouble === 'busy')) {
      await drop();
      if (!alone && (limit.loading || trouble === 'busy')) return null;
      return `${entry.url}: ${limit.over ? error.message : 'the page stopped reacting'}, so its tab was closed${told().length ? '. Read before that: ' + told().join(' · ') : ''}`;
    }
    pause(own, error);
    return `${entry.url}: stopped in ${here().tab} (left open; add tab:"${here().tab}" to go on there) at ${echo(at).slice(0, 100)}: ${error.message}${trouble ? '. ' + explain({ trouble, doubt, proof, fields, half, last }) : ''}`;
  }
};

const onPaper = async (step, context) => {
  const spot = step.at;
  if (!/^(click|type)$/.test(step.do) || (!spot && (step.do === 'click' || step.on))) throw new Surprise('this is a PDF, where controls have no names: use click and type with at:[across, down] in pixels of the screenshot (look {see:true}) instead of on');
  if (spot && (spot.length !== 2 || spot.every(value => value <= 1))) throw new Surprise('in a PDF, at is [across, down] in pixels of the screenshot');
  context.touched.add('pdf');
  const start = await watchTraffic();
  if (spot) await page().pressSpot(spot[0], spot[1], { button: step.button, count: step.double ? 2 : 1 });
  if (step.do === 'type') {
    if (!step.append && spot) await page().chord('Control+a');
    if (step.text === '') await page().chord('Delete');
    else await page().paste(String(step.text));
    if (step.enter) await page().chord('Enter');
    return;
  }
  await aftermath(start);
};
const DOUBLE_CLICK = 520;
let drawnAt = {};
const readTarget = step => {
  const parts = ['which', 'near', 'in', 'is', 'role'].filter(part => step[part] != null);
  return step.on && !isId(step.on) && parts.length ? { ...targetOf(step.on), ...Object.fromEntries(parts.map(part => [part, step[part]])) } : step.on;
};
const CHANGES = /^(click|type|select|check|press|drag|upload)$/;
const beforeReads = async (step, later) => {
  if (!CHANGES.test(step.do)) return null;
  const reads = [];
  for (const next of later) {
    if (next.do !== 'read' || !next.on || reads.length > 3) break;
    reads.push(next);
  }
  const texts = new Map();
  for (const next of reads) {
    const on = readTarget(next);
    const found = /\{\{/.test(J(on)) ? null : await pickAnywhere(wantedFor('read', on)).catch(() => null);
    const text = found?.n === 1 && found.id ? await page().handsOn(found.id, 'valueOf', found.id, { links: !!next.links, max: next.max }).catch(() => undefined) : undefined;
    if (text !== undefined) texts.set(J(targetOf(on)), text);
  }
  return texts.size ? { texts, kind: step.do, at: awake(), cursor: await page().cursor() } : null;
};
const answersLate = async (differs, { at, cursor }, room = 1300) => {
  for (const end = Math.max(at + room, awake() + 600); awake() < end; await wait(80)) {
    halted();
    if (!(await differs().catch(() => true))) continue;
    for (const limit = awake() + 3000; awake() < limit && (await loading(cursor)); ) await wait(50);
    await page().settle(60, 900).catch(() => {});
    return true;
  }
  return false;
};
const wantedFor = (kind, on) => {
  if (on && /^(type|select|drag)$/.test(kind)) {
    const target = targetOf(on);
    if (kind === 'drag') return { ...target, grab: true };
    return isId(on) ? { ...target, field: true } : { ...target, field: true, fit: kind };
  }
  if (kind === 'read' && !isId(on)) return { ...targetOf(on), reads: true };
  if (kind === 'check' && !isId(on)) return { ...targetOf(on), fit: 'check' };
  return on;
};
const one = async (step, context) => {
  const kind = step.do;
  const asked0 = kind === 'read' ? readTarget(step) : null;
  const allChosen = here().allChosen;
  if (!/^(read|wait|expect|js)$/.test(kind)) here().allChosen = kind === 'press' && /^(control|ctrl|cmd|command|meta)\+a$/i.test(String(step.key).trim()) ? 'all' : '';
  if (kind === 'read' && !step.on && step.in) {
    const under = typeof step.in === 'string' && !isId(step.in) && !PLACES.test(step.in) && (await pickAnywhere({ role: 'heading', text: step.in }).catch(() => null))?.n;
    step = { ...step, on: under ? { role: 'heading', text: step.in, which: 'first' } : step.in, in: undefined };
  }
  if (kind === 'read' && (await page().isPaper())) {
    const paper = await page().paper();
    const sheet = +(await page().run('/page=(\\d+)/.exec(location.hash)?.[1] || 0'));
    if (paper && sheet && paper.pages[sheet - 1]) return note(context, step.as || `PDF page ${sheet}`, cutAt(theirs(unmarked(paper.pages[sheet - 1].trim())), step.max || 8000, 'set max'));
    if (paper) return note(context, step.as || 'PDF', paperText({ ...paper, pages: paper.pages.map(each => theirs(unmarked(each))) }, step.max || 8000));
  }
  if (kind === 'read' && (step.links || step.max) && !step.on) step = { ...step, on: 'main' };
  await popupOver(context);
  if (page() && !/^(goto|tab|tabs|back|wait|handoff|learn|repeat)$/.test(kind)) await page().ready(3000);
  if (step.page || step.dialog) await expected(step);
  if (kind === 'read' && /^(body|html|:root)$/.test(step.on?.css) && Object.keys(step.on).length === 1 && !(await pickAnywhere(step.on).catch(() => null))?.id) return note(context, step.as || 'body', cutAt(unmarked(await page().hands('pageText')), step.max || 6000, 'set max, or read a part of it with on'));
  if (kind === 'read' && /^(body|html|page|document)$/.test(step.on)) step = { ...step, on: { role: 'body' } };
  if (/^(read|scroll)$/.test(kind) && /^(main|nav|header|footer|aside|dialog|form|table|grid|treegrid|toolbar|menu|listbox)$/.test(step.on)) step = { ...step, on: { role: step.on } };
  const parts = ['which', 'near', 'in', 'is', 'role'].filter(part => step[part] != null && !(kind === 'mark' && part === 'which'));
  if (step.on && kind !== 'form' && !isId(step.on) && parts.length) step = { ...step, on: { ...targetOf(step.on), ...Object.fromEntries(parts.map(part => [part, step[part]])) } };
  const extra = dev.steps[kind] || more.steps[kind];
  if (extra) {
    const answer = await extra(page(), step, context);
    return answer == null ? undefined : note(context, step.as || (kind in context.notes ? `${kind} ${context.count.done + 1}` : kind), typeof answer === 'string' ? unmarked(answer) : answer);
  }
  if (logic[kind]) {
    await interrupts(context);
    return logic[kind](step, context);
  }
  await interrupts(context);
  if (/^(click|type|select|check|hover|drag|upload)$/.test(kind) && (await page().isPaper())) return onPaper(step.on?.point ? { ...step, on: undefined, at: step.on.point } : step, context);
  if (kind === 'drag' && !step.on && Array.isArray(step.from)) {
    const drop = !step.by && !step.onto && [step.to, step.at].find(Array.isArray);
    step = { ...step, on: { point: step.from }, from: undefined, ...(drop && { by: [drop[0] - step.from[0], drop[1] - step.from[1]], to: undefined, at: undefined }) };
  }
  const { point } = step.on || {};
  if (point) {
    const spot = await page().hands('atPoint', step.on.point);
    if (!spot) throw new Surprise(`${J(step.on.point)} is outside the window`);
    step = { ...step, on: spot.id, at: spot.at };
  }
  const asked = kind === 'click' && !isId(step.on) && targetOf(step.on)?.text;
  if (kind === 'click' && isId(step.on) && context.closed.includes((known.get(step.on)?.name || '-').toLowerCase()) && (await page().handsOn(step.on, 'dead', [step.on])).length) return void context.log.push(`skipped: ${step.on} was closed on the way`);
  if (asked && context.closed.some(name => name.includes(asked.toLowerCase()))) step = { ...step, maybe: true, secs: step.secs ?? 2 };
  if (kind === 'js') {
    const apart = await page().hands('guarded').catch(() => false);
    const evaluate = (expression, more) => page().script({ expression, awaitPromise: true, returnByValue: true, userGesture: true, ...more }, apart);
    const start = await watchTraffic();
    const scripted = await page().mutations();
    context.open.script = true;
    let answer = await evaluate(step.code, { replMode: true, returnByValue: false });
    if (/Illegal return/.test(answer.exceptionDetails?.exception?.description || '')) answer = await evaluate(`(async () => { ${step.code} })()`);
    if (answer.result?.type === 'function') answer = await page().cdp('Runtime.callFunctionOn', { objectId: answer.result.objectId, functionDeclaration: 'function() { return this(); }', awaitPromise: true, returnByValue: true, userGesture: true }, undefined, { limit: 20_000 });
    if (answer.result?.subtype === 'promise' && answer.result.objectId) answer = await page().cdp('Runtime.awaitPromise', { promiseObjectId: answer.result.objectId, returnByValue: true }, undefined, { limit: 20_000 });
    else if (answer.result?.objectId) answer = await page().cdp('Runtime.callFunctionOn', { objectId: answer.result.objectId, functionDeclaration: 'function() { return this; }', returnByValue: true }, undefined, { limit: 20_000 });
    context.open.script = false;
    if (answer.exceptionDetails) throw new Surprise('the script failed: ' + (answer.exceptionDetails.exception?.description || answer.exceptionDetails.text).split('\n')[0]);
    if (/download|click\(/.test(step.code)) await wait(250);
    await page().settle(60, 900);
    const after = await aftermath(start);
    if (scripted !== (await page().mutations().catch(() => -1))) keep(context, { kind: 'end' });
    context.log.push('ran a script in the page', ...(await landed(after.downloads)));
    return note(context, step.as || ('script' in context.notes && !context.looping ? `script ${context.count.done + 1}` : 'script'), unmarked(clipped(answer.result.value, step.max)));
  }
  if (kind === 'read' && !step.on) {
    await page().settle(60, 600);
    return note(context, step.as || 'step ' + (context.count.done + 1), cutAt((await page().readPage()).text, step.max || 2500, 'set max, or read a part of it with on'));
  }
  if (kind === 'type' && !step.on) {
    const holding = async (what, ...rest) => (await page().hands(what, ...rest)) || (await page().eachFrame(what, ...rest)).find(Boolean);
    let held = await holding('holder');
    const cell = !held && (await holding('gridCell', !!page().notes.celled && page().notes.celled === (await page().run('performance.timeOrigin'))));
    if (cell) return typeInCell(cell, step, context);
    if (!held) {
      await page().learn();
      held = await holding('holder');
    }
    if (!held && page().notes.drew && page().notes.drew === (await page().run('performance.timeOrigin'))) {
      const changes = await page().hands('changes');
      for (const letter of String(step.text)) await page().chord(letter === '\n' ? 'Enter' : letter === '\t' ? 'Tab' : letter);
      if (step.enter) await page().chord('Enter');
      await page().hands('quietAfter', changes);
      return void context.log.push('no field had the cursor, so the keys went to the page, for its drawing');
    }
    if (!held) throw new Surprise('no field has the cursor, so say which one in "on"');
    if (!step.append && (await pasteBlock(held, String(step.text), context))) return;
    const chosen = allChosen || (await page().handsOn(held, 'chosen', held).catch(() => ''));
    const editor = await page().handsOn(held, 'editorOf', held);
    const here = step.append == null && (chosen ? editor === 'code' : page().notes.caret === 'placed' || (page().notes.caret === 'kept' && editor === 'rich'));
    step = { ...step, on: held, append: step.append ?? (here || chosen !== 'all'), here, inPlace: step.append == null && !!chosen };
  }
  const wanted = wantedFor(kind, step.on);
  let id;
  try {
    id = await resolve(wanted, context, { ...step, idle: kind === 'read' });
  } catch (error) {
    const target = targetOf(step.on);
    if (kind !== 'read' || !error.choices?.length) throw error;
    const parts = [];
    const share = Math.max(1500, Math.round((step.max || 6000) / (target.css || target.role ? 1 : error.choices.length)));
    for (const each of error.choices) {
      const text = await contentOf(each, { links: !!step.links, max: share });
      if (!text.trim() || parts.some(part => part.text.includes(text.trim()))) continue;
      parts.push({ text, line: `${known.get(each)?.name || each}:\n${text}` });
    }
    if (target.text != null) context.log.push(`${error.message.split('. ')[0]}; all of them were read`);
    return note(context, step.as || (target.text == null && (target.role || target.css)) || say(target), parts.map(part => part.line).join('\n\n'));
  }
  if (id && kind === 'click' && step.double && !isId(step.on) && targetOf(step.on).text && !targetOf(step.on).role && (await page().handsOn(id, 'tick', id).catch(() => null))) id = (await resolve({ ...targetOf(step.on), place: true }, context, { maybe: true })) || id;
  const drawn = id && (await page().handsOn(id, 'isDrawn', id, step.at).catch(() => false));
  if (drawn) context.touched.add(id);
  if (drawn && kind === 'click') page().notes.drew = await page().run('performance.timeOrigin');
  if (id && kind === 'click') page().notes.celled = step.at || (await page().handsOn(id, 'inGrid', id).catch(() => false)) ? await page().run('performance.timeOrigin') : 0;
  if (id && /^(type|select|check)$/.test(kind)) {
    await page().handsOn(id, 'holdRow', id).catch(() => {});
    context.rowOf = id;
  }
  if (drawn && kind === 'click') {
    const rest = drawnAt.id === id ? drawnAt.time + DOUBLE_CLICK - Date.now() : 0;
    if (rest > 0) await wait(rest);
  }
  if (!id) {
    context.log.push(`skipped: no ${say(targetOf(step.on))}`);
    return;
  }
  if (kind === 'read') {
    try {
      const stale = page().notes.stale?.texts.get(J(targetOf(asked0)));
      const read = async () => ((await page().handsOn(id, 'editorOf', id)) === 'code' ? unmarked((await readCode(id)).slice(0, step.max || 8000)) : contentOf(id, { links: !!step.links, max: step.max }));
      if (stale !== undefined) await spinnerGone();
      let text = await read();
      if (stale !== undefined && text === stale) {
        if (await answersLate(async () => (await read()) !== stale, page().notes.stale)) text = await read();
        if (text === stale) context.log.push(`${step.as || say(targetOf(step.on))} reads the same as before the ${page().notes.stale.kind}`);
      }
      const inner = /^e/.test(id) && (await page().handsOn(id, 'isFrame', id));
      if (inner) {
        await page().learn();
        const parts = (await page().eachOf(await page().framesUnder(id), 'frameText', step.max || 6000, !!step.links, true)).map(unmarked).filter(Boolean);
        if (parts.length) text = parts.join('\n');
      } else if (/^e/.test(id) && (await page().handsOn(id, 'holdsFrames', id))) {
        await page().learn();
        text = [text, ...(await page().eachFrame('frameText', step.max || 6000, !!step.links)).map(unmarked)].filter(Boolean).join('\n');
      }
      return note(context, step.as || say(targetOf(step.on)), text);
    } catch (error) {
      if (!isId(step.on) && !step.moved && /on an earlier one|gone from the page/.test(error.message)) {
        await page().loaded();
        return one({ ...step, moved: true }, context);
      }
      if (!step.maybe || !/gone from the page/.test(error.message)) throw error;
      return void context.log.push(`skipped: ${error.message}`);
    }
  }
  const met = await meet(id, context, kind);
  if (kind === 'upload') {
    const files = [].concat(step.files);
    const lost = files.filter(file => !fs.existsSync(file));
    if (lost.length) throw new Surprise('no such file: ' + lost.join(', '));
    try {
      await page().upload(id, files);
    } catch (error) {
      throw error.fromPage ? new Surprise(error.message) : error;
    }
    keep(context, met && { ...met, kind: 'upload' });
    return page().settle(60, 900);
  }
  if (kind === 'hover' || kind === 'drag') {
    let made = false;
    const mutations = await page().handsOn(id, 'changes');
    const stood = kind === 'drag' && !drawn ? await page().handsOn(id, 'standing', id).catch(() => '') : '';
    if (kind === 'hover') await reachSafely(() => page().hover(id, step.at), context, id);
    else {
      if (!step.by && !step.onto) throw new Surprise('a drag needs "onto" (where to drop it) or "by" (how far, in pixels)');
      const onto = step.by ? null : await resolve(typeof step.onto === 'string' && !isId(step.onto) ? { text: step.onto, place: true, beside: id } : isId(step.onto) ? step.onto : { ...step.onto, place: !step.onto.role, beside: id }, context, { asleep: true });
      made = !!onto && (await page().handsOn(onto, 'isDrawn', onto).catch(() => false));
      const grip = step.from || (step.by ? step.at : undefined);
      const weigh = () => (onto ? page().handsOn(onto, 'weight', onto).catch(() => '') : '');
      const heavy = await weigh();
      await reachSafely(() => page().pointOf(id, grip), context, id);
      await page().drag(id, { from: grip, path: step.by && (Array.isArray(step.by[0]) ? step.by : [step.by]), aim: onto && (await page().dropAim(id, onto, step.at)) });
      await page().handsOn(id, 'quietAfter', mutations).catch(() => {});
      const same = async () => stood === (await page().handsOn(id, 'standing', id).catch(() => null)) && heavy === (await weigh());
      const board = made && !!stood && !/^0\|/.test(heavy);
      let back = !drawn && (!made || board) && !!stood && (await same());
      for (let round = 0; back && round < 6; round++) {
        await wait(110);
        back = await same();
      }
      if (back && board) context.log.push(`dragged ${id} onto ${onto}, but nothing was added or moved there`);
      else if (back) {
        if (context.left) throw Object.assign(new Surprise(`dragged ${id}, but the page put it back: nothing moved`), { delivered: true });
        context.log.push(`dragged ${id}, but the page put it back: nothing moved`);
      }
    }
    const onto = kind === 'drag' && !step.by && !drawn && (isId(step.onto) ? known.get(step.onto)?.name : targetOf(step.onto)?.text);
    keep(context, kind === 'drag' && !onto ? { kind: 'end' } : drawn || step.at ? { kind: 'end' } : met && { ...met, kind, onto });
    return kind === 'drag' ? undefined : page().handsOn(id, 'quietAfter', mutations).catch(() => {});
  }
  if (kind === 'check') {
    const state = await page().handsOn(id, 'tick', id);
    if (state && state.on === (step.to !== false)) return keep(context, met && { ...met, kind: 'check', to: state.on });
  }
  const bad = new Set(context.left ? await page().hands('problems') : []);
  bad.fields = context.left ? await page().hands('fieldCounts').catch(() => null) : null;
  if (kind === 'select') {
    const chosen = extra => [].concat(step.text).forEach(text => keep(context, met && { ...met, kind: 'select', text: keptText(met, text), ...extra }));
    try {
      await selectFrom(id, step.text, context);
      chosen();
    } catch (error) {
      if (step.maybe && /^opened \S+ but no option|^no option /.test(error.message)) {
        if (await page().handsOn(id, 'isOpen', id).catch(() => false)) await page().chord('Escape');
        return void context.log.push(`skipped: ${error.message}`);
      }
      if (!/does not show it$/.test(error.message)) throw error;
      chosen({ unseen: true });
      if (!step.unseen) throw error;
    }
    return context.left ? newProblems(bad, context) : undefined;
  }
  if (kind === 'type') {
    if (await page().handsOn(id, 'isDrawn', id).catch(() => false)) {
      await one({ do: 'click', on: id, ...(step.at ? { at: step.at } : {}) }, context);
      return one({ do: 'type', text: step.text, ...(step.enter ? { enter: true } : {}) }, context);
    }
    const start = step.enter ? await watchTraffic() : null;
    if (!step.append && (await page().handsOn(id, 'bareCell', id).catch(() => false))) {
      await pressSafely(id, context);
      await wait(60);
      const cell = await page().handsOn(id, 'gridCell', true).catch(() => null);
      if (cell) return typeInCell(cell, step, context);
      const held = String(step.text).includes('\t') && (await page().hands('holder'));
      if (held && (await pasteBlock(held, String(step.text), context))) return;
    }
    await typeInto(id, step, context);
    const kept = !step.enter && String(step.text).trim() && (await page().handsOn(id, 'typedOk', id, '').catch(() => null));
    page().notes.typed = kept?.value ? { id, text: String(step.text) } : null;
    if (kept?.value && kept.value !== '(hidden)' && /\d{4}/.test(step.text)) page().notes.days.set(id, String(step.text));
    else page().notes.days.delete(id);
    keep(context, met && { ...met, kind: 'type', text: keptText(met, step.text), enter: step.enter, append: step.append });
    if (!step.enter) return;
    const ready = await page().handsOn(id, 'typedOk', id, '');
    if (!ready.gone && !ready.focused) await page().handsOn(id, 'focus', id, true);
    await stake(context, nameOf(id, step.on) + ' + Enter', 'key:Enter', step.again);
    await page().chord('Enter');
    gone(context);
    let after = await aftermath(start);
    const quiet = () => !after.moved && !after.sent.length && !after.windows.length && !after.downloads.length;
    if (context.left && quiet() && String(step.text).trim() && (await page().handsOn(id, 'stillHolds', String(step.text)).catch(() => false))) {
      for (const end = awake() + 700; awake() < end; await wait(40)) if ((await loading(start.cursor)) || (await page().url().catch(() => '')) !== start.url) break;
      after = await aftermath(start);
    }
    recordSent(context, after.sent);
    answered(context, after.sent);
    closeReceipt(context);
    if (/^e/.test(id) && !after.moved && !after.changed && !after.sent.length && !after.downloads.length && !after.windows.length) context.log.push(`the page did not react to typing in ${id} and pressing Enter, so it may not have kept the value`);
    return context.left ? newProblems(bad, context) : undefined;
  }
  try {
    await act(kind, id, step, context, bad, met).catch(async error => {
      if (point && !error.delivered && /gone from the page/.test(error.message)) {
        const now = await page().hands('atPoint', point);
        if (now) return act(kind, now.id, { ...step, on: now.id, at: now.at }, context, bad, null);
      }
      if (error.delivered || !step.on || isId(step.on) || !/is covered by|gone from the page|was reused for|is now in |has no visible area/.test(error.message)) throw error;
      await stillness();
      const now = await resolve(step.on, context, { ...step, maybe: true });
      if (!now || (now === id && /is covered by|has no visible area/.test(error.message))) throw error;
      return act(kind, now, step, context, bad, now === id ? met : await meet(now, context, kind));
    });
  } catch (error) {
    if (step.maybe && /landed but nothing on the page changed/.test(error.message)) return;
    if (!step.maybe || error.delivered || !/has no visible area|is gone from the page|is covered by|ignores clicks/.test(error.message)) throw error;
    context.log.push(`skipped: ${error.message}`);
  }
};

const paperwork = async context => {
  const asked = await page().hands('printsAsked').catch(() => false);
  if (asked || context.count?.paper) context.log.push(await savePrint());
};
const savePrint = async () => {
  try {
    const title = (await page().run('document.title')).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'page';
    const file = `${fs.mkdtempSync(os.tmpdir() + '/print-')}/${title}.pdf`;
    fs.writeFileSync(file, Buffer.from(await page().toPdf(), 'base64'));
    await page().hands('printsAsked').catch(() => {});
    return `the page asked to print; instead of the print dialog, which would block the tab, it was saved as ${file}`;
  } catch (error) {
    return `the page asked to print; the print dialog was not opened, because it would block the tab, and saving it as PDF failed (${error.message})`;
  }
};
const FULL = /full.?screen|vollbild|plein.?écran|pantalla completa|schermo intero|volledig scherm/i;
const act = async (kind, id, step, context, bad, met) => {
  const wanted = kind === 'click' && context.next?.do === 'expect' && context.next.see ? context.next.see : null;
  const missing = wanted && !wanted.gone && !(await page().hands('sees', wanted).catch(() => true)) ? wanted : null;
  const asking = /^f\d+e/.test(id) ? await page().botCheck().catch(() => null) : null;
  const start = await watchTraffic(id);
  const born = await page().handsOn(id, 'born', id).catch(() => 0);
  const inDrawing = step.at && context.touched.has(id);
  const started = Date.now();
  const listed = link.call('getUserTabs', {});
  listed.catch(() => {});
  const state = await page().handsOn(id, 'tick', id);
  page().notes.caret = kind === 'click' && (step.at || step.double) ? 'placed' : kind === 'click' && !(await page().handsOn(id, 'isWriting', id).catch(() => true)) ? 'kept' : '';
  const text = kind === 'click' && (await page().handsOn(id, 'isText', id).catch(() => false));
  const printed = kind === 'click' && (await page().handsOn(id, 'mayPrint', id).catch(() => false)) ? await page().holdPrint().catch(() => null) : null;
  const opener = page().notes.opener;
  const choice = kind === 'click' && opener && opener !== id && opener.split('e')[0] === id.split('e')[0] ? await page().handsOn(id, 'choiceIn', id, opener).catch(() => null) : null;
  page().notes.opener = kind === 'click' ? id : null;
  await stake(context, nameOf(id, step.on), step.button === 'right' ? 'contextmenu' : 'click', step.again);
  context.open.slipped = false;
  if (kind === 'click' && step.button === 'right' && !step.at) await page().handsOn(id, 'center', id).catch(() => {});
  if (kind === 'click') await page().handsOn(id, 'opening', id).catch(() => {});
  try {
    if (step.force) {
      await page().force(id);
      context.log.push('clicked by script (force), not with the mouse');
    } else await pressSafely(id, context, { at: step.at, text: typeof targetOf(step.on)?.text === 'string' ? targetOf(step.on).text : null, button: /^(right|middle)$/.test(step.button) ? step.button : 'left', count: step.double ? 2 : 1 });
    if (context.touched.has(id)) drawnAt = { id, time: Date.now() };
  } catch (error) {
    if (/blocks it until answered/.test(error.message)) error.delivered = true;
    throw error;
  }
  gone(context);
  if (asking?.box && state) {
    const verdict = await checkSettled(20, true);
    await page().loaded().catch(() => {});
    if (!verdict || verdict.passed) {
      context.log.push(`${asking.kind} check passed${asking.gate ? ', the page opened' : ''}`);
      return;
    }
    throw Object.assign(new Surprise(verdict.puzzle ? `${asking.kind} answered the tick with a picture puzzle. That one is for the user: tell them` : verdict.again ? `${asking.kind} took the tick, did not accept it and asks again. Do not keep trying: tell the user` : verdict.box ? `the ${asking.kind} box shows no reaction to the click` : `the ${asking.kind} box was ticked, but it has not answered after 20s`), { delivered: true });
  }
  let after;
  try {
    after = await aftermath(start);
    if (await popupOver(context)) return;
  } catch (error) {
    if (await popupOver(context)) return;
    throw error;
  }
  if (kind === 'click' && !after.downloads.length && !after.moved && (await page().handsOn(id, 'fetches', id).catch(() => false))) {
    for (const end = Date.now() + 2500; !after.downloads.length && Date.now() < end; await wait(100)) after.downloads = downloadsIn(await page().events(start.cursor));
  }
  if ((await page().handsOn(id, 'born', id).catch(() => -1)) !== born) after.changed = true;
  await page().handsOn(id, 'bless', id).catch(() => {});
  if (kind === 'click' && !after.moved && !after.changed && start.shown !== -1) after.changed = (await page().handsOn(id, 'shownCount').catch(() => start.shown)) !== start.shown;
  if (!after.moved && !after.changed) after.changed = (await page().handsOn(id, 'activity', id).catch(() => start.activity)) !== start.activity;
  if (kind === 'click' && !after.moved && !after.changed) after.changed = await page().handsOn(id, 'tookCursor', id).catch(() => false);
  if (kind === 'click' && !after.moved && !after.windows.length) {
    const due = () => page().handsOn(id, 'popupDue', id).catch(() => false);
    for (let round = 0; round < 12 && (await due()); round++) await wait(50);
  }
  if (kind === 'click' && !text && !after.moved && !after.changed && !after.windows.length && !after.downloads.length && !after.sent.length) Object.assign(after, await lateEffect(start));
  const paper = printed ? await printed().catch(() => 0) : 0;
  if (paper === 2) context.count.paper = true;
  if (paper === 1) {
    after.changed = true;
    await page().hands('printsAsked').catch(() => {});
    context.log.push(await savePrint());
  }
  recordSent(context, after.sent);
  answered(context, after.sent);
  closeReceipt(context);
  for (const line of await landed(after.downloads)) if (!context.log.includes(line)) context.log.push(line);
  const turned = state && !after.moved ? await page().handsOn(id, 'tick', id).catch(() => null) : null;
  const effect = after.sent.some(each => each.status < 400) || after.downloads.length ? 'saved' : turned && turned.on !== state.on ? 'set' : after.moved || after.changed || after.windows.length ? 'shown' : 'none';
  const { lesson } = task();
  const opened = met?.on?.text && !context.mute && lesson?.trail.at(-1);
  if (opened?.kind === 'click' && opened.lead && !opened.door && opened.effect !== 'saved' && opened.url === met.url && (opened.lead !== met.lead || opened.label !== met.label)) {
    const picked = await page().hands('nowShows', opened.lead, opened.role, opened.label, met.on.text, met.label).catch(() => '');
    if (picked) {
      lesson.trail.pop();
      Object.assign(met, { ...opened, on: { label: opened.lead, role: opened.role }, label: opened.lead, item: true, picked });
    }
  }
  const record = () => met?.picked ? keep(context, { ...met, kind: 'select', text: keptText(met, met.picked), effect }) : keep(context, inDrawing ? { kind: 'end' } : met && { ...met, ...(turned && !state.once && turned.on !== state.on ? { kind: 'check', to: turned.on } : { kind: 'click' }), effect, double: step.double, button: /^(right|middle)$/.test(step.button) ? step.button : undefined });
  if (kind === 'click' && state?.on && turned && !turned.on) context.log.push(`${say(targetOf(step.on))} was on already, so this click switched it off`);
  if (after.windows.length) {
    const key = await followPopup(after.windows, listed, started);
    if (key) {
      context.log.push(`a new tab opened, now on ${key}`);
      record();
      return;
    }
  }
  if (choice && !after.moved) {
    let lost = true;
    for (const end = Date.now() + 700; lost && Date.now() < end; await wait(100)) lost = await page().handsOn(id, 'choiceLost', id, opener, choice.shown).catch(() => false);
    if (lost) context.log.push(`"${choice.picked}" was clicked and its list closed, but ${opener} still shows "${choice.shown}": the page did not take the choice`);
  }
  const failed = after.sent.find(each => each.status >= 400 && !each.own);
  if (failed && context.left) await page().settle(250, 900).catch(() => {});
  if (failed && context.left) throw Object.assign(new Surprise(`the server answered ${failed.status} to ${failed.text}`), { delivered: true });
  if (context.open.slipped && context.next && !QUIET.test(context.next.do) && !after.moved && !after.sent.length) throw Object.assign(new Surprise(`the click on ${say(targetOf(step.on))} may have missed, and the next step would change something. Check on the screen whether it did its work`), { delivered: true });
  if (state && !state.once && !after.moved) {
    const now = await page().handsOn(id, 'tick', id).catch(() => null);
    if (now && now.on === state.on && !(after.changed && state.opens)) throw Object.assign(new Surprise(`the click reached ${say(targetOf(step.on))} but it stayed ${state.on ? 'on' : 'off'}`), { delivered: true });
  } else if (!text && !context.touched.has(id) && !after.changed && !after.sent.length && !after.downloads.length) {
    if (FULL.test(known.get(id)?.name || targetOf(step.on)?.text || '')) return void context.log.push('fullscreen did not start: the browser allows it only for the tab in front. The page works the same without it');
    context.log.push('a click had no visible effect');
    if (context.left && !(await dev.heard(page(), context.marks.at(-1))) && !(await page().handsOn(id, 'isPicked', id).catch(() => false))) {
      const beside = await page().handsOn(id, 'neighbours', id).catch(() => null);
      throw Object.assign(new Surprise('the click landed but nothing on the page changed' + (beside ? `. ${say(targetOf(step.on))} is plain text, not a control${beside.length ? '. Controls beside it:\n' + beside.join('\n') : ''}` : '')), { delivered: true });
    }
  }
  if (context.left) {
    const now = (await page().hands('problems', bad.fields || undefined)).filter(problem => !bad.has(problem));
    const expected = now.length > 0 && missing && (await page().hands('sees', missing).catch(() => false));
    const entry = now.length && kind === 'click' && (await page().handsOn(id, 'isEntry', id).catch(() => false));
    if (now.length && !after.moved && (entry || expected || FILLS.test(context.next?.do))) context.log.push('the page now asks: ' + unmarked(now.join('; ')));
    else if (now.length) throw Object.assign(new Surprise('the page reported a problem: ' + unmarked(now.join('; '))), { delivered: true });
  }
  record();
};

const asDate = (value, hint) => {
  const date = /^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(value);
  if (!date) return value;
  const format = /(DD|MM|YYYY)([/.\- ])(DD|MM|YYYY)(?:\2(DD|MM|YYYY))?/i.exec(hint);
  if (!format) return value;
  const part = { DD: date[3] || '01', MM: date[2], YYYY: date[1] };
  return [format[1], format[3], format[4]].filter(Boolean).map(each => part[each.toUpperCase()]).join(format[2]);
};
const choose = (options, wanted) => {
  const plain = text => String(text).toLowerCase().trim();
  const exact = options.filter(option => plain(option.n) === plain(wanted));
  if (exact.length === 1) return exact[0];
  const near = options.filter(option => plain(option.n).includes(plain(wanted)) || (plain(option.n).length > 2 && plain(wanted).includes(plain(option.n))));
  return near.length === 1 ? near[0] : null;
};
const holdsWords = (text, words) => new RegExp(`(?<![\\p{L}\\p{N}])${words.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
const tickOn = async (id, on, context, what) => {
  for (let attempt = 0; ; attempt++) {
    await pressSafely(id, context);
    const patience = Date.now() + 800;
    let now;
    do {
      now = await page().handsOn(id, 'tick', id).catch(() => null);
      if (!now || now.on === on) return;
      await wait(60);
    } while (Date.now() < patience);
    if (!now.once || attempt) throw new Surprise(`${what}: the click arrived but the page did not take the choice`);
  }
};
const fillField = async (field, wanted, context) => {
  const value = String(wanted);
  const noted = async (id, kind, more) => {
    const met = await meet(id, context, kind);
    return () => keep(context, met && { ...met, label: field.q || met.label, kind, ...more, ...(more.text != null ? { text: keptText(met, more.text) } : {}) });
  };
  if (field.t === 'choice') {
    const option = choose(field.o, value);
    if (!option) return 'open';
    if (field.done && choose(field.o, field.v)?.id === option.id) return 'same';
    const done = await noted(option.id, 'check', { to: true });
    await tickOn(option.id, true, context, `${field.q} = ${option.n}`);
    done();
    return option.n;
  }
  if (field.t === 'select') {
    const option = choose(field.o, value);
    if (!option) return 'open';
    if (field.v === option.n) return 'same';
    const done = await noted(field.id, 'select', { text: option.n });
    await page().choose(field.id, option.n);
    done();
    return option.n;
  }
  if (field.t === 'tick') {
    const on = /^(yes|true|on)$/i.test(value);
    if (field.done === on) return 'same';
    const done = await noted(field.id, 'check', { to: on });
    await tickOn(field.id, on, context, `${field.q} = ${on ? 'on' : 'off'}`);
    done();
    return on ? 'on' : 'off';
  }
  if (field.t === 'pick') {
    if (field.v && holdsWords(field.v, value)) return 'same';
    const done = await noted(field.id, 'select', { text: value });
    await selectFrom(field.id, value, context);
    done();
    return value;
  }
  if (field.t === 'set') {
    if (field.v === value) return 'same';
    const done = await noted(field.id, 'type', { text: value });
    const entered = await setInto(field.id, value, context);
    done();
    return entered;
  }
  if (field.t === 'slide') {
    if (parseFloat(field.v) === parseFloat(value)) return 'same';
    const done = await noted(field.id, 'type', { text: value });
    await typeInto(field.id, { text: value }, context);
    done();
    return value;
  }
  const text = asDate(value, field.q + ' ' + (field.hint || ''));
  if (field.v === text) return 'same';
  const done = await noted(field.id, 'type', { text });
  await typeInto(field.id, { text }, context);
  done();
  return text;
};
const formScreen = async scope => {
  const list = await page().hands('fields', scope ?? null).catch(() => []);
  if (!scope) for (const inner of await page().eachFrame('fields', null).catch(() => [])) list.push(...(inner || []));
  return { asks: [...new Set(list.map(field => field.q))], ...(await page().run('({ path: location.origin + location.pathname, heads: [...document.querySelectorAll("h1,h2,h3,[role=heading]")].map(each => each.innerText).join("|") })')) };
};
const sameForm = (old, now) => old.path === now.path && now.asks.every(ask => old.asks.includes(ask)) && (now.heads === old.heads || (now.asks.length > 0 && now.asks.length === old.asks.length));
const movedOn = async (step, before, bad, start, first) => {
  const began = awake();
  let quiet = null;
  for (;;) {
    const { seen } = await page().pending(start.cursor, counted);
    const found = sentOf(seen, start.url);
    const sent = found.length ? found : first;
    if (sent.some(each => !each.status && each.failed)) return { sent };
    const lost = (await page().cursor()).boot !== start.cursor.boot;
    const open = lost || sent.some(each => !each.status);
    if (step.until ? await sees(step.until) : false) return { sent };
    if (!sameForm(before, await formScreen(step.in)) || (await page().hands('problems')).some(problem => !bad.has(problem))) return { sent };
    if (!open) quiet ??= awake();
    if (open ? awake() - began > 15_000 : awake() - quiet > (step.until ? 4000 : 800)) return { sent, stays: true, open };
    await wait(100);
  }
};
const interview = async (step, context) => {
  const { spent, asked } = task();
  const filled = [];
  const skipped = new Set();
  const used = new Set();
  const report = () => {
    if (filled.length) context.log.push('answered: ' + filled.map(([question, value]) => `${question} = ${value}`).join(' · '));
    if (skipped.size && step.next) context.log.push('left empty: ' + [...skipped].slice(0, 12).join(', '));
    const unused = (step.answers || []).filter(answer => !used.has(answer.q) && !step.next);
    if (unused.length) context.log.push('no field matched: ' + unused.map(answer => `"${answer.q}"`).join(', '));
  };
  let stuck = 0;
  let last = '';
  for (let screen = 0; screen < (step.max || 15); screen++) {
    const earlier = filled.length;
    if (step.until && (await sees(step.until))) {
      report();
      context.log.push('reached ' + J(step.until));
      return;
    }
    const open = new Map();
    const settled = new Set();
    let left = false;
    const where = await page().url();
    await page().ready();
    await page().discover(true).catch(() => {});
    const collect = async () => {
      const found = await page().hands('match', step.in ?? null, step.answers);
      if (!step.in) for (const inner of await page().eachFrame('match', null, step.answers || [])) found.push(...inner.filter(field => field.answer));
      return found;
    };
    for (let round = 0; round < 40; round++) {
      await interrupts(context);
      let fields = await collect();
      const began = awake();
      while (!screen && !round && step.answers?.length && !fields.some(field => field.answer) && awake() - began < (fields.length ? 1500 : 5000)) {
        await wait(150);
        await interrupts(context);
        await page().discover(true).catch(() => {});
        fields = await collect();
      }
      const strict = fields.some(field => field.opt === false);
      let acted = false;
      open.clear();
      for (const field of fields) {
        const before = field.answer && spent.get(field.answer.q);
        const recycled = before && before.a === field.answer.a && before.on !== field.q && before.where !== where && field.answer.cover < 0.75;
        const answer = recycled ? null : field.answer;
        if (!answer) {
          if (!field.done && !(field.t === 'tick' && field.opt)) {
            if (strict && field.opt) skipped.add(field.q);
            else open.set(field.q, field);
          }
          continue;
        }
        used.add(answer.q);
        if (!spent.has(answer.q) || spent.get(answer.q).a !== answer.a) spent.set(answer.q, { a: answer.a, on: field.q, where });
        const key = field.q + '\u0001' + field.t + '\u0001' + (field.id || '');
        if (settled.has(key)) continue;
        let outcome;
        try {
          outcome = await fillField(field, answer.a, context);
        } catch (error) {
          if (!/is gone/.test(error.message) || round > 30) {
            report();
            throw error;
          }
          await wait(120);
          acted = true;
          break;
        }
        settled.add(key);
        if (outcome === 'open') {
          open.set(field.q, field);
          continue;
        }
        if (outcome === 'same') continue;
        const hidden = field.kind === 'password' || (await page().handsOn(field.id, 'inputKind', field.id).catch(() => ({}))).secret;
        if (hidden) context.masked.add(answer.a);
        filled.push([field.q, (hidden ? '(hidden)' : outcome) + (step.answers.some(each => each.done && each.q === answer.q && each.a === answer.a) ? ' (from an earlier form)' : '')]);
        acted = true;
        await page().settle(30, 300);
        if (field.t !== 'text' && field.t !== 'set') break;
      }
      if (acted) {
        left = false;
        continue;
      }
      if (left || filled.length === earlier || !(step.answers || []).some(answer => !used.has(answer.q))) break;
      left = true;
      const leaving = await watchTraffic();
      await page().chord('Tab');
      if (!(await aftermath(leaving)).changed) break;
      await page().discover(true).catch(() => {});
    }
    const unasked = [...open.values()].filter(field => !asked.has(field.q));
    if (unasked.length && step.next) {
      report();
      for (const field of unasked) asked.add(field.q);
      throw new Surprise('these questions have no answer yet: ' + unasked.map(field => `"${field.q}"${field.o ? ' (' + field.o.slice(0, 14).map(option => option.n).join(' | ') + ')' : ''} ${field.id ? `[${field.id}]` : (field.o || []).map(option => option.id).filter(Boolean).join('/')}`).join('; ') + '. Answer them with the form step again (earlier answers are remembered); a question you leave out a second time stays empty');
    }
    for (const field of open.values()) skipped.add(field.q);
    if (!step.next) {
      report();
      if (step.answers?.length && !used.size) throw new Surprise('none of the answers matches a field on this page' + (open.size ? '; it asks: ' + [...open.values()].slice(0, 12).map(field => `"${field.q}"`).join(', ') : ', which shows no fields'));
      return;
    }
    const mark = await page().run('location.href + document.body.innerText.length');
    if (mark === last && ++stuck > 1) {
      report();
      throw new Surprise('pressing next does not move the form on');
    }
    last = mark;
    const bad = new Set(await page().hands('problems'));
    const id = await resolve(step.next, context);
    const before = await formScreen(step.in);
    const start = await watchTraffic();
    const met = await meet(id, context);
    const label = nameOf(id, step.next);
    await stake(context, label, 'click', step.again);
    await pressSafely(id, context);
    gone(context);
    const after = await aftermath(start);
    keep(context, met && { ...met, kind: 'click', effect: 'saved' });
    const lost = (await page().cursor()).boot !== start.cursor.boot;
    const heard = after.sent.length > 0 || lost;
    const then = heard || before.asks.length ? await movedOn(step, before, bad, start, after.sent) : { sent: after.sent };
    recordSent(context, then.sent);
    answered(context, then.sent);
    if (then.stays) {
      report();
      const { receipt } = context.open;
      if (then.open) {
        receipts.doubt(receipt);
        context.open.receipt = null;
        throw Object.assign(new Surprise(`"${label}" was pressed once and the site has not answered yet; it was not pressed again. ${unknown(label)}`), { doubt: receipt });
      }
      closeReceipt(context);
      const refused = then.sent.find(each => each.status >= 400 && !each.own);
      if (refused) throw Object.assign(new Surprise(`the server answered ${refused.status} to ${refused.text}; "${label}" was not pressed again`), { delivered: true });
      const what = then.sent.length ? 'was sent and answered' : 'was pressed';
      if (step.until) throw Object.assign(new Surprise(`"${label}" ${what}, but ${J(step.until)} did not appear; it was not pressed again`), { delivered: true });
      context.log.push(`"${label}" ${what}; the same form is still on screen, so it was not pressed again`);
      return;
    }
    closeReceipt(context);
    const now = (await page().hands('problems')).filter(problem => !bad.has(problem));
    if (now.length) {
      report();
      throw new Surprise('the page reported a problem: ' + now.join('; '));
    }
  }
  report();
};

const quoted = text => (/^-?\d+(\.\d+)?$/.test(text) ? text : text.replace(/[^\p{L}\p{N} _.,:@]/gu, sign => [...Array(sign.length)].map((_, at) => '\\u' + sign.charCodeAt(at).toString(16).padStart(4, '0')).join('')));
const NESTED = /^(then|else)$/;
const insert = (value, context, key) => {
  if (typeof value === 'string') {
    if (/^files?$/.test(key) && value.includes('{{')) throw new Surprise(`the name of a file cannot come from a page: write it out yourself`);
    const text = filledIn(value, context, key);
    if (text !== value && /^(urls?|args)$/.test(key) && /^file:/i.test(text.replace(/[\0-\x20]/g, ''))) throw new Surprise('a file address that came from a page is not used; write it yourself if you mean it');
    return text;
  }
  if (Array.isArray(value)) return value.map(each => insert(each, context, key));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, NESTED.test(name) ? inner : insert(inner, context, name)]));
};
const filledIn = (value, context, key) => value.replace(/\{\{([^{}]+)\}\}/g, (whole, inside) => {
    const name = inside.trim();
    const secret = /^secret\.(.*)$/.exec(name)?.[1];
    const notes = context.notes;
    const known = secret ? more.secret(secret) : Object.hasOwn(notes, name) ? notes[name] : context.given[name];
    if (known != null) return key === 'code' ? quoted(String(known)) : String(known);
    if (secret) throw new Surprise(`there is no secret "${secret}". ${more.secretNames().length ? 'Kept: ' + more.secretNames().join(', ') : 'None is kept (they are forgotten when this tool restarts)'}. Nothing was typed`);
    if (context.reads.has(name)) throw new Surprise(`nothing has been read as "${name}" yet`);
    if (key !== 'code' && !context.log.some(each => each.startsWith(whole))) context.log.push(`${whole} is no name of something read, so it was used as it is written${Object.keys(notes).length ? `. Read so far: ${Object.keys(notes).join(', ')}` : ''}`);
    return whole;
  });
const QUIET = /^(wait|read|expect|scroll|hover)$/;
const stillThatDay = async next => {
  const mine = page();
  for (const [id, text] of mine?.notes.days || []) {
    const now = await mine.handsOn(id, 'typedOk', id, text).catch(() => null);
    if (!now || now.gone || now.otherDay || (!now.focused && /^(click|select|form|goto)$/.test(next))) mine.notes.days.delete(id);
    if (now?.otherDay) throw new Surprise(`${id} was given "${text.slice(0, 40)}", but the page made "${now.value}" of it. Type the date the way the page writes it`);
  }
};
const stillTyped = async (context, last) => {
  const mine = page();
  const typed = mine?.notes.typed;
  if (!typed) return;
  const now = await mine.handsOn(typed.id, 'typedOk', typed.id, typed.text).catch(() => null);
  if (last) mine.notes.typed = null;
  if (!now || now.gone || now.value) return;
  mine.notes.typed = null;
  context.log.push(`the page emptied ${typed.id} again after "${typed.text.slice(0, 40)}" was typed; check that it was taken, or type it again`);
};
const BOX = /blocks it until answered/;
const openBox = async () => (await link.call('getDialog', { tabId: page().tabId })).dialog;
const closeBox = async (box, accept, text) => {
  await link.call('handleDialog', { tabId: page().tabId, accept, ...(text != null ? { promptText: text } : {}) });
  if (box.type !== 'beforeunload' || !accept) return;
  await wait(200);
  await page().mend();
  await page().loaded();
};
const answerBox = async (step, context) => {
  const end = awake() + (step.secs ?? (step.maybe ? 1 : 3)) * 1000;
  let box = await openBox();
  while (!box && awake() < end) {
    halted();
    await wait(50);
    box = await openBox();
  }
  if (!box) {
    if (step.maybe) return void context.log.push('no box of the browser opened, so there was none to answer');
    throw new Surprise('no box of the browser (alert, confirm, prompt) opened. For a dialog the page draws itself, click its button');
  }
  const said = `${box.type}${box.message ? ` "${oneLine(box.message)}"` : ''}`;
  const words = typeof step.see === 'object' ? step.see.text : step.see;
  const stop = why => {
    throw Object.assign(new Surprise(`${why}. A dialog is open and blocks it until answered`), { delivered: true, held: true });
  };
  if (words && !String(words).split('|').some(part => String(box.message).toLowerCase().includes(part.trim().toLowerCase()))) stop(`the page asks something else than ${J(words)}: ${said}`);
  if (step.accept === undefined && step.text === undefined && box.type !== 'alert') stop(`the page asks ${said}, and the step does not say accept:true or accept:false`);
  const accept = step.accept ?? true;
  page().unblock();
  const cursor = await page().cursor();
  const since = Date.now();
  const listed = link.call('getUserTabs', {});
  listed.catch(() => {});
  await closeBox(box, accept, step.text);
  page().unblock();
  context.log.push(`${said} was ${box.type === 'alert' ? 'closed' : accept ? 'accepted' : 'declined'}`);
  keep(context, { kind: 'end' });
  try {
    const after = await aftermath({ shown: -1, inner: null, activity: null, cursor, url: await page().url(), mutations: await page().mutations() });
    recordSent(context, after.sent);
    context.log.push(...(await landed(after.downloads)));
    const failed = after.sent.find(each => each.status >= 400 && !each.own);
    if (failed && context.left) throw Object.assign(new Surprise(`the server answered ${failed.status} to ${failed.text}`), { delivered: true });
    const key = after.windows.length ? await followPopup(after.windows, listed, since) : null;
    if (key) context.log.push(`a new tab opened, now on ${key}`);
  } catch (error) {
    if (!BOX.test(error.message) || context.next?.do !== 'dialog') throw error;
  }
};
const steps = async (list, context) => {
  for (let index = 0; index < list.length; index++) {
    if (context.limit?.over) throw new Surprise('out of time');
    let step = list[index];
    try {
      halted();
      if (!step.routine && !step.ready && /\{\{/.test(J(step))) step = { ...insert(step, context), ready: true };
    } catch (error) {
      error.where = { step, rest: list.slice(index + 1), refused: !!error.halted };
      throw error;
    }
    const inner = { ...context, top: false, left: list.length - index - 1, next: list[index + 1], routine: step.routine };
    const home = here().tab;
    const before = page()?.doc();
    if (dev.active(page()) && /^(click|type|select|check|press|goto|back|upload|drag|hover|form|js|script|reload|device|tab)$/.test(step.do)) context.marks.push({ sequence: await dev.mark(page()), name: trailOf(step) });
    try {
      if (step.routine) {
        const { step: ready, missing } = fill(step, context.values, context.blanks);
        if (missing.length) throw new Surprise(`the routine needs ${missing.map(name => `{${name}}`).join(' and ')} here. Give it with act {resume:"retry", values:{${missing.map(name => `"${name}":"…"`).join(', ')}}}`);
        step = ready;
      }
      if (!QUIET.test(step.do) && step.do !== 'dialog') await stillTyped(context, true);
      if (step.do === 'dialog') {
        await answerBox(step, inner);
        context.count.done++;
        continue;
      }
      await stillThatDay(step.do);
      const stale = page() && CHANGES.test(step.do) ? await beforeReads(step, list.slice(index + 1)) : undefined;
      const last = context.top && index === list.length - 1 && page() && CHANGES.test(step.do) && !step.enter ? { at: awake(), cursor: await page().cursor(), text: await page().hands('screenText').catch(() => null) } : null;
      if (stale !== undefined) page().notes.stale = stale;
      for (;;) {
        page()?.startStep();
        try {
          await one(step, inner);
          break;
        } catch (error) {
          if (inner.next?.do === 'dialog' && BOX.test(error.message) && (page()?.sending() || page()?.pressed() || page()?.keysSent() || /^(js|goto|back|forward|reload)$/.test(step.do))) {
            closeReceipt(inner);
            break;
          }
          if (error.deaf) {
            closeReceipt(inner);
            await hearAgain(step, inner);
            break;
          }
          if (step.maybe && !error.where && !error.delivered && / is disabled/.test(error.message)) {
            inner.log.push(`skipped: ${error.message}`);
            break;
          }
          if (error.where || (await rescue(error, step, inner)) === 'done') {
            if (error.where) throw error;
            break;
          }
        }
      }
      if (inner.rowOf) await page().handsOn(inner.rowOf, 'settleRow').catch(() => {});
      if (last?.text != null && here().tab === home && before === page()?.doc()) {
        const text = step.do === 'select' ? await page().hands('screenText').catch(() => null) : last.text;
        await answersLate(async () => (await page().hands('screenText')) !== text, last, 1100);
      }
    } catch (error) {
      if (error.where) {
        error.where.rest.push(...list.slice(error.where.interrupted ? index : index + 1));
        error.where.interrupted = false;
      }
      else error.where = { step, rest: list.slice(index + 1), delivered: !!error.delivered, refused: !!error.refused, trouble: error.trouble, doubt: error.doubt, fields: error.fields, proof: error.proof, half: error.half, held: error.held };
      throw error;
    }
    if (FILLS.test(step.do) && !step.enter) page().notes.typedIn = await pageBirth();
    if (index === list.length - 1) await stillThatDay('').catch(error => {
      error.where = { step, rest: [], delivered: true };
      throw error;
    });
    context.count.done++;
    if (QUIET.test(step.do) || index === list.length - 1) await stillTyped(context);
    if (here().tab === home) remember(step, before);
  }
};
const pageBirth = () => page().run('performance.timeOrigin').catch(() => 0);
const hearAgain = async (step, context) => {
  const lost = !!page().notes.typedIn && page().notes.typedIn === (await pageBirth());
  const cause = "Chrome had a window of its own over this tab that blocks every click and key (after a sign-in usually 'Change your password', because the password is on a list of leaked ones)";
  if (!(await page().revive().catch(() => false))) throw new Surprise(`${cause}. Leaving the page and coming back did not close it: ask the user to look at the browser window`);
  if (lost) throw new Surprise(`${cause}. It is closed now, by leaving the page and coming back. What was typed here and not saved may be gone: look and fill it in again`);
  context.log.push(`${cause}. It is closed now, by leaving the page and coming back`);
  for (const end = Date.now() + 10_000; ; await wait(250)) {
    try {
      return await one(step, context);
    } catch (error) {
      if (error.deaf || error.delivered || Date.now() > end || !/gone from the page|earlier one|appeared|no longer on this page/.test(error.message)) throw error;
    }
  }
};
const inset = (value, by) => String(value).replace(/\r?\n/g, '\n' + by);
const fromRoutine = async (id, values) => {
  const { lesson } = task();
  const url = await page().url();
  const routine = memory.routine(url, id);
  if (!routine) throw new Error(`no routine "${id}" for this site. ${memory.names(url).join(' | ') || 'None is saved'}`);
  if (lesson) Object.assign(lesson, { ran: routine.name, clean: true, counted: false, values: { ...lesson.values, ...Object.fromEntries(Object.entries(values).flatMap(([name, value]) => (Array.isArray(value) ? value.map((each, index) => [index ? `${name} ${index + 1}` : name, String(plainValue(each))]) : [[name, String(plainValue(value))]]))) } });
  const away = !samePlace(routine.start.split('?')[0], placeOf(url));
  if (away && routine.start.includes(':id')) throw new Error(`this routine starts on a page like ${routine.start}; go to the right one first`);
  const blanks = routine.blanks || {};
  for (const [name, shape] of Object.entries(blanks)) if (shape.startsWith('=') && values[name] == null) values[name] = shape.slice(1);
  const list = unroll(routine, values).map(step => ({ ...step, routine: routine.name, ...(step.on ? { on: { ...step.on, ...(/\{/.test(step.on.text || '') ? {} : { strict: true }), ...(step.of ? { of: step.of } : {}) } } : {}) }));
  return { blanks, list: [...(away ? [{ do: 'goto', url: routine.start, routine: routine.name }] : []), ...list] };
};
const plainly = step => step && JSON.parse(J(step, (key, value) => (/^(routine|strict|page|dialog|of|unseen|ready)$/.test(key) ? undefined : value)));
const trailOf = step => {
  if (step.do === 'handoff') return 'the user: ' + step.ask;
  const target = step.on ? targetOf(step.on) : null;
  if (!step.on && !/^(press|goto)$/.test(step.do)) return `${step.do} ${step.as || step.width || ''}`.trim();
  const name = target?.id ? known.get(target.id)?.name || 'a control' : target?.text || target?.role || '';
  const place = target && !target.id && target.near ? ' (in a row)' : '';
  return `${step.do} ${step.do === 'press' ? step.key : step.do === 'goto' ? String(step.url).replace(/^https?:\/\/[^/]+/, '').split('?')[0] : `"${String(name).slice(0, 36)}"`}${place}`;
};

const refillNote = ({ count = 0, refill } = {}, after = 'resume') => (!count ? '' : refill ? ` What was filled in there is gone; ${after} fills those ${count} fields again before it goes on.` : ` What was filled in there is gone (${count} fields), and buttons were pressed in between, so do the steps of that page again yourself.`);
const explain = ({ trouble, doubt, proof, fields, half, last }) => {
  const parts = [];
  if (proof) parts.push(proof);
  if (doubt && trouble === 'busy') parts.push(`The press on "${doubt.label}" is waiting inside the page. Resume checks whether it got through and does not repeat it if it did.`);
  else if (doubt) parts.push(unknown(doubt.label));
  const back = last?.url ? `{do:"goto", url:${J(last.url)}}` : '';
  if (trouble === 'crashed' || trouble === 'discarded') parts.push('It was loaded again.' + refillNote(fields));
  if (trouble === 'outside') parts.push(`Your page was ${last?.title || ''} · ${last?.url || ''}. If you should go on: act {steps:[${back}], resume:"retry"}.${refillNote(fields, 'that')}`);
  if (trouble === 'bar') parts.push('They may want you to stop. If you should go on, act {resume:"retry"} takes control again and carries on where it stopped.');
  if (trouble === 'closed') parts.push(last?.url ? `It showed ${last.title} · ${last.url}. If you should go on, open {url:${J(last.url)}} opens it again.${fields?.count ? ' What was filled in there is gone.' : ''}` : '');
  if (trouble === 'off') parts.push(`Once it is running again, act {resume:"retry"} opens ${last?.url || 'the page'} again and carries on.${refillNote(fields)}`);
  if (trouble === 'restarted') parts.push(`act {resume:"retry"} opens ${last?.url || 'the page'} again and carries on.${refillNote(fields)}`);
  if (trouble === 'slow') parts.push('look shows it once it has arrived; then act {resume:"retry"} carries on. Or go on in another tab with open.');
  if (trouble === 'busy') parts.push('To give it more time: act {steps:[{do:"wait", secs:15}], resume:"retry"}. To give up on it: goto another address, which stops its script.');
  if (trouble === 'frozen') parts.push('Nothing can be done from here until it answers again; then act {resume:"retry"} carries on.');
  if (half) parts.push('This step had begun, and part of it may have happened: compare the screen, then resume:"retry" does it again and resume:"skip" goes on after it.');
  return parts.filter(Boolean).join(' ');
};
const TEXT_ONLY = /^(slow|bar|closed|off|restarted|busy|frozen)$/;
const settleDoubt = async old => {
  const { doubt } = old;
  if (!doubt?.sending || page() !== old.mine || !/^(busy|frozen|bar|lost|detached)$/.test(old.trouble || '')) return null;
  const sent = await evidence(doubt);
  if (sent.some(each => each.status)) return true;
  const { arrived } = await page().arrival(doubt.sending).catch(error => {
    if (page().broken()) throw error;
    return { arrived: null };
  });
  return sent.length ? null : arrived;
};
const learnt = () => {
  try {
    if (task().lesson?.goal) memory.learn(task().lesson);
  } catch (error) {
    console.error('nothing was learned: ' + error.stack);
  }
};
const runPlan = async ({ steps: given = [], resume, watch, again, tab, see, routine, values = {} }, job) => {
  const opening = [];
  const { lesson } = task();
  let kept = {};
  let { list: ready = [], blanks = {} } = routine ? await fromRoutine(routine, values) : {};
  let list = [...ready, ...tidy(given, opening)];
  watch &&= watch.map(each => ({ ...each, see: conditionOf(each.see), then: tidy(each.then, opening) }));
  if (resume) {
    const key = paused.has(here().tab) || paused.size !== 1 ? here().tab : [...paused.keys()][0];
    const old = paused.get(key);
    if (!old) throw new Error(`no paused plan in ${here().tab}${paused.size ? ', but in ' + [...paused.keys()].join(', ') : ''}`);
    if (!tab) here().tab = key;
    if (old.doubt?.id && !receipts.open(old.doubt)) {
      paused.delete(key);
      throw new Error(`"${old.doubt.label}" was pressed again since that plan stopped, so there is nothing to resume. Nothing was pressed now; give the remaining steps yourself`);
    }
    if (old.doubt && !old.trouble && resume === 'retry' && again && page().doc() !== old.doc) {
      paused.delete(key);
      throw new Error(`the page where "${old.doubt.label}" was pressed has been left since, so nothing was pressed now. Go back to ${old.url}, fill it in again if it is empty, and press with again:true on that step`);
    }
    let repeat = resume === 'retry' && (!old.delivered || again) && !!old.step;
    if (old.doubt && resume === 'skip') receipts.end(old.doubt);
    if (old.doubt && resume === 'retry' && !again) {
      const arrived = await settleDoubt(old);
      if (arrived === null) throw new Error(unknown(old.doubt.label));
      receipts.end(old.doubt);
      repeat = !arrived;
      opening.push(arrived ? `the press on "${old.doubt.label}" had arrived and was not repeated` : `the press on "${old.doubt.label}" had not arrived and was done again`);
    }
    const settled = repeat && old.choices ? list.findIndex(each => each.do === old.step.do && old.choices.includes(targetOf(each.on)?.id)) : -1;
    if (settled >= 0) {
      repeat = false;
      list[settled] = { ...old.step, ...list[settled] };
    }
    const refill = old.fields?.refill || [];
    if (refill.length) opening.push(`filled ${refill.length} fields again`);
    list = [...list, ...refill.map(each => ({ ...each, ready: true })), ...(repeat ? [old.step] : []), ...old.rest];
    paused.delete(key);
    watch ??= old.watch;
    kept = old.given;
    values = { ...old.values, ...values };
    blanks = { ...old.blanks, ...blanks };
    if (lesson) Object.assign(lesson.values, Object.fromEntries(Object.entries(values).filter(([, value]) => typeof value === 'string')));
    if (!list.length) return show(await picture(), 'Nothing was left to do. ' + opening.join('; '));
  }
  if (!list.length) throw new Error('give steps, a routine or resume');
  if (!paused.get(here().tab)?.doubt) paused.delete(here().tab);
  if (lesson) lesson.calls++;
  const context = { top: true, touched: new Set(), watch: (watch || []).map(each => ({ ...each, used: 0 })), log: opening, closed: [], notes: {}, given: kept, reads: new Set([...J(list).matchAll(/"as":"([^"]+)"/g)].map(match => match[1])), open: {}, sent: new Map(), count: (job.count = { done: 0 }), left: 0, job, marks: [], images: [], again, values, blanks };
  here().marks = context.marks;
  let head;
  let plain = false;
  let asked = false;
  try {
    await steps(list, context);
    head = `Plan finished, ${context.count.done} steps.`;
    if (page()) await paperwork(context);
    learnt();
  } catch (error) {
    const { step, rest, delivered, refused, trouble, doubt, fields, proof, half, held } = { rest: [], ...error.where };
    if (step?.routine && lesson && !trouble) {
      if (lesson.clean) memory.stopped(await page().url().catch(() => lesson.start), step.routine);
      lesson.clean = false;
    }
    if (step && [step, ...rest].every(each => each.do === 'read' && !each.routine)) learnt();
    const last = page()?.notes.last;
    pause(context, error);
    plain = TEXT_ONLY.test(trouble || page()?.broken()?.code || '');
    const later = rest.length ? `, which also runs the ${rest.length} later steps` : '';
    if (error.halted) stopped.set(here().tab, `The last plan in ${here().tab} was ended from outside (you or the user stopped it) after ${context.count.done} steps, before ${echo(plainly(step)).slice(0, 120)}. Its other steps are kept: act {resume:"retry"} goes on with them.`);
    const start = `Stopped after ${context.count.done} steps, at ${echo(plainly(step)).slice(0, 160)}: ${error.message}`;
    if (trouble) head = `${start}. ${explain({ trouble, doubt, proof, fields, half, last })}${rest.length ? ` (${rest.length} later steps are kept.)` : ''}`;
    else if (doubt || held) head = `${start}${rest.length ? ` (${rest.length} later steps are kept.)` : ''}`;
    else head = `${start}\n${context.count.done ? 'Everything before it ran. ' : ''}${delivered ? 'That click did reach the page, so resume will not repeat it. ' : refused ? 'Resume goes on without asking them again. ' : ''}${step?.do === 'form' ? 'The form step remembers its answers. ' : ''}To carry on from here: act {resume:"retry", steps:[${error.choices ? 'the same step on the right one' : 'what clears the problem'}]}${later}.`;
    asked = BOX.test(error.message);
    if (asked) head += '\nAnswer it with the dialog tool.';
  }
  const { begun: files } = page() ? await link.call('begunDownloads', { tabId: page().tabId }).catch(() => ({ begun: [] })) : { begun: [] };
  context.log.push(...(await landed(files)));
  if (context.sent.size && !dev.active(page())) context.log.push('sent: ' + [...context.sent].map(([line, count]) => line + (count > 1 ? ` x${count}` : '')).join(', '));
  if (context.log.length) head += '\nNotes: ' + unmarked(context.log.join('; '));
  if (Object.keys(context.notes).length) head += '\nRead:\n' + Object.entries(fitted(context.notes)).map(([key, value]) => `- ${key}: ${Array.isArray(value) ? '\n' + value.map(each => '   * ' + inset(each, '     ')).join('\n') : inset(value === '' ? '(empty)' : value, '  ')}`).join('\n');
  if (plain || asked || !page()) return [{ type: 'text', text: head }, ...context.images];
  try {
    const content = [...(await show(await picture({ see: see || context.touched.has('pdf'), touched: context.touched }), head)), ...context.images];
    const { url } = view();
    return (await page().url().catch(() => url)) === url ? withMap(content, freshMatches()) : withMap(content, await survey());
  } catch (error) {
    if (!error.code && !page()?.broken()) throw error;
    return [{ type: 'text', text: `${head}\nThe screen could not be read after that: ${error.message}. look tries again.` }];
  }
};

const finish = ({ content, error }) => {
  if (error) throw error;
  return content;
};
const waitingFor = (job, lead = '') => [{ type: 'text', text: job.ask ? `Waiting for the user in ${job.tab}: "${job.ask}". They have a notification that brings up the tab. ${lead}Then act {resume:"wait"} returns when they are done; the plan carries on by itself, and you can open and use other tabs meanwhile. If they are not at this browser, ask for the value in chat and type it yourself.` : `The plan in ${job.tab} is still running (${Math.round((awake() - job.began) / 1000)} s, ${job.count?.done || 0} steps done). act {resume:"wait", tab:"${job.tab}"} returns its result, act {resume:"stop", tab:"${job.tab}"} ends it after the current step. Other tabs are free meanwhile.` }];
const settle = async (job, seconds) => {
  let bell;
  const result = await Promise.race([job.done, new Promise(done => (bell = setTimeout(done, seconds * 1000)))]);
  clearTimeout(bell);
  if (!result) return waitingFor(job);
  away.delete(job.tab);
  front = job.lane;
  return finish(result);
};
const news = () => [...away].filter(([, job]) => job.over).map(([key, job]) => (job.ask ? `The user finished in ${key} ("${job.ask}") and that plan has ended` : `The plan in ${key} has ended`) + `; act {resume:"wait", tab:"${key}"} shows its result.`).join('\n');
const stopped = new Map();
const listTabs = async (text = '') => {
  const { tabs = [] } = await link.call('getUserTabs', {});
  const wanted = String(text).trim().toLowerCase();
  if (/^(active|front|current)$/.test(wanted)) return { tabs, matches: tabs.filter(tab => tab.front ?? tab.active).slice(0, 1) };
  const same = /^\d{3,}$/.test(wanted) ? tabs.filter(tab => String(tab.id) === wanted) : [];
  return { tabs, matches: same.length ? same : wanted ? tabs.filter(tab => `${tab.title} ${tab.url}`.toLowerCase().includes(wanted)) : [] };
};
const tabLines = (list, most = 25) => {
  const windows = [...new Set(list.map(tab => tab.windowId))];
  return list.slice(0, most).map(tab => {
    const own = [...pages].find(([, each]) => each.tabId === tab.id)?.[0];
    const facts = [own ? 'yours, ' + own : '', tab.front ? 'in front' : '', windows.length > 1 ? 'window ' + (windows.indexOf(tab.windowId) + 1) : '', tab.group ? `group "${oneLine(tab.group)}"` : '', tab.agent ? 'in use by ' + tab.agent : ''].filter(Boolean).join(', ');
    return `${tab.id} ${oneLine(tab.title)} · ${tab.url}${facts ? ` (${facts})` : ''}`;
  }).join('\n') + (list.length > most ? `\n(${list.length - most} more; say more words)` : '');
};
const inUse = (except, minutes = 10) => [...new Set([...pages.keys()].map(key => tasks.get(key)))].filter(each => each && each !== except && Date.now() - each.used < minutes * 60_000);
const named = list => list.map(each => `${[...pages.keys()].filter(key => tasks.get(key) === each).join('/')}${each.goal ? ` ("${each.goal.slice(0, 50)}")` : ''}`).join(', ');

let toldSystem = false;
const handlers = {
  async open({ url, goal = '', find, dev: developer }) {
    const { plain, template, values } = readGoal(goal);
    const known = goal && [...tasks.values()].findLast(each => each.goal === plain || (template && template === each.lesson?.template));
    if (goal && !known) here().task = newTask(plain);
    else if (known) here().task = known;
    if (known && goal) known.goal = plain;
    if (find !== undefined && !url) {
      const { tabs, matches } = await listTabs(find);
      if (!String(find).trim()) return [{ type: 'text', text: `Open tabs. open {find:"<number>"} takes one over:\n${tabLines(tabs, 60)}` }];
      if (matches.length !== 1) throw new Error(`${matches.length} open tabs match "${find}". Take one with its number, open {find:"<number>"}:\n${tabLines(matches.length ? matches : tabs)}`);
      await link.call('claimTab', { tabId: matches[0].id });
      here().tab = await adopt(matches[0].id);
      tasks.set(here().tab, here().task);
      await dev.begin(page(), matches[0].url, developer);
    } else if (url) await open(url, developer);
    else throw new Error('give url, or find for a tab the user has open');
    const mine = task();
    const at = await page().url();
    if (memory.on && (!mine.lesson || (template && template !== mine.lesson.template))) mine.lesson = { goal, template, values, start: at, trail: [], calls: 0, ran: '', clean: true };
    else if (mine.lesson) mine.lesson.trail.push({ kind: 'goto', to: at, own: true });
    const others = inUse(mine);
    const context = { log: [], closed: [], watch: [] };
    await page().ready(3000);
    await nag(context).catch(() => {});
    await paperwork(context);
    if (process.platform === 'darwin' && !toldSystem) context.log.push('this browser runs on a Mac: shortcuts there use Meta, not Control');
    toldSystem = true;
    const content = await show(await picture({ full: true }), [pages.size > 1 ? `Opened as ${here().tab}` + (others.length ? `. Other jobs have tabs open too, ${named(others)}: add tab:"${here().tab}" to every act, look and find for this one` : '') : '', ...context.log].filter(Boolean).join('; '));
    return withMap(content, await survey(url, true));
  },
  async act(args) {
    if (args.remember) {
      const noted = memory.tip(await page().url(), args.remember);
      if (!args.steps?.length && !args.resume) return [{ type: 'text', text: noted ? 'noted for this site' : 'not noted: notes are switched off, not writable, or this is no web page' }];
    }
    const { job } = here();
    const handed = new Promise(done => (job.hand = ask => {
      job.ask = ask;
      job.tab = here().tab;
      done();
    }));
    let bell;
    job.done = runPlan(args, job).then(content => ({ content }), error => ({ error })).then(result => {
      job.over = true;
      clearTimeout(bell);
      return result;
    });
    const slow = new Promise(done => (bell = setTimeout(done, patience * 1000)));
    const first = await Promise.race([job.done, slow, handed.then(() => Promise.race([job.done, wait(1500)]))]);
    if (first) return finish(first);
    job.tab = here().tab;
    front = { tab: job.tab, task: task() };
    away.set(job.tab, job);
    return waitingFor(job, job.ask ? 'Tell them in one sentence what you need. ' : '');
  },
  async look({ text, see }) {
    const paper = await page().paper();
    if (paper) return [{ type: 'text', text: paperText(paper, text ? 100_000 : 12_000) }, ...(see ? [await photo()] : [])];
    if (text) {
      await page().learn();
      const inner = (await page().eachFrame('frameWords')).filter(each => each?.trim());
      const whole = [await page().hands('pageText'), ...inner.map(each => `--- in a frame of another site\n${each}`)].join('\n');
      const words = cutAt(theirs(unmarked(whole)), 20_000, 'find searches all of it, read {on} returns a section');
      return [{ type: 'text', text: whole.trim() ? words : '(the page shows no text right now: it is blank, still loading, or only pictures)' }, ...(see ? [await photo()] : [])];
    }
    const stamp = await stampNow();
    if (view().full === stamp) return [{ type: 'text', text: `(the same screen as in the last reply, ${here().tab})` }, ...(see ? [await photo()] : [])];
    if (see && view().seen === stamp) return [{ type: 'text', text: '(nothing changed since the last reply; look without see lists the whole screen again)' }, await photo()];
    return show(await picture({ full: true, see }));
  },
  async find({ queries = [] }) {
    if (!queries.length) throw new Error('find needs "queries": ["words", ...]');
    const paper = await page().paper();
    if (paper) return [{ type: 'text', text: queries.map(query => `${query}:\n` + (paper.pages.flatMap((sheet, index) => [...sheet.replace(/\s+/g, ' ').matchAll(new RegExp(literal(query), 'gi'))].slice(0, 5).map(hit => `page ${index + 1}: …${hit.input.slice(Math.max(0, hit.index - 80), hit.index + 160)}…`)).slice(0, 20).join('\n') || 'no match')).join('\n') }];
    await page().learn();
    const out = [];
    for (const query of queries) {
      out.push(`${query}:\n` + ([...new Set([await page().hands('find', query), ...(await page().eachFrame('find', query))].flat())].join('\n') || 'no match on this page'));
      const { map } = view();
      const elsewhere = map ? atlas.search(atlas.load(map.site), query, 8) : [];
      if (elsewhere.length) out.push('elsewhere on this site (goto): ' + elsewhere.map(entry => atlas.line(map, entry)).join(' | '));
    }
    return [{ type: 'text', text: out.join('\n') }];
  },
  async dialog({ accept, text }) {
    const { tabId } = page();
    const first = await openBox();
    if (!first) return withLead('No dialog is open.', show(await picture()));
    await closeBox(first, accept, text);
    const more = [];
    for (let round = 0, dialog = null; round < 12; round++) {
      await wait(more.length ? 60 : 30);
      ({ dialog } = await link.call('getDialog', { tabId }));
      if (!dialog && round > 3) break;
      if (!dialog) continue;
      if (dialog.type !== 'alert') return [{ type: 'text', text: `Answered. The page then asked again (${dialog.type}): "${oneLine(dialog.message)}". Answer that with the dialog tool too.` }];
      more.push(oneLine(dialog.message));
      await link.call('handleDialog', { tabId, accept: true }).catch(() => {});
    }
    const was = await page().mend();
    const lead = [more.length && !was.flood ? `Then it showed ${more.map(each => `"${each}"`).join(', ')}, closed too.` : '', floodLine(was)].filter(Boolean).join('\n');
    return withLead(lead, show(await picture()));
  },
};
const floodLine = was => (was.flood ? `The page opened ${was.flood.type} boxes without end ("${oneLine(was.flood.message)}"). They were closed and its script was stopped.` : '');
const withLead = async (lead, content) => {
  const parts = await content;
  if (lead) parts[0].text = lead + '\n' + parts[0].text;
  return parts;
};
const placeText = last => (last?.url ? `${last.title || 'a page'} · ${last.url}` : 'an empty page');
const reopen = async key => {
  const old = pages.get(key);
  pages.delete(key);
  const made = createPage({ link, tabId: await newTab(), ids: numbersOf(key) });
  await made.prepare();
  made.notes = newTabNotes();
  made.notes.last = old.notes.last;
  pages.set(key, made);
  here().tab = key;
  if (old.notes.last?.url) {
    await dev.begin(made, old.notes.last.url);
    await made.go(old.notes.last.url);
  }
};
let greeted = false;
const greet = async () => {
  if (greeted) return '';
  const { orphans = [], siblings = 0 } = link.greeting() || {};
  greeted = true;
  if (pages.size) return '';
  const pressed = receipts.inherit();
  const old = orphans[0];
  if (!old || siblings) return pressed.map(each => `An earlier run of this tool pressed "${each.label}" on ${each.url} at ${clockOf(each.at)} and ended before it knew whether that arrived: check before you repeat it (${CHECKS}). If it did not arrive, press it with again:true.`).join('\n');
  const { tabs } = await link.call('inherit', { from: old.agent });
  for (const tabId of tabs) {
    const key = await adopt(tabId);
    pages.get(key).notes.last = old.tabs.find(tab => tab.id === tabId);
    if (tabId === old.front || !here().tab) here().tab = key;
  }
  Object.assign(front.task, { group: old.name });
  const lines = [`This tool was restarted; its earlier plan is gone, but its tabs are still open: ${[...pages].map(([key, each]) => `${key} ${placeText(each.notes.last)}`).join('; ')}. You are on ${here().tab}.`];
  for (const each of pressed) {
    const entry = [...pages].find(([, one]) => one.tabId === each.tabId);
    const found = entry && each.sending ? await entry[1].arrival(each.sending).catch(() => null) : null;
    if (found?.arrived === false) receipts.end(each);
    lines.push(found?.arrived === false ? `The last press, on "${each.label}", did not arrive.` : `The last thing it did was press "${each.label}" at ${clockOf(each.at)}. ${found?.arrived ? 'That press arrived.' : `It is unknown whether it arrived: check before you repeat it (${CHECKS}). If it did not, press it with again:true.`}`);
    if (found?.arrived) receipts.end(each);
  }
  return lines.join('\n');
};
const recover = async name => {
  link.fresh();
  await link.tie();
  const lines = [await greet()];
  if (name === 'open' || !here().tab) return lines;
  const mine = page();
  if (!mine) return lines;
  const was = await mine.mend();
  const last = mine.notes.last;
  if (was.flood) lines.push(floodLine(was));
  if (was.code === 'restarted') {
    const lost = [...pages].filter(([key, each]) => key !== here().tab && each.epoch !== link.epoch());
    for (const [key] of lost) forgetTab(key);
    await reopen(here().tab);
    lines.push(`The browser was closed and started again. ${here().tab} was opened again at ${placeText(last)}; what was typed there before is gone.${lost.length ? ` These tabs are gone: ${lost.map(([key, each]) => `${key} ${placeText(each.notes.last)}`).join('; ')}.` : ''}`);
  } else if (was.code === 'closed') {
    const key = here().tab;
    const from = openers.get(key);
    forgetTab(key);
    here().tab = pages.has(from) ? from : [...pages.keys()].at(-1) || null;
    const text = `${key} (${placeText(last)}) was closed by the user or by the page itself.`;
    if (!here().tab) throw new Error(`${text} No other tab of yours is open.${last?.url ? ` open {url:${J(last.url)}} opens it again.` : ''}`);
    if (name !== 'look') throw new Error(`${text} Nothing was done. You are now on ${here().tab} (${placeText(page().notes.last)}).`);
    lines.push(`${text} You are now on ${here().tab}.`);
    await page().mend();
  } else if (was.code === 'outside') lines.push(`Since the last reply ${was.text}.`);
  else if (was.code === 'bar') lines.push('The user had closed the browser\'s "is debugging this browser" bar; control was taken again for this call.');
  else if (was.code) lines.push(`Since the last reply ${was.text}. It was loaded again, so what was typed there is gone.`);
  return lines;
};
const tabs = {
  idOf(key) {
    if (!pages.has(key)) throw new Surprise(`there is no tab ${key}. Tabs: ${[...pages.keys()].join(', ')}`);
    return pages.get(key).tabId;
  },
  async leave(key = here().tab, method) {
    const tabId = tabs.idOf(key);
    const others = [...pages.keys()].filter(each => each !== key && tasks.get(each) === tasks.get(key));
    await link.call(method, { tabId });
    forgetTab(key);
    if (key === here().tab) here().tab = others.at(-1) || null;
    return `${method === 'release' ? 'gave back' : 'closed'} ${key}${here().tab ? '' : '; you hold no tab for this job now'}`;
  },
};
const dev = createDev({ link, Surprise, unmarked, runSteps: (list, context) => steps(list, context), resolve });
const more = createMore({ link, Surprise, resolve, tabs, inPage: dev.inPage, markCode, group: () => task().group, listTabs, tabLines, job: () => here().job });
const NO_PAGE = new Set(['help', 'secret', 'downloads', 'peek', 'browser', 'history']);
const POINTS = /"(?:on|in|onto|next|until|near|q)":"((?:f\d+)?e\d+)"/g;
const holderOf = id => [...pages].find(([, each]) => each.owns(id))?.[0];
const tabFor = (name, args) => {
  if (args.tab) {
    if (!pages.has(args.tab)) throw new Error(`unknown tab ${args.tab}. ${pages.size ? 'Tabs: ' + [...pages.keys()].join(', ') : 'You hold no tab; open a page first'}`);
    return args.tab;
  }
  const pointed = [...new Set([...J([args.steps, args.watch]).matchAll(POINTS)].map(match => holderOf(match[1])).filter(Boolean))];
  if (pointed.length === 1 || (pointed.length && !pointed.includes(front.tab))) return pointed[0];
  if (args.resume && !paused.has(front.tab) && paused.size === 1) return [...paused.keys()][0];
  const others = name === 'look' || !front.tab || args.steps?.[0]?.do === 'tab' || args.steps?.every(step => NO_PAGE.has(step.do)) ? [] : inUse(task());
  if (others.length && !pointed.length) throw new Error(`Several jobs have tabs open: ${named([task(), ...others])}. Nothing was done. Say which one this is for with tab:"…"`);
  return front.tab;
};
const IDLE = +(process.env.CBB_IDLE || 600) * 1000;
const KEEP_OPEN = 10;
const dropIdle = async () => {
  const now = Date.now();
  const spare = [...pages].filter(([key, each]) => key !== here().tab && !busy.has(key) && !paused.has(key) && !away.has(key) && !stopped.has(key) && now - (each.notes.usedAt || now) > IDLE).sort((a, b) => a[1].notes.usedAt - b[1].notes.usedAt);
  const shut = [];
  for (const [key, each] of spare) {
    if (pages.size <= KEEP_OPEN) break;
    const unsent = Promise.all([each.hands('unsent'), each.eachFrame('unsent')]).then(answers => answers.flat().some(Boolean), () => true);
    if (await Promise.race([unsent, wait(1500).then(() => true)])) continue;
    const { closed } = await link.call('dropIdle', { tabId: each.tabId, idle: IDLE }).catch(() => ({}));
    if (!closed) continue;
    shut.push(key);
    forgetTab(key);
  }
  return shut.length ? `Closed ${shut.join(', ')}: more than ${KEEP_OPEN} of your tabs were open and nothing had used ${shut.length > 1 ? 'these' : 'this one'} for ${Math.round(IDLE / 60000)} minutes` : '';
};
const execute = async (name, args) => {
  const lane = here();
  const idle = () => Promise.all([...pages].filter(([key, each]) => (key === lane.tab || !busy.has(key)) && !each.broken()).map(([, each]) => each.settleHome().catch(() => {})));
  const lines = await locked('link', () => recover(name));
  if (stopped.has(lane.tab)) {
    if (!args.resume) lines.push(stopped.get(lane.tab));
    stopped.delete(lane.tab);
  }
  const { steps: given = [] } = args;
  const pageless = name === 'act' && given.length && given.every(step => NO_PAGE.has(step.do));
  const first = name === 'act' && !lane.tab ? given.find(step => !NO_PAGE.has(step.do) && !/^(device|mock)$/.test(step.do)) : null;
  if (first?.do === 'goto' && first.url) {
    ownPage(first.url);
    address(first.url);
  }
  if ((first?.do === 'goto' && first.url) || (first?.do === 'tabs' && first.urls)) lane.tab = await adopt(await newTab());
  if (name !== 'open' && !lane.tab && !pageless) throw new Error([...lines, 'open a page first'].filter(Boolean).join('\n'));
  if (name !== 'open') await page()?.wake();
  let content;
  try {
    content = await handlers[name](args).finally(idle);
  } catch (error) {
    const lead = lines.filter(Boolean).join('\n');
    if (lead) error.message = lead + '\n' + error.message;
    throw error;
  }
  if (page()) page().notes.usedAt = Date.now();
  if (name === 'open') lines.push(await locked('link', dropIdle));
  const lead = [...lines, news()].filter(Boolean).join('\n');
  if (lead && content[0]?.type === 'text') content[0] = { ...content[0], text: lead + '\n' + content[0].text };
  if (page()) link.call('setFront', { tabId: page().tabId }).catch(() => {});
  return content;
};

const locks = new Map();
const busy = new Map();
const flying = new Set();
const locked = (key, work) => {
  const turn = (locks.get(key) || Promise.resolve()).then(work);
  const end = turn.catch(() => {}).then(() => locks.get(key) === end && locks.delete(key));
  locks.set(key, end);
  return turn;
};
let resting = null;
const restLater = () => {
  clearTimeout(resting);
  resting = setTimeout(() => {
    if (!flying.size && ![...away.values()].some(job => !job.over)) for (const each of pages.values()) each.rest();
  }, 15_000);
};
const running = new Map();
const outside = async (args) => {
  const job = away.get(args.tab) || (!args.tab && [...away.values()][0]);
  if (args.resume === 'stop') {
    const mine = job || [...running.values()].find(each => each.tab && (!args.tab || each.tab === args.tab));
    if (!mine) return [{ type: 'text', text: paused.delete(args.tab || here().tab) ? 'the rest of that plan is dropped' : 'no plan is running' }];
    mine.stop = 'you ended it';
    if (!job) return [{ type: 'text', text: 'it ends after the current step' }];
    return settle(mine, 20);
  }
  if (!job) return [{ type: 'text', text: 'no plan is waiting or running' }];
  return settle(job, patience);
};
const queue = async (name, args, id) => {
  if (!handlers[name]) throw new Error('no tool ' + name);
  args = { ...args };
  for (const list of ['steps', 'watch', 'queries']) if (args[list] != null) args[list] = [].concat(args[list]);
  if (name === 'act' && args.resume === 'stop' && args.steps?.length) {
    if ([...running.values()].some(each => each.tab && (!args.tab || each.tab === args.tab))) await outside(args);
    args = { ...args, resume: undefined };
  }
  if (name === 'act' && /^(wait|stop)$/.test(args.resume)) return outside(args);
  clearTimeout(resting);
  const direct = name === 'open' || !!args.tab || [...J([args.steps, args.watch]).matchAll(POINTS)].some(match => holderOf(match[1]));
  const before = direct ? [] : [...flying];
  const job = { id, ask: '', over: false, stop: '', began: awake() };
  running.set(id, job);
  const work = (async () => {
    await Promise.all(before);
    const tab = name === 'open' ? null : tabFor(name, args);
    const lane = { tab, task: tasks.get(tab) || (name === 'open' && !args.goal ? front.task : tasks.get(front.tab) || front.task), job };
    Object.assign(job, { lane, tab });
    const holder = name === 'act' && away.get(tab);
    if (holder && !holder.over && !holder.ask) return waitingFor(holder);
    return locked(tab || job, async () => {
      if (job.stop) throw new Error(job.stop);
      lane.task.used = Date.now();
      busy.set(tab, job);
      try {
        return await lanes.run(lane, () => execute(name, args));
      } finally {
        lane.task = tasks.get(lane.tab) || lane.task;
        lane.task.used = Date.now();
        if ((lane.tab || name !== 'open') && away.get(job.tab) !== job) front = { tab: lane.tab, task: lane.task };
        busy.delete(tab);
      }
    });
  })();
  const flight = work.catch(() => {}).then(() => {
    flying.delete(flight);
    running.delete(id);
    restLater();
  });
  flying.add(flight);
  return work;
};
const plainError = error => {
  const text = String(error.message);
  if (error.code === 'slow') return `${text}. look shows it once it has arrived; open opens something else meanwhile.`;
  if (error.code === 'dialog') return `${text}. Answer it with the dialog tool.`;
  if (error.code === 'busy') return `${text}. It may only need time: look tries again. goto another address stops its script.`;
  if (error.code === 'off' || error.code === 'frozen') return `${text}. Nothing else was tried. The same call works once the browser answers again.`;
  return text;
};
let pending = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  pending += chunk;
  for (let end = pending.indexOf('\n'); end >= 0; end = pending.indexOf('\n')) {
    const text = pending.slice(0, end).trim();
    pending = pending.slice(end + 1);
    if (!text) continue;
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      continue;
    }
    const answer = body => process.stdout.write(J({ jsonrpc: '2.0', id: message.id, ...body }) + '\n');
    if (message.method === 'initialize') {
      if (/claude/i.test(message.params?.clientInfo?.name || '')) patience = 540;
      answer({ result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'browser-bridge', version: VERSION }, instructions: INSTRUCTIONS } });
      link.rename(message.params?.clientInfo?.name || 'agent');
    }
    else if (message.method === 'tools/list') answer({ result: { tools: TOOLS } });
    else if (message.method === 'tools/call') {
      const { name, arguments: args = {} } = message.params;
      queue(name, args, message.id).then(content => {
        answer({ result: { content: content.map(part => (part.type === 'text' ? { ...part, text: scrub(part.text) } : part)) } });
      }, error => answer({ result: { isError: true, content: [{ type: 'text', text: scrub(plainError(error)) }] } }));
    } else if (message.method === 'notifications/cancelled') {
      const job = running.get(message.params?.requestId) || [...away.values()].find(each => each.id === message.params?.requestId);
      if (job) job.stop = 'the call was cancelled';
    } else if (message.method === 'ping') answer({ result: {} });
    else if (message.id != null) answer({ error: { code: -32601, message: 'Method not found' } });
  }
});
const leave = async () => {
  await link.close().catch(() => {});
  process.exit();
};
process.stdin.on('end', leave);
process.stdout.on('error', leave);
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, leave);
