(() => {
  if (globalThis.pageHands) return;

  const reader = globalThis.pageReader;
  const T = reader.tools;
  const { clean, clip, gatherText, roleOf, nameOf, shadowOf, sameOriginDocument, styleOf, reachBox, shellOf, CONTROL_ROLES, CONTROL_SELECTOR, SKIP_TAGS } = T;
  const low = text => clean(text).toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/(\d) ?- ?(?=\d)/g, '$1-').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c-\u201e]/g, '"').replace(/\u2026/g, '...');
  const plain = text => low(text).replace(/\s*\((optional|required)\)\s*\*?$/, '').replace(/([\s:*]|\.{3})+$/g, '').replace(/^[^\p{L}\p{N}]+(?=[\p{L}\p{N}])/u, '');
  const uncounted = text => plain(text).replace(/\s*[(\[]?\d+[)\]]?$/, '');

  const hasBox = element => {
    const box = reachBox(element);
    return box.right > box.left && box.bottom > box.top;
  };
  const rolls = element => {
    for (let node = T.composedParent(element); node && !/^(BODY|HTML)$/.test(node.tagName); node = T.composedParent(node)) {
      if ((node.scrollHeight > node.clientHeight + 2 && /auto|scroll/.test(styleOf(node).overflowY)) || (node.scrollWidth > node.clientWidth + 2 && /auto|scroll/.test(styleOf(node).overflowX))) return true;
    }
    return false;
  };
  let framed = null;
  const frameOf = node => {
    let facts = framed?.get(node);
    if (facts) return facts;
    const style = styleOf(node);
    const position = style.position;
    facts = {
      position,
      parent: T.composedParent(node),
      floats: position === 'absolute' || position === 'fixed',
      anchors: style.transform !== 'none' || style.filter !== 'none' || /paint|layout|strict|content/.test(style.contain),
      clipped: position === 'absolute' && /^rect\((0px|1px)[, ]+(0px|1px)[, ]+(0px|1px)[, ]+(0px|1px)\)$/.test(style.clip),
      narrow: style.overflowX !== 'visible' && (node.offsetWidth <= 2 || node.offsetHeight <= 2) && node.tagName !== 'BODY' && node.tagName !== 'HTML',
    };
    framed?.set(node, facts);
    return facts;
  };
  const inOnePass = work => {
    if (framed) return work();
    framed = new Map();
    try {
      return T.steadily(work);
    } finally {
      framed = null;
    }
  };
  const cutOff = element => {
    const root = element.ownerDocument.documentElement;
    const box = element.getBoundingClientRect();
    const view = element.ownerDocument.defaultView;
    if (view && view.parent !== view && (box.bottom + view.scrollY <= 0 || box.right + view.scrollX <= 0 || ((box.top >= view.innerHeight || box.left >= view.innerWidth) && root.scrollHeight <= view.innerHeight + 2)) && !rolls(element)) return true;
    let afloat = '';
    for (let node = element.type === 'range' ? T.composedParent(element) : element, climbs = 0; node && climbs < 12; climbs++) {
      const facts = frameOf(node);
      const holds = !afloat || facts.anchors || (afloat === 'absolute' && facts.position !== 'static');
      if (facts.clipped) return true;
      if (facts.narrow && node !== element && holds) return true;
      if (holds) afloat = facts.floats ? facts.position : '';
      node = facts.parent;
    }
    return false;
  };
  const trackOf = element => {
    if (element.getAttribute('role') !== 'slider') return element;
    const thumb = reachBox(element);
    const [broad, tall] = [thumb.right - thumb.left, thumb.bottom - thumb.top];
    if (Math.max(broad, tall) >= 80 && (Math.min(broad, tall) >= 40 || Math.max(broad, tall) > 3 * Math.min(broad, tall))) return element;
    const upright = element.getAttribute('aria-orientation') === 'vertical';
    const length = box => (upright ? box.bottom - box.top : box.right - box.left);
    for (let node = T.composedParent(element), climbs = 0; node?.nodeType === 1 && climbs < 4; node = T.composedParent(node), climbs++) {
      if (node.querySelectorAll('[role=slider]').length > 1) break;
      if (length(reachBox(node)) >= Math.max(40, length(thumb) * 3)) return node;
    }
    return element;
  };
  const visible = element => {
    const shown = { visibilityProperty: true, opacityProperty: true };
    if (element.tagName === 'AREA') return !!T.pictureOf(element) && visible(T.pictureOf(element)) && hasBox(element);
    return hasBox(element) && !cutOff(element) && (element.checkVisibility(shown) || (element.getAttribute('role') === 'slider' && trackOf(element) !== element && trackOf(element).checkVisibility(shown)));
  };
  const hoverOnly = element => {
    if (visible(element) || !element.checkVisibility({ visibilityProperty: true }) || !hasBox(element) || cutOff(element)) return false;
    for (let node = element, climbs = 0; node && climbs < 6; node = T.composedParent(node), climbs++) if (styleOf(node).pointerEvents === 'none') return false;
    return true;
  };
  const shown = element => visible(element) || !!shellOf(element) || (element.labels && [...element.labels].some(visible));

  const everything = root => {
    const out = [];
    const visit = node => {
      for (const element of node.querySelectorAll('*')) {
        if (SKIP_TAGS.has(element.tagName)) continue;
        out.push(element);
        const inner = T.innerRoot(element);
        if (inner) visit(inner);
      }
    };
    visit(root);
    return out;
  };

  const animating = () => {
    let rest = 0;
    for (const animation of document.getAnimations()) {
      if (animation.playState !== 'running') continue;
      const { endTime } = animation.effect?.getComputedTiming() || {};
      if (endTime <= 1200) rest = Math.max(rest, endTime - (animation.currentTime || 0));
    }
    return Math.round(rest);
  };
  let presses = 0;
  let moves = 0;
  let keys = 0;
  const hearAll = (view, depth = 0) => {
    hear(view);
    if (depth < 4) for (const element of everything(view.document)) if (element.tagName === 'IFRAME' && sameOriginDocument(element)?.defaultView) hearAll(sameOriginDocument(element).defaultView, depth + 1);
  };
  const heardSoFar = () => {
    hearAll(window);
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
    return { moves, keys, presses, elsewhere: focused?.tagName === 'IFRAME' && !sameOriginDocument(focused) };
  };
  let spots = [];
  const openSpots = () => {
    spots = [];
    for (const [left, top] of [[0.5, 0.5], [0.2, 0.3], [0.8, 0.3], [0.3, 0.8], [0.7, 0.8], [0.5, 0.05], [0.03, 0.5], [0.97, 0.5], [0.5, 0.97]]) {
      const point = [Math.round(innerWidth * left), Math.round(innerHeight * top)];
      const element = T.hitAt(...point);
      if (element && !/^(IFRAME|FRAME|OBJECT|EMBED)$/.test(element.tagName) && spots.length < 3) spots.push({ point, element, before: element.matches(':hover') });
    }
    return spots.map(each => each.point);
  };
  const hovered = index => !!spots[index] && !spots[index].before && spots[index].element.matches(':hover');
  const taps = [];
  const tapped = event => {
    if (!event.isTrusted) return;
    taps.push({ t: Date.now(), k: event.type === 'keydown' ? 'key:' + event.key : event.type });
    if (taps.length > 400) taps.shift();
  };
  for (const kind of ['pointerdown', 'click', 'auxclick', 'contextmenu', 'keydown', 'drop']) addEventListener(kind, tapped, { capture: true, passive: true });
  const tapsSince = time => taps.filter(tap => tap.t >= time).map(tap => tap.k);
  const traffic = time => performance.getEntriesByType('resource').filter(entry => /^(fetch|xmlhttprequest|beacon)$/.test(entry.initiatorType) && performance.timeOrigin + entry.startTime >= time).slice(-20).map(entry => ({ url: entry.name, status: entry.responseStatus || 0 }));
  const birth = () => ({ at: performance.timeOrigin, kind: performance.getEntriesByType('navigation')[0]?.type || '', url: location.href, title: document.title });
  let pressed = null;
  let pressedAt = null;
  let released = null;
  let clicked = 0;
  let pressedLook = '';
  let pressedNear = '';
  let answeredPress = false;
  let leftField = false;
  let pressedPath = new WeakSet();
  let cancelled = false;
  const wasCancelled = () => cancelled;
  const wasRedrawn = () => !!pressed && !pressed.deref()?.isConnected;
  const nearWords = node => {
    const start = node.closest?.(CONTROL_SELECTOR) || node;
    let around = start;
    for (let climbs = 0; around.parentElement && around.parentElement !== around.ownerDocument.body && climbs < 8 && around.textContent.length < start.textContent.length + 20; climbs++) around = around.parentElement;
    return around.textContent.slice(0, 4000);
  };
  let pressSpot = [0, 0];
  const within = (box, [x, y]) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  const editorOver = element => {
    const field = deepActive();
    if (!field?.matches('input,textarea,select,[contenteditable]') || element.contains(field) || field.contains(element) || !visible(field)) return false;
    const [own, box] = [element.getBoundingClientRect(), field.getBoundingClientRect()];
    if (!pressSpot || !within(own, pressSpot) || !within(own, T.middleOf(box))) return false;
    return !T.accepts({ element }, T.hitAt(...pressSpot));
  };
  const tookPress = (element, target) => {
    if (!pressedPath.has(element) && !pressedPath.has(target)) return false;
    if (styleOf(element).pointerEvents === 'none' || element.matches(':disabled') || element.closest('[inert]')) return true;
    const [x, y] = T.middleOf(reachBox(target || element));
    const over = x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight && T.hitAt(x, y);
    return !!over && !T.accepts({ element, target }, over) && !T.composedContains(over, element);
  };
  const strayed = (id, before) => {
    if (presses === before) return '';
    let element;
    try {
      element = alive(id);
    } catch {
      return released ? 'gone' : '';
    }
    if (tookPress(element, T.record(id)?.target?.deref())) return '';
    const hit = pressed?.deref();
    if (hit?.isConnected && element.matches('canvas,video,svg') && styleOf(element).pointerEvents === 'none' && T.composedContains(hit, element)) return '';
    if (hit?.isConnected && T.composedContains(hit, element) && T.handsDown(element, hit) && within(element.getBoundingClientRect(), pressSpot)) return '';
    if (editorOver(element)) return '';
    if (hit && !hit.isConnected && !clicked && (answeredPress === 'up' || (answeredPress === 'down' && nearWords(element) !== pressedNear))) return '';
    if (hit && !hit.isConnected && !clicked && pressedLook && element.outerHTML.includes(pressedLook)) return 'a spot that was just being redrawn';
    if (released) return element.getAttribute('aria-expanded') === 'true' ? '' : 'empty space';
    if (!hit?.isConnected || T.isCardVeil(hit, T.record(id)?.target?.deref() || element) || T.accepts({ element, target: T.record(id)?.target?.deref() }, hit) || (shadowOf(hit) && T.composedContains(hit, element))) return '';
    const other = hit.closest(CONTROL_SELECTOR);
    return other ? clip(nameOf(other, roleOf(other)), 40) || 'another control' : 'empty space';
  };
  let activity = 0;
  let dragStarts = 0;
  let prints = 0;
  const printsAsked = () => prints && (prints = 0, true);
  const heard = new WeakSet();
  const entered = new Set();
  const unsent = () => [...entered].some(element => element.isConnected && !element.matches('[type=search],[role=searchbox]') && (/^(checkbox|radio)$/.test(element.type) || clean(element.value ?? element.innerText)));
  const hear = view => {
    if (heard.has(view.document)) return;
    heard.add(view.document);
    view.addEventListener('click', event => {
      if (!event.isTrusted) return;
      clicked++;
      setTimeout(() => (cancelled ||= event.defaultPrevented));
      const down = pressed?.deref();
      const now = down?.isConnected && event.target?.getBoundingClientRect && pressedAt && down.getBoundingClientRect();
      released = now && now.width + now.height > 0 && Math.hypot(now.left - pressedAt.left, now.top - pressedAt.top) > 8 && !T.composedContains(down, event.target) && T.composedContains(event.target, down);
    }, { capture: true, passive: true });
    view.addEventListener('pointerdown', event => {
      if (!event.isTrusted) return;
      presses++;
      const down = event.composedPath()[0]?.nodeType === 1 ? event.composedPath()[0] : event.target;
      pressed = new WeakRef(down);
      pressSpot = [event.clientX, event.clientY];
      pressedAt = down.getBoundingClientRect?.();
      pressedLook = down.outerHTML?.slice(0, 3000);
      pressedNear = down.nodeType === 1 ? nearWords(down) : '';
      clicked = 0;
      cancelled = false;
      pressedPath = new WeakSet(event.composedPath());
      for (const [node, shift] of displaced) shift.left = [node.scrollLeft, node.scrollTop];
      released = null;
      answeredPress = leftField = false;
      setTimeout(() => (answeredPress ||= !down.isConnected && !leftField && 'down'), 20);
    }, { capture: true, passive: true });
    view.addEventListener('input', event => entered.add(event.composedPath()[0]), { capture: true, passive: true });
    for (const kind of ['change', 'blur']) view.addEventListener(kind, () => (leftField ||= !!pressed?.deref()?.isConnected), { capture: true, passive: true });
    view.addEventListener('pointerup', event => {
      if (event.isTrusted && pressed?.deref()?.isConnected) answeredPress = 'up';
    }, { capture: true, passive: true });
    view.addEventListener('pointermove', () => moves++, { capture: true, passive: true });
    view.addEventListener('keydown', () => keys++, { capture: true, passive: true });
    for (const kind of ['input', 'change', 'play', 'pause', 'volumechange', 'ratechange', 'seeking', 'fullscreenchange', 'toggle', 'close']) view.addEventListener(kind, () => activity++, { capture: true, passive: true });
    view.addEventListener('beforeprint', () => prints++, { capture: true });
    view.addEventListener('dragstart', event => setTimeout(() => event.defaultPrevented || dragStarts++), { capture: true });
  };
  hear(window);
  const hearAround = id => {
    if (!id) return;
    for (let view = alive(id).ownerDocument.defaultView; view && view !== window; view = view.parent) hear(view);
  };
  const behind = { open: false, known: new WeakSet(), fresh: [], told: new WeakSet() };
  const lookBehind = modal => {
    if (!modal) {
      behind.open = false;
      behind.fresh = [];
      return [];
    }
    const outside = everything(document).filter(element => !T.composedContains(modal, element) && !T.composedContains(element, modal));
    const added = behind.open ? outside.filter(element => !behind.known.has(element)) : [];
    if (!behind.open || added.length > 80) {
      for (const element of outside) behind.known.add(element);
      behind.open = true;
      behind.fresh = [];
    } else behind.fresh = added;
    return behind.fresh;
  };
  let memo = { mutations: -1 };
  const refresh = () => {
    T.freshCache();
    memo = { mutations: -1 };
  };
  const world = () => {
    const now = performance.now();
    if (memo.mutations === reader.mutations() && memo.url === location.href && memo.marks === reader.markListeners('click', []) && now - memo.at < Math.max(memo.moving ? 40 : 500, memo.cost * 3)) return memo;
    T.freshCache();
    const modal = T.modal();
    memo = { at: now, moving: animating() > 0, mutations: reader.mutations(), url: location.href, marks: reader.markListeners('click', []), modal, all: modal ? [...new Set(everything(modal).concat([...new Set([...T.companionsOf(modal), ...T.riders(modal)])].flatMap(rider => [rider, ...everything(rider)]), lookBehind(modal)))] : everything(document).concat(lookBehind(null)), long: new Set() };
    memo.at = performance.now();
    memo.cost = memo.at - now;
    return memo;
  };
  const nestedControl = node => node.matches(CONTROL_SELECTOR) || T.toggleKind(node);
  const ownText = element => {
    let out = '';
    const visit = node => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) out += child.nodeValue;
        else if (child.nodeType === 1 && !SKIP_TAGS.has(child.tagName) && !nestedControl(child) && styleOf(child).display !== 'none') {
          out += ' ';
          visit(child);
          out += ' ';
        }
        if (out.length > 400) return;
      }
    };
    visit(element);
    return clip(clean(out), 200);
  };
  const kindOf = element => {
    const role = roleOf(element);
    if (element.matches(T.CODE_BOX)) return 'code editor';
    if (element.closest('.CodeMirror,.monaco-editor,.ace_editor') && T.inCode(element)) return '';
    if (CONTROL_ROLES.has(role)) return role;
    if (T.MAP_BOX.test(element.getAttribute('class') || '')) return 'map';
    if (T.isBoard(element)) return 'drawing';
    if (T.hasMenu(element)) return 'right-click area';
    if (/^(HTML|BODY|IFRAME)$/.test(element.tagName) || (element.tagName === 'LABEL' && element.control)) return '';
    const toggle = T.toggleKind(element);
    if (toggle && (styleOf(element).cursor === 'pointer' || T.hasClickListener(element) || T.drawnOff(element))) return toggle;
    const cursor = styleOf(element).cursor;
    const parent = element.parentElement;
    const outer = parent ? styleOf(parent).cursor : '';
    if (element.draggable && !/^(IMG|A)$/.test(element.tagName)) return 'draggable';
    if (T.isSplitter(element)) return 'resize handle';
    if (T.hasClickListener(element) || (cursor === 'pointer' && outer !== 'pointer') || T.isRoving(element)) return 'clickable';
    if (/^(grab|move)$/.test(cursor) && !/^(grab|move)$/.test(outer)) return 'draggable';
    if (cursor === 'pointer' && T.looksLinked(element) && ![...element.querySelectorAll(T.LOOSE_LINK)].some(T.looksLinked)) return element.tagName === 'A' ? 'link' : 'clickable';
    return '';
  };
  const nameFor = (element, role) => ((role === 'clickable' || role === 'draggable') && !element.hasAttribute('aria-label') ? (role === 'clickable' && T.dropdownOf(element)?.label) || ownText(element) || nameOf(element, role) : nameOf(element, role));
  let pool = null;
  const hiddenControls = () => {
    const now = world();
    now.hidden ||= inOnePass(() => now.all.filter(element => !shown(element) && !hoverOnly(element) && !element.closest('[inert]') && element.type !== 'hidden').map(element => ({ element, role: kindOf(element) })).filter(item => item.role).map(item => ({ ...item, name: nameFor(item.element, item.role) })).filter(item => item.name));
    return now.hidden;
  };
  const hostOf = element => {
    for (let node = T.composedParent(element); node && node.nodeType === 1 && !/^(BODY|HTML)$/.test(node.tagName); node = T.composedParent(node)) if (visible(node) && node.getBoundingClientRect().height > 8) return node;
    return null;
  };
  const openerOf = element => {
    for (let node = element; node && node.nodeType === 1 && node !== document.body; node = T.composedParent(node)) {
      if (node.tagName === 'DETAILS' && !node.open) return node.querySelector('summary');
      const by = node.id && [...document.querySelectorAll('[aria-controls],[data-target],[data-bs-target],a[href^="#"]')].find(each => ['aria-controls', 'data-target', 'data-bs-target', 'href'].some(name => (each.getAttribute(name) || '').split(' ').some(part => part.replace(/^#/, '') === node.id)));
      if (by && visible(by)) return by;
      const before = node.previousElementSibling;
      const lead = before?.matches('[aria-expanded],[aria-haspopup]') ? before : before?.querySelector?.('[aria-expanded],[aria-haspopup]');
      if (lead && visible(lead) && !visible(node)) return lead;
    }
    return null;
  };
  const hiddenMatch = target => {
    let found = [];
    pool = hiddenControls();
    try {
      found = candidates(target).filter(item => pool.includes(item) || pool.some(each => each.element === item.element));
    } catch {} finally {
      pool = null;
    }
    if (!found.length) return null;
    if (target.which === 'last') found = found.slice(-1);
    else if (target.which) found = found.slice(target.which === 'first' ? 0 : target.which - 1).slice(0, 1);
    const [{ element, name, role }] = found;
    const host = hostOf(element);
    const opener = openerOf(element);
    return { n: found.length, name: clip(name, 60), role, host: host && idOf({ element: host, role: 'text', name: '' }), opener: opener && describe({ element: opener, role: kindOf(opener) || 'button', name: nameFor(opener, kindOf(opener) || 'button') }), places: found.length > 1 ? found.slice(0, 6).map(item => T.rowContext(item.element, item.name) || T.sectionOf(item.element, item.name)).filter(Boolean) : [] };
  };
  const pathInside = (id, [fromX, fromY], [toX, toY]) => {
    const element = alive(id);
    let holder = element;
    while (holder && !T.composedContains(holder, T.hitAt(fromX, fromY))) holder = T.composedParent(holder);
    if (!holder || /^(BODY|HTML|MAIN)$/.test(holder.tagName)) return null;
    const keeps = stops => {
      let [x, y] = [fromX, fromY];
      for (const [nextX, nextY] of stops) {
        for (let step = 1; step <= 10; step++) {
          const hit = T.hitAt(x + ((nextX - x) * step) / 10, y + ((nextY - y) * step) / 10);
          if (!hit || !T.composedContains(holder, hit)) return false;
        }
        [x, y] = [nextX, nextY];
      }
      return true;
    };
    return [[[toX, toY]], [[toX, fromY], [toX, toY]], [[fromX, toY], [toX, toY]]].find(keeps) || [[toX, toY]];
  };
  const hiddenHost = id => {
    const host = hostOf(alive(id));
    return host && idOf({ element: host, role: 'text', name: '' });
  };
  const isSpare = element => {
    const box = element.getBoundingClientRect();
    return (box.right + scrollX <= 0 || box.bottom + scrollY <= 0) && element.ownerDocument === document && element !== document.activeElement && !element.labels?.length && !element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby');
  };
  const controls = () => {
    if (pool) return pool;
    const now = world();
    if (!now.controls) {
      const began = performance.now();
      now.controls = [];
      inOnePass(() => {
        for (const element of now.all) {
          const role = kindOf(element);
          if (!role && element.matches('[role=group]') && shown(element) && nameOf(element, 'group') && partsIn(element).length) now.controls.push({ element, role: 'date', name: nameOf(element, 'group') });
          if (!role || !(shown(element) || hoverOnly(element))) continue;
          if (element.tagName === 'TEXTAREA' && isSpare(element)) continue;
          const items = role === 'clickable' && T.hasClickListener(element) ? T.itemsOf(element) : [];
          if (!items.length) now.controls.push({ element, role, name: nameFor(element, role) });
          for (const item of items) if (!kindOf(item) && !item.querySelector(CONTROL_SELECTOR) && shown(item)) now.controls.push({ element: item, role, name: nameFor(item, role) });
        }
      });
      now.at = performance.now();
      now.cost += now.at - began;
    }
    return now.controls;
  };
  const idOf = item => T.idFor(item.element, item.role, clip(item.name || '', 200), undefined, controls().filter(other => other.role === item.role && other.name === item.name).length <= 1);

  const bare = name => clean(name || '').replace(/ [([]?\d[\d.,]*\+?[)\]]?$/, '');
  const standsAt = new Map();
  const repeatedAmong = node => [...node.parentElement.children].some(other => {
    if (other === node || other.tagName !== node.tagName) return false;
    const [one, two] = [node, other].map(each => each.id.replace(/\d+/g, ''));
    if (one && two && one !== two) return false;
    return !node.classList.length || !other.classList.length ? node.classList.length === other.classList.length : [...node.classList].some(name => other.classList.contains(name));
  });
  const pathTo = element => {
    const steps = [];
    let single = true;
    for (let node = element; node.parentElement && node !== document.body; node = node.parentElement) {
      if (node !== element && repeatedAmong(node)) single = false;
      steps.unshift({ tag: node.tagName, at: [...node.parentElement.children].indexOf(node), of: node.parentElement.childElementCount });
    }
    return document.body.contains(element) ? { steps, single } : null;
  };
  const follow = ({ steps, single }) => {
    let node = document.body;
    for (const [depth, { tag, at, of }] of steps.entries()) {
      if (steps.length - depth <= 3 && node.childElementCount !== of) return null;
      node = node.children[at];
      if (node?.tagName !== tag || (single && depth < steps.length - 1 && repeatedAmong(node))) return null;
    }
    return node;
  };
  const notePlace = (id, element) => standsAt.set(id, (path => (path?.single ? path : null))(pathTo(element)));
  const prime = ids => {
    for (const id of ids) {
      if (!standsAt.has(id)) standsAt.set(id, null);
      try {
        alive(id);
      } catch {}
    }
  };
  const inItsPlace = (id, record) => {
    const path = standsAt.get(id);
    const node = path && record.name ? follow(path) : null;
    if (!node) return null;
    const item = controls().find(each => each.element === node);
    if (!item || item.role !== record.role || clean(item.name) !== clean(record.name) || (node.getAttribute('href') || '') !== record.href || T.stoodBeside(node, record)) return null;
    return [...node.parentElement.children].some(other => other !== node && controls().some(each => each.element === other && each.role === item.role && each.name === item.name)) ? null : node;
  };
  const placeTaken = id => {
    const record = T.record(id);
    if (!record) return '';
    const kin = controls().filter(item => item.role === record.role && visible(item.element));
    const counted = uncounted(record.name || '') ? kin.filter(item => uncounted(item.name) === uncounted(record.name)) : [];
    const there = counted.length === 1 ? counted : kin.filter(item => T.sameSpot(item.element, record));
    return there.length === 1 ? describeAll(there)[0] : '';
  };
  const alive = id => {
    const element = seek(id);
    if (standsAt.has(id)) notePlace(id, element);
    return element;
  };
  const seek = id => {
    try {
      return reader.resolve(id);
    } catch (error) {
      const record = T.record(id);
      if (!record || record.replacedBy || !/gone from the page/.test(error.message)) throw error;
      T.freshCache();
      const settled = T.atSpot(record);
      if (settled && (record.role === 'scroll' || record.role === 'heading' || T.aroundOf(settled, '') === record.around)) {
        T.rebind(id, settled);
        return settled;
      }
      const counted = /\p{L}/u.test(bare(record.name)) && bare(record.name) !== clean(record.name) ? controls().filter(item => item.role === record.role && bare(item.name) === bare(record.name)) : [];
      if (counted.length === 1 && (record.role === 'tab' || counted[0].element.closest('nav,aside,header,[role=navigation],[role=complementary],[role=banner],[role=tablist]')) && T.sameSpot(counted[0].element, record) && (counted[0].element.getAttribute('href') || '') === record.href) {
        T.rebind(id, counted[0].element);
        return counted[0].element;
      }
      const same = (/^(row|listitem)$/.test(record.role) ? rowsOf(record.role) : controls()).filter(item => item.role === record.role && !T.stoodBeside(item.element, record) && (record.name ? clean(item.name) === clean(record.name) : T.aroundOf(item.element, '') === record.around) && (item.element.getAttribute('href') || '') === record.href);
      const placed = record.row ? same.filter(item => T.rowContext(item.element, item.name) === record.row) : same.length > 1 || record.twin ? same.filter(item => T.sectionOf(item.element, item.name) === record.section) : same;
      const match = record.twin || placed.length > 1 ? placed.filter(item => record.around && T.aroundOf(item.element, record.name && item.name) === record.around) : placed;
      const found = match.length === 1 ? match[0].element : inItsPlace(id, record);
      if (!found) throw error;
      T.rebind(id, found);
      return found;
    }
  };

  const surroundings = (element, name) => {
    let best = '';
    for (let node = element.parentElement, climbs = 0; node && climbs < 6; node = node.parentElement, climbs++) {
      if (memo.long?.has(node)) break;
      const text = clean(node.innerText);
      if (text.length > 220) {
        memo.long?.add(node);
        break;
      }
      if (text !== name) best = text;
    }
    return clip(best, 140);
  };
  const typedIn = node => [...(node.querySelectorAll?.('input:not([type=password],[type=hidden],[type=checkbox],[type=radio]),textarea') || [])].map(field => field.value).join(' ');
  const closeness = (element, words, textOf = node => node.innerText || '') => {
    for (let node = element, climbs = 1; node && climbs < 11 && !/^(MAIN|BODY|HTML)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      if (low((node.getAttribute?.('aria-label') || '') + ' ' + textOf(node)).includes(words)) return { climbs, node };
    }
    return null;
  };
  const chosen = element => {
    const current = element.getAttribute('aria-current');
    return element.getAttribute('aria-selected') === 'true' || (!!current && current !== 'false') || / active(?= |$)/.test(T.renderEntry({ element, role: kindOf(element) || 'clickable', name: '', record: { id: '' } }, ''));
  };
  const states = {
    checked: element => T.isOn(element), on: element => T.isOn(element) || chosen(element), selected: element => T.isOn(element) || chosen(element),
    unchecked: element => !T.isOn(element), off: element => !T.isOn(element) && !chosen(element),
    disabled: element => element.matches(':disabled') || !!element.closest('[aria-disabled=true]') || T.drawnOff(element),
    enabled: element => !states.disabled(element),
    expanded: element => element.getAttribute('aria-expanded') === 'true' || !!T.foldOf(element)?.open, collapsed: element => element.getAttribute('aria-expanded') === 'false' || T.foldOf(element)?.open === false,
    empty: element => !String(element.value ?? element.innerText ?? '').trim(), filled: element => !states.empty(element),
  };

  const FIELDS = ['textbox', 'searchbox', 'combobox', 'spinbutton', 'date', 'color', 'code editor', 'select', 'slider'];
  const PRESSED = ['button', 'clickable', 'link', 'menuitem', 'tab', 'option', 'menuitemradio', 'menuitemcheckbox', 'treeitem', 'combobox', 'select', 'cell', 'switch', 'file'];
  const TICKED = ['checkbox', 'switch', 'radio', 'menuitemcheckbox', 'menuitemradio', 'option', 'button'];
  const SAME_ROLE = { input: 'textbox', textarea: 'textbox', field: 'textbox', text: 'textbox', textfield: 'textbox', 'text field': 'textbox', 'text box': 'textbox', 'text input': 'textbox', editor: 'textbox', edit: 'textbox', email: 'textbox', password: 'textbox', search: 'searchbox', 'search box': 'searchbox', 'search field': 'searchbox', number: 'spinbutton', 'number input': 'spinbutton', stepper: 'spinbutton', dropdown: 'select', 'drop-down': 'select', list: 'select', 'select box': 'select', picker: 'select', autocomplete: 'combobox', toggle: 'switch', 'toggle button': 'switch', 'check box': 'checkbox', 'radio button': 'radio', radiobutton: 'radio', btn: 'button', submit: 'button', 'menu button': 'button', 'icon button': 'button', icon: 'button', anchor: 'link', a: 'link', 'menu item': 'menuitem', range: 'slider', datepicker: 'date', 'date picker': 'date', time: 'date', card: 'clickable', upload: 'file', splitter: 'resize handle', separator: 'resize handle' };
  const SEARCHY = /search|find|such|recherch|busca|cerca|zoek|traži|pretra|sök|søg|søk|hledat|hľada|szuka|keres|ara\b|поиск|検索|搜索|搜尋|검색/i;
  const searchy = element => element.type === 'search' || SEARCHY.test([element.name, element.id, element.placeholder, element.getAttribute('aria-label')].join(' ')) || !!element.closest('search,[role=search]');
  const ALIKE = { canvas: ['canvas', 'drawing', 'map'], drawing: ['drawing', 'canvas'], button: ['button', 'clickable', 'link', 'menuitem', 'tab'], link: ['link', 'clickable', 'button'], clickable: ['clickable', 'button', 'link'], tab: ['tab', 'clickable', 'button', 'link'], textbox: ['textbox', 'code editor', 'searchbox', 'combobox', 'spinbutton', 'date'], checkbox: ['checkbox', 'switch'], switch: ['switch', 'checkbox'], select: ['select', 'combobox', 'button', 'clickable'], combobox: ['combobox', 'select', 'textbox', 'clickable', 'button'], option: ['option', 'menuitem', 'clickable'], menuitem: ['menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'clickable', 'button'], menuitemcheckbox: ['menuitemcheckbox', 'menuitemradio', 'menuitem', 'checkbox'], menuitemradio: ['menuitemradio', 'menuitemcheckbox', 'menuitem', 'radio'] };
  const widely = role => [FIELDS, PRESSED, TICKED].filter(list => list.includes(role)).flat();
  let tier = 0;
  const matchText = (items, wanted, textOf, exact) => {
    const query = plain(wanted) || low(wanted);
    const tiers = [
      text => low(text) === low(wanted),
      text => plain(text) === query,
      text => uncounted(text) === query || uncounted(clean(text).replace(/^\p{Lu}\s+(?=\p{Lu})/u, '')) === query,
      text => plain(text).startsWith(query) && !/[\p{L}\p{N}]/u.test(plain(text)[query.length] || ' '),
      text => (' ' + low(text)).split(query).slice(0, -1).some(before => !/[\p{L}\p{N}]$/u.test(before)),
      text => query.length > 3 && low(text).includes(query),
    ];
    for (const fits of exact ? tiers.slice(0, 1) : tiers) {
      const found = items.filter(item => fits(textOf(item)));
      tier = tiers.indexOf(fits);
      if (found.length) return found;
    }
    return [];
  };
  const isField = item => FIELDS.includes(item.role) || (/^(clickable|button)$/.test(item.role) && (!!T.dropdownOf(item.element) || /[▾▼⌄⏷]|expand_more|arrow_drop_down|unfold_more/.test(item.element.textContent) || /^(listbox|true|menu|dialog)$/.test(item.element.getAttribute('aria-haspopup') || '') || /select|dropdown|combo/i.test(item.element.getAttribute('class') || '')));
  const labelOf = element => {
    for (let node = element, climbs = 0; node?.parentElement && climbs < 4 && !/^(FORM|MAIN|BODY|TR|LI)$/.test(node.tagName); node = node.parentElement, climbs++) {
      for (let other = node.previousElementSibling, steps = 0; other && steps < 3; other = other.previousElementSibling, steps++) {
        if (other.matches(CONTROL_SELECTOR) || other.querySelector(CONTROL_SELECTOR)) return '';
        const text = visible(other) ? clean(other.innerText) : '';
        if (text) return text.length <= 80 ? text : '';
      }
    }
    return '';
  };
  const rowsOf = role => {
    const wanted = role === 'row' ? 'tr,[role=row]' : 'li,[role=listitem],article,[role=article]';
    return world().all.filter(element => element.matches(wanted) && visible(element)).map(element => ({ element, role, name: T.rowLabel(element), text: clean([element.innerText, ...[...element.querySelectorAll('input:not([type=password],[type=hidden],[type=checkbox],[type=radio]),textarea')].map(field => field.value)].join(' ')) }));
  };
  const LANDMARKS = { main: 'main', nav: 'navigation', navigation: 'navigation', header: 'banner', footer: 'contentinfo', aside: 'complementary', dialog: 'dialog', form: 'form', table: 'table', menu: 'menu', listbox: 'listbox', grid: 'grid', treegrid: 'treegrid', toolbar: 'toolbar', body: 'body' };
  const TABLES = ['table', 'grid', 'treegrid'];
  const titleOf = element => clean(element.getAttribute('aria-label') || T.textOfIds(element, 'aria-labelledby') || '');
  const panels = now => {
    const floating = now.all.filter(element => styleOf(element).position === 'fixed' && visible(element) && element.offsetWidth >= 200 && element.offsetHeight >= Math.min(200, innerHeight * 0.3));
    return floating.filter(element => {
      if (floating.some(other => other !== element && T.composedContains(other, element))) return false;
      const box = element.getBoundingClientRect();
      const hit = T.hitAt((Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2, (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2);
      return hit && T.composedContains(element, hit) && clean(element.innerText);
    });
  };
  const blocksAround = (text, role) => {
    const found = [];
    for (const { element } of byVisibleText(text)) {
      const own = clean(element.innerText).length;
      for (let node = element, climbs = 0; node?.parentElement && climbs < 8 && !/^(BODY|MAIN|FORM)$/.test(node.tagName); node = node.parentElement, climbs++) {
        if (clean(node.innerText).length <= own) continue;
        const box = node.getBoundingClientRect();
        const alike = [...node.parentElement.children].filter(other => other !== node && other.tagName === node.tagName && other.classList[0] === node.classList[0] && visible(other));
        if (!alike.some(other => (place => place.top >= box.bottom - 2 || place.bottom <= box.top + 2)(other.getBoundingClientRect()))) continue;
        if (!found.includes(node)) found.push(node);
        break;
      }
    }
    return found.map(element => ({ element, role, name: T.rowLabel(element), text: clean(element.innerText), guess: `nothing with "${clip(text, 40)}" is marked as a ${role}, so the smallest repeated block around it was read` }));
  };
  const ownWords = element => clean([...element.childNodes].map(node => (node.nodeType === 3 ? node.data : '')).join(' '));
  const madeAppear = () => {
    if (!offered?.words) return null;
    const fresh = world().all.filter(element => !offered.words.has(ownWords(element)) && visible(element));
    if (!fresh.length) return null;
    const afloat = element => {
      for (let node = element; node?.nodeType === 1 && !/^(BODY|HTML)$/.test(node.tagName); node = T.composedParent(node)) if (/absolute|fixed/.test(styleOf(node).position) || node.matches('dialog,[popover]')) return node;
      return null;
    };
    const floating = [...new Set(fresh.map(afloat).filter(Boolean))].filter(box => controls().some(item => T.composedContains(box, item.element)));
    if (floating.length === 1) return floating[0];
    let box = fresh[0];
    while (box && !fresh.every(element => T.composedContains(box, element))) box = T.composedParent(box);
    const words = fresh.reduce((sum, element) => sum + ownWords(element).length, 0);
    return box?.nodeType === 1 && !/^(BODY|HTML|MAIN)$/.test(box.tagName) && words * 2 > clean(box.innerText).length && controls().some(item => T.composedContains(box, item.element)) ? box : null;
  };
  const landmarks = name => {
    const now = world();
    if (name === 'dialog' && now.modal) return [now.modal];
    if (name === 'body') return [now.modal || document.body];
    const inRole = role => now.all.filter(element => roleOf(element) === role && (visible(element) || styleOf(element).display === 'contents'));
    let found = inRole(LANDMARKS[name]);
    if (!found.length && TABLES.includes(name)) found = now.all.filter(element => TABLES.includes(roleOf(element)) && visible(element));
    if (name === 'dialog' && !found.length) return panels(now);
    if (name === 'main') found = found.filter(element => !found.some(other => other !== element && T.composedContains(other, element)));
    if (name !== 'main' || now.modal) return !found.length && name === 'main' ? [document.body] : found;
    const size = element => clean(element.innerText).length;
    const biggest = found.reduce((best, element) => Math.max(best, size(element)), 0);
    return !found.length || biggest < 400 && size(document.body) > biggest * 4 + 400 ? [document.body] : found;
  };
  const FITS = {
    type: ({ element, role }) => element.tagName !== 'SELECT' && (element.matches('input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file],[type=image]),textarea') || element.isContentEditable || T.TEXT_INPUT_ROLES.has(role) || role === 'slider' || role === 'code editor'),
    check: ({ role }) => T.TOGGLE_ROLES.has(role),
    select: ({ element, role }) => element.tagName === 'SELECT' || role === 'combobox' || role === 'select' || element.hasAttribute('aria-haspopup') || !!T.dropdownOf(element),
  };
  const titled = element => {
    const own = element && clean(element.innerText);
    if (!own || own.length > 80) return null;
    for (let node = T.composedParent(element), climbs = 0; node && climbs < 5 && !/^(BODY|MAIN|HTML)$/.test(node.tagName); node = T.composedParent(node), climbs++) if (clean(node.innerText).length > own.length + 1) return node;
    return null;
  };
  const leadOf = element => {
    for (let node = element, climbs = 0; node && climbs < 5 && !/^(BODY|MAIN|HTML|FORM)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      for (let before = node.previousSibling; before; before = before.previousSibling) {
        const text = clean(before.nodeType === 3 ? before.nodeValue : before.nodeType === 1 && !SKIP_TAGS.has(before.tagName) && visible(before) ? (before.innerText || '').trim().split('\n').at(-1) : '');
        if (/\p{L}/u.test(text)) return text.length > 48 ? '' : text.replace(/[\s:*]+$/, '');
      }
    }
    return '';
  };
  let offered = null;
  const opening = id => {
    const element = alive(id);
    offered = { at: performance.now(), element, opens: element.matches('[aria-haspopup]:not([aria-haspopup=false]),[aria-expanded],[role=combobox]'), known: new Set(world().all.filter(each => each.matches(OPTION) && visible(each))), words: new Set(['', ...world().all.filter(each => ownWords(each) && each.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(ownWords)]), modal: world().modal };
  };
  const justOffered = (list, target) => {
    if (!offered?.opens || target.near || target.in || !list.some(item => LISTED.test(item.role)) || performance.now() - offered.at > 20_000) return list;
    const fresh = list.filter(item => LISTED.test(item.role) && !offered.known.has(item.element));
    if (fresh.length) return fresh;
    const due = performance.now() - offered.at < 1500 && offered.element.isConnected && offered.element.getAttribute('aria-expanded') === 'true' && !world().all.some(each => each.matches(OPTION) && !offered.known.has(each) && visible(each));
    return due ? list.filter(item => !LISTED.test(item.role)) : list;
  };
  const narrow = (list, target) => {
    if (target.label) list = list.filter(item => plain(leadOf(item.element)) === plain(target.label));
    if (target.in) {
      const inside = scopeFor(target.in);
      let held = list.filter(item => inside(item.element));
      const around = !held.length && list.length && target.in.role && target.in.text && titled(boxFor(target.in));
      const place = typeof target.in === 'string' ? (/^(f\d+)?e\d+$/.test(target.in) || LANDMARKS[target.in] ? '' : target.in) : target.in.role ? '' : target.in.text;
      if (place && !held.length) {
        const boxes = [2, 3, 4, 5].map(which => boxFor({ text: place, which })).filter(Boolean);
        held = list.filter(item => boxes.some(box => item.element !== box && T.composedContains(box, item.element)));
      }
      const said = held.length !== 1 && list.length < 60 && place ? list.filter(item => low(placeOf(item)) === low(place)) : [];
      list = said.length ? said : around ? list.filter(item => T.composedContains(around, item.element)) : held;
    }
    if (target.near && / \| /.test(target.near)) return target.near.split(' | ').map(part => part.trim()).filter(Boolean).reduce((left, near) => (left.length > 1 || left === list ? narrow(left, { near }) : left), list);
    if (target.near) {
      const words = low(target.near);
      const score = textOf => list.map(item => [item, closeness(item.element, words, textOf)]).filter(entry => entry[1]);
      const beside = score();
      const held = beside.length ? beside : score(typedIn);
      const scored = held.length || !list.some(item => item.element.getRootNode().host) ? held : score(node => gatherText(node, 1500));
      const nearest = Math.min(...scored.map(entry => entry[1].climbs));
      const level = scored.filter(entry => entry[1].climbs === nearest);
      const tight = level.filter(([, { node }]) => !level.some(([, other]) => other.node !== node && T.composedContains(node, other.node)));
      const named = tight.length > 1 ? tight.filter(([, { node }]) => [...node.querySelectorAll('*')].slice(0, 400).some(each => (each.textContent || '').length < words.length + 40 && low(each.innerText) === words)) : [];
      if (named.length) return named.map(entry => entry[0]);
      if (scored.length || !list.length) return tight.map(entry => entry[0]);
      const parts = matchText(world().all.filter(element => element.matches(HEADINGS) && visible(element)), target.near, element => element.innerText).map(underHeading);
      const under = parts.length ? parts : [scopeFor(target.near)];
      const below = list.filter(item => under.some(inside => inside(item.element)));
      if (below.length) return below;
      const icons = controls().filter(item => low(item.name).includes(words) && !low(item.element.innerText).includes(words));
      const close = icons.length ? score(node => icons.filter(item => T.composedContains(node, item.element)).map(item => item.name).join(' ')) : [];
      const first = Math.min(...close.map(entry => entry[1].climbs));
      list = close.filter(entry => entry[1].climbs === first).map(entry => entry[0]);
    }
    return list;
  };
  const grabbable = (target, all) => {
    const text = target.text;
    const grips = matchText(all.filter(item => /^dra(ggable|g handle)$/.test(item.role)), text, item => item.name);
    const apart = item => list => !list.some(other => T.composedContains(other.element, item.element) || T.composedContains(item.element, other.element));
    const texts = byVisibleText(text, true).filter(item => apart(item)(grips));
    const named = all.filter(item => low(item.name) === low(text) && apart(item)(grips) && apart(item)(texts));
    return [...grips, ...texts, ...named].sort((a, b) => (follows(a.element, b.element) ? -1 : 1));
  };
  const nearestTo = (id, list) => {
    let source;
    try {
      source = alive(id);
    } catch {
      return list;
    }
    const others = list.filter(item => !T.composedContains(item.element, source) && !T.composedContains(source, item.element));
    for (let node = T.composedParent(source); node; node = T.composedParent(node)) {
      const close = others.filter(item => T.composedContains(node, item.element));
      if (close.length) return close;
    }
    return list;
  };
  const alternatives = text => (typeof text === 'string' && /[^|]\|[^|]/.test(text) ? text.split('|').map(part => part.trim()).filter(Boolean) : []);
  const LISTS = new Set(['combobox', 'select']);
  const sameRole = (list, target) => list.filter(item => item.role === target.role || ((target.near || target.in) && LISTS.has(target.role) && LISTS.has(item.role)));
  const shownIn = element => (element.type === 'password' || T.isMasked?.(element) ? '' : clean(element.value ?? element.innerText ?? ''));
  const wordsOf = text => (low(text || '').match(/[\p{L}\p{N}]+/gu) || []).sort().join(' ');
  const sameWords = text => {
    const words = wordsOf(text);
    return item => words.includes(' ') && item.name.length < 120 && wordsOf(item.name) === words;
  };
  const SELECTOR = /^(?:[a-z][\w-]*)?(?:[#.][a-z_][\w-]*|\[[a-z_][\w-]*(?:[~|^$*]?=(?:"[^"]*"|'[^']*'|[\w-]+))?\])/i;
  const tipFor = item => T.tipOf(item.element, item.name || '') || (item.name ? '' : T.hintOf(item.element) || '');
  const TIPS = ['title', 'data-tooltip', 'data-original-title', 'data-tip', 'data-title'];
  const withTips = (named, items, wanted) => {
    const query = plain(wanted);
    const exact = tier < 3 ? named : [];
    const tipped = !query ? [] : items.filter(item => TIPS.some(name => plain(item.element.getAttribute(name) || '') === query) && !named.some(other => tier < 3 && (T.composedContains(other.element, item.element) || T.composedContains(item.element, other.element))));
    if (!tipped.length) return named;
    if (!exact.length) tier = 1;
    return [...exact, ...tipped].sort((a, b) => (follows(a.element, b.element) ? -1 : 1));
  };
  const samePress = list => {
    const nested = [...list].sort((one, other) => (T.composedContains(one.element, other.element) ? -1 : 1));
    if (nested.some((item, at) => at && !T.composedContains(nested[at - 1].element, item.element))) return list;
    const [outer, inner] = [nested[0].element, nested.at(-1).element].map(element => element.getBoundingClientRect());
    const [x, y] = [(outer.left + outer.right) / 2, (outer.top + outer.bottom) / 2];
    return x > inner.left && x < inner.right && y > inner.top && y < inner.bottom ? [nested.at(-1)] : list;
  };
  const bySelector = (target, quiet) => {
    let found;
    try {
      const { modal, all } = world();
      found = [...new Set(modal ? [modal, ...all] : all)].filter(element => element.matches(target.css));
    } catch {
      if (quiet) return [];
      throw new Error(`${target.css} is not a CSS selector. Name the control instead: {text, role, near}`);
    }
    if (pool) return narrow(pool.filter(item => found.includes(item.element)), target);
    const known = new Map(controls().map(item => [item.element, item]));
    const shown = element => known.has(element) || visible(element);
    const items = (found.some(shown) ? found.filter(shown) : found.filter(element => [...element.children].some(visible))).map(element => known.get(element) || { element, role: 'text', name: clip(clean(element.innerText), 200) });
    const apart = items.filter(item => !items.some(other => other !== item && T.composedContains(item.element, other.element)));
    if (target.text == null) return narrow(apart, target);
    const named = matchText(apart, target.text, item => item.name);
    return narrow(named.length ? named : matchText(apart.filter(item => !item.name), target.text, item => T.hintOf(item.element)), target);
  };
  const atPoint = ([x, y]) => {
    const [left, top] = x <= 1 && y <= 1 ? [x * innerWidth, y * innerHeight] : [x, y];
    const hit = T.hitAt(left, top);
    if (!hit) return null;
    const under = controls().filter(item => T.composedContains(item.element, hit)).sort((a, b) => (T.composedContains(a.element, b.element) ? 1 : -1))[0];
    const item = under || { element: hit, role: 'text', name: clip(clean(hit.innerText || ''), 200) };
    const box = reachBox(trackOf(item.element));
    return { id: idOf(item), at: [Math.max(1.01, left - box.left), Math.max(1.01, top - box.top)] };
  };
  const candidates = target => {
    const list = lookUp(target);
    const where = typeof target === 'object' && !pool && target.text != null && target.in;
    if (list.length || !where || isEverywhere(where)) return list;
    const inside = scopeFor(where);
    const within = controls().filter(item => inside(item.element));
    if (!within.length) return list;
    pool = within;
    try {
      return lookUp({ ...target, in: undefined }).filter(item => inside(item.element));
    } finally {
      pool = null;
    }
  };
  const lookUp = target => {
    if (typeof target === 'string') target = /^(f\d+)?e\d+$/.test(target) ? { id: target } : { text: target };
    if (target.in && isEverywhere(target.in)) target = { ...target, in: undefined };
    if (typeof target.role === 'string' && target.role.includes('|')) {
      let best = null;
      for (const role of target.role.split('|').map(part => part.trim()).filter(Boolean)) {
        tier = 0;
        const list = candidates({ ...target, role });
        if (list.length && (!best || tier < best.tier)) best = { list, tier };
        if (best && (target.text == null || best.tier < 4)) break;
      }
      tier = best ? best.tier : 0;
      return best ? best.list : [];
    }
    if (target.role) {
      const role = low(target.role);
      const same = Object.hasOwn(SAME_ROLE, role) && !(LANDMARKS[role] && landmarks(role).length) ? SAME_ROLE[role] : role;
      target = { ...target, role: same };
    }
    const found = matching(target);
    if (target.label && target.text == null && !found.length) return candidates({ ...target, text: target.label, label: undefined });
    if (target.id || (found.length && !(target.area && found.every(item => item.role === 'text')))) return found;
    if (target.area && target.text && !target.role) {
      const areas = world().all.filter(element => plain(titleOf(element)) === plain(target.text) && visible(element));
      if (areas.length === 1 && (!found.length || clean(areas[0].innerText).length > clean(found[0].element.innerText).length)) return areas.map(element => ({ element, role: roleOf(element) || 'group', name: titleOf(element) }));
    }
    let best = null;
    for (const text of alternatives(target.text)) {
      tier = 0;
      const list = matching({ ...target, text });
      const rank = tier + (target.role && !list.some(item => item.role === target.role) ? 10 : 0);
      if (list.length && (!best || rank < best.rank)) best = { list, rank, tier };
    }
    const [, role, name] = (!best && !target.role && !target.exact && /^([a-z]+) "?(.+?)"?$/.exec(target.text || '')) || [];
    if (role && KNOWN_ROLE.test(role)) {
      tier = 0;
      const list = matching({ ...target, role, text: name });
      if (list.length && tier < 3) return list;
    }
    const open = !best && !target.exact && (target.text || '').replace(/[\s?!:.…*]+$/, '');
    if (open && open !== target.text) return candidates({ ...target, text: open });
    if (best) tier = best.tier;
    return best ? best.list : found;
  };
  const matching = target => {
    if (target.id) {
      const element = alive(target.id);
      return [{ element, role: T.record(target.id).role, name: T.record(target.id).name, id: target.id }];
    }
    if (target.css != null) return bySelector(target);
    let list;
    if (target.role === 'row' || target.role === 'listitem') {
      list = rowsOf(target.role);
      if (target.text != null) {
        const labelled = list.filter(item => [plain(item.name), uncounted(item.name)].includes(plain(target.text)));
        list = labelled.length ? labelled : matchText(list, target.text, item => item.text);
        if (!list.length && target.reads) list = blocksAround(target.text, target.role);
        if (!list.length && target.reads) {
          const alike = controls().filter(item => item.role === 'clickable' && low(item.element.innerText).includes(low(target.text)));
          list = alike.filter(item => !alike.some(other => other !== item && T.composedContains(item.element, other.element))).map(item => ({ ...item, guess: `nothing with "${clip(target.text, 40)}" is marked as a ${target.role}, so the control that holds it was read` }));
        }
      }
    } else {
      if (LANDMARKS[target.role]) {
        const page = target.reads && target.role === 'main' && world().modal ? [...document.querySelectorAll('main,[role=main]')].filter(element => element.checkVisibility() && !T.composedContains(world().modal, element) && clean(element.innerText)) : [];
        const found = page.length === 1 ? page : landmarks(target.role);
        const labelled = target.text == null ? [] : found.filter(element => low(titleOf(element)) === low(target.text));
        const named = target.text == null ? found : labelled.length ? labelled : found.filter(element => low(titleOf(element) + ' ' + element.innerText).includes(low(target.text)));
        if (!named.length && target.reads && TABLES.includes(target.role)) {
          const drawn = drawnTables().filter(({ element }) => target.text == null || low(element.innerText).includes(low(target.text)));
          return drawn.length ? narrow(drawn.map(({ element, rows }) => ({ element, role: target.role, name: clip(clean(gatherText(element, 60)), 80), guess: `nothing here is marked as a ${target.role}, so ${rows} rows drawn in columns were read` })), target) : [];
        }
        if (!named.length && target.reads && target.text == null && /^(menu|listbox|dialog)$/.test(target.role)) {
          const shown = madeAppear();
          return shown ? [{ element: shown, role: target.role, name: clip(clean(gatherText(shown, 60)), 80), guess: `nothing here is marked as a ${target.role}, so what the last click made appear was read` }] : [];
        }
        const outer = target.area && named.find(element => named.every(other => T.composedContains(element, other)));
        return (outer ? [outer] : named).map(element => ({ element, role: target.role, name: clip(titleOf(element) || clean(gatherText(element, 60)), 80) }));
      }
      const scope = /^(f\d+)?e\d+$/.test(target.in) && scopeFor(target.in);
      const all = scope ? controls().filter(item => scope(item.element)) : controls();
      if (target.reads && target.text && !target.role && !all.some(item => plain(item.name) === plain(target.text) && (T.foldOf(item.element) || !PRESSED.includes(item.role) || TICKED.includes(item.role) && item.role !== 'button'))) {
        const headings = world().all.filter(element => element.matches(HEADINGS) && visible(element) && plain(element.innerText) === plain(target.text));
        const titles = headings.length || all.some(item => plain(item.name) === plain(target.text)) ? headings : world().all.filter(element => isTitle(element) && visible(element) && plain(element.innerText) === plain(target.text));
        if (titles.length) return narrow(titles.map(element => ({ element, role: 'heading', name: clip(clean(element.innerText), 80) })), target);
      }
      if (target.role && !CONTROL_ROLES.has(target.role) && !all.some(item => item.role === target.role)) {
        const found = world().all.filter(element => roleOf(element) === target.role && visible(element)).map(element => ({ element, role: target.role, name: clip(titleOf(element) || clean(element.alt || element.innerText), 200), text: clean(titleOf(element) + ' ' + (element.alt || element.innerText)) }));
        const called = target.text == null ? found : matchText(found, target.text, item => item.name);
        if (found.length) return inOpened(narrow(called.length ? called : matchText(found, target.text, item => item.text || item.name), target), target);
        if (!KNOWN_ROLE.test(target.role)) target = { ...target, role: undefined };
      }
      if (/^(cell|gridcell|columnheader|rowheader)$/.test(target.role) && !all.some(item => item.role === target.role && (target.text == null || matchText([item], target.text, each => each.name).length))) {
        const tag = /header/.test(target.role) ? 'th' : 'td,th';
        const found = world().all.filter(element => element.matches(tag + ',[role=cell],[role=gridcell]') && (!element.hasAttribute('role') || /^(grid)?cell$/.test(element.getAttribute('role')) === !/header/.test(target.role)) && visible(element)).map(element => ({ element, role: target.role, name: clip(clean(element.innerText), 200) }));
        const fits = target.text == null ? found : matchText(found, target.text, item => item.name);
        if (fits.length) return inOpened(narrow(fits, target), target);
      }
      const wanted = target.role && [target.role, ...(ALIKE[target.role] || [])];
      list = wanted ? all.filter(item => wanted.includes(item.role)) : all.filter(item => item.role !== 'right-click area');
      if (target.role === 'select' && target.text == null) {
        const drops = list.filter(item => FITS.select(item));
        if (drops.length) list = drops;
      }
      if (FITS[target.fit]) {
        const able = list.filter(FITS[target.fit]);
        const named = target.text == null ? able : matchText(able, target.text, item => item.name, target.exact);
        const fitting = named.length ? narrow(target.is ? named.filter(item => states[target.is]?.(item.element)) : named, target) : [];
        if (fitting.length) list = able;
        else if (target.fit === 'select' && target.text == null) list = list.filter(isField);
        else if (target.fit === 'check') list = list.filter(item => item.role !== 'link');
      }
      if (target.place) list = byVisibleText(target.text, true);
      if (target.place && !list.length) list = byLabel(target.text);
      if (target.place && list.length) {
        if (target.which != null || target.near || target.in) return narrow(list, target);
        return (target.beside ? nearestTo(target.beside, list) : list).slice(0, 1);
      }
      const held = target.grab && target.text != null && !target.role ? narrow(grabbable(target, all), target) : [];
      if (held.length) return held;
      if (target.place) list = all;
      if (target.text != null) {
        const kin = item => item.role === target.role || (/^menuitem/.test(target.role) && /^menuitem/.test(item.role));
        const strict = wanted && !target.exact ? matchText(list.filter(item => item.role === target.role), target.text, item => item.name) : [];
        const pressable = list;
        list = strict.length && tier < 4 ? strict : matchText(list, target.text, item => item.name, target.exact);
        if (!target.exact && !LISTED.test(target.role) && (!list.length || tier > 1)) {
          const holding = pressable.filter(item => /^(clickable|button)$/.test(item.role) && plain(T.dropdownOf(item.element)?.value || '') === plain(target.text));
          const loosely = holding.length || list.length ? holding : pressable.filter(item => /^(clickable|button)$/.test(item.role) && plain(T.dropdownOf(item.element)?.value || '').startsWith(plain(target.text)));
          if (loosely.length) [list, tier] = [loosely, 1];
        }
        if (!target.exact && !target.field) {
          const [named, held] = [list, tier];
          list = withTips(list, pressable, target.text);
          if (list !== named && named.length && (target.near || target.in || target.is)) {
            const beside = narrow([...new Set([...named, ...list])].filter(item => !target.is || states[target.is]?.(item.element)), target);
            if (!beside.some(item => list.includes(item))) [list, tier] = [named, held];
          }
        }
        if (!list.length && !target.exact && T.TEXT_INPUT_ROLES.has(target.role)) list = matchText(all.filter(item => item.role === target.role), target.text, item => T.rowContext(item.element, item.name));
        const ticks = new Set(list.filter(item => T.TOGGLE_ROLES.has(item.role)).map(item => item.element));
        if (ticks.size) list = list.filter(item => item.role !== 'clickable' || !ticks.has(item.element.closest('label')?.control));
        if (wanted && !list.length && !target.exact) {
          const loose = new Set(widely(target.role));
          list = matchText(all.filter(item => loose.has(item.role)), target.text, item => item.name);
        }
        if (!list.length && !target.exact && !pool) list = matchText(all.filter(item => !item.name && (!wanted || wanted.includes(item.role))), target.text, item => captionOf(item.element));
        if (!list.length && !target.exact && (!wanted || wanted.includes('file') || target.role === 'button') && FILE_WORDS.test(clean(target.text))) list = all.filter(item => item.role === 'file' && !item.name);
        if (wanted && !target.exact && list.length && tier > 3) {
          const loose = new Set(widely(target.role));
          const [near, held] = [list, tier];
          list = matchText(all.filter(item => loose.has(item.role)), target.text, item => item.name);
          if (!list.length || tier > 2) [list, tier] = [near, held];
        }
        const fitting = item => kin(item) || sameRole([item], target).length > 0;
        if (wanted && list.some(fitting)) list = list.filter(fitting);
        if ((target.field || FIELDS.includes(target.role)) && !list.some(isField)) {
          const labelled = matchText((wanted ? all.filter(item => wanted.includes(item.role)) : all).filter(isField), target.text, item => labelOf(item.element));
          if (labelled.length) list = labelled;
          else if (!list.length) list = matchText((wanted ? all.filter(item => wanted.includes(item.role)) : all).filter(isField), target.text, item => item.element.getAttribute('placeholder') || item.element.getAttribute('aria-placeholder') || '');
        }
        if (!list.length && !target.exact) list = matchText(wanted ? all.filter(item => wanted.includes(item.role)) : all, target.text, tipFor);
        if (!list.length && !target.exact) list = (wanted ? all.filter(item => wanted.includes(item.role)) : all).filter(sameWords(target.text));
        if (LISTED.test(target.role) && list.length && !list.some(kin)) {
          const popups = offers();
          if (popups.length) list = list.filter(item => popups.some(popup => T.composedContains(popup, item.element)));
        }
        const board = item => /^(drawing|canvas|map|code editor)$/.test(item.role);
        const wide = item => (board(item) || /^(clickable|right-click area)$/.test(item.role)) && plain(item.name) !== plain(target.text);
        if (!target.role && !target.exact && (!list.length || (list.every(wide) && !(tier === 2 && list.length === 1)))) {
          const words = byVisibleText(target.text, list.length > 0);
          if (!list.length || (words.length && list.every(item => board(item) || words.some(word => word.element !== item.element && T.composedContains(item.element, word.element))))) list = words;
        }
        if (!list.length && !target.exact && !target.field && (!wanted || T.TEXT_INPUT_ROLES.has(target.role))) {
          tier = 4;
          const typed = (target.typed || []).map(id => T.record(id)?.element.deref());
          list = all.filter(item => (wanted ? wanted.includes(item.role) : isField(item)) && !typed.includes(item.element) && low(shownIn(item.element)).includes(low(target.text)));
        }
        if (target.picky && wanted && tier > 3) list = list.filter(item => item.role === target.role);
        if (!list.length && !target.exact && SELECTOR.test(target.text)) return bySelector({ ...target, css: target.text, text: undefined, role: undefined }, true);
      } else if (wanted) {
        const same = sameRole(list, target);
        if (target.role === 'textbox' && target.which != null) list = list.filter(item => /^(textbox|code editor|searchbox)$/.test(item.role));
        else if (same.length || target.role !== 'searchbox') list = same.length ? same : list.length ? list : all.filter(item => widely(target.role).includes(item.role));
        else list = all.filter(item => FIELDS.includes(item.role) && searchy(item.element));
      }
    }
    if (target.is) list = list.filter(item => states[target.is]?.(item.element));
    list = narrow(justOffered(list, target), target);
    list = list.filter(item => !(item.role === 'draggable' && list.some(other => other.role === 'clickable' && other !== item && T.composedContains(item.element, other.element) && plain(other.name) === plain(item.name))));
    list = list.filter(item => !list.some(other => other !== item && T.composedContains(other.element, item.element) && plain(other.name) === plain(item.name) && (other.role !== 'clickable' || item.role === 'clickable')));
    list = list.filter(item => !(item.role === 'clickable' && list.some(other => other !== item && other.role !== 'clickable' && T.composedContains(item.element, other.element) && plain(other.name) === plain(item.name))));
    list = list.filter(item => item.element.tagName !== 'SELECT' || !list.some(other => drawnFor(item, other)));
    if (list.length > 1 && list.length < 5 && target.text != null && !target.reads) list = samePress(list);
    if (list.length > 1) {
      const reachable = list.filter(item => !isBuried(item.element));
      if (reachable.length) list = reachable;
    }
    return inOpened(list, target);
  };
  const drawnFor = (native, other) => {
    if (other === native || other.element.tagName === 'SELECT' || !LISTS.has(other.role) || plain(other.name) !== plain(native.name)) return false;
    const { nextElementSibling: next, parentElement: parent } = native.element;
    return (!!next && T.composedContains(next, other.element)) || (!!parent && parent.querySelectorAll('select').length === 1 && parent.contains(other.element));
  };
  const openers = () => world().all.filter(element => element.matches('[aria-expanded=true]') && (roleOf(element) === 'combobox' || element.hasAttribute('aria-haspopup')));
  const offers = () => openers().flatMap(popupsOf).filter(visible);
  const turnOffered = (role, back) => {
    if (!LISTED.test(role)) return false;
    for (const popup of offers()) for (const element of [popup, ...everything(popup)]) {
      if (element.scrollHeight < element.clientHeight + 5 || !/auto|scroll/.test(styleOf(element).overflowY)) continue;
      const before = element.scrollTop;
      element.scrollTop = back ? 0 : before + element.clientHeight * 0.8;
      return element.scrollTop !== before;
    }
    return false;
  };
  const popupDue = id => {
    const element = alive(id);
    const kind = element.getAttribute('aria-haspopup');
    if (!kind || kind === 'false' || element.hasAttribute('aria-expanded')) return false;
    return !world().all.some(each => each.matches('[role=menu],[role=listbox],[role=dialog],[role=tree],[role=grid],dialog,[popover]') && !T.composedContains(each, element) && visible(each) && each.offsetHeight > 20);
  };
  const underList = id => {
    const element = alive(id);
    const box = reachBox(element);
    const hit = T.hitAt(...T.middleOf(box));
    const focused = document.activeElement;
    return !!hit && openers().some(opener => (opener === focused || T.composedContains(opener, focused)) && popupsOf(opener).some(popup => T.composedContains(popup, hit) && !T.composedContains(popup, element)));
  };
  const LISTED = /^(option|menuitem|menuitemradio|menuitemcheckbox|treeitem)$/;
  const inOpened = (list, target) => {
    if (list.length === 2 && /^\d{1,2}$/.test(clean(target.text || '')) && calendars().some(({ box }) => list.every(item => T.composedContains(box, item.element)))) return [list[+target.text < 16 ? 0 : 1]];
    if (list.length < 2 || target.near || target.in) return list;
    if (LISTED.test(target.role)) {
      const offered = list.filter(item => offers().some(popup => T.composedContains(popup, item.element)));
      if (offered.length) list = offered;
      const focused = deepActive();
      const held = openers().filter(opener => opener === focused || T.composedContains(opener, focused)).flatMap(popupsOf);
      const own = list.filter(item => held.some(popup => T.composedContains(popup, item.element)));
      if (own.length) list = own;
    }
    if (list.length < 2 || target.which != null) return list;
    const seen = list.filter(item => inSight(item.element));
    return seen.length === 1 && inMenu(seen[0]) && floats(seen[0].element) && list.every(item => item === seen[0] || !floats(item.element)) ? seen : list;
  };
  const inMenu = ({ element, role }) => {
    for (let node = element; node?.nodeType === 1; node = T.composedParent(node)) if (/^(menu|listbox|tree)$/.test(roleOf(node))) return true;
    return LISTED.test(role);
  };
  const NOTICE = /alert|toast|snack|notif|message|flash|growl/i;
  const CLOSES = /^\W*(close|dismiss|x|×|✕|schlie(ß|ss)en|fermer|cerrar|chiudi|sluiten|zamknij|zatvori|stäng|luk)( (this|the|diese|die|la|le|el|l'))?( ?(message|notification|alert|banner|toast|notice|popup|meldung|nachricht|benachrichtigung|avis|mensaje|notifica|messaggio|melding|poruku|obavijest))?\W*$|^[×✕✖⨯]$/i;
  const noticeOver = id => {
    const element = alive(id);
    const box = reachBox(element);
    const hit = T.hitAt(...T.middleOf(box));
    let cover = null;
    for (let node = hit; node?.nodeType === 1 && !T.composedContains(node, element); node = T.composedParent(node)) if (/^(fixed|absolute|sticky)$/.test(styleOf(node).position)) cover = node;
    if (!cover || cover.matches('dialog,[role=dialog],[role=alertdialog]') || cover.querySelector('input,select,textarea,[role=dialog],[role=alertdialog]')) return null;
    if (cover.offsetWidth * cover.offsetHeight > innerWidth * innerHeight * 0.3) return null;
    const says = node => node.matches('[role=alert],[role=status],[aria-live]') || NOTICE.test(node.getAttribute('class') || '');
    if (!says(cover) && ![...cover.querySelectorAll('*')].some(says)) return null;
    const close = controls().find(item => T.composedContains(cover, item.element) && /^(button|clickable|link)$/.test(item.role) && (CLOSES.test(item.name) || (!item.name && /close|dismiss/i.test(item.element.getAttribute('class') || '' ))));
    return { close: close ? idOf(close) : '' };
  };
  const FILE_WORDS = /^(choose|browse|select|upload|attach|add|pick|datei|odaberi|choisir|parcourir|elegir|scegli)?\W*(a |an |the |your )?(files?|datei(en)?|browse|durchsuchen|auswählen|datoteku|fichiers?|archivos?)\b.{0,20}$/i;
  const KNOWN_ROLE = /^(button|link|select|textbox|checkbox|radio|slider|file|menuitem|menuitemcheckbox|menuitemradio|tab|option|switch|combobox|searchbox|spinbutton|treeitem|canvas|video|audio|color|date|cell|clickable|draggable|drag handle|resize handle|right-click area|map|code editor|heading|img|image|alert|status|row|listitem|tooltip|progressbar|article|region|group|list|tree|tablist|tabpanel|alertdialog)$/;
  const captionOf = element => {
    for (let node = element, climbs = 0; node && climbs < 3; node = node.parentElement, climbs++) {
      const text = clean(node.innerText);
      if (text) return text.length < 60 && controls().filter(item => node.contains(item.element)).length === 1 ? text : '';
    }
    return '';
  };
  const isBuried = element => {
    const box = reachBox(element);
    const [x, y] = T.middleOf(box);
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
    const hit = T.hitAt(x, y);
    return !!hit && !T.accepts({ element }, hit) && !T.composedContains(hit, element);
  };
  const byVisibleText = (text, onlyExact) => {
    const query = low(text);
    const holders = world().all.filter(element => !/^(HTML|BODY)$/.test(element.tagName) && (element.textContent || '').length < 600 && low(element.textContent).includes(query) && visible(element));
    const wordsOf = element => element.innerText ?? element.textContent ?? '';
    const exact = holders.filter(element => low(wordsOf(element)) === query);
    const pool = exact.length || onlyExact ? exact : holders.filter(element => low(wordsOf(element)).includes(query));
    return pool.filter(element => !pool.some(other => other !== element && element.contains(other))).map(element => ({ element, role: 'text', name: clip(clean(wordsOf(element)), 200) }));
  };
  const byLabel = text => {
    const query = plain(text);
    const named = world().all.filter(element => element.matches('[aria-label],[aria-labelledby],[data-placeholder],[title]') && visible(element) && [element.getAttribute('aria-label'), element.getAttribute('data-placeholder'), element.title, ...(element.getAttribute('aria-labelledby') || '').split(' ').map(id => id && element.getRootNode().getElementById?.(id)?.textContent)].some(name => name && plain(name) === query));
    return named.filter(element => !named.some(other => other !== element && other.contains(element))).map(element => ({ element, role: 'text', name: clip(clean(text), 200) }));
  };
  const rankOf = element => +(/^H([1-6])$/.exec(element.tagName)?.[1] || element.getAttribute('aria-level') || 2);
  const HEADINGS = 'h1,h2,h3,h4,h5,h6,[role=heading]';
  const lifted = (node, root) => {
    for (let at = node; at; ) {
      const own = at.getRootNode();
      if (own === root) return at;
      at = own.host || own.defaultView?.frameElement;
    }
    return null;
  };
  const follows = (first, second) => {
    const root = first.getRootNode();
    if (root !== second.getRootNode()) {
      const near = lifted(second, root);
      if (near) second = near;
      else first = lifted(first, second.getRootNode()) || first;
    }
    return !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
  };
  const underHeading = heading => {
    const rank = rankOf(heading);
    const next = [...heading.getRootNode().querySelectorAll(HEADINGS)].find(other => follows(heading, other) && rankOf(other) <= rank && visible(other));
    return element => follows(heading, element) && (!next || !follows(next, element)) && !heading.contains(element);
  };
  const isTitle = element => element.matches('legend,caption,dt') || (/(^|[-_\s])(title|heading|header|caption)($|[-_\s])/i.test(element.getAttribute('class') || '') && !element.querySelector(CONTROL_SELECTOR) && !element.querySelector('div,p,ul,table'));
  const drawnTables = () => {
    const { modal, all } = world();
    const found = [];
    for (const holder of all) {
      if (holder.childElementCount < 3 || holder.childElementCount > 400 || (modal && !T.composedContains(modal, holder)) || holder.closest('nav,header,footer,svg') || !visible(holder)) continue;
      const rows = [...holder.children].filter(row => row.childElementCount > 2 && row.childElementCount < 16 && visible(row));
      if (rows.length < 3 || rows.length < holder.childElementCount * 0.7) continue;
      const lefts = rows.slice(0, 8).map(row => [...row.children].map(cell => Math.round(cell.getBoundingClientRect().left)));
      const lined = lefts.every(cells => cells.length === lefts[0].length && cells.every((left, at) => Math.abs(left - lefts[0][at]) < 3 && (!at || left > cells[at - 1])));
      const worded = rows.slice(0, 8).every(row => [...row.children].filter(cell => clean(cell.innerText)).length > 1);
      if (lined && worded) found.push({ element: holder, rows: rows.length });
    }
    return found;
  };
  const headingsShown = () => {
    const { modal, all } = world();
    const titles = all.filter(element => element.matches(HEADINGS) && (!modal || T.composedContains(modal, element)) && visible(element)).map(element => clip(clean(element.innerText), 40)).filter(Boolean);
    return { names: [...new Set(titles)].slice(0, 12), more: Math.max(0, new Set(titles).size - 12), tables: landmarks('table').length };
  };
  const EVERYWHERE = /^(the )?((whole|entire|full) )?(page|screen|window|document|everywhere|anywhere)$/i;
  const isEverywhere = where => {
    const text = typeof where === 'string' ? where : where && !where.role && where.css == null ? where.text : '';
    if (!EVERYWHERE.test(text || '')) return false;
    return !world().all.some(element => (element.matches(HEADINGS) ? plain(element.innerText) === plain(text) : element.matches('section,fieldset,form,dialog,[role],[aria-label],[aria-labelledby]') && plain(titleOf(element)) === plain(text)) && visible(element));
  };
  const isPlace = where => {
    if (!where || isEverywhere(where)) return true;
    const text = typeof where === 'string' ? where : where.role || where.css != null ? '' : where.text;
    try {
      if (boxFor(where) || frameIn(where)) return true;
      return !!text && !LANDMARKS[text] && (byVisibleText(text).length > 0 || controls().some(item => low(placeOf(item)) === low(text)));
    } catch {
      return true;
    }
  };
  const scopeFor = where => {
    if (isEverywhere(where)) return () => true;
    const kind = typeof where === 'string' ? where : where?.role && Object.keys(where).length === 1 ? where.role : '';
    if (LANDMARKS[kind] === 'dialog') {
      const all = landmarks('dialog');
      if (all.length > 1) return element => all.some(box => element !== box && T.composedContains(box, element));
    }
    const text = typeof where === 'string' && !LANDMARKS[where] && !/^(f\d+)?e\d+$/.test(where) ? where : where?.role ? '' : where?.text || '';
    const { modal } = world();
    if (text && modal && (plain(titleOf(modal)) === plain(text) || plain(gatherText(modal, 400)).startsWith(plain(text)))) return element => T.composedContains(modal, element);
    const heading = text && matchText(world().all.filter(element => element.matches(HEADINGS) && visible(element)), text, element => element.innerText)[0];
    if (heading) {
      const inside = underHeading(heading);
      if (controls().some(item => inside(item.element)) || world().all.some(element => inside(element) && clean(element.innerText))) return inside;
    }
    const box = boxFor(where);
    if (box?.matches(HEADINGS)) return underHeading(box);
    return box ? element => element !== box && T.composedContains(box, element) : () => false;
  };
  const frameIn = where => {
    const own = typeof where === 'string' && !LANDMARKS[where] && !/^(f\d+)?e\d+$/.test(where) ? where : where?.role ? '' : where?.text;
    const named = own && world().all.find(element => element.matches('iframe,frame') && low(element.title || element.name) === low(own) && visible(element));
    const frames = !named && /^i?frame$/i.test(own) ? world().all.filter(element => element.matches('iframe,frame') && visible(element)) : [];
    const box = named || (frames.length === 1 ? frames[0] : boxFor(where));
    return box?.matches('iframe,frame') ? idOf({ element: box, role: 'iframe', name: box.title }) : null;
  };
  const turnOf = (list, which) => list[which == null || which === 'first' ? 0 : which === 'last' ? list.length - 1 : which - 1];
  const boxFor = where => {
    if (typeof where === 'string' && /^(f\d+)?e\d+$/.test(where)) return alive(where);
    const target = typeof where === 'string' ? (LANDMARKS[where] ? { role: where } : { text: where }) : where;
    if (target.role || target.css != null) return turnOf(candidates(target), target.which)?.element;
    const labelled = world().all.filter(element => element.matches('section,fieldset,form,dialog,article,table,ul,[role],[aria-label],[aria-labelledby]') && low(titleOf(element)) === low(target.text) && visible(element));
    if (labelled.length === 1 || (labelled.length && target.which != null)) return turnOf(labelled, target.which);
    const start = turnOf(byVisibleText(target.text), target.which)?.element;
    for (let node = start; node && node !== document.body; node = T.composedParent(node)) {
      if (controls().filter(item => item.element !== node && T.composedContains(node, item.element) && !T.composedContains(start, item.element) && !T.composedContains(item.element, start)).length) return node;
    }
    return null;
  };

  const undouble = text => text.replace(/(?<![\p{L}\p{N}(])(\p{L}{2}[^\s]*(?: [^\s]+){0,5}?)(?: \1(?![\p{L}\p{N}]))+/gu, '$1');
  const placeOf = item => undouble(T.rowContext(item.element, item.name) || T.sectionOf(item.element, item.name) || surroundings(item.element, item.name).slice(0, 90));
  const describe = (item, terse) => {
    const unique = terse === true && controls().filter(other => other.role === item.role && other.name === item.name).length < 2;
    const around = unique ? '' : placeOf(item);
    const state = T.TOGGLE_ROLES.has(item.role) ? (T.isOn(item.element) ? ' on' : ' off') : '';
    const name = clip(undouble(item.name), 80);
    const hint = item.name ? '' : T.hintOf(item.element);
    const tip = item.name && name.length <= 4 && T.tipOf(item.element, name);
    return `[${freshId(item)}] ${/^(clickable|button)$/.test(item.role) && T.dropdownOf(item.element) ? 'dropdown' : item.role} ${item.name ? `"${name}"` : hint ? `(no name, maybe "${clip(hint, 50)}")` : '(no name)'}${tip ? ` (${tip})` : ''}${state}${around && low(around) !== low(name) ? ' in: ' + around : ''}`;
  };
  const describeAll = items => {
    const lines = items.map(item => describe(item));
    const words = line => line.replace(/^\[\w+\] /, '');
    return lines.map((line, at) => {
      const twins = items.filter((other, position) => position !== at && words(lines[position]) === words(line));
      if (!twins.length) return line;
      let title = '';
      for (let node = T.composedParent(items[at].element); node && !/^(BODY|HTML)$/.test(node.tagName) && !twins.some(twin => T.composedContains(node, twin.element)); node = T.composedParent(node)) title = clip(clean(node.innerText), 60) || title;
      if (!title || words(line).includes(title.slice(0, 20))) title = clip(clean(world().all.filter(element => element.matches(HEADINGS) && follows(element, items[at].element) && visible(element)).at(-1)?.innerText), 60);
      return title && !words(line).includes(title) ? `${line}, part of "${title}"` : line;
    });
  };
  const BUSY_TEXT = /^((loading|please wait|verifying|fetching)\b.{0,40}|(checking|processing|saving|searching|working)\b.{0,40}(…|\.{3}))$/i;
  const inWindow = element => {
    const box = reachBox(element);
    return box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
  };
  const onScreen = element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && element.getClientRects().length > 0;
  const inSight = element => {
    if (!visible(element)) return false;
    const box = reachBox(element);
    return box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth && box.right - box.left > 3 && box.bottom - box.top > 3;
  };
  const busy = () => !!busyWith();
  const busyWith = () => {
    if (location.protocol === 'chrome-error:') return '';
    for (const element of document.querySelectorAll('[aria-busy="true"], [role="progressbar"]:not([aria-valuenow]), progress:not([value])')) if (!element.closest('[aria-hidden=true]') && inSight(element)) return clip(clean(element.getAttribute('aria-label')), 40) || 'a loading sign';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let count = 0; count < 4000 && walker.nextNode(); count++) {
      const text = walker.currentNode.data.trim();
      if (!text || text.length > 60 || !BUSY_TEXT.test(text)) continue;
      const parent = walker.currentNode.parentElement;
      if (/^\p{L}+$/u.test(text) && parent.closest('td, th, li, dd, [role=cell], [role=gridcell], [role=row], [role=listitem], [role=treeitem], [role=tab]')) continue;
      if (!parent.closest('button, a, select, option, label, script, style, [role=button], h1, h2, h3') && inSight(parent)) return text;
    }
    return '';
  };
  const apart = () => window.frameElement === null && window.parent !== window;
  const weight = id => `${alive(id).querySelectorAll('*').length}|${(alive(id).textContent || '').length}`;
  const frameBusy = () => (apart() && innerWidth * innerHeight > 60000 ? (blank() ? 'an empty frame' : busyWith()) : '');
  const holdsFrames = id => {
    const root = alive(id);
    const apartFrames = within => [...within.querySelectorAll('iframe')].filter(frame => !sameOriginDocument(frame) && frame.offsetWidth * frame.offsetHeight > 60000 && visible(frame));
    if (root.tagName === 'IFRAME') return apartFrames(document).length === 1 && apartFrames(document)[0] === root;
    return root.matches('body,main,[role=main],section,div,article') && apartFrames(root).length > 0;
  };
  const isFrame = id => alive(id).tagName === 'IFRAME' && !sameOriginDocument(alive(id));
  const frameText = (max, links, small) => (apart() && (small || innerWidth * innerHeight > 60000) ? clip(laidOut(document.body, links), max) : null);
  const frameWords = () => (apart() ? pageText() : null);
  const blank = () => {
    if (!/html/.test(document.contentType) || !document.body) return false;
    if (document.body.innerText.trim()) return false;
    return !everything(document).some(element => element.matches('img,canvas,video,iframe,frame,input,button,svg') && onScreen(element) && hasBox(element));
  };
  const stillFor = () => {
    if (document.readyState !== 'complete') return 0;
    const still = performance.now() - reader.lastMutation();
    return still > 1500 && busy() ? 0 : still;
  };
  const freshId = item => {
    const id = idOf(item);
    T.refresh(id);
    return id;
  };
  const inFront = found => {
    if (found.length < 2 || found.length > 40) return found;
    const boxes = found.map(item => item.element.getBoundingClientRect());
    return found.filter((item, index) => {
      const box = boxes[index];
      const over = found.filter((other, at) => at !== index && other.element.ownerDocument === item.element.ownerDocument && other.role === item.role && other.name === item.name && Math.abs(boxes[at].left - box.left) < 3 && Math.abs(boxes[at].top - box.top) < 3 && Math.abs(boxes[at].width - box.width) < 3);
      if (!over.length) return true;
      if (box.top < 0 || box.bottom > innerHeight) item.element.scrollIntoView({ block: 'center', behavior: 'instant' });
      const now = item.element.getBoundingClientRect();
      const hit = T.hitAt(...T.middleOf(now));
      return !hit || T.composedContains(item.element, hit) || !over.some(other => T.composedContains(other.element, hit));
    });
  };
  const farOff = (target, found) => {
    if (!found.length || target.id || typeof target.text !== 'string' || !/^(button|link|tab|menuitem|option|checkbox|radio)$/.test(target.role)) return found;
    const count = text => (low(text).match(/[\p{L}\p{N}]+/gu) || []).length;
    const most = Math.max(...[target.text, ...alternatives(target.text)].map(count));
    return found.filter(item => item.role === target.role || !/^(clickable|text|draggable)$/.test(item.role) || (/^\d/.test(item.name) && item.element.matches('[role=gridcell]')) || !low(item.name).includes(low(target.text)) || count(item.name) - most < 2);
  };
  const isWide = (item, target) => {
    const [name, text] = [low(item.name), low(target.text || '')];
    return !target.id && !!text && /^(clickable|draggable|right-click area)$/.test(kindOf(item.element) || item.role) && !name.startsWith(text) && name.length > text.length * 2 + 15;
  };
  const asSeen = list => {
    const paths = new Map(list.map(({ element }) => {
      const path = [];
      for (let node = element; node; node = T.composedParent(node)) path.unshift(node);
      return [element, path];
    }));
    return [...list].sort((one, other) => {
      const [first, second] = [paths.get(one.element), paths.get(other.element)];
      const at = first.findIndex((node, depth) => node !== second[depth]);
      if (at < 1 || !second[at] || styleOf(first[at]).position !== 'absolute' || styleOf(second[at]).position !== 'absolute') return 0;
      const [box, next] = [first[at].getBoundingClientRect(), second[at].getBoundingClientRect()];
      return Math.abs(box.top - next.top) > 2 ? box.top - next.top : box.left - next.left;
    });
  };
  const layer = () => {
    let count = 0;
    try {
      for (let view = window; view !== view.parent && view.parent.document; view = view.parent) count++;
    } catch {}
    return count;
  };
  const pick = target => {
    tier = 0;
    let found = farOff(target, inFront(candidates(target)));
    if (target.which != null && found.length > 1 && found.length < 400) found = asSeen(found);
    const rank = tier;
    if (target.strict && rank > 2) found = [];
    if (target.of && found.length !== target.of) return { n: 0, still: stillFor(), counted: found.length };
    if (target.which != null && found.length) {
      const position = target.which === 'first' ? 0 : target.which === 'last' ? found.length - 1 : target.which - 1;
      const item = found[position];
      return item ? { n: 1, guess: item.guess, id: target.id || freshId(item), rank, wide: isWide(item, target), loose: item.role === 'text' } : { n: 0, still: stillFor() };
    }
    const only = found.length === 1 ? found[0] : null;
    return { rank, guess: found[0]?.guess, wide: !!only && isWide(only, target), n: found.length, id: only ? target.id || freshId(only) : null, loose: found.length > 0 && found.every(item => item.role === 'text'), list: found.length > 1 ? describeAll(found.slice(0, 8)) : only ? [describe(only)] : [], disabled: !!only && states.disabled(only.element), called: only && rank > 2 ? clip(only.name, 60) : '', layer: layer(), still: stillFor() };
  };
  const similar = target => {
    const words = low(target.text || target.near || '').split(' ').filter(word => word.length > 2 || /\d/.test(word));
    if (!words.length) return [];
    return controls().map(item => [item, words.filter(word => low(item.name + ' ' + tipFor(item)).includes(word)).length]).filter(entry => entry[1]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(entry => describe(entry[0], true));
  };
  const closestText = condition => {
    const wanted = typeof condition === 'string' ? condition : condition.text;
    const parts = text => [...new Set(low(text).match(/[\p{L}\p{N}]+/gu) || [])];
    const words = parts(wanted || '');
    if (words.length < 2 || condition.gone) return [];
    const said = [...new Set([...pageText().split('\n'), ...controls().map(item => item.name)].map(clean).filter(line => line && line.length < 160))];
    return said.map(line => [line, words.filter(word => parts(line).includes(word)).length / words.length]).filter(([line, share]) => share >= 0.6 && low(line) !== low(wanted)).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).slice(0, 2).map(([line]) => line);
  };
  const openDialog = () => {
    const { modal } = world();
    if (!modal) return null;
    const buttons = controls().filter(item => /^(button|clickable|link|menuitem)$/.test(item.role) && item.name && T.composedContains(modal, item.element));
    return { title: dialogTitle(), buttons: buttons.slice(0, 6).map(item => `${clip(item.name, 30)} ${idOf(item)}`), more: Math.max(0, buttons.length - 6) };
  };
  const written = new WeakSet();
  const rendered = element => element.checkVisibility() || (styleOf(element).display === 'contents' && (!T.composedParent(element) || rendered(T.composedParent(element))));
  const textUnder = root => [...root.childNodes].map(node => (node.nodeType === 3 ? node.nodeValue.trim() : node.nodeType === 1 && !SKIP_TAGS.has(node.tagName) && rendered(node) ? node.innerText || '' : '')).filter(Boolean).join('\n');
  const fadedIn = (roots, everywhere) => {
    const faded = roots.filter(element => styleOf(element).opacity === '0' && !element.matches(CONTROL_SELECTOR) && element.innerText?.trim() && (everywhere || inWindow(element)));
    return faded.filter(element => !faded.some(other => other !== element && T.composedContains(other, element)));
  };
  const pageText = strict => {
    let text = document.body?.innerText || '';
    for (const element of world().all) {
      if (element.tagName === 'TEXTAREA' && element.value && !written.has(element) && visible(element)) text += '\n' + element.value;
      if (element.tagName === 'IFRAME') text += '\n' + ((rendered(element) && sameOriginDocument(element)?.body?.innerText) || '');
      else if (shadowOf(element) && rendered(element)) text += '\n' + textUnder(shadowOf(element));
    }
    for (const element of fadedIn(world().all, strict)) text = text.replace(element.innerText.trim(), () => '');
    return text;
  };
  const heldIn = where => {
    let inside;
    try {
      inside = scopeFor(where);
    } catch {
      return '';
    }
    const parts = world().all.filter(element => inside(element) && visible(element));
    let box = null;
    try {
      box = boxFor(where);
    } catch {}
    const outer = parts.filter(element => !parts.includes(T.composedParent(element)));
    return low([box?.innerText || '', box ? laidOut(box) : '', ...outer.map(element => element.innerText || ''), ...parts.filter(element => element.matches('input:not([type=password]),textarea,select')).map(element => (element.tagName === 'SELECT' ? element.selectedOptions[0]?.text : element.value) || '')].join('\n'));
  };
  const sees = condition => {
    if (typeof condition === 'string') condition = { text: condition };
    if (condition.in && isEverywhere(condition.in)) condition = { ...condition, in: undefined };
        let holds = true;
    if (condition.url) holds = [condition.url, ...alternatives(condition.url)].some(part => location.href.includes(part));
    if (holds && condition.title) holds = [condition.title, ...alternatives(condition.title)].some(title => low(document.title).includes(low(title)));
    if (holds && (condition.role || condition.near || condition.id || condition.is || condition.in || condition.css)) {
      let found = [];
      try {
        found = candidates(condition);
      } catch {}
      if (condition.id && condition.is) found = found.filter(item => states[condition.is]?.(item.element));
      holds = found.length > 0;
      if (!holds && condition.css != null && condition.text != null && !condition.role && !condition.near && !condition.in && !condition.is) {
        const boxes = [document.documentElement, document.body, ...world().all].filter(element => element?.matches(condition.css) && visible(element));
        const words = boxes.map(element => low(element.matches('html,body') ? pageText(true) : element.innerText || '')).join('\n');
        holds = [condition.text, ...alternatives(condition.text)].some(text => words.includes(low(text)));
      }
      if (!holds && condition.in && condition.text != null && !condition.role && !condition.near && !condition.is) {
        const held = heldIn(condition.in);
        holds = [condition.text, ...alternatives(condition.text)].some(text => held.includes(low(text)));
      }
      if (holds && condition.gone && condition.role && condition.text && !found.some(item => item.role === condition.role) && (LANDMARKS[condition.role] || reader.wasListed(record => record.role === condition.role && low(record.name).includes(low(condition.text))))) holds = false;
    } else if (holds && condition.text != null) {
      const flat = text => ` ${low(text)} `.replace(/\s[^\p{L}\p{N}\s$€£+-]+(?=\s)/gu, ' ').replace(/\s+/g, ' ').trim();
      const page = low(pageText(true) + '\n' + [...document.querySelectorAll('textarea[readonly],input[readonly]')].filter(element => element.type !== 'password' && visible(element)).map(element => element.value).join('\n'));
      const wanted = [condition.text, ...alternatives(condition.text)];
      const month = text => /^\p{L}+\.? \d{4}$/u.test(low(text));
      const holdsMonth = (text, month) => text.split(month).slice(0, -1).some(before => !/\d(st|nd|rd|th|\.|º)?( of| de)? $/.test(before));
      const within = (text, part) => (month(part) ? holdsMonth(text, low(part)) : text.includes(low(part)));
      holds = wanted.some(text => within(page, text) || (!month(text) && !!flat(text) && flat(page).includes(flat(text)))) || controls().some(item => wanted.some(text => low(text) && within(low(item.name), text)));
    }
    return condition.gone ? !holds : holds;
  };
  const inField = text => {
    const found = [text, ...alternatives(text)].map(low).filter(Boolean);
    return controls().filter(item => isField(item) && found.some(words => low(shownIn(item.element)).includes(words))).slice(0, 4).map(describe);
  };
  const keyTarget = target => {
    let found = [];
    pool = hiddenControls();
    try {
      found = candidates(target).filter(item => pool.some(each => each.element === item.element));
    } catch {} finally {
      pool = null;
    }
    if (found.length !== 1 || found[0].element.disabled) return '';
    const [{ element }] = found;
    element.focus({ preventScroll: true });
    return element.getRootNode().activeElement === element ? idOf(found[0]) : '';
  };
  const center = id => {
    const element = alive(id);
    if (reachBox(element).bottom > innerHeight * 0.6) element.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  const TROUBLE = /error|problem|fail|invalid|incorrect|wrong|required|must |cannot|can.t|could ?n.t|unable|denied|missing|please|not (found|allowed|valid|available|saved)|already (exists|in use|taken)|too (long|short|many|large)|expired|enter a|select a|choose a|fehler|ungültig|pflichtfeld|bitte (geben|wählen|füllen)|erreur|obligatoire|veuillez|errore|obbligatori|obligatorio|selecciona|verplicht/i;
  const FAILED = /error|danger|invalid|fail|critical/i;
  const ASKED = 'input:not([type=hidden]),select,textarea,[role=textbox],[role=combobox],[role=spinbutton]';
  const fieldCounts = () => {
    const counts = {};
    for (const element of document.querySelectorAll(ASKED)) if (visible(element)) counts[nameOf(element, roleOf(element))] = (counts[nameOf(element, roleOf(element))] || 0) + 1;
    return counts;
  };
  const PROBLEMS = '[role=alert],[aria-invalid=true],[aria-live=assertive]:not([role=dialog]),.error,.error-message,.field-error,.invalid-feedback,.form-error,[class*=error-message],[class*=errorMessage],[class*=error_message],[class*=error-summary]';
  const problems = known => {
    const now = known ? fieldCounts() : {};
    const fresh = Object.fromEntries(Object.entries(now).map(([name, count]) => [name, count - (known[name] || 0)]));
    const found = [...document.querySelectorAll(PROBLEMS)].filter(visible).map(element => {
      if (known && element.matches('[aria-invalid=true]') && element.matches(ASKED) && !clean(element.value ?? element.innerText) && fresh[nameOf(element, roleOf(element))]-- > 0) return '';
      if (element.matches('[aria-invalid=true]') && element.matches('input,select,textarea,[role]')) return `field "${nameOf(element, roleOf(element))}" is marked invalid${clean(element.validationMessage) ? ': ' + clean(element.validationMessage) : ''}`;
      const text = clip(clean(element.innerText), 200);
      return TROUBLE.test(text) || FAILED.test(element.getAttribute('class') || '') ? text : '';
    });
    return [...new Set(found.filter(Boolean))].slice(0, 6);
  };

  const dialogTrouble = () => {
    const { modal } = world();
    if (!modal) return null;
    const inside = element => T.composedContains(modal, element);
    const says = [...document.querySelectorAll(PROBLEMS)].filter(element => inside(element) && visible(element) && !element.matches('input,select,textarea')).map(element => clip(clean(element.innerText), 160)).filter(text => TROUBLE.test(text));
    const empty = controls().filter(item => inside(item.element) && (isField(item) || item.role === 'select') && 'value' in item.element && !item.element.value && !item.element.disabled && (item.element.required || item.element.getAttribute('aria-required') === 'true' || /\*\s*$/.test(item.name)));
    return { says: [...new Set(says)].slice(0, 3), empty: empty.slice(0, 6).map(item => clip(item.name, 60)) };
  };

  const DATE_TYPES = new Set(['date', 'time', 'month', 'week', 'datetime-local', 'color', 'range']);
  const questionOf = (element, role) => {
    T.freshCache();
    return nameOf(element, role) || T.groupLabel(element);
  };
  const groupQuestion = (element, members) => {
    const label = T.groupLabel(element);
    if (label) return label;
    for (let node = element.parentElement, climbs = 0; node && climbs < 6; node = node.parentElement, climbs++) {
      if (members.filter(member => node.contains(member)).length < 2) continue;
      const answers = members.map(member => clean(member.labels?.[0]?.innerText || member.innerText)).filter(Boolean);
      const pressed = [...node.querySelectorAll('button,[role=button],a[href]')].map(button => clean(button.innerText)).filter(Boolean);
      const left = clean([...pressed, ...answers].reduce((text, answer) => text.replace(answer, ''), clean(node.innerText)));
      if (left.length > 3) return clip(left, 200);
    }
    return '';
  };
  const hinted = element => !!element.placeholder && !element.labels?.length && !element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby');
  const fields = scope => {
    const out = [];
    const seen = new Set();
    const inside = scope ? scopeFor(scope) : () => true;
    const items = controls().filter(item => inside(item.element) && !states.disabled(item.element) && !item.element.readOnly);
    for (const { element, role } of items) {
      const date = dateGroup(element);
      if (date) {
        if (seen.has(date.group)) continue;
        seen.add(date.group);
        const shown = date.pieces.map(piece => clean(piece.textContent)).filter(Boolean);
        const labels = [date.group.getAttribute('aria-label'), T.groupLabel(element), questionOf(element, role)].map(label => clean(label || '')).map(label => label.split(' ').filter(word => !shown.includes(word)).join(' ')).filter(Boolean);
        out.push({ q: [...new Set(labels)].join(' '), t: 'text', kind: 'date', done: date.pieces.every(piece => piece.hasAttribute('aria-valuenow')), id: idOf({ element, role, name: nameOf(element, role) }), v: clean(date.group.innerText) });
      } else if (role === 'radio') {
        const holder = element.closest('[role=radiogroup],fieldset');
        const key = element.name || holder || element.parentElement?.parentElement;
        if (seen.has(key)) continue;
        seen.add(key);
        const members = items.filter(item => item.role === 'radio' && (element.name ? item.element.name === element.name : (item.element.closest('[role=radiogroup],fieldset') || item.element.parentElement?.parentElement) === key));
        out.push({ q: groupQuestion(element, members.map(item => item.element)) || nameOf(element, role), t: 'choice', done: members.some(item => T.isOn(item.element)), v: clean(members.find(item => T.isOn(item.element))?.name), o: members.map(item => ({ n: item.name || item.element.value, id: idOf(item) })) });
      } else if (role === 'checkbox' || role === 'switch') out.push({ q: questionOf(element, role), t: 'tick', done: T.isOn(element), id: idOf({ element, role, name: nameOf(element, role) }), opt: !element.required });
      else if (element.tagName === 'SELECT') out.push({ q: questionOf(element, role), t: 'select', done: !!element.value && element.selectedIndex > 0, id: idOf({ element, role, name: nameOf(element, role) }), o: [...element.options].filter(option => option.value !== '').map(option => ({ n: clean(option.text) })), v: element.selectedOptions[0]?.text });
      else if (isSlider(element)) out.push({ q: questionOf(element, role), t: 'slide', done: true, opt: true, id: idOf({ element, role, name: nameOf(element, role) }), v: element.getAttribute('aria-valuenow') });
      else if (element.matches('textarea,[contenteditable=true],[contenteditable=""],input:not([type=submit],[type=button],[type=file],[type=search],[type=image],[type=reset])')) {
        const described = (element.getAttribute('aria-describedby') || '').split(' ').map(id => (id && document.getElementById(id)?.innerText) || '').join(' ');
        out.push({ q: [questionOf(element, role), hinted(element) ? leadOf(element) : ''].filter(Boolean).join(' '), t: DATE_TYPES.has(element.type) ? 'set' : 'text', kind: element.type, done: !!(element.value ?? element.textContent), id: idOf({ element, role, name: nameOf(element, role) }), v: element.value ?? clean(element.innerText), opt: !element.required && element.getAttribute('aria-required') !== 'true', hint: clean((element.placeholder || '') + ' ' + described) });
      }
      else if (element.getAttribute('aria-haspopup') === 'listbox' || role === 'combobox') out.push({ q: T.groupLabel(element) || questionOf(element, role), t: 'pick', done: false, opt: true, id: idOf({ element, role, name: nameOf(element, role) }), v: clean(element.innerText) });
      else if (/^(clickable|button)$/.test(role) && T.dropdownOf(element)) {
        const drop = T.dropdownOf(element);
        out.push({ q: drop.label || T.groupLabel(element) || leadOf(element) || drop.value, t: 'pick', done: !drop.empty, opt: true, id: idOf({ element, role, name: nameOf(element, role) }), v: drop.empty ? '' : drop.value });
      }
    }
    return out;
  };

  const stem = word => (word.length > 3 ? word.replace(/(ing|ed|s)$/, '').replace(/e$/, '') : word);
  const tokens = text => low(text).replace(/\([^)]*\)/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(stem);
  const YES_NO = /^(yes|no|true|false|on|off)$/i;
  const weigh = words => words.reduce((sum, word) => sum + (word.length > 3 ? 1 : 0.5), 0);
  const answerFor = (question, answers, kind, options) => {
    const fresh = answers.filter(answer => answer.fresh);
    return (fresh.length && fresh.length < answers.length && bestAnswer(question, fresh, kind, options)) || bestAnswer(question, answers, kind, options);
  };
  const bestAnswer = (question, answers, kind, options) => {
    const names = (options || []).map(option => new Set(tokens(option.n || '')));
    const fits = answers.filter(({ a }) => names.some(name => tokens(String(a)).length && tokens(String(a)).every(word => name.has(word))));
    const usable = (fits.length ? fits : answers).filter(({ a }) => (kind === 'text' || kind === 'set' || kind === 'pick' ? !YES_NO.test(String(a).trim()) : kind === 'tick' ? YES_NO.test(String(a).trim()) : true));
    const list = tokens(question);
    const words = new Set(list);
    let best = null;
    let tie = false;
    for (const answer of usable) for (const phrase of String(answer.q).split('|')) {
      const wanted = tokens(phrase);
      if (!wanted.length || !wanted.every(word => words.has(word))) continue;
      const score = weigh(wanted) + wanted.length / list.length;
      if (!best || score > best.score) {
        best = { a: answer.a, q: answer.q, score, cover: wanted.length / list.length };
        tie = false;
      } else if (score === best.score && answer.a !== best.a) tie = true;
    }
    return best && !tie ? { a: best.a, q: best.q, cover: best.cover } : null;
  };

  const AGAIN = /confirm|again|repeat|re-?(enter|type)|bestätig|wiederhol|confirmez|répét|conferma|ripet|repit|herhaal/i;
  const match = (scope, answers) => {
    const list = fields(scope).map(field => {
      const direct = answers.find(answer => /^(f\d+)?e\d+$/.test(answer.q) && (answer.q === field.id || field.o?.some(option => option.id === answer.q)));
      const said = field.t === 'choice' && !field.o.some(option => YES_NO.test(low(option.n))) && answers.map(answer => ({ answer, option: /^(yes|true|on)$/i.test(String(answer.a).trim()) && field.o.find(option => option.id === answer.q || low(option.n) === low(answer.q)) })).find(each => each.option);
      if (said) return { ...field, answer: { a: said.option.n, q: said.answer.q, cover: 1 } };
      return { ...field, answer: direct || answerFor(field.q, answers, field.t, field.o) };
    });
    for (const field of list) {
      const same = list.filter(other => other.t === 'text' && other.answer?.cover && other.answer.q === field.answer?.q && !AGAIN.test(other.q));
      if (field.t !== 'text' || AGAIN.test(field.q) || same.length < 2 || !same.includes(field)) continue;
      const taken = new Set(list.map(other => other.answer?.q));
      const other = answerFor(field.q, answers.filter(answer => !taken.has(answer.q)), field.t, field.o);
      if (other) field.answer = other;
    }
    const best = new Map();
    for (const { answer } of list) if (answer?.cover) best.set(answer.q, Math.max(best.get(answer.q) || 0, answer.cover));
    return list.map(field => (field.answer?.cover && field.answer.cover < best.get(field.answer.q) && !AGAIN.test(field.q) ? { ...field, answer: null } : field));
  };

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const two = number => String(number).padStart(2, '0');
  const SHAPES = { date: 'YYYY-MM-DD', time: 'HH:MM, 24 hours', month: 'YYYY-MM', week: 'YYYY-Www, such as 2027-W09', 'datetime-local': 'YYYY-MM-DDTHH:MM', color: '#rrggbb', range: 'a number' };
  const dayOf = text => {
    let found = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
    if (found) return `${found[1]}-${two(found[2])}-${two(found[3])}`;
    found = /(\d{1,2})([-/.]) ?(\d{1,2})\2 ?(\d{4})/.exec(text);
    if (found) {
      const [first, second] = [+found[1], +found[3]];
      if (found[2] === '.' || first > 12 || first === second) return `${found[4]}-${two(second)}-${two(first)}`;
      if (second > 12) return `${found[4]}-${two(first)}-${two(second)}`;
      return null;
    }
    const month = MONTHS.findIndex(name => new RegExp(`\\b${name}`, 'i').test(text));
    const year = /\b(\d{4})\b/.exec(text);
    const day = /\b(\d{1,2})(st|nd|rd|th)?\b(?!:)/i.exec(text.replace(/\d{4}/, ' '));
    return month >= 0 && year && day ? `${year[1]}-${two(month + 1)}-${two(day[1])}` : null;
  };
  const monthNames = () => {
    const names = [];
    for (const lang of new Set([document.documentElement.lang || 'en', navigator.language, 'en'])) for (const style of ['long', 'short']) for (let month = 0; month < 12; month++) {
      try {
        names.push([low(new Intl.DateTimeFormat(lang, { month: style, timeZone: 'UTC' }).format(Date.UTC(2027, month, 15))).replace(/\.$/, ''), month]);
        names.push([low(new Intl.DateTimeFormat(lang, { month: style, day: 'numeric', timeZone: 'UTC' }).formatToParts(Date.UTC(2027, month, 15)).find(part => part.type === 'month').value).replace(/\.$/, ''), month]);
      } catch {}
    }
    return names.filter(([name]) => name.length > 2 && !/^\d/.test(name)).sort((a, b) => b[0].length - a[0].length);
  };
  const NEXT = /next|forward|right|sljede|naredn|weiter|nächst|suiv|sigu|próx|succ|volgend|nästa|næste|neste|następn|další|ďal|következ|›|»|→|❯|>/i;
  const PREVIOUS = /prev|back|left|earlier|prethod|zurück|vorh|préc|anter|preced|vorig|föreg|forrige|poprzed|předch|predch|előző|‹|«|←|❮|</i;
  const YEARLY = /year|jahr|année|año|anno|jaar|godin|»|«|double/i;
  let standingCalendars = new WeakSet();
  const calendars = () => {
    const days = world().all.filter(element => /^\d{1,2}$/.test((element.textContent || '').trim()) && +element.textContent > 0 && +element.textContent < 32 && visible(element) && ![...element.children].some(child => (child.textContent || '').trim()));
    const held = new Map();
    if (days.length >= 28) for (const day of days) for (let node = day; node; node = T.composedParent(node)) {
      if (!held.has(node)) held.set(node, []);
      held.get(node).push(day);
    }
    const full = [...held].filter(([, own]) => own.length >= 28).map(([box]) => box);
    const outer = new Set(full.map(box => T.composedParent(box)));
    const out = full.filter(box => !outer.has(box)).map(box => ({ box, days: held.get(box) }));
    return out;
  };
  const floats = element => {
    for (let node = element; node && node.nodeType === 1 && !/^(BODY|HTML)$/.test(node.tagName); node = T.composedParent(node)) if (/absolute|fixed/.test(styleOf(node).position) || node.matches('dialog,[popover],[role=dialog]')) return true;
    return false;
  };
  const sidesOf = months => {
    if (months.length < 2 || months.length > 3) return months.length === 1 ? months : null;
    for (let node = T.composedParent(months[0].box), climbs = 0; node && climbs < 6 && !/^(BODY|HTML|MAIN|FORM)$/.test(node.tagName); node = T.composedParent(node), climbs++) if (months.every(each => T.composedContains(node, each.box))) return months;
    return null;
  };
  const calendar = (id, near) => {
    const all = calendars();
    const shown = sidesOf(all.filter(each => !standingCalendars.has(each.box))) || sidesOf(all.filter(each => floats(each.box)));
    if (shown || !near) return shown;
    const field = alive(id);
    for (let node = T.composedParent(field), climbs = 0; node && climbs < 4 && !/^(BODY|HTML|MAIN)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      const beside = all.filter(each => T.composedContains(node, each.box));
      if (beside.length) return sidesOf(beside);
    }
    return null;
  };
  const calendarStep = (id, wanted, near) => {
    const steps = (calendar(id, near) || []).map(month => monthStep(month, wanted)).filter(Boolean);
    return steps.find(step => step.day) || steps.find(step => step.turn) || steps[0] || null;
  };
  const monthStep = (found, wanted) => {
    const { days } = found;
    const told = day => {
      for (let node = day, climbs = 0; node && climbs < 3 && (node.textContent || '').trim() === day.textContent.trim(); node = node.parentElement, climbs++) {
        for (const name of ['data-date', 'data-day', 'data-iso', 'datetime', 'aria-label', 'title', 'data-value']) {
          const date = node.getAttribute(name) && dayOf(node.getAttribute(name));
          if (date) return date;
        }
      }
      return null;
    };
    const press = day => {
      const button = day.closest('button,td,[role=gridcell],[role=button],[role=option]') || day;
      if (states.disabled(day) || states.disabled(button) || /disabled|unavailable|blocked/i.test([day.className, button.className].join(' '))) return { closed: true };
      const element = button.textContent.trim() === day.textContent.trim() ? button : day;
      const role = roleOf(button) || 'clickable';
      return { day: idOf({ element, role, name: nameOf(element, role) || day.textContent.trim() }) };
    };
    const outside = day => /outside|other|prevmonth|nextmonth|adjacent|\bold\b|\bnew\b/i.test(day.className + ' ' + (day.parentElement?.className || ''));
    const dates = days.map(told);
    if (dates.filter(Boolean).length > days.length / 2) {
      const matches = days.filter((day, index) => dates[index] === wanted);
      const match = matches.find(day => !outside(day)) || matches[0];
      if (match) return press(match);
    }
    let shown = null;
    const inMonth = days.filter((day, index) => !outside(day) && dates[index]);
    if (inMonth.length > 20) shown = dayOf(told(inMonth[Math.min(14, inMonth.length - 1)])).slice(0, 7);
    let head = found.box;
    const names = monthNames();
    for (let climbs = 0; head && climbs < 6; head = T.composedParent(head), climbs++) {
      if (head === document.body || !head.getBoundingClientRect) break;
      const inner = everything(head);
      const text = low([...inner.filter(element => element.matches('select')).map(select => select.selectedOptions[0]?.textContent), ...inner.filter(element => element.matches('input')).map(input => input.value), ...inner.filter(element => !element.matches('option,select,style,script') && element.childElementCount === 0 && !/^\d{1,2}$/.test((element.textContent || '').trim()) && visible(element)).map(element => element.textContent), ...inner.filter(element => element.childElementCount && [...element.childNodes].some(node => node.nodeType === 3 && node.data.trim()) && !element.matches('select')).map(element => [...element.childNodes].filter(node => node.nodeType === 3).map(node => node.data).join(' '))].join(' | '));
      const year = /(?<!\d)(20\d\d|19\d\d)(?!\d)/.exec(text);
      const month = names.find(([name]) => new RegExp(`(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(text));
      if (!shown && year && month) shown = `${year[1]}-${two(month[1] + 1)}`;
      if (!shown) continue;
      const first = days.findIndex(day => day.textContent.trim() === '1');
      if (shown === wanted.slice(0, 7) && !dates.some(Boolean) && first >= 0) {
        const match = days[first + +wanted.slice(8) - 1];
        if (match && +match.textContent === +wanted.slice(8)) return press(match);
      }
      const ahead = (+wanted.slice(0, 4) - +shown.slice(0, 4)) * 12 + +wanted.slice(5, 7) - +shown.slice(5, 7);
      if (!ahead) return null;
      const label = element => [element.getAttribute('aria-label'), element.title, element.getAttribute('class'), element.getAttribute('data-testid'), element.name, (element.textContent || '').trim().slice(0, 20), ...[...element.querySelectorAll('svg,i,span,use')].map(icon => [icon.getAttribute('class'), icon.getAttribute('data-icon'), icon.getAttribute('data-testid'), icon.getAttribute('href')].join(' '))].join(' ');
      const arrows = controls().filter(item => T.composedContains(head, item.element) && !item.element.matches('select,input') && !days.some(day => T.composedContains(item.element, day) || T.composedContains(day, item.element)));
      const [way, other] = ahead > 0 ? [NEXT, PREVIOUS] : [PREVIOUS, NEXT];
      const only = (text, one, not) => one.test(text) && !not.test(text);
      const named = element => [element.getAttribute('aria-label'), element.title].join(' ');
      const points = (item, one, not) => (only(named(item.element), way, other) || only(named(item.element), other, way) ? only(named(item.element), one, not) : only(label(item.element), one, not));
      const fitting = arrows.filter(item => points(item, way, other));
      const arrow = fitting.find(item => !YEARLY.test(label(item.element))) || fitting[0];
      if (arrow) {
        if (states.disabled(arrow.element)) return { closed: true };
        const turn = idOf(arrow);
        T.bless(turn);
        return { turn, shown };
      }
      if (arrows.some(item => points(item, other, way))) return { closed: true };
    }
    return null;
  };
  const timeParts = id => {
    for (const { box } of calendar(id, true) || []) for (let node = box, climbs = 0; node && climbs < 5 && !/^(BODY|HTML|MAIN|FORM)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      const fields = everything(node).filter(element => element.matches('input,select') && visible(element)).map(element => ({ part: partOf(element), sends: !!element.form, id: idOf({ element, role: roleOf(element), name: nameOf(element, roleOf(element)) }) })).filter(each => /hour|minute/.test(each.part));
      if (!fields.length) continue;
      const half = everything(node).find(element => !element.childElementCount && /^[ap]\.?m\.?$/i.test(clean(element.textContent)) && visible(element));
      return [...fields, ...(half ? [{ part: 'half', shows: clean(half.textContent), id: idOf({ element: half, role: 'clickable', name: clean(half.textContent) }) }] : [])];
    }
    return [];
  };
  const datesIn = text => {
    const parts = clean(text).split(/\s+(?:to|until|till|through|bis|do|à|a|al|tot|til|–|—|-|~)\s+/i);
    const days = parts.map(dayOf);
    return days.length < 3 && days.every(Boolean) ? days : null;
  };
  const PARTS = [['month', /month|mjesec|monat|mois|\bmes\b|mese|maand/i], ['year', /year|godin|jahr|ann[ée]e|año|anno|jaar/i], ['day', /\bday\b|\bdan\b|\btag\b|jour|día|giorno|\bdag\b/i], ['hour', /hour|sat\b|stunde|heure|hora|\bora\b|uur/i], ['minute', /minut/i], ['second', /second|sekund/i], ['half', /am\/?pm|dayperiod|meridiem/i]];
  const partOf = element => {
    const label = [element.getAttribute('data-type'), element.getAttribute('data-segment'), element.getAttribute('aria-label')].filter(Boolean).join(' ').replace(/am\/pm/i, 'dayperiod');
    const named = PARTS.find(([, pattern]) => pattern.test(label));
    if (named) return named[0];
    const max = Number(element.getAttribute('aria-valuemax'));
    return max === 12 ? 'month' : max >= 28 && max <= 31 ? 'day' : max >= 1000 ? 'year' : max === 23 ? 'hour' : max === 59 ? 'minute' : '';
  };
  const partsIn = holder => {
    const parts = [...holder.querySelectorAll('[role=spinbutton]')].filter(each => !each.querySelector('[role=spinbutton]')).map(element => ({ element, part: partOf(element) }));
    return parts.length > 1 && parts.length < 9 && parts.every(each => each.part) && new Set(parts.map(each => each.part)).size === parts.length && parts.some(each => /year|month|day|hour/.test(each.part)) ? parts : [];
  };
  const dateParts = id => {
    let holder = alive(id);
    for (let climbs = 0; holder && climbs < 5; holder = holder.parentElement, climbs++) {
      const parts = partsIn(holder);
      if (parts.length) return parts.map(({ element, part }) => ({ part, id: idOf({ element, role: 'spinbutton', name: nameOf(element, 'spinbutton') }) }));
      if (holder.querySelectorAll('[role=spinbutton]').length > 8) return [];
    }
    return [];
  };
  const momentIn = text => {
    const [year, month, day] = (dayOf(text) || '').split('-');
    const [hour, minute, second = '00'] = (hourOf(text) || hourOf(text.replace(/^(.*\d{4}(?:-\d\d-\d\d)?)[T, ]+/, ' ')) || '').split(':');
    return year || hour ? { year, month, day, hour, minute, second: hour && second } : null;
  };
  const partShown = id => {
    const element = alive(id);
    return clean(element.value || element.getAttribute('aria-valuetext') || element.textContent || element.getAttribute('aria-valuenow'));
  };
  const dateField = id => {
    const element = alive(id);
    return { fixed: !!element.readOnly, opens: element.matches('button,[role=button],[aria-haspopup=dialog]') && !isEntry(id), value: element.value || (element.tagName === 'INPUT' ? '' : clean(element.innerText)) };
  };
  const calendarOpen = id => {
    standingCalendars = new WeakSet(calendars().map(each => each.box));
    return !!calendar(id);
  };
  const hourOf = text => {
    const found = /(?:^|[^\d])(\d{1,2})(?:[:.h](\d{2})(?::(\d{2}))?)?\s*([ap])?\.?m?\.?\s*$/i.exec(text);
    if (!found || (!found[2] && !found[4])) return null;
    const hour = found[4] ? (+found[1] % 12) + (/p/i.test(found[4]) ? 12 : 0) : +found[1];
    return hour < 24 ? `${two(hour)}:${found[2] || '00'}${found[3] ? ':' + found[3] : ''}` : null;
  };
  const shaped = (type, value) => {
    const text = clean(value);
    if (text === '') return '';
    if (type === 'date') return dayOf(text);
    if (type === 'time') return hourOf(text);
    if (type === 'datetime-local') {
      const day = dayOf(text);
      const hour = hourOf(text.replace(/^(.*\d{4}(?:-\d\d-\d\d)?)[T, ]+/, ' ')) || hourOf(text);
      return day && hour ? `${day}T${hour}` : null;
    }
    if (type === 'month') {
      const numbers = /(\d{4})[-/.](\d{1,2})/.exec(text) || (found => found && [0, found[2], found[1]])(/(\d{1,2})[-/.](\d{4})/.exec(text));
      if (numbers) return `${numbers[1]}-${two(numbers[2])}`;
      const day = dayOf('1 ' + text);
      return day && day.slice(0, 7);
    }
    if (type === 'week') {
      const year = /\b(\d{4})\b/.exec(text);
      const week = /w(?:eek|k)?\s*(\d{1,2})/i.exec(text);
      return year && week ? `${year[1]}-W${two(week[1])}` : null;
    }
    if (type === 'color') {
      if (!CSS.supports('color', text)) return null;
      const paint = new OffscreenCanvas(1, 1).getContext('2d');
      paint.fillStyle = text;
      paint.fillRect(0, 0, 1, 1);
      return '#' + [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).map(part => part.toString(16).padStart(2, '0')).join('');
    }
    const number = /-?\d+(\.\d+)?/.exec(text.replace(',', '.'));
    return number && number[0];
  };
  const setField = (id, value) => {
    const element = alive(id);
    const wanted = shaped(element.type, value);
    if (wanted === null) return { problem: `"${value}" is not clear for ${id}, a ${element.type} field: write it as ${SHAPES[element.type]}` };
    if (element.getRootNode().activeElement !== element) element.focus();
    const now = setValue(id, wanted);
    const { rangeUnderflow: early, rangeOverflow: late, stepMismatch } = element.validity;
    if (wanted && !now) return { problem: `${id} did not accept "${wanted}"` };
    if (early || late) return { problem: `${id} now shows ${now}, outside what it allows: ${element.min || 'any'} to ${element.max || 'any'}` };
    if (stepMismatch) return { problem: `${id} now shows ${now}, but it only takes steps of ${element.step}${element.min ? ' from ' + element.min : ''}` };
    return { value: now, note: element.type === 'range' && +now !== +wanted ? `slider ${id} stands at ${now}, not ${wanted}: its steps or limits (${element.min || 0} to ${element.max || 100}, step ${element.step || 1}) allow no closer` : '' };
  };
  const setValue = (id, value) => {
    const element = alive(id);
    const prototype = element.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const typed = element.tagName === 'INPUT';
    if (typed) element.focus();
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    if (typed) element.blur();
    return element.value;
  };
  const unaccented = text => String(text).normalize('NFD').replace(/\p{M}/gu, '');
  const matchOption = (options, wanted, textOf) => {
    const found = matchText(options, wanted, textOf);
    if (!found.length) for (const each of alternatives(wanted)) {
      const other = matchOption(options, each, textOf);
      if (other.length) return other;
    }
    if (!found.length && !alternatives(wanted).length) return matchText(options, unaccented(wanted), option => unaccented(textOf(option)));
    const whole = found.length > 1 ? found.filter(option => textOf(option).split(/\s+[-–—|·:]\s+|\s*[()]\s*/).some(part => plain(part) === plain(wanted))) : [];
    return whole.length ? whole : found;
  };
  const nativeMatches = (id, wanted) => {
    const element = alive(id);
    return [].concat(wanted).map(low).map(name => {
      const options = [...element.options];
      const grouped = option => (option.parentElement.tagName === 'OPTGROUP' ? `${clean(option.parentElement.label)}: ${clean(option.text)}` : clean(option.text));
      const joined = text => low(text).replaceAll(':', '');
      const exact = [option => low(option.text) === name, option => joined(grouped(option)) === joined(name), option => low(option.value) === name].map(test => options.filter(test)).find(found => found.length) || [];
      const close = exact.length ? exact : matchOption(options, name, option => clean(option.text));
      const free = close.filter(option => !option.disabled && !option.parentElement.disabled);
      if (close.length && !free.length) throw new Error(`"${clean(close[0].text)}" is disabled in ${id}, so it cannot be chosen`);
      if (!free.length) throw new Error(`no option "${name}" in ${id}. Options: ${options.slice(0, 30).map(option => clean(option.text)).join(' | ')}`);
      if (free.length > 1 && (!exact.length || free.some(option => option.value !== free[0].value))) {
        const alike = new Set(free.map(grouped)).size < free.length;
        throw new Error(`several options match "${name}": ${free.slice(0, 8).map(option => (alike ? `${grouped(option)} (value ${option.value})` : grouped(option))).join(' | ')}`);
      }
      return free[0];
    });
  };
  const KEPT = ['width', 'height', 'min-width', 'min-height', 'padding', 'border-width', 'border-style', 'border-color', 'border-radius', 'background-color', 'color', 'font', 'letter-spacing', 'box-sizing', 'vertical-align', 'gap'];
  const lookOf = element => {
    const style = getComputedStyle(element);
    return KEPT.map(name => `${name}:${style.getPropertyValue(name)} !important`).join(';');
  };
  const nativePlan = (id, wanted) => {
    const element = alive(id);
    const chosen = nativeMatches(id, wanted);
    const list = element.multiple || element.size > 1;
    const box = element.getBoundingClientRect();
    return {
      name: clean(chosen[0].text), list, picks: chosen.map(option => option.index), look: lookOf(element),
      more: /Mac/.test(navigator.platform) ? 4 : 2,
      same: element.multiple ? [...element.options].every(option => option.selected === chosen.includes(option)) : element.selectedIndex === chosen[0].index,
      real: box.width > 3 && box.height > 3 && !element.matches(':disabled') && !chosen.some(option => option.matches(':disabled') || option.hidden) && (list || CSS.supports('appearance', 'base-select')),
    };
  };
  const pickerOpen = id => alive(id).matches(':open');
  const pickerAt = id => {
    const at = alive(id).getRootNode().activeElement;
    return at?.tagName === 'OPTION' ? at.index : alive(id).selectedIndex;
  };
  const optionSpot = (id, index, lean = [0, 0]) => {
    const option = alive(id).options[index];
    option.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const box = option.getBoundingClientRect();
    if (box.width < 4 || box.height < 4) return null;
    const spot = [box.left + Math.min(box.width, 220) * (0.5 + lean[0]), box.top + box.height * (0.5 + lean[1])];
    const hit = option.getRootNode().elementFromPoint(...spot);
    return hit && (hit === option || option.contains(hit)) ? spot : null;
  };
  const chooseNative = (id, wanted) => {
    const element = alive(id);
    const chosen = nativeMatches(id, wanted);
    if (element.multiple) for (const option of element.options) option.selected = chosen.includes(option);
    else {
      element.selectedIndex = chosen[0].index;
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return clean(chosen[0].text);
  };
  const FIELD = 'input:not([type=hidden]),textarea,[contenteditable=true],[contenteditable=""],[contenteditable=plaintext-only]';
  const standIn = element => {
    const active = deepActive();
    return active && active !== element && active.matches('input,textarea') && active.parentElement === element.parentElement && !element.checkVisibility({ visibilityProperty: true }) ? active : element;
  };
  const fieldIn = element => {
    if (element.matches('input,textarea')) return standIn(element);
    if (element.isContentEditable) return element;
    return element.querySelector(FIELD) || everything(shadowOf(element) || element).find(inner => inner.matches(FIELD)) || null;
  };
  const focus = (id, append) => {
    const element = alive(id);
    let field = element;
    if (!element.matches('input,textarea') && !element.isContentEditable && !(element.tabIndex >= 0 && /^(slider|spinbutton|separator)$/.test(roleOf(element)))) field = fieldIn(element) || (document.activeElement?.matches('input,textarea,[contenteditable=true]') ? document.activeElement : element);
    if (field.getRootNode().activeElement !== field) field.focus();
    written.add(field);
    if (append) return typeof field.value;
    if (field.select) field.select();
    else if (field.isContentEditable) field.ownerDocument.getSelection().selectAllChildren(field);
    return field.type || field.tagName;
  };
  const CELLS = new Set(['cell', 'gridcell', 'columnheader', 'rowheader']);
  const hasCellBefore = cell => {
    const before = cell.previousElementSibling;
    return !!before && before.checkVisibility({ visibilityProperty: true }) && (CELLS.has(before.getAttribute('role')) || styleOf(before).display === 'table-cell');
  };
  const shortAddress = link => {
    const own = link.origin === location.origin;
    const whole = own ? link.pathname + link.search : link.href;
    if (whole.length <= (own ? 400 : 200)) return whole;
    return clip((own ? '' : link.origin) + link.pathname, 160) + (link.search ? '?…' : '');
  };
  const isToggle = element => element.matches('input[type=checkbox],input[type=radio]') || /^(switch|checkbox|radio|menuitemcheckbox|menuitemradio)$/.test(element.getAttribute('role') || '');
  const isDrawnToggle = element => {
    if (!T.toggleKind(element) || element.matches('[aria-haspopup],[aria-expanded]') || !(styleOf(element).cursor === 'pointer' || T.hasClickListener(element) || T.drawnOff(element))) return false;
    for (let node = element.parentElement, climbs = 0; node && climbs < 4 && !clean(node.textContent); node = node.parentElement, climbs++) if (node.querySelector('input[type=checkbox],input[type=radio],[role=switch],[role=checkbox],[role=radio]')) return false;
    return true;
  };
  const inProse = link => {
    for (let node = link, climbs = 0; node?.parentElement && climbs < 3; node = node.parentElement, climbs++) {
      const beside = [...node.parentElement.childNodes].filter(other => other !== node).some(other => other.nodeType === 3 && (other.nodeValue.match(/\p{L}{2,}/gu) || []).length > 1);
      if (beside) return true;
      if (!/^inline$/.test(styleOf(node.parentElement).display)) return false;
    }
    return false;
  };
  const TOGGLES = /^(switch|checkbox|radio)$/;
  const UNTOLD = /^(right-click area|map|drawing|canvas|code editor|resize handle|drag handle)$/;
  const idsFor = (root, max) => {
    const words = element => clean(element.innerText);
    const items = new Map();
    const known = new Map();
    const roleAt = element => {
      if (!known.has(element)) known.set(element, items.get(element) || ((role => (role && (shown(element) || hoverOnly(element)) ? role : ''))(kindOf(element))));
      return known.get(element);
    };
    const parts = element => everything(shadowOf(element) || element);
    const holdsSame = element => {
      const label = element.closest('label');
      const said = words(element);
      if (!said && T.toggleKind(element)) return false;
      if (!said && label && [...label.querySelectorAll('input[type=checkbox],input[type=radio],[role=switch],[role=checkbox]')].some(other => other !== element)) return true;
      if (!said) for (let node = T.composedParent(element), climbs = 0; node && node !== root && climbs < 4 && !words(node); node = T.composedParent(node), climbs++) if (TOGGLES.test(roleAt(node))) return true;
      const inner = parts(element).filter(roleAt);
      return said ? inner.length === 1 && words(inner[0]) === said : inner.some(other => TOGGLES.test(roleAt(other)));
    };
    const drawnInside = element => {
      if (!T.toggleKind(element) || isToggle(element)) return false;
      for (let node = T.composedParent(element), climbs = 0; node && node !== root && climbs < 4; node = T.composedParent(node), climbs++) if (T.toggleKind(node) && roleAt(node)) return true;
      return false;
    };
    const done = new Set();
    let room = max;
    return {
      spend: length => (room -= length),
      mark: element => {
        if (room < 0 || element === root || done.has(element)) return '';
        const role = roleAt(element);
        if (!role || UNTOLD.test(role) || drawnInside(element) || (role === 'link' && inProse(element)) || (element.tagName === 'TEXTAREA' && isSpare(element)) || (hoverOnly(element) && !shown(element))) return '';
        const spots = role === 'clickable' && !items.has(element) && T.hasClickListener(element) ? T.itemsOf(element) : [];
        for (const spot of spots) if (!kindOf(spot) && !spot.querySelector(CONTROL_SELECTOR) && shown(spot)) items.set(spot, role);
        if (spots.length || (role === 'clickable' && holdsSame(element))) return '';
        done.add(element);
        const name = nameFor(element, role);
        const bare = !words(element) && !element.matches('input,textarea,select') && !isToggle(element) && !T.toggleKind(element) && !element.querySelector('img[alt]:not([alt=""])');
        const sign = !bare && name && /^(button|clickable|link|tab)$/.test(role) && words(element) && words(element).length < 4 && !low(name).includes(low(words(element)));
        const state = /^(clickable|button|link|tab)$/.test(role) ? /(?:^| )(active|selected|current|expanded|collapsed|disabled)\b/.exec(T.stateOf(element, role, name || '').replace(/"[^"]*"/g, ''))?.[1] : '';
        return ` ⟬${T.idFor(element, role, clip(name || '', 200))}⟭ ${state ? `(${state}) ` : ''}${bare ? clip(name || T.hintOf(element) || role, 60) : sign ? clip(name, 60) : ''} `;
      },
    };
  };
  const laidOut = (root, links, keep, max) => {
    const lines = [''];
    const ids = max ? idsFor(root, max) : null;
    const tag = element => {
      const id = ids?.mark(element);
      if (id) lines[lines.length - 1] += id;
    };
    const marked = new Set();
    const mark = node => {
      const inner = node.tagName === 'LABEL' ? node.control : node.matches('input') ? node : node.querySelector('input[type=checkbox],input[type=radio]') || node;
      const twin = !!inner && [inner.previousElementSibling, inner.nextElementSibling].some(other => marked.has(other) && inner.getAttribute('aria-hidden') === 'true');
      if (!inner || twin || marked.has(inner) || [...marked].some(other => other !== node && T.composedContains(other, node)) || (node.closest('label')?.control && marked.has(node.closest('label').control))) return;
      marked.add(inner).add(node);
      tag(inner);
      tag(node);
      add(T.isOn(node.tagName === 'LABEL' ? inner : node) ? ' [x] ' : ' [ ] ');
    };
    const add = text => {
      lines[lines.length - 1] += text.replace(/[⟬⟭]/g, ' ');
      ids?.spend(text.length);
    };
    const fresh = () => lines[lines.length - 1].trim() && lines.push('');
    const visit = node => {
      if (keep && !keep(node)) return;
      if (node.nodeType === 3) {
        const text = node.nodeValue.replace(/\s+/g, ' ');
        if (text.trim()) add(text);
        else if (text) add(' ');
        return;
      }
      if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName) || (!node.checkVisibility({ visibilityProperty: true }) && styleOf(node).display !== 'contents')) return;
      if (styleOf(node).opacity === '0' && !node.matches(CONTROL_SELECTOR) && !node.querySelector('input,select,textarea') && inWindow(node)) return;
      if (node.tagName === 'BR') return void (node.closest('td,th,[role=cell],[role=gridcell]') ? add(' ') : fresh());
      if (/^(SELECT|INPUT|TEXTAREA)$/.test(node.tagName) && !/^(checkbox|radio)$/.test(node.type)) tag(node);
      if (node.tagName === 'SELECT') return void add(` ${clean([...node.selectedOptions].map(option => option.text).join(', '))} `);
      if (node.tagName === 'IMG') return void (node.alt && add(` (${clip(clean(node.alt), 60)}) `));
      if (/^(INPUT|TEXTAREA)$/.test(node.tagName)) {
        if (/^(checkbox|radio)$/.test(node.type)) return void mark(node);
        if (!/^(button|submit|hidden|image|reset)$/.test(node.type)) return void add(` [${T.isMasked(node) ? 'hidden' : clean(node.value)}] `);
        return void add(` ${clean(node.value)} `);
      }
      const role = node.getAttribute('role');
      if (isToggle(node) || isDrawnToggle(node) || (node.tagName === 'LABEL' && /^(checkbox|radio)$/.test(node.control?.type) && !node.control.checkVisibility({ visibilityProperty: true }))) mark(node);
      if (node.hasAttribute('aria-label') && (role === 'img' || CELLS.has(role) || /^T[DH]$/.test(node.tagName)) && !clean(node.textContent) && !node.querySelector('img[alt],input,select,textarea,[aria-label]')) add(` (${clip(clean(node.getAttribute('aria-label')), 60)}) `);
      const display = styleOf(node).display;
      const cell = CELLS.has(role) || display === 'table-cell';
      const inRow = cell || !!node.closest('tr,[role=row]');
      const block = !inRow && !/^(inline|contents)/.test(display) && !(node.parentElement && /flex/.test(styleOf(node.parentElement).display) && !/column/.test(styleOf(node.parentElement).flexDirection) && node.childElementCount < 2);
      const row = node.tagName === 'TR' || role === 'row';
      if (block || row) fresh();
      else if (cell && (lines[lines.length - 1].trim() || hasCellBefore(node))) add(' | ');
      else if (!/^inline$/.test(display)) add(' ');
      if (!isToggle(node) && node.tagName !== 'LABEL' && !(cell || row)) tag(node);
      if (node.getAttribute('aria-pressed') === 'true') add(' (pressed) ');
      const inner = node.tagName === 'IFRAME' ? sameOriginDocument(node)?.body : null;
      for (const child of inner ? inner.childNodes : T.childrenOf(node)) visit(child);
      if (links && node.tagName === 'A' && node.href) add(` <${shortAddress(node)}> `);
      if (block || row) fresh();
      else if (!/^inline$/.test(display)) add(' ');
    };
    visit(root);
    return lines.map(clean).filter(Boolean).join('\n').replace(/⟬(\S+?)⟭/g, '[$1]');
  };
  const sectionUnder = heading => {
    const ranked = heading.matches(HEADINGS);
    const rivals = [...heading.getRootNode().querySelectorAll(ranked ? HEADINGS : heading.tagName)].filter(other => other !== heading && (ranked ? rankOf(other) <= rankOf(heading) : other.matches(HEADINGS) || other.getAttribute('class') === heading.getAttribute('class')) && visible(other));
    const next = rivals.find(other => follows(heading, other));
    const inside = ranked ? underHeading(heading) : element => follows(heading, element) && (!next || !follows(next, element)) && element !== next;
    const under = heading.getBoundingClientRect().bottom - 4;
    let root = null;
    let beside = null;
    for (let node = heading, climbs = 0; climbs < 9 && node.parentElement && node !== document.body; node = node.parentElement, climbs++) {
      const parent = node.parentElement;
      const after = [...parent.children].filter(other => follows(node, other) && inside(other) && other !== next && visible(other) && (clean(other.innerText) || other.querySelector(CONTROL_SELECTOR)));
      const below = after.filter(other => other.getBoundingClientRect().top >= under);
      if (below.length) root = parent;
      else if (after.length) beside ||= parent;
      if (rivals.some(other => parent.contains(other) && !node.contains(other)) || /^(BODY|MAIN)$/.test(parent.tagName) || parent.matches('dialog,[role=dialog]')) break;
      if (below.length && (below.reduce((sum, other) => sum + clean(other.innerText).length, 0) > 40 || below.some(other => other.matches('table,ul,ol,form') || other.querySelector('table,li,input,[role=row]')))) break;
    }
    root ||= beside || heading.parentElement;
    if (!root) return null;
    return { root, keep: node => node === heading || heading.contains(node) || node.contains(heading) || inside(node) };
  };
  const isBig = element => !element.matches(CONTROL_SELECTOR) && !element.isContentEditable && (!!element.querySelector('table,[role=row],tr,li,p,div,section') || element.matches('tr,[role=row],table'));
  const shapesOf = element => {
    const boards = [element, ...everything(shadowOf(element) || element)].filter(each => each.tagName.toUpperCase() === 'SVG' && T.isBoard(each));
    const frame = reachBox(element);
    const board = boards.find(each => { const box = each.getBoundingClientRect(); return box.width * box.height * 3 > (frame.right - frame.left) * (frame.bottom - frame.top); });
    if (!board) return '';
    const items = controls().filter(item => item.element !== board && item.element !== element && T.composedContains(board, item.element));
    const words = everything(board).filter(each => each.matches('text,foreignObject') && clean(each.textContent) && visible(each) && !items.some(item => T.composedContains(item.element, each)));
    const lines = [...items.map(item => ({ element: item.element, text: `[${idOf(item)}] ${item.name || T.hintOf(item.element) || item.role}` })), ...words.map(each => ({ element: each, text: `"${clip(clean(each.textContent), 80)}"` }))].map(({ element: each, text }) => {
      const box = each.getBoundingClientRect();
      return { top: box.top, left: box.left, text: `${text}: at [${Math.round((box.left + box.right) / 2 - frame.left)}, ${Math.round((box.top + box.bottom) / 2 - frame.top)}], ${Math.round(box.width)}x${Math.round(box.height)}` };
    }).sort((one, other) => one.top - other.top || one.left - other.left);
    return lines.length ? `Shapes, by their middle (usable as at):\n${lines.slice(0, 80).map(line => line.text).join('\n')}${lines.length > 80 ? `\n(${lines.length - 80} more)` : ''}` : '';
  };
  const valueOf = (id, { links = false, max = 6000, ids = false } = {}) => {
    const element = alive(id);
    const shapes = element.matches('input,textarea,select') ? '' : shapesOf(element);
    const drawnOnly = shapes && !controls().some(item => item.element !== element && T.composedContains(element, item.element) && !item.element.closest('svg')) && !everything(element).some(each => !each.closest('svg') && [...each.childNodes].some(node => node.nodeType === 3 && node.data.trim()) && visible(each));
    if (drawnOnly) return clip(shapes, max);
    const fold = !element.matches(HEADINGS) && T.foldOf(element);
    if (fold && fold.panel && !fold.open) return `${clean(element.innerText)} (collapsed: click it to open it)`;
    const section = fold?.panel ? { root: fold.panel, keep: () => true, title: clean(element.innerText) } : element.matches(HEADINGS) || T.record(id)?.role === 'heading' ? sectionUnder(element) : null;
    if (section || shapes || isBig(element)) {
      const name = clean(element.innerText);
      let body = section ? laidOut(section.root, links, section.keep, ids && max) : laidOut(element, links, undefined, ids && max);
      if (section?.title) body = `${section.title}\n${body}`;
      for (let depth = 0; section && !section.title && [name, ''].includes(clean(body)) && section.root !== document.body && section.root.parentElement && depth < 8; depth++) body = laidOut((section.root = section.root.parentElement), links, section.keep, ids && max);
      const laid = body.replace(/(?:[ \t]*\|){3,}[ \t]*$/gm, ' |').replace(/(?:^[ \t|]*\|[ \t|]*(?:\n|$)){3,}/gm, block => `(${block.trim().split('\n').length} empty rows)\n`);
      const text = [laid.trimEnd(), shapes].filter(Boolean).join('\n');
      return text.length > max ? `${text.slice(0, max)}\n(cut: ${max} of ${text.length} characters; read a smaller part, or set max)` : text;
    }
    if (isToggle(element)) {
      const words = element.matches('input') ? '' : clean(element.innerText);
      return (T.isOn(element) ? 'on' : 'off') + (/[\p{L}\p{N}]/u.test(words) ? `: ${clip(words, 4000)}` : '');
    }
    const field = element.matches('input,textarea,select') || element.isContentEditable;
    const value = !field && !clean(element.innerText ?? '') ? T.record(id)?.name || nameOf(element, roleOf(element)) || '' : 'value' in element && /^(INPUT|TEXTAREA)$/.test(element.tagName) ? (T.isMasked(element) ? `(hidden, ${element.value.length} characters)` : element.value) : element.tagName === 'SELECT' ? element.selectedOptions[0]?.text : element.innerText;
    const address = links && !field && element.closest('a[href]')?.href;
    return (address ? `<${address}> ` : '') + clip(element.matches('textarea') || element.isContentEditable ? String(value).split('\n').map(clean).join('\n').replace(/\n{3,}/g, '\n\n').trim() : clean(value), 4000);
  };
  const mayFill = id => {
    const element = alive(id);
    return element.matches(HEADINGS) || (isBig(element) && !element.matches('tr,[role=row],td,th')) ? { title: element.matches(HEADINGS) ? clean(element.innerText) : '' } : null;
  };
  const SHIFTS = /^(transform|translate|scale|rotate|top|left|right|bottom|inset|height|width|maxHeight|max-height|margin|flex)/;
  const shifts = animation => (animation.transitionProperty ? SHIFTS.test(animation.transitionProperty) : (animation.effect.getKeyframes?.() || []).some(frame => Object.keys(frame).some(name => SHIFTS.test(name))));
  const moving = (id, placeOnly) => {
    const element = alive(id);
    let rest = 0;
    for (const animation of element.ownerDocument.getAnimations()) {
      const { target } = animation.effect || {};
      if (animation.playState !== 'running' || !target || !T.composedContains(target, element) || (placeOnly && !shifts(animation))) continue;
      const { endTime } = animation.effect.getComputedTiming();
      if (endTime <= 2000) rest = Math.max(rest, endTime - (animation.currentTime || 0));
    }
    return Math.round(rest);
  };
  const tick = id => {
    const holder = tickHolder(alive(id));
    return holder ? { on: T.isOn(holder), opens: /^menuitem/.test(roleOf(holder)), once: holder.type === 'radio' || holder.hasAttribute('aria-pressed') || /^(radio|menuitemradio)$/.test(roleOf(holder)) } : null;
  };
  const tickHolder = element => {
    if (/^menuitem(checkbox|radio)$/.test(roleOf(element)) && !element.hasAttribute('aria-checked')) return null;
    const input = element.matches('input[type=radio],input[type=checkbox]') ? element : element.tagName === 'LABEL' ? element.control : null;
    const own = input && /radio|checkbox/.test(input.type) ? input : (T.TOGGLE_ROLES.has(kindOf(element)) && kindOf(element) !== 'option') || element.hasAttribute('aria-pressed') ? element : null;
    const around = !own && !input && !element.closest('a[href],button,select,textarea,input,summary,[contenteditable=true],[role=button],[role=link]') ? element.closest('label')?.control : null;
    return own || (around && /^(radio|checkbox)$/.test(around.type) ? around : null);
  };
  const ARROWS = /[\s▾▼▿⌄˅🞃]+$/u;
  const titleBefore = element => {
    for (let node = element, climbs = 0; node && climbs < 5 && !/^(BODY|MAIN|HTML|FORM)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      for (let before = node.previousElementSibling; before; before = before.previousElementSibling) {
        const lines = SKIP_TAGS.has(before.tagName) || !visible(before) ? [] : (before.innerText || '').split('\n').map(clean).filter(line => /\p{L}/u.test(line));
        if (lines.length === 1) return low(before.textContent) === low(lines[0]) ? clean(before.textContent) : lines[0];
        if (lines.length) return lines.length < 4 ? lines[0] : leadOf(element);
      }
    }
    return '';
  };
  const pickedAt = new Map();
  const drawnAs = new WeakMap();
  let drawings = 0;
  const faceOf = (id, picks) => {
    const face = faceAt(id, picks);
    if (!face) return face;
    const element = T.record(id)?.element.deref();
    if (element && !drawnAs.has(element)) drawnAs.set(element, ++drawings);
    return { ...face, url: location.href, drawn: drawnAs.get(element) || 0 };
  };
  const faceAt = (id, picks) => {
    let element;
    try {
      element = alive(id);
    } catch (error) {
      const was = pickedAt.get(id);
      const now = was?.path && follow(was.path);
      const face = now && visible(now) ? pickFace(now, id, true) : null;
      if (face && face.name === was.name) return face;
      throw error;
    }
    const told = text => clip(clean(text), 40);
    const field = fieldIn(element);
    const holder = tickHolder(element);
    const named = (source, name) => {
      const role = kindOf(source) || roleOf(source);
      const title = name.length > 40 ? titleBefore(source.closest('label') || source) : '';
      if (title && low(name).startsWith(low(title))) name = title;
      const twins = controls().filter(item => !T.composedContains(item.element, source) && !T.composedContains(source, item.element) && item.role === role && clean(item.name) === clean(name)).length;
      const place = twins ? T.rowContext(source, name) || T.sectionOf(source, name) : '';
      return told(name.replace(/[\s:*]+$/, '')) + (place && low(place) !== low(name) ? ` (${told(place)})` : '');
    };
    if (holder) {
      const role = roleOf(holder);
      const row = role === 'checkbox' && !T.groupLabel(holder) && !!T.rowContext(holder, nameOf(holder, role));
      if (/^(radio|menuitemradio)$/.test(role) || holder.type === 'radio') {
        const box = holder.closest('[role=radiogroup],fieldset,[role=menu]');
        const peers = controls().filter(item => item.role === role && (holder.name ? item.element.name === holder.name && item.element.form === holder.form : (item.element.closest('[role=radiogroup],fieldset,[role=menu]') || item.element.parentElement) === (box || holder.parentElement)));
        const group = T.groupLabel(holder) || groupQuestion(holder, peers.map(item => item.element));
        return { key: `${holder.name || ''}|${group}|${peers.length && idOf(peers[0])}`, kind: 'radio', name: told(group.replace(/[\s:*]+$/, '')), value: told(peers.find(item => T.isOn(item.element))?.name || '') };
      }
      const name = nameOf(holder, role) || T.hintOf(holder) || T.groupLabel(holder);
      return { key: id, kind: 'toggle', name: named(holder, name), value: T.isOn(holder) ? 'on' : 'off', row };
    }
    if (element.tagName === 'SELECT') return { key: id, kind: 'select', name: named(element, nameOf(element, 'select') || T.groupLabel(element) || leadOf(element)), value: told([...element.selectedOptions].map(option => clean(option.text)).join(', ')) };
    if (roleOf(element) === 'slider') return { key: id, kind: 'slider', name: named(element, nameOf(element, 'slider') || leadOf(element)), value: told(element.getAttribute('aria-valuetext') || (element.tagName === 'INPUT' ? element.value : element.getAttribute('aria-valuenow')) || '') };
    if (field) return isSecret(field) || /^(file|submit|button|reset|image|hidden)$/.test(field.type) ? null : { key: id, kind: 'text', name: named(field, nameOf(field, roleOf(field)) || leadOf(field)), value: clean(field.value).slice(0, 3000), whole: field.value };
    if (element.isContentEditable) return { key: id, kind: 'text', name: named(element, clean(element.getAttribute('aria-label')) || leadOf(element)), value: clean(element.innerText).slice(0, 3000), whole: clean(element.innerText) };
    const face = pickFace(element, id, picks);
    if (face) pickedAt.set(id, { path: face.name ? pathTo(element) : null, name: face.name });
    return face;
  };
  const pickFace = (element, id, picks) => {
    const told = text => clip(clean(text), 40);
    const text = (element.innerText || '').trim();
    if (!picks && !/^(listbox|menu|true)$/.test(element.getAttribute('aria-haspopup') || '') && !element.hasAttribute('aria-expanded') && roleOf(element) !== 'combobox' && !ARROWS.test(text)) return null;
    const value = clean(text).replace(ARROWS, '');
    if (value.length > 60) return null;
    const label = T.textOfIds(element, 'aria-labelledby') || clean(element.getAttribute('aria-label')) || clean(element.labels?.[0]?.innerText);
    const own = label && clean(label.replace(ARROWS, '').replace(value, '')) ? label.replace(value, '') : titleBefore(element) || leadOf(element);
    return { key: id, kind: 'pick', picks: !!picks, name: told(own.replace(/[\s:*]+$/, '')), value: told(value) };
  };

  const OPTION = '[role=option],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=treeitem],li';
  const stacked = element => {
    let node = element;
    for (let depth = 0; depth < 5; depth++) {
      if ([...node.childNodes].some(child => child.nodeType === 3 && child.nodeValue.trim())) return [];
      const parts = [...node.children].filter(child => clean(child.innerText) && visible(child));
      if (parts.length !== 1) {
        const boxes = parts.map(part => part.getBoundingClientRect());
        return parts.length > 1 && boxes.every((box, position) => !position || box.top >= boxes[position - 1].bottom - 2) ? parts.flatMap(part => (part.querySelector('*') ? [part, ...stacked(part)] : [part])) : [];
      }
      node = parts[0];
    }
    return [];
  };
  const listed = () => {
    const { all } = world();
    const found = inOnePass(() => all.filter(element => (element.matches(OPTION) || kindOf(element)) && visible(element)));
    const holders = new Set();
    for (const each of found) for (let node = each.parentNode; node && !holders.has(node); node = node.parentNode) holders.add(node);
    const extra = found.filter(element => !element.matches(OPTION + ',' + CONTROL_SELECTOR) && !holders.has(element)).flatMap(stacked);
    return found.concat(extra);
  };
  let before = new Set();
  const isOpen = id => {
    const element = alive(id);
    if (!element.hasAttribute('aria-expanded') && T.dropdownOf(element)?.open) return true;
    if (element.getAttribute('aria-expanded') !== 'true' || element.matches('input:not([readonly]),textarea:not([readonly])')) return false;
    return popupsOf(element).some(popup => visible(popup) && clean(popup.innerText)) || listed().some(item => item.matches('[role=option]'));
  };
  const popupsOf = element => (element.getAttribute('aria-controls') || element.getAttribute('aria-owns') || '').split(' ').map(each => each && document.getElementById(each)).filter(Boolean);
  const markOptions = (open, id) => {
    const own = open && !popupsOf(alive(id)).length && T.popupBy(alive(id));
    const popups = own ? [own] : open ? popupsOf(alive(id)) : [];
    before = new Set(open && !popups.length ? [] : listed().filter(element => !element.matches('[role=option]') && !popups.some(popup => popup.contains(element))));
    return before.size;
  };
  const optionItems = id => {
    let self = null;
    try {
      self = alive(id);
    } catch {}
    const name = clean(T.record(id)?.name);
    const owned = self ? popupsOf(self) : [];
    const fresh = listed().filter(element => !before.has(element) && element !== self && !owned.includes(element) && !(self && T.composedContains(element, self)) && clean(element.innerText) && (self || clean(element.innerText) !== name));
    const leaf = fresh.filter(element => !fresh.some(other => other !== element && element.contains(other)));
    if (leaf.length || !self) return leaf;
    const pool = owned.length ? owned : [self];
    const inside = listed().filter(element => element !== self && pool.some(holder => holder.contains(element)) && element.matches('[role=option],li,[role=menuitem]'));
    if (inside.length) return inside;
    const bare = owned.flatMap(holder => [...holder.querySelectorAll('[tabindex],[data-value],[id*=option i]')]).filter(element => clean(element.innerText) && visible(element));
    const rows = bare.filter(element => !bare.some(other => other !== element && other.contains(element) && clean(other.innerText) === clean(element.innerText)));
    return rows.length ? rows : listed().filter(element => element.matches('[role=option]'));
  };
  const optionRows = items => {
    const rows = items.length === 1 && !items[0].matches('[role=option],li') ? [...items[0].children].filter(each => visible(each) && clean(each.innerText)) : [];
    const stacked = rows.length > 1 && rows.every((row, index) => row.tagName === rows[0].tagName && (!index || row.getBoundingClientRect().top >= rows[index - 1].getBoundingClientRect().bottom - 2));
    return stacked ? rows : [];
  };
  const redrawn = () => {
    const old = new Set([...before].filter(element => !element.isConnected && !element.matches('[role=option]')).map(element => `${element.tagName} ${clean(element.textContent)}`));
    return element => old.has(`${element.tagName} ${clean(element.textContent)}`);
  };
  const tickNames = id => {
    const opener = alive(id);
    const ticks = controls().filter(item => /^(checkbox|switch|radio)$/.test(item.role) && item.name && visible(item.element));
    for (let node = T.composedParent(opener), climbs = 0; node && climbs < 4 && !/^(BODY|MAIN|HTML)$/.test(node.tagName); node = T.composedParent(node), climbs++) {
      const near = ticks.filter(item => T.composedContains(node, item.element));
      if (near.length) return near.slice(0, 25).map(item => clip(item.name, 60));
    }
    return [];
  };
  const optionNames = id => (items => (optionRows(items).length ? optionRows(items) : items))(optionItems(id).filter((same => element => !same(element))(redrawn()))).map(element => clip(clean(element.innerText), 60)).slice(0, 25);
  const option = (wanted, id, early) => {
    const items = optionItems(id).filter(element => element.matches(OPTION) || element.querySelectorAll('[role=option],[role=menuitem],[role=menuitemradio]').length < 2);
    const search = elements => matchOption(elements.map(element => ({ element, role: kindOf(element) || roleOf(element) || 'option', name: clip(clean(element.innerText), 200) })), wanted, item => item.name);
    const inside = search(optionRows(items));
    const loose = inside.length ? inside : search(items);
    const titled = loose.length > 1 ? loose.filter(item => low((item.element.innerText || '').split('\n').find(line => line.trim())) === low(wanted)) : [];
    const found = titled.length ? titled : loose;
    if (!found.length || (early && found.every(item => item.element.getBoundingClientRect().height < 8))) return null;
    const twins = found.filter((item, index) => item.role === found[0].role && visible(item.element) && !found.some((other, place) => place !== index && (other.element.contains(item.element) || item.element.contains(other.element)))).length;
    return found.every(item => item.name === found[0].name) ? { id: idOf(found[0]), twins } : { many: found.slice(0, 8).map(describe) };
  };
  const isEntry = id => alive(id).matches('textarea,[contenteditable=true],input:not([type=submit],[type=button],[type=image],[type=reset],[type=checkbox],[type=radio])');
  const typable = id => {
    let element = null;
    try {
      element = alive(id);
    } catch {}
    return !!element?.matches('input:not([readonly]),textarea:not([readonly])') || !!document.activeElement?.matches('input:not([readonly]),textarea:not([readonly]),[contenteditable=true]');
  };
  const heldByCursor = id => {
    const field = deepActive();
    const own = field?.matches('input:not([readonly]),textarea:not([readonly])') ? field : fieldIn(alive(id));
    return own && own === field && !isSecret(own) ? clip(clean(own.value), 80) : '';
  };
  const radioIn = (target, wanted) => {
    const radios = controls().filter(item => item.role === 'radio');
    if (!radios.length) return null;
    const holder = item => item.element.closest('[role=radiogroup],fieldset') || item.element.parentElement?.parentElement;
    const together = item => radios.filter(other => (item.element.name ? other.element.name === item.element.name && other.element.form === item.element.form : !other.element.name && holder(other) === holder(item)));
    const groups = new Map();
    for (const item of radios) if (![...groups.values()].flat().includes(item)) groups.set(item, together(item));
    const bare = text => low(text || '').replace(/[\s:*]+$/, '');
    let found = [...groups.values()];
    if (target.id) {
      const element = alive(target.id);
      if (roleOf(element) !== 'radio' && !element.matches('fieldset,[role=radiogroup],[role=group]')) return null;
      found = found.filter(members => members.some(item => item.element === element || element.contains(item.element)));
    } else {
      if (target.css != null || target.text == null || (target.role && !/^(radio|radiogroup|group|fieldset)$/.test(target.role))) return null;
      if (target.in) {
        const inside = scopeFor(target.in);
        found = found.filter(members => inside(members[0].element));
      }
      if (target.near) found = found.filter(members => closeness(members[0].element, low(target.near)));
      const named = members => bare(T.groupLabel(members[0].element) || groupQuestion(members[0].element, members.map(item => item.element))) === bare(target.text);
      const own = target.role === 'radio' ? found.filter(members => members.some(item => low(item.name) === low(target.text))) : [];
      if (!own.length && controls().some(item => item.role !== 'radio' && (isField(item) || /^(select|combobox)$/.test(item.role)) && bare(item.name) === bare(target.text))) return null;
      found = own.length ? own : found.filter(named);
    }
    if (found.length !== 1) return null;
    const [members] = found;
    const fits = matchOption(members, String(wanted), item => clean(item.name || item.element.value));
    return fits.length === 1 ? { id: idOf(fits[0]) } : { names: members.map(item => clip(clean(item.name || item.element.value), 60)), many: fits.length };
  };
  const choiceMarked = (optionId, wanted, fresh) => {
    let element;
    try {
      element = reader.resolve(optionId);
    } catch {
      return false;
    }
    if (!fresh && !low(element.textContent).includes(low(wanted)) && !alternatives(wanted).some(each => low(element.textContent).includes(low(each)))) return false;
    const item = element.closest('[role=option],[role=menuitemradio],[role=menuitemcheckbox],li') || element;
    const peers = [...(item.parentElement?.children || [])].filter(other => other !== item);
    const CHECK = '[class*=check i]:not(input),[data-icon*=check i],[class*=tick i]';
    const signed = each => /^\s*[✓✔☑]|[✓✔☑]\s*$/.test(each.textContent) || [...each.querySelectorAll(CHECK)].some(sign => sign.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !/uncheck/i.test(sign.getAttribute('class') || ''));
    const named = each => [each.getAttribute('aria-selected'), each.getAttribute('aria-checked')].includes('true') || !!each.querySelector('input:checked') || /(^|[\s_-])(is-?)?(selected|checked|chosen)(?=$|\s)/i.test(each.getAttribute('class') || '');
    return [signed, named].some(test => test(item) && !(peers.length && peers.every(test)));
  };
  const optionsShown = id => optionItems(id).length > 0;
  const showsChoice = (id, wanted) => {
    const several = alternatives(wanted).map(each => showsChoice(id, each));
    if (several.length) return several.includes(true) || (several.includes(null) ? null : false);
    let element;
    try {
      element = alive(id);
    } catch {
      return null;
    }
    const text = unaccented(low(wanted));
    let holder = element.closest('[class*=select],[class*=dropdown],[class*=combo],[role=combobox]') || element.parentElement;
    for (let node = holder, climbs = 0; node && climbs < 5; node = node.parentElement, climbs++) {
      if (/^(BODY|FORM|MAIN|TD|TR|LI|FIELDSET)$/.test(node.tagName) || node.offsetHeight > 160 || [...node.querySelectorAll('input:not([type=hidden]),select,textarea,[role=combobox]')].some(other => other !== element && !element.contains(other) && !other.contains(element) && visible(other))) break;
      holder = node;
    }
    const values = [element.value, element.innerText, holder?.innerText, shellOf(element)?.innerText, ...[...(holder?.querySelectorAll('input') || [])].map(input => input.value)].map(value => unaccented(low(value))).filter(Boolean);
    if (values.some(value => value.includes(text) || (value.length > 1 && text.includes(value)))) return true;
    const parts = [...new Set(text.split(/[^\p{L}\p{N}]+/u).filter(Boolean))];
    const open = optionItems(id);
    for (let node = holder?.parentElement, climbs = 0; node && climbs < 3 && (node.innerText || '').length < 600; node = node.parentElement, climbs++) {
      const chips = [...node.querySelectorAll('*')].filter(each => each.childElementCount < 3 && low(each.innerText).startsWith(text) && !open.some(item => item.contains(each)) && visible(each));
      if (chips.length) return true;
    }
    return values.some(value => {
      const has = new Set(value.split(/[^\p{L}\p{N}]+/u));
      return parts.filter(part => has.has(part)).length >= Math.max(1, parts.length * 0.6);
    });
  };

  const DECLINE = /^(only necessary|necessary only|only essential|essential only|use (only )?(necessary|essential) cookies( only)?|(only )?(accept |allow )?(only )?(strictly )?(necessary|essential)( cookies)?( only)?|(reject|decline)( all| optional| additional| non-essential| analytics| marketing| tracking| statistics| performance| advertising)?( cookies)?|refuse( all)?( cookies)?|deny( all)?|continue without accepting|(alle|optionale|nicht notwendige)?( ?cookies)? ?(ablehnen|verweigern)|alles ablehnen|ablehnen (und|&) schließen|(ablehnen|weiter) ohne (zustimmung|einwilligung)|weiter ohne (zustimmung|einwilligung|akzeptieren)|(nur|bara|kun|endast|solo|sólo|seulement|uniquement|alleen|tylko|samo|jen|pouze|len|csak|apenas|somente|numai|doar) (\S+ )?(notwendig|erforderlich|essen[tz]i|technisch|necess|nécess|necesar|noodzak|niezb|nužn|neophodn|obavezn|bitn|osnovn|nezbytn|nevyhnutn|szükség|nødvend|nödvänd)\S*( \S+){0,2}|(tout|tous) refuser|(je )?refuser?( tout)?( les cookies)?|refuser et fermer|continuer sans accepter( →)?|rechazar(las)?( todas?| todo)?( las cookies)?|solo (las )?(necesarias|necessari)|rifiuta( tutt[oi])?( i cookie)?|continua senza accettare|(alles |alle )?(cookies )?weigeren|alleen noodzakelijke( cookies)?|odrzuć( wszystkie)?|rejeitar( todos| tudo)?|avvis alle|afvis alle|neka alla|odbij(am|te)?( sve)?( kolačiće)?|ne (prihvaćam|prihvatam|slažem se)|samo (nužni|neophodni|obavezni)( kolačići)?|одбиј(ам|те)?( све)?|не прихватам|elutasítom|az összes elutasítása|odmítnout( vše)?|odmietnuť( všetko)?|respinge( tot)?|отхвърляне на всички|απόρριψη όλων|hylkää kaikki|tümünü reddet|reddet|отклонить( все)?|רק הכרחיות|דחה הכל|رفض( الكل)?|すべて拒否(する)?|拒否する|모두 거부|거부|全部拒绝|拒绝|zavrni( vse)?)$/i;
  const DECLINE_BUT = /^(reject|decline|refuse|deny|odbij(te|am)?|odbaci(te)?|zavrnite|alle|ablehnen|refuser|rechazar|rifiuta|weiger|odrzuć|odmítnout)( \S+){0,2},? (but|except|osim|razen|außer|bis auf|sauf|excepto|salvo|tranne|behalve|oprócz|kromě)( \S+){0,3}$/i;
  const NO_THANKS = /^(no,? ?(thanks|thank you)|i (do not|don.t) (accept|agree|consent)|do not (accept|agree|consent)|disagree|nein,? ?danke|non,? ?merci|no,? ?gracias|no,? ?grazie|nee,? ?(bedankt|dank je)|nej ?tack|nej ?tak|nei ?takk|ne,? ?hvala|nie,? ?dziękuję)$/i;
  const STAY = /^(stay (signed|logged) in|keep me (signed|logged) in|continue session|extend( my)? session|stay connected|i'?m still here|yes, keep me signed in)$/i;
  const nagged = (button, topic) => {
    for (let node = T.composedParent(button), climbs = 0; node?.nodeType === 1 && (node !== document.body || window.parent !== window) && node.tagName !== 'HTML' && climbs < 8; node = T.composedParent(node), climbs++) {
      const text = node.innerText || '';
      if (text.length > (window.parent !== window ? 20000 : 2500)) return false;
      if (topic.test(text)) return true;
    }
    return false;
  };
  const WALL = /cookie|consent|privacy|gdpr|cmp|sp_message|didomi|trustarc|truste|onetrust|quantcast|usercentrics/i;
  const isWall = frame => {
    if (sameOriginDocument(frame)) return false;
    const box = frame.getBoundingClientRect();
    if (box.width < 200 || box.height < 60 || box.bottom < 0 || box.top > innerHeight || !onScreen(frame)) return false;
    if (WALL.test([frame.src, frame.id, frame.name, frame.title].join(' '))) return true;
    for (let node = frame, climbs = 0; node && node.nodeType === 1 && climbs < 5; node = T.composedParent(node), climbs++) if (styleOf(node).position === 'fixed') return true;
    return false;
  };
  const refused = new WeakMap();
  const again = element => {
    const times = refused.get(element) || 0;
    refused.set(element, times + 1);
    return times < 2;
  };
  const nag = calm => {
    const mutations = performance.timeOrigin + '|' + reader.mutations();
    if (calm === mutations) return null;
    const all = everything(document);
    for (const button of all.filter(element => element.matches('button,[role=button],a,input[type=button],input[type=submit]'))) {
      const name = clean(button.innerText || button.value || button.getAttribute('aria-label'));
      if (!name || name.length > 45) continue;
      const why = (DECLINE.test(name) || DECLINE_BUT.test(name) || NO_THANKS.test(name)) && nagged(button, /cookie|consent|gdpr|privacy|privatsphäre|datenschutz|partners/i) ? 'cookie bar' : STAY.test(name) && nagged(button, /session|inactiv|idle|expire|time ?out/i) ? 'session prompt' : '';
      if (why && visible(button) && again(button)) return { id: idOf({ element: button, role: roleOf(button) || 'button', name }), name, why, mutations };
    }
    for (const words of all) {
      if (words.childElementCount || words.tagName === 'OPTION') continue;
      const name = clean(words.textContent);
      if (!name || name.length > 45 || !(DECLINE.test(name) || DECLINE_BUT.test(name)) || styleOf(words).cursor !== 'pointer' || !visible(words)) continue;
      if (nagged(words, /cookie|consent|gdpr|privacy|privatsphäre|datenschutz|partners/i) && again(words)) return { id: idOf({ element: words, role: roleOf(words) || 'clickable', name }), name, why: 'cookie bar', mutations };
    }
    return { mutations, walls: all.some(element => element.tagName === 'IFRAME' && isWall(element)) };
  };

  const jpegOf = async (canvas, quality) => {
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality })).arrayBuffer());
    let binary = '';
    for (let start = 0; start < bytes.length; start += 8192) binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
    return btoa(binary);
  };
  const bitmapOf = picture => createImageBitmap(new Blob([Uint8Array.from(atob(picture), letter => letter.charCodeAt(0))], { type: 'image/jpeg' }));
  const resized = async (picture, [width, height]) => {
    const bitmap = await bitmapOf(picture);
    if (bitmap.width === width) return picture;
    const canvas = new OffscreenCanvas(width, height);
    const paint = canvas.getContext('2d');
    paint.imageSmoothingQuality = 'high';
    paint.drawImage(bitmap, 0, 0, width, height);
    return jpegOf(canvas, 0.8);
  };
  const sheet = async (picture, cells, scale) => {
    const bitmap = await bitmapOf(picture);
    const big = cells.filter(cell => cell.width > 120 || cell.height > 120);
    const small = cells.filter(cell => !big.includes(cell));
    const width = Math.max(360, ...big.map(cell => cell.width));
    const perRow = Math.floor(width / 72);
    const rows = Math.ceil(small.length / perRow) * 70;
    const canvas = new OffscreenCanvas(width, Math.max(20, rows + big.reduce((sum, cell) => sum + cell.height + 20, 0)));
    const paint = canvas.getContext('2d');
    paint.fillStyle = '#fff';
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.font = 'bold 13px sans-serif';
    small.forEach((cell, position) => {
      const [x, y] = [(position % perRow) * 72, Math.floor(position / perRow) * 70];
      const zoom = Math.min(1.4, 44 / Math.max(cell.width, cell.height));
      paint.fillStyle = '#c00';
      paint.fillText(cell.id, x + 4, y + 13);
      paint.drawImage(bitmap, cell.left * scale, cell.top * scale, cell.width * scale, cell.height * scale, x + 4, y + 18, cell.width * zoom, cell.height * zoom);
    });
    let y = rows;
    for (const cell of big) {
      paint.fillStyle = '#c00';
      paint.fillText(cell.id, 4, y + 14);
      paint.drawImage(bitmap, cell.left * scale, cell.top * scale, cell.width * scale, cell.height * scale, 0, y + 18, cell.width, cell.height);
      y += cell.height + 20;
    }
    return jpegOf(canvas, 0.8);
  };

  const dialogTitle = () => {
    const { modal } = world();
    if (!modal) return '';
    const heading = [...modal.querySelectorAll(HEADINGS)].find(visible);
    return clean(heading ? heading.innerText : modal.getAttribute('aria-label') || '').slice(0, 80);
  };
  const SECRET = /passw|passcode|passphrase|\bpin\b|cvc|cvv|csc|security code|card ?(number|no)|\biban\b|account number|routing number|sort code|social security|\bssn\b|tax id|one.?time|verification code|\botp\b|2fa|secret|api.?key|token|kartennummer|passwort|lozink|contrase|mot de passe/i;
  const secretName = element => SECRET.test([element.name, element.id, element.placeholder, element.getAttribute('aria-label'), nameOf(element, roleOf(element))].join(' '));
  const isSecret = element => element.type === 'password' || /^(cc-|one-time-code|current-password)/.test(element.autocomplete || '') || (T.isMasked?.(element) ?? false) || (element.matches?.('input,textarea,[contenteditable]') && secretName(element));
  const shownCount = () => {
    let hash = 7;
    for (const field of world().all) if (/^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName)) for (const letter of `${field.value}|${field.checked}`) hash = (hash * 31 + letter.codePointAt(0)) | 0;
    return `${[...document.querySelectorAll(CONTROL_SELECTOR)].filter(element => element.checkVisibility({ visibilityProperty: true })).length}|${hash}`;
  };
  const stateKey = () => {
    let hash = 7;
    const markup = document.body?.innerHTML || '';
    const stride = Math.max(1, Math.floor(markup.length / 400_000));
    for (let at = 0; at < markup.length; at += stride) hash = (hash * 31 + markup.charCodeAt(at)) | 0;
    return `${location.href}|${dialogTitle()}|${markup.length}|${hash}`;
  };
  const doorOf = item => {
    if (!/^(link|button|tab|menuitem|clickable)$/.test(item.role) || !item.name) return '';
    const link = item.element.closest('a[href]')?.href || '';
    return link || item.element.closest('nav,header,aside,[role=navigation],[role=tablist],[role=banner]') ? `${item.role}|${uncounted(item.name)}|${link}` : '';
  };
  const ordinary = text => {
    const words = clean(text).split(' ').filter(word => /^\p{Lu}\p{Ll}{3,}$/u.test(word)).map(word => word.toLowerCase());
    if (!words.length) return false;
    const page = document.body.innerText.slice(0, 200_000);
    return words.some(word => new RegExp(`(?<![\\p{L}\\p{N}@._/-])${word}(?![\\p{L}\\p{N}@_/-])`, 'u').test(page));
  };
  const sharedWords = (first, second) => {
    const [one, two] = [first, second].map(text => clean(text).split(' ').filter(Boolean));
    let best = [];
    for (let start = 0; start < one.length; start++) for (let size = one.length - start; size > Math.max(1, best.length); size--) {
      const run = one.slice(start, start + size);
      if (two.some((word, at) => run.every((each, index) => low(each) === low(two[at + index] ?? '')))) best = run;
    }
    return best.join(' ');
  };
  const recipe = (id, values = [], kind = '') => {
    const element = alive(id);
    const own = controls().find(item => item.element === element);
    const role = own?.role || T.record(id)?.role || roleOf(element);
    const name = clean(own?.name ?? T.record(id)?.name ?? '');
    const grouped = element.type === 'radio' || element.type === 'checkbox' || element.getAttribute('role') === 'radio';
    const box = element.closest('tr,li,[role=row],[role=listitem]')?.innerText || '';
    const around = T.rowContext(element, name) || (values.some(value => value && low(box).includes(low(value))) ? clean(box).slice(0, 80) : '');
    const row = grouped ? '' : around;
    const group = grouped ? around : '';
    const section = T.sectionOf(element, name);
    const hint = around && (grouped || /\d/.test(leadOf(element))) ? '' : leadOf(element);
    const showsValue = kind === 'select' && element.tagName !== 'SELECT' && !element.getAttribute('aria-label') && !element.getAttribute('aria-labelledby') && !(element.labels?.length) && !!(hint || section);
    const item = !!row || /^(option|treeitem|gridcell|row|listitem|text)$/.test(role) || (role === 'clickable' && !lasting({ element, role, name }));
    const held = (text, least = 3) => values.filter(value => value && (low(text) === low(value) || (value.length >= least && low(text).includes(low(value))))).sort((a, b) => b.length - a.length);
    const bare = uncounted(name) && clean(name).replace(/\s*[(\[]?\d+[)\]]?$/, '');
    const inName = held(name);
    const inRow = held(row || (around && element.closest('tr,li,[role=row],[role=listitem]')?.innerText) || '');
    if (around && !inRow.length && !inName.length) inRow.push(...values.map(value => sharedWords(value, around)).filter(text => text.length > 5).sort((a, b) => b.length - a.length).slice(0, 2));
    const texts = showsValue ? [] : [...new Set([...(inName.length && name.length < inName[0].length + 24 ? [name] : []), ...inName, ...(item && inRow.length && !inName.length && name.length > 40 ? [] : [bare || name])])].filter(Boolean).slice(0, 5);
    const free = [['near', '', '']];
    const labelled = hint ? [['label', hint, 'section']] : [];
    const valued = around ? inRow.map(text => ['near', text, 'value']) : [];
    const places = [...valued, ...(texts.length ? [...free, ...labelled] : labelled), ...[[group, 'group'], [row.slice(0, 60).trim(), 'row'], [section, 'section']].filter(([text]) => text).map(([text, from]) => ['near', text, from]), ...(texts.length ? [] : free)];
    const same = found => found.element === element || T.composedContains(found.element, element) || T.composedContains(element, found.element);
    const fits = on => {
      tier = 0;
      const found = candidates(on);
      return { ok: found.length === 1 && same(found[0]) && (tier < 3 || held(on.text || '', 1).length > 0), found };
    };
    const facts = { lead: hint, role, item, ordinary: ordinary(name), dialog: dialogTitle(), url: location.href, before: stateKey(), door: own ? doorOf(own) : '', doors: controls().map(doorOf).filter(Boolean).slice(0, 200), secret: isSecret(element), label: clean((showsValue || !name || name.length < 4 ? hint : '') || group || (showsValue ? section : name) || section).slice(0, 60) };
    const aim = (text, key, where) => ({ ...(text ? { text } : {}), ...(role === 'text' ? {} : { role }), ...(where ? { [key]: where } : {}) });
    for (const [key, where, nearIs] of places) for (const text of grouped && nearIs === 'value' ? ['', ...texts] : texts.length ? texts : ['']) {
      const on = aim(text, key, where);
      if ((on.text || on.role) && fits(on).ok) return { ...facts, on, nearIs };
    }
    for (const [key, where, nearIs] of [...places].reverse()) {
      const on = aim(texts[0], key, where);
      const { found } = fits(on);
      const at = found.findIndex(each => each.element === element);
      if (at >= 0 && found.length < 12) return { ...facts, on: { ...on, which: at + 1 }, nearIs, of: found.length };
    }
    return { ...facts, on: null };
  };
  const nowShows = (lead, role, before, text, full) => {
    const found = candidates({ label: lead, role });
    if (found.length !== 1) return '';
    const now = clean(found[0].element.innerText || found[0].name);
    const same = [text, now].find(each => each && low(now).includes(low(each)) && low(full + ' ' + text).includes(low(each)));
    return same && (!low(before).includes(low(same)) || (role !== 'button' && low(uncounted(full)) === low(same))) ? same : '';
  };
  let watching = null;
  const looksLikeCard = text => {
    const digits = String(text).replace(/[\s-]/g, '');
    if (!/^\d{13,19}$/.test(digits)) return false;
    return [...digits].reverse().reduce((sum, digit, at) => sum + (at % 2 ? (digit * 2 > 9 ? digit * 2 - 9 : digit * 2) : +digit), 0) % 10 === 0;
  };
  const stopWatching = () => {
    watching?.end();
    watching = null;
  };
  const watchUser = values => {
    if (watching) return;
    const send = entry => {
      try {
        globalThis.pageSaw(JSON.stringify(entry));
      } catch {}
    };
    const inner = window.top !== window;
    const told = (met, more) => {
      const { doors, before, ...rest } = met;
      return { ...rest, before, doors: doors?.slice(0, 60), ...(inner ? { url: '' } : {}), ...more };
    };
    const TEXT = 'input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file],[type=image],[type=range],[type=color]),textarea,[contenteditable=""],[contenteditable=true],[contenteditable=plaintext-only]';
    const controlAt = event => {
      const path = event.composedPath().filter(node => node.nodeType === 1);
      const all = controls();
      for (const node of path) {
        const item = all.find(each => each.element === node) || (node.tagName === 'LABEL' && node.control && all.find(each => each.element === node.control));
        if (item) return item;
      }
      return null;
    };
    const meet = (item, kind) => {
      try {
        return recipe(idOf(item), values, kind);
      } catch {
        return null;
      }
    };
    const open = new Map();
    let pressed = null;
    let previous = null;
    const flush = (element, enter) => {
      const met = open.get(element);
      open.delete(element);
      if (!met) return;
      const text = 'value' in element ? element.value : element.innerText;
      const secret = met.secret || isSecret(element) || looksLikeCard(text);
      send(told(met, { kind: 'type', text: secret ? '' : text, secret, enter }));
    };
    const flushAll = () => {
      for (const element of [...open.keys()]) flush(element);
    };
    const down = event => {
      if (!event.isTrusted || event.button) return;
      const item = controlAt(event);
      pressed = item && { item, met: meet(item, ''), as: meet(item, 'select'), on: tickOf(item) };
    };
    const tickOf = item => (T.TOGGLE_ROLES.has(item.role) ? T.isOn(item.element) : null);
    const click = event => {
      if (!event.isTrusted) return;
      const item = controlAt(event);
      if (!item) return;
      const own = pressed?.item.element === item.element ? pressed : { item, met: meet(item, ''), as: meet(item, 'select'), on: null };
      pressed = null;
      if (item.element.matches('select,' + TEXT) || !own.met) return;
      flushAll();
      const last = previous;
      const shown = last?.item.element.isConnected ? clean(last.item.element.innerText || last.item.element.value) : '';
      previous = own;
      const state = own.on;
      const wrote = { ...own.met };
      const number = Math.random().toString(36).slice(2);
      send(told(wrote, { kind: 'click', number, effect: 'shown' }));
      setTimeout(() => {
        const text = last?.item.element.isConnected ? clean(last.item.element.innerText || last.item.element.value) : '';
        const chosen = clean(own.item.name);
        if (last && chosen && last.item.element !== item.element && text !== shown && low(text).includes(low(chosen))) return send({ number, turn: 'select', ...told(last.as || last.met, {}), text: chosen });
        const now = item.element.isConnected ? tickOf({ element: item.element, role: item.role }) : null;
        if (state != null && now != null && now !== state) send({ number, turn: 'check', to: now });
      }, 250);
    };
    const metOn = (element, kind) => {
      const item = controls().find(each => each.element === element);
      return item && meet(item, kind);
    };
    const input = event => {
      const element = event.composedPath()[0];
      if (!event.isTrusted || !element.closest) return;
      const field = element.closest(TEXT);
      if (!field || open.has(field)) return;
      const met = metOn(field, 'type');
      if (met) open.set(field, met);
    };
    const change = event => {
      const element = event.composedPath()[0];
      if (!event.isTrusted) return;
      if (element.tagName === 'SELECT') {
        const met = metOn(element, 'select');
        if (met) for (const each of element.selectedOptions) send(told(met, { kind: 'select', text: clean(each.label) }));
      } else if (element.type === 'file') {
        const met = metOn(element, 'upload');
        if (met) send(told(met, { kind: 'upload' }));
      } else flush(element);
    };
    const key = event => {
      if (!event.isTrusted || event.key !== 'Enter' || event.isComposing) return;
      const field = event.composedPath()[0].closest?.(TEXT);
      if (!field || field.tagName === 'TEXTAREA' || field.isContentEditable) return;
      if (!open.has(field)) {
        const met = metOn(field, 'type');
        if (met) open.set(field, met);
      }
      flush(field, true);
    };
    const away = event => flush(event.composedPath()[0]);
    const listeners = [['pointerdown', down], ['click', click], ['input', input], ['change', change], ['keydown', key], ['blur', away], ['pagehide', flushAll]];
    for (const [name, handler] of listeners) addEventListener(name, handler, true);
    watching = {
      end: () => {
        flushAll();
        for (const [name, handler] of listeners) removeEventListener(name, handler, true);
      },
    };
    if (!inner) send({ kind: 'page', url: location.href });
  };
  const lasting = item => {
    if (!item.name || item.name.length > 48 || T.rowContext(item.element, item.name)) return false;
    if (/^(option|treeitem|gridcell)$/.test(item.role)) return false;
    const href = item.element.closest('a[href]')?.getAttribute('href') || '';
    if (/[/_=-]\d+\b|[0-9a-f]{12,}/i.test(href)) return false;
    const twins = item.element.parentElement?.parentElement?.children.length || 0;
    return !(item.role === 'clickable' && (item.name.length > 28 || twins > 6));
  };
  const mainText = () => (document.querySelector('main,[role=main],article') || document.body).innerText.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const hrefs = target => [...new Set(candidates(target).map(({ element }) => (element.closest('a[href]') || element.querySelector('a[href]'))?.href).filter(href => /^https?:/.test(href || '')))];

  const neighbours = id => {
    const element = alive(id);
    if (controls().some(item => item.element === element && item.role !== 'text') || nestedControl(element)) return null;
    for (let node = element.parentElement, climbs = 0; node && climbs < 6 && !/^(MAIN|BODY)$/.test(node.tagName); node = node.parentElement, climbs++) {
      const near = controls().filter(item => T.composedContains(node, item.element) && !T.composedContains(item.element, element));
      if (near.length) return near.length > 6 ? [] : near.map(describe);
    }
    return [];
  };
  const fileOf = id => {
    const element = alive(id);
    const picture = element.matches('img,video,audio') ? element : element.querySelector('img,video,audio');
    const link = element.closest('a[href]') || element.querySelector('a[href]');
    return (element === picture ? '' : link?.href) || picture?.currentSrc || picture?.src || link?.href || '';
  };
  const isText = id => alive(id).matches('textarea,input:not([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio],[type=file],[type=image]),[contenteditable=true],[contenteditable=""]');
  const CHECKS = { 'cf-turnstile-response': 'Cloudflare', 'h-captcha-response': 'hCaptcha', 'g-recaptcha-response': 'reCAPTCHA' };
  const botCheck = () => {
    const gate = !!document.querySelector('script[src*="/cdn-cgi/challenge-platform/"][src*="/orchestrate/"],#challenge-form,#challenge-error-text');
    const fields = [...document.querySelectorAll(Object.keys(CHECKS).map(name => `[name="${name}"]`).join(','))];
    const shown = fields.filter(field => {
      if (field.closest('.grecaptcha-badge')) return false;
      const box = field.parentElement?.getBoundingClientRect();
      return field.value || gate || (box && box.width > 40 && box.height > 20);
    });
    const empty = !gate && !fields.length && [...document.querySelectorAll('.cf-turnstile[data-sitekey],.h-captcha[data-sitekey],.g-recaptcha[data-sitekey]')].find(each => each.tagName === 'DIV' && each.dataset.size !== 'invisible' && !each.childElementCount);
    if (empty) return { kind: { c: 'Cloudflare', h: 'hCaptcha', g: 'reCAPTCHA' }[empty.className.match(/(cf-turnstile|h-captcha|g-recaptcha)/)[0][0]], gate: false, passed: false, empty: true, url: location.href };
    const puzzle = [...document.querySelectorAll('iframe[src*="hcaptcha.com"],iframe[src*="/recaptcha/"]')].some(each => {
      const box = each.getBoundingClientRect();
      return box.height > 200 && box.width > 200 && box.bottom > 0 && each.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    });
    if (!gate && !shown.length && !puzzle) return null;
    const names = Object.keys(CHECKS).filter(name => shown.some(field => field.name === name));
    return { puzzle, kind: gate ? 'Cloudflare' : CHECKS[names[0]] || 'The bot check', gate, passed: !gate && !!shown.length && shown.every(field => !!field.value), url: location.href };
  };
  const GUARD_COOKIE = /(^|; )(_abck|datadome|_px[a-z0-9]*|_pxhd|KP_UIDz[a-z-]*)=/i;
  const guarded = () => GUARD_COOKIE.test(document.cookie) || !!document.querySelector('script[src*="challenges.cloudflare.com"],script[src*="hcaptcha.com"],script[src*="/recaptcha/"],script[src*="datadome"],script[src*="captcha-delivery"],script[src*="px-cloud"],script[src*="perimeterx"],script[src*="arkoselabs"],script[src*="kasada"],script[src*="/149e9513-01fa-4fb0-aad4-566afd725d1b/"],[name=cf-turnstile-response],[name=h-captcha-response],[name=g-recaptcha-response]');
  const checkBoxShown = () => /(^|\.)(challenges\.cloudflare\.com|hcaptcha\.com|google\.com|recaptcha\.net)$/.test(location.hostname) && controls().some(item => /checkbox/.test(kindOf(item.element)) && !T.isOn(item.element));
  const PRINTS = /\bprint|druck|imprim|stampa|afdruk|skriv ut|udskriv|tulosta|drukuj|tisk|ispi[sš]|печат|印刷|打印|列印|인쇄/i;
  const stillThere = id => {
    try {
      const element = alive(id);
      return visible(element) ? element : null;
    } catch {
      return null;
    }
  };
  const wordsOn = element => clean(nameOf(element, roleOf(element) || 'clickable'));
  const choiceIn = (id, opener) => {
    const item = alive(id);
    const from = stillThere(opener);
    if (!from || from === item || from.contains(item) || from.matches('input,textarea,select') || (item.matches('button,a,input,[role=button]') && !T.dropdownOf(from) && !from.matches('[aria-haspopup],[role=combobox]'))) return null;
    if (/^(button|link)$/.test(roleOf(item)) && item.closest('dialog,[role=dialog],[role=alertdialog]')) return null;
    const { modal } = world();
    if (modal && T.composedContains(modal, item) && !T.composedContains(modal, from)) return null;
    const shown = wordsOn(from);
    const picked = wordsOn(item);
    if (!shown || !picked || low(shown) === low(picked)) return null;
    for (let row = item, depth = 0; row.parentElement && depth < 4; row = row.parentElement, depth++) {
      const others = [...row.parentElement.children].filter(each => each !== row);
      if (others.some(each => each.contains(from))) return null;
      if (others.some(each => visible(each) && low(wordsOn(each)) === low(shown))) return { shown, picked };
    }
    return null;
  };
  const twinHolds = (id, text) => {
    const { role, name } = T.record(id) || {};
    const holders = name ? controls().filter(item => item.element !== T.record(id).element.deref() && item.role === role && clean(item.name) === clean(name) && item.element.value === text) : [];
    return holders.length === 1 ? idOf(holders[0]) : '';
  };
  const choiceLost = (id, opener, shown) => {
    const from = stillThere(opener);
    return !!from && !stillThere(id) && low(wordsOn(from)) === low(shown) && !choiceMarked(id, T.record(id)?.name || '');
  };
  const mayPrint = id => {
    const element = alive(id);
    return PRINTS.test([T.record(id)?.name, T.hintOf(element), element.title, element.getAttribute('onclick'), element.getAttribute('href')].join(' ')) || [...document.scripts].some(script => !script.src && script.textContent.length < 300000 && /\bprint\s*\(/.test(script.textContent));
  };
  const hasFrames = () => everything(document).some(element => element.tagName === 'IFRAME' && !sameOriginDocument(element) && onScreen(element) && element.clientWidth * element.clientHeight > 30000 && element.getBoundingClientRect().top < innerHeight);
  const unready = () => innerWidth * innerHeight > 30000 && (document.readyState === 'loading' || !document.body?.childElementCount);
  const intake = id => {
    const element = alive(id);
    const inputs = (element.matches('input[type=file]') ? [element] : element.tagName === 'LABEL' && element.control?.type === 'file' ? [element.control] : everything(element).filter(each => each.matches('input[type=file]')));
    const input = inputs.length === 1 ? inputs[0] : null;
    return { input: input && idOf({ element: input, role: 'file', name: nameOf(input, 'file') }), many: !!input?.multiple, pressable: !!kindOf(element) || T.record(id)?.role === 'clickable' || !!element.closest(CONTROL_SELECTOR) };
  };
  const forceClick = id => {
    const element = alive(id);
    const box = reachBox(element);
    const place = { bubbles: true, cancelable: true, composed: true, view: window, clientX: (box.left + box.right) / 2, clientY: (box.top + box.bottom) / 2 };
    element.dispatchEvent(new PointerEvent('pointerdown', place));
    element.dispatchEvent(new MouseEvent('mousedown', place));
    element.dispatchEvent(new PointerEvent('pointerup', place));
    element.dispatchEvent(new MouseEvent('mouseup', place));
    element.click();
  };
  const newBehind = () => {
    const now = world();
    if (!now.modal) return [];
    const riders = T.riders(now.modal);
    const fresh = controls().filter(item => behind.fresh.includes(item.element) && !behind.told.has(item.element) && !riders.some(rider => T.composedContains(rider, item.element)));
    for (const item of fresh) behind.told.add(item.element);
    return fresh.slice(0, 12).map(describe);
  };
  const spot = (id, [across, down]) => {
    const box = reachBox(trackOf(alive(id)));
    if (Math.abs(across) > 1 || Math.abs(down) > 1) {
      const [wide, high] = [Math.round(box.right - box.left), Math.round(box.bottom - box.top)];
      if (across < -40 || down < -40 || across > wide + 40 || down > high + 40) throw new Error(`at [${across}, ${down}] is outside ${id}, which is ${wide} by ${high} pixels; at counts from the top left corner of the target itself`);
      return [box.left + across, box.top + down];
    }
    return [box.left + (box.right - box.left) * across, box.top + (box.bottom - box.top) * down];
  };
  const scrollersOf = element => {
    const out = [];
    for (let node = T.composedParent(element); node && node.nodeType === 1; node = T.composedParent(node)) {
      const style = styleOf(node);
      if ((/auto|scroll|overlay/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 4) || (/auto|scroll|overlay/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 4)) out.push(node);
    }
    const page = element.ownerDocument.scrollingElement;
    for (const each of [page, document.scrollingElement]) if (each && !out.includes(each)) out.push(each);
    return out;
  };
  const windowOf = node => {
    const page = node === node.ownerDocument.scrollingElement;
    if (page) {
      const { x, y, k = 1 } = T.offsetOf(node.ownerDocument);
      return { left: Math.max(0, x), top: Math.max(0, y), right: Math.min(innerWidth, x + node.clientWidth * k), bottom: Math.min(innerHeight, y + node.clientHeight * k) };
    }
    const box = T.boxOf(node);
    return { left: Math.max(0, box.left), top: Math.max(0, box.top), right: Math.min(innerWidth, box.right), bottom: Math.min(innerHeight, box.bottom) };
  };
  const zoneOf = (heading, source) => {
    const area = element => {
      const box = T.boxOf(element);
      return (box.right - box.left) * (box.bottom - box.top);
    };
    const own = area(heading);
    for (let node = heading; node?.parentElement && node !== document.body; node = node.parentElement) {
      const holder = node.parentElement;
      if (!holder.contains(source) && area(holder) > own * 3) return holder;
      const next = node.nextElementSibling;
      if (holder.contains(source)) return next && !next.contains(source) && !next.matches(HEADINGS) && area(next) > own ? next : heading;
    }
    return heading;
  };
  let drop = null;
  const dropSpot = (id, onto, at, fresh) => {
    if (fresh || !drop) {
      const source = id && alive(id);
      let target = alive(onto);
      const label = source && !at && !target.contains(source) && (target.matches(HEADINGS + ',label,span,p,strong,b') || T.record(onto)?.role === 'text') && kindOf(target) !== 'draggable';
      const kind = element => element.tagName + '.' + (element.classList[0] || '') + '.' + (element.draggable ? 'd' : '');
      const cardOf = element => {
        for (let node = element, climbs = 0; node && climbs < 5; node = node.parentElement, climbs++) if (kind(node) === kind(source) && !node.contains(source)) return node;
        return null;
      };
      const card = source && !at && cardOf(target);
      if (card) target = card;
      else if (label) target = zoneOf(target, source);
      const peers = !card && source ? [...target.querySelectorAll(source.tagName)].filter(element => kind(element) === kind(source) && element !== source && visible(element)) : [];
      const box = reachBox(target);
      const scrollers = scrollersOf(target);
      const from = source && reachBox(source);
      const [width, height] = [box.right - box.left, box.bottom - box.top];
      let [across, down] = at || [0.5, 0.5];
      if (Math.abs(across) > 1 || Math.abs(down) > 1) [across, down] = [across / width, down / height];
      if (card) {
        const [dx, dy] = [(box.left + box.right - from.left - from.right) / 2, (box.top + box.bottom - from.top - from.bottom) / 2];
        const together = source.parentElement === card.parentElement || source.parentElement?.parentElement === card.parentElement?.parentElement && Math.abs(dx) < 4;
        const sideways = Math.abs(dx) > Math.abs(dy) && (together || !visible(card.previousElementSibling || card));
        if (together && sideways) across += 0.2 * Math.sign(dx);
        else down += 0.2 * (together ? Math.sign(dy) : -1);
      } else if (peers.length && !at) {
        const middle = (box.top + box.bottom) / 2;
        const last = Math.max(...peers.map(element => reachBox(element).bottom));
        if (peers.some(element => reachBox(element).top - 8 < middle && reachBox(element).bottom + 8 > middle) && box.bottom - last > 12) down = ((last + box.bottom) / 2 - box.top) / height;
      }
      drop = { target, scrollers, across, down, left: box.left + scrollers.reduce((sum, node) => sum + node.scrollLeft, 0), top: box.top + scrollers.reduce((sum, node) => sum + node.scrollTop, 0), width, height };
    }
    const { scrollers, across, down, left, top, width, height } = drop;
    const place = () => ({ x: left + width * across - scrollers.reduce((sum, node) => sum + node.scrollLeft, 0), y: top + height * down - scrollers.reduce((sum, node) => sum + node.scrollTop, 0) });
    let scrolled = false;
    for (const node of scrollers) {
      const view = windowOf(node);
      const spot = place();
      const edge = Math.min(48, (view.bottom - view.top) / 4);
      const [startX, startY] = [node.scrollLeft, node.scrollTop];
      if (spot.y < view.top + edge || spot.y > view.bottom - edge) node.scrollBy({ top: spot.y - (view.top + view.bottom) / 2, behavior: 'instant' });
      if (spot.x < view.left || spot.x > view.right) node.scrollBy({ left: spot.x - (view.left + view.right) / 2, behavior: 'instant' });
      scrolled ||= Math.abs(node.scrollTop - startY) > 2 || Math.abs(node.scrollLeft - startX) > 2;
    }
    return { ...place(), scrolled };
  };
  const standing = id => {
    let element;
    try {
      element = alive(id);
    } catch {
      return null;
    }
    const box = reachBox(element);
    const holder = element.parentElement;
    return [holder && [...holder.children].indexOf(element), holder && clip(clean(holder.innerText), 3000), Math.round(box.left + scrollX), Math.round(box.top + scrollY), Math.round(box.right - box.left), element.getAttribute('aria-valuenow'), element.style.cssText, clean(document.body.innerText).length, clean(element.ownerDocument.body.innerText).length, element.ownerDocument.querySelectorAll('svg *').length].join('|');
  };
  const aim = (id, across, down) => {
    const element = alive(id);
    const box = reachBox(element);
    const x = (box.left + box.right) / 2 + Math.max(-60, Math.min(60, (box.right - box.left) * across));
    const y = (box.top + box.bottom) / 2 + Math.max(-12, Math.min(12, (box.bottom - box.top) * down));
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
    return T.accepts({ element, target: T.record(id)?.target?.deref() }, T.hitAt(x, y)) ? [x, y] : null;
  };
  const aimText = (id, text) => {
    const element = alive(id);
    const wanted = String(text).replace(/\s+/g, ' ').trim().toLowerCase();
    const box = reachBox(element);
    if (!wanted || box.right - box.left < 160 || T.record(id)?.target?.deref()) return null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(), seen = 0; node && seen < 400; node = walker.nextNode(), seen++) {
      if (!node.nodeValue.replace(/\s+/g, ' ').toLowerCase().includes(wanted)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getClientRects()[0];
      if (!rect || rect.width < 3) continue;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      if (T.accepts({ element }, T.hitAt(x, y))) return [x, y];
    }
    return null;
  };
  const underBar = (element, x, y) => {
    const hit = T.hitAt(x, y);
    if (!hit || T.composedContains(element, hit) || T.composedContains(hit, element)) return false;
    for (let node = hit; node && node.nodeType === 1 && !T.composedContains(node, element); node = T.composedParent(node)) {
      if (/fixed|sticky/.test(styleOf(node).position)) return node.getBoundingClientRect().height < innerHeight / 2;
    }
    return false;
  };
  const zooms = node => {
    for (let at = node; at; at = T.composedParent(at)) if (at.matches?.('canvas,svg,iframe,embed,object,[role=application],[role=slider],input[type=number],input[type=range]')) return true;
    return false;
  };
  const offSpot = (turn = 0) => {
    const [right, middle, low] = [innerWidth - 6, innerHeight / 2, innerHeight - 6];
    const spots = [[6, middle], [right, middle], [6, low], [right, low], [6, 6]];
    const calm = ([x, y]) => {
      const hit = T.hitAt(x, y);
      return !hit || (!zooms(hit) && !hit.closest('a,button,input,select,textarea,label,summary,[role],[onclick]') && styleOf(hit).cursor !== 'pointer');
    };
    const free = spots.filter(calm);
    const from = free.length ? free : spots;
    return from[turn % from.length];
  };
  const wheelable = (x, y, id) => {
    const hit = T.hitAt(x, y);
    if (zooms(hit)) return false;
    const under = id && hit && scrollersOf(hit.firstElementChild || hit).find(node => node.scrollHeight > node.clientHeight + 4);
    return !under || scrollersOf(alive(id)).includes(under);
  };
  const scrollGap = (id, at) => {
    const element = alive(id);
    if (at) {
      const [x, y] = spot(id, at);
      return y > 4 && y < innerHeight - 4 && !underBar(element, x, y) ? 0 : Math.round(y - innerHeight / 2);
    }
    const own = element.getBoundingClientRect();
    const label = (own.width < 4 || own.height < 4 || own.right + scrollX <= 0 || own.bottom + scrollY <= 0) && element.labels && [...element.labels].find(onScreen);
    const box = reachBox(label || element);
    if (box.top >= 0 && box.bottom <= innerHeight) return 0;
    if (!scrollersOf(element).some(node => node.scrollHeight > node.clientHeight + 4)) return 0;
    const middle = Array.isArray(at) ? spot(id, at)[1] : (box.top + box.bottom) / 2;
    if ((Array.isArray(at) || box.bottom - box.top > innerHeight) && middle > 8 && middle < innerHeight - 8) return 0;
    return Math.round(middle - innerHeight / 2);
  };
  const fitPath = (id, at, path) => {
    const element = alive(id);
    const start = at ? spot(id, at)[1] : (box => (box.top + box.bottom) / 2)(reachBox(element));
    const [up, down] = [Math.min(0, ...path.map(step => step[1])), Math.max(0, ...path.map(step => step[1]))];
    if ((start + up >= 8 && start + down <= innerHeight - 8) || down - up > innerHeight - 60) return false;
    let left = start + down > innerHeight - 8 ? start + down - innerHeight + 30 : start + up - 30;
    for (const node of scrollersOf(element)) {
      const before = node.scrollTop;
      node.scrollBy({ top: left, behavior: 'instant' });
      left -= node.scrollTop - before;
      if (Math.abs(left) < 2) break;
    }
    return true;
  };
  const displaced = new Map();
  const holdStill = id => {
    for (let node = T.composedParent(alive(id)); node?.nodeType === 1; node = T.composedParent(node)) {
      const root = node === node.ownerDocument.documentElement;
      const style = [node, ...(root ? [node.ownerDocument.body] : [])].map(styleOf);
      const held = root ? node.ownerDocument.scrollingElement : node.tagName === 'BODY' ? null : node;
      if (!held || displaced.has(held)) continue;
      const [down, across] = [style.some(each => each.overflowY === 'hidden') && held.scrollHeight > held.clientHeight, style.some(each => each.overflowX === 'hidden') && held.scrollWidth > held.clientWidth];
      if (down || across) displaced.set(held, { down, across, from: [held.scrollLeft, held.scrollTop] });
    }
    return displaced.size > 0;
  };
  const putBack = () => {
    const { modal } = world();
    const active = deepActive();
    const typing = active?.matches('input,textarea,select') || active?.isContentEditable;
    for (const [node, { down, across, from: [left, top], left: at }] of displaced) {
      const moved = [down && node.scrollTop !== top, across && node.scrollLeft !== left];
      if (!node.isConnected || !moved.includes(true) || (at && ((moved[0] && Math.abs(node.scrollTop - at[1]) > 1) || (moved[1] && Math.abs(node.scrollLeft - at[0]) > 1)))) {
        displaced.delete(node);
        continue;
      }
      if ((modal && modal !== offered?.modal) || offers().length || (typing && T.composedContains(node, active)) || (offered?.words && floats(madeAppear() || document.body))) continue;
      if (moved[0]) node.scrollTop = top;
      if (moved[1]) node.scrollLeft = left;
      displaced.delete(node);
    }
    return displaced.size === 0;
  };
  const scrollTo = id => alive(id).scrollIntoView({ block: 'center', behavior: 'instant' });
  const reachOf = (element, sideways) => {
    const style = styleOf(element);
    const room = sideways ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
    const backwards = sideways ? style.direction === 'rtl' || element.scrollLeft < 0 : element.scrollTop < 0 || (/flex/.test(style.display) && style.flexDirection === 'column-reverse');
    return { low: backwards ? -room : 0, high: backwards ? 0 : room, now: sideways ? element.scrollLeft : element.scrollTop, view: sideways ? element.clientWidth : element.clientHeight };
  };
  const sharedScroller = target => {
    let found = [];
    try {
      found = candidates(target);
    } catch {}
    const holders = new Set(found.map(item => scrollersOf(item.element).find(node => node.scrollHeight > node.clientHeight + 4)));
    return found.length > 1 && holders.size === 1 && !holders.has(undefined) ? idOf(found[0]) : '';
  };
  const scrollerFor = (id, sideways) => {
    if (!id) {
      const page = document.scrollingElement;
      const room = node => (sideways ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight) > 4;
      if (room(page) && !(/hidden|clip/.test(styleOf(page)[sideways ? 'overflowX' : 'overflowY']) || (document.body !== page && /hidden|clip/.test(styleOf(document.body)[sideways ? 'overflowX' : 'overflowY'])))) return page;
      const size = node => node.clientWidth * node.clientHeight;
      const [inner] = world().all.filter(node => room(node) && /auto|scroll|overlay/.test(styleOf(node)[sideways ? 'overflowX' : 'overflowY']) && size(node) > (innerWidth * innerHeight) / 4 && visible(node)).sort((a, b) => size(b) - size(a));
      return inner || page;
    }
    const element = alive(id);
    const page = element.ownerDocument.scrollingElement;
    const can = node => {
      const style = styleOf(node);
      return (node === page || /auto|scroll|overlay|hidden/.test(sideways ? style.overflowX : style.overflowY)) && (sideways ? node.scrollWidth - node.clientWidth : node.scrollHeight - node.clientHeight) > 4;
    };
    if (can(element)) return element;
    const [inner] = [...element.querySelectorAll('*')].filter(node => can(node) && /auto|scroll|overlay/.test(sideways ? styleOf(node).overflowX : styleOf(node).overflowY) && node.clientHeight > 40 && visible(node)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
    return inner && inner.clientWidth > element.clientWidth / 2 ? inner : scrollersOf(element).find(can) || page;
  };
  const scrollEdge = (id, edge) => {
    const sideways = /left|right/.test(edge);
    const element = scrollerFor(id, sideways);
    const { low: start, high, now } = reachOf(element, sideways);
    const goal = /top|start|left/.test(edge) ? start : high;
    element.scrollTo({ [sideways ? 'left' : 'top']: goal, behavior: 'instant' });
    return Math.abs(goal - now) > 2;
  };
  const stride = pages => (Math.abs(pages) >= 1 ? pages * 0.875 : pages);
  const scrollPlan = (id, pages, sideways) => {
    const element = scrollerFor(id, sideways);
    const whole = element === document.scrollingElement;
    const box = whole ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : reachBox(element);
    const { low: start, high, now, view } = reachOf(element, sideways);
    return { top: now, by: Math.max(start - now, Math.min(pages?.px ?? view * stride(pages), high - now)), x: (Math.max(0, box.left) + Math.min(innerWidth, box.right)) / 2, y: (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / 2 };
  };
  const scrollBox = (id, pages, sideways) => {
    const element = scrollerFor(id, sideways);
    const { now, view } = reachOf(element, sideways);
    element.scrollBy({ [sideways ? 'left' : 'top']: pages?.px ?? view * stride(pages), behavior: 'instant' });
    return Math.abs(reachOf(element, sideways).now - now) > 2;
  };
  const quietAfter = async (mutations, wait = 450, before = null) => {
    const started = performance.now();
    while (reader.mutations() === mutations && performance.now() - started < (before !== null && activity !== before ? 60 : wait)) await new Promise(done => setTimeout(done, 15));
    await reader.settle(50, 1200);
    return reader.mutations() !== mutations;
  };

  const LOADER = '[aria-busy="true"],[role="progressbar"]:not([aria-valuenow]),img[alt*="loading" i],[class*="spinner" i],[class*="skeleton" i]';
  const spinning = () => [...document.querySelectorAll(LOADER)].slice(0, 60).some(element => {
    const box = element.getBoundingClientRect();
    return box.width >= 12 && box.height >= 12 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth && onScreen(element);
  });
  const ready = () => {
    if (document.rootElement && document.readyState !== 'loading') return true;
    if (!document.body || (document.readyState === 'loading' && performance.now() - reader.lastMutation() < 1800)) return false;
    if (!/html/.test(document.contentType) || location.href === 'about:blank') return true;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    for (let count = 0; count < 3000 && walker.nextNode(); count++) {
      const element = walker.currentNode;
      if (SKIP_TAGS.has(element.tagName)) continue;
      const own = element.matches(CONTROL_SELECTOR) || /^(IMG|CANVAS|IFRAME|FRAME|VIDEO|svg)$/.test(element.tagName) || shadowOf(element) || [...element.childNodes].some(child => child.nodeType === 3 && child.nodeValue.trim());
      if (own && onScreen(element)) return true;
    }
    return [0.2, 0.5, 0.8].some(part => /^(IMG|CANVAS|IFRAME|FRAME|VIDEO|svg)$/.test(document.elementFromPoint(innerWidth * part, innerHeight * part)?.tagName || ''));
  };
  const hasFocus = (id, around) => {
    const element = alive(id);
    const held = deepActive();
    return !!held && held !== document.body && (T.composedContains(element, held) || (!!around && T.composedContains(held, element)));
  };
  const isPicked = id => {
    const element = alive(id);
    if (roleOf(element) === 'gridcell' && element.contains(deepActive())) return true;
    const current = element.getAttribute('aria-current');
    return element.getAttribute('aria-selected') === 'true' || (!!current && current !== 'false') || / active| selected| current/.test(T.renderEntry({ element, role: kindOf(element) || 'clickable', name: '', record: { id } }, ''));
  };
  const doubled = (value, text, old) => {
    if (!text || !value.includes(text) || value === text) return false;
    const rest = value.startsWith(text) ? value.slice(text.length) : '';
    return (old.length > 2 && (rest === old || value === old + text)) || (rest.length > 2 && !/^0+$/.test(rest) && text.endsWith(rest));
  };
  const tailTwice = (value, text) => {
    const rest = value.startsWith(text) ? value.slice(text.length) : '';
    return /^[^\p{L}\p{N}\s]+[\p{L}\p{N}]*[\p{L}1-9][\p{L}\p{N}]*$/u.test(rest) && text.endsWith(rest);
  };
  let lastTyped = null;
  const stillHolds = text => {
    const field = lastTyped?.deref();
    return !!field?.isConnected && clean(field.value ?? field.innerText).includes(clean(text));
  };
  const typedOk = (id, text, old = '') => {
    const squash = value => String(value ?? '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    let element;
    try {
      element = alive(id);
    } catch {
      return { gone: true };
    }
    const field = fieldIn(element) || element;
    const value = field.value ?? field.innerText;
    lastTyped = new WeakRef(field);
    const active = field.getRootNode().activeElement;
    return { value: field.type === 'password' ? '(hidden)' : clip(clean(value), 80), whole: field.type === 'password' ? value.length >= text.length : squash(value).includes(squash(text)) && !doubled(squash(value), squash(text), squash(old)) && !tailTwice(clean(value), clean(text)) && (squash(text) !== '' || String(value).includes(text)), focused: active === field || field.contains(active), otherDay: strayDay(text, clean(value)), masked: isDay(text) && maskLeft(clean(value)), size: String(value).length, replaced: !written.has(field) };
  };
  const DAY_WORDS = /(?<!\p{L})(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\p{L}{0,6}\.?|(?<!\p{L})(mon|tue|wed|thu|fri|sat|sun)\p{L}{0,6}\.?|(?<!\p{L})(st|nd|rd|th|of|at|to|until|till|and|through|from|am|pm|de|um|uhr|bis|h|t|z|gmt|utc)(?!\p{L})/giu;
  const isDay = text => /\d{4}/.test(text) && !/\p{L}/u.test(String(text).replace(/(\d)(st|nd|rd|th|am|pm|h|t|z)(?!\p{L})/giu, '$1').replace(DAY_WORDS, ' ')) && (String(text).match(/\d+/g) || []).length <= 14;
  const maskLeft = value => /\d/.test(value) && (/(^|[^\p{L}])(dd|mm|y{2,4}|tt|j{2,4})(?!\p{L})/iu.test(value) || /[./-] ?0\d{3}(?!\d)/.test(value));
  const strayDay = (text, value) => {
    const wanted = isDay(text) && dayOf(String(text))?.split('-').map(Number);
    const got = value.match(/\d+/g)?.map(Number) || [];
    if (!wanted) return false;
    if (maskLeft(value)) return true;
    if (got.length === 2) return ![null, wanted.map(two).join('-')].includes(dayOf(value));
    if (got.length === 3 && /^\D*\d{1,2}\D+\d{1,2}\D+\d{1,2}\D*$/.test(value)) return !wanted.every(number => got.includes(number % 100));
    if (got.length < 3 || got.length > 6 || !got.some(number => number > 1900 && number < 2200)) return false;
    return !wanted.every(number => got.includes(number));
  };
  const itemsNow = target => candidates(target).map(item => ({ id: idOf(item), role: item.role, name: clip(clean(item.name || ''), 200), row: T.rowContext(item.element, item.name) || undefined, section: T.sectionOf(item.element, item.name) || undefined, text: clip(clean(item.element.innerText || item.name || ''), 300) }));
  const deepActive = () => {
    let element = document.activeElement;
    for (;;) {
      const inner = (element && shadowOf(element)?.activeElement) || (element?.tagName === 'IFRAME' && sameOriginDocument(element)?.activeElement);
      if (!inner) return element;
      element = inner;
    }
  };
  const cellsFrom = (id, count) => {
    const element = alive(id);
    if (count < 2 || !element.matches('input') || element.maxLength !== 1) return null;
    for (let node = element.parentElement, climbs = 0; node && climbs < 5; node = node.parentElement, climbs++) {
      const all = [...node.querySelectorAll('input')].filter(input => input.maxLength === 1 && visible(input));
      const from = all.slice(all.indexOf(element));
      if (from.length >= count) return from.slice(0, count);
    }
    return null;
  };
  const cellCount = (id, count) => cellsFrom(id, count)?.length || 0;
  const intoCell = (id, count, position) => {
    const cell = cellsFrom(id, count)[position];
    if (deepActive() !== cell) cell.focus();
    cell.select();
  };
  const cellText = (id, count) => cellsFrom(id, count).map(input => input.value).join('');
  const editorOf = id => {
    const element = alive(id);
    if (T.inCode(element)) return 'code';
    const field = element.isContentEditable ? element : element.querySelector('[contenteditable=true],[contenteditable=""]');
    return field && !element.matches('input,textarea') ? 'rich' : '';
  };
  const handOver = (kind, text, keyed) => {
    const parcel = new DataTransfer();
    if (text != null) parcel.setData('text/plain', text);
    const target = deepActive() || document.body;
    const apple = /Mac/.test(navigator.platform);
    if (keyed) target.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', code: 'KeyV', keyCode: 86, ctrlKey: !apple, metaKey: apple, bubbles: true, cancelable: true, composed: true }));
    const event = new ClipboardEvent(kind, { bubbles: true, cancelable: true, composed: true, clipboardData: parcel });
    target.dispatchEvent(event);
    return { taken: event.defaultPrevented, text: kind === 'copy' ? parcel.getData('text/plain') : undefined };
  };
  const pasteStuck = (id, plain) => {
    const offer = alive(id).closest(T.CODE_BOX)?.querySelector('.inline-progress-widget');
    if (offer && plain) offer.click();
    return !!offer;
  };
  const face = id => {
    const element = alive(id).closest(T.CODE_BOX);
    const lines = element.querySelector('.view-lines,.ace_content,.CodeMirror-lines,.cm-content') || element;
    const open = () => {
      const holders = [element, ...scrollersOf(element)].map(node => (node === document.scrollingElement ? { left: 0, top: 0, bottom: innerHeight } : T.boxOf(node)));
      const box = T.boxOf(lines);
      return { left: Math.max(box.left, holders[0].left), top: Math.max(box.top, ...holders.map(each => each.top)), bottom: Math.min(box.bottom, ...holders.map(each => each.bottom)) };
    };
    if (open().bottom - open().top < 16) element.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const { left, top, bottom } = open();
    const spots = [top + 8, (top + bottom) / 2, bottom - 10].map(y => [left + 30, y]);
    const free = spots.find(([x, y]) => T.composedContains(element, T.hitAt(x, y)));
    if (!free && bottom - top > 4) throw new Error(`${id} is covered by "${clip(clean(T.hitAt(...spots[0])?.innerText), 60)}"`);
    return free || spots[0];
  };
  const NUMBERS = '.CodeMirror-gutter-wrapper,.CodeMirror-gutters,.CodeMirror-linenumber,.cm-gutters,.ace_gutter,.margin-view-overlays,[class*="line-number" i],[class*="lineNumber" i],[class*="linenumber" i]';
  const editorText = id => {
    const element = alive(id);
    const field = element.isContentEditable ? element : element.querySelector('[contenteditable=true],[contenteditable=""]');
    if (field && !field.querySelector(NUMBERS)) return field.innerText;
    const lines = [...(field || element).querySelectorAll('.CodeMirror-line,.cm-line,.ace_line,.view-line')];
    return lines.length ? lines.map(line => [line.getBoundingClientRect().top, line.textContent]).sort((a, b) => a[0] - b[0]).map(([, text]) => text).join('\n') : (field || element).innerText;
  };
  const caretToEnd = id => {
    const element = alive(id);
    const field = fieldIn(element);
    if (!field) return false;
    if (field.getRootNode().activeElement !== field) field.focus();
    if (field.matches('input,textarea')) {
      try {
        field.setSelectionRange(field.value.length, field.value.length);
      } catch {
        return false;
      }
      return true;
    }
    const selection = field.ownerDocument.getSelection();
    if (selection.rangeCount && selection.isCollapsed && field.contains(selection.anchorNode)) {
      const rest = field.ownerDocument.createRange();
      rest.selectNodeContents(field);
      rest.setStart(selection.anchorNode, selection.anchorOffset);
      if (!rest.toString().trim() && ![...field.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,div')].some(block => !block.firstElementChild?.matches('p,li,div') && selection.anchorNode.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING && !selection.anchorNode.contains(block))) return true;
    }
    let last = field;
    while (last.lastChild && !(last.lastChild.nodeType === 1 && last.lastChild.matches('br,img,[contenteditable=false]'))) last = last.lastChild;
    selection.collapse(last, last.nodeType === 3 ? last.length : last.childNodes.length && !last.querySelector?.('br') ? last.childNodes.length : 0);
    return true;
  };
  const dateGroup = element => {
    if (roleOf(element) !== 'spinbutton' || element.matches('input')) return null;
    let group = element.parentElement;
    for (let climbs = 0; group && climbs < 4 && group.querySelectorAll('[role=spinbutton]').length < 2; climbs++) group = group.parentElement;
    const pieces = [...(group?.querySelectorAll('[role=spinbutton]') || [])].filter(piece => !piece.matches('input') && visible(piece));
    return pieces.length > 1 && pieces.length < 9 ? { group, pieces } : null;
  };
  const PICKED = /(active|selected|current|focus(ed)?)[-_]?cell|cell[-_]?(active|selected|current|focus)|^(.* )?highlight-selected( .*)?$/i;
  const pickedCell = () => world().all.find(each => (PICKED.test(each.getAttribute('class') || '') || each.matches('[role=gridcell][aria-selected=true]')) && visible(each));
  const bareCell = id => {
    const cell = alive(id).closest('td');
    return !!cell && !fieldIn(cell) && !cell.querySelector('a[href],button,input,textarea,select') && !cell.isContentEditable;
  };
  const inGrid = id => bareCell(id) || !!alive(id).closest('[role=grid],[role=treegrid],[role=gridcell],[role=spreadsheet]') || !!alive(id).querySelector('[role=grid],[role=gridcell]');
  const gridCell = clicked => {
    const element = deepActive();
    if (!element || element.matches('input,textarea,select,button,a[href]') || element.isContentEditable) return null;
    if (clicked && (element === element.ownerDocument.body || (pickedCell() && T.composedContains(element, pickedCell())))) return pickedCell() ? clip(clean(pickedCell().innerText), 60) || 'an empty cell' : null;
    const cell = element.closest('[role=gridcell],[role=grid] td,[role=treegrid] td') || (element.matches('[role=grid],[role=treegrid]') && (element.querySelector('[role=gridcell][aria-selected=true]') || element));
    if (!cell && clicked && element.tabIndex >= 0 && element.querySelector('[role=grid],[role=gridcell]')) return 'the cell that was clicked';
    return cell ? clip(clean(cell.innerText), 60) || 'an empty cell' : null;
  };
  const cellSpot = () => {
    const element = deepActive();
    const cell = element?.closest('[role=gridcell],[role=grid] td,[role=treegrid] td') || world().all.find(each => /(active|current|focus(ed)?)[-_]?cell|cell[-_]?(active|current|focus)|highlight-selected/i.test(each.getAttribute('class') || '') && visible(each));
    if (!cell) return '';
    const box = cell.getBoundingClientRect();
    const row = cell.closest('tr,[role=row]');
    return [Math.round(box.left), Math.round(box.top), row?.rowIndex, row?.getAttribute('aria-rowindex'), cell.getAttribute('aria-label')].join();
  };
  const catches = id => {
    const field = alive(id);
    if (!(field.matches('textarea,input') || field.isContentEditable) || clean(field.value ?? field.textContent)) return null;
    const box = field.getBoundingClientRect();
    const frame = field.ownerDocument.defaultView?.frameElement;
    const unseen = element => element.offsetWidth < 4 || element.offsetHeight < 4 || !element.checkVisibility({ opacityProperty: true });
    if ((frame && unseen(frame)) || (field.isContentEditable && unseen(field))) return { face: null, shows: '', called: '' };
    if (box.width >= 4 && box.height >= 4 && !/^rect\((-?[\d.]+px),? (-?[\d.]+px),? \1,? \2\)$/.test(styleOf(field).clip)) return null;
    let face = field.parentElement;
    while (face?.parentElement && face.offsetWidth * face.offsetHeight < 300) face = face.parentElement;
    return face && !/^(BODY|HTML|MAIN|FORM)$/.test(face.tagName) && face.offsetHeight < 400 ? { face: idOf({ element: face, role: 'text', name: '' }), shows: clip(clean(face.innerText), 200), called: clip(clean(nameOf(field, 'textbox')), 200) } : null;
  };
  const heir = id => {
    const element = alive(id);
    const now = deepActive();
    if (!now || now === element || visible(element) || !now.matches('input,textarea') || now.parentElement !== element.parentElement) return '';
    return idOf({ element: now, role: roleOf(now), name: nameOf(now, roleOf(now)) });
  };
  const successor = (id, text) => {
    const record = T.record(id);
    let own = null;
    try {
      own = alive(id);
    } catch {}
    const active = deepActive();
    const kin = controls().filter(item => item.element !== own && item.element.matches('input,textarea') && T.TEXT_INPUT_ROLES.has(item.role) && item.role === record?.role && clean(item.name) === clean(record.name));
    const was = record?.element?.deref();
    const face = element => ['id', 'name', 'class', 'placeholder'].map(name => element.getAttribute(name) || '').join('|');
    const twins = !own && was ? kin.filter(each => face(each.element) === face(was)) : [];
    const item = kin.find(each => each.element === active) || (!own && kin.length === 1 && record.name ? kin[0] : null) || (twins.length === 1 ? twins[0] : null);
    if (!item) return null;
    const squash = value => String(value).replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    const [value, wanted] = [squash(item.element.value), squash(text)];
    const state = !item.element.value ? 'empty' : value.includes(wanted) && (wanted || item.element.value.includes(text)) ? 'whole' : wanted.startsWith(value) ? 'part' : 'other';
    return { id: idOf(item), state, value: T.isMasked(item.element) ? '(hidden)' : clip(clean(item.element.value), 80) };
  };
  const rawOf = id => {
    const field = fieldIn(alive(id));
    return field?.matches('input,textarea') && !T.isMasked(field) ? field.value : null;
  };
  const fillings = new Map();
  const timesShown = text => low(pageText(true)).split(low(text)).length - 1;
  const noteFilled = id => {
    const field = fieldIn(alive(id));
    if (!field?.matches('input,textarea') || !field.value.trim() || /^(search|date|time|range|color|file)$/.test(field.type) || /^(searchbox|combobox)$/.test(roleOf(field))) return false;
    fillings.set(id, { field: new WeakRef(field), value: field.value, shown: timesShown(field.value) - (field.tagName === 'TEXTAREA' ? 1 : 0) });
    return true;
  };
  const FORMS = 'form,dialog,[role=dialog],[role=alertdialog]';
  const afloat = element => {
    for (let node = element; node && node !== document.body; node = T.composedParent(node)) if (styleOf(node).position === 'fixed') return node;
    return null;
  };
  const emptied = (ids, by) => {
    const from = by ? alive(by) : deepActive();
    if (!from || (by && !isEntry(by) && !/^(button|clickable)$/.test(kindOf(from) || roleOf(from)))) return [];
    return ids.flatMap(id => {
      const was = fillings.get(id);
      if (!was || was.field.deref()?.isConnected) return [];
      try {
        const field = fieldIn(alive(id));
        const together = [from.closest(FORMS), field.closest(FORMS), world().modal, afloat(field)].some(box => !!box && box.contains(from) && box.contains(field));
        return together && !field.value && visible(field) && !field.disabled && !field.readOnly && timesShown(was.value) <= was.shown ? [{ id, value: was.value, name: clip(clean(T.record(id)?.name || nameOf(field, roleOf(field))), 60) }] : [];
      } catch {
        return [];
      }
    });
  };
  const SELECTED = '[aria-selected=true],[aria-current]:not([aria-current=false]),.active,.selected,.current,.on,.is-active,.is-selected,.is-current';
  const holdings = (ids, names = []) => {
    const own = [];
    const redrawnAs = (id, name) => {
      try {
        return alive(id);
      } catch (error) {
        const found = name ? controls().filter(item => /^(SELECT|INPUT|TEXTAREA)$/.test(item.element.tagName) && visible(item.element) && !isSecret(item.element) && (faceOf(idOf(item), true)?.name === name || clip(clean(item.name), 60) === name)) : [];
        if (found.length !== 1) throw error;
        return found[0].element;
      }
    };
    const values = Object.fromEntries(ids.map((id, at) => {
      try {
        const element = redrawnAs(id, names[at]);
        const field = fieldIn(element);
        if (!field?.matches('input,textarea') || /^(checkbox|radio|range)$/.test(field.type)) {
          const face = visible(element) || tickHolder(element) ? faceOf(idOf(controls().find(item => item.element === element) || { element, role: roleOf(element), name: '' }), true) : null;
          own.push(tickHolder(element) || element);
          return [id, face && { value: face.value, name: face.name }];
        }
        if (!visible(field) || isSecret(field)) return [id, null];
        own.push(field);
        return [id, { value: field.value, name: clip(clean(T.record(id)?.name || nameOf(field, roleOf(field))), 60) }];
      } catch {
        return [id, null];
      }
    }));
    const words = selector => world().all.filter(element => element.matches(selector) && visible(element)).slice(0, 60).map(element => clip(clean(element.innerText), 60)).join('|');
    const fields = world().all.filter(element => element.matches('input:not([type=hidden]),select,textarea') && !own.includes(element) && visible(element)).slice(0, 200);
    return { values, place: location.href, scene: [words(HEADINGS), words(SELECTED)].join('\n'), others: fields.map(field => `${nameOf(field, roleOf(field))}=${field.type === 'password' ? '' : /^(checkbox|radio)$/.test(field.type) ? field.checked : field.value}`) };
  };
  const opensRecord = id => {
    const element = alive(id);
    const name = clean(T.record(id)?.name || '');
    return /^(link|tab|option|row|listitem|treeitem|menuitem|gridcell|cell)$/.test(roleOf(element)) || !!T.rowContext(element, name) || (kindOf(element) === 'clickable' && [...(element.parentElement?.children || [])].some(other => other !== element && other.tagName === element.tagName && kindOf(other) === 'clickable'));
  };
  const crossMenu = (id, [fromX, fromY], [toX, toY]) => {
    const element = alive(id);
    const start = T.hitAt(fromX, fromY)?.closest('[role^=menuitem],[aria-haspopup]');
    if (!start || !element.closest('[role=menu],[role=menubar]') || T.composedContains(element, start) || Math.abs(toX - fromX) < 4 || Math.abs(toY - fromY) < 4) return null;
    const box = reachBox(element.closest('[role=menu]') || element);
    return fromX > box.left && fromX < box.right ? [[fromX, toY], [toX, toY]] : [[Math.max(box.left + 6, Math.min(box.right - 6, toX)), fromY], [toX, toY]];
  };
  const looseCaret = () => {
    const element = deepActive();
    if (!element || element.matches('input,textarea') || element.isContentEditable || element.editContext) return;
    element.ownerDocument.getSelection()?.removeAllRanges();
  };
  const isWriting = id => alive(id).isContentEditable || !!fieldIn(alive(id));
  const holder = () => {
    const element = deepActive();
    if (!element || !(element.matches('input,textarea') || element.isContentEditable || element.editContext)) return null;
    const role = kindOf(element) || roleOf(element) || 'textbox';
    return idOf({ element, role, name: nameOf(element, role) });
  };
  const isDrawn = (id, at) => {
    const element = alive(id);
    if (element.matches('canvas,video') || /^(map|drawing|canvas)$/.test(kindOf(element))) return true;
    return !!at && !!T.hitAt(...spot(id, at))?.matches('canvas,iframe,frame');
  };
  const locked = id => !!alive(id).readOnly || alive(id).getAttribute('aria-readonly') === 'true';
  const shield = on => {
    if (!on) {
      if (shielded) shielded.element.style.pointerEvents = shielded.before;
      shielded = null;
      return;
    }
    let element = document.activeElement;
    while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
    if (shielded || element?.tagName !== 'INPUT' || element.type !== 'number') return;
    shielded = { element, before: element.style.pointerEvents };
    element.style.pointerEvents = 'none';
  };
  let shielded = null;
  const fetches = id => alive(id).matches('a[download]') || (/^(download|export|save as)\b/i.test(clean(T.record(id)?.name)) && !world().modal && alive(id).getAttribute('aria-haspopup') === null);
  const chosenPart = id => {
    const element = alive(id);
    if (typeof element.value === 'string') {
      let from = 0;
      let to = 0;
      try {
        from = element.selectionStart;
        to = element.selectionEnd;
      } catch {}
      return to > from ? (from === 0 && to === element.value.length ? 'all' : 'part') : '';
    }
    const picked = clean(element.ownerDocument.getSelection().toString());
    return picked ? (picked === clean(element.innerText) ? 'all' : 'part') : '';
  };
  const tookCursor = id => {
    const active = deepActive();
    if (!active || !(active.matches('input,textarea') || active.isContentEditable)) return false;
    for (let node = alive(id), climbs = 0; node && climbs < 4 && !/^(BODY|HTML|MAIN|FORM)$/.test(node.tagName); node = T.composedParent(node), climbs++) if (T.composedContains(node, active)) return true;
    return false;
  };
  const isChannel = id => {
    const element = alive(id);
    if (!element.matches('textarea,input:not([type]),input[type=text]') || element.value) return false;
    const box = element.getBoundingClientRect();
    return box.width < 4 || box.height < 4 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || cutOff(element);
  };
  const isNativeSelect = id => alive(id).tagName === 'SELECT';
  const isSlider = element => roleOf(element) === 'slider' && element.tagName !== 'INPUT' && element.hasAttribute('aria-valuenow');
  const slideValue = (id, wanted) => {
    const element = alive(id);
    const now = parseFloat(element.getAttribute('aria-valuenow'));
    const spoken = parseFloat((element.getAttribute('aria-valuetext') || '').replace(/[^\d.-]/g, ''));
    const outside = wanted > parseFloat(element.getAttribute('aria-valuemax')) || wanted < parseFloat(element.getAttribute('aria-valuemin'));
    return { now: outside && !isNaN(spoken) ? spoken : now, upright: element.getAttribute('aria-orientation') === 'vertical' };
  };
  const dialOf = id => {
    const element = alive(id);
    const read = name => (element.hasAttribute('aria-value' + name) ? Number(element.getAttribute('aria-value' + name)) : null);
    return { now: read('now'), min: read('min'), max: read('max'), text: element.getAttribute('aria-valuetext') || '' };
  };
  const edgeOf = (id, word) => {
    const element = alive(id);
    const end = /^\s*(max|min)(imum)?\s*$/i.exec(word)?.[1].toLowerCase();
    const native = element.tagName === 'INPUT' && element.type === 'range';
    if (!end || (!native && roleOf(element) !== 'slider')) return '';
    return element.getAttribute(native ? end : 'aria-value' + end) || (native ? { min: '0', max: '100' }[end] : '');
  };
  const inputKind = id => {
    const element = alive(id);
    if (element.tagName !== 'INPUT' && (roleOf(element) === 'slider' || (roleOf(element) === 'spinbutton' && !element.isContentEditable && !element.querySelector('input')))) return { kind: 'dial' };
    const field = element.matches('input,textarea') ? element : element.querySelector('input,textarea') || element;
    return { kind: element.tagName === 'INPUT' && DATE_TYPES.has(element.type) ? 'set' : 'text', secret: T.isMasked(field) || /current-password/.test(field.autocomplete || '') || (/password/.test(field.autocomplete || '') && secretName(field)) };
  };

  globalThis.pageHands = {
    choiceMarked, optionsShown, successor, rawOf, holdings, opensRecord, faceOf, prime, noteFilled, emptied, dialogTrouble, wasCancelled, wasRedrawn, radioIn, heldByCursor, edgeOf, holdStill, putBack, closestText, openDialog, isPlace, itemsNow, opening, inField, keyTarget, center, isFrame, screenText: pageText, guarded, botCheck, checkBoxShown, presses: id => (hearAround(id), presses), tapsSince, traffic, birth, aim, aimText, scrollPlan, blank, busy, changes: () => reader.mutations(), animating, spinning, activity: id => (hearAround(id), activity),
    born: id => alive(id).ownerDocument.defaultView?.performance.timeOrigin ?? -1, slideValue, fieldCounts, ready, isOpen, isText, neighbours, forceClick, newBehind, bless: id => T.bless(id), dragStarts: id => (hearAround(id), dragStarts), dropSpot, standing, refresh, strayed, cellCount, intoCell, cellText, pathInside,
    unsent, timeParts, popupDue, frameIn, turnOffered, underList, noticeOver, holdRow: id => reader.holdRow(alive(id)), settleRow: () => reader.settleRow(), editorOpened: id => editorOver(alive(id)),
    calendarOpen, calendarStep, datesIn, dateField, printsAsked, dateParts, momentIn, partShown, caretToEnd, holder, editorOf, handOver, face, editorText, dialOf, isDrawn, isNativeSelect, inputKind, isPicked, hasFocus, typedOk, stillHolds, recipe, nowShows, watchUser, stopWatching, dialogTitle, stateKey, mainText, hrefs, pick, atPoint, similar, sees, problems, fields, 
    chooseNative, nativePlan, pickerOpen, pickerAt, optionSpot, focus, valueOf, tick, markOptions, option, optionNames, tickNames, placeTaken, typable, isEntry, showsChoice, nag, sheet, spot, scrollGap, scrollTo, scrollBox, sharedScroller, timesShown, scrollAreas: () => reader.listed(record => record.role === 'scroll' && record.name === 'scroll area').map(record => record.id).filter(id => { try { return visible(alive(id)); } catch { return false; } }), quietAfter, pageText, match, setField, hiddenMatch, hiddenHost, scrollEdge, mayPrint, choiceIn, choiceLost, twinHolds,
    headingsShown, intake, hasFrames, unready, frameBusy, weight, heardSoFar, openSpots, hovered, fetches, locked, shield, moving, busyWith, holdsFrames, frameText, frameWords, gridCell, cellSpot, fitPath, looseCaret, catches, inGrid, shownCount, bareCell, heir, isWriting, crossMenu, fileOf, pasteStuck, chosen: chosenPart, tookCursor, isChannel, resized, offSpot, mayFill, wheelable,
    ids: target => candidates(target).map(idOf),
    find: query => {
      const words = low(query).split(' ').filter(Boolean);
      const parted = text => ' ' + low(text).split(/[^\p{L}\p{N}]+/u).join(' ') + ' ';
      const holds = [
        text => words.every(word => parted(text).includes(parted(word))),
        text => words.every(word => low(text).includes(word)),
      ];
      const texts = [
        item => (item.name ? item.name + ' ' + T.tipOf(item.element, item.name) : T.hintOf(item.element) + ' ' + captionOf(item.element)) + (isField(item) ? ' ' + shownIn(item.element) : ''),
        item => item.name + ' ' + T.rowContext(item.element, item.name) + ' ' + (item.name ? '' : T.hintOf(item.element)),
        item => (words.length > 1 ? surroundings(item.element, item.name) + ' ' + item.name : ''),
      ];
      let loose = false;
      const search = list => {
        for (const fits of holds) {
          const found = new Set(texts.slice(0, 2).flatMap(textOf => list.filter(item => fits(textOf(item)))));
          loose = !found.size;
          if (!found.size) for (const item of list) if (fits(texts[2](item))) found.add(item);
          if (found.size) return [...found];
        }
        return [];
      };
      const all = search(controls());
      const broad = loose;
      const found = all.filter(item => !/^(clickable|draggable|right-click area)$/.test(item.role) || all.filter(other => other !== item && T.composedContains(item.element, other.element)).length < 3).filter((item, position, list) => !list.some(other => other !== item && other.name.slice(0, 80) === item.name.slice(0, 80) && (T.composedContains(other.element, item.element) ? other.role !== 'clickable' || item.role === 'clickable' : item.role === 'clickable' && other.role !== 'clickable' && T.composedContains(item.element, other.element))));
      const out = describeAll(found.slice(0, 40));
      if (found.length > 40) out.push(`(40 of ${found.length} shown: add words to narrow it down)`);
      if (!found.length || broad) {
        const { modal } = world();
        const behindIt = modal && !found.length ? reader.find(query).slice(0, 12) : [];
        if (behindIt.length) return ['only behind the open dialog, out of reach until it closes:', ...behindIt];
        const whole = text => holds[1](text);
        const told = new Set();
        const lines = [];
        const holders = (modal ? everything(document) : world().all).filter(element => !/^(HTML|BODY)$/.test(element.tagName) && (element.textContent || '').length < 600 && whole(element.textContent) && visible(element) && whole(element.innerText));
        for (const element of holders.filter(element => !holders.some(other => other !== element && element.contains(other)))) {
          const line = clip(clean(element.innerText), 200);
          if (told.has(line) || told.size >= 6) continue;
          told.add(line);
          let beside = [];
          for (let node = element, climbs = 0; node && !beside.length && climbs < 4 && !/^(MAIN|BODY|FORM)$/.test(node.tagName); node = node.parentElement, climbs++) beside = controls().filter(item => T.composedContains(node, item.element));
          lines.push('"' + line + '"' + (beside.length && beside.length < 6 ? ', beside it: ' + beside.map(item => describe(item).split(' in: ')[0]).join(' ') : ''));
        }
        if (lines.length) out.unshift(`${found.length ? 'as' : 'only as'} text${modal ? ' (perhaps behind the open dialog)' : ''}:`, ...lines);
      }
      const hidden = found.length < 12 ? search(hiddenControls()).slice(0, 8) : [];
      if (hidden.length) out.push('on the page but not shown now (a menu, tab or hover brings them up): ' + [...new Set(hidden.map(item => {
        const row = undouble(T.rowContext(item.element, item.name));
        const opener = openerOf(item.element);
        return `${item.role} "${clip(undouble(item.name), 60)}"${row && low(row) !== low(item.name) ? ` in ${row}` : ''}${opener ? ` under "${clip(nameFor(opener, 'button'), 40)}"` : ''}`;
      }))].join('; '));
      return out;
    },
    dead: ids => ids.filter(id => {
      try {
        alive(id);
        return false;
      } catch {
        return true;
      }
    }),
  };
})();
