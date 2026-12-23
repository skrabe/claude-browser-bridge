export const pages = {
  units: `<title>Units</title><style>.menu{display:none}.open .menu{display:block}</style><h1>Units</h1><div>Body/Regular <button onclick="out.textContent+='detached '">Detach</button></div>
    ${['Line height', 'Letter spacing'].map((name, at) => `<div><label>${name} <input value=0></label><div class=dropdown id=d${at}><button class="dropdown-trigger" onclick="this.parentElement.classList.toggle('open')"><span>%</span> <i class="chevron-down">▾</i></button><div class="menu dropdown-menu" role=listbox>${['px', '%'].map(unit => `<div role=option style="cursor:pointer" onclick="d${at}.querySelector('span').textContent='${unit}';d${at}.classList.remove('open')">${unit}</div>`).join('')}</div></div></div>`).join('')}
    <div style="position:relative"><button id=lab onclick="tags.hidden=!tags.hidden">Labels</button><div id=tags hidden><label><input type=checkbox> priority high</label><label><input type=checkbox> priority low</label></div></div>
    <div style="cursor:pointer" onclick="out.textContent+='row '"><b style="cursor:pointer" onclick="event.stopPropagation();box.showModal()">Layer one</b> Inter 16px</div><dialog id=box><h2>Rename</h2><input aria-label="New name"><button onclick="box.close()">Cancel</button></dialog><p id=out></p>`,
  faded: `<title>Faded</title><main><h1>Upload</h1><p>No file yet</p><div id=done style="opacity:0">All finished, thank you</div><button onclick="done.style.opacity=1">Finish</button><div style="height:1800px"></div><section style="opacity:0"><h2>Reviews</h2><p>Loved by many</p></section></main>`,
  framed: `<title>Framed</title><h1>Outer</h1><h2>The form</h2><iframe style="width:500px;height:260px" srcdoc="<h3>Inner form</h3><label>First name <input id=a></label><button onclick='out.textContent=1+(+out.textContent)'>Top button</button><p id=out>0</p><div style='height:900px'></div><label>Last name <input id=b></label>"></iframe><h2>After</h2><p>Other words</p>`,
  times: `<title>Times</title><label>Preferred Time <input type=time></label><label>Start Month <input type=month></label><label>Meeting <input type=datetime-local></label><input type=date aria-label="Select date"><input aria-label="Birthday" id=day onchange="this.value='10/04/12'"><button>Save</button>`,
  terms: `<title>Terms</title><h1>Terms</h1><div id=box style="height:200px;overflow:auto" onscroll="if(box.scrollTop+box.clientHeight>=box.scrollHeight-4)go.disabled=false">${Array.from({length:30},(_,i)=>`<p>Line ${i+1} of the terms</p>`).join('')}</div><button id=go disabled onclick="out.textContent='accepted'">I accept</button><p id=out></p>`,
  steps: `<title>Steps</title><ol><li>Details</li><li>Review</li></ol><div id=app></div><script>
    const one = () => { app.innerHTML = '<label>Email <input id=mail></label><button onclick="two()">Next</button>'; };
    const two = () => { const kept = mail.value; app.innerHTML = '<label>City <input id=city></label><button onclick="three(\\'' + kept + '\\')">Next</button>'; };
    const three = kept => { app.innerHTML = '<h2>Review your answers</h2><p>' + kept + ' / ' + city.value + '</p><button>Submit</button>'; };
    one();</script>`,
  shades: `<title>Shades</title><h1>Shades</h1><x-form></x-form><div hidden><x-form></x-form></div><button onclick="box.className = box.className">Same again</button><p id=box class=a></p><script>
    customElements.define('x-form', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<style>.title { color: red }</style>Plain words<div class=title>Shown inside</div><div style="display:none">Saved for good</div><slot></slot>'; } });
    setInterval(() => { box.className = box.className; box.style.color = 'red'; }, 16);</script>`,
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
  ['text of a shadow root is what it shows, without its styles and hidden parts', 'shades', async ({ look, act, call, ok }) => {
    const whole = await call('look', { text: true });
    ok('shown', /Plain words/.test(whole.s) && whole.s.split('Shown inside').length === 2, whole.s);
    ok('no styles, nothing hidden', !/color: red|Saved for good/.test(whole.s), whole.s);
    const reply = await act({ do: 'expect', see: 'Saved for good', secs: 0.3 });
    ok('hidden text is not seen', /Stopped|not there/.test(reply.s), reply.s);
  }],
  ['writing the same value again is no change', 'shades', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Same again' });
    ok('told', /did not react|nothing/i.test(reply.s), reply.s);
  }],
  ['words at zero opacity are not on the page', 'faded', async ({ act, call, ok }) => {
    const early = await act({ do: 'expect', see: 'All finished', secs: 0.3 });
    ok('not yet', /Stopped/.test(early.s), early.s);
    const read = await act({ do: 'read', on: 'main', as: 'all' });
    ok('read leaves it out', !/All finished/.test(read.s) && /Loved by many/.test(read.s), read.s);
    const whole = await call('look', { text: true });
    ok('whole text too', !/All finished/.test(whole.s) && /Loved by many/.test(whole.s), whole.s);
    const late = await act({ do: 'click', on: 'Finish' }, { do: 'wait', see: 'All finished' });
    ok('seen once shown', /Plan finished/.test(late.s), late.s);
  }],
  ['a frame that has scrolled keeps what is above', 'framed', async ({ act, js, ok }) => {
    const read = await act({ do: 'type', on: 'Last name', text: 'Kovac' }, { do: 'read', on: 'Inner form', as: 'form' }, { do: 'click', on: 'Top button' });
    ok('read and clicked', /Plan finished/.test(read.s) && /Inner form\s+First name/.test(read.s), read.s);
    ok('once', (await js('document.querySelector("iframe").contentDocument.getElementById("out").textContent')) === '1');
  }],
  ['a section holds the words of the frame in it', 'framed', async ({ act, ok }) => {
    const read = await act({ do: 'read', on: 'The form', as: 'form' });
    ok('words', /First name/.test(read.s) && /Last name/.test(read.s) && !/Other words/.test(read.s), read.s);
  }],
  ['time fields say what they take, and a turned date is told', 'times', async ({ first, act, ok }) => {
    ok('kinds', /"Preferred Time" \(time, HH:MM\)/.test(first.s) && /"Start Month" \(month, YYYY-MM\)/.test(first.s) && /"Meeting" \(date and time, YYYY-MM-DDTHH:MM\)/.test(first.s), first.s);
    const label = await act({ do: 'type', on: { role: 'textbox', label: 'Select date' }, text: '2027-02-03' });
    ok('label is the name', /Plan finished/.test(label.s) && /"Select date" = "2027-02-03"/.test(label.s), label.s);
    const day = await act({ do: 'type', on: 'Birthday', text: '1990-04-12', enter: true }, { do: 'click', on: 'Save' });
    ok('told', /made "10\/04\/12" of it/.test(day.s), day.s);
  }],
  ['the scroll area is a target, and so is any text in it', 'terms', async ({ act, js, ok }) => {
    const down = await act({ do: 'scroll', on: 'scroll area', to: 'end' }, { do: 'click', on: 'I accept' });
    ok('accepted', /Plan finished/.test(down.s) && (await js('out.textContent')) === 'accepted', down.s);
    const up = await act({ do: 'scroll', on: 'of the terms', to: 'top' });
    ok('back up', /Plan finished/.test(up.s) && (await js('box.scrollTop')) === 0, up.s);
  }],
  ['a form is not at its end because the end is named in the steps', 'steps', async ({ act, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Email', a: 'mila.kovac@example.com' }, { q: 'City', a: 'Zagreb' }], next: 'Next', until: 'Review' });
    ok('went through', /Plan finished/.test(reply.s) && /mila\.kovac@example\.com \/ Zagreb/.test(reply.s), reply.s);
  }],
  ['parts of what a script gave can be used', 'times', async ({ act, ok }) => {
    const reply = await act({ do: 'js', code: '({ when: "2027-05-06", list: ["a", { b: "09:15" }] })', as: 'now' }, { do: 'type', on: 'Select date', text: '{{now.when}}' }, { do: 'type', on: 'Preferred Time', text: '{{now.list[1].b}}' });
    ok('used', /"Select date" = "2027-05-06"/.test(reply.s) && /"Preferred Time" = "09:15"/.test(reply.s), reply.s);
  }],
  ['a dropdown beside a caption is the dropdown, not a button near it', 'units', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { role: 'dropdown', near: 'Line height' }, text: 'px' });
    ok('chosen', /Plan finished/.test(reply.s) && (await js('d0.querySelector("span").textContent + d1.querySelector("span").textContent')) === 'px%', reply.s);
    ok('nothing else pressed', !(await js('out.textContent')), reply.s);
    const none = await act({ do: 'select', on: { role: 'dropdown', near: 'Layer one' }, text: 'px' });
    ok('never a plain button', !(await js('out.textContent')), none.s);
  }],
  ['a list of tick boxes is told as one', 'units', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Labels', text: 'priority::low' });
    ok('told and left open', /boxes to tick, not of options: "priority high", "priority low"/.test(reply.s) && !(await js("tags.hidden")), reply.s);
  }],
  ['a name inside its own row is no choice in a list', 'units', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Layer one Inter 16px' } }, { do: 'click', on: { css: 'b' } });
    ok('no false note', /Plan finished/.test(reply.s) && !/did not take the choice/.test(reply.s), reply.s);
  }],
  ['of two names it says which was clicked', 'units', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Attach|Detach' });
    ok('told', /of "Attach\|Detach" it was "Detach" that was clicked/.test(reply.s), reply.s);
  }],
];
