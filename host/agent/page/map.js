function (options = {}) {
  const started = performance.now();
  document.body?.checkVisibility();
  document.body?.getBoundingClientRect();
  const awake = performance.now();
  const deadline = awake + (options.budget || 45);
  const timing = { layout: awake - started };
  const FILE = /\.(png|jpe?g|svg|webp|gif|css|js|mjs|json|xml|rss|atom|woff2?|mp4|webm|ico|avif|map)$/i;
  const RISKY = /log[-_]?out|sign[-_]?out|unsubscribe|\/delete\b|\/destroy\b|\/revoke\b/i;
  const TRACKING = /^(utm_\w+|ref|ref_\w*|fbclid|gclid|source|campaign|medium|icid|cmp|intcmp|aid|label|sid|srpvid|at_\w+|ns_\w+|experiment_\w+)$/i;
  const CONTROL = 'button,summary,[role=button],[aria-haspopup],[aria-expanded],[popovertarget],[commandfor]';
  const clean = (value, size = 60) => {
    const text = String(value ?? '').replace(/[\u200b-\u200f\ue000-\uf8ff]/g, '').replace(/\s+/g, ' ').trim();
    return text.length > size ? text.slice(0, size - 1).trimEnd() + '…' : text;
  };
  const own = (object, key) => {
    const slot = Object.getOwnPropertyDescriptor(object, key);
    return slot && 'value' in slot ? slot.value : undefined;
  };
  const isPlain = value => {
    const parent = Object.getPrototypeOf(value);
    return parent === null || parent === Object.prototype || Array.isArray(value);
  };
  const labels = location.hostname.split('.');
  const shared = /^(co|com|org|net|ac|gov|edu)\.\w\w$|^(vercel|netlify|web|github|gitlab|pages|herokuapp|onrender|fly|workers)\.(app|io|dev|com)$/.test(labels.slice(-2).join('.')) && !/^(github|gitlab)\.com$/.test(labels.slice(-2).join('.'));
  const alone = labels.length < 2 || /^[\d.]+$|^\[|\.(localhost|test|local)$/.test(location.hostname);
  const site = alone ? location.host : labels.slice(shared ? -3 : -2).join('.');
  const address = value => {
    let url;
    try {
      url = new URL(value, location.href);
    } catch {
      return '';
    }
    if (!/^https?:$/.test(url.protocol) || FILE.test(url.pathname) || RISKY.test(url.pathname + url.search)) return '';
    const near = url.hostname === location.hostname || url.hostname.endsWith('.' + site) || url.hostname === site;
    if (!near) return '';
    for (const [key, content] of [...url.searchParams]) if (TRACKING.test(key) || content.length > 40 || /token|session|key|auth|nonce|csrf|code|state/i.test(key)) url.searchParams.delete(key);
    if (url.search.length > 80) url.search = '';
    const routed = /^#!?\//.test(url.hash) ? url.hash : '';
    return (url.origin === location.origin ? '' : url.origin) + url.pathname + url.search + routed;
  };
  const seen = element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && !element.closest('[aria-hidden=true],[inert]');
  const textOf = element => {
    const parts = [];
    let size = 0;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(), steps = 0; node && size < 60 && steps < 40; node = walker.nextNode(), steps++) {
      const text = node.data.trim();
      if (!text || /^(style|script|title)$/i.test(node.parentElement?.localName || '')) continue;
      parts.push(text);
      size += text.length;
      if (size > 3 && /^(p|small)$/.test(node.parentElement?.nextElementSibling?.localName || '')) break;
    }
    const joined = parts.join(' ');
    return joined.length > 40 && parts[0].length > 3 ? parts[0] : joined;
  };
  const nameOf = element => clean(element.getAttribute('aria-label') || textOf(element) || element.querySelector('img[alt]')?.alt || element.title);
  const areaOf = element => {
    const area = element.closest('nav,header,footer,aside,main,[role=navigation],[role=banner],[role=contentinfo],[role=main],[role=menu],[role=dialog],dialog');
    if (!area) return 'main';
    const role = area.getAttribute('role');
    if (role === 'main' || area.localName === 'main') return 'main';
    if (role === 'contentinfo' || area.localName === 'footer') return 'footer';
    return area.parentElement?.closest('footer') ? 'footer' : area.closest('main') && area.localName !== 'nav' ? 'main' : 'nav';
  };

  const links = new Map();
  let cut = false;
  let scanned = 0;
  const addLink = (to, label, where, area, opener) => {
    const name = FILE.test(label) ? '' : label;
    if (!to || to === location.pathname + location.search) return;
    const known = links.get(to);
    if (!known) links.set(to, { name, where, area, opener: opener || '', count: 1 });
    else {
      known.count++;
      if (!known.name || (known.area === 'main' && area === 'nav' && name)) known.name = name || known.name;
      if (area === 'nav') known.area = 'nav';
      if (where === 'seen') known.where = 'seen';
      known.opener ||= opener || '';
    }
  };

  const all = document.getElementsByTagName('*');
  const refs = new Map();
  for (const control of document.querySelectorAll('[aria-controls],[popovertarget],[commandfor],[data-bs-target],[data-target],[aria-owns]')) {
    const id = (control.getAttribute('aria-controls') || control.getAttribute('popovertarget') || control.getAttribute('commandfor') || control.getAttribute('data-bs-target') || control.getAttribute('data-target') || control.getAttribute('aria-owns') || '').replace(/^#/, '').split(' ')[0];
    if (id && !refs.has(id)) refs.set(id, control);
  }
  const openers = new Map();
  const roots = new Map();
  const hiddenRoot = element => {
    const path = [];
    let top = element;
    for (let climb = element; climb && climb !== document.body; climb = climb.parentElement) {
      if (roots.has(climb)) {
        top = roots.get(climb);
        break;
      }
      path.push(climb);
      const parent = climb.parentElement;
      top = climb;
      if (!parent || seen(parent)) break;
    }
    for (const each of path) roots.set(each, top);
    return top;
  };
  const openerOf = root => {
    if (openers.has(root)) return openers.get(root);
    let found = null;
    if (root.parentElement?.localName === 'details') found = root.parentElement.querySelector('summary');
    for (let climb = root, up = 0; climb && up < 3 && !found; climb = climb.parentElement, up++) if (climb.id) found = refs.get(climb.id);
    if (!found) for (const inner of root.querySelectorAll('[id]')) if ((found = refs.get(inner.id))) break;
    if (!found) {
      const label = root.getAttribute('aria-labelledby') && document.getElementById(root.getAttribute('aria-labelledby').split(' ')[0]);
      if (label?.closest(CONTROL)) found = label.closest(CONTROL);
    }
    for (let climb = root, up = 0; climb?.parentElement && up < 3 && !found; climb = climb.parentElement, up++) {
      const near = [...climb.parentElement.querySelectorAll(CONTROL)].filter(control => !root.contains(control) && seen(control));
      if (near.length > 3) break;
      const before = near.filter(control => control.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (before.length > 1) break;
      found = before[0] || null;
    }
    const name = found && !root.contains(found) ? clean(nameOf(found), 40) : '';
    openers.set(root, name);
    return name;
  };

  for (const link of document.links) {
    if ((++scanned & 31) === 0 && performance.now() > awake + (options.budget || 45) * 0.6) {
      cut = true;
      break;
    }
    const to = address(link.getAttribute('href'));
    if (!to || (link.getAttribute('href') || '').startsWith('#')) continue;
    if (links.size > 1500 && links.has(to) === false) continue;
    if (seen(link)) addLink(to, nameOf(link), 'seen', areaOf(link));
    else {
      const root = hiddenRoot(link);
      addLink(to, nameOf(link), 'hidden', areaOf(link), openerOf(root));
    }
  }
  timing.links = performance.now() - started;

  const forms = [];
  const labelOf = field => clean(field.getAttribute('aria-label') || field.labels?.[0]?.innerText || field.labels?.[0]?.textContent || field.placeholder || field.name || field.id, 40);
  const rulesOf = field => [field.required || field.getAttribute('aria-required') === 'true' ? '*' : '', field.minLength > 0 ? `min ${field.minLength}` : '', field.maxLength > 0 && field.maxLength < 5000 ? `max ${field.maxLength}` : ''].filter(Boolean).join(' ');
  const groups = new Map();
  for (const field of document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')) {
    if (performance.now() > deadline) {
      cut = true;
      break;
    }
    if (seen(field) || field.closest('[class*=cookie i],[id*=cookie i],[id*=onetrust i],[class*=consent i]')) continue;
    if (/^(checkbox|radio|file)$/.test(field.type) && field.labels?.[0] && seen(field.labels[0])) continue;
    const root = hiddenRoot(field);
    if (root === field || /^(option|label)$/.test(root.localName)) continue;
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(field);
  }
  for (const [root, fields] of [...groups].slice(0, 8)) {
    const opener = openerOf(root);
    const named = [...new Set(fields.map(field => [labelOf(field), rulesOf(field)].filter(Boolean).join(' ').replace(' *', '*')))].filter(Boolean);
    if (named.length && opener) forms.push({ opener, fields: named.slice(0, 14), more: Math.max(0, named.length - 14) });
  }
  timing.forms = performance.now() - started;

  const routes = { kind: '', list: [], base: '' };
  const baseOf = value => (typeof value === 'string' && /^\/\w/.test(value) ? value.replace(/\/$/, '') : '');
  const setRoutes = (kind, list, base = '') => {
    const under = baseOf(base);
    if (under) routes.base = under;
    const unique = [...new Set(list.filter(path => typeof path === 'string' && path.length < 140).map(path => (under && !path.startsWith(under) ? under + path : path).replace(/\/+/g, '/').replace(/(.)\/$/, '$1') || '/'))].filter(path => !/_(app|error|document)$|^\/(\d{3}|\*)$|^\/api\//.test(path) && !FILE.test(path));
    if (unique.length > routes.list.length) Object.assign(routes, { kind, list: unique.slice(0, 1500), total: unique.length });
  };
  const flatten = (list, base = '', out = [], depth = 0) => {
    for (const route of list || []) {
      const path = route.path?.startsWith('/') ? route.path : `${base}/${route.path || ''}`;
      if (route.path && !route.redirectTo) out.push(path);
      if (route.children && depth < 8) flatten(route.children, path, out, depth + 1);
    }
    return out;
  };
  if (window.__BUILD_MANIFEST?.sortedPages) setRoutes('next', window.__BUILD_MANIFEST.sortedPages, window.__NEXT_DATA__ && window.next?.router?.basePath);
  if (window.__TSR_ROUTER__?.routesByPath) setRoutes('tanstack', Object.keys(window.__TSR_ROUTER__.routesByPath), window.__TSR_ROUTER__.basepath);
  const manifest = window.__reactRouterManifest?.routes || window.__remixManifest?.routes;
  if (manifest) {
    const pathOf = (route, guard = 0) => (route && guard < 12 ? pathOf(manifest[route.parentId], guard + 1) + (route.path ? '/' + route.path : '') : '');
    setRoutes('react-router', Object.values(manifest).filter(route => route.path && route.hasComponent !== false && route.module).map(route => pathOf(route)));
  }

  const tops = new Set();
  const suffixes = new Set();
  const loose = [];
  const consult = element => {
    for (const key of Object.getOwnPropertyNames(element)) {
      if (key.startsWith('__reactContainer$')) {
        suffixes.add(key.slice(16));
        if (element[key]?.stateNode?.current) tops.add(element[key].stateNode.current);
      } else if (key === '_reactRootContainer') {
        const root = (element[key]?._internalRoot || element[key])?.current;
        if (root) tops.add(root);
      } else if (!suffixes.size && loose.length < 3 && (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$'))) loose.push(element[key]);
      else if (key === '__vue_app__' || key === '__vue__') {
        const router = key === '__vue_app__' ? element.__vue_app__?.config.globalProperties.$router : element.__vue__?.$root?.$options?.router;
        if (router?.getRoutes) setRoutes('vue-router', router.getRoutes().filter(route => !route.redirect).map(route => route.path), router.options?.history?.base);
      }
    }
  };
  consult(document);
  for (const element of all) consult(element);
  if (!tops.size) for (let fiber of loose) {
    for (let guard = 0; fiber.return && guard < 5000; guard++) fiber = fiber.return;
    if (fiber.stateNode?.current) tops.add(fiber.stateNode.current);
  }
  let closures = false;
  const kit = Object.getOwnPropertyNames(window).some(name => name.startsWith('__sveltekit'));
  if (kit || document.querySelector('[ng-version]')) closures = true;
  const ember = window.Discourse?.__container__ || window.Ember?.Namespace?.NAMESPACES?.find(each => each.__container__)?.__container__;
  if (ember) {
    try {
      const names = ember.lookup('router:main')?._routerMicrolib?.recognizer?.names;
      if (names) setRoutes('ember', Object.values(names).map(entry => '/' + entry.segments.filter(part => part.value).map(part => (part.type === 1 ? ':' : part.type === 2 ? '*' : '') + part.value).join('/')));
    } catch {}
  }
  timing.routers = performance.now() - started;

  const schemas = [];
  const resolvers = [];
  let fiberCount = 0;
  if (tops.size) {
    const fibers = [];
    for (const top of tops) {
      const stack = [top];
      while (stack.length && fibers.length < 30000) {
        const fiber = stack.pop();
        fibers.push(fiber);
        if (fiber.sibling) stack.push(fiber.sibling);
        if (fiber.child) stack.push(fiber.child);
      }
    }
    fiberCount = fibers.length;
    const forms = new Set();
    const consider = value => {
      const control = value?._fields && value._options ? value : value?.control?._fields ? value.control : null;
      if (!control || forms.has(control)) return;
      forms.add(control);
      const fields = [];
      const walk = (group, base) => {
        for (const name of Object.keys(group)) {
          const field = group[name];
          if (!field || typeof field !== 'object') continue;
          const rules = field._f;
          if (!rules) {
            walk(field, base + name + '.');
            continue;
          }
          const limit = rule => (rules[rule]?.value ?? rules[rule]);
          fields.push(base + name + (rules.required ? '*' : '') + (rules.minLength ? ` min ${limit('minLength')}` : '') + (rules.maxLength ? ` max ${limit('maxLength')}` : ''));
        }
      };
      walk(control._fields, '');
      const mounted = new Set(fields.map(field => field.split(/[*. ]/)[0]));
      const later = Object.keys(control._defaultValues || {}).filter(name => !mounted.has(name));
      if (typeof control._options.resolver === 'function') resolvers.push(control._options.resolver);
      if (fields.length || later.length) schemas.push({ fields: fields.slice(0, 30), later: later.slice(0, 20), resolver: typeof control._options.resolver === 'function' });
    };
    for (const fiber of fibers) {
      if (fiber.tag === 10) {
        const value = fiber.memoizedProps?.value;
        if (value && typeof value === 'object') {
          if (value.router?.routes && value.router.navigate) setRoutes('react-router', flatten(value.router.routes), value.router.basename);
          else if (value.handleSubmit) {
            consider(value);
            if (value.initialValues) schemas.push({ fields: Object.keys(value.initialValues).slice(0, 30), later: [], resolver: false });
          }
        }
      } else if (fiber.tag === 0 || fiber.tag === 11 || fiber.tag === 15) {
        let hook = fiber.memoizedState;
        for (let guard = 0; hook && typeof hook === 'object' && 'next' in hook && guard < 60; guard++, hook = hook.next) {
          const state = hook.memoizedState;
          if (state && typeof state === 'object') {
            const current = own(state, 'current');
            if (current && typeof current === 'object' && (current._fields || current.control)) consider(current);
          }
        }
      }
    }
    timing.contexts = performance.now() - started;

    const triggerOf = fiber => {
      for (let climb = fiber, up = 0; climb && up < 6; climb = climb.return, up++) {
        const found = [];
        const stack = climb.child ? [climb.child] : [];
        for (let steps = 0; stack.length && steps < 160 && found.length < 5; steps++) {
          const each = stack.pop();
          if (each.sibling) stack.push(each.sibling);
          if (each.tag === 5 && each.stateNode?.matches?.(CONTROL)) found.push(each.stateNode);
          else if (each.child) stack.push(each.child);
        }
        const menus = found.filter(each => each.matches('[aria-haspopup],[aria-expanded]') && seen(each));
        if (found.length > 4 || menus.length > 1) return '';
        if (menus.length) return clean(nameOf(menus[0]), 40);
      }
      return '';
    };
    const visited = new WeakSet();
    const words = (value, depth = 0) => (typeof value === 'string' || typeof value === 'number' ? String(value) : !value || depth > 6 ? '' : Array.isArray(value) ? value.map(each => words(each, depth + 1)).join(' ') : typeof value === 'object' && own(value, 'props') ? words(own(value.props, 'children') ?? own(value.props, 'label') ?? own(value.props, 'title'), depth + 1) : '');
    let visits = 0;
    const tables = [];
    const partly = new Set();
    const weight = new Map();
    const search = (value, fiber, depth) => {
      if (visited.has(value) || depth > 9 || cut) return;
      visited.add(value);
      if ((++visits & 255) === 0 && performance.now() > deadline) {
        cut = true;
        return;
      }
      const isElement = !!own(value, '$$typeof') && !!own(value, 'props');
      if (!isElement && !isPlain(value)) return;
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length && index < 250; index++) if (value[index] && typeof value[index] === 'object') search(value[index], fiber, depth + 1);
        return;
      }
      const holder = isElement ? value.props : value;
      const href = own(holder, 'href') ?? own(holder, 'to') ?? own(holder, 'url') ?? own(holder, 'link') ?? own(holder, 'path');
      if (typeof href === 'string' && href.length < 200 && /^(\/(?!\/)|https?:)/.test(href)) {
        if (/\/[:*]|\[/.test(href)) tables.push(href);
        else {
          const name = clean(['label', 'title', 'name', 'text', 'aria-label'].map(key => own(holder, key)).find(each => typeof each === 'string') || words(own(holder, 'children')), 50);
          const to = name && address(routes.base && href.startsWith('/') && !href.startsWith(routes.base + '/') && own(holder, 'href') === undefined ? routes.base + href : href);
          if (to && !links.has(to)) {
            links.set(to, { name, where: 'unmounted', area: 'nav', opener: fiber, count: 1 });
            weight.set(fiber, (weight.get(fiber) || 0) + 1);
          } else if (to && links.get(to).where === 'seen' && links.get(to).area !== 'footer') partly.add(fiber);
        }
      }
      for (const key of Object.keys(holder)) {
        if (key === '_owner' || key === 'ref' || key === 'store') continue;
        const next = own(holder, key);
        if (next && typeof next === 'object' && !(next instanceof Node)) search(next, fiber, depth + 1);
      }
    };
    for (let index = fibers.length - 1; index >= 0 && !cut; index--) {
      const props = fibers[index].memoizedProps;
      if (props && typeof props === 'object') search(props, fibers[index], 0);
    }
    if (tables.length > 2) setRoutes('react-router', tables);
    const triggers = new Map();
    for (const link of links.values()) {
      if (typeof link.opener !== 'object') continue;
      const fiber = link.opener;
      if (!triggers.has(fiber)) triggers.set(fiber, partly.has(fiber) || weight.get(fiber) > 40 ? '' : triggerOf(fiber));
      if (weight.get(fiber) > 60) link.area = 'data';
      link.opener = triggers.get(fiber);
    }
  }
  if (options.resolvers) return resolvers;
  timing.total = performance.now() - started;
  for (const key of Object.keys(timing)) timing[key] = +timing[key].toFixed(1);
  const kindOf = tops.size ? 'react' : routes.kind === 'vue-router' ? 'vue' : closures ? (kit ? 'sveltekit' : 'angular') : '';
  return {
    site, status: performance.getEntriesByType('navigation')[0]?.responseStatus || 0, origin: location.origin, path: address(location.href) || '/', title: clean(document.title, 80), framework: kindOf, nodes: all.length, fibers: fiberCount, cut,
    links: [...links].map(([to, link]) => [to, link.name, link.where, link.area, link.opener, link.count]),
    routes, base: document.querySelector('base[href]') ? new URL(document.baseURI).pathname.replace(/[^/]*$/, '') : '', forms, schemas, closures: closures && !routes.list.length, timing,
  };
}
