const list = ['Fix login', 'Add labels', 'Clean cache', 'Write docs'];
export const pages = {
  slowsearch: `<title>Slow search</title><h1>Tasks</h1><main><input id=q placeholder="Search tasks" oninput="clearTimeout(window.t);t=setTimeout(draw,350)"><div id=rows></div></main>
    <script>function draw(){rows.innerHTML=${JSON.stringify(list)}.filter(x=>x.toLowerCase().includes(q.value.toLowerCase())).map(x=>'<p>'+x+'</p>').join('')||'<p>Nothing found</p>'}draw()</script>`,
  epics: `<title>Epics</title><main id=m></main><div id=dlg style="display:none;position:fixed;inset:20px;background:#fff"><h2>Set epic</h2><button onclick="dlg.style.display='none'">×</button><div id=body></div><button onclick="save()">Save</button></div>
    <script>const held={1:'None',2:'Beta'};const at=()=>location.hash.slice(1)||'1';
    function draw(){m.innerHTML='<h1>Issue '+at()+'</h1><p>Epic '+held[at()]+'</p><button onclick="edit()">Edit epic</button>'}
    function edit(){body.innerHTML=['None','Alpha','Beta'].map(x=>'<label><input type=radio name=epic value='+x+(held[at()]===x?' checked':'')+'> '+x+'</label>').join('');dlg.style.display='block'}
    function save(){held[at()]=document.querySelector('[name=epic]:checked').value;dlg.style.display='none';draw()}
    onhashchange=draw;draw()</script>`,
  reverts: `<title>Alerts</title><h1>Alerts</h1><div id=box></div><script>function draw(){box.innerHTML='<label>Timeframe <select><option>Never</option><option selected>24 hours</option></select></label><button onclick="draw()">Store settings</button>'}draw()</script>`,
  cards: `<title>Meds</title><h1>Meds</h1><main>${['Lisinopril', 'Metformin', 'Atorvastatin'].map((name, at) => `<div class=card><div class=n>${name} ${at + 1}0mg</div><div>Take ${at + 1} daily</div><button>Actions</button></div>`).join('')}</main>`,
  icons: `<title>Icons</title><h1>Icons</h1><button onclick="out.textContent='starred'"><svg class="icon-star" data-icon="star" width=20 height=20><rect width=20 height=20 /></svg></button><button onclick="out.textContent='binned'"><svg data-icon="trash" width=20 height=20><rect width=20 height=20 /></svg></button>
    <div style="cursor:pointer;width:400px;padding:4px" onclick="out.textContent+='row '"><span style="display:inline-block;width:20px">MP</span><span style="cursor:pointer;display:inline-block;width:360px" onclick="out.textContent+='subject '">Research findings of March</span></div>
    <p id=out></p>`,
  twins: `<title>Twins</title><h1>People</h1><div id=app></div><script>let typed='',top1='';function draw(){app.innerHTML='<input id=global placeholder="Find people"><input id=local placeholder="Find people"><p id=said></p>';app.querySelector('#global').value=top1;app.querySelector('#local').value=typed;said.textContent='Shown for: '+typed;local.oninput=e=>{typed=e.target.value;draw()};app.querySelector('#global').oninput=e=>{top1=e.target.value}}draw()</script>`,
  deafroute: `<title>Routes</title><main id=m></main><script>const go=()=>{const id=location.hash.slice(2);if(id||!m.innerHTML)m.innerHTML='<h1>'+(id?'Patient '+id:'All patients')+'</h1>'};onhashchange=go;go()</script>`,
  drawn: `<title>Drawn</title><style>.custom-checkbox{width:16px;height:16px;border:1px solid}.checked{background:#00f}label{cursor:pointer;display:flex}</style><h1>Interests</h1><div id=app></div><label>Notes (optional)</label><input id=n><script>const on={Jobs:true,School:false,Job:false};function draw(){app.innerHTML=Object.keys(on).map(k=>'<label class="checkbox-row" data-k="'+k+'"><div class="custom-checkbox'+(on[k]?' checked':'')+'"></div><span class="checkbox-label">'+k+'</span></label>').join('')}document.addEventListener('click',e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(k){on[k]=!on[k];draw()}});draw()</script>`,
  moved: `<title>Moved</title><main id=m></main><button onclick="n+=2;draw()">More</button><script>let n=7;function draw(){m.innerHTML='<div><button data-n='+n+'>Friends '+n+'</button><button>Work 3</button></div>'}draw()</script>`,
  sessions: `<title>Sessions</title><style>.row{border:1px solid;cursor:auto}.sum{cursor:pointer;padding:6px;display:flex;gap:8px}</style><main><h2>Security</h2><h3>Sessions</h3><div class=list>${['Chrome on Mac', 'Safari on iPhone', 'Edge on Windows', 'Chrome on Linux'].map(name => `<div class=row><div class=sum data-do=open data-n="${name}"><div>▣</div><div><div>${name}</div><div>Austin, TX, US · 2w ago</div></div><button data-do=revoke>Revoke access</button></div></div>`).join('')}</div><p id=out></p></main><script>document.addEventListener('click',e=>{const t=e.target.closest('[data-do]');if(t)out.textContent+=t.dataset.do+' '+(t.dataset.n||'')+'; '})</script>`,
  contact: `<title>Invoice</title><main><h1>New invoice</h1><form><div><div>To *</div><div><input id=to placeholder="Search contacts..."></div></div><div><div>Title</div><div><input id=ti placeholder="Optional title"></div></div></form></main>`,
  crumbs: `<title>Crumbs</title><nav><button onclick="out.textContent='nav'">Issues 57</button><button>Boards</button></nav><main><button onclick="out.textContent='crumb'">Issues</button><h1>Issue 5</h1><button onclick="dlg.hidden=false">Add tag</button><p id=out></p></main><div id=dlg hidden style="position:fixed;inset:0;background:#fff;z-index:9"><h2>New tag</h2><input id=t placeholder="Tag name"><button>Store</button></div>`,
  wiped: `<title>Wiped</title><h1>Tags</h1><p id=out></p><div id=app></div><script>let open=false;function draw(){app.innerHTML='<button onclick="open=true;draw()">New tag</button>'+(open?'<div style="position:fixed;inset:0;background:#fff;z-index:9"><h2>New tag</h2><input id=t placeholder="Tag name" oninput="clearTimeout(window.z);z=setTimeout(draw,30)"><button onclick="out.textContent+=t.value?t.value+\\' \\':\\'none \\';open=false;draw()">Store</button></div>':'')}draw()</script>`,
  records: `<title>Records</title><h1>Records</h1><div id=app></div><script>const held={A:'Annual',B:'Pre-Op'};let at='';function draw(){app.innerHTML=Object.keys(held).map(k=>'<button onclick="at=\\''+k+'\\';draw()">Edit '+k+'</button>').join('')+(at?'<div><label>Tags <input id=g value="'+held[at]+'"></label><button onclick="held[at]=g.value;at=\\'\\';draw()">Store</button></div>':'')}draw()</script>`,
  glide: `<title>Glide</title><h1>Tags</h1><p id=out></p><div id=app></div><script>let open=true;function draw(){app.innerHTML=open?'<div style="position:fixed;inset:0;background:#fff;z-index:9"><h2>New tag</h2><input id=t placeholder="Tag name"><button id=go>Store</button></div>':'';if(open){go.onmouseenter=()=>{if(!window.once){once=1;draw()}};go.onclick=()=>{out.textContent+=t.value||'none';open=false;draw()}}}draw()</script>`,
  vaccine: `<title>Vaccine</title><style>.dd{position:relative;width:200px;border:1px solid;cursor:pointer}.menu{display:none;position:absolute;background:#fff;border:1px solid;z-index:5}.open .menu{display:block}</style><h1>Vaccine</h1><div id=app></div><button onclick="out.textContent=JSON.stringify(held)+lot.value">Store</button><p id=out></p>
    <script>const held={Maker:'',Site:'',Payer:'Private'},all={Maker:['Pfizer','Merck'],Site:['Left Deltoid','Right Deltoid'],Payer:['Private','Medicare']};
    app.innerHTML=Object.keys(all).map(k=>'<div class=form-group><label>'+k+'</label><div class="dd custom-dropdown" id='+k+'><div class=dropdown-trigger><span>'+(held[k]||'Select...')+'</span><span>▾</span></div><div class="menu dropdown-menu">'+all[k].map(o=>'<div class=dropdown-option>'+o+'</div>').join('')+'</div></div></div>').join('')+'<label>Lot # <input id=lot></label>';
    app.onclick=e=>{const d=e.target.closest('.dd');if(!d)return;const o=e.target.closest('.dropdown-option');if(o){held[d.id]=o.textContent;d.querySelector('span').textContent=o.textContent;d.classList.remove('open')}else d.classList.toggle('open')}</script>`,
  ticket: `<title>Ticket</title><h1>Ticket</h1><fieldset><legend>Priority</legend><label><input type=radio name=p value=l> Low</label><label><input type=radio name=p value=m> Medium</label></fieldset><fieldset><legend>Channel</legend><label><input type=radio name=c value=e> Email</label><label><input type=radio name=c value=t> Phone</label></fieldset><label>Subject <input id=s></label>`,
  drugs: `<title>Drugs</title><h1>Order</h1><div style="height:150px;overflow:auto;border:1px solid"><div>Medication</div><input id=q placeholder="Search drugs" oninput="hits.innerHTML=q.value?['100mg','300mg','400mg'].map(x=>'<div class=hit style=cursor:pointer;padding:20px onclick=pick(this)>Gabapentin '+x+'</div>').join(''):''"><div id=hits></div></div><p id=out></p><script>function pick(e){out.textContent=e.textContent}</script>`,
  toggled: `<title>Toggled</title><style>.menu{display:none}.open .menu{display:block}</style><h1>Visit</h1><div><label>Kind</label><div class="dd custom-dropdown" id=dd><div class=dropdown-trigger><span id=v>Select...</span> ▾</div><div class="menu dropdown-menu"><div class=dropdown-option>School talk</div><div class=dropdown-option>Review</div></div></div></div><script>dd.onclick=e=>{const o=e.target.closest('.dropdown-option');if(o)v.textContent=o.textContent;dd.classList.toggle('open')}</script>`,
  editor: `<title>Editor</title><h1>People</h1><button onclick="dlg.style.display='block'">Edit</button><p id=out></p><div id=dlg style="display:none;position:fixed;inset:0;background:#fff"><div role=dialog aria-label="Edit person"><label>Name <input id=n></label><button onclick="out.textContent+=n.value+';';dlg.style.display='none'">Save</button></div></div>`,
  kinds: `<title>Kinds</title><h1>Kinds</h1><table><tr><th>Kind<th>Length<th>Do</tr>${[['Visit', '20 min'], ['Follow-Up', '20 min'], ['Follow-Up', '40 min'], ['Talk', '40 min']].map(([kind, long]) => `<tr><td>${kind}<td>${long}<td><button onclick="out.textContent='${kind} ${long}'">Edit</button></tr>`).join('')}</table><p id=out></p>`,
  idle: `<title>Idle</title><h1>Idle</h1><button>Home</button><p>Saved text</p>`,
  long: `<title>Same</title><h1>Same</h1><main><p>${'The same words stand here for every row. '.repeat(5)}</p></main><button onclick="1">One</button>`,
};
export const cases = [
  ['a read after typing waits for a search that starts late', 'slowsearch', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Search tasks', text: 'labels' }, { do: 'read', on: 'main', as: 'one' }, { do: 'type', on: 'Search tasks', text: 'zzz' }, { do: 'read', on: 'main', as: 'two' }, { do: 'type', on: 'Search tasks', text: '' }, { do: 'read', on: 'main', as: 'three' });
    const [one, two, three] = ['one', 'two', 'three'].map(name => new RegExp(`- ${name}: ([^]*?)(?=\\n- |\\n\\(t)`).exec(reply.s)?.[1] || '');
    ok('filtered', /Add labels/.test(one) && !/Fix login/.test(one), reply.s);
    ok('empty', /Nothing found/.test(two), reply.s);
    ok('all back', /Fix login/.test(three) && /Write docs/.test(three), reply.s);
  }],
  ['a look after typing waits as well', 'slowsearch', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Search tasks', text: 'cache' }, { do: 'look' });
    ok('filtered', /Clean cache/.test(reply.s) && !/^(?!-).*Fix login/m.test(reply.s), reply.s);
  }],
  ['a change stays with the page it was made on', 'epics', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Edit epic' }, { do: 'click', on: { role: 'radio', text: 'Alpha' } }, { do: 'click', on: 'Save' }, { do: 'goto', url: '#2' }, { do: 'click', on: 'Edit epic' });
    ok('own values', /changed: Set epic: None -> Alpha/.test(reply.s), reply.s);
  }],
  ['a choice the page takes back is told, also when it draws the field anew', 'reverts', async ({ act, ok }) => {
    const reply = await act({ do: 'select', on: 'Timeframe', text: 'Never' }, { do: 'click', on: 'Store settings' });
    ok('told', /Timeframe shows "24 hours" again after .*Store settings/.test(reply.s) && !/-> Never/.test(reply.s), reply.s);
  }],
  ['rows named one or the other are all read', 'cards', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { role: 'row', text: 'Lisinopril|Atorvastatin|Ibuprofen' } });
    ok('both', /Take 1 daily/.test(reply.s) && /Take 3 daily/.test(reply.s) && !/Take 2 daily[^]*\(t/.test(reply.s.split('(t')[0]), reply.s);
    ok('the missing one', /no row with "Ibuprofen"/.test(reply.s), reply.s);
  }],
  ['an icon is found by its guessed name with css', 'icons', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: 'button', text: 'star' } });
    ok('pressed', (await js('out.textContent')) === 'starred', reply.s);
  }],
  ['two names for one spot are no choice', 'icons', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Research findings' });
    ok('pressed once', (await js('out.textContent')) === 'subject row ', reply.s);
  }],
  ['a click without effect does not stop mere reading', 'idle', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Home' }, { do: 'read', on: 'body' });
    ok('read', /Plan finished/.test(reply.s) && /no visible effect/.test(reply.s) && /Saved text/.test(reply.s), reply.s);
  }],
  ['the same read in a loop is printed once', 'long', async ({ act, ok }) => {
    const reply = await act({ do: 'each', of: ['a', 'b', 'c'], then: [{ do: 'read', on: 'main', as: 'it' }, { do: 'js', code: '1' }] });
    ok('once', (reply.s.match(/the same as the one above/g) || []).length === 2 && !/ran a script[^]*ran a script/.test(reply.s), reply.s);
  }],
  ['a field drawn anew at the first letter gets the whole text, also beside its twin', 'twins', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { role: 'textbox', text: 'Find people', which: 'last' }, text: 'Stanford' });
    ok('whole', (await js('app.querySelector("#local").value + "|" + app.querySelector("#global").value')) === 'Stanford|', reply.s);
  }],
  ['an address the page does not follow is loaded', 'deafroute', async ({ act, ok }) => {
    const reply = await act({ do: 'goto', url: '#/7' }, { do: 'goto', url: '#/' }, { do: 'read', on: 'main' });
    ok('loaded', /All patients/.test(reply.s) && /so it was reloaded/.test(reply.s), reply.s);
  }],
  ['a drawn tick box in a label shows its state and takes check', 'drawn', async ({ first, act, js, ok }) => {
    ok('state', /checkbox "Jobs" checked/.test(first.s) && /checkbox "School"(?! checked)/.test(first.s) && /checkbox "Job"/.test(first.s), first.s);
    const reply = await act({ do: 'check', on: 'Jobs' }, { do: 'check', on: 'School' }, { do: 'type', on: { label: 'Notes', role: 'textbox' }, text: 'hi' });
    ok('set', (await js('JSON.stringify(on) + n.value')) === '{"Jobs":true,"School":true,"Job":false}hi', reply.s);
  }],
  ['an id that is gone names what stands there now', 'moved', async ({ first, act, ok }) => {
    const id = /\[(e\d+)\] button "Friends 7"/.exec(first.s)?.[1];
    const reply = await act({ do: 'click', on: 'More' }, { do: 'click', on: id });
    ok('followed or told', /Plan finished|In its place now: \[e\d+\] button "Friends 9"/.test(reply.s), reply.s);
  }],
  ['a row holding its own button is clicked by its words', 'sessions', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Chrome on Linux', role: 'clickable' } }, { do: 'click', on: { text: 'Safari on iPhone', role: 'clickable' } });
    ok('both', (await js('out.textContent')) === 'open Chrome on Linux; open Safari on iPhone; ', reply.s);
  }],
  ['form finds a field by the words above it when its name is only a hint', 'contact', async ({ act, js, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'To', a: 'Cloud' }, { q: 'Title', a: 'Work' }] });
    ok('filled', (await js('to.value + ti.value')) === 'CloudWork', reply.s);
  }],
  ['a name inside a region is looked for there, whatever matches better elsewhere', 'crumbs', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Issues', role: 'button', in: 'nav' } });
    ok('nav', (await js('out.textContent')) === 'nav', reply.s);
  }],
  ['reading main under a dialog reads main alone', 'crumbs', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Add tag' }, { do: 'read', on: 'main' });
    const read = /- main: ([^]*?)\n\(t/.exec(reply.s)?.[1] || '';
    ok('only main', /Issue 5/.test(read) && !/Boards|Tag name/.test(read), reply.s);
  }],
  ['text a redraw wiped is put back before the press, in a dialog that is not marked as one', 'wiped', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'New tag' }, { do: 'type', on: 'Tag name', text: 'Blue' }, { do: 'js', code: 'draw()' }, { do: 'click', on: 'Store' });
    ok('kept', !/none/.test(await js('out.textContent')), reply.s);
  }],
  ['the same field of two records is told apart', 'records', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Edit A' }, { do: 'type', on: 'Tags', text: 'Annual, Seen' }, { do: 'click', on: 'Store' }, { do: 'click', on: 'Edit B' }, { do: 'type', on: 'Tags', text: 'Pre-Op, Seen' }, { do: 'click', on: 'Store' });
    ok('two', /Tags: Annual -> Annual, Seen/.test(reply.s) && /Tags: Pre-Op -> Pre-Op, Seen/.test(reply.s), reply.s);
  }],
  ['text wiped while the mouse is on its way is put back too', 'glide', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Tag name', text: 'Blue' }, { do: 'click', on: 'Store' });
    ok('kept', (await js('out.textContent')) === 'Blue', reply.s);
  }],
  ['form fills drawn dropdowns by label and by id', 'vaccine', async ({ act, find, js, ok }) => {
    const id = /\[(e\d+)\] dropdown "Payer"/.exec((await find('Payer')).s)?.[1];
    const reply = await act({ do: 'form', answers: [{ q: 'Maker', a: 'Pfizer' }, { q: 'Site', a: 'Left Deltoid' }, { q: id, a: 'Medicare' }, { q: 'Lot', a: 'L7' }] }, { do: 'click', on: 'Store' });
    ok('all', (await js('out.textContent')) === '{"Maker":"Pfizer","Site":"Left Deltoid","Payer":"Medicare"}L7', id + reply.s);
  }],
  ['a form with an answer that fits nowhere does not go on to store', 'vaccine', async ({ act, js, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Maker', a: 'Merck' }, { q: 'Expiry', a: '2027' }] }, { do: 'click', on: 'Store' });
    ok('stopped', /Stopped/.test(reply.s) && /no field matched: "Expiry"/.test(reply.s) && (await js('out.textContent')) === '', reply.s);
    const after = await act({ do: 'form', answers: [{ q: 'Maker', a: 'Merck' }, { q: 'Expiry', a: '2027' }], maybe: true }, { do: 'click', on: 'Store' });
    ok('told and stored', /no field matched: "Expiry"/.test(after.s) && /Merck/.test(await js('out.textContent')), after.s);
  }],
  ['form takes yes for one radio button, by name or id', 'ticket', async ({ act, find, js, ok }) => {
    const id = /\[(e\d+)\] radio "Phone"/.exec((await find('Phone')).s)?.[1];
    const reply = await act({ do: 'form', answers: [{ q: 'Medium', a: 'yes' }, { q: id, a: 'yes' }, { q: 'Subject', a: 'Login' }] });
    ok('both', (await js('[...document.querySelectorAll(":checked")].map(x=>x.value).join()+s.value')) === 'm,tLogin' && !/no field/.test(reply.s), id + reply.s);
  }],
  ['suggestions cut off by a small box are named', 'drugs', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Search drugs', text: 'Gaba' });
    ok('named', /300mg" \(scroll for: "Gabapentin 400mg"\)/.test(reply.s), reply.s);
    await act({ do: 'click', on: 'Gabapentin 400mg' });
    ok('picked', (await js('out.textContent')) === 'Gabapentin 400mg', '');
  }],
  ['a drawn dropdown left open by a wrong pick takes the next pick', 'toggled', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Kind', text: 'School lecture', maybe: true }, { do: 'select', on: 'Kind', text: 'School talk' });
    ok('picked', (await js('v.textContent')) === 'School talk', reply.s);
  }],
  ['a form whose dialog closes on next is done', 'editor', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Edit' }, { do: 'form', in: 'dialog', answers: [{ q: 'Name', a: 'Mila' }], next: 'Save' }, { do: 'click', on: 'Edit' }, { do: 'form', in: 'dialog', answers: [{ q: 'Name', a: 'Ana' }], next: 'Save' });
    ok('both', (await js('out.textContent')) === 'Mila;Ana;' && /Plan finished/.test(reply.s), reply.s);
  }],
  ['near takes a row as a read prints it', 'kinds', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Edit', near: 'Follow-Up | 40 min' } });
    ok('that row', (await js('out.textContent')) === 'Follow-Up 40 min', reply.s);
  }],
];
