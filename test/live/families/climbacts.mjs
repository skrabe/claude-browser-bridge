const out = '<p id=out></p>';
const drop = (label, options, script) => `<title>Order</title><style>#t{border:1px solid;padding:6px;width:260px;cursor:pointer}#m{border:1px solid;width:260px}#m div{padding:6px;cursor:pointer}</style><h1>Stop order</h1><div id=t>${label}</div><div id=m hidden></div><button onclick="out.textContent='saved '+chosen">Save order</button>${out}<script>let chosen='';const options=${JSON.stringify(options)};${script}</script>`;
const redraws = body => `<title>Contacts</title><h1>Contacts</h1><div id=box></div><p id=n></p><script>let value='',events=0;const draw=()=>{box.innerHTML='<input placeholder="Search contacts" aria-label="Search contacts">';const f=box.firstChild;f.value=value;f.oninput=()=>{events++;${body}};return f};draw()</script>`;
const views = ({ full }) => {
  const cards = [['#21', 'Login fails', 'Ana'], ['#48', 'Slow export', 'Boris'], ['#63', 'Typo in mail', 'Cara']];
  if (full) return cards.map(([id, title]) => `<li class=card><a href="issue?${id.slice(1)}">${id} ${title}</a></li>`).join('');
  return `<title>Board</title><h1 id=h>Board</h1><div id=view></div><script>const cards=${JSON.stringify(cards)};const list=()=>{h.textContent='Board';view.innerHTML=cards.map(([id,title],i)=>'<div class=card style="cursor:pointer;padding:8px" onclick="open1('+i+')">'+id+' '+title+'</div>').join('')};const open1=i=>{h.textContent='Issue '+cards[i][0];view.innerHTML='<button onclick="list()">Back to board</button><p id=owner>Owner: '+cards[i][2]+'</p><label>Comment <input id=c></label><button onclick="posted.push(cards['+i+'][0]+\\'=\\'+c.value)">Post</button>'};const posted=[];list()</script>`;
};
const settings = (extra = '') => `<title>Slides</title><style>.on{font-weight:bold}</style><h1 id=h>Transition</h1><div id=box></div><button onclick="draw()">Apply</button><button onclick="saved=d.value;draw()">Save</button><button onclick="draw()">Cancel</button>${extra}<script>let saved='400';const draw=()=>{box.innerHTML='<label>Duration (ms) <input id=d></label>';d.value=saved};draw()</script>`;
const switches = `<style>.sw{position:relative;display:inline-block;width:40px;height:20px}.sw input{opacity:0;width:0;height:0}.sl{position:absolute;inset:0;background:#ccc;cursor:pointer}input:checked+.sl{background:#39f}.toggle{display:inline-block;width:40px;height:20px;background:#ccc;cursor:pointer}.toggle.on{background:#39f}</style>`;
const HOW = { blocks: "b.style.pointerEvents='none'", disables: 'b.disabled=true', covers: "veil.style.display='block'", removes: 'b.remove()' };
const reacts = (event, how) => `<title>${event}</title><style>#veil{display:none;position:fixed;inset:0;background:#fff8}</style><p id=out></p><button id=b on${event}="c++;out.textContent='picked '+c;${HOW[how]}">Eight</button><div id=veil></div><button onclick="out.textContent+=' next'" style="position:relative;z-index:2">Other</button><script>let c=0</script>`;

export const pages = {
  dead: `<title>Visit</title><h1>New visit</h1><p><label>Patient <input id=p></label></p><p><label>Nurse <input id=q value="Mary Jones" onclick="out.textContent='nurse'"></label></p><button onclick="out.textContent='scheduled'">Schedule</button>${out}`,
  silentlist: drop('Select reason…', ['I want to discontinue this medication', 'Side effects'], `t.onclick=()=>{m.hidden=!m.hidden;m.innerHTML=options.map(o=>'<div onclick="chosen=this.dataset.o;m.hidden=true" data-o="'+o+'">'+(o===chosen?'✓ ':'')+o+'</div>').join('')}`),
  arialist: drop('Select reason…', ['Discontinue', 'Side effects'], `m.innerHTML=options.map(o=>'<div role=option aria-selected=false>'+o+'</div>').join('');t.onclick=()=>m.hidden=!m.hidden;m.onclick=e=>{for(const o of m.children)o.setAttribute('aria-selected',o===e.target);chosen=e.target.textContent;m.hidden=true}`),
  deadlist: drop('Select reason…', ['Discontinue', 'Side effects'], `t.onclick=()=>{m.hidden=!m.hidden;m.innerHTML=options.map(o=>'<div onclick="m.hidden=true" onmouseover="this.className=\\'active\\'">'+o+'</div>').join('')}`),
  redrawn: redraws(`value=f.value;const g=draw();g.focus();g.setSelectionRange(value.length,value.length)`),
  unfocused: redraws(`value=f.value;draw();n.textContent='found '+value`),
  oneletter: redraws(`value=f.value.slice(0,1);draw()`),
  gonefield: `<title>Login</title><div id=box><label>Code <input oninput="box.innerHTML='<p>Thank you</p><label>City <input id=city value=Zagreb></label>'"></label></div>`,
  unmarked: `<title>Meds</title><style>.r{display:flex;padding:6px}.c{width:160px}</style><h1>Medications</h1><div class=t>${[['Metformin', '500 mg'], ['Lisinopril', '10 mg'], ['Atorvastatin', '20 mg']].map(([n, d]) => `<div class=r><div class=c>${n}</div><div class=c>${d}</div><div class=c><span style="cursor:pointer" onclick="menu.style.display='block'">⋯ ${n}</span></div></div>`).join('')}</div><div id=menu style="display:none;position:absolute;left:500px;top:80px;border:1px solid"><div style="cursor:pointer;padding:5px">Refill now</div><div style="cursor:pointer;padding:5px">Stop taking</div></div>`,
  letter: `<title>Letter</title><h1>Letter</h1><label>Message <textarea id=t rows=8 cols=60></textarea></label><label>Subject <input id=s></label><button onclick="out.textContent='sent'">Send</button>${out}`,
  icons: `<title>Mail</title><style>button{width:30px;height:30px}</style><h1>Inbox</h1><div><div class=bar><button aria-label="Archive"></button></div><p>Mail</p></div><div class=bar><button aria-label="Move to"></button><button onclick="out.textContent='right'">Labels</button></div><div class=foot><button onclick="out.textContent='wrong'">Labels</button></div>${out}`,
  places: `<title>Places</title><h1>Home</h1><button onclick="out.textContent='ok'">Discontinue</button><h2>Page</h2><button>Turn</button>${out}`,
  swallow: `<title>Note</title><label>Title <input id=t value="Follow-up"></label><script>let first=true;t.addEventListener('input',()=>{if(first){t.value='Follow-up';first=false}})</script>`,
  full: `<title>Note</title><label>Title <input id=t value="Follow-up"></label><script>let n=0;t.addEventListener('input',()=>{n++;t.value='Follow-up'})</script>`,
  near: `<title>Filters</title><h1>Filters</h1><p>Create a new filter</p><button>Import filters</button>`,
  thrown: settings(),
  slides: settings(`<div id=nav>${[1, 2].map(n => `<div style="cursor:pointer" onclick="for(const e of nav.children)e.className='';this.className='on';draw()">Slide ${n}</div>`).join('')}</div>`),
  records: `<title>Items</title><h1 id=h>Item A</h1><label>Price <input id=p value=400></label><button onclick="h.textContent='Item B';p.value=400">Load B</button><button onclick="p.value=400">Next item</button>`,
  reformat: `<title>Pay</title><label>Amount <input id=a value=400 onblur="a.value=Number(a.value).toFixed(2)"></label><label>Memo <input id=m value=Rent></label><button onclick="a.value=m.value='';out.textContent='paid'">Pay</button><button onclick="out.textContent='kept'">Check</button>${out}`,
  tips: `<title>Poll</title><h1>Poll</h1><button onclick="out.textContent='wrong'">Hide results</button><button title="Hide" onclick="out.textContent='right'">👁</button>${out}`,
  tiptwin: `<title>Poll</title><button onclick="out.textContent='named'">Hide</button><button title="Hide" onclick="out.textContent='tip'">👁</button>${out}`,
  toggles: `<title>Toggles</title>${switches}<h1>Poll</h1><p><label class=sw><input type=checkbox id=dead aria-label="Show number"><span class=sl id=s1></span></label> Show number</p><p><label class=sw><input type=checkbox id=live aria-label="Show total"><span class=sl id=s2></span></label> Show total</p><p><label><input type=checkbox id=terms> I accept the <a href="#t" id=a>terms</a></label></p><script>dead.closest('label').addEventListener('click',e=>e.preventDefault())</script>`,
  states: `<title>States</title>${switches}<main><h1>Alerts</h1><p>Intro text of the page.</p><p>Slack <button role=switch aria-checked=true aria-label=Slack>.</button></p><p>Mail <span role=switch aria-checked=false tabindex=0 aria-label=Mail>.</span></p><p>Push <label class=sw><input type=checkbox checked id=push aria-label=Push><span class=sl></span></label></p><p>Phone <label class=sw><input type=checkbox style="display:none" id=ph><span class=sl></span></label></p><p>Fax <span class="toggle on" onclick="this.classList.toggle('on')"></span></p><p><label><input type=checkbox id=tot> Include total</label></p><p><label><input type=radio name=r checked> Weekly</label> <label><input type=radio name=r> Daily</label></p></main>`,
  shifted: `<title>Shift</title><style>html,body{margin:0;height:100%;overflow:hidden}#main{height:500px;overflow:hidden}#main>div{height:300px}#pop{display:none;position:absolute;top:10px;left:400px;border:1px solid}</style><div id=main><div><h1>Slides</h1><button>Top</button></div><div>Canvas</div><div>Notes</div><div><button id=low onclick="out.textContent='low'">Low</button><button id=opens aria-haspopup=menu aria-expanded=false aria-controls=pop onclick="pop.style.display='block';this.setAttribute('aria-expanded','true')">Opens</button><label>Deep <input id=deep></label></div></div><div id=pop role=menu><div role=menuitem onclick="pop.style.display='none';opens.setAttribute('aria-expanded','false')">Pick me</div></div>${out}`,
  carousel: `<title>Carousel</title><style>#main{width:400px;overflow:hidden;white-space:nowrap}#main div{display:inline-block;width:400px}</style><div id=main><div>One</div><div>Two <button onclick="main.scrollLeft=800">Next slide</button></div><div>Three</div></div>`,
  jump: `<title>Contacts</title><div id=root></div><script>let q='';const home=()=>{root.innerHTML='<h1>Home</h1><input id=g aria-label="Search contacts"><p>Recent people</p>';g.oninput=()=>{q=g.value;results()}};const results=()=>{root.innerHTML='<header><input aria-label="Search contacts" id=g></header><h1>Results for '+q+'</h1><section><h2>Found</h2><input aria-label="Search contacts" id=c><p>'+q.length+' letters</p></section>';c.value=q;c.oninput=()=>{q=c.value;results()};c.focus();c.setSelectionRange(q.length,q.length)};home()</script>`,
  kits: `<title>Kits</title><style>.MuiSwitch-root{display:inline-flex;width:58px;height:38px;position:relative}.MuiSwitch-switchBase{cursor:pointer;position:absolute;padding:9px}.MuiSwitch-input{position:absolute;opacity:0;width:300%;height:100%}.MuiSwitch-thumb{display:block;width:20px;height:20px;background:#39f}.MuiSwitch-track{width:100%;height:14px;background:#ccc}</style><main><h1>Kits</h1><p>Some words.</p><p>Bluetooth <span class="MuiSwitch-root"><span class="MuiSwitch-switchBase Mui-checked"><input type=checkbox checked class="MuiSwitch-input"><span class="MuiSwitch-thumb"></span></span><span class="MuiSwitch-track"></span></span></p><p>Terms <button role=checkbox aria-checked=true style="width:20px;height:20px"></button><input type=checkbox aria-hidden=true checked style="position:absolute;opacity:0;pointer-events:none"></p><p>More <button class="dropdown-toggle" aria-expanded=false>▾</button></p></main>`,
  tipnear: `<title>Rows</title><ul><li>Ana <button onclick="out.textContent='ana'">Hide results</button></li><li>Boris <button title="Hide" onclick="out.textContent='boris'">👁</button></li></ul>${out}`,
  blurs: `<title>Dates</title><style>.off{pointer-events:none}</style><label>Arrival <input id=a onblur="n.textContent='left'"></label><p id=n></p><p id=out></p>${[7, 8, 9].map(n => `<button aria-label="${n}" onmousedown="c++;out.textContent='picked ${n} times '+c;for(const b of document.querySelectorAll('button'))if(+b.textContent<=${n})b.className='off'">${n}</button>`).join('')}<script>let c=0</script>`,
  open: `<title>Invoices</title><style>.back{position:fixed;inset:0;background:#0008}.box{position:absolute;left:400px;top:200px;background:#fff;padding:20px;width:400px}</style><h1>Invoices</h1><button>← Back</button><a href="#i">Invoices list</a><div class=back><div class=box role=dialog aria-modal=true aria-label="Void Invoice"><h2>Void Invoice</h2><p>Really?</p><button>Cancel</button><button>Void</button></div></div>`,
  accounts: `<title>Accounts</title><h1>Accounts</h1><div>Chase •••• 6742</div><div>checking</div><div><span>Working capital</span></div>`,
  reallybusy: `<title>Accounts</title><h1>Accounts</h1><div>Checking your balance…</div>`,
  covered: `<title>Covered</title><h1>Iteration</h1><div style="position:relative;width:300px;height:60px"><button id=i aria-haspopup=listbox style="width:200px;height:40px">Iteration</button><div style="position:absolute;inset:0;background:#fff">Set iteration</div></div><button onclick="out.textContent='went on'">Go on</button>${out}`,
  board: views({}),
  issues: `<title>Issues</title><h1>Issues</h1><ul>${views({ full: true })}</ul>`,
  issue: `<title>Issue</title><h1 id=h></h1><p id=owner></p><script>const n=location.search.slice(1);h.textContent='Issue #'+n;owner.textContent='Owner: '+({21:'Ana',48:'Boris',63:'Cara'})[n]</script>`,
  pair: `<title>Pair</title><label>Name <input id=n></label><label>Note <input id=o></label><button onclick="saved.push(n.value+'/'+o.value);n.value=o.value=''">Add</button><script>const saved=[]</script>`,
  ignoring: `<title>Ignoring</title><button style="pointer-events:none" onclick="out.textContent='no'">Eight</button>${out}`,
  ...Object.fromEntries(['click', 'mousedown', 'pointerdown', 'mouseup', 'pointerup', 'focus'].flatMap(event => Object.keys(HOW).map(how => [`${event}-${how}`, reacts(event, how)]))),
};

const stopped = reply => /^Stopped/.test(reply.s);
const lines = reply => reply.s.split('\n').filter(line => /shows .* again/.test(line));
export const cases = [
  ['a click does not take the field this plan typed the words into', 'dead', async ({ act, js, ok }) => {
    const maybe = await act({ do: 'type', on: 'Patient', text: 'Deborah Takahashi' }, { do: 'click', on: { text: 'Deborah Takahashi', which: 'last' }, maybe: true }, { do: 'click', on: 'Schedule' });
    ok('skipped', /skipped: no control containing "Deborah Takahashi"/.test(maybe.s) && (await js('out.textContent')) === 'scheduled', maybe.s);
    const plain = await act({ do: 'type', on: 'Patient', text: 'Deborah Takahashi' }, { do: 'click', on: 'Deborah Takahashi', secs: 1 });
    ok('stopped', stopped(plain), plain.s);
    const kept = await act({ do: 'click', on: 'Mary Jones' });
    ok('a value that was there still names its field', (await js('out.textContent')) === 'nurse', kept.s);
    const named = await act({ do: 'type', on: 'Patient', text: 'Ana' }, { do: 'click', on: 'Patient' });
    ok('its own name still works', !stopped(named), named.s);
  }],
  ['a choice that only the list marks counts as made', 'silentlist', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Select reason' }, text: 'I want to discontinue this medication' }, { do: 'click', on: 'Save order' });
    ok('went on', (await js('out.textContent')) === 'saved I want to discontinue this medication', reply.s);
    ok('told', /marked in the list/.test(reply.s), reply.s);
    ok('list closed', await js('m.hidden'));
  }],
  ['a choice marked with aria-selected in the closed list counts as made', 'arialist', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Select reason' }, text: 'Discontinue' }, { do: 'click', on: 'Save order' });
    ok('went on', (await js('out.textContent')) === 'saved Discontinue', reply.s);
  }],
  ['a choice nothing marks still stops', 'deadlist', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Select reason' }, text: 'Discontinue' }, { do: 'click', on: 'Save order' });
    ok('stopped', stopped(reply) && /does not show it/.test(reply.s), reply.s);
    ok('list closed', await js('m.hidden'));
  }],
  ...['redrawn', 'unfocused'].map(page => [`the whole text ends up in a field that is replaced at every key (${page})`, page, async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Search contacts', text: 'Stanford' });
    ok('whole', (await js('box.firstChild.value')) === 'Stanford' && !stopped(reply), (await js('box.firstChild.value')) + reply.s);
    const more = await act({ do: 'type', on: 'Search contacts', text: ' West', append: true });
    ok('added', (await js('box.firstChild.value')) === 'Stanford West', (await js('box.firstChild.value')) + more.s);
  }]),
  ['a replaced field that keeps one letter stops the plan and says what it holds', 'oneletter', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Search contacts', text: 'Stanford' });
    ok('stopped', stopped(reply) && /holds "S"/.test(reply.s), reply.s);
  }],
  ['a field that leaves for another one is no complaint', 'gonefield', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Code', text: '7' });
    ok('fine', !stopped(reply) && (await js('city.value')) === 'Zagreb', reply.s);
  }],
  ['read takes rows and menus that nothing marks, a click does not', 'unmarked', async ({ act, ok }) => {
    const row = await act({ do: 'read', on: { role: 'row', text: 'Metformin' }, as: 'row' });
    ok('row', /row: .*Metformin.*500 mg/.test(row.s.replace(/\n/g, ' ')) && !/row:.*Lisinopril/.test((row.s.split('Read:')[1] || '').split('\n(')[0]), row.s);
    ok('says so', /nothing with "Metformin" is marked as a row/.test(row.s), row.s);
    const menu = await act({ do: 'click', on: '⋯ Metformin' }, { do: 'read', on: { role: 'menu' }, as: 'menu' });
    ok('menu', /menu: \[e\d+\] Refill now\s+\[e\d+\] Stop taking/.test(menu.s), menu.s);
    const click = await act({ do: 'click', on: { role: 'row', text: 'Metformin' }, secs: 0.5 });
    ok('click strict', stopped(click), click.s);
  }],
  ['a letter with a year in it is not taken for a date', 'letter', async ({ act, js, ok }) => {
    const text = 'Hi Deborah,\nthank you for your visit on 3 May 2027 at 10:30. Your next one is due in 2028, on the 4th of June, room 12.\nPlease bring your card.';
    const reply = await act({ do: 'type', on: 'Message', text }, { do: 'type', on: 'Subject', text: 'Visit 3 May 2027 and 9 others' }, { do: 'click', on: 'Send' });
    ok('sent', (await js('out.textContent')) === 'sent', reply.s);
  }],
  ['near knows icon buttons by their name', 'icons', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Labels', role: 'button', near: 'Move to' }, secs: 1 });
    ok('right one', (await js('out.textContent')) === 'right', reply.s);
  }],
  ['in:"page" is everywhere and an unknown place is named', 'places', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Discontinue', in: 'screen' }, secs: 1 });
    ok('everywhere', (await js('out.textContent')) === 'ok', reply.s);
    const seen = await act({ do: 'expect', see: { text: 'Home', in: 'document' }, secs: 0.4 });
    ok('expect too', !stopped(seen), seen.s);
    const real = await act({ do: 'click', on: { text: 'Discontinue', in: 'Page' }, secs: 0.5 });
    ok('a section of that name comes first', stopped(real) && !/no place/.test(real.s), real.s);
    const lost = await act({ do: 'click', on: { text: 'Discontinue', in: 'Billing box' }, secs: 0.5 });
    ok('unknown', stopped(lost) && /nothing here is called "Billing box"/.test(lost.s), lost.s);
  }],
  ['an append the page swallowed is tried once more', 'swallow', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Title', text: ', Provider-Reviewed', append: true });
    ok('added once', (await js('t.value')) === 'Follow-up, Provider-Reviewed', (await js('t.value')) + reply.s);
  }],
  ['an append that never goes in stops', 'full', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Title', text: 'up', append: true });
    ok('stopped', stopped(reply) && /did not take/.test(reply.s), reply.s);
  }],
  ['a wait that fails names the closest text', 'near', async ({ act, ok }) => {
    const reply = await act({ do: 'wait', see: 'Create new filter', secs: 0.5 });
    ok('named', stopped(reply) && /Closest text on the page: "Create a new filter"/.test(reply.s), reply.s);
    const none = await act({ do: 'wait', see: 'Order confirmed', secs: 0.5 });
    ok('nothing alike', stopped(none) && !/Closest/.test(none.s), none.s);
  }],
  ['a typed value the page throws away is told once', 'thrown', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Duration (ms)', text: '500' }, { do: 'click', on: 'Apply' }, { do: 'read', on: { css: '#h' } });
    ok('told', reply.s.includes('Duration (ms) shows 400 again after click "Apply"; you typed 500') && lines(reply).length === 1, reply.s);
    const later = await act({ do: 'click', on: 'Apply' });
    ok('once', !lines(later).length, later.s);
    await act({ do: 'form', answers: [{ q: 'Duration', a: '800' }] });
    const next = await act({ do: 'click', on: 'Apply' });
    ok('in the next plan, after form', next.s.includes('Duration (ms) shows 400 again after click "Apply"; you typed 800'), next.s);
    const saved = await act({ do: 'type', on: 'Duration (ms)', text: '600' }, { do: 'click', on: 'Save' });
    ok('kept value', !lines(saved).length, saved.s);
    const cancelled = await act({ do: 'type', on: 'Duration (ms)', text: '700' }, { do: 'click', on: 'Cancel' });
    ok('cancel is meant', !lines(cancelled).length, cancelled.s);
  }],
  ['another slide or record that holds the old value is no loss', 'slides', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Slide 1' }, { do: 'type', on: 'Duration (ms)', text: '500' }, { do: 'click', on: 'Slide 2' });
    ok('quiet', !lines(reply).length, reply.s);
  }],
  ['another record in the same form is no loss', 'records', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Price', text: '500' }, { do: 'click', on: 'Load B' });
    ok('heading', !lines(reply).length, reply.s);
    const next = await act({ do: 'type', on: 'Price', text: '500' }, { do: 'click', on: 'Next item' });
    ok('next', !lines(next).length, next.s);
  }],
  ['values that stay, are written another way or are cleared are no loss', 'reformat', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Amount', text: '500' }, { do: 'type', on: 'Memo', text: 'March' }, { do: 'click', on: 'Check' }, { do: 'click', on: 'Pay' });
    ok('quiet', !lines(reply).length && !stopped(reply), reply.s);
  }],
  ['an exact tooltip comes before a name that only starts that way', 'tips', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Hide', role: 'button' } });
    ok('right', (await js('out.textContent')) === 'right', (await js('out.textContent')) + reply.s);
  }],
  ['an exact tooltip and an exact name are two matches', 'tiptwin', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Hide', role: 'button' } });
    ok('stopped', stopped(reply) && /2 controls match/.test(reply.s) && (await js('out.textContent')) === '', reply.s);
  }],
  ['the drawn part of a switch counts as the switch', 'toggles', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: '#s1' } });
    ok('stayed off, and why', stopped(reply) && /stayed off: the page itself cancelled the click/.test(reply.s), reply.s);
    const good = await act({ do: 'click', on: { css: '#s2' } });
    ok('works', !stopped(good) && (await js('live.checked')) === true, good.s);
    const link = await act({ do: 'click', on: { css: '#a' } });
    ok('a link in a label is no tick', !stopped(link) && (await js('terms.checked')) === false, link.s);
  }],
  ['an unticked box reads as off, a switch shows its state in a read, once', 'states', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { text: 'Include total', role: 'checkbox' }, as: 'total' }, { do: 'read', on: { role: 'radio', text: 'Weekly' }, as: 'weekly' }, { do: 'read', on: { role: 'switch', text: 'Slack' }, as: 'slack' }, { do: 'read', on: { role: 'switch', text: 'Mail' }, as: 'mail' });
    ok('states', /total: off/.test(reply.s) && /weekly: on/.test(reply.s) && /slack: on/.test(reply.s) && /mail: off/.test(reply.s), reply.s);
    const all = await act({ do: 'read', on: 'main', as: 'all' });
    const text = (all.s.split('Read:')[1] || '').split('\n(')[0];
    ok('marks', /Slack \[e\d+\] \[x\]/.test(text) && /Mail \[e\d+\] \[ \]/.test(text) && /Push \[e\d+\] \[x\]/.test(text) && /Phone \[e\d+\] \[ \]/.test(text) && /Fax \[e\d+\] \[x\]/.test(text) && (text.match(/\[e\d+\]/g) || []).length === 8 && /\[ \] Include total/.test(text) && (text.match(/\[[x ]\]/g) || []).length === 8, text);
  }],
  ['a fixed layout is back in its place after a click deep in it', 'shifted', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: '#low' } });
    ok('clicked', (await js('out.textContent')) === 'low', reply.s);
    ok('back', (await js('main.scrollTop')) === 0, await js('main.scrollTop'));
    const menu = await act({ do: 'click', on: { css: '#opens' } });
    ok('stays while a menu is open', (await js('main.scrollTop')) > 0, menu.s);
    const picked = await act({ do: 'click', on: 'Pick me' });
    ok('then back', (await js('main.scrollTop')) === 0, (await js('main.scrollTop')) + picked.s);
    const typed = await act({ do: 'type', on: 'Deep', text: 'x' });
    ok('typed', (await js('deep.value')) === 'x', typed.s);
    await act({ do: 'click', on: { css: '#low' } });
    ok('back after typing too', (await js('main.scrollTop')) === 0, await js('main.scrollTop'));
  }],
  ['a strip the page moves itself is left where the page put it', 'carousel', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Next slide' });
    ok('moved', (await js('main.scrollLeft')) === 800, (await js('main.scrollLeft')) + reply.s);
  }],
  ['a stop behind an open dialog names it and its buttons', 'open', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: '← Back', secs: 0.5 });
    ok('named', stopped(reply) && /the dialog "Void Invoice" is open and covers the page \(buttons: Cancel e\d+, Void e\d+\)/.test(reply.s), reply.s);
  }],
  ['ordinary words are no loading sign', 'accounts', async ({ first, ok }) => {
    ok('quiet', !/still loading/.test(first.s), first.s);
    ok('fast', first.ms < 3000, first.ms);
  }],
  ['words with dots still are', 'reallybusy', async ({ first, ok }) => {
    ok('told', /still loading: "Checking your balance…"/.test(first.s), first.s);
  }],
  ['select with maybe goes on past a covered control', 'covered', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Iteration', role: 'button' }, text: 'Sprint 26', maybe: true }, { do: 'click', on: 'Go on' });
    ok('went on', (await js('out.textContent')) === 'went on' && /skipped: e\d+ is covered by/.test(reply.s), reply.s);
  }],
  ['each over named items puts them into any string and labels what it reads', 'board', async ({ act, js, ok }) => {
    const reply = await act({ do: 'each', of: ['#48', '#21'], then: [{ do: 'click', on: { text: '$it' } }, { do: 'expect', see: 'Issue $it' }, { do: 'form', answers: [{ q: 'Comment', a: 'Seen $it' }] }, { do: 'click', on: 'Post' }, { do: 'read', on: { css: '#owner' }, as: 'owner' }, { do: 'click', on: 'Back to board' }] }, { do: 'expect', see: 'Slow export' });
    ok('posted', (await js('posted.join()')) === '#48=Seen #48,#21=Seen #21', (await js('posted.join()')) + reply.s);
    ok('labelled', /owner:\s+\* #48: Owner: Boris\s+\* #21: Owner: Ana/.test(reply.s), reply.s);
  }],
  ['each over named items works with addresses, near and unnamed reads', 'issues', async ({ act, HOME, ok }) => {
    const reply = await act({ do: 'each', of: [21, '63'], then: [{ do: 'goto', url: HOME + '/climbacts/issue?$it' }, { do: 'read', on: { css: '#owner', text: 'Owner' }, as: 'owner' }, { do: 'goto', url: HOME + '/climbacts/issues' }, { do: 'read', on: { role: 'listitem', text: '#$it' } }] });
    ok('both', /\* 21: Owner: Ana\s+\* 63: Owner: Cara/.test(reply.s), reply.s);
    ok('one list for an unnamed read', /\* 21: .*Login fails[^]*\* 63: .*Typo in mail/.test(reply.s), reply.s);
  }],
  ['each stops at a named item and goes on with the rest', 'board', async ({ act, call, js, ok }) => {
    const then = [{ do: 'click', on: { text: '$it' }, secs: 0.6 }, { do: 'read', on: { css: '#owner' }, as: 'owner' }, { do: 'form', answers: [{ q: 'Comment', a: '{{owner}}' }] }, { do: 'click', on: 'Post' }, { do: 'click', on: 'Back to board' }];
    const stop = await act({ do: 'each', of: ['#21', '#99', '#63'], then });
    ok('named', stopped(stop) && /for "#99" \(2 of 3/.test(stop.s), stop.s);
    ok('read so far', /#21: Owner: Ana/.test(stop.s), stop.s);
    const skip = await call('act', { resume: 'skip' });
    ok('skip leaves the item out', (await js('posted.join()')) === '#21=Owner: Ana,#63=Owner: Cara', (await js('posted.join()')) + skip.s);
    ok('label after resume', /#63: Owner: Cara/.test(skip.s), skip.s);
    const again = await act({ do: 'each', of: ['#48', '#99', '#63'], then });
    const retry = await call('act', { resume: 'retry', steps: [{ do: 'js', code: "cards[0][0]='#99';list();1" }] });
    ok('retry does the item again and the rest', (await js('posted.slice(2).join()')) === '#48=Owner: Boris,#99=Owner: Ana,#63=Owner: Cara', (await js('posted.join()')) + again.s + retry.s);
    ok('labels after retry', /#99: Owner: Ana\s+\* #63: Owner: Cara/.test(retry.s), retry.s);
  }],
  ['an item may hold any sign', 'pair', async ({ act, js, ok }) => {
    const reply = await act({ do: 'each', of: ["O'Neil $& $1", 'a"b'], then: [{ do: 'type', on: 'Name', text: '$it' }, { do: 'js', code: "o.value='<$it>'" }, { do: 'click', on: 'Add' }] });
    ok('as given', (await js('saved.join("|")')) === `O'Neil $& $1/<O'Neil $& $1>|a"b/<a"b>`, (await js('saved.join("|")')) + reply.s);
  }],
  ['each over matches where every item opens another view and returns', 'board', async ({ act, ok }) => {
    const reply = await act({ do: 'each', on: { css: '.card' }, then: [{ do: 'click', on: '$it' }, { do: 'read', on: { css: '#owner' }, as: 'owner' }, { do: 'click', on: 'Back to board' }] });
    ok('all', /Ana[^]*Boris[^]*Cara/.test(reply.s) && /Plan finished/.test(reply.s), reply.s);
  }],
  ['each over links where every item opens another page and returns', 'issues', async ({ act, ok }) => {
    const reply = await act({ do: 'each', on: { role: 'listitem' }, then: [{ do: 'click', on: { role: 'link', in: '$it' } }, { do: 'read', on: { css: '#owner' }, as: 'owner' }, { do: 'back' }] });
    ok('rows', /Ana[^]*Boris[^]*Cara/.test(reply.s) && /Plan finished/.test(reply.s), reply.s);
    const links = await act({ do: 'each', on: { role: 'link' }, then: [{ do: 'click', on: '$it' }, { do: 'read', on: { css: '#owner' }, as: 'owner' }, { do: 'goto', url: 'issues' }] });
    ok('links', /Ana[^]*Boris[^]*Cara/.test(links.s) && /Plan finished/.test(links.s), links.s);
    const lost = await act({ do: 'each', on: { role: 'link' }, then: [{ do: 'click', on: '$it' }, { do: 'read', on: { css: '#owner' }, as: 'owner' }] });
    ok('says it never came back', stopped(lost) && /\(2 of 3/.test(lost.s) && /inside then/.test(lost.s), lost.s);
  }],
  ...['blocks', 'disables', 'covers', 'removes'].map(how => [`a control that ${how} itself when pressed was pressed`, `click-${how}`, async ({ act, HOME, js, ok }) => {
    for (const event of ['click', 'mousedown', 'pointerdown', 'mouseup', 'pointerup', 'focus']) {
      const path = `/climbacts/${event}-${how}`;
      const reply = await act({ do: 'goto', url: HOME + path }, { do: 'click', on: 'Eight' }, { do: 'read', on: { css: '#out' }, as: 'out' }, { do: 'click', on: 'Other' });
      ok(event, /out: picked 1\b/.test(reply.s) && (await js('out.textContent', path)) === 'picked 1 next' && !/moved/.test(reply.s), reply.s.slice(0, 400));
    }
  }]),
  ['the text follows a field into another view', 'jump', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Search contacts', text: 'Stanford' });
    ok('whole, in the one with the cursor', (await js('c.value+"/"+g.value')) === 'Stanford/' && !stopped(reply), (await js('c.value')) + reply.s);
  }],
  ['switches of common kits are marked once', 'kits', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: 'main', as: 'all' });
    const text = (reply.s.split('Read:')[1] || '').split('\n(')[0];
    ok('two marks', (text.match(/\[[x ]\]/g) || []).join() === '[x],[x]', text);
  }],
  ['a tooltip in another row does not beat the name near the words', 'tipnear', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Hide', role: 'button', near: 'Ana' } });
    ok('ana', (await js('out.textContent')) === 'ana', reply.s);
  }],
  ['a day that blocks itself on mousedown is picked once, also out of a field', 'blurs', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Arrival', text: 'x' }, { do: 'click', on: '8' });
    ok('once', (await js('out.textContent')) === 'picked 8 times 1' && !stopped(reply) && reply.ms < 2500, reply.ms + reply.s);
  }],
  ['each inside each keeps both labels, also after a stop', 'board', async ({ act, call, js, ok }) => {
    await js("document.body.insertAdjacentHTML('beforeend','<p id=a1>one</p><p id=b2>four</p><p id=a2>two</p>')");
    const stop = await act({ do: 'each', of: ['a', 'b'], then: [{ do: 'each', of: [1, 2], then: [{ do: 'read', on: { css: '#$it' }, as: 'word' }] }] });
    ok('outer $it is not the inner one', stopped(stop), stop.s);
    const reply = await act({ do: 'each', of: ['a', 'b'], then: [{ do: 'each', of: ['$it1', '$it2'], then: [{ do: 'read', on: { css: '#$it' }, secs: 0.5, as: 'word' }] }] });
    ok('no such name', stopped(reply), reply.s);
    const nested = await act({ do: 'each', of: ['a', 'b'], then: [{ do: 'each', of: ['$it-1', '$it-2'], then: [{ do: 'js', code: "'$it'.replace('-','')", as: 'id' }, { do: 'read', on: { css: '#{{id}}' }, secs: 0.5, as: 'word' }] }] });
    ok('stopped in both', /for "b" \(2 of 2[^)]*\): for "b-1" \(1 of 2/.test(nested.s) && /\* a: a-1: one\s+\* a: a-2: two/.test(nested.s), nested.s);
    const rest = await call('act', { resume: 'skip' });
    ok('went on with the last', /\* b: b-2: four/.test(rest.s) && /Plan finished/.test(rest.s), rest.s);
  }],
  ['a control that ignored clicks before still stops', 'ignoring', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'button', text: 'Eight' } });
    ok('stopped', stopped(reply) && /ignores clicks/.test(reply.s), reply.s);
  }],
];
