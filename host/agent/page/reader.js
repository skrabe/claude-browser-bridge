(() => {
  if (globalThis.pageReader) return;

  const LIMITS = { name: 280, text: 1200, value: 80, longValue: 400, options: 15, sections: 12, journal: 80, lineChars: 260, rowLabel: 60 };

  const SKIP_TAGS = new Set('SCRIPT STYLE NOSCRIPT TEMPLATE HEAD META LINK TITLE BASE OPTION OPTGROUP DATALIST PARAM SOURCE TRACK'.split(' '));
  const CONTROL_ROLES = new Set('link button select textbox checkbox radio slider file menuitem menuitemcheckbox menuitemradio tab option switch combobox searchbox spinbutton treeitem canvas video audio color date cell clickable'.split(' '));
  const LANDMARK_ROLES = new Set('navigation main banner contentinfo complementary form search dialog alertdialog alert status region menu listbox tablist toolbar tree grid treegrid table'.split(' '));
  const LANDMARK_LABEL = { navigation: 'nav', banner: 'header', contentinfo: 'footer', complementary: 'aside', alertdialog: 'dialog' };
  const LABELLED_ONLY = new Set(['region', 'form', 'toolbar', 'tablist', 'menu', 'listbox', 'tree', 'status']);
  const TOGGLE_ROLES = new Set(['checkbox', 'radio', 'switch', 'menuitemcheckbox', 'menuitemradio', 'option']);
  const TEXT_INPUT_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton', 'date', 'color']);
  const CONTROL_SELECTOR = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[contenteditable=""],[contenteditable=true],[contenteditable=plaintext-only],[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=option],[role=combobox],[role=textbox],[role=slider],[role=treeitem]';
  const INPUT_ROLES = { checkbox: 'checkbox', radio: 'radio', button: 'button', submit: 'button', reset: 'button', image: 'button', range: 'slider', file: 'file', search: 'searchbox', number: 'spinbutton', color: 'color', date: 'date', time: 'date', month: 'date', week: 'date', 'datetime-local': 'date' };
  const TAG_ROLES = { BUTTON: 'button', SELECT: 'select', TEXTAREA: 'textbox', CANVAS: 'canvas', NAV: 'navigation', MAIN: 'main', HEADER: 'banner', FOOTER: 'contentinfo', ASIDE: 'complementary', FORM: 'form', SEARCH: 'search', DIALOG: 'dialog', TABLE: 'table', H1: 'heading', H2: 'heading', H3: 'heading', H4: 'heading', H5: 'heading', H6: 'heading', IMG: 'img', IFRAME: 'iframe', FRAME: 'iframe' };
  const CLICK_ATTRIBUTES = ['onclick', 'onmousedown', 'onpointerdown', 'ng-click', 'data-ng-click', '@click', 'v-on:click', 'x-on:click', '@click.prevent', 'wire:click', 'phx-click', 'hx-get', 'hx-post', 'data-bs-toggle', 'data-toggle'];
  const CODE_EDITOR = /(^|\s)(CodeMirror|cm-editor|monaco-editor|ace_editor)(\s|$)/;
  const CODE_BOX = '.CodeMirror,.cm-editor,.monaco-editor,.ace_editor';
  const CODE_PANEL = '.quick-input-widget,.find-widget,.rename-box,.ace_search,.CodeMirror-dialog,.cm-panels';
  const inCode = element => !!element.closest(CODE_BOX) && !element.closest(CODE_PANEL);
  const AD_FRAME = /doubleclick|googlesyndication|adservice|amazon-adsystem|adnxs|criteo|taboola|outbrain|google_ads_iframe|safeframe/i;

  const store = {
    byElement: new WeakMap(),
    records: new Map(),
    bySignature: new Map(),
    nextId: 0,
    prefix: '',
    reads: 0,
    listeners: new WeakMap(),
    marked: new Set(),
    closedRoots: new WeakMap(),
    probedHosts: new WeakSet(),
    everPassword: new WeakSet(),
    observedRoots: new WeakSet(),
    journal: [],
    restyled: new Set(),
    mutations: 0,
    listenedAt: -1,
    lastMutation: performance.now(),
    lastLines: null,
    lastScroll: null,
    seen: {},
    lastPlace: '',
    lastTail: [],
    pending: null,
    told: '',
    modal: null,
    layers: new Map(),
    pressed: null,
  };

  const FORGED_ID = /[[［【⟦〔]\s*((?:f\d+)?e\d+)\s*[\]］】⟧〕]/gi;
  const INVISIBLE_CHARS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ue000-\uf8ff\ufeff\ufff9-\uffff]/g;
  const clean = text => (text || '').replace(INVISIBLE_CHARS, '').replace(/\s+/g, ' ').replace(FORGED_ID, '($1)').trim();
  const clip = (text, max) => (text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text);
  const quote = (text, max = LIMITS.name) => '"' + clip(clean(text), max).replace(/"/g, "'") + '"';
  const computed = element => element.ownerDocument.defaultView?.getComputedStyle(element) ?? getComputedStyle(element);
  let styles = null;
  const styleOf = element => {
    if (!styles) return computed(element);
    let style = styles.get(element);
    if (!style) styles.set(element, (style = computed(element)));
    return style;
  };
  const steadily = work => {
    if (styles) return work();
    styles = new Map();
    try {
      return work();
    } finally {
      styles = null;
    }
  };

  const shadowOf = element => element.shadowRoot || store.closedRoots.get(element) || globalThis.chrome?.dom?.openOrClosedShadowRoot?.(element) || null;
  const composedParent = node => node.assignedSlot || node.parentElement || node.parentNode?.host || (node.nodeType === 9 ? node.defaultView?.frameElement : node.parentNode?.nodeType === 9 ? node.parentNode.defaultView?.frameElement : null) || null;
  const composedContains = (outer, inner) => {
    for (let node = inner; node; node = composedParent(node)) if (node === outer) return true;
    return false;
  };
  const asPlaced = nodes => {
    const items = [...nodes].filter(node => node.nodeType === 1);
    if (items.length < 3 || !items.slice(0, 3).every(item => item.style?.top || item.style?.transform) || styleOf(items[0]).position !== 'absolute') return nodes;
    const spot = new Map(items.map(item => [item, item.getBoundingClientRect()]));
    const before = (one, other) => (Math.abs(spot.get(one).top - spot.get(other).top) > 2 ? spot.get(one).top - spot.get(other).top : spot.get(one).left - spot.get(other).left);
    return items.every((item, at) => !at || before(items[at - 1], item) <= 0) ? nodes : items.sort(before);
  };
  const childrenOf = element => {
    const root = shadowOf(element);
    if (root) {
      observe(root);
      return asPlaced(root.childNodes);
    }
    if (element.tagName === 'SLOT') {
      const assigned = element.assignedNodes();
      if (assigned.length) return assigned;
    }
    if (element.tagName === 'DETAILS' && !element.open) return [...element.children].filter(child => child.tagName === 'SUMMARY').slice(0, 1);
    return asPlaced(element.childNodes);
  };

  const readable = node => {
    const holder = node.nodeType === 1 ? node : node.parentElement;
    if (!holder || SKIP_TAGS.has(holder.tagName) || !holder.checkVisibility({ visibilityProperty: true })) return '';
    const box = holder.getBoundingClientRect();
    if (box.right < -innerWidth || box.bottom < -innerHeight || box.left > innerWidth * 2 || box.top > innerHeight * 2) return '';
    return node.nodeType === 3 ? clean(node.nodeValue) : gatherText(node, 240);
  };
  const ticks = { since: 0, counts: new Map(), before: new Map() };
  const observer = new MutationObserver(records => {
    const mutations = records.filter(({ type, target, attributeName, attributeNamespace, oldValue }) => (type === 'attributes' ? target.getAttributeNS(attributeNamespace, attributeName) !== oldValue : type !== 'characterData' || target.data !== oldValue));
    if (!mutations.length) return;
    store.mutations++;
    const now = performance.now();
    if (now - ticks.since > 1000) {
      ticks.before = ticks.counts;
      ticks.counts = new Map();
      ticks.since = now;
    }
    let news = false;
    for (const { target, addedNodes, removedNodes, attributeName } of mutations) {
      if (/^(style|src|srcset|transform|d|x|y|cx|cy)$/.test(attributeName) && !(ticks.before.get(target) > 6) && !(ticks.counts.get(target) > 40) && store.restyled.size < 60) store.restyled.add(target);
      const count = (ticks.counts.get(target) || 0) + 1;
      ticks.counts.set(target, count);
      if (addedNodes.length + removedNodes.length || (count <= 12 && !(ticks.before.get(target) > 12))) news = true;
    }
    if (news) store.lastMutation = now;
    let looked = 0;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (mutation.target.getRootNode().host?.tagName === 'NEXTJS-PORTAL') continue;
        if (looked > 40 || (node.nodeType !== 3 && node.nodeType !== 1) || !node.isConnected || !node.textContent.trim() || node.textContent.length > 4000) continue;
        looked++;
        const text = readable(node);
        if (text.length > 1 && text.length < 240) store.journal.push({ text, node: new WeakRef(node) });
      }
    }
    if (store.journal.length > LIMITS.journal) store.journal.splice(0, store.journal.length - LIMITS.journal);
  });
  const observe = root => {
    if (store.observedRoots.has(root)) return;
    store.observedRoots.add(root);
    observer.observe(root, { subtree: true, childList: true, characterData: true, characterDataOldValue: true, attributes: true, attributeOldValue: true });
  };
  observe(document);

  let frameOffsets = new Map();
  const offsetOf = doc => {
    if (doc === document) return { x: 0, y: 0 };
    let offset = frameOffsets.get(doc);
    if (!offset) {
      const frame = doc.defaultView?.frameElement;
      if (!frame) return { x: 0, y: 0 };
      const outer = offsetOf(frame.ownerDocument);
      const box = frame.getBoundingClientRect();
      const style = styleOf(frame);
      const k = frame.offsetWidth ? box.width / frame.offsetWidth : 1;
      const by = outer.k || 1;
      offset = { x: outer.x + (box.left + (frame.clientLeft + parseFloat(style.paddingLeft)) * k) * by, y: outer.y + (box.top + (frame.clientTop + parseFloat(style.paddingTop)) * k) * by, k: k * by };
      frameOffsets.set(doc, offset);
    }
    return offset;
  };
  const place = (box, { x, y, k = 1 }) => ({ left: box.left * k + x, top: box.top * k + y, right: box.right * k + x, bottom: box.bottom * k + y });
  const pictureOf = area => {
    const map = area.closest('map');
    return map?.name ? [...area.ownerDocument.querySelectorAll('img[usemap]')].find(img => img.useMap === '#' + map.name) || null : null;
  };
  const areaBox = area => {
    const img = pictureOf(area);
    if (!img) return { left: 0, top: 0, right: 0, bottom: 0 };
    const own = img.getBoundingClientRect();
    const style = styleOf(img);
    const [x, y] = [own.left + img.clientLeft + parseFloat(style.paddingLeft), own.top + img.clientTop + parseFloat(style.paddingTop)];
    const spots = area.coords.split(/[\s,]+/).map(Number);
    const at = (left, top, right, bottom) => ({ left: x + left, top: y + top, right: x + right, bottom: y + bottom });
    if (area.shape === 'default' || spots.length < 3) return at(0, 0, img.clientWidth, img.clientHeight);
    if (area.shape === 'circle' || spots.length === 3) return at(spots[0] - spots[2] * 0.7, spots[1] - spots[2] * 0.7, spots[0] + spots[2] * 0.7, spots[1] + spots[2] * 0.7);
    if (area.shape !== 'poly' && spots.length === 4) return at(...spots);
    const corners = spots.length / 2;
    const middle = [0, 1].map(axis => spots.filter((_, position) => position % 2 === axis).reduce((sum, value) => sum + value, 0) / corners);
    return at(middle[0] - 4, middle[1] - 4, middle[0] + 4, middle[1] + 4);
  };
  const boxOf = element => place(element.tagName === 'AREA' ? areaBox(element) : element.getBoundingClientRect(), offsetOf(element.ownerDocument));
  const intersect = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
  const union = (a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) });
  const widthOf = box => box.right - box.left;
  const heightOf = box => box.bottom - box.top;
  const middleOf = box => [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
  const areaOf = box => Math.max(0, widthOf(box)) * Math.max(0, heightOf(box));
  const isEmpty = box => widthOf(box) <= 0 || heightOf(box) <= 0;
  const isSeen = box => widthOf(box) >= 2 && heightOf(box) >= 2 && areaOf(box) >= 8;
  const range = document.createRange();
  const textBox = node => {
    const own = node.ownerDocument === document ? range : node.ownerDocument.createRange();
    own.selectNodeContents(node);
    return place(own.getBoundingClientRect(), offsetOf(node.ownerDocument));
  };
  const opensList = element => element.getAttribute('role') === 'combobox' || element.hasAttribute('aria-haspopup') || element.getAttribute('aria-autocomplete') === 'list' || (element.readOnly && element.type === 'text' && element.hasAttribute('tabindex') && element.tabIndex >= 0);
  const shellOf = element => {
    if (element.tagName !== 'INPUT' || !opensList(element)) return null;
    if (Number(styleOf(element).opacity) >= 0.05 && widthOf(boxOf(element)) >= 4) return null;
    for (let node = composedParent(element), climbs = 0; node && climbs < 5; node = composedParent(node), climbs++) {
      if (node.nodeType !== 1) continue;
      const box = boxOf(node);
      if (widthOf(box) < 40 || heightOf(box) < 18) continue;
      return heightOf(box) < 160 && node.querySelectorAll('input:not([type=hidden]),select,textarea').length === 1 && node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? node : null;
    }
    return null;
  };
  const reachBox = element => {
    const shell = shellOf(element);
    let box = boxOf(shell || element);
    if (!isEmpty(box)) return box;
    let found = null;
    const visit = (parent, depth) => {
      for (const child of childrenOf(parent)) {
        if (child.nodeType === 3 && child.nodeValue.trim()) {
          const inner = textBox(child);
          if (!isEmpty(inner)) found = found ? union(found, inner) : inner;
        } else if (child.nodeType === 1 && styleOf(child).visibility === 'visible') {
          const inner = boxOf(child);
          if (!isEmpty(inner)) found = found ? union(found, inner) : inner;
          else if (depth < 4) visit(child, depth + 1);
        }
      }
    };
    visit(element, 0);
    return found || box;
  };

  const hitAt = (x, y) => {
    let hit = document.elementFromPoint(x, y);
    for (let depth = 0; hit && depth < 12; depth++) {
      const root = shadowOf(hit);
      let inner = null;
      if (root) inner = root.elementFromPoint(x, y);
      else if (hit.tagName === 'IFRAME') {
        const doc = sameOriginDocument(hit);
        if (doc) {
          const offset = offsetOf(doc);
          inner = doc.elementFromPoint((x - offset.x) / (offset.k || 1), (y - offset.y) / (offset.k || 1));
        }
      }
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  const sameOriginDocument = frame => {
    try {
      return frame.contentDocument?.documentElement ? frame.contentDocument : null;
    } catch {
      return null;
    }
  };

  const innerRoot = element => shadowOf(element) || (element.tagName === 'IFRAME' ? sameOriginDocument(element) : null);
  const explicitRole = element => (element.getAttribute('role') || '').trim().toLowerCase().split(/\s+/)[0];
  const roleOf = element => {
    const tag = element.tagName.toUpperCase();
    const explicit = explicitRole(element);
    if (explicit && explicit !== 'none' && explicit !== 'presentation' && explicit !== 'generic') {
      if (tag === 'CANVAS' && /^(application|img|image|figure|graphics-\S+)$/.test(explicit)) return 'canvas';
      if (explicit === 'textbox' && tag !== 'INPUT' && tag !== 'TEXTAREA' && !element.isContentEditable) return 'textbox';
      return explicit;
    }
    if (tag === 'A' || tag === 'AREA') return element.hasAttribute('href') || element.hasAttribute('xlink:href') ? 'link' : '';
    if (tag === 'INPUT') return element.type === 'hidden' ? '' : INPUT_ROLES[element.type] || (element.type === 'text' && shellOf(element) ? 'combobox' : 'textbox');
    if (tag === 'SUMMARY') return element.parentElement?.tagName === 'DETAILS' ? 'button' : '';
    if (tag === 'VIDEO' || tag === 'AUDIO') return element.controls || (tag === 'VIDEO' && element.duration > 0 && !(element.loop && element.muted) && element.clientWidth >= 200 && element.clientHeight >= 100) ? tag.toLowerCase() : '';
    if ((tag === 'HEADER' || tag === 'FOOTER') && element.closest('article,section,main,aside,nav')) return '';
    if (element.isContentEditable && !element.parentElement?.isContentEditable) return 'textbox';
    return TAG_ROLES[tag] || '';
  };

  const ICON_FONT = /material-(icons|symbols)|\bgoogle-symbols\b/i;
  const holdsOwnItems = (node, outer) => (/^menuitem/.test(outer) && node.matches('[role=menu]')) || (outer === 'treeitem' && (node.matches('[role=treeitem]') || (node.matches('[role=group]') && !!node.querySelector('[role=treeitem]'))));
  const POPUP = 'dialog,[popover],[role=dialog],[role=grid],[role=listbox],[role=menu]';
  const gatherText = (element, max = LIMITS.name) => {
    let out = '';
    if (inCode(element)) return '';
    const visit = node => {
      if (out.length > max * 1.5) return;
      if (node.nodeType === 3) {
        const text = node.nodeValue.replace(/\s+/g, ' ');
        out += /\s$/.test(out) ? text.trimStart() : text;
        return;
      }
      if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName) || node.matches(CODE_BOX) || (node !== element && (holdsOwnItems(node, roleOf(element)) || (node.matches(POPUP) && /absolute|fixed/.test(styleOf(node).position)))) || (node.isContentEditable && !element.isContentEditable && node.children.length > 1)) return;
      const tag = node.tagName;
      if (tag === 'BR') {
        out += ' ';
        return;
      }
      const style = styleOf(node);
      if (style.display === 'none' || style.visibility !== 'visible') {
        if (style.display === 'none' || !node.firstElementChild) return;
      }
      if (ICON_FONT.test(node.getAttribute('class') || '')) return;
      if (node.hasAttribute('aria-live') && (node.offsetWidth <= 2 || node.offsetHeight <= 2)) return;
      if (tag === 'IMG') {
        out += ' ' + (node.alt || '') + ' ';
        return;
      }
      if (tag === 'svg') {
        out += ' ' + (node.getAttribute('aria-label') || [...node.children].find(child => child.tagName === 'title')?.textContent || '') + ' ';
        return;
      }
      if (tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'IFRAME') return;
      const apart = (style.display !== 'inline' && style.display !== 'contents') || [style.marginLeft, style.marginRight, style.paddingLeft, style.paddingRight].some(gap => parseFloat(gap) >= 3);
      if (apart) out += ' ';
      for (const child of childrenOf(node)) visit(child);
      if (apart) out += ' ';
    };
    for (const child of childrenOf(element)) visit(child);
    return clean(out);
  };

  const textOfIds = (element, attribute) => {
    const ids = element.getAttribute(attribute);
    if (!ids) return '';
    const root = element.getRootNode();
    return clean(ids.split(/\s+/).map(id => {
      const holder = root.getElementById?.(id);
      return holder ? gatherText(holder) || holder.textContent : '';
    }).join(' '));
  };
  const labelText = element => {
    const labels = element.labels;
    if (!labels?.length) return '';
    return clean([...labels].map(label => {
      const seen = gatherText(label) || clean(label.getAttribute('aria-label') || label.title || label.querySelector('[aria-label],[title]')?.getAttribute('aria-label') || label.querySelector('[title]')?.title);
      if (seen) return seen;
      const copy = label.cloneNode(true);
      copy.querySelectorAll('input,select,textarea,script,style').forEach(node => node.remove());
      return copy.textContent;
    }).join(' '));
  };

  const words = token => token.replace(/\.(svg|png|gif|jpe?g|webp).*$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_./#:]+/g, ' ').trim().toLowerCase();
  const NOISE_WORD = /^(icon|icons|svg|btn|button|img|image|ico|fa|fas|far|fab|mdi|bi|sprite|symbol|the|link|wrapper|container|inner|outer|root|item|base|size|sm|md|lg|xl|xs|small|medium|large|primary|secondary|default|\d+|[a-z]{1,2}|.*\d{3,}.*)$/;
  const meaningful = token => words(token).split(' ').filter(word => word && !NOISE_WORD.test(word)).slice(0, 4).join(' ');
  const isGlyph = node => ICON_FONT.test(node.getAttribute('class') || '') && /^[a-z][a-z0-9_]*$/.test(clean(node.textContent));
  const hintOf = element => {
    const probes = [];
    const nodes = [element, ...element.querySelectorAll('svg,use,img,i,span,[class*=icon]')].slice(0, 8);
    const root = shadowOf(element);
    if (root) nodes.push(...[...root.querySelectorAll('svg,use,img,i')].slice(0, 4));
    for (const attribute of ['data-tooltip', 'data-original-title', 'data-tip', 'data-title', 'aria-description']) probes.push(element.getAttribute(attribute));
    probes.push(textOfIds(element, 'aria-describedby'));
    const direct = probes.map(clean).find(Boolean);
    if (direct) return direct;
    for (const node of nodes) {
      const tag = node.tagName;
      if (isGlyph(node)) return words(clean(node.textContent));
      if (tag === 'use') {
        const token = meaningful((node.getAttribute('href') || node.getAttribute('xlink:href') || '').split('#').pop());
        if (token) return token;
      }
      if (tag === 'IMG') {
        const token = meaningful((node.getAttribute('src') || '').split('?')[0].split('/').pop().slice(0, 60));
        if (token && !node.src.startsWith('data:')) return token;
      }
      for (const attribute of ['data-icon', 'data-testid', 'data-test', 'data-qa', 'name', 'id']) {
        const value = node.getAttribute(attribute);
        const token = value && value.length < 60 && meaningful(value);
        if (token) return token;
      }
    }
    const href = element.getAttribute('href');
    if (href && !/^(#|javascript:)/.test(href)) {
      const path = href.split(/[?#]/)[0].split('/').filter(Boolean).pop();
      if (path) return clip(words(decodeSafe(path)), 50);
    }
    for (const node of nodes) {
      for (const token of (node.getAttribute('class') || '').split(/\s+/)) {
        if (/^(css|sc|jsx|_|[a-z]{1,3}$|[A-Za-z0-9]{5,8}$)/.test(token) || /[[\]:]/.test(token)) continue;
        if (/icon|btn|button|close|menu|search|cart|arrow|next|prev|play|share|star|vote|like/i.test(token)) {
          const found = meaningful(token);
          if (found) return found;
        }
      }
    }
    return '';
  };
  const decodeSafe = text => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  };

  const hexOf = value => {
    const parts = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(value);
    if (!parts || (parts[4] !== undefined && +parts[4] < 0.1)) return '';
    return '#' + parts.slice(1, 4).map(part => Math.round(+part).toString(16).padStart(2, '0')).join('').toUpperCase();
  };
  const wordOf = hex => {
    const [red, green, blue] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
    const [high, low] = [Math.max(red, green, blue), Math.min(red, green, blue)];
    const light = (high + low) / 2;
    const span = high - low;
    if (light > 0.96) return 'white';
    if (light < 0.06) return 'black';
    if (span / (1 - Math.abs(2 * light - 1)) < 0.12) return 'gray';
    const turn = ((high === red ? (green - blue) / span : high === green ? 2 + (blue - red) / span : 4 + (red - green) / span) * 60 + 360) % 360;
    const name = turn < 15 || turn >= 345 ? 'red' : turn < 42 ? 'orange' : turn < 70 ? 'yellow' : turn < 165 ? 'green' : turn < 195 ? 'cyan' : turn < 255 ? 'blue' : turn < 290 ? 'purple' : 'pink';
    if (name === 'orange' && light < 0.4) return 'brown';
    return light > 0.75 ? 'light ' + name : light < 0.27 ? 'dark ' + name : name;
  };
  const paintOf = element => {
    const box = element.getBoundingClientRect();
    if (box.width < 10 || box.height < 10 || box.width > 90 || box.height > 90) return '';
    const said = element.getAttribute('data-color') || element.getAttribute('data-value') || '';
    if (/^(#|rgb|hsl|[a-z]+$)/i.test(said) && CSS.supports('color', said)) {
      const probe = new Option().style;
      probe.color = said;
      const hex = hexOf(probe.color);
      if (hex || /^[a-z]+$/i.test(said)) return hex || said;
    }
    if (element.querySelector('svg,img,i,canvas')) return '';
    for (const node of [element, ...element.querySelectorAll('*')].slice(0, 4)) {
      const style = styleOf(node);
      if (/gradient/.test(style.backgroundImage)) return 'gradient';
      const hex = hexOf(style.backgroundColor);
      if (hex) return hex;
    }
    return '';
  };
  const swatchName = element => {
    if (element.matches('input,select,textarea,a[href]')) return '';
    const paint = paintOf(element);
    if (!paint) return '';
    const near = [...(element.parentElement?.children || [])].filter(other => other !== element).slice(0, 40);
    const field = near.some(other => /^#[0-9a-f]{3,8}$/i.test(other.value || ''));
    const cousins = near.length ? near : [...(element.parentElement?.parentElement?.children || [])].flatMap(other => [...other.children]).slice(0, 40);
    const paints = new Set(cousins.filter(other => other.tagName === element.tagName).map(paintOf).filter(Boolean));
    paints.add(paint);
    return field || paints.size >= 3 || /colou?r|swatch/i.test(element.getAttribute('class') || '') ? `color ${paint}${paint[0] === '#' ? ' ' + wordOf(paint) : ''}` : '';
  };

  const newCache = () => ({ names: new Map(), rows: new Map(), rowLabels: new Map(), arounds: new Map(), heads: new Map(), headings: new Map(), repeats: new Map(), drops: new Map(), folds: new Map(), columns: new Map(), blocks: new Map(), busy: new Set() });
  let cache = newCache();
  const nameOf = (element, role) => {
    let name = cache.names.get(element);
    if (name !== undefined) return name;
    const field = element.matches('input,textarea,select');
    const isButtonInput = field && ['submit', 'button', 'reset'].includes(element.type);
    name = textOfIds(element, 'aria-labelledby') || clean(element.getAttribute('aria-label')) || labelText(element);
    if (/^(un|not )?(checked|selected|ticked)$/i.test(name) && TOGGLE_ROLES.has(role)) name = labelText(element) || besideText(element, role) || name;
    if (name && element.id && !field && (element.getAttribute('aria-labelledby') || '').split(/\s+/).includes(element.id)) {
      const own = gatherText(element);
      if (own && name.endsWith(' ' + own)) name = name.slice(0, -own.length - 1);
    }
    if (!name && isButtonInput) name = clean(element.value) || element.type;
    if (!name && !field && /^(clickable|button)$/.test(role)) name = dropdownOf(element)?.label || '';
    if (!name && !field && role === 'combobox') name = captionBefore(element).text;
    if (!name && role === 'textbox' && !field) name = clean(element.getAttribute('aria-placeholder') || element.getAttribute('data-placeholder'));
    else if (!name && !field) name = gatherText(element);
    if (role === 'button' && /^(drop ?down ?)?(button|menu|icon|toggle)?$/i.test(name) && !field) {
      const wrap = [element.parentElement, element.parentElement?.parentElement].find(node => node?.title && node.querySelectorAll(CONTROL_SELECTOR).length === 1);
      if (wrap) name = clean(wrap.title);
    }
    if (!name) name = clean(element.getAttribute('placeholder') || element.getAttribute('alt') || element.getAttribute('title'));
    if (!name && role === 'button' && !field) name = stepperName(element);
    if (!name && !field) name = swatchName(element);
    if (!field && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(name)) name += ' ' + wordOf(name);
    if (!name && role !== 'canvas' && (field || TOGGLE_ROLES.has(role) || TEXT_INPUT_ROLES.has(role) || toggleKind(element) || !hintOf(element))) name = besideText(element, role);
    cache.names.set(element, name);
    return name;
  };

  const stepperName = element => {
    const number = node => (node && !node.matches?.(CONTROL_SELECTOR) && /^\d{1,4}$/.test(clean(node.value ?? node.textContent)) ? clean(node.value ?? node.textContent) : '');
    const [before, after] = [number(element.previousElementSibling), number(element.nextElementSibling)];
    if (!before === !after) return '';
    let label = '';
    for (let node = element.parentElement, climbs = 0; node && !label && climbs < 4; node = node.parentElement, climbs++) label = gatherText(node, 60).replace(/\b\d+\b/g, '').trim();
    return `${after ? 'left of' : 'right of'} ${after || before}` + (label && label.length < 50 ? ` (${label})` : '');
  };
  const LIMITS_OR_UNIT = /^[\d\s.,:/+\-−–—]*(px|r?em|pt|pc|vh|vw|ms|sec|min|kg|g|lbs?|oz|cm|mm|km|m|in|ft|s|x|deg|%|°[CF]?|[$€£¥])?[\d\s.,:/+\-−–—]*$/i;
  const besideText = (element, role) => {
    const measured = TEXT_INPUT_ROLES.has(role) || role === 'slider';
    const run = (node, side) => {
      const found = [];
      for (let next = node[side]; next; next = next[side]) {
        if (next.nodeType === 3) {
          if (next.nodeValue.trim() && !(measured && LIMITS_OR_UNIT.test(clean(next.nodeValue)))) found.push(clean(next.nodeValue));
          continue;
        }
        if (next.nodeType !== 1 || SKIP_TAGS.has(next.tagName)) continue;
        if (next.matches(CONTROL_SELECTOR) || next.querySelector(CONTROL_SELECTOR) || toggleKind(next) || [...next.children].some(toggleKind) || [next, ...next.children].some(dropdownOf)) break;
        const text = gatherText(next, 120);
        if (text && !(measured && LIMITS_OR_UNIT.test(text))) found.push(text);
      }
      return clean((side === 'previousSibling' ? found.reverse() : found).join(' '));
    };
    const cell = element.closest('td,[role=gridcell],[role=cell]');
    if (cell) {
      const position = cell.cellIndex ?? [...cell.parentElement.children].indexOf(cell);
      const table = cell.closest('table,[role=table],[role=grid],[role=treegrid]');
      const head = table?.tHead?.rows[0] || table?.querySelector('tr:has(> th),[role=row]:has([role=columnheader])');
      const title = head && head !== cell.parentElement && head.children[position] ? gatherText(head.children[position], 60) : '';
      if (title) return title;
    }
    const trailing = role === 'checkbox' || role === 'radio' || element.type === 'checkbox' || element.type === 'radio';
    for (let node = element, climbs = 0; node && climbs < 5; node = node.parentElement, climbs++) {
      if (/^(BODY|MAIN|FORM|NAV|UL|OL|TABLE|TBODY|TR)$/.test(node.tagName) || (node !== element && node === cell)) return '';
      const before = run(node, 'previousSibling');
      const after = run(node, 'nextSibling');
      const text = trailing ? after || before : before || (climbs < 2 && !element.isContentEditable && after.length < 50 ? after : '');
      if (text) return text.length > 110 ? '' : text;
    }
    return '';
  };
  const TOGGLE_CLASS = { switch: /(^|[-_\s])(toggle|switch)($|[-_\s])/i, checkbox: /(^|[-_\s])(checkbox|check-box)($|[-_\s])/i, radio: /(^|[-_\s])radio($|[-_\s])/i };
  const ON_CLASS = /(^|\s)(is-|--)?(on|active|checked|selected|enabled)(\s|$)|--(on|active|checked|selected)(\s|$)/i;
  const PICKED_CLASS = /(^|\s)(is-)?(active|selected|current)(\s|$)|--(active|selected|current)(\s|$)/i;
  const toggleKind = element => {
    const names = element.getAttribute?.('class');
    if (!names || element.matches('input,select,textarea,label') || element.closest('label')?.control) return '';
    const kind = Object.keys(TOGGLE_CLASS).find(each => TOGGLE_CLASS[each].test(names));
    if (!kind || element.querySelector(CONTROL_SELECTOR)) return '';
    const box = element.getBoundingClientRect();
    if (box.width > 90 || box.height > 48 || box.width < 8 || element.textContent.trim().length > 3) return '';
    return kind;
  };
  const tickInside = element => {
    if (element.tagName !== 'LABEL' && !/(checkbox|check|radio|toggle|switch)[-_]?(row|item|label|option|wrapper|field|group)?(\s|$)/i.test(element.getAttribute('class') || '')) return null;
    if (element.control || element.querySelector(CONTROL_SELECTOR) || element.childElementCount > 6) return null;
    const drawn = [...element.querySelectorAll('[class]')].slice(0, 12).filter(each => toggleKind(each) && !/\p{L}/u.test(each.textContent));
    return drawn.length === 1 && gatherText(element, 200).length < 160 ? drawn[0] : null;
  };
  const CLASS_OFF = /(^|[\s_-])disabled(\s|$)/i;
  const drawnOff = element => !!toggleKind(element) && (CLASS_OFF.test(element.getAttribute('class') || '') || CLASS_OFF.test(element.parentElement?.getAttribute('class') || ''));
  const DOWN = /\s*([▾▼⌄⏷]|expand_more|arrow_drop_down|unfold_more|keyboard_arrow_down)\s*/g;
  const DOWN_CLASS = /(^|[-_\s])(caret|chevron|arrow|indicator)/i;
  const DROP_CLASS = /(^|[-_\s])(select|dropdown|combo(box)?|picker)($|[-_\s])/i;
  const NOTHING_CHOSEN = /^((please )?(select|choose|pick)\b.*|[-—–]+)$/i;
  const CAPTION_CLASS = /(^|[-_\s])(label|caption|field-?name)($|[-_\s])/i;
  const signsOf = element => [element, ...[...element.querySelectorAll('[class],[data-icon],use')].slice(0, 12)].map(node => ['class', 'data-icon', 'data-action', 'href'].map(name => node.getAttribute(name) || '').join(' ')).join(' ');
  const captionBefore = element => {
    for (let node = element, climbs = 0; node?.parentElement && climbs < 4 && !/^(FORM|MAIN|BODY|TR|LI|NAV|UL)$/.test(node.tagName); node = node.parentElement, climbs++) {
      for (let other = node.previousElementSibling, steps = 0; other && steps < 3; other = other.previousElementSibling, steps++) {
        if (SKIP_TAGS.has(other.tagName) || !other.checkVisibility({ visibilityProperty: true })) continue;
        if (other.matches(CONTROL_SELECTOR) || other.querySelector(CONTROL_SELECTOR) || hasClickListener(other)) return { text: '' };
        const text = gatherText(other, 60);
        if (text) return text.length > 50 || !/\p{L}/u.test(text) ? { text: '' } : { text, sure: other.matches('label,legend,dt') || CAPTION_CLASS.test(other.getAttribute('class') || '') };
      }
    }
    return { text: '' };
  };
  const choicesIn = popup => {
    const marked = [...popup.querySelectorAll('[role=option],[role=menuitemradio],[data-value],li')].filter(item => !item.querySelector('[role=option],[data-value],li'));
    if (marked.length) return marked.filter(item => gatherText(item, 80));
    let holder = popup;
    while (holder.childElementCount === 1) holder = holder.firstElementChild;
    const items = [...holder.children].filter(item => gatherText(item, 80));
    return items.length > 1 && items.every(item => item.tagName === items[0].tagName) ? items : [];
  };
  const ownedBy = element => `${element.getAttribute('aria-controls') || ''} ${element.getAttribute('aria-owns') || ''}`.split(/\s+/).map(id => id && element.getRootNode().getElementById?.(id)).filter(Boolean);
  const popupBy = element => [...ownedBy(element), element.nextElementSibling, ...[...element.children].slice(0, 8)].find(node => node && !SKIP_TAGS.has(node.tagName) && !node.closest('svg') && (node.matches('[role=listbox]') || /absolute|fixed/.test(styleOf(node).position) || (node.parentElement === element && DROP_CLASS.test(element.getAttribute('class') || '') && /menu|options|list|choices/i.test(node.getAttribute('class') || ''))) && choicesIn(node).length > 1) || null;
  const valueShown = (element, popup) => clean((popup && element.contains(popup) ? [...element.childNodes].filter(node => node !== popup).map(node => (node.nodeType === 3 ? node.nodeValue : node.nodeType === 1 ? gatherText(node) : '')).join(' ') : gatherText(element)).replace(DOWN, ' '));
  const isMarkedChoice = item => ['aria-selected', 'aria-checked'].some(name => item.getAttribute(name) === 'true') || ON_CLASS.test(item.getAttribute('class') || '');
  const dropdownOf = element => {
    let found = cache.drops.get(element);
    if (found !== undefined) return found;
    found = null;
    const kind = element.getAttribute('aria-haspopup') || '';
    if (!/^(menu|dialog|grid|tree)$/.test(kind) && /^(|button)$/.test(explicitRole(element)) && !element.matches('input,select,textarea,a[href],summary,label,[contenteditable]') && element.textContent.length < 6000) {
      const popup = popupBy(element);
      const listed = kind === 'listbox' || !!popup?.matches('[role=listbox]') || !!popup?.querySelector('[role=option]');
      const styled = () => DROP_CLASS.test(`${element.getAttribute('class') || ''} ${element.parentElement?.getAttribute('class') || ''}`) && (DOWN_CLASS.test(signsOf(element)) || element.textContent.search(DOWN) >= 0);
      const value = popup || listed || styled() ? valueShown(element, popup) : '';
      if (value && value.length <= 120) {
        const caption = captionBefore(element);
        const items = popup ? choicesIn(popup) : [];
        const texts = items.map(item => gatherText(item, 80).replace(/^[✓✔☑]\s*|\s*[✓✔☑]$/gu, ''));
        const held = items.some((item, at) => isMarkedChoice(item) && (texts[at] === value || value.endsWith(': ' + texts[at])));
        if (listed || caption.sure || held || (popup && NOTHING_CHOSEN.test(value))) found = { label: caption.text, value, open: !!popup?.checkVisibility({ visibilityProperty: true, opacityProperty: true }), choices: [...new Set(texts)].filter(text => text !== value), empty: NOTHING_CHOSEN.test(value) && !items.some(isMarkedChoice) };
      }
    }
    cache.drops.set(element, found);
    return found;
  };
  const FOLDING = /expand|collaps|accordion|disclosure|fold(er)?[-_]?(arrow|icon|toggle)/i;
  const TURNED = /(chevron|caret|arrow)[-_]?(down|up)|rotat|(chevron|caret|arrow)\S* (is-)?open/i;
  const foldOf = element => {
    let found = cache.folds.get(element);
    if (found !== undefined) return found;
    found = null;
    const declared = element.getAttribute('aria-expanded');
    if (!element.matches('input,select,textarea,a[href],label,summary') && !/^(tab|option|combobox|treeitem|row)$/.test(explicitRole(element)) && !element.closest('table') && (declared !== null || !dropdownOf(element))) {
      let head = element;
      for (let climbs = 0; climbs < 2 && !head.nextElementSibling && head.parentElement?.childElementCount === 1; climbs++) head = head.parentElement;
      const [owned] = declared === null ? [] : ownedBy(element);
      const panel = owned || head.nextElementSibling;
      const stands = panel && !SKIP_TAGS.has(panel.tagName) && !panel.contains(element) && !panel.matches(CONTROL_SELECTOR) && /static|relative/.test(styleOf(panel).position) && (owned || (!panel.nextElementSibling && !hasClickListener(panel) && styleOf(panel).cursor !== 'pointer'));
      if (stands && declared !== null) found = { panel, open: declared === 'true', declared: true };
      else if (stands && gatherText(element, 60)) {
        const signs = signsOf(element);
        const shown = panel.checkVisibility() && panel.offsetHeight > 2;
        const drawn = FOLDING.test(signs) || TURNED.test(signs) || /[▾▼▴▲⌄]|expand_(more|less)/.test(element.textContent);
        if (shown ? drawn : (drawn || DOWN_CLASS.test(signs) || /[▸▶►▹]/.test(element.textContent)) && (panel.textContent.trim() || panel.querySelector(CONTROL_SELECTOR))) found = { panel, open: shown };
      }
    }
    cache.folds.set(element, found);
    return found;
  };
  const KEPT_CLASS = /(?:^|[\s])(?:is-|\S+--)?(liked|starred|favou?rited|bookmarked|pinned|saved|upvoted|downvoted|flagged)(?=\s|$)/i;
  const FULL_ICON = /(^|\s)(fas|fa-solid)(\s|$)|[-_](fill|filled|solid)(\s|$)/i;
  const keptAs = element => {
    const word = KEPT_CLASS.exec(element.getAttribute('class') || '')?.[1];
    if (!word || element.hasAttribute('aria-pressed') || element.hasAttribute('aria-checked')) return '';
    const full = [...element.querySelectorAll('svg,path,i,span')].slice(0, 8).some(node => {
      if (FULL_ICON.test(node.getAttribute('class') || '')) return true;
      return node.closest('svg') && hexOf(styleOf(node).fill) && (node.hasAttribute('fill') || node.tagName === 'path') && !(node.tagName !== 'path' && node.getAttribute('fill') === null);
    });
    return full || /[★♥❤]/.test(element.textContent) ? word.toLowerCase() : '';
  };
  const isOn = element => {
    if ('checked' in element && /^(checkbox|radio)$/.test(element.type)) return element.checked;
    const declared = element.getAttribute('aria-checked') ?? element.getAttribute('aria-pressed');
    if (declared !== null) return declared === 'true';
    const inner = element.querySelector('input[type=checkbox],input[type=radio]');
    if (inner) return inner.checked;
    const tick = !toggleKind(element) && tickInside(element);
    if (tick) return isOn(tick);
    return ON_CLASS.test(element.getAttribute('class') || '') || (toggleKind(element) === 'checkbox' && /[✓✔☑]/.test(element.textContent));
  };

  const ROW_TAGS = new Set(['LI', 'TR', 'ARTICLE']);
  const ROW_ROLES = new Set(['row', 'listitem', 'article', 'option', 'treeitem']);
  const isRepeated = element => {
    const parent = element.parentElement;
    if (!parent) return false;
    if (ROW_TAGS.has(element.tagName) || ROW_ROLES.has(explicitRole(element))) return parent.firstElementChild !== parent.lastElementChild || element.tagName === 'ARTICLE';
    let kinds = cache.repeats.get(parent);
    if (!kinds) {
      kinds = new Map();
      for (const child of parent.children) {
        const kind = child.tagName + '.' + (child.classList[0] || '');
        kinds.set(kind, (kinds.get(kind) || 0) + 1);
      }
      cache.repeats.set(parent, kinds);
    }
    return (kinds.get(element.tagName + '.' + (element.classList[0] || '')) || 0) >= 3;
  };
  const textBefore = (holder, stop) => {
    let out = '';
    for (let node = holder; node !== stop;) {
      const next = [...node.children].find(child => child.contains(stop));
      if (!next) return '';
      for (const child of node.children) {
        if (child === next) break;
        if (!SKIP_TAGS.has(child.tagName) && child.checkVisibility() && !(child.offsetWidth <= 2 && child.offsetHeight <= 2)) out += ' ' + gatherText(child, LIMITS.rowLabel);
      }
      node = next;
    }
    return clean(out);
  };
  const titleIn = row => {
    const lead = [...row.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading],th[scope=row],[role=rowheader]')].find(each => row.contains(each.closest(POPUP)) === false || each.closest(POPUP) === row);
    const late = lead && [...row.querySelectorAll('[role=switch],select,textarea,[class*=toggle],[class*=switch]')].slice(0, 20).some(each => (each.matches('select,textarea,[role=switch]') || toggleKind(each)) && each.compareDocumentPosition(lead) & Node.DOCUMENT_POSITION_FOLLOWING);
    return late ? null : lead;
  };
  const blocksOf = row => {
    let blocks = cache.blocks.get(row);
    if (blocks) return blocks;
    blocks = [];
    const visit = node => {
      if (blocks.length > 11) return;
      const parts = [...childrenOf(node)].filter(child => child.nodeType === 3 || (child.nodeType === 1 && !SKIP_TAGS.has(child.tagName) && !(child.matches(CONTROL_SELECTOR) && !child.matches('a[href]')) && child.checkVisibility({ visibilityProperty: true })));
      if (!parts.some(child => child.nodeType === 3 && child.nodeValue.trim())) return parts.forEach(child => child.nodeType === 1 && visit(child));
      const text = clean(parts.map(child => (child.nodeType === 3 ? child.nodeValue : gatherText(child, 80))).join(' '));
      if (text) blocks.push(clip(text, LIMITS.rowLabel));
    };
    visit(row);
    cache.blocks.set(row, blocks);
    return blocks;
  };
  const shortLabel = row => {
    const title = titleIn(row);
    const named = title && gatherText(title, LIMITS.rowLabel);
    if (named) return clip(named, LIMITS.rowLabel);
    const own = blocksOf(row);
    let columns = cache.columns.get(row.parentElement);
    if (!columns) {
      const rows = [...row.parentElement.children].filter(each => each.tagName === row.tagName && each.classList[0] === row.classList[0]).slice(0, 60).map(blocksOf);
      columns = Array.from({ length: 12 }, (_, at) => {
        const texts = rows.map(each => each[at]).filter(Boolean);
        return { share: new Set(texts).size / (texts.length || 1), texts };
      });
      cache.columns.set(row.parentElement, columns);
    }
    const telling = own.map((text, at) => ({ text, share: columns[at].share, only: columns[at].texts.filter(each => each === text).length < 2 })).filter(each => each.only && (each.text.match(/[\p{L}\p{N}]/gu) || []).length > 2);
    return (telling.find(each => each.share > 0.8) || telling.sort((one, other) => other.share - one.share)[0])?.text || rowLabel(row);
  };
  const rowLabel = row => {
    let label = cache.rowLabels.get(row);
    if (label === undefined) {
      const lead = titleIn(row);
      label = lead ? gatherText(lead, LIMITS.rowLabel) : '';
      if (!label) for (const link of [...row.querySelectorAll('a[href]')].slice(0, 6))
        if (/\S+\s+\S+/.test((label = gatherText(link, LIMITS.rowLabel)))) break;
        else label = '';
      if (label.length < 4) {
        const toggles = row.querySelectorAll('input[type=checkbox],input[type=radio],[role=checkbox],[role=radio]');
        label = (toggles.length > 1 && textBefore(row, toggles[0].closest('label') || toggles[0])) || gatherText(row, LIMITS.rowLabel);
      }
      label = clip(label, LIMITS.rowLabel);
      cache.rowLabels.set(row, label);
    }
    return label;
  };
  const GROUPS = 'fieldset,[role=radiogroup],[role=group]';
  const groupLabel = element => {
    const inner = element.closest(GROUPS);
    const size = inner?.querySelectorAll('input,select,textarea,[role=radio],[role=checkbox]').length;
    for (let group = inner; group; group = group.parentElement?.closest(GROUPS)) {
      if (group !== inner && group.querySelectorAll('input,select,textarea,[role=radio],[role=checkbox]').length !== size) return '';
      const legend = group.tagName === 'FIELDSET' && [...group.children].find(child => child.tagName === 'LEGEND');
      const label = textOfIds(group, 'aria-labelledby') || clean(group.getAttribute('aria-label')) || (legend ? gatherText(legend, LIMITS.rowLabel) : '');
      if (label) return clip(label, LIMITS.rowLabel);
    }
    return '';
  };
  const rowHolder = (element, ownName) => {
    for (let node = element, climbs = 0; node && climbs < 9 && !/^(BODY|MAIN|NAV|HTML)$/.test(node.tagName); node = composedParent(node), climbs++) {
      if ((node === element && !ROW_TAGS.has(node.tagName)) || !isRepeated(node)) continue;
      const label = rowLabel(node);
      if (label && label !== clip(ownName, LIMITS.rowLabel)) return node;
    }
    return null;
  };
  const stillIn = (element, row) => {
    for (let node = element, climbs = 0; node && climbs < 9 && !/^(BODY|MAIN|NAV|HTML)$/.test(node.tagName); node = composedParent(node), climbs++) if (isRepeated(node) && rowLabel(node) === row) return true;
    return false;
  };
  const rowContext = (element, ownName) => {
    if (element.type === 'radio' || element.type === 'checkbox' || explicitRole(element) === 'radio') {
      const label = groupLabel(element);
      if (label) return label;
    }
    const row = rowHolder(element, ownName);
    return row ? rowLabel(row) : '';
  };

  const headOf = parent => {
    let head = cache.heads.get(parent);
    if (head === undefined) {
      head = { text: '', element: null };
      const lead = parent.querySelector(':scope > legend, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > header') || [...parent.children].find(child => !SKIP_TAGS.has(child.tagName) && child.textContent.trim());
      const pressed = lead && !/^(H[1-6]|LEGEND)$/.test(lead.tagName) && !foldOf(lead) && (lead.matches(CONTROL_SELECTOR) || hasClickListener(lead) || (!!lead.querySelector(CONTROL_SELECTOR) && gatherText(lead, 200).length - [...lead.querySelectorAll(CONTROL_SELECTOR)].reduce((sum, each) => sum + gatherText(each, 200).length + 1, 0) < 2));
      if (lead && !pressed && !lead.matches('input,select,textarea') && !lead.querySelector('input,select,textarea') && !toggleKind(lead) && ![...lead.querySelectorAll('[class]')].slice(0, 12).some(toggleKind)) {
        const text = gatherText(lead, 70);
        if (text.length > 1 && text.length <= 60) head = { text: text.replace(/[\s(]*\d+\)?$/, ''), element: lead };
      }
      cache.heads.set(parent, head);
    }
    return head;
  };
  const sectionOf = (element, name) => {
    for (let node = element.parentElement, climbs = 0; node && climbs < 8; node = node.parentElement, climbs++) {
      if (/^(BODY|HTML)$/.test(node.tagName)) return '';
      let headings = cache.headings.get(node);
      if (!headings) cache.headings.set(node, (headings = [...node.children].filter(child => /^H[1-6]$/.test(child.tagName))));
      const nearest = headings.length > 1 && headings.filter(child => child.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
      const { text, element: lead } = nearest ? { text: gatherText(nearest, 60).replace(/[\s(]*\d+\)?$/, ''), element: nearest } : headOf(node);
      if (text && lead.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING && !lead.contains(element) && text !== name && text !== clip(name, 60)) return text;
    }
    return '';
  };

  const isTrue = (element, attribute) => element.getAttribute(attribute) === 'true';
  const isMasked = element => {
    if (element.type === 'password') store.everPassword.add(element);
    return store.everPassword.has(element) || /^(cc-number|cc-csc|one-time-code)$/.test(element.autocomplete || '') || !['none', '', undefined].includes(styleOf(element).webkitTextSecurity);
  };
  const errorOf = element => {
    const invalid = isTrue(element, 'aria-invalid') || (element.willValidate && element.matches(':user-invalid'));
    if (!invalid) return '';
    let message = textOfIds(element, 'aria-errormessage');
    if (!message) message = textOfIds(element, 'aria-describedby');
    if (!message && element.validationMessage) message = clean(element.validationMessage);
    if (!message) {
      const near = element.closest('label,fieldset,[class*=field],[class*=form]')?.querySelector('[role=alert],[class*=error],[class*=invalid]');
      if (near && near !== element && !near.contains(element)) message = gatherText(near, 100);
    }
    return ' invalid' + (message ? ': ' + quote(message, 120) : '');
  };
  const playerNote = element => {
    const own = element.getBoundingClientRect();
    let hidden = [];
    for (let node = element.parentElement, climbs = 0; node && climbs < 5 && !hidden.length; node = node.parentElement, climbs++) {
      const box = node.getBoundingClientRect();
      if (box.width > own.width * 1.4 || box.height > own.height * 1.6) break;
      hidden = [...node.querySelectorAll(CONTROL_SELECTOR)].filter(each => each !== element);
    }
    if (hidden.some(each => each.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) return '';
    const names = [...new Set(hidden.map(each => clip(nameOf(each, roleOf(each)), 24)).filter(Boolean))].slice(0, 14);
    return names.length ? ` (its buttons show while in use, name them directly: ${names.join(', ')})` : ' (hover it to show its buttons)';
  };
  const WRITTEN = { time: 'time, HH:MM', month: 'month, YYYY-MM', week: 'week, YYYY-Www', 'datetime-local': 'date and time, YYYY-MM-DDTHH:MM' };
  const choiceText = (value, empty) => (empty ? ' hint ' : ' = ') + quote(value, LIMITS.value);
  const stateOf = (element, role, name) => {
    let out = '';
    const tag = element.tagName;
    const drop = /^(clickable|button)$/.test(role) ? dropdownOf(element) : null;
    if (drop) {
      if (drop.value !== name || !drop.label) out += choiceText(drop.value, drop.empty);
      if (!drop.open && drop.choices.length) out += (drop.empty ? ' options: ' : ' other options: ') + drop.choices.slice(0, LIMITS.options).map(text => clip(text, 40).replace(/\|/g, '/')).join(' | ') + (drop.choices.length > LIMITS.options ? ` | +${drop.choices.length - LIMITS.options} more` : '');
    }
    if (role === 'select' && tag === 'SELECT') {
      const chosen = [...element.selectedOptions].map(option => clean(option.text)).join(', ');
      out += ' = ' + quote(chosen, LIMITS.value);
      const options = [...element.options].filter(option => !option.selected);
      const listed = options.slice(0, LIMITS.options).map(option => clip(clean(option.text), 40).replace(/\|/g, '/') + (option.disabled || option.parentElement.disabled ? ' (disabled)' : ''));
      if (listed.length) out += (element.value ? ' other options: ' : ' options: ') + listed.join(' | ') + (options.length > listed.length ? ` | +${options.length - listed.length} more` : '');
    } else if (TEXT_INPUT_ROLES.has(role) || role === 'slider') {
      const value = 'value' in element && tag !== 'BUTTON' ? String(element.value) : element.isContentEditable ? element.innerText : (role === 'combobox' && element.querySelector('input:not([type=hidden])')?.value) || element.getAttribute('aria-valuetext') || element.getAttribute('aria-valuenow') || '';
      const long = tag === 'TEXTAREA' || element.isContentEditable;
      const chosen = !value.trim() && role === 'combobox' && tag !== 'INPUT' ? valueShown(element, popupBy(element)) : '';
      if (chosen && chosen !== name && chosen.length <= 120) out += choiceText(chosen, element.hasAttribute('data-placeholder') || NOTHING_CHOSEN.test(chosen));
      if (value.trim()) out += isMasked(element) ? ` = (hidden, ${value.length} characters)` : ' = ' + quote(value, long ? LIMITS.longValue : LIMITS.value);
      const low = element.getAttribute('min') ?? element.getAttribute('aria-valuemin');
      const high = element.getAttribute('max') ?? element.getAttribute('aria-valuemax');
      if (low !== null && high !== null && low !== '' && high !== '') out += ` (${clean(low)} to ${clean(high)})`;
      if (tag === 'INPUT' && ['email', 'tel', 'url', 'password'].includes(element.type) && !name.toLowerCase().includes(element.type)) out += ` (${element.type})`;
      if (tag === 'INPUT' && Object.hasOwn(WRITTEN, element.type)) out += ` (${value ? element.type : WRITTEN[element.type]})`;
      if (name && element.placeholder && tag !== 'BUTTON' && !value && clean(element.placeholder) !== name) out += ' hint ' + quote(element.placeholder, 50);
    } else if (role === 'file' && element.files?.length) out += ' = ' + quote([...element.files].map(file => file.name).join(', '), LIMITS.value);
    else if (role === 'video' || role === 'audio') {
      const clock = seconds => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : 'live');
      out += (element.ended ? ' ended' : element.paused ? ' paused' : ' playing') + (element.readyState ? ` at ${clock(element.currentTime)} of ${clock(element.duration)}` : '') + (element.muted ? ' muted' : '') + (element.controls ? '' : playerNote(element));
    }
    if (TOGGLE_ROLES.has(role)) {
      if (element.indeterminate || element.getAttribute('aria-checked') === 'mixed') out += ' partly checked';
      else if (role === 'switch') out += isOn(element) ? ' on' : ' off';
      else if (role !== 'option' && isOn(element)) out += ' checked';
    } else if (!drop && (role === 'clickable' || role === 'button' || role === 'link') && !element.hasAttribute('aria-selected') && !element.hasAttribute('aria-current') && PICKED_CLASS.test(element.getAttribute('class') || '')) out += ' active';
    const order = element.closest('[aria-sort]')?.getAttribute('aria-sort');
    if (order && order !== 'none' && (role === 'clickable' || role === 'button' || role === 'columnheader' || role === 'cell') && !/filter|menu|resize/i.test(name || '')) out += ` sorted ${order}`;
    if (isTrue(element, 'aria-pressed')) out += ' pressed';
    if (isTrue(element, 'aria-selected')) out += ' selected';
    const current = element.getAttribute('aria-current');
    if (current && current !== 'false') out += ' current';
    if (tag === 'SUMMARY') out += element.parentElement.open ? ' expanded' : ' collapsed';
    else if (element.hasAttribute('aria-expanded')) out += isTrue(element, 'aria-expanded') ? ' expanded' : ' collapsed';
    else if (drop) out += drop.open ? ' expanded' : '';
    else if (/^(clickable|button)$/.test(role) && foldOf(element)) out += foldOf(element).open ? ' expanded' : ' collapsed';
    else if (element.hasAttribute('aria-haspopup') && element.getAttribute('aria-haspopup') !== 'false') out += ' opens ' + (clean(element.getAttribute('aria-haspopup')).replace('true', 'menu').slice(0, 10) || 'menu');
    if (/^(button|clickable|link)$/.test(role) && keptAs(element)) out += ` marked "${keptAs(element)}"`;
    if (element.matches(':disabled') || element.closest('[aria-disabled=true]') || drawnOff(element)) out += ' disabled';
    if ((element.readOnly || element.getAttribute('aria-readonly') === 'true') && TEXT_INPUT_ROLES.has(role)) out += ' readonly';
    if ((element.required || isTrue(element, 'aria-required')) && !element.value) out += ' required';
    if (element.draggable && tag !== 'A' && tag !== 'IMG') out += ' draggable';
    if (TEXT_INPUT_ROLES.has(role) || TOGGLE_ROLES.has(role) || role === 'select') out += errorOf(element);
    if (isFocused(element)) out += ' focused';
    return out;
  };
  const isFocused = element => element.matches(':focus') && element.getRootNode().activeElement === element && !element.contains(element.querySelector(':focus'));

  const MAP_BOX = /(^|\s)(leaflet-container|mapboxgl-map|maplibregl-map|ol-viewport|gm-style)(\s|$)/;
  const isBoard = element => {
    if (element.tagName.toUpperCase() !== 'SVG' || element.parentElement?.closest('svg')) return false;
    const box = element.getBoundingClientRect();
    if (box.width < 200 || box.height < 200) return false;
    const broad = box.width >= 300 && box.width * box.height >= innerWidth * innerHeight * 0.15;
    for (let node = element, climbs = 0; node && node !== document.body && climbs < 5; node = composedParent(node), climbs++) {
      const outer = node.getBoundingClientRect();
      if (outer.width * outer.height > box.width * box.height * 1.4) return false;
      const known = store.listeners.get(node);
      if (known?.press || node.hasAttribute('onmousedown') || node.hasAttribute('onpointerdown') || (broad && known?.click)) return true;
    }
    return false;
  };
  const isRoving = element => {
    if (element.getAttribute('tabindex') !== '-1' || !clean(element.getAttribute('aria-label')) || element.querySelector(CONTROL_SELECTOR) || areaOf(boxOf(element)) > 40000) return false;
    const peers = [...(element.parentElement?.children || [])].filter(peer => peer.tagName === element.tagName && peer.getAttribute('tabindex') !== null && peer.hasAttribute('aria-label'));
    return peers.length > 2 || /(^|[-_ ])(item|option|cell)([-_ ]|$)/.test(element.getAttribute('class') || '');
  };
  const isSplitter = element => {
    if (/^(HTML|BODY)$/.test(element.tagName) || element.closest('th,[role=columnheader]')) return false;
    if (explicitRole(element) === 'separator') return element.tabIndex >= 0 || element.hasAttribute('aria-valuenow') || !!store.listeners.get(element)?.press;
    if (!/^((col|row|ew|ns|nesw|nwse|[nesw]{1,2})-resize)$/.test(styleOf(element).cursor) || (element.parentElement && styleOf(element.parentElement).cursor === styleOf(element).cursor)) return false;
    return !!store.listeners.get(element)?.press || element.hasAttribute('onmousedown') || element.hasAttribute('onpointerdown');
  };
  const delegates = element => {
    const known = store.listeners.get(element);
    return !!(known?.click && known.press && known.key && known.menu);
  };
  const hasMenu = element => !/^(HTML|BODY)$/.test(element.tagName) && (!!store.listeners.get(element)?.menu || element.hasAttribute('oncontextmenu')) && !delegates(element) && element.querySelectorAll(CONTROL_SELECTOR).length < 13;
  const hasClickListener = element => {
    if (store.listeners.get(element)?.click && !delegates(element)) return true;
    if (store.listeners.get(element)?.press && swatchName(element)) return true;
    for (const attribute of CLICK_ATTRIBUTES) if (element.hasAttribute(attribute)) return true;
    const action = element.getAttribute('jsaction');
    return !!action && /(^|;)\s*(click\s*:|[^:;]+$)/.test(action);
  };
  const markListeners = (kind, elements) => {
    for (const element of elements) {
      if (element?.nodeType !== 1) continue;
      const known = store.listeners.get(element) || {};
      known[kind] = true;
      store.listeners.set(element, known);
      if (kind === 'click') store.marked.add(new WeakRef(element));
    }
    return store.marked.size;
  };
  const collectHandlerAncestors = () => {
    const holders = new Map();
    for (const reference of store.marked) {
      const element = reference.deref();
      if (!element?.isConnected) {
        store.marked.delete(reference);
        continue;
      }
      for (let node = composedParent(element), depth = 0; node && depth < 12; node = composedParent(node), depth++) {
        const list = holders.get(node);
        if (list) list.push(element);
        else holders.set(node, [element]);
      }
    }
    return holders;
  };

  const readableText = (node, visible) => {
    const raw = node.nodeValue;
    if (raw.length <= 400) return raw;
    const box = textBox(node);
    if (box.top >= visible.top - 2 && box.bottom <= visible.bottom + 2) return raw.slice(0, LIMITS.text) + (raw.length > LIMITS.text ? '…' : '');
    const probe = node.ownerDocument.createRange();
    const offset = offsetOf(node.ownerDocument);
    const edge = test => {
      let low = 0;
      let high = raw.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        probe.setStart(node, middle);
        probe.setEnd(node, middle + 1);
        if (test(place(probe.getBoundingClientRect(), offset))) high = middle;
        else low = middle + 1;
      }
      return low;
    };
    const start = box.top < visible.top ? edge(letter => letter.bottom > visible.top) : 0;
    const end = box.bottom > visible.bottom ? edge(letter => letter.top > visible.bottom) : raw.length;
    const shown = raw.slice(start, Math.min(end, start + LIMITS.text));
    return (start ? '…' : '') + shown + (start + shown.length < raw.length ? '…' : '');
  };

  const scrollInfo = (element, style, box) => {
    const vertical = /auto|scroll|overlay/.test(style.overflowY) && element.scrollHeight - element.clientHeight > 8;
    const horizontal = /auto|scroll|overlay/.test(style.overflowX) && element.scrollWidth - element.clientWidth > 8;
    if ((!vertical && !horizontal) || heightOf(box) < 40 || widthOf(box) < 40) return null;
    return { vertical, horizontal };
  };
  const rowsIn = element => {
    let best = null;
    const visit = (node, depth) => {
      const groups = new Map();
      for (const child of node.children) {
        const kind = child.tagName + '.' + (child.classList[0] || '') + '.' + explicitRole(child);
        if (!groups.has(kind)) groups.set(kind, []);
        groups.get(kind).push(child);
      }
      for (const list of groups.values()) if (list.length >= 3 && (!best || list.length > best.length)) best = list;
      if (!best && depth < 5) for (const child of [...node.children].slice(0, 6)) visit(child, depth + 1);
    };
    visit(element, 0);
    return best;
  };
  const describeScroll = (element, info) => {
    const parts = [];
    if (info.vertical) {
      const upside = element.scrollTop < 0 || (/column-reverse/.test(styleOf(element).flexDirection) && /flex/.test(styleOf(element).display));
      const above = upside ? element.scrollHeight - element.clientHeight + element.scrollTop : element.scrollTop;
      const below = upside ? -element.scrollTop : element.scrollHeight - element.clientHeight - element.scrollTop;
      const found = rowsIn(element);
      const rows = found?.slice(0, 12).some(row => row.getBoundingClientRect().height > 4) ? found : null;
      const counted = element.closest('[aria-rowcount]') || element.querySelector('[aria-rowcount]');
      const total = Number(counted?.getAttribute('aria-rowcount')) || Number(rows?.[0].getAttribute('aria-setsize')) || 0;
      if (rows) {
        const heights = rows.slice(0, 12).map(row => row.getBoundingClientRect()).filter(row => row.height > 4);
        const height = heights.reduce((sum, row) => sum + row.height, 0) / (heights.length || 1);
        if (!height) return element.scrollTop > 8 ? 'scrolled' : 'more below';
        const perLine = Math.max(1, heights.filter(row => Math.abs(row.top - heights[0].top) < 4).length);
        const noun = perLine > 1 ? 'items' : 'rows';
        const estimate = pixels => Math.round(pixels / height) * perLine;
        const virtual = total > rows.length + 1 || element.scrollHeight > rows.length * height / perLine * 1.6 + 200;
        if (above > 8) parts.push(`~${estimate(above)} ${noun} above`);
        parts.push(below > 8 ? `~${total > 0 ? Math.max(1, total - estimate(above + element.clientHeight)) : Math.max(1, estimate(below))} more ${noun} below` : 'at the end');
        if (virtual) parts.push('rows load as you scroll');
      } else {
        const pages = pixels => (pixels / element.clientHeight).toFixed(1);
        if (above > 8) parts.push(`${pages(above)} screens above`);
        parts.push(below > 8 ? `${pages(below)} more screens below` : 'at the end');
      }
    }
    if (info.horizontal) {
      const right = element.scrollWidth - element.clientWidth - Math.abs(element.scrollLeft);
      parts.push(right > 8 ? 'scrolls right' : 'at the right end');
    }
    return parts.join(', ');
  };

  class Lines {
    constructor() {
      this.lines = [];
      this.line = null;
    }
    start(depth, extra = {}) {
      this.line = { depth, parts: [], ...extra };
      this.lines.push(this.line);
      return this.line;
    }
    break() {
      this.line = null;
    }
    add(part, box, depth, block, row) {
      const line = this.line;
      let join = false;
      if (line && !line.closed && line.depth === depth) {
        if (row && line.row === row) join = true;
        else if (line.block === block && !line.row) join = true;
        else if (!row && !line.row && line.length < LIMITS.lineChars) {
          const overlap = Math.min(line.box.bottom, box.bottom) - Math.max(line.box.top, box.top);
          join = overlap > 0.5 * Math.min(heightOf(line.box), heightOf(box)) && box.left >= line.box.right - 6 && Math.max(heightOf(box), heightOf(line.box)) < 90;
          if (join) part.apart = true;
        }
      }
      if (!join) this.start(depth, { block, row, box, length: 0 });
      const target = this.line;
      target.parts.push(part);
      target.length += (part.text?.length || 0) + (part.entry ? 30 : 0);
      target.block = block;
      target.box = join && part.apart ? union(target.box, box) : { ...union(target.box, box), right: box.right };
    }
  }

  const LOOSE_LINK = 'a:not([href]),[data-action]';
  const looksLinked = element => {
    if (!element.matches(LOOSE_LINK) || !element.parentElement || !element.checkVisibility() || element.querySelector(CONTROL_SELECTOR)) return false;
    const own = getComputedStyle(element);
    const around = getComputedStyle(element.parentElement);
    return own.cursor === 'pointer' && !!gatherText(element, 20) && (element.hasAttribute('data-action') || own.color !== around.color || own.textDecorationLine !== around.textDecorationLine);
  };
  const scan = (options = {}) => {
    frameOffsets = new Map();
    cache = newCache();
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const tall = document.scrollingElement ? document.scrollingElement.scrollHeight : 0;
    const view = !options.clip && !options.whole && tall > innerHeight && tall <= innerHeight * 2.3 ? { left: 0, right: innerWidth, top: -scrollY, bottom: tall - scrollY } : options.whole ? { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 } : options.clip ? intersect(viewport, options.clip) : viewport;
    const lines = new Lines();
    const entries = [];
    const texts = [];
    const frames = [];
    const layers = [];
    const sections = { above: [], below: [] };
    const hidden = { above: 0, below: 0, aside: 0 };
    const visited = new WeakSet();
    const pruned = [];
    const emitted = new Set();
    const inset = new Set();
    const handlers = collectHandlerAncestors();

    const countHidden = (element, box) => {
      const side = box.bottom <= view.top ? 'above' : box.top >= view.bottom ? 'below' : 'aside';
      hidden[side] += (element.matches(CONTROL_SELECTOR) ? 1 : 0) + element.querySelectorAll(CONTROL_SELECTOR).length;
      if (side === 'aside') return;
      const heads = element.matches('h1,h2,h3') ? [element] : element.querySelectorAll('h1,h2,h3');
      for (const head of heads) if (sections[side].length < 40 && head.checkVisibility()) sections[side].push(head);
    };

    const pointersInside = (element, limit) => {
      if (styleOf(element).cursor === 'pointer') return false;
      const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_ELEMENT);
      for (let count = 0; count < 60 && walker.nextNode(); count++) {
        const inner = walker.currentNode;
        if (styleOf(inner).cursor !== 'pointer') continue;
        const area = areaOf(boxOf(inner));
        if (area > 0 && area < limit) return true;
      }
      return false;
    };
    const smallerTargetsInside = (element, box) => {
      const limit = areaOf(box) * 0.7;
      for (const inner of (handlers.get(element) || []).slice(0, 20)) if (areaOf(boxOf(inner)) < limit && areaOf(boxOf(inner)) > 0) return true;
      const strong = element.querySelector(CONTROL_SELECTOR);
      if (strong?.checkVisibility()) return true;
      return [...element.querySelectorAll(LOOSE_LINK)].slice(0, 20).some(inner => looksLinked(inner) && areaOf(boxOf(inner)) < limit);
    };

    const listenerHoldsMore = element => element.querySelectorAll(CONTROL_SELECTOR).length !== 1 || gatherText(element, 20).length > 2;

    const classify = (element, role, style, box, state) => {
      if (CONTROL_ROLES.has(role) && TEXT_INPUT_ROLES.has(role) && element.closest('.CodeMirror,.monaco-editor,.ace_editor')) return null;
      if (CONTROL_ROLES.has(role)) return { role };
      if (/^(HTML|BODY)$/.test(element.tagName) || role === 'iframe') return null;
      if (CODE_EDITOR.test(element.getAttribute('class') || '')) return { role: 'code editor', container: true };
      if (state.pointer && element.matches(LOOSE_LINK) && looksLinked(element) && !smallerTargetsInside(element, box)) return { role: element.tagName === 'A' ? 'link' : 'clickable', loose: true };
      if (inCode(element) && !(element.tabIndex >= 0 && gatherText(element, 20))) return null;
      const pointer = style.cursor === 'pointer' && !state.pointer;
      if (drawnOff(element)) return { role: toggleKind(element) };
      if (isSplitter(element)) return { role: 'resize handle' };
      if (MAP_BOX.test(element.getAttribute('class') || '')) return { role: 'map', container: true };
      if (isBoard(element)) return { role: 'drawing', container: true };
      if (hasMenu(element) && !CONTROL_ROLES.has(role) && areaOf(box) > 400 && areaOf(intersect(box, viewport)) < 0.6 * areaOf(viewport) && !(handlers.get(element) || []).length) return { role: 'right-click area', container: true };
      const listener = hasClickListener(element) || (store.listeners.get(element)?.press && /pointer|grab|move/.test(style.cursor));
      const stateful = element.hasAttribute('aria-expanded') || element.hasAttribute('aria-pressed') || element.hasAttribute('aria-haspopup');
      const cell = role === 'gridcell' || role === 'columnheader';
      const presses = listener || store.listeners.get(element)?.press;
      if ((role === 'gridcell' || role === 'rowheader') && (pointer || presses) && !element.querySelector(CONTROL_SELECTOR)) return gatherText(element, 40) || clean(element.getAttribute('aria-label')) || swatchName(element) ? { role: 'cell' } : null;
      const focusable = element.tabIndex >= 0 && element.hasAttribute('tabindex') && !cell && (stateful || store.listeners.get(element)?.key);
      const grab = /grab|move/.test(style.cursor);
      if (state.items?.includes(element) && !element.querySelector(CONTROL_SELECTOR)) return { role: 'clickable' };
      if (isRoving(element)) return { role: 'clickable' };
      if (!pointer && !listener && !stateful && !focusable && !grab && !(role === 'columnheader' && presses)) return null;
      if (element.tagName === 'LABEL' && element.control) return null;
      if (!hasClickListener(element) && !gatherText(element, 20) && element.closest('label')?.control) return null;
      const visible = intersect(box, view);
      if (!pointer && areaOf(visible) > 0.4 * areaOf(viewport)) return null;
      if (/grab|move/.test(style.cursor) && !pointer && !/grab|move/.test(element.parentElement ? styleOf(element.parentElement).cursor : '')) {
        if (areaOf(box) < 4000 && gatherText(element, 20).length < 2) return { role: 'drag handle' };
        if (areaOf(box) < 90000) return { role: 'draggable', container: smallerTargetsInside(element, box) };
      }
      const toggle = toggleKind(element);
      if (toggle) return { role: toggle };
      const tick = tickInside(element);
      if (tick) return { role: toggleKind(tick) };
      if (listener && !stateful && !grab) {
        const items = itemsOf(element);
        if (items.length) return { items };
        if (pointersInside(element, areaOf(box) * 0.7)) return null;
      }
      const inner = smallerTargetsInside(element, box);
      if (inner && !listenerHoldsMore(element)) return null;
      if (inner) return pointer || (listener && ROW_ROLES.has(explicitRole(element))) ? { role: 'clickable', container: true } : null;
      if (!pointer && style.cursor !== 'pointer' && !stateful && !gatherText(element, 20) && !/^(img|svg|i)$/i.test(element.tagName) && !element.querySelector('svg,img,i') && (areaOf(box) > 40000 || !hintOf(element))) return null;
      return { role: 'clickable', weak: !pointer };
    };

    const isCard = element => !/^TR$/.test(element.tagName) && roleOf(element) !== 'row' && !element.querySelector('table,ul,ol,textarea,select,input:not([type=checkbox],[type=radio],[type=hidden])') && gatherText(element, 400).length < 300 && element.querySelectorAll(CONTROL_SELECTOR).length < 9;
    const emitEntry = (element, role, box, visible, state, extra = {}) => {
      const entry = { element, role, box, visible, offset: state.offset, ghost: state.ghost, ...extra };
      entries.push(entry);
      emitted.add(element);
      lines.add({ entry }, visible, state.depth, state.card || state.block, state.row);
      return entry;
    };

    const walkChildren = (element, state) => {
      for (const child of childrenOf(element)) walk(child, state);
    };

    const walkFrame = (element, box, visible, state) => {
      const doc = sameOriginDocument(element);
      const title = clean(element.title || element.getAttribute('aria-label') || element.name || '').replace(/^_?blank$/, '');
      const label = 'iframe' + (title && title.length < 80 ? ' ' + quote(title, 60) : '');
      if (widthOf(visible) < 30 || heightOf(visible) < 16) return;
      if (AD_FRAME.test(element.src + ' ' + element.id + ' ' + element.name)) {
        lines.break();
        lines.add({ text: 'iframe (advert, not read)' }, visible, state.depth, element, null);
        lines.break();
        return;
      }
      lines.break();
      const line = lines.start(state.depth, { box: visible, block: element, structure: true, closed: true, length: 0 });
      line.parts.push({ text: label });
      if (doc?.body) {
        observe(doc);
        const offset = offsetOf(doc);
        const inside = { ...state, depth: state.depth + 1, clip: visible, clipAbsolute: visible, clipFixed: visible, block: doc.body, row: null, pointer: false, offset };
        walk(doc.body, inside);
        lines.break();
        if (lines.lines.at(-1) === line) lines.lines.pop();
        return;
      }
      line.frame = frames.length;
      const style = styleOf(element);
      const k = element.offsetWidth ? widthOf(box) / element.offsetWidth : 1;
      const origin = { x: box.left + (element.clientLeft + parseFloat(style.paddingLeft)) * k, y: box.top + (element.clientTop + parseFloat(style.paddingTop)) * k };
      frames.push({ element, origin, clip: { left: (visible.left - origin.x) / k, top: (visible.top - origin.y) / k, right: (visible.right - origin.x) / k, bottom: (visible.bottom - origin.y) / k } });
      lines.break();
    };

    const walkText = (node, state) => {
      if (state.inside || state.silent || state.ghost || state.unseen) return;
      if (!node.nodeValue.trim()) {
        const last = lines.line?.parts.at(-1);
        if (last && lines.line.block === state.block) last.after = true;
        return;
      }
      const box = textBox(node);
      const visible = intersect(box, state.clip);
      if (!isSeen(visible)) return;
      const raw = readableText(node, state.clip);
      const text = clean(raw);
      if (!text || (text.length === 1 && /[|·•,\-–—/:]/.test(text) && !node.parentElement?.closest(CODE_BOX))) return;
      const holder = node.parentElement;
      if (holder?.parentElement && isGlyph(holder) && gatherText(holder.parentElement, 20)) return;
      const tip = holder?.childNodes.length === 1 && tipOf(holder, text);
      const part = { text: tip ? `${text} (${tip})` : text, before: /^\s/.test(raw), after: /\s$/.test(raw), node, visible };
      texts.push(part);
      if (state.card && lines.line?.block === state.card && lines.line.within !== state.block) part.apart = true;
      lines.add(part, visible, state.depth, state.card || state.block, state.row);
      if (state.card) lines.line.within = state.block;
    };

    const walk = (node, state) => {
      if (!node) return;
      if (node.nodeType === 3) return walkText(node, state);
      if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName)) return;
      const element = node;
      const tag = element.tagName.toUpperCase();
      visited.add(element);
      if (/(^|\s)(margin|ace_gutter|cm-gutters|CodeMirror-gutters|CodeMirror-gutter-wrapper|minimap)(\s|$)/.test(element.getAttribute('class') || '') && element.closest(CODE_BOX)) return;
      if (tag === 'BR') {
        if (!state.row && lines.line?.block === state.block) lines.break();
        return;
      }
      const style = styleOf(element);
      const display = style.display;
      if (display === 'none') return;
      const box = display === 'contents' ? null : place(element.getBoundingClientRect(), state.offset);
      const shell = tag === 'INPUT' && !state.inside && !emitted.has(element) && shellOf(element);
      if (shell) {
        const shellBox = boxOf(shell);
        const seen = intersect(shellBox, state.clip);
        if (isSeen(seen)) emitEntry(element, roleOf(element), shellBox, seen, state, { target: shell });
        return;
      }
      const position = style.position;
      const baseClip = position === 'fixed' ? state.clipFixed : position === 'absolute' ? state.clipAbsolute : state.clip;
      const visible = box ? intersect(box, baseClip) : baseClip;
      const inView = !box || isSeen(visible);
      if (style.contentVisibility === 'hidden') return;
      if (box && !inView && !isEmpty(box) && tag !== 'BODY' && tag !== 'HTML') {
        const outside = box.bottom <= view.top || box.top >= view.bottom || box.right <= view.left || box.left >= view.right;
        const overflows = style.contentVisibility !== 'auto' && (element.scrollHeight > element.offsetHeight + 4 || element.scrollWidth > element.offsetWidth + 4) && style.overflowX === 'visible';
        if (!overflows) {
          if (outside && style.visibility === 'visible') countHidden(element, box);
          pruned.push(element);
          return;
        }
      }

      const shown = style.visibility === 'visible';
      if (box && inView && shown && (position === 'fixed' || position === 'absolute' || position === 'sticky' || (position === 'relative' && style.zIndex !== 'auto'))) layers.push({ element, visible });
      const opacity = state.opacity * Number(style.opacity);
      const role = roleOf(element);
      if (state.inside && holdsOwnItems(element, state.inside.role)) state = { ...state, inside: null, pointer: false };
      const next = { ...state, opacity, ghost: opacity < 0.05, unseen: !shown, clip: baseClip };
      if (inset.has(element) || (element.parentElement?.tagName === 'DETAILS' && tag !== 'SUMMARY')) next.depth++;
      if (box && (style.overflowX !== 'visible' || style.overflowY !== 'visible') && tag !== 'BODY' && tag !== 'HTML') {
        const sideways = style.overflowX !== 'visible';
        const upright = style.overflowY !== 'visible';
        next.clip = intersect(baseClip, { left: sideways ? box.left : -1e6, right: sideways ? box.right : 1e6, top: upright ? box.top : -1e6, bottom: upright ? box.bottom : 1e6 });
      }
      const roomy = box && tag !== 'BODY' && tag !== 'HTML' && !options.clip && /auto|scroll|overlay/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 8 && element.scrollHeight <= element.clientHeight * 2.6 && element.clientHeight > 160;
      if (roomy) {
        next.clip = { left: next.clip.left, right: next.clip.right, top: box.top - element.scrollTop, bottom: box.top - element.scrollTop + element.scrollHeight };
        next.clipFixed = state.clipFixed;
      }
      if (style.clipPath !== 'none' && /inset\((50|100)%/.test(style.clipPath)) {
        const holder = element.parentElement;
        const drawn = tag === 'INPUT' && element.type === 'range' && holder && intersect(reachBox(holder), state.clip);
        if (drawn && shown && isSeen(drawn) && !emitted.has(element)) emitEntry(element, role, reachBox(holder), drawn, state, { target: holder });
        return;
      }
      if (position !== 'static' || style.transform !== 'none') next.clipAbsolute = next.clip;
      if (style.transform !== 'none' || style.filter !== 'none') next.clipFixed = next.clip;
      if (style.cursor !== 'pointer') next.pointer = false;
      if (!/^inline|contents/.test(display) || display === 'inline-flex' || display === 'inline-grid') next.block = element;
      else if (display === 'inline-block' && !state.row) next.block = state.block;

      if (tag === 'LABEL' && element.control && !state.inside) {
        const control = element.control;
        const controlRole = roleOf(control);
        const controlStyle = styleOf(control);
        const controlBox = boxOf(control);
        const unseen = controlStyle.display === 'none' || controlStyle.visibility !== 'visible' || !isSeen(intersect(controlBox, state.clip)) || widthOf(controlBox) < 4;
        if (unseen && inView && shown && !state.ghost && ['checkbox', 'radio', 'file'].includes(controlRole) && !emitted.has(control)) {
          emitEntry(control, controlRole, box || visible, visible, next, { target: element });
          next.silent = true;
        } else if (!unseen) next.silent = true;
        if (style.cursor === 'pointer') next.pointer = true;
        walkChildren(element, next);
        return;
      }
      if (tag === 'IFRAME' || tag === 'FRAME') {
        if (inView && shown && opacity >= 0.05 && box) walkFrame(element, box, visible, next);
        return;
      }

      if (state.row && (tag === 'TD' || tag === 'TH' || /^(cell|gridcell|columnheader|rowheader)$/.test(role))) {
        const line = lines.line;
        if (line?.row === state.row && line.parts.length && !line.parts.at(-1).bar && !(line.parts.length === 1 && line.parts[0].entry?.element === state.row)) line.parts.push({ text: '|', bar: true, before: true, after: true });
      }

      let found = null;
      if (shown && !emitted.has(element)) {
        const reach = (CONTROL_ROLES.has(role) && box && isEmpty(box)) || !box ? reachBox(element) : box;
        const reachVisible = reach === box ? visible : intersect(reach, next.clip);
        if (isSeen(reachVisible)) {
          found = classify(element, role, style, reach, state);
          if (found?.items) {
            next.items = found.items;
            found = null;
          }
          if (found && state.inside) {
            const strong = CONTROL_ROLES.has(role) && !(state.inside.role === role && role !== 'button');
            const own = hasClickListener(element) && state.inside.role === 'clickable' && areaOf(reach) < 0.7 * areaOf(state.inside.box);
            const grip = found.role === 'drag handle' && /^(cell|clickable)$/.test(state.inside.role);
            const twin = found.role !== 'checkbox' && found.role !== 'radio' && CONTROL_ROLES.has(state.inside.role) && areaOf(reach) > 0.6 * areaOf(state.inside.box) && (state.inside.role === 'link' || state.inside.role === 'button');
            if ((!strong && !own && !grip && !(found.loose && state.inside.role === 'clickable' && areaOf(reach) < 0.7 * areaOf(state.inside.box))) || twin) found = null;
          }
          if (found && role === 'canvas' && (widthOf(reach) < 40 || heightOf(reach) < 40)) found = null;
          if (found) {
            const name = found.container ? '' : found.role === 'canvas' ? clean(element.getAttribute('aria-label')) : nameOf(element, found.role);
            const lengthy = found.role === 'clickable' && gatherLong(element);
            const card = found.container && found.role === 'clickable' && !state.row && !next.inside && isCard(element);
            if (card) {
              lines.break();
              next.card = element;
            }
            const entry = emitEntry(element, found.role, reach, reachVisible, next, { name, weak: found.weak, container: found.container || lengthy });
            const fold = /^(clickable|button)$/.test(found.role) && foldOf(element);
            if (fold?.open) inset.add(fold.panel);
            if (entry.container) entry.name = '';
            else next.inside = entry;
            next.pointer = true;
          }
        }
      }
      if (style.cursor === 'pointer' && !found) next.pointer = true;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'CANVAS' || tag === 'VIDEO' || tag === 'AUDIO') return;
      if (found?.role === 'textbox') return;

      if (tag === 'SVG') {
        if (state.inside || !shown) return;
        const label = clean(element.getAttribute('aria-label')) || [...element.children].find(child => child.tagName === 'title')?.textContent;
        if (inView && label && widthOf(visible) >= 24 && !found) lines.add({ text: 'img ' + quote(label, 80) }, visible, next.depth, next.block, next.row);
        if (element.querySelector('text,a,[role],foreignObject') || handlers.has(element)) walkChildren(element, next);
        return;
      }
      if (tag === 'IMG' || role === 'img') {
        if (!state.inside && !next.inside && !state.silent && shown && inView && opacity >= 0.05) {
          const alt = clean(element.getAttribute('alt') || element.getAttribute('aria-label') || '');
          if (alt && widthOf(visible) >= 20) lines.add({ text: 'img ' + quote(alt, 100) }, visible, next.depth, next.block, next.row);
          if (tag === 'IMG' && element.useMap) for (const area of element.ownerDocument.querySelectorAll(`map[name="${CSS.escape(element.useMap.slice(1))}"] area[href]`)) {
            const spot = place(areaBox(area), next.offset);
            const inside = intersect(spot, next.clip);
            if (isSeen(inside)) emitEntry(area, 'link', spot, inside, next, { name: nameOf(area, 'link') });
          }
          if (!alt && tag === 'IMG' && !element.useMap && widthOf(visible) > 260 && heightOf(visible) > 140) lines.add({ text: 'img (no description)' }, visible, next.depth, next.block, next.row);
        }
        if (tag === 'IMG') return;
      }

      let structure = null;
      if (role === 'heading' && inView && shown && !next.inside && !state.row && !next.card) {
        const level = Number(element.getAttribute('aria-level')) || Number(tag[1]) || 2;
        lines.break();
        lines.add({ text: '#'.repeat(Math.min(6, level)), marker: true, after: true }, visible, next.depth, element, null);
        next.block = element;
        const line = lines.line;
        next.heading = true;
        walkChildren(element, { ...next, row: null });
        if (line.parts.length === 1) lines.lines.splice(lines.lines.indexOf(line), 1);
        else line.closed = true;
        lines.break();
        return;
      }
      if (box && inView && shown && !next.inside) {
        const label = clean(element.getAttribute('aria-label') || textOfIds(element, 'aria-labelledby'));
        const scroller = tag !== 'BODY' && tag !== 'HTML' ? scrollInfo(element, style, visible) : null;
        const wide = scroller && !scroller.vertical && heightOf(box) < 60;
        const landmark = LANDMARK_ROLES.has(role) && (label || !LABELLED_ONLY.has(role)) && !(role === 'table' && !label && isLayoutTable(element));
        const outer = lines.lines.at(-1);
        const repeated = landmark && !label && !scroller && outer?.structure && outer.depth === next.depth - 1 && outer.parts[0].text === (LANDMARK_LABEL[role] || role);
        if ((landmark && !repeated) || (scroller && !wide)) {
          lines.break();
          structure = lines.start(next.depth, { box: visible, structure: true, closed: true, block: element, length: 0 });
          let text = landmark ? LANDMARK_LABEL[role] || role : 'scroll area';
          if (label) text += ' ' + quote(label, 60);
          if (role === 'table' || role === 'grid' || role === 'treegrid') text += describeTable(element);
          if (scroller) {
            const entry = { element, role: 'scroll', box, visible, offset: state.offset, name: label || (landmark ? text : 'scroll area'), plain: true };
            entries.push(entry);
            structure.parts.push({ entry, scroll: roomy ? 'all of it is shown here' : describeScroll(element, scroller), text });
          } else structure.parts.push({ text });
          next.depth++;
          next.row = null;
          lines.line = null;
        }
      }
      const isRow = tag === 'TR' || role === 'row';
      if (isRow && box && inView && heightOf(box) < 160 && !element.querySelector('table')) {
        const own = lines.line?.parts.length === 1 && lines.line.parts[0].entry;
        if (own?.element === element && own.container) lines.line.row = element;
        else lines.break();
        next.row = element;
        next.block = element;
      }
      walkChildren(element, next);
      if (isRow && next.row === element) lines.break();
      if (structure) {
        lines.break();
        if (lines.lines.at(-1) === structure && !structure.parts[0].scroll) lines.lines.pop();
      }
    };

    const gatherLong = element => element.textContent.length > LIMITS.name && gatherText(element, LIMITS.name + 40).length > LIMITS.name + 20;

    const modal = options.behind ? null : openModal(viewport);
    const root = modal || document.body || document.documentElement;
    const start = { depth: 0, clip: view, clipAbsolute: view, clipFixed: view, opacity: 1, ghost: false, pointer: false, inside: null, silent: false, block: root, row: null, offset: { x: 0, y: 0 } };
    walk(root, start);
    for (const element of modal ? companionsOf(modal) : []) {
      if (visited.has(element)) continue;
      lines.break();
      walk(element, start);
    }
    if (modal) for (const rider of ridersOver(modal, viewport)) {
      if (visited.has(rider)) continue;
      lines.break();
      walk(rider, start);
    }
    if (!modal && !options.whole) recoverMissed(view, visited, pruned, element => {
      lines.break();
      walk(element, start);
    });
    return { lines: lines.lines, entries, texts, frames, layers, sections, hidden, modal, view };
  };

  const isLayoutTable = table => !!table.querySelector('table') || !table.querySelector('th,caption,thead') ;
  const describeTable = table => {
    const rows = table.tagName === 'TABLE' ? table.rows.length : 0;
    const total = Number(table.getAttribute('aria-rowcount')) || rows;
    let out = total > 1 ? ` ${total} rows` : '';
    const head = table.tagName === 'TABLE' ? table.tHead?.rows[0] : table.querySelector('[role=columnheader]')?.closest('[role=row]');
    if (head && boxOf(head).bottom < 0) {
      const columns = [...head.children].map(cell => gatherText(cell, 24)).filter(Boolean);
      if (columns.length) out += ', columns: ' + columns.map(column => clip(column, 24)).join(' | ');
    }
    return out;
  };

  const lockedBody = viewport => {
    if (!document.body || styleOf(document.body).pointerEvents !== 'none') return null;
    let best = null;
    for (let row = 0; row < 12; row++) for (let column = 0; column < 12; column++) {
      let top = null;
      for (let node = hitAt((viewport.right * (column + 0.5)) / 12, (viewport.bottom * (row + 0.5)) / 12); node && node !== document.body && node !== document.documentElement; node = composedParent(node)) if (styleOf(node).pointerEvents !== 'none') top = node;
      if (top && gatherText(top, 20) && !isBackdrop(top) && (!best || areaOf(boxOf(top)) > areaOf(boxOf(best)))) best = top;
    }
    for (let node = best; node && node !== document.body; node = composedParent(node)) if (/fixed|absolute/.test(styleOf(node).position)) return best;
    return null;
  };
  const pageUsable = (element, viewport) => {
    let seen = 0;
    let reached = 0;
    for (const other of document.querySelectorAll(CONTROL_SELECTOR)) {
      if (seen >= 40) break;
      if (composedContains(element, other) || !other.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const box = intersect(boxOf(other), viewport);
      if (areaOf(box) < 100) continue;
      seen++;
      const hit = hitAt(...middleOf(box));
      if (hit && composedContains(other, hit)) reached++;
    }
    if (seen) return reached > seen / 2;
    for (let node = element; node && node.nodeType === 1; node = composedParent(node)) if (/absolute|fixed/.test(styleOf(node).position)) return false;
    return true;
  };
  const openModal = viewport => (store.modal = coveringModal(viewport));
  const coveringModal = viewport => {
    const candidates = [...document.querySelectorAll('dialog[open],[aria-modal=true]')].filter(element => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && areaOf(intersect(reachBox(element), viewport)) > 400);
    for (const element of candidates.reverse()) {
      if (element.matches(':modal')) return element;
      if (element.tagName === 'DIALOG' && !element.hasAttribute('aria-modal')) continue;
      let blocked = 0;
      const points = [[0.04, 0.5], [0.96, 0.5], [0.5, 0.03], [0.5, 0.97], [0.04, 0.04], [0.96, 0.96]];
      for (const [x, y] of points) {
        const hit = hitAt(viewport.right * x, viewport.bottom * y);
        if (hit && (composedContains(element, hit) || composedContains(hit, element) || isBackdrop(hit))) blocked++;
      }
      if (blocked >= 5 && hitInside(element) && !pageUsable(element, viewport)) return element;
    }
    return lockedBody(viewport) || undeclaredModal(viewport);
  };
  const companionsOf = modal => {
    if (modal.matches(':modal')) return [];
    const found = new Set();
    const add = element => {
      if (!element || composedContains(modal, element) || composedContains(element, modal) || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return;
      const box = reachBox(element);
      if (areaOf(box) < 200 || areaOf(box) > innerWidth * innerHeight * 0.7) return;
      if (![...found].some(other => composedContains(other, element))) found.add(element);
    };
    for (const owner of modal.querySelectorAll('[aria-expanded=true]')) {
      for (const id of `${owner.getAttribute('aria-controls') || ''} ${owner.getAttribute('aria-owns') || ''}`.split(/\s+/)) if (id) add(document.getElementById(id));
    }
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
    if (focused && focused !== modal && composedContains(modal, focused)) {
      const box = reachBox(focused);
      for (const y of [box.bottom + 14, box.top - 14]) {
        const top = topLayer((box.left + box.right) / 2, y);
        if (top && !isBackdrop(top)) add(top);
      }
    }
    return [...found];
  };
  const topLayer = (x, y) => {
    let found = null;
    for (let node = hitAt(x, y); node && node !== document.body && node !== document.documentElement; node = composedParent(node)) {
      const style = styleOf(node);
      if (/fixed|absolute/.test(style.position) && style.zIndex !== 'auto') found = node;
    }
    return found;
  };
  const ridersOver = (holder, viewport) => {
    const riders = new Set();
    const limit = 0.25 * areaOf(viewport);
    for (const y of [0.03, 0.08, 0.14, 0.86, 0.92, 0.97]) for (const x of [0.03, 0.12, 0.25, 0.4, 0.5, 0.6, 0.75, 0.88, 0.97]) {
      const top = topLayer(viewport.right * x, viewport.bottom * y);
      if (!top || riders.has(top) || composedContains(holder, top) || composedContains(top, holder)) continue;
      if (areaOf(boxOf(top)) < limit && gatherText(top, 20)) riders.add(top);
    }
    return [...riders].slice(0, 5);
  };
  const undeclaredModal = viewport => {
    const [wide, high] = [viewport.right, viewport.bottom];
    const corners = [[6, 6], [wide - 6, 6], [6, high - 6], [wide - 6, high - 6]].map(point => topLayer(...point));
    const cover = corners.find(element => element && corners.filter(other => other === element).length >= 3);
    if (!cover) return null;
    const box = boxOf(cover);
    if (widthOf(box) < wide * 0.9 || heightOf(box) < high * 0.85) return null;
    const middle = topLayer(wide / 2, high / 2);
    const holder = middle && middle !== cover && !cover.contains(middle) ? middle : cover;
    if (!gatherText(holder, 20)) return null;
    const behind = [...document.querySelectorAll(CONTROL_SELECTOR + ',[onclick],[class]')].filter(element => !holder.contains(element) && !element.contains(cover) && !element.contains(holder) && element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && (element.textContent.trim() || element.matches(CONTROL_SELECTOR)) && areaOf(intersect(boxOf(element), viewport)) > 100);
    if (!behind.length) return null;
    const riders = ridersOver(holder, viewport);
    const reached = behind.filter(element => !riders.some(rider => composedContains(rider, element))).slice(0, 400).some(element => {
      const box = intersect(boxOf(element), viewport);
      const hit = hitAt(...middleOf(box));
      return hit && element.matches(CONTROL_SELECTOR) && composedContains(element, hit);
    });
    return reached ? null : holder;
  };
  const isBackdrop = element => {
    const box = boxOf(element);
    return /fixed|absolute/.test(styleOf(element).position) && widthOf(box) >= innerWidth * 0.95 && heightOf(box) >= innerHeight * 0.95 && !element.querySelector(CONTROL_SELECTOR);
  };
  const hitInside = element => {
    const box = intersect(reachBox(element), { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    return [[0.5, 0.5], [0.5, 0.1], [0.5, 0.9]].some(([x, y]) => composedContains(element, hitAt(box.left + widthOf(box) * x, box.top + heightOf(box) * y)));
  };

  const recoverMissed = (view, visited, pruned, walk) => {
    if (!pruned.length) return;
    const seen = new Set();
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 9; column++) {
        const hit = hitAt(view.left + (widthOf(view) * (column + 0.5)) / 9, view.top + (heightOf(view) * (row + 0.5)) / 7);
        if (!hit || visited.has(hit) || seen.has(hit)) continue;
        seen.add(hit);
        let top = hit;
        for (let node = composedParent(hit); node && !visited.has(node); node = composedParent(node)) top = node;
        const owner = composedParent(top);
        if (owner && pruned.some(element => element === owner)) walk(top);
      }
    }
  };

  const SAMPLE_POINTS = [[0.5, 0.5], [0.22, 0.5], [0.78, 0.5], [0.5, 0.2], [0.5, 0.8], [0.08, 0.15], [0.92, 0.85]];
  const ITEM = 'li,tr,[tabindex],[data-id],[data-value],[data-key],[data-index],[data-date]';
  const itemsOf = element => {
    let holder = element;
    while (holder.childElementCount === 1) holder = holder.firstElementChild;
    const items = [...holder.children].filter(child => child.matches(ITEM));
    return items.length > 2 && items.length > holder.childElementCount * 0.6 && items.slice(0, 5).every(item => item.tagName === items[0].tagName && gatherText(item, 10)) ? items : [];
  };
  const accepts = (entry, hit) => {
    if (!hit) return false;
    const target = (entry.target?.isConnected && entry.target) || shellOf(entry.element) || entry.element;
    if (composedContains(target, hit) || (target.tagName === 'AREA' && hit === pictureOf(target))) return true;
    if (entry.element.labels && [...entry.element.labels].some(label => composedContains(label, hit))) return true;
    return false;
  };
  const isCardVeil = (hit, target) => {
    if (!hit || hit.childElementCount || hit.textContent.trim() || store.byElement.has(hit) || isOpaque(hit, target)) return false;
    let card = hit;
    while (card && !composedContains(card, target)) card = composedParent(card);
    return !!card && !/^(BODY|HTML)$/.test(card.tagName) && (card.matches('li,article,tr,[draggable=true],[data-draggable],[role=listitem],[role=option],[role=row]') || areaOf(boxOf(card)) < 4 * areaOf(boxOf(target)));
  };
  const handsDown = (element, holder) => (element.matches('canvas,img,svg,picture') || (!element.childElementCount && !element.matches(CONTROL_SELECTOR) && styleOf(element).pointerEvents !== 'none')) && !element.closest('[inert]') && !!holder && composedContains(holder, element) && !/^(BODY|HTML)$/.test(holder.tagName) && areaOf(boxOf(holder)) < 6 * areaOf(boxOf(element));
  const probe = entry => {
    if (entry.element.tagName === 'VIDEO' && !entry.element.controls) return { point: middleOf(entry.visible) };
    const target = entry.target || entry.element;
    let areas = [entry.visible];
    if (target.getClientRects().length > 1 && styleOf(target).display === 'inline') {
      areas = [...target.getClientRects()].map(box => intersect(place(box, entry.offset), entry.visible)).filter(isSeen).sort((a, b) => areaOf(b) - areaOf(a)).slice(0, 3);
      if (!areas.length) areas = [entry.visible];
    }
    let blocker = null;
    let veiled = null;
    for (const area of areas) {
      for (const [x, y] of SAMPLE_POINTS) {
        const point = [area.left + widthOf(area) * x, area.top + heightOf(area) * y];
        const hit = hitAt(...point);
        if (accepts(entry, hit)) return { point };
        if (hit !== blocker && isCardVeil(hit, target)) veiled ||= point;
        blocker ||= hit;
      }
    }
    return veiled ? { point: veiled } : { point: null, blocker };
  };
  const isOpaque = (element, stop) => {
    for (let node = element; node && !composedContains(node, stop); node = composedParent(node)) {
      if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(node.tagName)) return true;
      const style = styleOf(node);
      if (Number(style.opacity) < 0.6) return false;
      if (style.backgroundImage !== 'none') return true;
      const alpha = /rgba\([^)]*,\s*([\d.]+)\)|\/\s*([\d.]+)\)/.exec(style.backgroundColor);
      if (!alpha || Number(alpha[1] ?? alpha[2]) > 0.6) return true;
    }
    return false;
  };

  const describeBlocker = blocker => {
    for (let node = blocker, climbs = 0; node && climbs < 8; node = composedParent(node), climbs++) {
      const record = store.byElement.get(node);
      if (record) return `[${record.id}]`;
      const role = roleOf(node);
      if (/dialog|navigation|banner/.test(role) || node.id === 'onetrust-banner-sdk') return (LANDMARK_LABEL[role] || role || 'banner') + ' ' + quote(node.getAttribute('aria-label') || gatherText(node, 40), 40);
    }
    if (!blocker) return 'something outside the page';
    const text = gatherText(blocker, 40);
    return text ? quote(text, 40) : `a <${blocker.tagName.toLowerCase()}> layer`;
  };

  const isAway = entry => {
    const [x, y] = middleOf(entry.visible);
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true;
    for (let node = composedParent(entry.element); node && node !== document.body; node = composedParent(node)) {
      if (node.scrollHeight <= node.clientHeight + 8 || !/auto|scroll|overlay/.test(styleOf(node).overflowY)) continue;
      const box = boxOf(node);
      if (y < box.top || y > box.bottom) return true;
    }
    return false;
  };
  const noteClipped = kept => {
    let field = document.activeElement;
    while (field?.shadowRoot?.activeElement) field = field.shadowRoot.activeElement;
    if (!field?.matches('input:not([type=password]),textarea') || !field.value) return;
    let around = field;
    for (let climbs = 0; climbs < 5 && composedParent(around) && !/^(BODY|MAIN)$/.test(composedParent(around).tagName); climbs++) around = composedParent(around);
    const shown = new Set(kept.map(entry => entry.element));
    for (const entry of kept) {
      const { element } = entry;
      if (entry.plain || entry.note || element === field || !/^(clickable|option|button|menuitem|listitem|link)$/.test(entry.role) || !composedContains(around, element) || !(field.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      const rest = [];
      for (let next = element.nextElementSibling; next && next.tagName === element.tagName && next.classList[0] === element.classList[0]; next = next.nextElementSibling) rest.push(next);
      if (!rest.length || rest.some(each => shown.has(each)) || boxOf(rest[0]).bottom > innerHeight || !rest[0].checkVisibility()) continue;
      const names = rest.map(each => gatherText(each, 60)).filter(Boolean);
      if (names.length) entry.note = `scroll for: ${names.slice(0, 8).map(name => quote(name, 60)).join(', ')}${names.length > 8 ? ` and ${names.length - 8} more` : ''}`;
    }
  };
  const settleReach = result => {
    const kept = [];
    const covered = [];
    const order = new Map(result.entries.map((entry, position) => [entry, position]));
    for (const entry of result.entries) {
      if (entry.plain) {
        kept.push(entry);
        continue;
      }
      if (isAway(entry)) {
        if (!entry.ghost || ['checkbox', 'radio', 'file', 'select'].includes(entry.role)) kept.push(entry);
        else entry.dropped = true;
        continue;
      }
      const { point, blocker } = probe(entry);
      entry.point = point;
      if (point) {
        if (entry.ghost && entry.element.tagName !== 'INPUT') entry.note = ['checkbox', 'radio', 'file', 'select'].includes(entry.role) ? '' : 'shows on hover';
        kept.push(entry);
        continue;
      }
      if (entry.ghost || entry.role === 'clickable') {
        entry.dropped = true;
        continue;
      }
      if (blocker && composedContains(blocker, entry.element)) {
        const inert = !handsDown(entry.element, blocker) && styleOf(entry.element).pointerEvents === 'none' || !!entry.element.closest('[inert]');
        entry.point = middleOf(entry.visible);
        if (inert && !drawnOff(entry.element)) entry.note = 'ignores clicks';
        else if (isEmpty(boxOf(entry.element))) entry.dropped = true;
        if (!entry.dropped) kept.push(entry);
        continue;
      }
      entry.blocker = blocker;
      covered.push(entry);
    }
    for (const part of result.texts) {
      const { visible, node } = part;
      if (visible.top < 0 || visible.bottom > innerHeight) continue;
      const over = result.layers.some(layer => layer.visible.left < visible.right && layer.visible.right > visible.left && layer.visible.top < visible.bottom && layer.visible.bottom > visible.top && !layer.element.contains(node));
      if (!over) continue;
      const hit = hitAt(...middleOf(visible));
      const parent = node.parentElement || node.getRootNode().host;
      if (hit && parent && !composedContains(parent, hit) && !composedContains(hit, parent) && isOpaque(hit, parent)) part.dropped = true;
    }
    noteClipped(kept);
    const groups = new Map();
    for (const entry of covered) {
      let top = entry.blocker;
      for (let node = top; node && !composedContains(node, entry.element); node = composedParent(node)) top = node;
      if (!groups.has(top)) groups.set(top, []);
      groups.get(top).push(entry);
    }
    const notes = [];
    for (const [top, group] of groups) {
      if (group.length > 3) {
        for (const entry of group) entry.dropped = true;
        notes.push({ count: group.length, top });
      } else {
        kept.push(...group);
      }
    }
    for (let position = 1; position < kept.length; position++) {
      const [before, after] = [kept[position - 1], kept[position]];
      const spare = before.role === 'clickable' ? before : after.role === 'clickable' ? after : null;
      if (spare && !spare.container && spare.name && before.name === after.name && before.role !== after.role && (gatherText(spare.element, 20) || areaOf(intersect(before.box, after.box)) > 0)) spare.dropped = true;
    }
    const wrappers = kept.filter(entry => entry.role === 'clickable' && !entry.dropped && (entry.container || !entry.name));
    for (const wrapper of wrappers) {
      const inner = kept.filter(entry => entry !== wrapper && !entry.dropped && composedContains(wrapper.element, entry.element));
      if (inner.length === 1 && (inner[0].role === 'radio' || (gatherText(wrapper.element, 400).replace(gatherText(inner[0].element, 400), '').replace(inner[0].name || '', '').match(/[\p{L}\p{N}]/gu) || []).length < 3)) wrapper.dropped = true;
    }
    kept.sort((a, b) => order.get(a) - order.get(b));
    return { kept: kept.filter(entry => !entry.dropped), notes };
  };

  const stableAttribute = element => {
    for (const attribute of ['data-testid', 'data-test', 'id', 'name']) {
      const value = element.getAttribute(attribute);
      if (value && !/\d{4,}|^:|«|[0-9a-f]{8}/.test(value)) return attribute + '=' + value;
    }
    return '';
  };
  const signatureOf = record => [record.role, record.name, record.href, record.row, record.section, record.inside].join('\u0001');
  const looseSignature = record => (record.attribute ? ['~', record.role, record.attribute, record.row, record.inside].join('\u0001') : '');
  const DIALOG = 'dialog,[role=dialog],[role=alertdialog],[aria-modal=true]';
  const isInside = element => {
    for (let node = element; node; node = composedParent(node)) if (node === store.modal || node.matches?.(DIALOG)) return true;
    return false;
  };
  const index = record => {
    for (const signature of [signatureOf(record), looseSignature(record)]) {
      if (!signature) continue;
      if (!store.bySignature.has(signature)) store.bySignature.set(signature, new Set());
      store.bySignature.get(signature).add(record);
    }
  };
  const unindex = record => {
    for (const signature of [signatureOf(record), looseSignature(record)]) {
      const set = store.bySignature.get(signature);
      set?.delete(record);
      if (set && !set.size) store.bySignature.delete(signature);
    }
  };
  const isOrphan = record => !record.element.deref()?.isConnected && !record.replacedBy;
  const newRecord = facts => {
    if (store.nextId === store.edge) store.nextId = store.beyond;
    const record = { id: store.prefix + 'e' + ++store.nextId, born: store.reads, ...facts };
    store.records.set(record.id, record);
    return record;
  };
  const aroundOf = (element, name) => {
    if (!name) {
      const own = gatherText(element, 160);
      if (own) return own;
    }
    for (let node = composedParent(element), climbs = 0; node && climbs < 5; node = composedParent(node), climbs++) {
      if (/^(BODY|MAIN|HTML)$/.test(node.tagName)) return '';
      let text = cache.arounds.get(node);
      if (text === undefined) cache.arounds.set(node, (text = gatherText(node, 160)));
      if (text.length > name.length + 2) return text;
    }
    return '';
  };
  const grown = (one, other) => one.length >= 6 && /\d/.test(one) && other.startsWith(one + ' ');
  const flanksOf = (element, name) => {
    const row = rowHolder(element, name);
    return row ? [row.previousElementSibling, row.nextElementSibling].map(each => (each ? rowLabel(each) : '')).join('\n') : '';
  };
  const leadOf = (element, name) => {
    const row = rowHolder(element, name);
    const lead = row && headOf(row).element;
    const holdsList = () => [...row.querySelectorAll('*')].some(node => node.childElementCount > 1 && !node.contains(element) && [...node.children].every(child => child.tagName === node.firstElementChild.tagName && child.className === node.firstElementChild.className && child.textContent.trim()));
    return lead && holdsList() ? gatherText(lead, 200) : '';
  };
  const isEdited = (known, row, element, name) => {
    const words = text => new Set(text.toLowerCase().split(/\s+/));
    const [before, now] = [words(known.row), words(row)];
    return !!known.flanks?.trim() && known.row.split(/\s+/)[0] === row.split(/\s+/)[0] && flanksOf(element, name) === known.flanks && ([...now].filter(word => before.has(word)).length * 2 > Math.max(before.size, now.size) || (!!known.lead && leadOf(element, name) === known.lead));
  };
  const isItself = (known, name, href) => (known.name === name || grown(known.name, name) || grown(name, known.name)) && known.href === href && ((href.length > 1 && !/^(#|javascript:)/.test(href)) || (/\d/.test(name) && name.length >= 6));
  const FIELD_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'select', 'date', 'spinbutton', 'slider', 'color', 'file']);
  const spotOf = element => {
    const steps = [];
    for (let node = element, climbs = 0; node && climbs < 40; node = node.parentElement, climbs++) {
      if (node.id && !/\d{3}|[:«]/.test(node.id)) return { steps: [`#${CSS.escape(node.id)}`, ...steps].join('>'), kind: element.getAttribute('class') || '' };
      if (node.tagName === 'BODY') return { steps: ['body', ...steps].join('>'), kind: element.getAttribute('class') || '' };
      let position = 1;
      for (let other = node.previousElementSibling; other; other = other.previousElementSibling) if (other.tagName === node.tagName) position++;
      steps.unshift(`${CSS.escape(node.tagName.toLowerCase())}:nth-of-type(${position})`);
    }
    return null;
  };
  const atSpot = record => {
    if (!record.spot) return null;
    const found = document.querySelectorAll(record.spot.steps);
    if (found.length !== 1 || !found[0].checkVisibility()) return null;
    const element = found[0];
    if ((element.getAttribute('class') || '') !== record.spot.kind) return null;
    if (record.role === 'heading') return clean(element.innerText).slice(0, 60) === clean(record.name).slice(0, 60) ? element : null;
    return record.role === 'scroll' || roleOf(element) === record.role || (record.role === 'clickable' && !roleOf(element)) ? element : null;
  };
  const sameSpot = (element, record) => !!record.place && spotOf(element)?.steps === record.place;
  const lostTwin = (role, name, row, since) => {
    const found = [...store.records.values()].filter(other => other.role === role && other.name === name && other.row === row && other.seen >= since && isOrphan(other));
    return found.length === 1 ? found[0] : null;
  };
  const passedOn = entries => {
    const moved = new Map();
    const recordAt = entry => store.byElement.get(entry.element);
    const changed = entries.filter(entry => {
      const known = recordAt(entry);
      return known?.name && !known.replacedBy && known.role === entry.role && !FIELD_ROLES.has(entry.role) && !/^(scroll|heading|draggable)$/.test(known.role) && entry.name && entry.name !== known.name;
    });
    const rows = new Map();
    const rowAt = entry => rows.get(entry) ?? rows.set(entry, rowContext(entry.element, entry.name)).get(entry);
    for (const role of new Set(changed.map(entry => entry.role))) {
      const shifted = changed.filter(entry => entry.role === role);
      const added = entries.filter(entry => entry.role === role && entry.name && !recordAt(entry) && shifted.some(other => recordAt(other).name === entry.name && recordAt(other).row === rowAt(entry)));
      const lost = shifted.map(entry => lostTwin(role, entry.name, rowAt(entry), recordAt(entry).seen)).filter(Boolean);
      if (!added.length && !lost.length) continue;
      const records = [...shifted.map(recordAt), ...lost];
      const places = [...shifted, ...added];
      if (new Set(records.map(record => record.name)).size < records.length || new Set(places.map(entry => entry.name)).size < places.length) continue;
      const heirs = places.map(entry => [entry, records.find(record => record.name === entry.name && record.row === rowAt(entry))]).filter(([, record]) => record);
      const claimed = new Set(heirs.map(([, record]) => record));
      const before = new Map(places.map(entry => [entry, recordAt(entry)]));
      for (const [entry, record] of heirs) {
        const old = before.get(entry);
        moved.set(entry.element, record);
        if (old && !claimed.has(old)) {
          unindex(old);
          old.replacedBy = { row: entry.name, name: entry.name };
        }
      }
      for (const entry of places) if (!moved.has(entry.element) && claimed.has(before.get(entry))) moved.set(entry.element, null);
    }
    return moved;
  };
  const mayHavePassed = (record, element, name) => {
    if (!record.name || !name || name === record.name || FIELD_ROLES.has(record.role) || /^(scroll|heading|draggable)$/.test(record.role)) return false;
    if (lostTwin(record.role, name, rowContext(element, name), record.seen)) return true;
    return [...element.getRootNode().querySelectorAll(element.tagName)].some(other => other !== element && roleOf(other) === roleOf(element) && nameOf(other, record.role) === record.name && rowContext(other, record.name) === record.row && (!store.byElement.has(other) || store.byElement.get(other).name !== record.name));
  };
  const readAgain = lost => {
    store.reads++;
    const result = scan({});
    assignIds(settleReach(result).kept);
    if (!result.modal || !lost || !isOrphan(lost)) return;
    const whole = scan({ behind: true });
    settleReach(whole);
    assignIds(whole.entries.filter(entry => !entry.dropped || entry.blocker));
  };
  const assignIds = (entries, partial) => {
    const fresh = [];
    for (const entry of entries) entry.name ??= nameOf(entry.element, entry.role);
    const moved = partial ? new Map() : passedOn(entries);
    for (const [element, record] of moved) {
      store.byElement.delete(element);
      if (!record) continue;
      unindex(record);
      store.byElement.set(element, record);
    }
    const same = new Map();
    for (const { role, name } of entries) if (FIELD_ROLES.has(role)) same.set(role + name, (same.get(role + name) || 0) + 1);
    entries.forEach((entry, order) => {
      const { element } = entry;
      const { name } = entry;
      const href = element.getAttribute('href') || '';
      const row = entry.role === 'draggable' ? '' : rowContext(element, name);
      entry.row = row;
      entry.section = row || entry.plain ? '' : sectionOf(element, name);
      const facts = { role: entry.role, name, href, row, flanks: row ? flanksOf(element, name) : '', lead: row ? leadOf(element, name) : '', section: entry.section, around: aroundOf(element, name), attribute: stableAttribute(element), order, seen: store.reads, element: new WeakRef(element), target: entry.target && new WeakRef(entry.target), container: entry.container, spot: entry.plain || !name ? spotOf(element) : null, place: /\d[)\]]?$/.test(name) ? spotOf(element)?.steps : null, inside: isInside(element) };
      const known = store.byElement.get(element);
      if (known) {
        const onlyOne = FIELD_ROLES.has(entry.role) && !partial && !!name && known.name === name && same.get(entry.role + name) === 1;
        const recycled = !onlyOne && !isItself(known, name, href) && !entry.plain && known.role !== 'scroll' && known.row && row && known.row !== row && (known.href !== href || known.name === name || known.name !== name && known.attribute !== facts.attribute) && repeats(element) && !stillIn(element, known.row) && !isEdited(known, row, element, name);
        if (!recycled) {
          unindex(known);
          Object.assign(known, facts);
          index(known);
          entry.record = known;
          return;
        }
        unindex(known);
        known.replacedBy = { row, name };
      }
      entry.facts = facts;
      fresh.push(entry);
    });
    const demand = new Map();
    const twins = new Map();
    for (const entry of fresh) {
      const signature = signatureOf(entry.facts);
      demand.set(signature, (demand.get(signature) || 0) + 1);
      const loose = looseSignature(entry.facts);
      if (loose) demand.set(loose, (demand.get(loose) || 0) + 1);
      const twin = signature + '\n' + entry.facts.around;
      twins.set(twin, (twins.get(twin) || 0) + 1);
    }
    let lost = null;
    const lostAt = facts => {
      if (!lost) {
        lost = new Map();
        for (const record of store.records.values()) if (record.spot && isOrphan(record)) lost.set(record.role + record.spot.steps + record.spot.kind, record);
      }
      const record = lost.get(facts.role + facts.spot.steps + facts.spot.kind);
      return record && isOrphan(record) && record.inside === facts.inside && (facts.role === 'scroll' ? record.name === facts.name : record.around === facts.around) ? record : null;
    };
    for (const entry of fresh) {
      const exact = signatureOf(entry.facts);
      const { around } = entry.facts;
      let orphans = [...(store.bySignature.get(exact) || [])].filter(isOrphan);
      if (!orphans.length) {
        const loose = looseSignature(entry.facts);
        orphans = [...((loose && store.bySignature.get(loose)) || [])].filter(isOrphan);
        if (orphans.length > 1 || demand.get(loose) > 1 || orphans[0]?.twin) orphans = [];
      } else if (orphans.length > 1 || demand.get(exact) > 1 || orphans[0].twin) {
        orphans = around ? orphans.filter(record => record.around === around) : [];
        if (orphans.length > 1 || twins.get(exact + '\n' + around) > 1) orphans = [];
      }
      const match = orphans[0] || (entry.facts.spot && lostAt(entry.facts));
      if (match) {
        unindex(match);
        Object.assign(match, entry.facts);
        entry.rematched = true;
      }
      entry.record = match || newRecord(entry.facts);
      index(entry.record);
      store.byElement.set(entry.element, entry.record);
      if (partial) entry.record.twin = true;
    }
    if (!partial) for (const { record } of entries) {
      record.twin = [...(store.bySignature.get(signatureOf(record)) || [])].filter(other => other.element.deref()?.isConnected).length > 1;
    }
    if (store.records.size > 4000) {
      for (const record of store.records.values()) {
        if (store.records.size <= 3000) break;
        if (record.seen < store.reads - 5 && !record.element.deref()?.isConnected) {
          unindex(record);
          store.records.delete(record.id);
        }
      }
    }
  };

  const renderEntry = (entry, context) => {
    const { element, role, record } = entry;
    if (role === 'drag handle') return `[${record.id}] drag handle`;
    if (role === 'cell') return `[${record.id}] ` + (entry.name.replace(/"/g, "'") + stateOf(element, role, entry.name)).trim() + (entry.note ? ` (${entry.note})` : '');
    if (entry.container && role === 'draggable') return `[${record.id}] draggable ` + quote(rowLabel(element), 60) + (entry.note ? ` (${entry.note})` : '');
    if (entry.container) return `[${record.id}] ${role}` + (role === 'drawing' ? ` ${Math.round(widthOf(entry.box))}x${Math.round(heightOf(entry.box))}` : '') + stateOf(element, role, '') + (entry.note ? ` (${entry.note})` : '');
    const drop = /^(clickable|button)$/.test(role) && dropdownOf(element);
    let out = `[${record.id}] ${drop ? 'dropdown' : role}`;
    const name = entry.name;
    if (role === 'canvas') out += ` ${Math.round(widthOf(entry.box))}x${Math.round(heightOf(entry.box))}`;
    if (name) out += drop && drop.value === name && !drop.label ? '' : ' ' + quote(name);
    else {
      const hint = hintOf(element);
      out += hint ? ` (no name, maybe ${quote(hint, 50)})` : ' (no name)';
    }
    const labelled = element.getAttribute('aria-label') || element.getAttribute('aria-labelledby');
    if (labelled && name && !drop && role !== 'combobox' && !element.matches('input,select,textarea') && role !== 'textbox') {
      const text = gatherText(element);
      const plain = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      const known = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      if (plain.length > 2 && !known.includes(plain) && !plain.includes(known)) out += ' shows ' + quote(text, 60);
    }
    const tip = name && (name.length <= 4 || /…$|\.\.\.$/.test(name)) && !/^(textbox|select|combobox)$/.test(role) && tipOf(element, name);
    if (tip) out += ` (${tip})`;
    else if (name && /^(button|clickable|link)$/.test(role) && !/[\p{L}\p{N}]/u.test(name) && !PLAIN_SIGN.test(name) && !labelled) {
      const hint = hintOf(element);
      if (hint) out += ` (maybe ${quote(hint, 50)})`;
    }
    out += stateOf(element, role, name);
    if (context) out += ' in ' + quote(context, LIMITS.rowLabel);
    if (entry.blocker !== undefined) out += ` (covered by ${describeBlocker(entry.blocker)})`;
    if (entry.note) out += ` (${entry.note})`;
    return out;
  };

  const PLAIN_SIGN = /^[\s×✕✖⨯+−\-–…⋯⋮.‹›«»<>←→↑↓▾▼▴▲▸▶◀⌄⌃✓✔?!#@$€£%&*/\\|=~]+$/;
  const tipOf = (element, shown) => {
    const tip = clean(element.getAttribute('title') || '');
    const letters = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    return tip && tip.length <= 80 && letters(tip) && !letters(shown).includes(letters(tip)) ? tip : '';
  };
  const DAY = /^(.*?)(?<![\d:.])(\d{1,2})(?:st|nd|rd|th|\.)?(?![\d:])(.*)$/;
  const WEEKDAY = /\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b,?\s*/gi;
  const dayParts = name => {
    const found = /\d{4}/.test(name) && DAY.exec(name.replace(WEEKDAY, ''));
    return found && +found[2] > 0 && +found[2] < 32 ? { day: found[2], frame: found[1] + '#' + found[3] } : null;
  };
  const LEADING_MARK = /^(--|[-+~@]\s)/;
  const flat = text => text.replace(/[\s·|]+/g, ' ').trim();
  const isOff = entry => /^(button|option|cell|clickable|radio|checkbox|link|menuitem|treeitem|tab)$/.test(entry.role) && !!entry.name && !entry.container && (entry.element.matches(':disabled') || !!entry.element.closest('[aria-disabled=true]'));
  const offText = names => `(${names.length} disabled: ${names.length <= 8 ? names.map(name => clip(name, 40)).join(', ') : `${clip(names[0], 40)}, ${clip(names[1], 40)} … ${clip(names.at(-1), 40)}`})`;
  const foldParts = parts => {
    const out = [];
    for (let start = 0; start < parts.length;) {
      let end = start;
      const run = [];
      while (end < parts.length && (parts[end].bar || (parts[end].entry && parts[end].scroll === undefined && isOff(parts[end].entry)))) {
        if (parts[end].entry) run.push(parts[end].entry.name);
        end++;
      }
      if (run.length < 4) {
        end = Math.max(end, start + 1);
        out.push(...parts.slice(start, end));
      } else {
        if (parts[start].bar) out.push(parts[start]);
        out.push({ text: offText(run), before: true, after: true, off: run });
        if (parts[end - 1].bar && end < parts.length) out.push(parts[end - 1]);
      }
      start = end;
    }
    return out;
  };
  const foldLines = lines => {
    const out = [];
    for (let start = 0; start < lines.length;) {
      let end = start;
      const names = [];
      const indent = line => line.text.length - line.text.trimStart().length;
      while (end < lines.length && lines[end].off && indent(lines[end]) === indent(lines[start])) names.push(...lines[end++].off);
      if (end - start > 1 && names.length >= 4) out.push({ ...lines[start], id: undefined, pieces: undefined, text: ' '.repeat(indent(lines[start])) + offText(names) });
      else out.push(...lines.slice(start, Math.max(end, start + 1)));
      start = Math.max(end, start + 1);
    }
    return out;
  };
  const leftsOf = element => {
    let first = null;
    let text = null;
    const visit = node => {
      for (const child of childrenOf(node)) {
        if (text !== null) return;
        if (child.nodeType === 3) {
          const box = child.nodeValue.trim() && textBox(child);
          if (!box || isEmpty(box)) continue;
          text = box.left;
          first ??= box.left;
        } else if (child.nodeType === 1 && !SKIP_TAGS.has(child.tagName)) {
          const box = boxOf(child);
          if (isEmpty(box) || !child.checkVisibility({ visibilityProperty: true })) continue;
          if (!child.firstElementChild && !child.textContent.trim()) first ??= box.left;
          else if (child.tagName.toUpperCase() === 'SVG') first ??= box.left;
          else visit(child);
        }
      }
    };
    visit(element);
    return text === null ? null : { first, text };
  };
  const setIn = lines => {
    const levels = new Map();
    const lead = line => line.parts.find(part => !part.dropped && !part.entry?.dropped)?.entry;
    for (let start = 0; start < lines.length;) {
      const role = lead(lines[start])?.role;
      let end = start + 1;
      if (!/^(link|clickable|button|treeitem)$/.test(role)) {
        start = end;
        continue;
      }
      while (end < lines.length && lines[end].depth === lines[start].depth && lead(lines[end])?.role === role && lead(lines[end]).box.top > lead(lines[end - 1]).box.top + 4) end++;
      const run = lines.slice(start, end);
      start = end;
      if (run.length < 3) continue;
      const spots = run.map(line => [line, lead(line).element]).map(([line, element]) => {
        const style = styleOf(element);
        return { line, lefts: /center|right|end/.test(style.textAlign + ' ' + style.justifyContent) && !/space/.test(style.justifyContent) ? null : leftsOf(element) };
      });
      if (spots.some(({ lefts }) => !lefts) || new Set(spots.map(({ lefts }) => Math.round(lefts.text))).size > Math.max(2, run.length / 3)) continue;
      const outer = [];
      for (const { line, lefts } of spots) {
        while (outer.length && !(lefts.first > outer.at(-1).first + 5 && lefts.text > outer.at(-1).text + 5)) outer.pop();
        if (outer.length) levels.set(line, outer.length);
        outer.push(lefts);
      }
    }
    return levels;
  };
  const whereOf = entry => {
    if (!entry.row) return entry.section;
    if (entry.element.matches('input[type=radio],input[type=checkbox],[role=radio]') && groupLabel(entry.element)) return entry.row;
    const row = rowHolder(entry.element, entry.name);
    const short = row ? shortLabel(row) : entry.row;
    if (short !== entry.name) return short;
    return entry.name && entry.row.endsWith(' ' + entry.name) ? entry.row.slice(0, -entry.name.length - 1) : entry.row;
  };
  const renderLines = result => {
    const levels = setIn(result.lines);
    const counts = new Map();
    for (const entry of result.entries) if (!entry.dropped && !entry.plain) {
      const key = entry.role + '\u0001' + entry.name;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const out = [];
    const says = new Map(result.lines.map(line => [line, line.parts.filter(part => !part.dropped && !part.entry?.dropped && !part.bar)]));
    const naming = entry => entry && !entry.container && /^(textbox|searchbox|combobox|spinbutton|slider|select|date|color|file|switch|checkbox|clickable|button)$/.test(entry.role) && entry.name;
    result.lines.forEach((line, at) => {
      const parts = says.get(line);
      const next = result.lines[at + 1];
      parts.forEach((part, position) => {
        if (part.entry || part.marker || line.structure || line.row) return;
        const after = position + 1 < parts.length ? parts[position + 1] : parts.length === 1 && next?.depth === line.depth && !next.structure ? says.get(next)[0] : null;
        if (after?.entry && naming(after.entry) === part.text) part.dropped = true;
      });
      const first = next?.depth === line.depth && !next.structure ? says.get(next)[0] : null;
      if (parts.length > 1 && !line.structure && !line.row && first?.entry && parts.every(part => !part.entry && !part.marker) && naming(first.entry) === clean(parts.map(part => part.text).join(' '))) for (const part of parts) part.dropped = true;
    });
    for (const line of result.lines) {
      let before = null;
      let told = '';
      const margin = ' '.repeat(line.depth + (levels.get(line) || 0));
      const spoken = line.parts.some(part => !part.entry && !part.dropped && !part.bar && !part.marker && /\p{L}{2}/u.test(part.text || ''));
      const parts = foldParts(line.parts.map(part => (spoken && !part.dropped && part.entry?.dropped && part.entry.role === 'link' && part.entry.name ? { text: part.entry.name, before: true, after: true } : part)).filter(part => !part.dropped && !part.entry?.dropped));
      const off = parts.every(part => part.bar || part.off || (part.entry && part.scroll === undefined && isOff(part.entry))) ? parts.flatMap(part => part.off || (part.entry ? [part.entry.name] : [])) : null;
      const pieces = [];
      while (parts.length && parts.at(-1).bar) parts.pop();
      while (parts.length && parts[0].bar) parts.shift();
      if (!parts.length || (parts.length === 1 && parts[0].marker)) continue;
      let text = '';
      let previous = null;
      const ahead = parts.map(part => part.entry?.name ?? part.text).join(' ');
      for (const part of parts) {
        if (part.bar && previous?.bar) continue;
        if (previous?.entry && !part.entry && !part.bar && TOGGLE_ROLES.has(previous.entry.role) && part.text === previous.entry.name) continue;
        let piece;
        if (part.scroll !== undefined && part.entry) piece = `${part.text} [${part.entry.record.id}] (${part.scroll})`;
        else if (part.entry) {
          const { entry } = part;
          const doubtful = !entry.container && (entry.row || entry.section) && (!entry.name || counts.get(entry.role + '\u0001' + entry.name) > 1);
          const where = doubtful ? whereOf(entry) : '';
          const stated = (line.row && ahead.replace(/[\s|]/g, '').length > 3) || (!!entry.row && flat(ahead).includes(flat(where).slice(0, 24).trim())) || parts.some(other => !other.entry && !other.bar && other.text && flat(other.text) === flat(where)) || where === told;
          if (doubtful && !stated) told = where;
          const date = /^(clickable|button|cell|option)$/.test(entry.role) && !entry.container && entry.name ? dayParts(entry.name) : null;
          const short = date && before && before.role === entry.role && before.frame === date.frame && +date.day === +before.day + 1;
          before = date && { ...date, role: entry.role };
          piece = short ? `[${entry.record.id}] ${date.day}` + stateOf(entry.element, entry.role, entry.name) + (entry.note ? ` (${entry.note})` : '') : renderEntry(entry, doubtful && !stated && !(date && entry.name) ? where : '');
        } else piece = part.text;
        if (previous?.entry?.container && previous.entry.role === 'clickable') text += ':';
        if (text) {
          const glued = previous && !previous.entry && !part.entry && !part.apart && !previous.after && !part.before;
          const punctuation = previous?.entry && !part.entry && /^[,.;:!?)]/.test(piece);
          text += glued || punctuation || (part.entry && /[([]$/.test(text)) ? '' : part.apart && !part.entry && !previous.entry ? ' · ' : ' ';
        }
        text += part.apart && !part.entry && /·$/.test(text.trimEnd()) ? piece.replace(/^·\s*/, '') : piece;
        if (!part.bar) pieces.push(piece);
        previous = part;
      }
      const genuine = new Set(parts.filter(part => part.entry).flatMap(({ entry }) => [entry.record.id, entry.blocker ? /^\[(.+)\]$/.exec(describeBlocker(entry.blocker))?.[1] : null]));
      text = text.replace(FORGED_ID, (whole, id) => (genuine.has(id) ? whole : `(${id})`));
      if (!parts[0].entry && !line.structure && !parts[0].marker && LEADING_MARK.test(text)) text = '\\' + text;
      const primary = parts.find(part => part.entry)?.entry.record.id;
      if (!primary && !line.structure && out.at(-1)?.text === margin + text) continue;
      out.push({ text: margin + text, id: primary, structure: line.structure, frame: line.frame, pieces, off: off?.length ? off : null });
    }
    return foldLines(out);
  };

  const footer = (result, notes) => {
    const out = [];
    for (const { count, top } of notes) out.push(`-- ${count} controls are covered by ${describeBlocker(top)} and left out`);
    const summary = (side, heads) => {
      const names = heads.map(head => [head, gatherText(head, 60)]).filter(([, text]) => text);
      const shown = side === 'above' ? names.slice(-LIMITS.sections / 2) : names.slice(0, LIMITS.sections);
      if (!result.hidden[side] && !shown.length) return;
      const list = shown.map(([head, text]) => `[${headingId(head, text)}] ${clip(text, 60)}`).join(' · ');
      out.push(`-- ${side}: ${result.hidden[side]} more controls` + (list ? '; sections: ' + list + (names.length > shown.length ? ` · +${names.length - shown.length} more` : '') : ''));
    };
    summary('above', result.sections.above);
    summary('below', result.sections.below);
    if (result.hidden.aside > 2) out.push(`-- ${result.hidden.aside} more controls scrolled out sideways`);
    const height = document.scrollingElement?.scrollHeight - innerHeight;
    if (height > 20 && !result.modal && result.view.bottom - result.view.top <= innerHeight + 1) {
      const left = (height - scrollY) / innerHeight;
      out.push(`-- page scrolled ${Math.round((scrollY / height) * 100)}%` + (left > 0.02 ? `, ${left.toFixed(1)} screens below` : ''));
    }
    return out;
  };
  const headingId = (head, text) => {
    let record = store.byElement.get(head);
    if (!record) {
      record = newRecord({ role: 'heading', name: text, href: '', row: '', attribute: '', order: 0, seen: store.reads, element: new WeakRef(head), spot: spotOf(head) });
      store.byElement.set(head, record);
      index(record);
    }
    return record.id;
  };

  const steady = text => text.trim().replace(/ focused(?= |$)/g, '');
  const countTexts = lines => {
    const counts = new Map();
    for (const line of lines) counts.set(steady(line.text), (counts.get(steady(line.text)) || 0) + 1);
    return counts;
  };
  const movedLines = (before, after) => {
    const [a, b] = [before, after].map(lines => lines.map(line => steady(line.text)));
    if (a.length > 700 || b.length > 700) return [];
    const width = b.length + 1;
    const best = new Uint16Array((a.length + 1) * width);
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i * width + j] = a[i] === b[j] ? best[(i + 1) * width + j + 1] + 1 : Math.max(best[(i + 1) * width + j], best[i * width + j + 1]);
    const kept = new Set();
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
      if (a[i] === b[j]) {
        kept.add(j);
        i++;
        j++;
      } else if (best[(i + 1) * width + j] >= best[i * width + j + 1]) i++;
      else j++;
    }
    return after.map((line, position) => position).filter(position => !kept.has(position));
  };
  const diffLines = (before, after, scrolled, shorter) => {
    const old = countTexts(before);
    const now = countTexts(after);
    const take = (counts, key) => {
      const left = counts.get(key) || 0;
      if (left) counts.set(key, left - 1);
      return left > 0;
    };
    let removed = before.filter(line => !take(now, steady(line.text)));
    const partly = line => {
      if (!line.pieces || line.pieces.length < 4) return null;
      const mine = line.pieces.map(steady);
      let best = null;
      for (const other of removed) {
        if (!other.pieces || other.pieces.length < 3) continue;
        const theirs = new Set(other.pieces.map(steady));
        const fresh = line.pieces.filter((piece, position) => !theirs.has(mine[position]));
        if (fresh.length <= mine.length / 2 && (!best || fresh.length < best.fresh.length)) best = { other, fresh };
      }
      if (!best) return null;
      removed = removed.filter(other => other !== best.other);
      const ids = new Set(best.fresh.map(piece => /^\[(\S+)\]/.exec(piece)?.[1]).filter(Boolean));
      const gone = best.other.pieces.filter(piece => !mine.includes(steady(piece)) && !ids.has(/^\[(\S+)\]/.exec(piece)?.[1]));
      if (!best.fresh.length && !gone.length) return '';
      return (best.fresh.length ? '~ ' + best.fresh.join(' ') : '- ' + gone.map(piece => clip(piece, 60)).join(' ')) + (best.fresh.length && gone.length ? ` (gone: ${gone.map(piece => clip(piece, 60)).join(' ')})` : '') + ` (the other ${mine.length - best.fresh.length} on this line did not change)`;
    };
    const oldIds = new Set(removed.map(line => line.id).filter(Boolean));
    const out = [];
    const changedIds = new Set();
    let previousKept = null;
    let added = 0;
    const moved = scrolled ? [] : movedLines(before, after);
    const shifted = new Set(moved.length <= 12 ? moved : []);
    for (const [position, line] of after.entries()) {
      const text = line.text.trim();
      if (take(old, steady(text))) {
        if (shifted.has(position)) {
          added++;
          out.push(`> moved: ${clip(text, 160)} (now ${position ? 'after ' + clip(after[position - 1].text.trim(), 60) : 'first'})`);
        }
        previousKept = text;
        continue;
      }
      added++;
      if (shorter?.get(line) === null) {
        previousKept = text;
        continue;
      }
      const part = partly(line);
      if (previousKept !== null && part !== '') out.push('@ after ' + clip(previousKept, 70));
      previousKept = null;
      if (part !== null) {
        if (part) out.push(part);
        else {
          added--;
          previousKept = text;
        }
        continue;
      }
      const changed = line.id && oldIds.has(line.id);
      if (changed) changedIds.add(line.id);
      out.push((changed ? '~ ' : '+ ') + (shorter?.get(line).trim() ?? text));
    }
    const gone = removed.filter(line => !line.id || !changedIds.has(line.id));
    if (scrolled && gone.length) out.push(`-- ${gone.length} earlier lines scrolled out of view`);
    else if (gone.length) {
      const names = gone.map(line => clip(line.text.replace(FORGED_ID, '').replace(/\s+/g, ' ').trim(), 60)).filter(Boolean);
      out.push('- ' + names.slice(0, names.length > 8 ? 5 : 8).join(' · ') + (names.length > 8 ? ` · and ${names.length - 5} more lines` : ''));
    }
    if (!added && !gone.length && moved.length) {
      added = moved.length;
      out.push('the order of the lines changed:', ...after.map(line => line.text));
    }
    return { out, added, removed: gone.length };
  };

  const outOfReach = element => {
    if (!element.checkVisibility({ visibilityProperty: true })) return false;
    const box = element.getBoundingClientRect();
    if (box.width < 4 || box.height < 4 || (box.top < innerHeight && box.left < innerWidth) || box.bottom <= 0 || box.right <= 0) return false;
    let floats = false;
    for (let node = element; node; node = node.parentElement || node.getRootNode().host) {
      const style = getComputedStyle(node);
      const root = node === document.body || node === document.documentElement;
      if (floats && style.position === 'static' && style.transform === 'none') continue;
      const inner = node !== element && !root;
      floats = style.position === 'absolute';
      if (inner) {
        if (/auto|scroll|overlay/.test(style.overflowY + style.overflowX) && (node.scrollHeight > node.clientHeight + 8 || node.scrollWidth > node.clientWidth + 8)) return false;
        const around = node.getBoundingClientRect();
        if (/hidden|clip/.test(style.overflowY + style.overflowX) && (around.bottom <= box.top || around.right <= box.left)) return false;
      }
      if (style.position === 'fixed') return true;
    }
    const whole = getComputedStyle(document.documentElement).overflowY;
    return /hidden|clip/.test(whole) || (whole === 'visible' && !!document.body && /hidden|clip/.test(getComputedStyle(document.body).overflowY));
  };
  const takeOutside = () => {
    cache = newCache();
    const found = new Set();
    for (const { node } of store.journal) {
      const start = node.deref();
      let element = start?.nodeType === 1 ? start : start?.parentElement;
      if (!element?.isConnected || !outOfReach(element)) continue;
      const inside = [...element.querySelectorAll('*')].filter(each => roleOf(each) || hasClickListener(each)).slice(0, 8);
      if (inside.length) inside.forEach(each => found.add(each));
      else {
        while (element && !roleOf(element) && !hasClickListener(element) && getComputedStyle(element).cursor !== 'pointer' && element.parentElement !== document.body) element = element.parentElement;
        if (element && outOfReach(element)) found.add(element);
      }
    }
    return [...found].slice(0, 8).map(element => {
      const role = roleOf(element) || 'clickable';
      const entry = { element, role, name: nameOf(element, role) || clip(clean(element.innerText), 80), box: boxOf(element) };
      assignIds([entry], true);
      return renderEntry(entry, '');
    });
  };

  const takeVanished = lines => {
    const squash = text => text.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    const wordsOf = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const shown = [document.body?.innerText || '', ...lines.map(line => line.text)].join('\n');
    const present = squash(shown);
    const all = wordsOf(shown);
    const stands = text => {
      const wanted = wordsOf(text).slice(0, 12);
      return wanted.length > 2 && all.some((word, start) => {
        if (word !== wanted[0]) return false;
        let at = start;
        return wanted.slice(1).every(next => {
          const step = all.slice(at + 1, at + 5).indexOf(next);
          at += step + 1;
          return step >= 0;
        });
      });
    };
    const redrawn = node => node?.nodeType === 1 && !node.matches('[role=alert],[role=status],[aria-live]') && (!!node.querySelector('input:not([type=hidden]),select,textarea') || node.querySelectorAll(CONTROL_SELECTOR).length > 2);
    const news = node => node?.nodeType !== 1 || /toast|snack|notif|alert|message|flash|banner/i.test(node.getAttribute('class') || '') || node.matches('[role=alert],[role=status],[aria-live]');
    const part = node => node?.nodeType === 1 && (node.matches('[role=option],[role=listbox],[role=menu],[role=menuitem],li,ul') || !!node.querySelector('h1,h2,h3,h4,[role=heading],[role=option],button,a[href],[role=button]'));
    const vanished = store.journal.filter(({ node }) => !node.deref()?.isConnected && !redrawn(node.deref()) && (news(node.deref()) || !part(node.deref()))).map(({ text }) => text).filter(text => squash(text) && !present.includes(squash(text).slice(0, 30)) && !stands(text));
    store.journal = [];
    return [...new Set(vanished)].slice(-6).map(text => clip(text, 140));
  };

  const SPARED = 300;
  const spoken = text => text.replace(/<[^<>\s]*>/g, ' ').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const withoutGiven = (lines, given) => {
    const all = ` ${spoken(given.replace(FORGED_ID, ' '))} `;
    let at = 0;
    const isGiven = text => {
      const wanted = spoken(text.replace(/^img "/, ''));
      if (!wanted) return false;
      let found = all.indexOf(` ${wanted} `, at);
      if ((found < 0 || found - at > 80) && wanted.length < 24) return false;
      if (found < 0) found = all.indexOf(` ${wanted} `);
      if (found < 0) return false;
      at = found + wanted.length + 1;
      return true;
    };
    const items = lines.map(line => {
      const indent = line.text.length - line.text.trimStart().length;
      const heading = /^#+ /.test(line.text.trim());
      const pieces = line.pieces || [line.text.trim()];
      const holds = pieces.some(piece => /\[(f\d+)?e\d+\]/.test(piece));
      if (line.structure) return { line, indent, group: !holds, text: line.text };
      if (!holds) return { line, indent, heading, group: heading && isGiven(line.text), text: heading || !isGiven(line.pieces ? pieces.join(' ') : line.text) ? line.text : null };
      const left = [];
      pieces.forEach((piece, position) => {
        const control = /^\[(?:f\d+)?e\d+\]/.test(piece);
        const known = isGiven(control ? /"([^"]*)"/.exec(piece)?.[1] || '' : piece);
        if (control || !position || !known) left.push(piece);
        else if (left.at(-1) !== '…') left.push('…');
      });
      return { line, indent, text: left.includes('…') ? ' '.repeat(indent) + left.join(' ') : line.text };
    });
    for (let position = items.length - 1; position >= 0; position--) {
      const { group, heading, indent } = items[position];
      if (!group) continue;
      let used = false;
      let held = heading;
      for (let next = position + 1; next < items.length && !used; next++) {
        const other = items[next];
        if (heading ? other.indent < indent || (other.heading && other.indent <= indent) : other.indent <= indent) break;
        held = true;
        used = other.text !== null;
      }
      if (held && !used) items[position].text = null;
    }
    return new Map(items.map(({ line, text }) => [line, text]));
  };

  const LAYER = 'dialog[open],[aria-modal=true],[role=dialog],[role=alertdialog],[role=menu],[role=listbox]';
  const layerKind = element => {
    const role = explicitRole(element);
    return role === 'menu' ? 'menu' : role === 'listbox' ? 'list' : element === store.modal || element.matches(DIALOG) ? 'dialog' : 'popover';
  };
  const layerTitle = element => {
    const heading = [...element.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].find(each => each.checkVisibility({ visibilityProperty: true }) && clean(each.innerText));
    return clean(textOfIds(element, 'aria-labelledby') || element.getAttribute('aria-label') || heading?.innerText);
  };
  const isLayerShown = element => element.isConnected && element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && areaOf(intersect(reachBox(element), { left: 0, top: 0, right: innerWidth, bottom: innerHeight })) > 400;
  const floats = element => {
    if (element.matches(':modal,:popover-open')) return true;
    for (let node = element, climbs = 0; node && node !== document.body && climbs < 5; node = composedParent(node), climbs++) if (/fixed|absolute/.test(styleOf(node).position)) return true;
    return false;
  };
  const layersBeside = element => {
    const box = reachBox(element);
    const [across, down] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    return new Set([[box.left + 4, box.bottom + 14], [across, box.bottom + 14], [box.right - 4, box.bottom + 14], [box.left + 4, box.top - 14], [across, box.top - 14], [box.right + 14, down], [box.left - 14, down]].map(point => topLayer(...point)).filter(layer => layer && !composedContains(layer, element)));
  };
  addEventListener('pointerdown', event => {
    const target = event.composedPath()[0];
    store.pressed = target?.nodeType === 1 ? { element: target, beside: layersBeside(target) } : null;
  }, true);
  const noteLayers = step => {
    const modal = openModal({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });
    const shown = new Set([...document.querySelectorAll(LAYER)].filter(element => isLayerShown(element) && floats(element)));
    if (modal) shown.add(modal);
    if (step && store.pressed?.element.isConnected) for (const layer of layersBeside(store.pressed.element)) {
      if (!store.pressed.beside.has(layer) && ![...shown].some(other => composedContains(layer, other) || composedContains(other, layer)) && areaOf(boxOf(layer)) < 0.7 * innerWidth * innerHeight && layer.querySelector(CONTROL_SELECTOR) && layerTitle(layer)) shown.add(layer);
    }
    const label = element => `${layerKind(element)}|${layerTitle(element)}`;
    const known = store.layers;
    const lost = new Map([...known].filter(([element]) => !element.isConnected).map(([, each]) => [each.label, each.step]));
    store.layers = new Map([...known].filter(([element, each]) => !shown.has(element) && each.label.startsWith('popover|') && isLayerShown(element)));
    for (const element of shown) {
      const name = label(element);
      store.layers.set(element, known.get(element) || { label: name, step: lost.get(name) ?? step });
    }
  };
  const layerLines = (modal, reply) => {
    const named = element => {
      const title = layerTitle(element);
      return title ? `the ${layerKind(element)} ${quote(title, 80)}` : `a ${layerKind(element)}`;
    };
    const out = [];
    for (const [element, each] of store.layers) if (each.step && element !== modal && isLayerShown(element)) out.push(`(step ${each.step} opened ${named(element)})`);
    const step = modal && store.layers.get(modal)?.step;
    if (modal) out.unshift(`(${step ? `step ${step} opened ${named(modal)}` : `${named(modal)} is open`}; the page behind it cannot be used until it closes)`);
    if (reply) for (const each of store.layers.values()) each.step = 0;
    return out;
  };

  const read = (options = {}) => {
    const started = performance.now();
    store.reads++;
    const result = scan(options);
    const { kept, notes } = settleReach(result);
    assignIds(kept);
    const lines = renderLines(result);
    const pending = { lines, tail: footer(result, notes), entries: kept, options, frames: result.frames, modal: !!result.modal };
    store.pending = pending;
    if (result.frames.length && options.frames !== false) {
      return { waiting: result.frames.map(({ clip: area, origin }, frame) => ({ frame, clip: area, origin })), ms: performance.now() - started };
    }
    return finish({}, started);
  };

  const finish = (childLines = {}, started = performance.now()) => {
    const { lines, tail, entries, options, modal } = store.pending;
    const all = [];
    for (const line of lines) {
      const inner = line.frame === undefined ? null : childLines[line.frame];
      const indent = ' '.repeat(line.text.length - line.text.trimStart().length + 1);
      if (line.frame !== undefined && inner === null) continue;
      all.push(line);
      for (const text of inner || []) all.push({ text: indent + text, id: /\[((?:f\d+)?e\d+)\]/.exec(text)?.[1] });
    }
    if (options.linesOnly) return { lines: all.map(line => line.text), ids: idMap(entries), ms: performance.now() - started };
    const outside = takeOutside();
    const vanished = takeVanished(all);
    const scroll = scrollY;
    const place = modal ? 'dialog' : 'page';
    const seen = store.seen[place];
    const before = seen && seen.path === location.origin + location.pathname && (!modal || store.lastPlace === 'dialog') ? seen.lines : null;
    const back = !modal && store.lastPlace === 'dialog' && before;
    store.lastPlace = place;
    let mode = 'full';
    let body = all.map(line => line.text).concat(tail);
    let short = null;
    const shorter = options.given && withoutGiven(all, options.given);
    const scrolled = Math.abs(scroll - store.lastScroll) > 4;
    if (shorter) short = all.map(line => shorter.get(line)).filter(text => text !== null).concat(tail);
    if (before && !options.full && !options.whole) {
      const { out, added, removed } = diffLines(before, all, scrolled);
      if (!added && !removed) {
        mode = 'same';
        const redrawn = !back && [...store.restyled].flatMap(element => [element, element.parentElement]).some(element => {
          if (!element) return false;
          if (!element.isConnected || /^(HTML|BODY|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(element.tagName) || !element.checkVisibility()) return false;
          const box = intersect(boxOf(element), { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
          return widthOf(box) * heightOf(box) > 2500;
        });
        body = [back ? '(the dialog is closed; the page is as it was before)' : redrawn ? '(no text or control on screen changed, but something moved or was redrawn; see:true shows it)' : options.since ? `(nothing on screen changed since ${options.since})` : options.busy ? '(the screen shows the same as in the last reply)' : '(nothing on screen changed)'];
        short = null;
      } else if (out.join('\n').length < body.join('\n').length * 0.85) {
        mode = 'delta';
        const whole = lines => (back ? ['(the dialog is closed; changes against the page before it opened)'] : []).concat(lines, tail.filter(line => !store.lastTail.includes(line)));
        body = whole(out);
        if (shorter) short = whole(diffLines(before, all, scrolled, shorter).out);
      }
    }
    const spared = !!short && body.join('\n').length - short.join('\n').length >= SPARED;
    if (spared) body = short;
    const layers = layerLines(modal && store.modal, options.reply);
    if (!options.reply) store.told = (body = layers.concat(body)).join('\n');
    const rest = options.shown && store.told.slice(store.told.lastIndexOf('\n', options.shown) + 1);
    store.restyled.clear();
    store.lastLines = all;
    store.lastTail = tail;
    store.lastScroll = scroll;
    store.seen[place] = { lines: all, path: location.origin + location.pathname };
    return { url: clip(location.href, 400).replace(FORGED_ID, '($1)'), title: clean(document.title), mode, text: body.join('\n'), rest, spared, layers, inDialog: modal, vanished, outside, ids: idMap(entries), ms: performance.now() - started };
  };
  const idMap = entries => {
    const map = {};
    for (const entry of entries) {
      const point = entry.point;
      map[entry.record.id] = { area: /^(canvas|map|drawing)$/.test(entry.role) ? { left: entry.visible.left, top: entry.visible.top, width: widthOf(entry.visible), height: heightOf(entry.visible) } : undefined, blind: (entry.role === 'canvas' || entry.role === 'map' || (!entry.name && !entry.container && !entry.plain && !hintOf(entry.element))) && point ? { left: entry.visible.left, top: entry.visible.top, width: widthOf(entry.visible), height: heightOf(entry.visible) } : undefined, role: entry.role, name: clip(entry.name, 200), row: entry.row || undefined, section: entry.section || undefined, inside: entry.record.inside, x: point ? Math.round(point[0]) : undefined, y: point ? Math.round(point[1]) : undefined, covered: entry.blocker !== undefined || undefined };
    }
    return map;
  };

  const repeats = element => {
    const own = clean(element.innerText || element.value || '').length + 2;
    for (let node = element.parentElement, climbs = 0; node?.parentElement && node !== document.body && climbs < 9; node = node.parentElement, climbs++) {
      if ([...node.parentElement.children].some(other => other !== node && other.tagName === node.tagName && other.classList[0] === node.classList[0] && other.querySelector(element.tagName)) && clean(node.innerText).length > own) return true;
    }
    return false;
  };
  const resolve = id => {
    const record = store.records.get(id);
    if (!record) throw new Error(`${id} is not on this page, it was on an earlier one`);
    let element = record.element.deref();
    const label = `${id} (${record.role} ${quote(record.name, 50)})`;
    if (record.replacedBy) throw new Error(`${label} now belongs to ${quote(record.replacedBy.row, 50)}; read the page again`);
    if (!element?.isConnected) {
      readAgain(record);
      if (record.replacedBy) throw new Error(`${label} now belongs to ${quote(record.replacedBy.row, 50)}; read the page again`);
      element = record.element.deref();
      if (!element?.isConnected) throw new Error(`${label} is gone from the page`);
      return element;
    }
    cache = newCache();
    if (mayHavePassed(record, element, nameOf(element, record.role))) {
      readAgain();
      if (record.replacedBy) throw new Error(`${label} is gone, its place was taken by ${quote(record.replacedBy.row, 50)}`);
      return record.element.deref();
    }
    if (record.role !== 'scroll' && record.role !== 'heading' && record.row && !element.isContentEditable && !element.matches(CODE_BOX)) {
      cache = newCache();
      const letters = text => (text || '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const line = /^(row|listitem)$/.test(record.role) ? rowLabel(element) : '';
      const name = line && letters(line) === letters(record.name) ? line : nameOf(element, record.role);
      const row = rowContext(element, name);
      if (isItself(record, name, element.getAttribute('href') || '')) return element;
      const [short, long] = [row || '', record.row].map(text => text.replace(/…$/, '')).sort((one, other) => one.length - other.length);
      if (short.length >= 12 && long.startsWith(short) && !/[\p{L}\p{N}]/u.test(long[short.length] || ' ')) return element;
      const moved = row !== record.row && repeats(element) && !stillIn(element, record.row) && !isEdited(record, row, element, name);
      const wordy = text => letters(text.replace(record.role === 'tab' ? /\d+/g : /[([]\s*\d[^()[\]]*[)\]]/g, ' '));
      const counts = /\p{L}/u.test(name) && wordy(name) === wordy(record.name) && ![...element.getRootNode().querySelectorAll(element.tagName)].some(other => other !== element && roleOf(other) === roleOf(element) && wordy(nameOf(other, record.role)) === wordy(name));
      if (row && moved && !counts && letters(name) !== letters(record.name)) throw new Error(`${label} was reused for ${quote(row, 50)}; read the page again`);
      if (row && moved && (element.getAttribute('href') || '') !== record.href) throw new Error(`${label} was reused for ${quote(row, 50)}; read the page again`);
      const twins = () => [...element.getRootNode().querySelectorAll(element.tagName)].some(other => other !== element && roleOf(other) === roleOf(element) && nameOf(other, record.role) === record.name && other.checkVisibility());
      if (row && moved && row !== record.told && !record.href && twins()) {
        record.told = row;
        throw new Error(`${label} is now in ${quote(row, 50)}, not ${quote(record.row, 50)}; if that is the one you mean, use it again`);
      }
    }
    return element;
  };
  const point = (id, idle) => {
    const element = resolve(id);
    const record = store.records.get(id);
    if (!idle && element.matches(':disabled')) throw new Error(`${id} is disabled`);
    const small = box => widthOf(box) < 4 || heightOf(box) < 4 || box.right + scrollX <= 0 || box.bottom + scrollY <= 0;
    const label = element.labels && (small(boxOf(element)) || !element.checkVisibility({ visibilityProperty: true })) && [...element.labels].find(each => each.checkVisibility({ visibilityProperty: true }) && !small(reachBox(each)));
    const shell = shellOf(element);
    const target = record.target?.deref()?.isConnected ? record.target.deref() : label || shell || element;
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const locate = () => {
      frameOffsets = new Map();
      const box = reachBox(target);
      const entry = { element, target: record.target?.deref() || label || shell || undefined, box, visible: intersect(box, viewport), offset: offsetOf(target.ownerDocument) };
      return isSeen(entry.visible) ? probe(entry) : { point: null, away: true };
    };
    let found = locate();
    for (const [block, inline] of [['center', 'nearest'], ['center', 'center'], ['end', 'end'], ['start', 'start']]) {
      if (found.point) break;
      (target.tagName === 'AREA' ? pictureOf(target) : target)?.scrollIntoView({ block, inline, behavior: 'instant' });
      found = locate();
    }
    if (!found.point && found.blocker && target.ownerDocument !== document && found.blocker.ownerDocument === document) {
      const [box, bar] = [reachBox(target), reachBox(found.blocker)];
      if (heightOf(bar) < innerHeight * 0.7) window.scrollBy({ top: bar.top <= 4 ? box.top - bar.bottom - 12 : box.bottom - bar.top + 12, behavior: 'instant' });
      found = locate();
    }
    if (found.point) return found.point;
    if (found.away && outOfReach(target)) throw new Error(`${id} is drawn outside the window, where no scrolling reaches it`);
    if (found.away) throw new Error(`${id} has no visible area`);
    if (found.blocker && composedContains(found.blocker, element) && handsDown(element, found.blocker)) {
      const box = intersect(reachBox(target), viewport);
      return middleOf(box);
    }
    if (found.blocker && composedContains(found.blocker, element)) throw new Error(`${id} ignores clicks`);
    throw new Error(`${id} is covered by ${describeBlocker(found.blocker)}`);
  };

  const find = query => {
    cache = newCache();
    const wanted = clean(query).toLowerCase().split(' ').filter(Boolean);
    const out = [];
    const visit = root => {
      for (const element of root.querySelectorAll('*')) {
        if (out.length >= 40) return;
        const inner = innerRoot(element);
        if (inner) visit(inner);
        const role = roleOf(element) || (hasClickListener(element) ? 'clickable' : '');
        if (!CONTROL_ROLES.has(role) || !element.checkVisibility({ visibilityProperty: true })) continue;
        const name = nameOf(element, role);
        const row = rowContext(element, name);
        const haystack = (name + ' ' + row + ' ' + (name ? '' : hintOf(element))).toLowerCase();
        if (!wanted.every(word => haystack.includes(word))) continue;
        const entry = { element, role, name, box: boxOf(element) };
        assignIds([entry], true);
        out.push(renderEntry(entry, row));
      }
    };
    visit(document);
    return out;
  };

  const suspectHosts = again => {
    const found = [];
    let repeats = 0;
    const visit = root => {
      for (const element of root.querySelectorAll('*')) {
        const inner = shadowOf(element);
        if (inner) {
          visit(inner);
          continue;
        }
        const framed = element.tagName === 'IFRAME' && sameOriginDocument(element);
        if (framed) {
          visit(framed);
          continue;
        }
        const custom = element.localName.includes('-');
        const body = element.tagName === 'BODY';
        const hollow = body || /^(DIV|SPAN|SECTION|ARTICLE|ASIDE|MAIN|HEADER|FOOTER|NAV|P)$/.test(element.tagName) && !element.firstChild;
        if (!custom && !hollow) continue;
        const box = element.getBoundingClientRect();
        if (box.bottom < 0 || box.top > (element.ownerDocument.defaultView?.innerHeight ?? innerHeight) || box.width * box.height < 100) continue;
        if (hollow && !custom && (box.height < 14 || box.width < 14)) continue;
        if (store.probedHosts.has(element) && !(again && (body || (hollow && box.width >= 100 && box.height >= 40)) && ++repeats <= 8)) continue;
        store.probedHosts.add(element);
        found.push(element);
        if (found.length >= 150) return;
      }
    };
    visit(document);
    return found;
  };
  const listenerRoots = () => {
    if (store.listenedAt === store.mutations) return [];
    store.listenedAt = store.mutations;
    const roots = [document];
    const visit = root => {
      for (const element of root.querySelectorAll('*')) {
        if (roots.length >= 150) return;
        const inner = innerRoot(element);
        if (!inner) continue;
        const box = element.getBoundingClientRect();
        if (box.bottom >= 0 && box.top <= innerHeight) roots.push(inner);
        visit(inner);
      }
    };
    visit(document);
    return roots;
  };
  const addClosedRoot = (host, root) => {
    store.closedRoots.set(host, root);
    observe(root);
  };

  const settle = (quiet = 80, cap = 900, already = false) => new Promise(done => {
    const started = performance.now();
    const check = () => {
      const now = performance.now();
      if (now - (already ? store.lastMutation : Math.max(store.lastMutation, started)) >= quiet || now - started >= cap) done(now - started);
      else setTimeout(check, 15);
    };
    if (already) check();
    else setTimeout(check, 15);
  });

  globalThis.pageReader = {
    read,
    finish,
    find,
    point,
    resolve,
    settle,
    markListeners,
    suspectHosts,
    listenerRoots,
    addClosedRoot,
    frameElement: index => store.pending.frames[index].element,
    setPrefix: prefix => {
      store.prefix = prefix;
    },
    lastId: () => store.nextId,
    startAt: (number, edge, beyond) => {
      Object.assign(store, { edge, beyond });
      store.nextId = Math.max(store.nextId, number);
    },
    mutations: () => store.mutations,
    noteLayers,
    forgetVanished: () => {
      store.journal = [];
    },
    lastMutation: () => store.lastMutation,
    wasListed: test => [...store.records.values()].some(test),
    listed: test => [...store.records.values()].filter(test),
    holdRow: element => {
      cache = newCache();
      store.heldRows = [];
      for (let node = element, climbs = 0; node && climbs < 9 && !/^(BODY|MAIN|NAV|HTML)$/.test(node.tagName); node = composedParent(node), climbs++) if (isRepeated(node)) store.heldRows.push(new WeakRef(node));
    },
    settleRow: () => {
      const rows = (store.heldRows || []).map(each => each.deref()).filter(each => each?.isConnected);
      store.heldRows = [];
      if (!rows.length) return;
      cache = newCache();
      for (const record of store.records.values()) {
        const element = record.element.deref();
        if (!record.row || record.replacedBy || !element?.isConnected || !rows.some(row => composedContains(row, element))) continue;
        unindex(record);
        record.row = rowContext(element, record.name);
        index(record);
      }
    },
    tools: {
      itemsOf, middleOf, innerRoot, offsetOf, pictureOf, clean, clip, sectionOf, tipOf, aroundOf, gatherText, roleOf, nameOf, groupLabel, rowContext, rowLabel, hintOf, shadowOf, composedParent, composedContains, sameOriginDocument, styleOf, boxOf, reachBox, hitAt, steadily, accepts, isOn, toggleKind, looksLinked, LOOSE_LINK, MAP_BOX,
    hasMenu, hasClickListener, renderEntry, isMasked, CODE_BOX, inCode, isSplitter, isRoving, handsDown, CONTROL_ROLES, CONTROL_SELECTOR, SKIP_TAGS, TOGGLE_ROLES, TEXT_INPUT_ROLES, textOfIds, isBoard, childrenOf, shellOf,
      freshCache: () => {
        cache = newCache();
        frameOffsets = new Map();
      },
      companionsOf, isCardVeil, dropdownOf, popupBy, foldOf, drawnOff,
      riders: modal => ridersOver(modal, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }),
      modal: () => openModal({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }),
      record: id => store.records.get(id),
      refresh: id => {
        const record = store.records.get(id);
        const element = record?.element.deref();
        if (!element?.isConnected) return;
        unindex(record);
        record.row = rowContext(element, record.name);
        record.href = element.getAttribute('href') || '';
        index(record);
      },
      bless: id => {
        const element = store.records.get(id)?.element.deref();
        if (!element?.isConnected) return;
        cache = newCache();
        const row = rowHolder(element, store.records.get(id).name);
        for (const record of store.records.values()) {
          const other = record.element.deref();
          if (!other?.isConnected || !(other === element || (row && composedContains(row, other)))) continue;
          unindex(record);
          record.row = rowContext(other, record.name);
          record.section = record.row ? '' : sectionOf(other, record.name);
          record.around = aroundOf(other, record.name);
          index(record);
        }
      },
      idFor: (element, role, name, target, alone) => {
        if (element.ownerDocument !== document) observe(element.ownerDocument);
        let known = store.byElement.get(element);
        if (known && !known.replacedBy && known.role === role && mayHavePassed(known, element, nameOf(element, role))) {
          readAgain();
          known = store.byElement.get(element);
        }
        if (known && !known.replacedBy && known.role === role && known.row && known.name !== name && known.name !== nameOf(element, role)) {
          try {
            resolve(known.id);
          } catch (error) {
            if (!/ was reused for /.test(error.message)) throw error;
            unindex(known);
            known.replacedBy = { row: rowContext(element, nameOf(element, role)) || name, name };
            store.byElement.delete(element);
          }
        }
        if (known && !known.replacedBy && known.role === role) return known.id;
        const entry = { element, role, name, target };
        assignIds([entry], !alone);
        return entry.record.id;
      },
      atSpot,
      stateOf,
      sameSpot,
      stoodBeside: (element, record) => {
        const other = store.byElement.get(element);
        return !!other && other !== record && other.born <= record.seen;
      },
      rebind: (id, element) => {
        const record = store.records.get(id);
        if (record.inside !== isInside(element)) throw new Error(`${id} (${record.role} ${quote(record.name || record.row || record.around || '', 50)}) is gone from the page`);
        unindex(record);
        record.element = new WeakRef(element);
        record.target = undefined;
        index(record);
        store.byElement.set(element, record);
      },
    },
  };
})();
