(() => {
  if (globalThis.pageDev) return;
  const T = pageReader.tools;
  const squeeze = text => String(text || '').replace(/\s+/g, ' ').trim();
  const short = (text, size = 40) => (squeeze(text).length > size ? squeeze(text).slice(0, size - 1) + '…' : squeeze(text));
  const tag = (element, escape = name => name) => {
    if (!element) return 'nothing';
    const classes = [...element.classList].filter(name => !/^css-|^sc-|:|\[/.test(name)).slice(0, 2).map(name => '.' + escape(name)).join('');
    return element.localName + (element.id ? '#' + escape(element.id) : classes);
  };
  const named = element => {
    const text = short(element.getAttribute?.('aria-label') || element.innerText || element.value || element.getAttribute?.('alt') || '', 36);
    return tag(element) + (text ? ` "${text}"` : '');
  };
  const parentOf = element => element.parentElement || element.getRootNode().host || null;
  const everything = () => {
    const out = [];
    const walk = root => {
      for (const element of root.querySelectorAll('*')) {
        out.push(element);
        const shadow = T.shadowOf(element);
        if (shadow) walk(shadow);
      }
    };
    walk(document);
    return out;
  };
  const drawn = element => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const selectorOf = element => {
    const parts = [];
    for (let node = element; node && parts.length < 5; node = parentOf(node)) {
      const twins = node.parentElement ? [...node.parentElement.children].filter(other => tag(other) === tag(node)) : [];
      parts.unshift(tag(node, CSS.escape) + (twins.length > 1 ? `:nth-of-type(${[...node.parentElement.children].filter(other => other.localName === node.localName).indexOf(node) + 1})` : ''));
      if (document.querySelectorAll(parts.join(' > ')).length === 1) break;
    }
    return parts.join(' > ');
  };

  const overflow = () => {
    const root = document.documentElement;
    const view = root.clientWidth;
    const wide = Math.max(root.scrollWidth, document.body?.scrollWidth || 0);
    const style = getComputedStyle(root);
    const bodyStyle = document.body && getComputedStyle(document.body);
    const cut = /hidden|clip/.test(style.overflowX + (bodyStyle?.overflowX || ''));
    if (wide <= view + 1) return null;
    const boxes = new Map();
    const textRight = element => Math.max(-Infinity, ...[...element.childNodes].filter(node => node.nodeType === 3 && node.data.trim()).map(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect().right;
    }));
    const escaping = [];
    for (const element of everything()) {
      const box = element.getBoundingClientRect();
      const right = Math.max(box.right, textRight(element)) + scrollX;
      if (right <= view + 1 || !box.width || !drawn(element)) continue;
      let held = getComputedStyle(element).position === 'fixed';
      for (let node = parentOf(element); node && node !== root && node !== document.body && !held; node = parentOf(node)) held = /auto|scroll|hidden|clip/.test(getComputedStyle(node).overflowX);
      if (held) continue;
      boxes.set(element, right);
      escaping.push(element);
    }
    const inner = element => {
      const style = getComputedStyle(element);
      return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    };
    const textEnd = element => Math.max(0, ...[...element.childNodes].filter(node => node.nodeType === 3 && node.data.trim()).map(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect().width;
    }));
    const forces = element => {
      const width = element.getBoundingClientRect().width;
      const parent = parentOf(element);
      if (parent && boxes.has(parent) && width <= view) return false;
      if (/^(img|video|canvas|iframe|svg|table|pre|input|select|textarea|object|embed)$/.test(element.localName) && width > view) return true;
      if (textEnd(element) > view) return true;
      if (parseFloat(getComputedStyle(element).minWidth) > view) return true;
      return !!parent && !(/grid/.test(getComputedStyle(parent).display) && [...parent.children].some(other => other !== element && [other, ...other.querySelectorAll('*')].some(each => textEnd(each) > view))) && width > view && inner(parent) > 0 && width > inner(parent) + 1 && !/inline/.test(getComputedStyle(element).display);
    };
    const strong = escaping.filter(forces);
    const stretched = element => /grid/.test(getComputedStyle(parentOf(element) || element).display) && strong.some(other => parentOf(element).contains(other));
    const edges = escaping.filter(element => !boxes.has(parentOf(element)) && !stretched(element) && !strong.includes(element) && !strong.some(other => element.contains(other)));
    const causes = [...strong.filter(element => !strong.some(other => other !== element && element.contains(other) && element.localName !== 'table')), ...edges];
    const lines = causes.sort((a, b) => boxes.get(b) - boxes.get(a)).slice(0, 8).map(element => {
      const box = element.getBoundingClientRect();
      const { whiteSpace, width, minWidth, position } = getComputedStyle(element);
      return `${named(element)} is ${Math.round(Math.max(box.width, textEnd(element)))} px wide and ends at ${Math.round(boxes.get(element))}${/nowrap|pre$/.test(whiteSpace) && element.innerText ? ' (white-space: ' + whiteSpace + ')' : ''}${minWidth !== 'auto' && minWidth !== '0px' ? ` (min-width ${minWidth})` : ''}${position === 'absolute' ? ' (position: absolute)' : ''}`;
    });
    return { view, wide, cut, lines, more: Math.max(0, causes.length - 8) };
  };

  const rgba = text => {
    const canvas = rgba.canvas ||= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    if (/^rgba?\([\d., ]+\)$/.test(text)) {
      const numbers = text.match(/[\d.]+/g).map(Number);
      return [numbers[0], numbers[1], numbers[2], numbers[3] ?? 1];
    }
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = text;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => [0, 1, 2].map(index => top[index] * top[3] + under[index] * (1 - top[3])).concat(1);
  const luminance = color => {
    const [r, g, b] = color.map(value => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const hex = color => '#' + color.slice(0, 3).map(value => Math.round(value).toString(16).padStart(2, '0')).join('');
  const contrast = (element, part) => {
    const layers = [];
    let picture = false;
    let opacity = 1;
    for (let node = element; node; node = parentOf(node)) {
      const style = getComputedStyle(node);
      opacity *= +style.opacity;
      if (style.backgroundImage !== 'none') picture = true;
      const color = rgba(style.backgroundColor);
      if (color[3]) layers.push([color, node]);
      if (color[3] === 1 || picture) break;
    }
    const dark = matchMedia('(prefers-color-scheme: dark)').matches && /dark/.test(getComputedStyle(document.documentElement).colorScheme);
    const back = layers.reduceRight((under, [color]) => over(color, under), dark ? [18, 18, 18, 1] : [255, 255, 255, 1]);
    const style = getComputedStyle(element, part);
    const ink = rgba(style.color);
    const front = over([ink[0], ink[1], ink[2], ink[3] * opacity * (part ? +style.opacity : 1)], back);
    const [one, two] = [luminance(front), luminance(back)];
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && +style.fontWeight >= 700);
    return { ratio: (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05), ink: hex(front), back: hex(back), from: layers.at(-1)?.[1] || null, picture, large, size };
  };

  const OWN_LAYER = style => {
    if (style.position === 'fixed' || style.position === 'sticky') return `position: ${style.position}`;
    if (style.position !== 'static' && style.zIndex !== 'auto') return `z-index: ${style.zIndex}`;
    if (style.transform !== 'none') return 'transform';
    if (style.filter !== 'none') return 'filter';
    if (style.backdropFilter && style.backdropFilter !== 'none') return 'backdrop-filter';
    if (+style.opacity < 1) return 'opacity';
    if (style.isolation === 'isolate') return 'isolation';
    if (style.mixBlendMode !== 'normal') return 'mix-blend-mode';
    if (/transform|opacity|filter/.test(style.willChange)) return 'will-change';
    if (/paint|layout|strict|content/.test(style.contain)) return 'contain';
    if (style.perspective !== 'none') return 'perspective';
    return '';
  };
  const layerReason = element => {
    const style = getComputedStyle(element);
    const parent = parentOf(element) && getComputedStyle(parentOf(element));
    if (style.zIndex !== 'auto' && parent && /flex|grid/.test(parent.display)) return `z-index: ${style.zIndex}`;
    return OWN_LAYER(style);
  };
  const layers = element => {
    const out = [];
    for (let node = element; node && node !== document.documentElement; node = parentOf(node)) if (layerReason(node)) out.unshift(node);
    return out;
  };
  const explainCover = (element, cover) => {
    const [mine, theirs] = [layers(element), layers(cover)];
    let index = 0;
    while (mine[index] && mine[index] === theirs[index]) index++;
    const word = node => (node ? `${tag(node)} (${layerReason(node)}${/z-index/.test(layerReason(node)) ? '' : ', z-index ' + getComputedStyle(node).zIndex})` : 'the page itself, no layer of its own');
    const inner = mine.slice(index + 1).filter(node => getComputedStyle(node).zIndex !== 'auto').map(node => `the z-index ${getComputedStyle(node).zIndex} of ${tag(node)} only counts inside ${tag(mine[index])}`);
    return `layers: this one is in ${word(mine[index])}, the cover in ${word(theirs[index])}${mine[index] && theirs[index] && getComputedStyle(mine[index]).zIndex === getComputedStyle(theirs[index]).zIndex ? '; equal, so the later one in the document wins' : ''}${inner.length ? '; ' + inner.join('; ') : ''}`;
  };
  const deepAt = (x, y) => {
    let hit = document.elementFromPoint(x, y);
    for (let shadow = hit && T.shadowOf(hit); shadow; shadow = T.shadowOf(hit)) {
      const inner = shadow.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  const holds = (outer, inner) => {
    for (let node = inner; node; node = parentOf(node)) if (node === outer) return true;
    return false;
  };
  const coverOf = element => {
    const box = element.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
    const hit = deepAt(x, y);
    if (!hit || holds(element, hit) || holds(hit, element) || hit.closest?.('label')?.control === element) return null;
    return hit;
  };
  const target = ({ id, css, at }) => {
    if (id) return pageReader.resolve(id);
    if (at) return deepAt(at[0], at[1]);
    const found = [];
    for (const root of [document, ...everything().map(T.shadowOf).filter(Boolean)]) found.push(...root.querySelectorAll(css));
    if (!found.length) throw new Error(`nothing matches the CSS selector ${css}`);
    return found.find(drawn) || found[0];
  };

  const inspect = where => {
    T.freshCache();
    const element = target(where);
    if (!element) throw new Error('there is nothing at that point');
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const lines = [];
    const role = T.roleOf(element) || '';
    const count = where.css ? document.querySelectorAll(where.css).length : 0;
    lines.push(`${named(element)}${role ? ` (${role} "${short(T.nameOf(element, role), 60)}")` : ''}${count > 1 ? `, first of ${count} matches` : ''}`);
    lines.push(`selector: ${selectorOf(element)}`);
    const sides = `${Math.round(box.left)},${Math.round(box.top)} to ${Math.round(box.right)},${Math.round(box.bottom)}`;
    const away = box.bottom < 0 ? 'above the screen' : box.top > document.documentElement.clientHeight ? 'below the screen' : box.right < 0 ? 'left of the screen' : box.left > document.documentElement.clientWidth ? 'right of the screen' : box.right > document.documentElement.clientWidth + 1 ? 'sticks out on the right' : 'on screen';
    lines.push(`box: ${Math.round(box.width * 10) / 10}×${Math.round(box.height * 10) / 10} px, ${sides}, window ${document.documentElement.clientWidth}×${document.documentElement.clientHeight}, ${away}`);
    if (!drawn(element)) {
      let why = '';
      for (let node = element; node && !why; node = parentOf(node)) {
        const each = getComputedStyle(node);
        if (each.display === 'none') why = `${tag(node)} has display: none`;
        else if (+each.opacity === 0) why = `${tag(node)} has opacity: 0`;
        else if (each.visibility !== 'visible' && node === element) why = `visibility: ${each.visibility}`;
      }
      lines.push(`NOT VISIBLE: ${why || (box.width && box.height ? 'hidden by its styles' : 'it has no size')}`);
    }
    const cover = drawn(element) ? coverOf(element) : null;
    if (cover) lines.push(`COVERED at its centre by ${named(cover)}; ${explainCover(element, cover)}`);
    for (let node = parentOf(element); node && node !== document.documentElement; node = parentOf(node)) {
      const each = getComputedStyle(node);
      if (!/auto|scroll|hidden|clip/.test(each.overflowX + each.overflowY)) continue;
      const frame = node.getBoundingClientRect();
      if (box.left < frame.left - 1 || box.right > frame.right + 1 || box.top < frame.top - 1 || box.bottom > frame.bottom + 1) lines.push(`cut off by ${tag(node)} (overflow ${each.overflow}), whose box is ${Math.round(frame.left)},${Math.round(frame.top)} to ${Math.round(frame.right)},${Math.round(frame.bottom)}`);
    }
    if (element.scrollWidth > element.clientWidth + 1 && element.clientWidth) lines.push(`its content is ${element.scrollWidth} px wide, ${element.scrollWidth - element.clientWidth} more than fits (overflow-x: ${style.overflowX})`);
    if (squeeze(element.innerText || element.value)) {
      const found = contrast(element);
      lines.push(`text: ${style.fontSize}/${style.lineHeight} ${style.fontWeight} ${style.fontFamily.split(',')[0]}, ${found.ink} on ${found.back}${found.picture ? ' (over a picture or gradient, contrast uncertain)' : ''}${found.from && found.from !== element ? ` from ${tag(found.from)}` : ''}, contrast ${found.ratio.toFixed(2)}${found.ratio < (found.large ? 3 : 4.5) ? ' TOO LOW' : ''}`);
    }
    const layout = ['display', 'position', 'zIndex', 'width', 'height', 'minWidth', 'maxWidth', 'margin', 'padding', 'flex', 'gap', 'gridTemplateColumns', 'overflow', 'whiteSpace', 'transform', 'opacity', 'pointerEvents', 'cursor'];
    const dull = { zIndex: 'auto', minWidth: 'auto', maxWidth: 'none', margin: '0px', padding: '0px', flex: '0 1 auto', gap: 'normal', gridTemplateColumns: 'none', overflow: 'visible', whiteSpace: 'normal', transform: 'none', opacity: '1', pointerEvents: 'auto', cursor: 'auto', position: 'static' };
    lines.push('styles: ' + layout.filter(name => style[name] !== dull[name] && !(name === 'minWidth' && style[name] === '0px')).map(name => `${name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())}: ${style[name]}`).concat(where.styles ? [].concat(where.styles).map(name => `${name}: ${style.getPropertyValue(name)}`) : []).join('; '));
    const attributes = [...element.attributes].filter(({ name }) => !/^(class|style|id)$/.test(name)).map(({ name, value }) => `${name}="${short(value, 60)}"`);
    if (attributes.length) lines.push('attributes: ' + attributes.slice(0, 14).join(' '));
    if (element.matches(':disabled')) lines.push('it is disabled');
    const reason = element.validity && !element.validity.valid ? element.validationMessage : '';
    if (reason) lines.push(`its value is not valid: ${reason}`);
    return lines;
  };

  const textOf = element => [...element.childNodes].filter(node => node.nodeType === 3).map(node => node.data).join(' ').trim();
  const audit = () => {
    T.freshCache();
    const found = [];
    const all = everything();
    const shown = all.filter(drawn);
    const wide = overflow();
    if (wide) found.push(`The page is ${wide.wide} px wide in a ${wide.view} px window${wide.cut ? ' (cut off, not scrollable)' : ', so it scrolls sideways'}:\n` + wide.lines.map(line => '  ' + line).join('\n'));
    const group = (title, list) => {
      if (list.length) found.push(`${title}:\n` + [...new Set(list)].slice(0, 15).map(line => '  ' + line).join('\n') + (list.length > 15 ? `\n  and ${list.length - 15} more` : ''));
    };
    const faint = [];
    let checked = 0;
    let lowest = null;
    let unsure = 0;
    for (const element of shown) {
      if (/^(script|style|option|title)$/.test(element.localName)) continue;
      const placeholder = element.matches('input,textarea') && element.placeholder && !element.value;
      if (!placeholder && !textOf(element) && !(element.matches('input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),textarea,select') && element.value)) continue;
      if (element.matches(':disabled')) continue;
      const each = contrast(element, placeholder ? '::placeholder' : undefined);
      if (each.picture) {
        unsure++;
        continue;
      }
      checked++;
      const label = placeholder ? `placeholder "${short(element.placeholder, 36)}" of ${tag(element)}` : named(element);
      if (!lowest || each.ratio < lowest.ratio) lowest = { ratio: each.ratio, label };
      if (each.ratio < (each.large ? 3 : 4.5)) faint.push(`${label}: ${each.ratio.toFixed(2)}, ${each.ink} on ${each.back}${each.from ? ` (${tag(each.from)})` : ''}`);
    }
    group('Text with too little contrast (needs 4.5, large text 3)', faint);
    const controls = shown.filter(element => element.matches('a[href],button,input,select,textarea,[role=button],[role=menuitem],[role=tab],[role=checkbox],[role=switch]'));
    group('Controls covered by something else', controls.map(element => [element, coverOf(element)]).filter(([, cover]) => cover).map(([element, cover]) => `${named(element)} is under ${named(cover)}; ${explainCover(element, cover)}`));
    group('Text that is cut off', shown.filter(element => textOf(element) && /hidden|clip/.test(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 1).map(element => `${named(element)}: ${element.scrollWidth} px of text in ${element.clientWidth} px${getComputedStyle(element).textOverflow === 'ellipsis' ? ' (ends in …)' : ''}`));
    group('Controls without a name', controls.filter(element => !T.nameOf(element, T.roleOf(element)) && element.type !== 'hidden').map(element => `${selectorOf(element)}`));
    group('Pictures that did not load', shown.concat(all.filter(element => element.localName === 'img' && !drawn(element))).filter(element => element.localName === 'img' && element.complete && !element.naturalWidth && element.getAttribute('src')).map(element => element.getAttribute('src').slice(0, 160)));
    group('Pictures without alt', shown.filter(element => element.localName === 'img' && !element.hasAttribute('alt')).map(element => (element.getAttribute('src') || '').slice(0, 120)));
    if (matchMedia('(pointer: coarse)').matches) group('Touch targets under 24 px', controls.filter(element => !(element.localName === 'a' && getComputedStyle(element).display === 'inline')).filter(element => element.getBoundingClientRect().width < 24 || element.getBoundingClientRect().height < 24).map(element => `${named(element)}: ${Math.round(element.getBoundingClientRect().width)}×${Math.round(element.getBoundingClientRect().height)}`));
    const ids = new Map();
    for (const element of document.querySelectorAll('[id]')) ids.set(element.id, (ids.get(element.id) || 0) + 1);
    group('Ids used more than once', [...ids].filter(([id, count]) => id && count > 1).map(([id, count]) => `#${id} ×${count}`));
    if (!document.querySelector('meta[name=viewport]')) found.push('There is no <meta name="viewport">, so phones show the desktop layout.');
    if (!document.documentElement.lang) found.push('<html> has no lang.');
    if (!found.length) found.push('nothing found: no sideways scrolling, low contrast, covered controls, cut-off text, missing names or broken pictures');
    if (lowest) found.push(`Contrast measured on ${checked} texts, lowest ${lowest.ratio.toFixed(2)} (${lowest.label})${unsure ? `; ${unsure} more over pictures or gradients were not` : ''}.`);
    return found;
  };

  const linesOf = root => {
    let text = '';
    const walk = node => {
      if (node.nodeType === 3) return void (text += node.data);
      if (node.nodeType !== 1 || /^(STYLE|SCRIPT|SVG|BUTTON)$/i.test(node.tagName)) return;
      const block = !/^(inline|contents)/.test(getComputedStyle(node).display);
      if (block) text += '\n';
      node.childNodes.forEach(walk);
      if (block) text += '\n';
    };
    walk(root);
    return text.replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
  };
  const overlay = () => {
    const vite = document.querySelector('vite-error-overlay');
    if (vite) {
      const read = name => squeeze(T.shadowOf(vite)?.querySelector(name)?.textContent);
      return [read('.message-body') || squeeze(T.shadowOf(vite)?.textContent), read('.file'), T.shadowOf(vite)?.querySelector('.frame')?.textContent.trimEnd()].filter(Boolean).join('\n').slice(0, 1500);
    }
    const next = document.querySelector('nextjs-portal');
    const box = next && T.shadowOf(next)?.querySelector('[role=dialog],[data-nextjs-dialog]');
    if (box) return linesOf(box).split(/\nCall Stack\b/)[0].slice(0, 1500);
    const frame = document.querySelector('#webpack-dev-server-client-overlay');
    if (frame) return (T.sameOriginDocument(frame)?.body?.innerText || 'the dev server shows an error').trim().slice(0, 1500);
    return '';
  };

  const watching = globalThis.pageVitals ||= (() => {
    const seen = { shifts: [], tasks: [], events: [], paint: {}, largest: null };
    const observe = (type, take, more) => {
      try {
        new PerformanceObserver(list => list.getEntries().forEach(take)).observe({ type, buffered: true, ...more });
      } catch {}
    };
    observe('layout-shift', entry => !entry.hadRecentInput && seen.shifts.push({ at: entry.startTime, value: entry.value, what: (entry.sources || []).map(source => source.node && source.node.nodeType === 1 ? tag(source.node) : '').filter(Boolean).slice(0, 3) }));
    observe('longtask', entry => seen.tasks.push({ at: entry.startTime, ms: entry.duration }));
    observe('paint', entry => (seen.paint[entry.name] = entry.startTime));
    observe('largest-contentful-paint', entry => (seen.largest = { at: entry.startTime, what: entry.element ? named(entry.element) : '', url: entry.url }));
    observe('event', entry => entry.interactionId && seen.events.push({ at: entry.startTime, ms: entry.duration, work: entry.processingEnd - entry.processingStart, wait: entry.processingStart - entry.startTime, name: entry.name, what: entry.target ? tag(entry.target) : '' }), { durationThreshold: 16 });
    return seen;
  })();
  const vitals = since => ({
    now: performance.now(), origin: performance.timeOrigin, url: location.href,
    shifts: watching.shifts.filter(each => each.at >= since), tasks: watching.tasks.filter(each => each.at >= since), events: watching.events.filter(each => each.at >= since), paint: watching.paint, largest: watching.largest,
    load: (([entry]) => entry && { first: entry.responseStart, dom: entry.domContentLoadedEventEnd, load: entry.loadEventEnd })(performance.getEntriesByType('navigation')),
    blocking: performance.getEntriesByType('resource').filter(entry => entry.renderBlockingStatus === 'blocking').map(entry => ({ url: entry.name, ms: Math.round(entry.duration) })),
  });

  const storage = ({ clear, set } = {}) => {
    if (clear) {
      localStorage.clear();
      sessionStorage.clear();
    }
    for (const [name, value] of Object.entries(set || {})) localStorage.setItem(name, typeof value === 'string' ? value : JSON.stringify(value));
    const list = store => Object.entries({ ...store }).map(([name, value]) => `  ${name} = ${short(value, 300)}`);
    return ['localStorage:', ...list(localStorage), 'sessionStorage:', ...list(sessionStorage)].join('\n');
  };
  const spotIn = (whole, { text, before, after, caret, which }) => {
    let spots = [];
    for (let at = whole.indexOf(text); at >= 0; at = whole.indexOf(text, at + 1)) if ((!before || whole.slice(0, at).endsWith(before)) && (!after || whole.slice(at + text.length).startsWith(after))) spots.push(at);
    const letter = /[\p{L}\p{N}]/u;
    const words = spots.filter(at => !(letter.test(text[0]) && letter.test(whole[at - 1] || '')) && !(letter.test(text.at(-1)) && letter.test(whole[at + text.length] || '')));
    if (spots.length > 1 && words.length) spots = words;
    if (which != null) spots = [spots[which === 'first' ? 0 : which === 'last' ? spots.length - 1 : which - 1]].filter(at => at != null);
    if (spots.length !== 1) throw new Error(spots.length ? `"${text}" is there ${spots.length} times; add which, or before or after (the text beside it)` : `"${text}" is not in it`);
    const from = caret === 'after' ? spots[0] + text.length : spots[0];
    const to = caret === 'before' ? spots[0] : spots[0] + text.length;
    return [from, to];
  };
  const mark = (id, wanted) => {
    const element = pageReader.resolve(id);
    const field = 'value' in element && typeof element.setSelectionRange === 'function';
    const [from, to] = spotIn(field ? element.value : element.textContent, wanted);
    element.focus();
    if (field) return element.setSelectionRange(from, to);
    const range = document.createRange();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let passed = 0;
    let started = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!started && (from < passed + node.length || (from === to && from === passed + node.length))) {
        range.setStart(node, from - passed);
        started = true;
      }
      if (started && to <= passed + node.length) {
        range.setEnd(node, to - passed);
        break;
      }
      passed += node.length;
    }
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  };
  const boxFor = where => {
    const element = target(where);
    element.scrollIntoView({ block: 'nearest' });
    const box = element.getBoundingClientRect();
    return { x: box.left + scrollX, y: box.top + scrollY, width: box.width, height: box.height };
  };
  globalThis.pageDev = {
    overflow, inspect, audit, overlay, vitals, storage, mark, spotIn, boxFor,
    element: target,
    cover: id => {
      const element = pageReader.resolve(id);
      const cover = coverOf(element);
      return cover ? explainCover(element, cover) : '';
    },
    size: () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight, page: document.documentElement.scrollHeight }),
  };
})();
