import { SourceMap } from 'node:module';

const LOCAL = /^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|.+\.(localhost|local|test|internal|lan))$/i;
const MINE = /^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0|.+\.(localhost|test))$/i;
export const isMine = url => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'file:' || (/^https?:$/.test(protocol) && MINE.test(hostname));
  } catch {
    return false;
  }
};
export const isLocal = url => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'file:' || (/^https?:$/.test(protocol) && LOCAL.test(hostname));
  } catch {
    return false;
  }
};
const LIBRARY = /node_modules|\/\.vite\/deps\/|\/@vite\/|\/@react-refresh|\/_next\/static\/chunks\/(framework|main|webpack|polyfills)|webpack\/(bootstrap|runtime)|react-dom|^node:/;
const maps = new Map();
const text = async url => {
  const answer = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: 'error' });
  if (!answer.ok) throw new Error(String(answer.status));
  return answer.text();
};
const load = async url => {
  const code = await text(url);
  const link = [...code.matchAll(/\/\/[#@] ?sourceMappingURL=(\S+)/g)].at(-1)?.[1];
  if (!link) return null;
  const raw = link.startsWith('data:') ? Buffer.from(link.slice(link.indexOf(',') + 1), /;base64,/.test(link) ? 'base64' : 'utf8').toString() : new URL(link, url).origin === new URL(url).origin ? await text(new URL(link, url)) : '';
  if (!raw) return null;
  return readMap(JSON.parse(raw));
};
const readMap = payload => {
  if (!payload.sections) return new SourceMap(payload);
  const parts = payload.sections.filter(part => part.map).map(({ offset, map }) => ({ ...offset, map }));
  return {
    findEntry(line, column) {
      const part = parts.findLast(each => each.line < line || (each.line === line && each.column <= column));
      if (!part) return {};
      part.read ||= readMap(part.map);
      return part.read.findEntry(line - part.line, line === part.line ? column - part.column : column);
    },
  };
};
const evaluated = async (url, scripts) => {
  const mark = `//# sourceURL=${url}`;
  for (const script of (await scripts()).filter(isLocal).slice(-40).reverse()) {
    const code = await text(script).catch(() => '');
    const at = code.search(new RegExp(mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\\\n|["\'`])'));
    if (at < 0) continue;
    const data = /sourceMappingURL=data:[^,]*;base64,([\w+/=]+)(?:\\n|\s)*$/.exec(code.slice(Math.max(0, code.lastIndexOf('sourceMappingURL=', at)), at))?.[1];
    return data ? readMap(JSON.parse(Buffer.from(data, 'base64').toString())) : null;
  }
  return null;
};
export const forgetMaps = () => maps.clear();
export const pathOf = url => {
  if (/^file:/.test(url)) return decodeURIComponent(new URL(url).pathname);
  const plain = String(url).replace(/^webpack-internal:\/\/\/|^webpack:\/\/[^/]*\/|^turbopack:\/\/\/(\[project\]\/)?/, '').replace(/^\([^)]*\)\//, '');
  try {
    return decodeURIComponent(new URL(plain).pathname).replace(/^\/(@fs\/)?/, match => (match.length > 1 ? '/' : ''));
  } catch {
    return plain.replace(/^\.\//, '').split('?')[0];
  }
};
const nearer = file => (/\/node_modules\//.test(file) ? file.replace(/^.*\/node_modules\//, '') : file.startsWith(process.cwd() + '/') ? file.slice(process.cwd().length + 1) : file);
export const place = async ({ url, line, column = 0 }, scripts) => {
  if (!url) return null;
  const spot = { file: nearer(pathOf(url)), line: line + 1, library: LIBRARY.test(url) };
  const inEval = !!scripts && /^webpack-internal:/.test(url);
  if (spot.library || (!inEval && (!isLocal(url) || !/^https?:/.test(url)))) return spot;
  if (!maps.has(url)) maps.set(url, (inEval ? evaluated(url, scripts) : load(url)).catch(() => null));
  const map = await maps.get(url);
  const entry = map?.findEntry(line, column);
  if (!entry?.originalSource) return spot;
  const file = nearer(pathOf(/^\w+:\/\//.test(entry.originalSource) ? entry.originalSource : inEval ? spot.file : new URL(entry.originalSource, url).href));
  return { file, line: entry.originalLine + 1, library: LIBRARY.test(entry.originalSource) };
};
export const framesIn = message => [...message.matchAll(/^\s+at (?:(?:async )?(.*?) \()?((?:https?|file|webpack-internal|webpack|turbopack):\/\/.*?):(\d+):(\d+)\)?$/gm)].map(([, name = '', url, line, column]) => ({ name, url, line: line - 1, column: column - 1 }));
export const traceText = async (frames, limit = 4, scripts) => {
  const spots = await Promise.all(frames.slice(0, 16).map(async frame => ({ name: frame.name, ...(await place(frame, scripts)) })));
  const own = spots.filter(spot => spot.file && !spot.library);
  return (own.length ? own : spots.filter(spot => spot.file).slice(0, 2)).slice(0, limit).map(({ name, file, line }) => `${name && !/^\(?anonymous/.test(name) ? name.replace(/^Object\./, '') + ' ' : ''}(${file}:${line})`).join(' < ');
};
