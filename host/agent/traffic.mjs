export const pathOf = url => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};
export const TRACKING = /\/(collect|produce|produce_batch|monorail|beacon|rum|track(ing)?|telemetry|analytics|metrics|events?|pixel|logs?|csp-report|cdn-cgi)(\/|$)/i;
const isSensor = path => {
  const parts = path.split('/').filter(Boolean);
  return parts.length > 3 && parts.filter(part => /[a-z]/.test(part) && /[A-Z]/.test(part) && !/^[A-Z]?[a-z]+([A-Z][a-z]+)*$/.test(part)).length >= Math.ceil(parts.length / 2);
};
const REPORTS = /\/(monitoring|sentry|envelope|heartbeats?|keepalive|ping|diagnostics|perf(ormance)?|stats|usage|impressions?|insights|client-?(logs?|errors?|events?))(\/|$)/i;
export const isMedia = url => /\.(ts|m4s|mp4|m4a|m4v|webm|aac|mp3|m3u8|mpd|vtt)$/i.test(url.split(/[?#]/)[0]);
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
export const sentOf = (seen, from, inner) => {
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
export const windowsIn = events => events.filter(each => each.method === 'Page.windowOpen' || each.params?.disposition === 'newTab').map(each => each.params.url);
export const downloadsIn = events => events.filter(each => each.method === 'Page.downloadWillBegin').map(each => ({ guid: each.params.guid, url: each.params.url, name: each.params.suggestedFilename || each.params.url }));
