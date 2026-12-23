export const pages = {
  counts: `<title>Counts</title><div id=app></div><p id=out></p><script>
    let left = 13, view = 'home';
    const draw = () => { app.innerHTML = '<aside><nav><div onclick="go(\\'home\\')" style="cursor:pointer" class="item ' + (view === 'home') + '">Home</div><div onclick="go(\\'invoices\\')" style="cursor:pointer" class="item ' + (view === 'invoices') + '">Invoices ' + left + '</div><div onclick="go(\\'quotes\\')" style="cursor:pointer" class="item ' + (view === 'quotes') + '">Quotes</div></nav></aside><main><h1>' + view + '</h1><button onclick="pay()">Pay</button><div onclick="go(\\'ticket\\')" style="cursor:pointer">Ticket ' + (868 + left) + '</div></main>'; };
    const go = to => { view = to; out.textContent += to + ' '; draw(); };
    const pay = () => { left -= 2; draw(); };
    draw();</script>`,
  cards: `<title>Cards</title><aside><nav><div style="cursor:pointer" onclick="out.textContent='layers'"><b>L</b><span> Layers</span></div><div style="cursor:pointer" onclick="out.textContent='type'"><b>T</b><span> Typography</span></div></nav>
    <section>${['Family', 'Friends', 'Work'].map((name, at) => `<div class=label style="cursor:pointer" onclick="out.textContent='${name}'"><span>${name}</span> <span>${at + 4}</span> <button title="Edit label" onclick="event.stopPropagation()"><i class=material-icons>edit</i></button></div>`).join('')}</section></aside>
    <p>Typography</p><main><h1>Text</h1>${['Title', 'Body', 'Quote'].map(name => `<div class=card style="cursor:pointer;padding:6px" onclick="out.textContent='${name} card'"><div>${name}</div><div>About Typography rules</div><h4>${name} style</h4><button onclick="event.stopPropagation()">Hide</button><button onclick="event.stopPropagation()"><i class=material-icons>star_border</i></button></div>`).join('')}
    <table><tr><th>No</th><th>Who</th></tr><tr style="cursor:pointer" onclick="out.textContent='row'"><td><a href="#1">INV-1</a></td><td>Ana</td></tr></table><p id=out></p></main>`,
  redraws: `<title>Redraws</title><div id=top></div><button onclick="draw();shout()">Go</button><div id=t></div><script>let n = 0; const draw = () => { n++; top_.innerHTML = '<b>Menu ' + n + '</b><button>One</button><button>Two</button><button>Three</button>'; }; const top_ = document.getElementById('top'); const shout = () => { t.innerHTML = '<div>Draft was stored</div>'; setTimeout(() => t.innerHTML = '', 40); }; draw();</script>`,
  mirror: `<title>Mirror</title><header><input aria-label="Search people" id=a></header><main><input aria-label="Search people" id=b><p id=out></p></main><script>const all = [a, b]; all.forEach(x => x.addEventListener('input', () => { if (x === a) { b.value += a.value; a.value = ''; b.focus(); } out.textContent = b.value; }));</script>`,
};
pages.kinds = `<title>Kinds</title><table><tr><th>Kind</th><th>Template</th><th></th></tr>${[['Office', 'Annual'], ['Call', 'Call Follow-Up'], ['Follow-Up', 'None']].map(([kind, form]) => `<tr><td>${kind}</td><td>${form}</td><td><button onclick="out.textContent='${kind}';setTimeout(() => out.textContent='', 700)">Edit</button></td></tr>`).join('')}</table><p id=out></p>`;
pages.states = `<title>States</title><main><h1>Text</h1><div>Align <button class=on>Left</button><button>Right</button></div><div>Line <button title=Underline aria-label=Underline>Ab</button></div><div>Tabs <span role=tab aria-selected=true tabindex=0>One</span> <span role=tab tabindex=0>Two</span></div><button disabled>Save</button></main><style>.on{background:#ddd}</style><script>document.querySelector('.on').className = 'btn active'</script>`;
pages.pharmacy = `<title>Pharmacy</title><label>Medicine <input id=q placeholder="Search medicines"></label><div id=l></div><p id=out></p><script>
  const all = ['Gabapentin 100mg capsule', 'Gabapentin 300mg capsule', 'Gabapentin 600mg tablet'];
  q.addEventListener('input', () => { const has = q.value.trim(); l.innerHTML = has && !/\\d/.test(has) ? all.filter(x => x.toLowerCase().startsWith(has.toLowerCase())).map(x => '<div role=option style="cursor:pointer">' + x + '</div>').join('') : '<i></i>'; });
  l.addEventListener('click', e => { q.value = e.target.textContent; out.textContent = q.value; l.innerHTML = ''; });</script>`;
export const cases = [
  ['a read tells which button is active and what a sign stands for', 'states', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: 'main' });
    ok('states', /\] \(active\) Left \[e\d+\] Right/.test(reply.s) && /\] Underline Ab/.test(reply.s) && /\] \(selected\) One/.test(reply.s) && /\] \(disabled\) Save/.test(reply.s), reply.s);
  }],
  ['a search that knows only shorter words still finds the whole name', 'pharmacy', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Medicine', text: 'Gabapentin 300mg capsule' });
    ok('picked', /Plan finished/.test(reply.s) && /looked up with "Gabapentin"/.test(reply.s) && (await js('out.textContent')) === 'Gabapentin 300mg capsule', reply.s);
    const none = await act({ do: 'select', on: 'Medicine', text: 'Gabapentin 900mg capsule' });
    ok('else it lists them', /Stopped/.test(none.s) && /Gabapentin 100mg capsule \| /.test(none.s), none.s);
  }],
  ['near takes the row whose cell is exactly that', 'kinds', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Edit', role: 'button', near: 'Follow-Up' } }, { do: 'expect', see: 'Follow-Up', role: 'row' }, { do: 'read', on: 'body', as: 'all' }, { do: 'wait', see: { text: 'Follow-Up', css: '#out' }, gone: true });
    ok('ran', /Plan finished/.test(reply.s) && /\n +Follow-Up\n?/.test(reply.s) && !/means nothing/.test(reply.s), reply.s);
  }],
  ['a clickable card is one line that starts with its id', 'cards', async ({ first, act, js, ok }) => {
    ok('label', /\[e\d+\] clickable: Family 4 \[e\d+\] button "Edit label"/.test(first.s), first.s);
    ok('card', /\[e\d+\] clickable: Title · About Typography rules · Title style \[e\d+\] button "Hide" \[e\d+\] button \(no name, maybe "star border"\)/.test(first.s), first.s);
    ok('row', /\[e\d+\] clickable: \[e\d+\] link "INV-1" \| Ana/.test(first.s), first.s);
    await act({ do: 'click', on: /\[(e\d+)\] clickable: Friends/.exec(first.s)[1] });
    ok('its id works', (await js('out.textContent')) === 'Friends');
  }],
  ['a letter used as an icon does not hide the name', 'cards', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Typography' });
    ok('menu entry', (await js('out.textContent')) === 'type', reply.s);
  }],
  ['a redraw is not told as something that appeared and went', 'redraws', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Go' });
    ok('only the message', /already gone: "Draft was stored"/.test(reply.s) && !/already gone:.*Menu/.test(reply.s), reply.s);
  }],
  ['text the page moves into its other field of that name counts as typed', 'mirror', async ({ first, act, js, ok }) => {
    const reply = await act({ do: 'type', on: /\[(e\d+)\] textbox "Search people"/.exec(first.s)[1], text: 'Portland' });
    ok('typed', /Plan finished/.test(reply.s) && (await js('b.value')) === 'Portland', reply.s);
  }],
  ['an id in the menu survives when its counter changes', 'counts', async ({ first, act, js, ok }) => {
    const id = /\[(e\d+)\] clickable "Invoices 13"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: id }, { do: 'click', on: 'Pay' }, { do: 'click', on: id });
    ok('ran through', /Plan finished/.test(reply.s) && (await js('out.textContent.trim()')) === 'invoices invoices', reply.s);
  }],
  ['an id of an entry never moves on to another number', 'counts', async ({ first, act, js, ok }) => {
    const id = /\[(e\d+)\] clickable "Ticket 881"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: 'Pay' }, { do: 'click', on: id });
    ok('stopped', /Stopped/.test(reply.s) && !(await js('out.textContent')), reply.s);
  }],
];
