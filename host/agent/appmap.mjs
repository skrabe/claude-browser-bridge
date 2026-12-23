import fs from 'node:fs';
import path from 'node:path';
import { store } from './vault.mjs';

const source = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8').trim();
const MAP = source('./page/map.js');
const CLOSURES = source('./page/closures.js');
const RULES = source('./page/rules.js');
const DAY = 86_400_000;
const LIMIT = 4000;
const STOP = new Set('a an and are as at be by for from how i in is it me my of on or our page pages site that the their this to us use what when where which who with you your find get open show see list go all can do does'.split(' '));

export const readMap = async (raw, { budget = 40, rules = true } = {}) => {
  const group = 'appmap';
  try {
    const { root } = await raw('DOM.getDocument', { depth: 0 });
    const { object } = await raw('DOM.resolveNode', { backendNodeId: root.backendNodeId, objectGroup: group });
    const call = async (objectId, functionDeclaration, args = [], byValue = true) => {
      const answer = await raw('Runtime.callFunctionOn', { objectId, functionDeclaration, arguments: args.map(value => ({ value })), returnByValue: byValue, objectGroup: group });
      if (answer.exceptionDetails) throw new Error((answer.exceptionDetails.exception?.description || answer.exceptionDetails.text).split('\n')[0]);
      return byValue ? answer.result.value : answer.result.objectId;
    };
    const listed = async objectId => (await raw('Runtime.getProperties', { objectId, ownProperties: true })).result.filter(item => /^\d+$/.test(item.name)).map(item => item.value.objectId).filter(Boolean);
    const scopesOf = async objectId => (await raw('Runtime.getProperties', { objectId, ownProperties: true })).internalProperties?.find(item => item.name === '[[Scopes]]')?.value?.objectId;
    const map = await call(object.objectId, MAP, [{ budget }]);
    if (map.closures) {
      const view = await call(object.objectId, 'function () { return this.defaultView; }', [], false);
      const { listeners } = await raw('DOMDebugger.getEventListeners', { objectId: view });
      const zone = await listed(await call(view, "function () { return ['popstate', 'hashchange'].flatMap(name => (this['__zone_symbol__' + name + 'false'] || []).map(task => task.callback)).filter(Boolean); }", [], false));
      const plain = listeners.filter(each => /popstate|hashchange/.test(each.type)).map(each => (each.originalHandler || each.handler)?.objectId).filter(Boolean);
      for (const handler of [...zone, ...plain].slice(0, 6)) {
        const scopes = await scopesOf(handler);
        const found = scopes && (await call(scopes, CLOSURES, [budget]));
        if (!found?.list.length) continue;
        map.routes = { kind: found.kind, list: found.list.slice(0, 1500).map(route => (map.base.length > 1 && !route.startsWith(map.base) ? map.base.slice(0, -1) + route : route)), total: found.list.length };
        break;
      }
    }
    if (rules && map.schemas.some(form => form.resolver)) {
      const forms = map.schemas.filter(form => form.resolver);
      const handlers = await listed(await call(object.objectId, MAP, [{ budget, resolvers: true }], false));
      for (const [index, handler] of handlers.slice(0, 4).entries()) {
        const scopes = await scopesOf(handler);
        const found = scopes && (await call(scopes, RULES, [15]));
        if (found?.fields.length && forms[index]) forms[index].rules = found.fields;
      }
    }
    return map;
  } finally {
    raw('Runtime.releaseObjectGroup', { objectGroup: group }).catch(() => {});
  }
};

const stem = word => {
  if (word.length < 4) return word;
  const short = word.replace(/ies$/, 'y').replace(/(?<!s)s$/, '').replace(/(?<=\w{3})(ing|ed)$/, '').replace(/(?<=\w{3})e$/, '');
  return short.replace(/([bdgmnprt])\1$/, '$1');
};
const words = text => (String(text).replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(word => word.length > 1 && !STOP.has(word)).map(stem);
const plainUrl = value => value.replace(/^https?:\/\//, '');
const spelled = (name, address) => {
  const last = words(address.split(/[?#]/)[0].split('/').filter(Boolean).at(-1) || '').join('');
  const label = words(name).join('');
  return !!label && (last === label || last.endsWith(label));
};
const cut = (text, size) => (text.length > size ? text.slice(0, size - 1).trimEnd() + '…' : text);

const pack = atlas => {
  const pages = [...new Set([...Object.keys(atlas.pages), ...Object.values(atlas.links).flatMap(link => link.f)])];
  const at = new Map(pages.map((page, index) => [page, index]));
  const tree = {};
  for (const [key, link] of Object.entries(atlas.links)) {
    const slash = key.lastIndexOf('/') + 1;
    const row = [link.n, link.a[0] + Math.floor(link.t / DAY), link.f.map(page => at.get(page)).join(' ')];
    if (link.o) row.push(link.o);
    (tree[key.slice(0, slash)] ??= {})[key.slice(slash)] = row;
  }
  return { site: atlas.site, pages: pages.map(page => (atlas.pages[page] ? [page, atlas.pages[page].n, Math.floor(atlas.pages[page].t / DAY)] : [page])), links: tree, routes: atlas.routes, forms: atlas.forms, dead: atlas.dead };
};
const unpack = saved => {
  const areas = { n: 'nav', m: 'main', f: 'footer', d: 'data' };
  const links = {};
  for (const [folder, rows] of Object.entries(saved.links)) for (const [rest, [name, mark, from, opener]] of Object.entries(rows)) links[folder + rest] = { n: name, a: areas[mark[0]], t: +mark.slice(1) * DAY, f: from.split(' ').filter(Boolean).map(index => saved.pages[index][0]), ...(opener ? { o: opener } : {}) };
  return { ...saved, links, pages: Object.fromEntries(saved.pages.filter(page => page.length > 1).map(([page, name, day]) => [page, { n: name, t: day * DAY }])) };
};

export function createAtlas(folder) {
  const memory = new Map();
  const LOCAL = /^\[|:\d+$|^[\d.]+$|^[^.]+$|\.(localhost|test|local)$/;
  const fileOf = site => path.join(folder, site.replace(/[^\w.-]/g, '_') + '.json');
  const load = site => {
    const stamp = fs.statSync(fileOf(site), { throwIfNoEntry: false })?.mtimeMs || 0;
    if (memory.get(site)?.stamp === stamp) return memory.get(site).atlas;
    let atlas = { site, pages: {}, links: {}, routes: {}, forms: {}, dead: {} };
    try {
      atlas = { ...atlas, ...unpack(JSON.parse(fs.readFileSync(fileOf(site), 'utf8'))) };
    } catch {}
    if (LOCAL.test(site)) for (const [key, link] of Object.entries(atlas.links)) if (Date.now() - link.t > 2 * DAY) delete atlas.links[key];
    memory.set(site, { atlas, stamp });
    return atlas;
  };
  const save = atlas => {
    const file = fileOf(atlas.site);
    store(file, JSON.stringify(pack(atlas)));
    memory.set(atlas.site, { atlas, stamp: fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs || 0 });
  };
  const full = (map, to) => plainUrl(to.startsWith('http') ? to : map.origin + to);

  const merge = (map, asked = '') => {
    const atlas = load(map.site);
    const now = Date.now();
    const here = full(map, map.path);
    const wanted = asked && plainUrl(asked).replace(/#.*$/, '');
    if (map.status === 404 || map.status === 410) {
      for (const gone of [here, wanted].filter(Boolean)) {
        delete atlas.links[gone];
        delete atlas.pages[gone];
        atlas.dead[gone] = now;
      }
      save(atlas);
      return atlas;
    }
    if (map.status >= 400 || /^(just a moment|attention required|access denied|security check)/i.test(map.title)) return atlas;
    const present = new Set();
    for (const [to, name, where, area, opener] of map.links) {
      const key = full(map, to);
      if (!name || (atlas.dead[key] && now - atlas.dead[key] < 7 * DAY)) continue;
      present.add(key);
      const old = atlas.links[key];
      const better = !old || (area === 'nav' && old.a !== 'nav') || old.f.includes(here);
      atlas.links[key] = { n: better ? cut(name, 50) : old.n, a: better ? area : old.a, ...(better ? (opener ? { o: opener } : {}) : old.o ? { o: old.o } : {}), t: now, f: [here, ...(old?.f || []).filter(each => each !== here)].slice(0, 3) };
    }
    if (!map.cut) for (const [key, link] of Object.entries(atlas.links)) {
      if (present.has(key) || !link.f.includes(here)) continue;
      link.f = link.f.filter(each => each !== here);
      if (!link.f.length) delete atlas.links[key];
    }
    for (const [key, link] of Object.entries(atlas.links)) if (now - link.t > 45 * DAY) delete atlas.links[key];
    const spare = Object.entries(atlas.links).sort((a, b) => (b[1].a === 'nav') - (a[1].a === 'nav') || b[1].t - a[1].t).slice(LIMIT);
    for (const [key] of spare) delete atlas.links[key];
    const host = plainUrl(map.origin);
    if (map.routes.list.length) {
      const old = atlas.routes[host]?.list || [];
      const shared = old.filter(each => map.routes.list.includes(each)).length;
      atlas.routes[host] = { kind: map.routes.kind, t: now, list: map.routes.kind === 'react-router' && shared * 2 >= old.length ? [...new Set([...map.routes.list, ...old])].slice(0, 1500) : map.routes.list };
    }
    const found = [...map.forms.map(form => ({ behind: form.opener, fields: form.fields })), ...map.schemas.filter(form => form.rules || form.later.length || form.fields.some(field => /[* ]/.test(field))).map(form => ({ fields: form.rules || form.fields, later: form.later }))];
    if (found.length) atlas.forms[here] = found;
    else delete atlas.forms[here];
    atlas.pages[here] = { n: cut(map.title, 60), t: now };
    save(atlas);
    return atlas;
  };

  const entries = atlas => {
    const all = new Map();
    for (const [key, link] of Object.entries(atlas.links)) all.set(key, { key, name: link.n, area: link.a, opener: link.o || '', from: link.f });
    for (const [key, page] of Object.entries(atlas.pages)) if (!all.has(key)) all.set(key, { key, name: page.n, area: 'page', opener: '', from: [] });
    for (const [host, { list }] of Object.entries(atlas.routes)) for (const route of list) if (!all.has(host + route)) all.set(host + route, { key: host + route, name: '', area: 'route', opener: '', from: [], open: /[:*$[]/.test(route) });
    return [...all.values()];
  };
  const search = (atlas, text, limit = 10) => {
    const asked = [...new Set(words(text))];
    if (!asked.length) return [];
    const all = entries(atlas).map(entry => ({ ...entry, label: new Set(words(entry.name)), route: new Set(words(entry.key.replace(/^[^/]+/, ''))), group: new Set(words(entry.opener)) }));
    const rarity = new Map(asked.map(word => [word, Math.log(1 + all.length / (1 + all.filter(entry => entry.label.has(word) || entry.route.has(word)).length))]));
    const scored = all.map(entry => {
      let score = 0;
      let hits = 0;
      for (const word of asked) {
        const part = entry.label.has(word) ? 1.4 : entry.route.has(word) ? 1 : entry.group.has(word) ? 0.4 : 0;
        if (part) hits++;
        score += part * rarity.get(word);
      }
      return { ...entry, hits, score: hits ? (score * (entry.open ? 0.6 : 1)) / (1 + 0.06 * Math.max(entry.label.size, entry.route.size)) : 0 };
    }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score || a.key.length - b.key.length);
    return scored.filter(entry => entry.score > scored[0].score * 0.45).slice(0, limit);
  };
  const shown = (map, key) => {
    const host = plainUrl(map.origin);
    return key.startsWith(host + '/') ? key.slice(host.length) : key === host ? '/' : key;
  };
  const line = (map, { key, name }) => {
    const to = shown(map, key);
    return name && !spelled(name, to) ? `${cut(name, 40)} ${to}` : to;
  };

  const render = (map, { goal = '', size = 1500 } = {}) => {
    const atlas = load(map.site);
    const out = [];
    const onScreen = new Set(map.links.filter(link => link[2] === 'seen').map(link => full(map, link[0])));
    const matches = search(atlas, goal, 10);
    if (matches.length) out.push('For your goal: ' + matches.map(entry => line(map, entry)).join(' | '));
    const menus = new Map();
    for (const [to, name, where, area, opener] of map.links) {
      if (where === 'seen' || !opener || !name) continue;
      if (!menus.has(opener)) menus.set(opener, Object.assign([], { nav: area === 'nav' }));
      menus.get(opener).push(line(map, { key: full(map, to), name }));
    }
    for (const [opener, items] of menus) if (!items.nav && items.length < 3) menus.delete(opener);
    const forms = atlas.forms[full(map, map.path)] || [];
    for (const form of forms.slice(0, 3)) out.push(`${form.behind ? 'Hidden fields here' : 'Form rules'}: ${form.fields.slice(0, 14).join(', ')}${form.later?.length ? `; not shown yet: ${form.later.join(', ')}` : ''}`);
    for (const [opener, items] of [...menus].slice(0, 8)) out.push(`"${opener}" opens: ${items.slice(0, 7).join(' | ')}${items.length > 7 ? ` | +${items.length - 7}` : ''}`);
    const sections = new Map();
    for (const entry of entries(atlas)) {
      if (onScreen.has(entry.key) || entry.opener || entry.open || entry.key === full(map, map.path)) continue;
      const to = shown(map, entry.key);
      const first = to.startsWith('/') ? '/' + (to.split(/[/?#]/)[1] || '') : to.split('/')[0];
      if (/^\/[:*$[]/.test(first) || first === '/') continue;
      if (!sections.has(first)) sections.set(first, []);
      sections.get(first).push(entry);
    }
    const worth = list => (list.some(entry => entry.area === 'nav') ? 2 : 0) + (list.some(entry => entry.area !== 'route' && entry.area !== 'data') ? 1 : 0);
    const parts = [...sections].sort((a, b) => worth(b[1]) - worth(a[1]) || b[1].length - a[1].length).map(([first, list]) => (list.length === 1 ? line(map, list[0]) : `${first}/… ${list.length}`));
    if (parts.length) out.push(`Also on this site: ${parts.slice(0, 18).join(' | ')}${parts.length > 18 ? ` | +${parts.length - 18}` : ''}`);
    const patterns = (atlas.routes[plainUrl(map.origin)]?.list || []).filter(route => /[:*$[]/.test(route) && route.split('/').length < 6).sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length);
    if (patterns.length) out.push(`Address patterns: ${patterns.slice(0, 10).join(' ')}${patterns.length > 10 ? ` +${patterns.length - 10}` : ''}`);
    if (!out.length) return '';
    let text = `Map of ${atlas.site}, not on screen (${entries(atlas).length} addresses known; goto takes them, find searches them all):`;
    for (const each of out) {
      if (text.length + 40 > size) break;
      text += '\n ' + cut(each, Math.min(520, size - text.length));
    }
    return text;
  };
  return { load, merge, render, search, line, fileOf };
}
