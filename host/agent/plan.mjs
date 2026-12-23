import { GUIDE } from './guide.mjs';
import { TOOLS } from './tools.mjs';

const J = JSON.stringify;

export const isId = value => typeof value === 'string' && /^(f\d+)?e\d+$/.test(value);
export const PLACES = /^(main|nav|navigation|header|footer|aside|dialog)$/;
export const FILLS = /^(type|select|check|upload|form)$/;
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
export const targetOf = on => (typeof on === 'string' ? (isId(on) ? { id: on } : PLACES.test(on) ? { role: on } : { text: on }) : on);
export const say = target => target.id || (target.point ? `point ${target.point}` : '') || [target.role || 'control', target.css != null ? `matching ${target.css}` : '', target.text != null ? `containing "${target.text}"` : '', target.is ? `that is ${target.is}` : '', target.near ? `near "${target.near}"` : '', target.label ? `labelled "${target.label}"` : '', target.in ? `in ${typeof target.in === 'string' ? `"${target.in}"` : say(target.in)}` : ''].filter(Boolean).join(' ');
const CONDITION = new Set(['text', 'role', 'near', 'id', 'is', 'in', 'css', 'url', 'title', 'which', 'gone']);
const STEP = TOOLS.find(tool => tool.name === 'act').inputSchema.properties.steps.items.properties;
const SETTINGS = new Set(Object.keys(STEP));
const KINDS = new Set(STEP.do.enum);
const NEEDS = { upload: ['files'], type: ['text'], select: ['text'], press: ['key'], goto: ['url'], js: ['code'], each: ['then'], repeat: ['then'], first_of: ['cases'], if: ['see'], expect: ['see'] };
export const conditionOf = value => {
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
export const tidy = (list, notes) => [].concat(list || []).map(given => {
  if (!given || typeof given !== 'object') throw new Error(`${J(given)} is not a step. Nothing was done. A step looks like {do:"click", on:"e12"}`);
  const step = aimed({ ...given });
  if (!KINDS.has(step.do)) throw new Error(`there is no step ${J(step.do ?? '')}. Nothing was done. The steps are: ${[...KINDS].join(', ')}`);
  if (/^(if|wait|expect)$/.test(step.do) && step.see === undefined && step.on !== undefined) {
    step.see = step.on;
    delete step.on;
  }
  const missing = (NEEDS[step.do] || []).filter(name => step[name] == null);
  if (step.do === 'each' && step.of != null) step.of = [].concat(step.of);
  else if (step.do === 'each' && step.on == null) missing.unshift('on');
  if (missing.length) throw new Error(`${step.do} needs ${missing.map(name => `"${name}"`).join(' and ')}: ${J(given)}. Nothing was done`);
  for (const key of Object.keys(step)) if (!SETTINGS.has(key) && !new RegExp(`\\b${key}\\b`).test(GUIDE[step.do] || '')) notes.push(`"${key}" means nothing on ${step.do} and was ignored`);
  if (step.see !== undefined && typeof step.see !== 'boolean') step.see = conditionOf(step.see);
  if (step.until !== undefined) step.until = conditionOf(step.until);
  for (const key of ['then', 'else']) if (step[key]) step[key] = tidy(step[key], notes);
  if (step.urls) step.urls = [].concat(step.urls).map(each => (each?.then ? { ...each, then: tidy(each.then, notes) } : each));
  if (step.cases) step.cases = step.cases.map(({ on, ...each }) => ({ ...each, see: conditionOf(each.see ?? on), then: tidy(each.then, notes) }));
  return step;
});
