const people = ['Ana Horvat', 'Ivo Babic', 'Mia Kovac', 'Luka Maric', 'Eva Novak', 'Jan Peric', 'Sara Juric', 'Petar Knez'];
const VEIL = '<style>.veil{position:fixed;inset:0;background:#0008;z-index:5}.box{position:fixed;left:25%;top:20%;width:50%;background:#fff;z-index:6;padding:20px}</style>';
export const pages = {
  invoice: `<title>Invoice</title>${VEIL}<h1>Invoice INV-7</h1><div id=bar></div><p id=out></p><div id=layer></div><script>
    const bar = document.getElementById('bar'), layer = document.getElementById('layer'), out = document.getElementById('out');
    const draw = () => { bar.innerHTML = '<button onclick="ask()">Void</button> <button onclick="out.textContent=\\'copied\\'">Copy</button>'; };
    window.ask = () => { draw(); layer.innerHTML = '<div class=veil></div><div class=box role=dialog aria-modal=true><h2>Void invoice</h2><p>This cannot be undone.</p><button onclick="shut()">Cancel</button> <button onclick="out.textContent=\\'voided\\'">Void</button> <button onclick="more.textContent=\\'It has two lines\\'">Details</button><p id=more></p></div>'; };
    window.shut = () => { layer.innerHTML = ''; draw(); };
    draw();</script>`,
  table: `<title>People</title><nav><a href="#a">Home</a> <a href="#b">People</a></nav><main><h1>People of the club</h1><button onclick="note.textContent='The list was refreshed'">Refresh</button><p id=note></p><table><tr><th>Name</th><th>Joined</th><th>Status</th><th></th></tr>${people.map((name, at) => `<tr><td>${name}</td><td>${at + 3} May 2024</td><td>Active since the spring meeting</td><td><button>Edit</button> <button>Remove</button></td></tr>`).join('')}</table></main><aside>Members online: 3</aside>`,
  article: `<title>Article</title><nav><a href="#a">Home</a></nav><main><h1>On rivers</h1>${people.map((name, at) => `<p>Paragraph ${at} by ${name} tells how the river changed its bed over many years and what the villages did about it.</p>`).join('')}<button>Share</button></main>`,
  long: `<title>Long</title><main>${Array.from({ length: 28 }, (_, at) => `<div>Entry ${at} is a line of words that goes on for a while so that the page has some length to it, as most pages do</div>`).join('')}<button>Last</button></main>`,
  views: `<title>Views</title><nav><button onclick="show('rivers')">Rivers</button> <button onclick="show('lakes')">Lakes</button></nav><main id=m></main><script>const show = kind => { m.innerHTML = '<h1>All ' + kind + '</h1>' + Array.from({ length: 9 }, (_, at) => '<p>Line ' + at + ' about ' + kind + ' and the people who live beside them today</p>').join('') + '<button>Edit ' + kind + '</button>'; }; show('rivers');</script>`,
  menu: `<title>Menu</title><button onclick="m.hidden=!m.hidden">Format</button><button onclick="p.hidden=!p.hidden">Filter</button><button onclick="t.hidden=false">Save</button><button>Idle</button><div id=m role=menu aria-label="Number format" hidden style="position:absolute;top:60px;z-index:3;background:#fff"><div role=menuitem tabindex=-1>Percent</div><div role=menuitem tabindex=-1>Currency</div></div><div id=p hidden style="position:absolute;top:32px;left:70px;z-index:3;background:#fff"><h3>Filter rows</h3><button>Paid</button><button>Open</button></div><div id=t hidden style="position:fixed;bottom:9px;z-index:9">Saved <button>Undo</button></div>`,
  saves: `<title>Saves</title><button class=same onclick="go('/save')">One</button><button class=same onclick="go('/save')">Two</button><button onclick="go('/other')">Three</button><button>Idle</button><p id=out></p><script>let n = 0; const go = to => fetch(to, { method: 'POST' }).then(() => out.textContent = 'saved ' + ++n);</script>`,
  prices: `<title>Prices</title><p>Price <b id=price>10</b></p><p id=other>calm</p><button onclick="price.textContent=+price.textContent+5">Raise</button><button>Idle</button>`,
  icons: `<title>Icons</title><div id=nav></div><p id=out></p><script>
    const draw = () => { nav.innerHTML = '<div>' + ['L Layers', 'T Typography', 'S Text styles', 'F Fonts'].map(each => '<div onclick="pick()" style="cursor:pointer"><i class=material-icons>' + each[0] + '_icon</i> <span>' + each.slice(2) + '</span></div>').join('') + '</div>'; };
    const pick = () => { draw(); setTimeout(draw, 30); out.textContent = 'picked'; const toast = document.createElement('p'); toast.textContent = 'Your styles were stored'; document.body.append(toast); setTimeout(() => toast.remove(), 60); };
    draw();</script>`,
  rename: `<title>Rename</title><button aria-haspopup=listbox onclick="list.hidden=!list.hidden">Layout one</button><div id=list role=listbox hidden><div role=option>Layout one</div><div role=option ondblclick="list.hidden=true;box.hidden=false">Feature list</div></div><div id=box hidden role=dialog aria-label="Rename layer"><input aria-label=Name><button>Keep</button></div>`,
  sections: `<title>Sections</title><main><div><div><button role=switch aria-checked=true>Assigned to you</button></div><div><button role=switch aria-checked=false>Assigned to you</button></div><h3>Delivery</h3><button>Daily</button></div></main>`,
  router: `<title>Router</title><h1 id=h>Patient Bergstrom</h1><p id=known>Known allergies: none</p><script>addEventListener('hashchange', () => { if (location.hash === '#/works') setTimeout(() => h.textContent = 'Patient list', 300); });</script>`,
};
const readOf = text => text.split('\nRead:\n')[1]?.split(/\n\(t\d+\) /)[0] || '';
const screenOf = text => text.split(/\n(?=\(t\d+\) )/)[1] || '';
export const cases = [
  ['every reply names the open dialog', 'invoice', async ({ act, ok }) => {
    const first = await act({ do: 'click', on: { text: 'Void', role: 'button' } });
    ok('at once', /dialog "Void invoice"/.test(first.s), first.s);
    const second = await act({ do: 'click', on: 'Details' });
    ok('later', /dialog "Void invoice" is open/.test(second.s) && /two lines/.test(second.s), second.s);
    const third = await act({ do: 'click', on: 'Cancel' });
    ok('not when closed', !/is open/.test(third.s), third.s);
  }],
  ['a button of a dialog does not take the id of the page button', 'invoice', async ({ first, act, js, ok }) => {
    const page = /\[(e\d+)\] button "Void"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: page });
    const inner = /\[(e\d+)\] button "Void"/.exec(reply.s)?.[1];
    ok('another id', inner && inner !== page, reply.s);
    const again = await act({ do: 'click', on: page });
    ok('the old id does not confirm', (await js('out.textContent')) === '' && /dialog/.test(again.s), again.s);
    const back = await act({ do: 'click', on: 'Cancel' });
    ok('the page button has its id again', back.s.includes(`[${page}]`) || /as it was before/.test(back.s), back.s);
    const stale = await act({ do: 'click', on: inner });
    ok('nor the reverse', !(await js('layer.innerHTML')) && /Stopped/.test(stale.s), stale.s);
  }],
  ['a read at the end is not printed twice', 'table', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Refresh' }, { do: 'read', on: 'main' });
    ok('read', /Ivo Babic \| 4 May/.test(readOf(reply.s)) && /was refreshed/.test(readOf(reply.s)), reply.s);
    ok('a small change stays listed', /\+ The list was refreshed/.test(screenOf(reply.s)), reply.s);
  }],
  ['a large change that was read is not printed twice', 'views', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Lakes' }, { do: 'read', on: 'main' });
    ok('read', /Line 5 about lakes/.test(readOf(reply.s)), reply.s);
    ok('not again', !/Line \d about lakes/.test(screenOf(reply.s)) && /under Read/.test(reply.s), reply.s);
    ok('new controls', /button "Edit lakes"/.test(screenOf(reply.s)), reply.s);
    const next = await act({ do: 'click', on: 'Edit lakes' });
    ok('the comparison stays whole', !/Line \d about lakes/.test(next.s), next.s);
  }],
  ['the controls of a region that was read keep their ids and rows', 'table', async ({ call, HOME, act, ok }) => {
    const reply = await call('act', { steps: [{ do: 'goto', url: `${HOME}/climbreplies/table?again` }, { do: 'read', on: 'main' }] });
    const screen = screenOf(reply.s);
    ok('ids', (screen.match(/button "Edit"/g) || []).length === 8 && /Ivo Babic.*button "Edit"/.test(screen), reply.s);
    ok('no text', !/spring meeting/.test(screen), screen);
    ok('what was not read stays', /Members online/.test(screen), screen);
    const edit = /Mia Kovac.*?\[(e\d+)\] button "Edit"/.exec(screen)?.[1];
    ok('usable', /Plan finished/.test((await act({ do: 'hover', on: edit })).s), screen);
  }],
  ['text beyond a cut read stays on the screen part', 'article', async ({ call, HOME, ok }) => {
    const reply = await call('act', { steps: [{ do: 'goto', url: `${HOME}/climbreplies/article?again` }, { do: 'read', on: 'main', max: 700 }] });
    ok('kept', /Paragraph 7/.test(screenOf(reply.s)) && !/Paragraph 1/.test(screenOf(reply.s)), reply.s);
  }],
  ['a bare read at the end does not make the reply say that nothing changed', 'prices', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Raise' }, { do: 'read' });
    ok('no contradiction', /15/.test(reply.s) && !/nothing on screen changed\)/.test(reply.s), reply.s);
    ok('says since when', /since .*step 2/.test(reply.s), reply.s);
    const idle = await act({ do: 'hover', on: 'Idle' });
    ok('true when nothing did', /nothing on screen changed/.test(idle.s), idle.s);
  }],
  ['a bare read of a new page does not hide what it cut off', 'table', async ({ call, HOME, ok }) => {
    const reply = await call('act', { steps: [{ do: 'goto', url: `${HOME}/climbreplies/table?more` }, { do: 'read', max: 200 }] });
    const bare = await call('act', { steps: [{ do: 'goto', url: `${HOME}/climbreplies/long?more` }, { do: 'read' }] });
    ok('all there', /Petar Knez/.test(reply.s) && /cut here/.test(bare.s) && /button "Last"/.test(bare.s), reply.s + bare.s);
    ok('only the rest', bare.s.split('Entry 2 is').length === 2 && /what the read in step 2 cut off/.test(bare.s), bare.s);
  }],
  ['reads are printed in order, the older one with its own step', 'prices', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { css: '#price' }, as: 'price' }, { do: 'read', on: { css: '#other' }, as: 'other' }, { do: 'click', on: 'Raise' }, { do: 'read', on: { css: '#price' }, as: 'price' }, { do: 'js', code: '"now {{price}}"', as: 'script' });
    ok('order', /price \(step 1\): 10\n- other: calm\n- price \(step 4\): 15\n/.test(reply.s), reply.s);
    ok('newest', /now 15/.test(reply.s), reply.s);
  }],
  ['sent lines and notes name their steps', 'saves', async ({ act, call, HOME, ok }) => {
    await call('open', { url: `${HOME}/climbreplies/saves`, dev: false });
    const reply = await act({ do: 'click', on: 'One' }, { do: 'click', on: 'Three' }, { do: 'click', on: 'Two' }, { do: 'click', on: 'One' }, { do: 'click', on: 'Idle' });
    ok('sent', /POST \S*\/save 200 x3 \(steps 1, 3-4\)/.test(reply.s) && /POST \S*\/other 200 \(step 2\)/.test(reply.s), reply.s);
    ok('note', /step 5: a click had no visible effect/.test(reply.s), reply.s);
    const alone = await act({ do: 'click', on: 'One' });
    ok('one step needs no number', /POST \S*\/save 200(?! \()/.test(alone.s), alone.s);
    const loop = await act({ do: 'each', on: { css: '.same' }, then: [{ do: 'click', on: '$it' }] }, { do: 'read', on: { css: '#out' } });
    ok('loop', /save 200 x2 \(step 1\)/.test(loop.s), loop.s);
  }],
  ['a click that opened a menu or popover says so', 'menu', async ({ act, ok }) => {
    const menu = await act({ do: 'click', on: 'Format' });
    ok('menu', /opened the menu "Number format"/.test(menu.s), menu.s);
    const idle = await act({ do: 'hover', on: 'Idle' });
    ok('said once', !/opened/.test(idle.s), idle.s);
    const filter = await act({ do: 'click', on: 'Format' }, { do: 'click', on: 'Filter' });
    ok('popover', /step 2 opened .*"Filter rows"/.test(filter.s) && !/Number format"/.test(filter.s), filter.s);
    const toast = await act({ do: 'click', on: 'Filter' }, { do: 'click', on: 'Save' });
    ok('a message is none', !/opened/.test(toast.s), toast.s);
  }],
  ['a menu drawn again is not called gone, a message is', 'icons', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Fonts' });
    const line = /Appeared and already gone: .*/.exec(reply.s)?.[0] || '';
    ok('menu', !/Layers|Fonts/.test(line), reply.s);
    ok('message', /Your styles were stored/.test(line), reply.s);
  }],
  ['a double click is no choice from a list', 'rename', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Layout one' }, { do: 'click', on: { text: 'Feature list', role: 'option' }, double: true });
    ok('no such note', !/did not take the choice/.test(reply.s) && /Rename layer/.test(reply.s), reply.s);
  }],
  ['a read after a skipped step is not compared with it', 'prices', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Nowhere', maybe: true, secs: 0.3 }, { do: 'read', on: { css: '#price' } });
    ok('no such note', /skipped/.test(reply.s) && !/reads the same/.test(reply.s), reply.s);
    const idle = await act({ do: 'click', on: { css: 'button:nth-of-type(2)' } }, { do: 'read', on: { css: '#price' }, as: 'price' });
    ok('names the step', /Stopped/.test(idle.s) || /before the click in step 1/.test(idle.s), idle.s);
  }],
  ['a heading below a control is not its section', 'sections', async ({ first, ok }) => {
    ok('not', !/in "Delivery"/.test(first.s), first.s);
  }],
  ['a new address with the old page is told', 'router', async ({ act, HOME, ok }) => {
    const reply = await act({ do: 'goto', url: `${HOME}/climbreplies/router#/patients` });
    ok('told', /address changed, but the page still shows the same/.test(reply.s), reply.s);
    const works = await act({ do: 'goto', url: `${HOME}/climbreplies/router#/works` });
    ok('not when it answers late', !/still shows the same/.test(works.s) && /Patient list/.test(works.s), works.s);
    const anchor = await act({ do: 'goto', url: `${HOME}/climbreplies/router#known` });
    ok('not for a place in the page', !/still shows the same/.test(anchor.s), anchor.s);
  }],
  ['ids and settings are taken in the forms agents write them', 'prices', async ({ first, act, js, ok }) => {
    const id = /\[(e\d+)\] button "Raise"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: `[${id}]` }, { do: 'click', on: { ref: id } }, { do: 'click', on: { id } }, { do: 'click', on: { css: `[${id}]` } }, { do: 'click', on: { text: 'Lower', maybe: true, secs: 0.3 } }, { do: 'wait', text: '30' });
    ok('all', (await js('price.textContent')) === '30' && /Plan finished/.test(reply.s), reply.s);
  }],
];
