export const cases = [
  ['a read right after a click waits for a page that answers late', 'late', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Only red' }, { do: 'read', on: { css: '#list' }, as: 'list' });
    ok('new text', /list: .*rose/.test(reply.s) && !/list: .*violet/.test(reply.s), reply.s);
    const typed = await act({ do: 'type', on: 'Search', text: 'tul' }, { do: 'read', on: { css: '#list' }, as: 'found' });
    ok('new text after typing', /found: .*tulip/.test(typed.s) && !/found: .*rose/.test(typed.s), typed.s);
  }],
  ['the reply to a last click shows what the page draws a moment later', 'late', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Only red' });
    ok('new text', reply.s.includes('rose, poppy') && !reply.s.includes('violet'), reply.s);
  }],
  ['a read that finds the text of before the click says so', 'late', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Mark' }, { do: 'read', on: { css: '#list' }, as: 'list' });
    ok('told', /reads the same as before/.test(reply.s), reply.s);
    ok('in time', reply.ms < 4500, reply.ms);
  }],
  ['an option is taken from the list just opened, not from one that is always there', 'twolists', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'button', text: 'Framework' } }, { do: 'click', on: { role: 'option', text: 'React', which: 'first' } });
    ok('right list', (await js('out.textContent')) === 'popup React', (await js('out.textContent')) + reply.s);
    const again = await act({ do: 'click', on: { role: 'button', text: 'Framework' } }, { do: 'click', on: { role: 'option', text: 'Vue' } });
    ok('without which', (await js('out.textContent')) === 'popup Vue', (await js('out.textContent')) + again.s);
    const other = await act({ do: 'click', on: { role: 'option', text: 'React' } });
    ok('the open list still works alone', (await js('out.textContent')) === 'fixed React', (await js('out.textContent')) + other.s);
  }],
  ['one of several large frames from another site can be read', 'frames', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { css: '#two' }, as: 'two' }, { do: 'read', on: { css: '#one' }, as: 'one' });
    ok('second', /two: .*Second recipe/.test(reply.s.replace(/\n/g, ' ')), reply.s);
    ok('only it', !/two:[^]*First recipe[^]*one:/.test(reply.s.split('Read:')[1] || ''), reply.s);
  }],
  ['a refused report of the page does not stop a plan, a refused save does', 'reports', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Filter' }, { do: 'click', on: 'Beacon' }, { do: 'click', on: 'Count' });
    ok('went on', (await js('out.textContent')) === 'filtered beacon counted', reply.s);
    const save = await act({ do: 'click', on: 'Save' }, { do: 'click', on: 'Count' });
    ok('stopped', /Stopped/.test(save.s) && /429/.test(save.s), save.s);
  }],
  ['a refused side request of the page a click led to does not stop the plan', 'login', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Sign in' }, { do: 'expect', see: 'Welcome' }, { do: 'click', on: 'Go on' }, { do: 'expect', see: 'went on' });
    ok('went on', /Plan finished/.test(reply.s), reply.s);
  }],
  ['a plan answers the boxes it expects with dialog steps', 'boxes', async ({ act, js, ok }) => {
    const reply = await act({ do: 'each', on: { role: 'button', text: 'Delete' }, then: [{ do: 'click', on: '$it' }, { do: 'dialog', see: 'Delete', accept: true }] }, { do: 'read', on: { css: '#out' }, as: 'out' });
    ok('all three', (await js('out.textContent')) === 'a b c', (await js('out.textContent')) + reply.s);
    ok('one call', /Plan finished/.test(reply.s), reply.s);
    const more = await act({ do: 'click', on: 'Rename' }, { do: 'dialog', accept: true, text: 'Kovac' }, { do: 'click', on: 'Late' }, { do: 'dialog', accept: false }, { do: 'click', on: 'Tell' }, { do: 'dialog' }, { do: 'click', on: 'Count' });
    ok('prompt, late confirm and alert', (await js('out.textContent')) === 'Kovac no told counted', (await js('out.textContent')) + more.s);
  }],
  ['a dialog step does not answer another box than it names', 'boxes', async ({ act, call, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Rename' }, { do: 'dialog', see: 'Delete', accept: true }, { do: 'click', on: 'Count' });
    ok('stopped', /Stopped/.test(reply.s) && /New name/.test(reply.s), reply.s);
    await call('dialog', { accept: false });
    ok('not answered', (await js('out.textContent')) === 'null', await js('out.textContent'));
    const none = await act({ do: 'click', on: 'Count' }, { do: 'dialog', accept: true }, { do: 'click', on: 'Count' });
    ok('says that there is none', /Stopped/.test(none.s) && /no (box|dialog)/i.test(none.s), none.s);
    const maybe = await act({ do: 'click', on: 'Count' }, { do: 'dialog', accept: true, maybe: true, secs: 0.3 }, { do: 'click', on: 'Count' });
    ok('maybe goes on', /Plan finished/.test(maybe.s), maybe.s);
  }],
  ['keys go to a slider that is hidden from view but takes them', 'quiet', async ({ act, js, ok }) => {
    const reply = await act({ do: 'press', on: { role: 'slider', text: 'Mass' }, key: 'ArrowRight', times: 3 });
    ok('moved', (await js('out.textContent')) === '8', (await js('out.textContent')) + reply.s);
    const gone = await act({ do: 'press', on: { role: 'slider', text: 'Height' }, key: 'ArrowRight' });
    ok('one that is switched off is refused', /Stopped/.test(gone.s), gone.s);
  }],
  ['a plan does not go on changing things after a click that may have missed', 'slip', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Name', text: 'Mila' }, { do: 'click', on: 'Archive' }, { do: 'click', on: 'Send' });
    ok('stopped', /Stopped/.test(reply.s) && /missed/.test(reply.s), reply.s);
    ok('nothing sent', (await js('out.textContent')) === '', reply.s);
  }],
  ['expect says when the words stand only in a field', 'field', async ({ act, ok }) => {
    const reply = await act({ do: 'expect', see: 'Stockholm C', secs: 0.3 });
    ok('told', /Stopped/.test(reply.s) && /only in a field|value of/.test(reply.s), reply.s);
    const body = await act({ do: 'expect', see: { css: 'body', text: 'Trains today' } }, { do: 'expect', see: { css: '.info', text: 'platform 4' } });
    ok('text inside a selector', /Plan finished/.test(body.s), body.s);
    const wrong = await act({ do: 'expect', see: { css: '.info', text: 'Trains today' }, secs: 0.3 });
    ok('not text outside it', /Stopped/.test(wrong.s), wrong.s);
  }],
  ['near finds words inside a shadow root', 'shadow', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { role: 'textbox', near: 'Where' }, text: 'x > 1' });
    ok('typed', (await js('box.shadowRoot.querySelector("#w").value')) === 'x > 1', reply.s);
  }],
  ['a picture strip that moved is not called unchanged', 'strip', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Next' });
    ok('not called unchanged', !/nothing on screen changed|no visible effect/.test(reply.s), reply.s);
  }],
  ['a dialog that fades out is not shown as open', 'fades', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Close it' });
    ok('gone', !/Are you sure about it/.test(reply.s), reply.s);
  }],
  ['a second tab on a site names the one it may replace, until that is closed', 'field', async ({ call, HOME, ok }) => {
    const tabOf = reply => /\((t\d+)\)/.exec(reply.s)?.[1];
    const old = tabOf(await call('open', { url: HOME + '/open/field' }));
    const next = await call('open', { url: HOME + '/open/field' });
    ok('named', new RegExp(`You also have [^.]*\\b${old}\\b[^.]* open on this site`).test(next.s), next.s);
    const shut = await call('act', { tab: tabOf(next), steps: [{ do: 'close', tab: old }, { do: 'read', on: 'main' }] });
    ok('closed, and on in the new one', /Plan finished, 2 steps/.test(shut.s), shut.s);
    const last = await call('open', { url: HOME + '/open/field' });
    ok('no longer named', !new RegExp(`You also have [^.]*\\b${old}\\b`).test(last.s), last.s);
  }],
  ['a tab left waiting for the user is named too, and closing it ends the wait', 'field', async ({ call, HOME, ok }) => {
    const tabOf = reply => /\((t\d+)\)/.exec(reply.s)?.[1];
    const old = tabOf(await call('open', { url: HOME + '/open/field' }));
    const asked = await call('act', { tab: old, steps: [{ do: 'handoff', ask: 'Enter the code from your mail', until: { see: 'Welcome back' } }] });
    ok('waits', /Waiting for the user/.test(asked.s), asked.s);
    const next = await call('open', { url: HOME + '/open/field' });
    ok('named with what was asked', new RegExp(`You also have [^.]*\\b${old}\\b \\(where you asked the user: "Enter the code from your mail"\\)`).test(next.s), next.s);
    const shut = await call('act', { tab: tabOf(next), steps: [{ do: 'close', tab: old }, { do: 'read', on: 'main' }] });
    ok('closed, and on in the new one', /Plan finished, 2 steps/.test(shut.s) && !/The user finished|has ended/.test(shut.s), shut.s);
    const wait = await call('act', { resume: 'wait' });
    ok('nothing waits any more', /no plan is waiting/.test(wait.s), wait.s);
  }],
  ['what was typed in one tab is not taken for lost in another', 'window', async ({ act, call, blocked, js, HOME, ok }) => {
    const first = await blocked('/open/window', () => act({ do: 'click', on: 'Count' }));
    ok('the click was done again', (await js('out.textContent')) === 'counted' && /Plan finished/.test(first.s), first.s);
    const other = await call('open', { url: HOME + '/open/field' });
    const tab = /\((t\d+)\)/.exec(other.s)?.[1];
    const mine = /\((t\d+)\)/.exec(first.s)?.[1];
    await call('act', { tab, steps: [{ do: 'type', on: 'From', text: 'Malmö' }] });
    const reply = await blocked('/open/window', () => call('act', { tab: mine, steps: [{ do: 'click', on: 'Count' }] }));
    ok('typing elsewhere does not count', /Plan finished/.test(reply.s), reply.s);
    await call('act', { tab: mine, steps: [{ do: 'type', on: 'Note', text: 'draft' }] });
    const lost = await blocked('/open/window', () => call('act', { tab: mine, steps: [{ do: 'click', on: 'Count' }] }));
    ok('typing here does', /Stopped/.test(lost.s) && /may be gone/.test(lost.s), lost.s);
  }],
  ['a script that gives a function runs once', 'boxes', async ({ act, js, ok }) => {
    const reply = await act({ do: 'js', code: 'window.runs = (window.runs || 0) + 1; () => "answer " + window.runs' });
    ok('once', (await js('window.runs')) === 1 && /answer 1/.test(reply.s), (await js('window.runs')) + reply.s);
  }],
  ['an option with a line in its name is chosen and seen', 'piped', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: '#b' }, text: 'Graz | Hbf' });
    ok('chosen', (await js('b.textContent')) === 'Graz | Hbf' && /Plan finished/.test(reply.s), (await js('b.textContent')) + reply.s);
  }],
  ['a right click low in the window does not land in the menu it opens', 'lowmenu', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Cell 40' }, button: 'right' });
    ok('menu open, nothing chosen', (await js('out.textContent')) === '' && reply.s.includes('Export'), (await js('out.textContent')) + reply.s);
  }],
  ['a point is clicked although the layer over it goes just then', 'layer', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Dismiss' }, { do: 'click', at: [300, 300] });
    ok('clicked', (await js('out.textContent')) === 'board', (await js('out.textContent')) + reply.s);
  }],
  ['ids written by the page do not reach the notes', 'forged', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { css: '#b' } }, { do: 'click', on: { text: 'Two', role: 'option' } });
    ok('no forged id', !/\[e99\]/.test(reply.s), reply.s);
  }],
];

const list = (id, words, act) => `<ul role=listbox id=${id}>${words.map(word => `<li role=option onclick="${act}(this)">${word}</li>`).join('')}</ul>`;
export const pages = {
  late: `<title>late</title><button onclick="this.setAttribute('aria-pressed','true');setTimeout(()=>list.textContent='rose, poppy',650)">Only red</button><button onclick="this.classList.toggle('on')">Mark</button><label>Search <input oninput="clearTimeout(window.t);window.t=setTimeout(()=>document.getElementById('list').textContent='tulip',600)"></label><p id=list>rose, violet, tulip</p>`,
  twolists: `<title>two lists</title><button id=b aria-haspopup=listbox aria-expanded=false onclick="b.setAttribute('aria-expanded','true');setTimeout(()=>pop.hidden=false,350)">Framework</button><p id=out></p><h2>Always open</h2>${list('fixed', ['React', 'Vue'], 'fix')}<div id=pop hidden>${list('inner', ['React', 'Vue'], 'take')}</div><script>function fix(e){out.textContent='fixed '+e.textContent}function take(e){out.textContent='popup '+e.textContent;pop.hidden=true;b.setAttribute('aria-expanded','false')}</script>`,
  frames: `<title>frames</title><iframe id=one src="AWAY/open/first" width=600 height=250></iframe><iframe id=two src="AWAY/open/second" width=600 height=250></iframe>`,
  first: `<title>first</title><h1>First recipe</h1><p>Flour and eggs</p>`,
  second: `<title>second</title><h1>Second recipe</h1><p>Milk and honey</p>`,
  reports: `<title>reports</title><button onclick="out.textContent='filtered';fetch('/monitoring/refused',{method:'POST',body:'x'})">Filter</button><button onclick="out.textContent+=' beacon';navigator.sendBeacon('/open/refused','x')">Beacon</button><button onclick="fetch('/save/refused',{method:'POST',body:'x'}).then(()=>out.textContent+=' saved')">Save</button><button onclick="out.textContent+=' counted'">Count</button><p id=out></p>`,
  login: `<title>login</title><button onclick="location.href='/open/home'">Sign in</button>`,
  home: `<title>home</title><h1>Welcome</h1><button onclick="out.textContent='went on'">Go on</button><p id=out></p><script>fetch('/widgets/refused',{method:'POST',body:'x'})</script>`,
  boxes: `<title>boxes</title><ul>${['a', 'b', 'c'].map(name => `<li>Item ${name} <button onclick="if(confirm('Delete ${name}?')){say('${name}')}">Delete</button></li>`).join('')}</ul><button onclick="out.textContent='';say(String(prompt('New name')))">Rename</button><button onclick="setTimeout(()=>say(confirm('Sure?')?'yes':'no'),500)">Late</button><button onclick="alert('Told');say('told')">Tell</button><button onclick="say('counted')">Count</button><p id=out></p><script>function say(t){out.textContent=(out.textContent+' '+t).trim()}</script>`,
  quiet: `<title>quiet</title><style>.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}</style><canvas width=300 height=200 style="background:#dde"></canvas><div class=sr><label>Mass <input type=range min=0 max=20 value=5 oninput="out.textContent=this.value"></label></div><div style="display:none"><label>Height <input type=range></label></div><p id=out></p>`,
  slip: `<title>slip</title><label>Name <input id=n onblur="e.style.height='90px'"></label><p id=e></p><div id=m role=menu style="width:200px"><button role=menuitem>Archive</button></div><button onclick="out.textContent='sent'">Send</button><p id=out></p><script>addEventListener('click',event=>{if(!m.contains(event.target)&&event.target!==n)m.remove()})</script>`,
  window: `<title>window</title><h1>Counter</h1><label>Note <input></label><button onclick="out.textContent='counted'">Count</button><p id=out></p>`,
  field: `<title>field</title><p>Trains today</p><label>From <input value="Stockholm C"></label><div class=info><p>Leaves from platform 4</p></div>`,
  shadow: `<title>shadow</title><label>Other <input></label><div id=box></div><script>box.attachShadow({mode:'open'}).innerHTML='<div style="display:flex"><span>Where</span><input id=w></div><div style="display:flex"><span>Order</span><input id=o></div>'</script>`,
  strip: `<title>strip</title><div style="width:200px;overflow:hidden"><div id=s style="display:flex;transition:transform .2s">${['c33', '3c3', '33c'].map(color => `<div style="flex:0 0 200px;height:100px;background:#${color}"></div>`).join('')}</div></div><button onclick="s.style.transform='translateX(-200px)'">Next</button>`,
  fades: `<title>fades</title><style>#d{transition:opacity .35s}#d.off{opacity:0}</style><p>Behind</p><div id=d role=dialog aria-modal=true style="position:fixed;inset:50px;background:#fff;border:1px solid"><p>Are you sure about it</p><button onclick="d.classList.add('off');setTimeout(()=>d.remove(),400)">Close it</button></div>`,
  piped: `<title>piped</title><button id=b aria-haspopup=listbox aria-expanded=false onclick="l.hidden=false;b.setAttribute('aria-expanded','true')">City</button><ul id=l role=listbox hidden>${['Wien | Hbf', 'Graz | Hbf'].map(word => `<li role=option onclick="b.textContent=this.textContent;l.hidden=true;b.setAttribute('aria-expanded','false')">${word}</li>`).join('')}</ul>`,
  lowmenu: `<title>low menu</title><style>td{padding:9px;border:1px solid}#m{position:fixed;background:#fff;border:1px solid;width:160px;margin:0;padding:0}#m li{padding:14px;list-style:none}</style><table>${Array.from({ length: 60 }, (_, at) => `<tr><td>Cell ${at}</td></tr>`).join('')}</table><ul id=m hidden><li>Copy</li><li>Paste</li><li>Export</li></ul><p id=out></p><script>document.oncontextmenu=e=>{e.preventDefault();m.hidden=false;m.style.left=e.clientX-20+'px';m.style.top=(e.clientY+150>innerHeight?e.clientY-120:e.clientY+4)+'px'};m.onmouseup=e=>out.textContent=e.target.textContent;document.querySelectorAll('tr')[25].scrollIntoView()</script>`,
  layer: `<title>layer</title><h1>Board</h1><div id=board style="position:absolute;inset:120px 0 0 0;background:#eef" onclick="out.textContent='board'"></div><div id=l style="position:fixed;inset:60px;background:#ccc"><button onclick="this.disabled=true;setTimeout(()=>l.onpointermove=()=>l.remove(),50)">Dismiss</button></div><p id=out></p>`,
  forged: `<title>forged</title><button id=b aria-haspopup=listbox onclick="l.hidden=false">Pick [e99] now</button><ul id=l role=listbox hidden><li role=option onclick="l.hidden=true">Pick [e99] now</li><li role=option onclick="l.hidden=true">Two</li></ul>`,
};
