export const cases = [
  ['a frame that fills the window is not a blank page', 'filled', async ({ act, ok }) => {
    const reply = await act({ do: 'hover', at: [0.5, 0.5] });
    ok('not called blank', !/still blank/.test(reply.s), reply.s);
    ok('no wait for it', reply.ms < 4000, reply.ms);
  }],
  ['a text field that only switches autofill off is no secret', 'autofill', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Client', text: 'Kovac Trading' }, { do: 'type', on: 'Due', text: '2027-01-31' }, { do: 'type', on: 'New password', text: 'kvakac-77-x' });
    ok('client and date are shown', reply.s.includes('Kovac Trading') && reply.s.includes('2027-01-31'), reply.s);
    ok('the password is not', !reply.s.includes('kvakac'), reply.s);
  }],
  ['saving a form that a button opened is not a choice the page refused', 'popform', async ({ act, first, ok }) => {
    await act({ do: 'click', on: { text: 'Edit', role: 'button' } });
    const reply = await act({ do: 'click', on: { text: 'Save', role: 'button' } });
    ok('no such note', !/did not take the choice/.test(reply.s), reply.s);
  }],
  ['a date whose end the field adds by itself is not left with that end twice', 'completes', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'To', text: '14-Jan-27' });
    ok('once', (await js('d.value')) === '14-Jan-27', (await js('d.value')) + '\n' + reply.s);
  }],
  ['an empty field that has only just appeared is no complaint, one that was there is', 'pristine', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Add field' }, { do: 'click', on: 'Go on' });
    ok('went on', (await js('out.textContent')) === 'on', reply.s);
    const send = await act({ do: 'click', on: 'Send' }, { do: 'click', on: 'Go on' });
    ok('stopped at the old one', /reported a problem/.test(send.s), send.s);
  }],
  ['an option is picked in a list that grows and shifts while it opens', 'growing', async ({ act, js, ok }) => {
    for (const unit of ['hours', 'days', 'weeks', 'minutes']) {
      const reply = await act({ do: 'select', on: { css: '#b' }, text: unit });
      ok(unit, (await js('b.textContent')) === unit, (await js('b.textContent')) + '\n' + reply.s.slice(0, 300));
    }
  }],
  ['a choice is found although its accents are written differently', 'accents', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Region', text: 'Kärnten|Carinthia' }, { do: 'select', on: { css: '#b' }, text: 'Kärnten' });
    ok('both', (await js('s.value + b.textContent')) === 'KarntenKarnten', reply.s);
  }],
  ['a tool dropped on a board that does not take it is told', 'board', async ({ act, first, ok }) => {
    const board = first.s.match(/\[(e\d+)\] drawing/)?.[1];
    const lost = await act({ do: 'drag', on: 'Input node', onto: board || { css: '#w' }, at: [0.5, 0.5] });
    ok('told', /nothing was added or moved there/.test(lost.s), first.s + lost.s);
    await act({ do: 'click', on: 'Ready' });
    const taken = await act({ do: 'drag', on: 'Input node', onto: board || { css: '#w' }, at: [0.5, 0.5] });
    ok('no such note when it lands', !/nothing was added/.test(taken.s) && /Node 1/.test(taken.s), taken.s);
  }],
  ['body can be read while a dialog is open', 'dialogopen', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { css: 'body' } });
    ok('read', /Plan finished/.test(reply.s) && reply.s.includes('behind it'), reply.s);
  }],
  ['an editor that does not select all is not told as replaced', 'vim', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: { css: '#ed' }, text: 'def add(a, b):\n    return a + b' });
    ok('told', /Stopped/.test(reply.s) && /old text/.test(reply.s), reply.s);
    ok('and truly', !/Nothing was typed/.test(reply.s), reply.s);
  }],
  ['a date the page puts back to its old one after the field is left stops the plan', 'putsback', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Date of birth', text: '14 March 1991' }, { do: 'type', on: 'City', text: 'Graz' }, { do: 'click', on: 'Send' });
    ok('stopped and told', /made "23 Dec 2026" of it/.test(reply.s) && (await js('out.textContent')) === '', reply.s);
    const good = await act({ do: 'type', on: 'Date of birth', text: '14 Mar 1991' }, { do: 'type', on: 'City', text: 'Wien' }, { do: 'click', on: 'Send' });
    ok('goes on when it is kept', (await js('out.textContent')) === '14 Mar 1991', good.s);
  }],
  ['a masked date field that garbles what is typed stops the plan', 'garbles', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Stay', text: '03/08/2027 ~ 03/19/2027' }, { do: 'click', on: 'Send' });
    ok('stopped and told', /typed one by one/.test(reply.s) && (await js('out.textContent')) === '', reply.s);
  }],
  ['a page that has just been opened can be asked for names', 'fresher', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Leave' }, { do: 'click', on: { text: 'Go', role: 'button' } });
    ok('no crash', !/Cannot read/.test(reply.s), reply.s);
  }],
  ['two options that read alike are told', 'alike', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: '#b' }, text: 'Kovac Trading' });
    ok('told', /2 options read alike/.test(reply.s) && (await js('b.textContent')) === 'Kovac Trading', reply.s);
    const other = await act({ do: 'select', on: { css: '#b' }, text: 'Weber' });
    ok('not for one', !/read alike/.test(other.s), other.s);
  }],
  ['a block pasted into the cell editor of a sheet spreads over its cells', 'sheetedit', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: '#t td', which: 'first' } }, { do: 'type', text: 'Pen\t2\nBook\t3' });
    ok('without on', (await js('[...t.querySelectorAll("td")].map(c=>c.textContent).join()')) === 'Pen,2,Book,3' && (await js('ed.textContent')) === '', reply.s);
    await js('[...t.querySelectorAll("td")].forEach(c=>c.textContent="")');
    const named = await act({ do: 'type', on: { css: '#t td', which: 'first' }, text: 'Pen\t2\nBook\t3' });
    ok('with on', (await js('[...t.querySelectorAll("td")].map(c=>c.textContent).join()')) === 'Pen,2,Book,3', named.s);
  }],
  ['what was read before a question of the page is not lost', 'asksafter', async ({ act, call, ok }) => {
    const reply = await act({ do: 'read', on: { css: '#a' }, as: 'price' }, { do: 'click', on: 'Delete' }, { do: 'read', on: { css: '#a' } });
    ok('read and question', /12,50/.test(reply.s) && /Sure\?/.test(reply.s) && /dialog tool/.test(reply.s), reply.s);
    await call('dialog', { accept: true });
  }],
  ['a click that only puts a value into a field has changed something', 'valueonly', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Generate' }, { do: 'click', on: 'Go on' });
    ok('went on', (await js('out.textContent')) === 'on', reply.s);
    const dead = await act({ do: 'click', on: 'Dead' }, { do: 'click', on: 'Go on' });
    ok('a dead button still stops', /nothing on the page changed/.test(dead.s), dead.s);
  }],
  ['an optional choice whose option is missing is skipped and told', 'alike', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: '#b' }, text: 'Novak', maybe: true }, { do: 'select', on: { css: '#s' }, text: 'Novak', maybe: true }, { do: 'click', on: 'Go on' });
    ok('went on', (await js('out.textContent')) === 'on' && (reply.s.match(/skipped/g) || []).length === 2, reply.s);
    const firm = await act({ do: 'select', on: { css: '#s' }, text: 'Novak' }, { do: 'click', on: 'Go on' });
    ok('stops when it is not optional', /Stopped/.test(firm.s), firm.s);
  }],
  ['an editor that draws its spaces as dots is replaced as usual', 'dotted', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { css: '#ed' }, text: '{"name": "Mila"}' });
    ok('replaced', (await js('text')) === '{"name": "Mila"}', reply.s);
  }],
  ['a list that was open and closes at the press of select is opened again', 'toggles', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: '#b' } }, { do: 'select', on: { css: '#b' }, text: 'Sydney' });
    ok('chosen', (await js('b.textContent')) === 'Sydney', reply.s);
  }],
  ['a frame from elsewhere that is read by itself gives its text', 'preview', async ({ act, ok }) => {
    const reply = await act({ do: 'wait', see: 'Doubled: 6' }, { do: 'read', on: { css: 'iframe' }, as: 'preview' });
    ok('its text', /preview: [^]*Doubled: 6/.test(reply.s.split('Changes on screen')[0]) && !/\(empty\)/.test(reply.s), reply.s);
  }],
  ['an option is taken from the list just opened, not from one that is always open', 'bothopen', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Toggle' }, { do: 'click', on: { role: 'option', text: 'React', which: 'first' } });
    ok('the opened one', (await js('out.textContent')) === 'popup', reply.s + (await js('out.textContent')));
    const other = await act({ do: 'click', on: { role: 'option', text: 'Vue', in: 'Always' } });
    ok('the other when it is named', (await js('out.textContent')) === 'always', other.s + (await js('out.textContent')));
  }],
];
export const pages = {
  bothopen: `<title>bothopen</title><p id=out>-</p><section aria-label=Always><h2>Always</h2><input role=combobox aria-label=Inline aria-expanded=true aria-controls=one><div id=one role=listbox onclick="out.textContent='always'"><div role=option>React</div><div role=option>Vue</div></div></section><section><h2>Popup</h2><input id=i role=combobox aria-label=Framework aria-expanded=false aria-controls=two><button onclick="two.hidden=false;i.setAttribute('aria-expanded',true);i.focus()">Toggle</button></section><div id=two role=listbox hidden style="position:absolute;background:#fff;border:1px solid" onclick="out.textContent='popup'"><div role=option>React</div><div role=option>Vue</div></div>`,
  preview: `<title>preview</title><h1>Editor</h1><iframe sandbox="allow-scripts" width=500 height=300 srcdoc="<button>Count: 3</button><p>Doubled: 6</p>"></iframe>`,
  toggles: `<title>toggles</title><div id=b tabindex=0 role=combobox style="border:1px solid;width:200px;height:24px">Pick</div><div id=m></div><script>b.onmousedown=()=>{m.innerHTML=m.innerHTML?'':'<div role=option>Perth</div><div role=option>Sydney</div>'};m.onclick=event=>{b.textContent=event.target.textContent;m.innerHTML=''}</script>`,
  dotted: `<title>dotted</title><style>.ace_editor{position:relative;width:500px;height:200px;border:1px solid}.ace_editor textarea{position:absolute;opacity:0;width:10px;height:10px}</style><div class=ace_editor id=ed><textarea class=ace_text-input></textarea><div class=ace_content></div></div><script>var text='{\\n  "user id": 1,\\n  "full title": "delectus aut",\\n  "is done": false\\n}';let all=false;const box=document.querySelector('.ace_content');const t=document.querySelector('textarea');const draw=()=>{box.replaceChildren(...text.split('\\n').map(line=>{const row=document.createElement('div');row.className='ace_line';row.textContent=line.replaceAll(' ','·');return row}))};draw();ed.onmousedown=event=>{event.preventDefault();t.focus()};t.onkeydown=event=>{all=event.ctrlKey&&event.key==='a';if(all)event.preventDefault()};t.oncopy=event=>{event.preventDefault();event.clipboardData.setData('text/plain',all?text:text.split('\\n')[0])};t.onpaste=event=>{event.preventDefault();const put=event.clipboardData.getData('text/plain');text=all?put:text+put;all=false;draw()}</script>`,
  valueonly: `<title>valueonly</title><div id=h></div><button onclick="1">Dead</button><button onclick="out.textContent='on'">Go on</button><p id=out></p><script>const root=h.attachShadow({mode:'open'});root.innerHTML='<button>Generate</button><input aria-label=Code>';root.querySelector('button').onclick=()=>{root.querySelector('input').value='471b'}</script>`,
  asksafter: `<title>asksafter</title><p id=a>12,50</p><button onclick="confirm('Sure?')">Delete</button>`,
  sheetedit: `<title>sheetedit</title><table id=t border=1 role=presentation style="border-collapse:collapse"><tr><td style="width:90px;height:24px"></td><td style="width:90px"></td></tr><tr><td style="height:24px"></td><td></td></tr></table><div id=ed contenteditable=true style="position:absolute;width:90px;height:24px;z-index:-1"></div><script>t.onmousedown=event=>{event.preventDefault();const box=event.target.getBoundingClientRect();ed.style.left=box.left+'px';ed.style.top=box.top+'px';ed.focus()};ed.onpaste=event=>{event.preventDefault();event.clipboardData.getData('text/plain').split('\\n').forEach((line,row)=>line.split('\\t').forEach((text,column)=>{t.rows[row].cells[column].textContent=text}))}</script>`,
  alike: `<title>alike</title><select id=s aria-label=Plain><option>Weber</select><button onclick="out.textContent='on'">Go on</button><p id=out></p><button id=b role=combobox aria-haspopup=listbox aria-expanded=false aria-controls=m onclick="m.hidden=false;b.setAttribute('aria-expanded',true)">Client</button><div id=m role=listbox hidden><div role=option>Kovac Trading</div><div role=option>Kovac Trading</div><div role=option>Weber</div></div><script>b.onkeydown=event=>{if(event.key==='Escape'){m.hidden=true;b.setAttribute('aria-expanded',false)}};m.onclick=event=>{b.textContent=event.target.textContent;m.hidden=true;b.setAttribute('aria-expanded',false)}</script>`,
  putsback: `<title>putsback</title><label>Date of birth <input id=d value="23 Dec 2026"></label><label>City <input></label><button onclick="out.textContent=d.value">Send</button><p id=out></p><script>d.onblur=()=>{if(!/^\\d+ [A-Z][a-z]{2} \\d{4}$/.test(d.value))d.value='23 Dec 2026'}</script>`,
  garbles: `<title>garbles</title><label>Stay <input id=d placeholder="MM/dd/yyyy ~ MM/dd/yyyy"></label><button onclick="out.textContent=d.value||'empty'">Send</button><p id=out></p><script>d.oninput=()=>{if(d.value)d.value='03/dd/0820 ~ 02/07/0027'}</script>`,
  fresher: `<title>fresher</title><a href="/fresher?2">Leave</a><form><label>Name <input aria-invalid=true></label></form><button>Go</button>`,
  filled: `<title>filled</title><div id=menu></div><iframe style="position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff" srcdoc="<h1>Calendar</h1><button>Day</button>"></iframe><script>menu.innerHTML='<i hidden>x</i>'.repeat(3500)</script>`,
  autofill: `<title>autofill</title><label>Client <input autocomplete=new-password></label><label>Due <input type=date autocomplete=new-password></label><label>New password <input autocomplete=new-password></label>`,
  popform: `<title>popform</title><div role=toolbar><button onclick="f.hidden=false">Edit</button></div><div id=f hidden role=dialog aria-label="Edit" style="position:fixed;top:80px;left:80px;background:#fff;border:1px solid"><div><span>Edit</span></div><div><label>Name <input value=Konbu></label><div><button onclick="f.hidden=true">Save</button><button>Cancel</button></div></div></div>`,
  completes: `<title>completes</title><label>To <input id=d value="23-Dec-26"></label><script>let eager=true;d.oninput=()=>{if(eager&&d.value==='14-Jan'){eager=false;d.value='14-Jan-27'}}</script>`,
  pristine: `<title>pristine</title><form onsubmit="return false"><label>Street <input id=n></label></form><div id=box></div><button onclick="box.innerHTML='<label>Name <input aria-invalid=true></label><label>Country <input aria-invalid=true></label>'">Add field</button><button onclick="n.setAttribute('aria-invalid','true')">Send</button><button onclick="out.textContent='on'">Go on</button><p id=out>-</p>`,
  growing: `<title>growing</title><style>#m{position:absolute;left:60px;background:#fff;border:1px solid;width:160px;transform-origin:0 50%;transform:scale(1,.05);transition:transform .4s cubic-bezier(.25,.8,.25,1)}#m.on{transform:none}#m div{height:48px;line-height:48px}</style><div style="height:260px"></div><button id=b aria-haspopup=listbox aria-expanded=false style="margin-left:60px;height:40px;width:160px">minutes</button><script>const all=['minutes','hours','days','weeks'];b.onclick=()=>{document.getElementById('m')?.remove();const m=document.createElement('div');m.id='m';m.innerHTML=all.map(x=>'<div role=option>'+x+'</div>').join('');m.style.top=(260-all.indexOf(b.textContent)*48)+'px';document.body.append(m);b.setAttribute('aria-expanded','true');setTimeout(()=>m.classList.add('on'),150);m.onclick=e=>{b.textContent=e.target.textContent;b.setAttribute('aria-expanded','false');setTimeout(()=>m.remove(),250)}}</script>`,
  accents: `<title>accents</title><label>Region <select id=s><option>Choose<option>Tirol<option>Karnten</select></label><button id=b aria-haspopup=listbox aria-expanded=false onclick="u.hidden=!u.hidden;b.setAttribute('aria-expanded',!u.hidden)">State</button><ul role=listbox id=u hidden><li role=option>Tirol</li><li role=option>Karnten</li></ul><script>u.onclick=e=>{b.textContent=e.target.textContent;u.hidden=true;b.setAttribute('aria-expanded','false')}</script>`,
  board: `<title>board</title><div draggable=true role=button style="width:120px;padding:10px;border:1px solid">Input node</div><button onclick="ready=true">Ready</button><svg id=w class=canvas tabindex=0 width=600 height=400 style="border:1px solid"><g><rect x=5 y=5 width=60 height=30 fill=orange></rect><text x=10 y=60>Start</text></g><g><rect x=200 y=5 width=60 height=30 fill=orange></rect><text x=210 y=60>End</text></g><path d='M10 10L200 10' stroke=black></path></svg><script>let ready=false;w.ondragover=e=>e.preventDefault();w.ondrop=e=>{e.preventDefault();if(ready)w.insertAdjacentHTML('beforeend','<g><text x=300 y=200>Node 1</text></g>')};w.onpointerdown=()=>{}</script>`,
  dialogopen: `<title>dialogopen</title><p>words behind it</p><dialog id=x><p>Edit identity</p><button>Close</button></dialog><script>x.showModal()</script>`,
  vim: `<title>vim</title><style>.ace_editor{position:relative;width:500px;height:200px;border:1px solid}.ace_editor textarea{position:absolute;opacity:0;width:10px;height:10px}</style><div class=ace_editor id=ed><textarea class=ace_text-input></textarea><div class=ace_content></div></div><script>const lines=['first old line','second old line','third old line'];const box=document.querySelector('.ace_content');const t=document.querySelector('textarea');const draw=()=>box.innerHTML=lines.map(l=>'<div class=ace_line></div>').join('');const fill=()=>{draw();[...box.children].forEach((l,i)=>l.textContent=lines[i])};fill();ed.onmousedown=e=>{e.preventDefault();t.focus()};t.onkeydown=e=>{if(e.ctrlKey)e.preventDefault()};t.onpaste=e=>{e.preventDefault();lines.unshift(...e.clipboardData.getData('text').split('\\n'));fill()}</script>`,
};
