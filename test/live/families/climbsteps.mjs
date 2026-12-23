const out = '<p id=out></p>';
const float = '.back{position:fixed;inset:0;background:#0008}.box{position:absolute;left:300px;top:120px;background:#fff;padding:20px;width:420px}';
const list = 'border:1px solid;width:260px;position:absolute;background:#fff';
const search = (value, react) => `<title>Pharmacy</title><h1>Prescription</h1><label>Pharmacy <input id=f value="${value}" autocomplete=off></label><div id=m style="${list}" hidden></div><p style="margin-top:160px"><button onclick="out.textContent='sent '+f.value">Send</button></p>${out}<script>const all=['CVS Pharmacy #4521','Express Scripts Mail Pharmacy','Walgreens #12'];const draw=()=>{const q=f.value.toLowerCase();const found=all.filter(a=>a.toLowerCase().includes(q));m.hidden=!found.length;m.innerHTML=found.map(a=>'<div style="cursor:pointer;padding:5px" onclick="f.value=this.textContent;m.hidden=true">'+a+'</div>').join('')};${react}</script>`;
const dialog = ({ every = 0, after = '', extra = '', field = '<label>Tag name * <input id=tag placeholder="Tag"></label>' } = {}) => `<title>Tags</title><style>${float}</style><div id=app></div>${out}<script>let shown=false,tags=[],told='';const draw=()=>{app.innerHTML='<h1>Patient</h1><p>'+tags.join(' ')+'</p><button onclick="shown=true;draw()">+ Add tag</button>'+(shown?'<div class=back><div class=box role=dialog aria-modal=true aria-label="Add patient tag"><h2>Add patient tag</h2>${field}<label>Note <input id=note></label>${extra}<div class=error>'+told+'</div><button onclick="shown=false;draw()">Cancel</button><button onclick="add()">Add tag</button></div></div>':'')};const add=()=>{out.textContent+='pressed ';if(!tag.value){told='Tag name is required';return draw()}tags.push(tag.value+(note.value?'/'+note.value:''));told="";shown=false;draw()};draw();${every ? `setInterval(draw,${every})` : ''}${after}</script>`;
const rows = redraw => `<title>Requests</title><h1>Requests</h1><div id=box></div>${out}<script>let list=['Ana','Boris','Cara'].map(name=>({name,state:'open'}));const draw=()=>{box.innerHTML=list.map((one,i)=>'<div class=line><b>'+one.name+'</b> <span>'+one.state+'</span> <button onclick="act('+i+')">Acknowledge</button></div>').join('')};const act=i=>{out.textContent+=list[i].name+' ';${redraw}};draw()</script>`;
const routes = render => `<title>Clinic</title><nav><a href="#/patients">Patients</a> <a href="#/visits">Visits</a></nav><main id=v></main><script>const show=text=>{v.innerHTML='<h1>'+text+'</h1><table><tr><th>'+text+' name</th></tr><tr><td>'+text+' row</td></tr></table>'};const go=async()=>{const name=location.hash.slice(2)||'home';${render}};addEventListener('hashchange',go);show('home')</script>`;
const redrawnBox = `<title>Labels</title><h1>Labels</h1><div id=box></div><script>const on={Family:false,Work:false};const draw=()=>{box.innerHTML=Object.keys(on).map(n=>'<label><input type=checkbox name='+n+(on[n]?' checked':'')+'> '+n+'</label>').join('')};draw();`;

export const pages = {
  settings: `<title>Settings</title><h1>Notifications</h1><p><label><input type=checkbox id=men> Mentions</label></p><p>Digest <button role=switch aria-checked=true aria-label=Digest id=dig onclick="this.setAttribute('aria-checked',this.getAttribute('aria-checked')!=='true')">.</button></p><p><label>Sound <select id=snd><option>Chime<option>Bell<option>None</select></label></p><p><label>Weight <input type=range id=w min=100 max=900 value=450></label></p><fieldset><legend>Frequency</legend><label><input type=radio name=r checked> Daily</label><label><input type=radio name=r> Weekly</label></fieldset><p><label>Nickname <input id=nick value=Ana></label></p><div><span>List style</span> <div id=t role=button tabindex=0 aria-haspopup=listbox style="display:inline-block;border:1px solid;cursor:pointer">numbered ▾</div></div><div id=m style="${list}" hidden><div role=option onclick="pick(this)">numbered</div><div role=option onclick="pick(this)">bulleted</div></div><p><a href="#x" onclick="document.body.innerHTML='<h1>Other page</h1>'">Leave</a></p><script>t.onclick=()=>m.hidden=!m.hidden;const pick=o=>{t.textContent=o.textContent+' ▾';m.hidden=true}</script>`,
  redrawnlists: `<title>Look</title><h1>Look</h1><div id=box></div><script>const all={Theme:['System','Light','Dark'],Size:['Small','Large']};const now={Theme:'System',Size:'Small'};let open='';const draw=()=>{box.innerHTML=Object.keys(all).map(n=>'<div class=row><div><div>'+n+'</div><div>Choose the '+n.toLowerCase()+' you like.</div></div><div class=pick><div class=now style="cursor:pointer" onclick="shown(\\''+n+'\\')">'+now[n]+'</div>'+(open===n?'<div class=menu>'+all[n].map(o=>'<div style="cursor:pointer" onclick="take(\\''+n+'\\',\\''+o+'\\')">'+o+'</div>').join('')+'</div>':'')+'</div></div>').join('')};const shown=n=>{open=n;draw()};const take=(n,o)=>{now[n]=o;open='';draw()};draw()</script>`,
  rowsettings: `<title>Channels</title><h1>Channels</h1><table>${['Slack', 'Mail', 'Phone'].map(name => `<tr><td>${name}</td><td><button role=switch aria-checked=false aria-label=Enabled onclick="this.setAttribute('aria-checked','true')"></button></td></tr>`).join('')}</table>`,
  reverts: `<title>Prefs</title><h1>Prefs</h1><label><input type=checkbox id=a> Alerts</label><label>Tone <select id=s><option>Soft<option>Loud</select></label><button onclick="a.checked=false;s.selectedIndex=0">Apply</button><button onclick="out.textContent='ok'">Save</button><button onclick="a.checked=false">Reset</button>${out}`,
  during: dialog({ after: "addEventListener('pointerdown',e=>{if(window.once&&e.target.textContent==='Add tag'){once=false;setTimeout(draw)}},true)" }),
  bulk: `<title>List</title><h1>List</h1><table>${['Ana', 'Boris', 'Cara'].map(name => `<tr><td><input type=checkbox></td><td>${name}</td></tr>`).join('')}</table><button onclick="document.querySelectorAll('input').forEach(b=>b.checked=false);out.textContent='archived'">Archive</button>${out}`,
  chat: `<title>Chat</title><h1>Chat</h1><div id=log></div><input id=i aria-label=Message><button onclick="out.textContent='menu'">Menu</button>${out}<script>i.onkeydown=e=>{if(e.key==='Enter'){log.innerHTML+='<p>'+i.value+'</p>';i.value=''}}</script>`,
  prefilled: search('CVS Pharmacy #4521', 'f.oninput=draw;f.onfocus=draw'),
  deadsearch: search('', ''),
  deadfilled: search('Old name', ''),
  nomatch: search('', 'f.oninput=()=>{draw();n.textContent="Nothing found for "+f.value};document.body.insertAdjacentHTML("beforeend","<p id=n></p>")'),
  radios: `<title>Order</title><h1>Order</h1><fieldset><legend>Shipping</legend><label><input type=radio name=s value=a checked> Standard</label><label><input type=radio name=s value=b> Express</label></fieldset><div role=radiogroup aria-label=Plan>${['Free', 'Pro'].map(n => `<div role=radio tabindex=0 aria-checked=false onclick="for(const e of this.parentNode.children)e.setAttribute('aria-checked',e===this)">${n}</div>`).join('')}</div>`,
  lost: dialog({ after: "window.wipe=ms=>setTimeout(draw,ms)" }),
  always: dialog({ every: 250 }),
  chips: dialog({ field: `<div id=chips></div><label>Tag name * <input id=tag onblur="if(this.value){chips.innerHTML+=\\'<b>\\'+this.value+\\'</b>\\';got=(window.got||0)+1;this.outerHTML=\\'<input id=tag aria-label=&quot;Tag name *&quot;>\\'}"></label>` }),
  required: dialog(),
  acknowledge: rows("list[i].state='done';draw()"),
  vanish: rows('list.splice(i,1);draw()'),
  calendar: `<title>Week</title><header id=h></header><aside id=a></aside><main id=c></main><script>let w=6,view='';const draw=()=>{h.innerHTML='<div><button>Important</button><button onclick="view=\\'day\\';draw()">Day</button><button onclick="view=\\'week\\';draw()">Week</button></div><div><span>1-14 of 14</span> <button disabled>‹</button><button disabled>›</button></div>';if(view==='day')a.innerHTML='<div><button>‹</button><h3>Friday 6</h3><button>›</button></div>';a.style.display=view==='day'?'':'none';c.innerHTML=view==='week'?'<div class=week><div class=head><button onclick="w--;draw()">‹</button><h3>Mon '+w+' - Sun '+(w+6)+'</h3><button onclick="w++;draw()">›</button></div><p>'+(w===3?'Design Review':'nothing')+'</p></div>':'<p>Mail</p>'};draw()</script>`,
  remove: `<title>Cart</title><h1>Cart</h1><div id=box></div>${out}<script>let list=['Tea','Tea','Tea'].map((name,i)=>({name,i}));const draw=()=>{box.innerHTML=list.map(one=>'<div class=line><b>'+one.name+'</b> <button onclick="act('+one.i+')">Remove</button></div>').join('')};const act=i=>{out.textContent+=i+' ';list=list.filter(one=>one.i!==i);draw()};draw()</script>`,
  hidden: `<title>Layers</title><style>${float}</style><div id=app></div><script>const draw=open=>{app.innerHTML='<div style="cursor:pointer" onclick="1">Typography</div><button onclick="draw(true)">Rename</button>'+(open?'<div class=back><div class=box role=dialog aria-modal=true aria-label="Rename layer"><input aria-label=Name><button onclick="draw(false)">Cancel</button></div></div>':'')};draw(false)</script>`,
  slowroute: routes("await fetch('HOME/climbsteps/slow');show(name)"),
  lateroute: routes("setTimeout(()=>show(name),900)"),
  longroute: routes("await fetch('HOME/climbsteps/slower');show(name)"),
  chainroute: routes("await fetch('HOME/climbsteps/slow');await new Promise(go=>setTimeout(go,300));await fetch('HOME/climbsteps/slow');show(name)"),
  partroute: routes("document.querySelector('nav').dataset.on=name;v.querySelector('h1').textContent=name;await fetch('HOME/climbsteps/slow');show(name)"),
  waitroute: routes("setTimeout(()=>show(name),1800)"),
  deadroute: routes("if(name==='visits')show(name)"),
  slow: response => setTimeout(() => response.end('ok'), 2200),
  slower: response => setTimeout(() => response.end('ok'), 5000),
  twice: redrawnBox + "document.addEventListener('click',e=>{const b=e.target.closest('input');if(b)on[b.name]=!on[b.name]});document.addEventListener('change',e=>{on[e.target.name]=!on[e.target.name];draw()})</script>",
  early: redrawnBox + "document.addEventListener('click',e=>{if(e.target.closest('label'))draw()});document.addEventListener('change',e=>{on[e.target.name]=e.target.checked;draw()})</script>",
  stubborn: `<title>Plan</title><label><input type=checkbox id=a> Alerts</label><script>a.addEventListener('change',()=>setTimeout(()=>a.checked=false,20))</script>`,
  clickrows: `<title>Patients</title><h1>Patients</h1><table>${['Ana', 'Boris'].map(name => `<tr style="cursor:pointer" onclick="document.body.innerHTML='<h1>${name}</h1>'"><td>${name}</td></tr>`).join('')}</table>`,
  confirm: `<title>Invoice</title><style>${float}</style><h1>Invoice</h1><p id=state>Open</p><button onclick="d.style.display='block'">Void</button><div id=d class=back style="display:none"><div class=box role=dialog aria-modal=true aria-label="Void invoice"><p>Sure?</p><button onclick="d.style.display='none'">Cancel</button><button onclick="state.textContent='Voided';d.style.display='none'">Void</button></div></div>`,
  sliders: `<title>Sliders</title><p><label>Weight <input type=range id=w min=100 max=900 value=450></label></p><p id=l>Slant</p><div id=s role=slider tabindex=0 aria-label=Slant aria-valuemin=-10 aria-valuemax=0 aria-valuenow=-4 style="width:200px;height:20px;background:#ccc"></div><script>s.onkeydown=e=>{const now=+s.getAttribute('aria-valuenow');const to={ArrowRight:now+1,ArrowUp:now+1,ArrowLeft:now-1,ArrowDown:now-1,Home:-10,End:0}[e.key];if(to!==undefined)s.setAttribute('aria-valuenow',Math.max(-10,Math.min(0,to)))}</script>`,
};

const stopped = reply => /^Stopped/.test(reply.s);
const changed = reply => /changed: ([^\n]*)/.exec(reply.s)?.[1] || '';
export const cases = [
  ['a reply says what each control was and became', 'settings', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Mentions' }, { do: 'click', on: { text: 'Digest', role: 'switch' } }, { do: 'select', on: 'Sound', text: 'Bell' }, { do: 'type', on: 'Weight', text: '900' }, { do: 'click', on: 'Weekly' }, { do: 'select', on: { text: 'numbered', role: 'button' }, text: 'bulleted' }, { do: 'type', on: 'Nickname', text: 'Bo' }, { do: 'click', on: 'Leave' });
    const line = changed(reply);
    for (const part of ['Mentions: off -> on', 'Digest: on -> off', 'Sound: Chime -> Bell', 'Weight: 450 -> 900', 'Frequency: Daily -> Weekly', 'List style: numbered -> bulleted', 'Nickname: Ana -> Bo']) ok(part, line.includes(part), reply.s);
  }],
  ['a typed text the screen shows is not said twice', 'settings', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Nickname', text: 'Bo' });
    ok('only on screen', !/changed:/.test(reply.s) && /= "Bo"/.test(reply.s), reply.s);
  }],
  ['what was right already is no change', 'settings', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Mentions', to: false }, { do: 'select', on: 'Sound', text: 'Chime' });
    ok('quiet', !/changed:/.test(reply.s) && !stopped(reply), reply.s);
  }],
  ['a stopped plan says what changed before it', 'settings', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Mentions' }, { do: 'click', on: 'No such thing', secs: 0.4 });
    ok('said', stopped(reply) && changed(reply).includes('Mentions: off -> on'), reply.s);
  }],
  ['controls of the same name are told apart by their row, also inside each', 'rowsettings', async ({ act, ok }) => {
    const reply = await act({ do: 'each', of: ['Slack', 'Phone'], then: [{ do: 'check', on: { role: 'switch', near: '$it' } }] });
    ok('rows', /Enabled \(Slack\): off -> on/.test(changed(reply)) && /Enabled \(Phone\): off -> on/.test(changed(reply)), reply.s);
  }],
  ['a switch or list the page puts back is told', 'reverts', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Alerts' }, { do: 'select', on: 'Tone', text: 'Loud' }, { do: 'click', on: 'Apply' });
    ok('box', /Alerts shows off again after click "Apply"; you set on/.test(reply.s), reply.s);
    ok('list', /Tone shows "Soft" again after click "Apply"; you set "Loud"/.test(reply.s), reply.s);
    const kept = await act({ do: 'check', on: 'Alerts' }, { do: 'click', on: 'Save' });
    ok('kept', !/again after/.test(kept.s), kept.s);
    const reset = await act({ do: 'click', on: 'Reset' });
    ok('reset is meant', !/again after/.test(reset.s), reset.s);
  }],
  ['a list picked with two clicks is told, a password is not', 'settings', async ({ act, js, ok }) => {
    await js("nick.type='password'");
    const reply = await act({ do: 'click', on: { text: 'numbered', role: 'button' } }, { do: 'click', on: { text: 'bulleted', role: 'option' } }, { do: 'type', on: 'Nickname', text: 'geheim1' }, { do: 'click', on: 'Leave' });
    ok('list', changed(reply) === 'List style: numbered -> bulleted', reply.s);
  }],
  ['a kept secret in a plain field stays hidden in the change line', 'settings', async ({ act, ok }) => {
    const long = 'k7'.repeat(40);
    const reply = await act({ do: 'secret', name: 'key', value: long }, { do: 'type', on: 'Nickname', text: '{{secret.key}}' }, { do: 'click', on: 'Leave' });
    ok('hidden', /Nickname: Ana -> \(secret key\)/.test(reply.s) && !reply.s.includes('k7k7k7'), reply.s);
  }],
  ['lists that the page redraws whole are told by their title', 'redrawnlists', async ({ act, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'System', near: 'Theme' }, text: 'Dark' }, { do: 'click', on: { text: 'Small', near: 'Size' } }, { do: 'click', on: 'Large' });
    ok('both', changed(reply) === 'Theme: System -> Dark · Size: Small -> Large', reply.s);
    const menu = await act({ do: 'click', on: { text: 'Dark', near: 'Theme' } }, { do: 'click', on: { text: 'Large', near: 'Size' } });
    ok('opening is no change', !/changed:/.test(menu.s), menu.s);
  }],
  ['rows ticked for a common action are no settings that were lost', 'bulk', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: { role: 'checkbox', near: 'Ana' } }, { do: 'check', on: { role: 'checkbox', near: 'Boris' } }, { do: 'click', on: 'Archive' });
    ok('quiet', !stopped(reply) && !/again after|changed:/.test(reply.s), reply.s);
  }],
  ['a sent message is no change of its field and is not typed again', 'chat', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Message', text: 'hi', enter: true }, { do: 'click', on: 'Menu' });
    ok('once', (await js('log.textContent+i.value')) === 'hi' && !/changed:/.test(reply.s), reply.s);
  }],
  ['look and find work as steps', 'settings', async ({ act, call, ok }) => {
    const last = await call('act', { steps: [{ do: 'check', on: 'Mentions' }, { do: 'look' }] });
    ok('whole screen at the end', /Plan finished/.test(last.s) && /# Notifications/.test(last.s) && /textbox "Nickname"/.test(last.s), last.s);
    const middle = await act({ do: 'look' }, { do: 'find', queries: ['Sound', 'Nothing here'] }, { do: 'click', on: 'Leave' });
    ok('in the middle', /look: [^]*textbox "Nickname"[^]*Sound:\s+\[e\d+\] select "Sound"/.test(middle.s) && /Nothing here:\s+no match/.test(middle.s), middle.s);
    const seen = await call('act', { steps: [{ do: 'look', see: true }] });
    ok('picture', /<image>/.test(seen.s), seen.s);
    const word = await act({ do: 'find', text: 'Other page' });
    ok('find with text', /Other page/.test(word.s.split('Read:')[1] || ''), word.s);
  }],
  ['select replaces what a search field holds', 'prefilled', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Pharmacy', text: 'Express Scripts Mail Pharmacy' }, { do: 'click', on: 'Send' });
    ok('picked', (await js('out.textContent')) === 'sent Express Scripts Mail Pharmacy', reply.s);
  }],
  ['select says that a field did not react to typing', 'deadsearch', async ({ act, ok }) => {
    const reply = await act({ do: 'select', on: 'Pharmacy', text: 'Express Scripts' });
    ok('said', stopped(reply) && /"Express Scripts" was typed into e\d+, but no list came up/.test(reply.s) && !/Options now: none/.test(reply.s), reply.s);
  }],
  ['select in a filled field without a list says what it held', 'deadfilled', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Pharmacy', text: 'Express Scripts' });
    ok('said', stopped(reply) && (await js('f.value')) === 'Express Scripts' && /it held "Old name"/.test(reply.s), reply.s);
  }],
  ['select picks in a group of radio buttons', 'radios', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Shipping', text: 'Express' }, { do: 'select', on: { role: 'radiogroup', text: 'Plan' }, text: 'Pro' });
    ok('both', (await js("document.querySelector('[name=s]:checked').value+document.querySelector('[role=radio][aria-checked=true]').textContent")) === 'bPro', reply.s);
    const one = await act({ do: 'select', on: { role: 'radio', text: 'Express' }, text: 'Standard' });
    ok('from a radio', (await js("document.querySelector('[name=s]:checked').value")) === 'a', one.s);
    const none = await act({ do: 'select', on: 'Shipping', text: 'Drone' });
    ok('names what there is', stopped(none) && /Standard \| Express/.test(none.s), none.s);
  }],
  ['a field the page redrew empty is filled again before the button', 'lost', async ({ act, js, ok }) => {
    await js('wipe(2200)');
    const reply = await act({ do: 'click', on: '+ Add tag' }, { do: 'type', on: 'Tag name', text: 'VIP' }, { do: 'type', on: 'Note', text: 'by phone' }, { do: 'wait', secs: 2 }, { do: 'click', on: { text: 'Add tag', role: 'button', in: 'dialog' } }, { do: 'expect', see: 'VIP' });
    ok('added once', (await js('tags.join()+out.textContent')) === 'VIP/by phonepressed ', reply.s);
    ok('told', /the page had emptied "Tag name \*" and "Note", so they were filled again/.test(reply.s), reply.s);
  }],
  ['a field emptied while the button is pressed is filled before the press is repeated', 'during', async ({ act, js, ok }) => {
    await js('window.once=true');
    const reply = await act({ do: 'click', on: '+ Add tag' }, { do: 'type', on: 'Tag name', text: 'VIP' }, { do: 'click', on: { text: 'Add tag', role: 'button', in: 'dialog' } }, { do: 'expect', see: 'VIP' });
    ok('added once', (await js('tags.join()+out.textContent')) === 'VIPpressed ', (await js('tags.join()+out.textContent')) + reply.s);
  }],
  ['a page that keeps emptying a field stops the plan before the button', 'always', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: '+ Add tag' }, { do: 'type', on: 'Tag name', text: 'VIP' }, { do: 'wait', secs: 1 }, { do: 'click', on: { text: 'Add tag', role: 'button', in: 'dialog' } });
    ok('never an empty press', !(await js('told')), (await js('out.textContent')) + reply.s);
  }],
  ['a tag that became a chip is not typed again', 'chips', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: '+ Add tag' }, { do: 'type', on: 'Tag name', text: 'VIP' }, { do: 'type', on: 'Note', text: 'x' }, { do: 'click', on: { text: 'Add tag', role: 'button', in: 'dialog' } });
    ok('once', (await js('window.got')) === 1 && !/filled again/.test(reply.s), (await js('window.got')) + reply.s);
  }],
  ['a failed expect names the error and the empty fields of the open dialog', 'required', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: '+ Add tag' }, { do: 'click', on: { text: 'Add tag', role: 'button', in: 'dialog' }, maybe: true }, { do: 'expect', see: 'VIP', secs: 0.5 });
    ok('named', stopped(reply) && /Tag name is required/.test(reply.s.split('\n')[0]), reply.s);
    const later = await act({ do: 'expect', see: 'VIP', secs: 0.4 });
    ok('also later', /the dialog "Add patient tag" is open/.test(later.s) && /it says: Tag name is required/.test(later.s) && /still empty: "Tag name \*"/.test(later.s), later.s);
  }],
  ['each over ids goes on when the rows are redrawn', 'acknowledge', async ({ first, act, js, ok }) => {
    const ids = [...first.s.matchAll(/\[(e\d+)\] button "Acknowledge"/g)].map(match => match[1]);
    const reply = await act({ do: 'each', of: ids, then: [{ do: 'click', on: '$it' }] });
    ok('all once', (await js('out.textContent')) === 'Ana Boris Cara ', (await js('out.textContent')) + reply.s);
  }],
  ['each over ids presses the right ones when rows leave', 'vanish', async ({ first, act, js, ok }) => {
    const ids = [...first.s.matchAll(/\[(e\d+)\] button "Acknowledge"/g)].map(match => match[1]);
    const reply = await act({ do: 'each', of: [ids[0], ids[1]], then: [{ do: 'click', on: '$it' }] });
    ok('never another row', /^Ana (Boris )?$/.test(await js('out.textContent')), (await js('out.textContent')) + reply.s);
  }],
  ['a button in a redrawn header is found again by its place', 'calendar', async ({ act, js, ok }) => {
    await act({ do: 'click', on: 'Day' });
    const shown = await act({ do: 'click', on: 'Week' });
    const id = /\[(e\d+)\] button "‹"[^\n]*\n[^\n]*Mon 6/.exec(shown.s)?.[1];
    const reply = await act({ do: 'repeat', then: [{ do: 'click', on: id }], until: { see: 'Design Review' }, max: 8 });
    ok('reached', !!id && (await js('w')) === 3 && !stopped(reply), shown.s + reply.s);
  }],
  ['an id whose twin moved into its place is not pressed', 'remove', async ({ first, act, js, ok }) => {
    const ids = [...first.s.matchAll(/\[(e\d+)\] button "Remove"/g)].map(match => match[1]);
    await act({ do: 'click', on: ids[0] }, { do: 'click', on: ids[0] });
    ok('one press', (await js('out.textContent')) === '0 ', await js('out.textContent'));
  }],
  ['an id behind an open dialog is not called gone', 'hidden', async ({ first, act, ok }) => {
    const id = /\[(e\d+)\] clickable "Typography"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: 'Rename' }, { do: 'click', on: id });
    ok('said', stopped(reply) && /the dialog "Rename layer" is open and covers the page \(buttons: Cancel e\d+\)/.test(reply.s) && !/is gone from the page/.test(reply.s), reply.s);
  }],
  ...['slowroute', 'lateroute', 'longroute', 'chainroute', 'partroute', 'waitroute'].map(page => [`goto between hash routes waits for the new view (${page})`, page, async ({ act, HOME, ok }) => {
    const reply = await act({ do: 'goto', url: `${HOME}/climbsteps/${page}#/visits` }, { do: 'read', on: 'table', as: 'table' });
    ok('new view', /table: visits name/.test(reply.s) && !/still shows/.test(reply.s), reply.s);
  }]),
  ['goto to a route the page ignores says so', 'deadroute', async ({ act, ok }) => {
    const reply = await act({ do: 'goto', url: '#/nowhere' }, { do: 'read', on: 'table', as: 'table' });
    ok('said', /the address changed, but the page still shows the same/.test(reply.s), reply.s);
  }],
  ...['twice', 'early'].map(page => [`a box the page redraws without the tick is explained (${page})`, page, async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Work' });
    ok('why', stopped(reply) && /stayed off: the page redrew it on the click and left it off/.test(reply.s), reply.s);
  }]),
  ['a box the page puts back is explained', 'stubborn', async ({ act, ok }) => {
    const reply = await act({ do: 'check', on: 'Alerts' });
    ok('why', stopped(reply) && /stayed off/.test(reply.s), reply.s);
  }],
  ['tabs over rows without an address says what to use', 'clickrows', async ({ act, ok }) => {
    const reply = await act({ do: 'tabs', on: { role: 'row' }, then: [{ do: 'read', on: 'main' }] });
    ok('each', stopped(reply) && /2 matches, but none holds an address/.test(reply.s) && /each/.test(reply.s), reply.s);
    const none = await act({ do: 'tabs', on: { role: 'row', text: 'Zoe' }, secs: 0.3 });
    ok('nothing there', stopped(none) && /no row containing "Zoe"/.test(none.s), none.s);
  }],
  ['the dialog step points at a dialog the page drew itself', 'confirm', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Void' }, { do: 'dialog', accept: true, secs: 0.3 }, { do: 'expect', see: 'Voided' });
    ok('named, not pressed', stopped(reply) && /the page drew its own dialog "Void invoice"[^]*Void e\d+/.test(reply.s) && (await js('state.textContent')) === 'Open', reply.s);
    const plan = await act({ do: 'click', on: { text: 'Cancel', in: 'dialog' } }, { do: 'click', on: 'Void' }, { do: 'click', on: { text: 'Void', in: 'dialog' } }, { do: 'expect', see: 'Voided' });
    ok('in one plan', !stopped(plan), plan.s);
  }],
  ['a slider takes max and min, and a number outside its range', 'sliders', async ({ act, js, ok }) => {
    const top = await act({ do: 'type', on: { text: 'Weight', role: 'slider' }, text: 'max' }, { do: 'type', on: { text: 'Slant', role: 'slider' }, text: 'min' });
    ok('ends', (await js("w.value+'/'+s.getAttribute('aria-valuenow')")) === '900/-10' && !stopped(top), (await js("w.value+'/'+s.getAttribute('aria-valuenow')")) + top.s);
    const far = await act({ do: 'type', on: { text: 'Weight', role: 'slider' }, text: '2000' }, { do: 'type', on: { text: 'Slant', role: 'slider' }, text: '-50' });
    ok('says where it stands', /stands at 900, not 2000/.test(far.s) && /stands at -10, not -50/.test(far.s), far.s);
    const word = await act({ do: 'type', on: { text: 'Slant', role: 'slider' }, text: 'bold' });
    ok('no word', stopped(word) && /-10 to 0/.test(word.s), word.s);
  }],
];
