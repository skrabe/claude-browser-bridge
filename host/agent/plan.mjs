import { GUIDE } from './guide.mjs';
import { TOOLS } from './tools.mjs';

const J = JSON.stringify;

export const isId = value => typeof value === 'string' && /^(f\d+)?e\d+$/.test(value);
export const PLACES = /^(main|nav|navigation|header|footer|aside|dialog)$/;
export const FILLS = /^(type|select|check|upload|form)$/;
const POINTED = /^(click|hover|check|select|type|drag|read|upload|scroll|press)$/;
const SHOWN_ID = /^\s*\[((?:f\d+)?e\d+)\](?:\s+\p{L}.*)?\s*$/u;
const bareId = value => (typeof value === 'string' ? SHOWN_ID.exec(value)?.[1] ?? value : value);
const POINTERS = ['on', 'in', 'near', 'onto', 'next', 'see', 'until'];
const idIn = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return bareId(value);
  const { ref, ...rest } = value;
  const out = { ...rest, ...(ref !== undefined && rest.id === undefined && { id: ref }) };
  for (const key of ['id', 'css']) if (key in out) out[key] = bareId(out[key]);
  if (isId(out.css)) {
    out.id ??= out.css;
    delete out.css;
  }
  for (const key of ['in', 'near', 'see', 'on', 'not']) if (key in out) out[key] = idIn(out[key]);
  return isId(out.id) && Object.keys(out).length === 1 ? out.id : out;
};
const lifted = (step, key) => {
  const { maybe, secs, ...rest } = step[key];
  return { ...step, [key]: rest, ...(maybe !== undefined && step.maybe === undefined && { maybe }), ...(secs !== undefined && step.secs === undefined && { secs }) };
};
const OTHER_NAMES = { fill: 'type', choose: 'select', pick: 'select', uncheck: 'check', navigate: 'goto' };
const loopWord = value => (typeof value === 'string' ? value.replace(/\{\{\s*(it|item)\s*\}\}/g, '$it') : Array.isArray(value) ? value.map(loopWord) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, loopWord(inner)])) : value);
const settled = (given, names) => {
  let step = { ...given };
  if (!KINDS.has(step.do) && OTHER_NAMES[step.do]) {
    if (step.do === 'uncheck') step.to = false;
    step.do = OTHER_NAMES[step.do];
  }
  if (step.do === 'select' && step.option !== undefined && step.text === undefined) {
    step.text = step.option;
    delete step.option;
  }
  for (const key of POINTERS) {
    if (step[key] === undefined) continue;
    step[key] = idIn(step[key]);
    if (/^(on|see|until)$/.test(key) && step[key] && typeof step[key] === 'object' && !Array.isArray(step[key])) step = lifted(step, key);
  }
  if (step.do === 'find' && step.queries === undefined) for (const name of ['query', 'text', 'on', 'see']) if (step[name] !== undefined) {
    const words = [].concat(step[name]).map(each => each?.text ?? each).filter(each => typeof each === 'string' && each.trim());
    if (!words.length) continue;
    step.queries = words;
    delete step[name];
    break;
  }
  if (step.do === 'find' && step.queries !== undefined) step.queries = [].concat(step.queries);
  if (step.do === 'each' && step.of === undefined && Array.isArray(step.on)) {
    step.of = step.on;
    delete step.on;
  }
  if (step.do === 'each' && step.of === undefined && step.on === undefined) for (const name of ['items', 'values', 'list']) if (Array.isArray(step[name])) {
    step.of = step[name];
    delete step[name];
    break;
  }
  if (step.do === 'each' && step.then && !/"as":"(it|item)"/.test(names)) step.then = loopWord(step.then);
  if (Array.isArray(step.of)) step.of = step.of.map(idIn);
  if (step.do === 'dialog' && step.see !== undefined && isEmpty(step.see)) delete step.see;
  if (step.do === 'type' && step.clear === true && step.text === undefined && step.value === undefined) step.text = '';
  if (step.do === 'type' && step.text !== undefined) delete step.clear;
  if (/^(wait|expect|if)$/.test(step.do) && step.see === undefined && step.on === undefined) {
    const { maybe, ...asked } = Object.fromEntries(Object.entries(step).filter(([name]) => CONDITION.has(name)));
    if (Object.keys(asked).some(name => name !== 'gone' && name !== 'which')) {
      for (const name of Object.keys(asked)) delete step[name];
      step.see = asked;
    }
  }
  return step;
};
const isEmpty = value => (typeof value === 'string' ? !value.trim() : !value || Object.values(value).every(each => each === '' || each == null));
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
  if (typeof text === 'string' && /^(click|hover|check|read)$/.test(step.do)) return { ...rest, on: { text } };
  if (/^(click|hover)$/.test(step.do) && step.at?.length === 2) return { ...rest, on: { point: step.at } };
  if (/^(click|hover|check|type|select|upload|read)$/.test(step.do) && (step.role || step.near)) return { ...step, on: {} };
  return step;
};
export const targetOf = on => (typeof on === 'string' ? (isId(on) ? { id: on } : PLACES.test(on) ? { role: on } : { text: on }) : on);
export const say = target => target.id || (target.point ? `point ${target.point}` : '') || [target.role || 'control', target.css != null ? `matching ${target.css}` : '', target.text != null ? `containing "${target.text}"` : '', target.is ? `that is ${target.is}` : '', target.near ? `near "${target.near}"` : '', target.label ? `labelled "${target.label}"` : '', target.in ? `in ${typeof target.in === 'string' ? `"${target.in}"` : say(target.in)}` : ''].filter(Boolean).join(' ');
const CONDITION = new Set(['text', 'role', 'near', 'id', 'is', 'in', 'css', 'url', 'title', 'which', 'gone']);
const STEP = TOOLS.find(tool => tool.name === 'act').inputSchema.properties.steps.items.properties;
const SETTINGS = new Set(Object.keys(STEP));
const KINDS = new Set(STEP.do.enum);
const NEEDS = { upload: ['files'], type: ['text'], select: ['text'], press: ['key'], goto: ['url'], js: ['code'], each: ['then'], find: ['queries'], repeat: ['then'], first_of: ['cases'], if: ['see'], expect: ['see'] };
export const conditionOf = value => {
  if (typeof value !== 'object' || !value) return typeof value === 'string' && value.trim() ? value : wrongCondition(value);
  const { see, on, not, maybe, secs, ...given } = value;
  const rest = Object.fromEntries(Object.entries(given).filter(([, each]) => !isEmpty(typeof each === 'object' ? each : String(each ?? ''))));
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
export const tidy = (list, notes, names = J(list ?? null)) => [].concat(list || []).map(given => {
  if (!given || typeof given !== 'object') throw new Error(`${J(given)} is not a step. Nothing was done. A step looks like {do:"click", on:"e12"}`);
  const step = aimed(settled(given, names));
  if (!KINDS.has(step.do)) throw new Error(`there is no step ${J(step.do ?? '')}. Nothing was done. The steps are: ${[...KINDS].join(', ')}`);
  if (/^(if|wait|expect)$/.test(step.do) && step.see === undefined && step.on !== undefined) {
    step.see = step.on;
    delete step.on;
  }
  if (/^(if|wait|expect)$/.test(step.do) && step.see != null) for (const name of ['near', 'in', 'role', 'is', 'gone']) {
    if (step[name] === undefined) continue;
    if (step[name] !== false && asObject(step.see)[name] === undefined) step.see = { ...asObject(step.see), [name]: step[name] };
    delete step[name];
  }
  const missing = (NEEDS[step.do] || []).filter(name => step[name] == null);
  if (step.do === 'each' && step.of != null) step.of = [].concat(step.of);
  if (step.do === 'each' && step.on == null && !step.of?.length) missing.unshift('on or of');
  if (missing.length) throw new Error(`${step.do} needs ${missing.map(name => `"${name}"`).join(' and ')}: ${J(given)}. Nothing was done`);
  for (const key of Object.keys(step)) if (!SETTINGS.has(key) && !new RegExp(`\\b${key}\\b`).test(GUIDE[step.do] || '')) notes.push(`"${key}" means nothing on ${step.do} and was ignored`);
  if (step.see !== undefined && typeof step.see !== 'boolean') step.see = conditionOf(step.see);
  if (step.until !== undefined) step.until = conditionOf(step.until);
  for (const key of ['then', 'else']) if (step[key]) step[key] = tidy(step[key], notes, names);
  if (step.urls) step.urls = [].concat(step.urls).map(each => (each?.then ? { ...each, then: tidy(each.then, notes, names) } : each));
  if (step.cases) step.cases = step.cases.map(({ on, ...each }) => ({ ...each, see: conditionOf(each.see ?? on), then: tidy(each.then, notes, names) }));
  return step;
});
