export const pages = {
  tags: `<title>tags</title><button onclick="data.unshift('Angular');draw()">Put Angular first</button><div id=box></div><p id=out>-</p><script>let data=['React','Solid','Svelte','Vue'];const drop=at=>{out.textContent=data[at];data.splice(at,1);draw()};const draw=()=>{while(box.children.length>data.length)box.lastChild.remove();while(box.children.length<data.length){const s=document.createElement('span');s.style.cssText='display:inline-block;padding:8px';s.append(document.createElement('b'),document.createElement('button'));s.lastChild.textContent='x';box.append(s)}[...box.children].forEach((s,at)=>{s.firstChild.textContent=data[at];s.lastChild.setAttribute('aria-label','Delete tag '+data[at]);s.lastChild.onclick=()=>drop(at)})};draw()</script>`,
  players: `<title>players</title><script>let on=-1;const press=at=>{on=on===at?-1:at;document.querySelectorAll('b').forEach((b,n)=>{b.textContent='';});document.querySelectorAll('button').forEach((b,n)=>b.textContent=on===n?'Pause':'Play');out.textContent=on}</script><div><p>First song</p><button onclick="press(0)">Pause</button></div><div><p>Second song</p><button onclick="press(1)">Play</button></div><p id=out>0</p><script>on=0</script>`,
  shadow: `<title>shadow</title><x-pane></x-pane><p id=out>-</p><script>customElements.define('x-pane',class extends HTMLElement{connectedCallback(){const r=this.attachShadow({mode:'open'});r.innerHTML=['Group By','Where','Order By'].map(name=>'<div style="padding:10px"><div><span>'+name+'</span></div><div><input oninput="out.textContent=\\''+name+':\\'+this.value"></div></div>').join('')}})</script>`,
  months: `<title>months</title><h2 id=h></h2><button id=next>Next month</button><div id=days></div><script>const n='January February March April May June July'.split(' ');let m=1;const draw=()=>{h.textContent=n[m]+' 2027';days.innerHTML='';for(let k=1;k<=30;k++)days.innerHTML+='<button aria-label="'+k+' '+n[m]+' 2027">'+k+'</button>';for(let k=1;k<=4;k++)days.innerHTML+='<button aria-label="'+k+' '+n[m+1]+' 2027">'+k+'</button>'};next.onclick=()=>{m++;draw()};draw()</script>`,
  eager: `<title>eager</title><label>To <input id=d value="14-Jan-27"></label><p id=out>-</p><script>let eager=true;d.oninput=()=>{if(eager&&d.value==='14-'){eager=false;d.value='14-Jan-27'}}</script>`,
  counter: `<title>counter</title><h1>Preview</h1><iframe src="AWAY/fresh/count" style="width:500px;height:200px"></iframe>`,
  count: `<title>count</title><button onclick="n.textContent=+n.textContent+1">Count</button><p id=n>0</p>`,
  twin: `<title>twin</title><select id=s aria-label="Cinema"><option value="">Cinema</option><option>North</option><option>South</option></select><span><span role=combobox aria-label="Cinema" aria-expanded=false aria-haspopup=listbox tabindex=0 id=c style="display:inline-block;padding:6px;border:1px solid">Cinema</span></span><ul role=listbox id=l hidden><li role=option>North</li><li role=option>South</li></ul><script>c.onclick=()=>{l.hidden=!l.hidden;c.setAttribute('aria-expanded',!l.hidden)};l.onclick=e=>{c.textContent=s.value=e.target.textContent;l.hidden=true;c.setAttribute('aria-expanded',false)}</script>`,
  lyingover: `<title>lyingover</title><button onclick="m.hidden=false">Add to cart</button><p style="margin-top:30px"><button onclick="out.textContent='opened'">Open cart</button></p><div id=m hidden class="alert alert-success" style="position:fixed;top:40px;left:0;width:400px;height:80px;background:#cfc">Success: added <button class="btn-close" onclick="m.hidden=true" style="width:20px;height:20px"></button></div><p id=out>-</p>`,
  fading: `<title>fading</title><button onclick="m.hidden=false;setTimeout(()=>m.hidden=true,5000)">Add to cart</button><p style="margin-top:30px"><button onclick="out.textContent='opened'">Open cart</button></p><div id=m hidden role=status style="position:fixed;top:40px;left:0;width:400px;height:80px;background:#cfc">Added to your cart</div><p id=out>-</p>`,
  asks: `<title>asks</title><label>From <input id=a role=combobox aria-expanded=false></label><ul role=listbox id=l hidden><li role=option>Graz</li></ul><label>To <input id=b></label><p role=alert id=e></p><script>a.oninput=()=>l.hidden=false;l.onclick=()=>{a.value='Graz';l.hidden=true;e.textContent='Please fill in a station'};b.oninput=()=>e.textContent=''</script>`,
  slides: `<title>slides</title><button onclick="at++;t.style.transform='translateX('+(-300*at)+'px)'">Go on</button><button>Idle</button><div style="width:300px;overflow:hidden"><div id=t style="display:flex;width:1200px"><div style="width:300px;height:150px;background:red"></div><div style="width:300px;height:150px;background:blue"></div><div style="width:300px;height:150px;background:green"></div></div></div><script>let at=0</script>`,
  offers: `<title>offers</title><ul><li><h3><a href="#1">Station blue</a></h3>119 euro</li><li><h3><a href="#2">Station red</a></h3>149 euro</li></ul><section aria-label="Station blue">in stock: 593</section><nav>One</nav><nav>Two</nav>`,
  keyedsheet: `<title>keyedsheet</title><div style="position:relative;width:600px;height:300px;background:#eee" onclick="e.focus()">Sheet<div id=e contenteditable=true style="position:absolute;left:0;top:30px;width:80px;height:20px"></div></div><p id=out>-</p><script>let keyed=false;e.onkeydown=k=>{if(k.key==='v'&&k.ctrlKey)keyed=true};e.onpaste=p=>{p.preventDefault();if(!keyed)return;keyed=false;out.textContent=JSON.stringify(p.clipboardData.getData('text/plain').split('\\n').map(r=>r.split('\\t')))}</script>`,
  deafsheet: `<title>deafsheet</title><div style="position:relative;width:600px;height:300px;background:#eee" onclick="e.focus()">Sheet<div id=e contenteditable=true style="position:absolute;left:0;top:30px;width:80px;height:20px"></div></div><script>e.onpaste=p=>p.preventDefault()</script>`,
  counted: `<title>counted</title><main><div><section><a href="#w">Webhook</a> <button>Save</button></section><section id=tabs><button role=tab>Params</button><button role=tab onclick="n.textContent=+n.textContent+1;w.firstChild?.remove()">Headers</button><button role=tab onclick="out.textContent='raw'">Raw <span id=n>9</span></button></section></div></main><p id=out>-</p><p id=w>x</p>`,
  leaving: `<title>leaving</title><p id=e></p><button id=b onmousedown="e.style.height='90px'" onmouseup="setTimeout(()=>b.remove(),30)">Show result</button><p id=out>-</p><script>addEventListener('click',()=>out.textContent='result')</script>`,
  facets: `<title>facets</title><ul id=l></ul><p id=out>-</p><script>const draw=(name,set)=>{l.innerHTML||(l.innerHTML='<li><b></b> <button></button></li><li><b></b> <button></button></li>');[...l.children].forEach((li,at)=>{li.firstChild.textContent=name+' group '+at;li.lastChild.textContent=set[at];li.lastChild.onclick=()=>{out.textContent=set[at]}})};draw('First',['Class A (83 hits)','Class B (12 hits)']);const later=()=>draw('Second',['Class A (4 hits)','Class C (1 hits)'])</script><button onclick="later()">Filter</button>`,
  latesearch: `<title>latesearch</title><input type=search id=q aria-label="Search shop"><p id=hint>tips shown</p><main id=m><h1>Old product</h1></main><script>q.onkeydown=e=>{if(e.key!=='Enter')return;hint.textContent='';setTimeout(()=>fetch('/ok').finally(()=>setTimeout(()=>{history.pushState({},'','?q='+q.value);m.innerHTML='<h1>Results for '+q.value+'</h1>'},60)),350)}</script>`,
  onlyaccept: `<title>onlyaccept</title><button onclick="out.textContent='through'">Open</button><p id=out>-</p><div role=dialog id=d style="position:fixed;inset:0;background:#eee"><p>We use cookies and personal data for our partners</p><button onclick="d.remove();document.title='all'">Accept &amp; close</button><button>Settings</button><button onclick="d.remove();document.title='few'">Only accept necessary</button></div>`,
  lowdown: `<title>lowdown</title><p>first</p><div style="height:4000px"></div><button>Show the starting offers</button><div style="height:4000px"></div><p>last</p>`,
  redrawdown: `<title>redrawdown</title><div id=c></div><script>let n=1;const draw=()=>{c.innerHTML='<div><h2>Month '+n+' of the calendar</h2><button aria-label="Next Month">&gt;</button></div>';c.querySelector('button').addEventListener('pointerdown',()=>{n++;draw()})};draw()</script>`,
  redrawup: `<title>redrawup</title><div id=c></div><script>let n=1;const draw=()=>{c.innerHTML='<div><h2>Month '+n+' of the calendar</h2><button aria-label="Next Month">&gt;</button></div>';c.querySelector('button').addEventListener('pointerup',()=>{n++;draw()})};draw()</script>`,
  widget: `<title>widget</title><h1>Restaurant</h1><button>7:00 PM</button><iframe title="Booking" src="/fresh/widgetin" width=420 height=420></iframe>`,
  widgetaway: `<title>widgetaway</title><h1>Restaurant</h1><button>7:00 PM</button><iframe title="Booking" id=w width=420 height=420></iframe><script>w.src='http://localhost:'+location.port+'/fresh/widgetin'</script>`,
  widgetin: `<title>widgetin</title><body style="margin:0"><button aria-label="Choose month and year"><span>DEC 2026</span></button><button onclick="document.querySelector('span').textContent='JAN 2027'">Next month</button><p id=out>-</p><div style="height:260px;overflow:auto" id=box></div><script>for(let h=11;h<23;h++)for(const m of ['00','30']){const b=document.createElement('button');b.style.cssText='display:block;height:44px;width:300px';b.innerHTML='<div>'+(h%12||12)+':'+m+(h>11?' PM':' AM')+'</div><div>until '+((h+2)%12||12)+':'+m+(h>9?' PM':' AM')+'</div>';b.onclick=()=>out.textContent=b.innerText.replace(/\\s+/g,' ');box.append(b)}</script>`,
  blocked: `<title>blocked</title><button onclick="out.textContent='through'">Open</button><p id=out>-</p><iframe src="http://localhost:PORT/none"></iframe>`,
  provinces: `<title>provinces</title><select id=s><option>Choose<option>Tirol<option>Wien</select><button aria-haspopup=listbox aria-expanded=false id=b onclick="u.hidden=!u.hidden;b.setAttribute('aria-expanded',!u.hidden)">Country</button><ul role=listbox id=u hidden><li role=option onclick="b.textContent='Austria';u.hidden=true;b.setAttribute('aria-expanded',false)">Austria</li><li role=option>Croatia</li></ul>`,
};

const idOf = (text, name) => new RegExp(`\\[(e\\d+)\\] button "${name}"`).exec(text)?.[1];

export const cases = [
  ['an id stays with its tag when the list hands its buttons on', 'tags', async ({ act, js, ok, first }) => {
    const [react, solid, vue] = ['Delete tag React', 'Delete tag Solid', 'Delete tag Vue'].map(name => idOf(first.s, name));
    const reply = await act({ do: 'click', on: react }, { do: 'click', on: solid }, { do: 'click', on: vue });
    ok('the three asked for', (await js('data.join()')) === 'Svelte', reply.s + (await js('data.join()')));
    const again = await act({ do: 'click', on: react });
    ok('a deleted one is not another', (await js('data.join()')) === 'Svelte', again.s);
  }],
  ['an id stays with its tag across replies and when one is put before it', 'tags', async ({ act, js, ok, first }) => {
    const solid = idOf(first.s, 'Delete tag Solid');
    const shown = await act({ do: 'click', on: 'Delete tag React' });
    ok('no foreign name under the id', !new RegExp(`\\[${solid}\\] button "Delete tag (?!Solid)`).test(shown.s), shown.s);
    await act({ do: 'click', on: 'Put Angular first' });
    const reply = await act({ do: 'click', on: solid });
    ok('Solid went', (await js('out.textContent + data.join()')) === 'SolidAngular,Svelte,Vue', reply.s + (await js('data.join()')));
    const named = await act({ do: 'click', on: 'Delete tag Angular' }, { do: 'click', on: 'Delete tag Svelte' });
    ok('by name too', (await js('data.join()')) === 'Vue', named.s);
  }],
  ['Play and Pause that change places keep their ids', 'players', async ({ act, js, ok, first }) => {
    const second = idOf(first.s, 'Play');
    const reply = await act({ do: 'click', on: second }, { do: 'click', on: second });
    ok('the same button twice', (await js('out.textContent')) === '-1', reply.s);
  }],
  ['near finds text inside a shadow root', 'shadow', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { role: 'textbox', near: 'Where' }, text: 'abc' });
    ok('that field', (await js('out.textContent')) === 'Where:abc', reply.s);
  }],
  ['a month is not reached by a day of it at the edge', 'months', async ({ act, js, ok }) => {
    const reply = await act({ do: 'repeat', then: [{ do: 'click', on: 'Next month' }], until: 'April 2027', max: 5 });
    ok('April', (await js('h.textContent')) === 'April 2027', reply.s);
  }],
  ['a date the field fills in while it is typed is not written twice', 'eager', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'To', text: '14-Jan-27' });
    ok('once', (await js('d.value')) === '14-Jan-27', reply.s + (await js('d.value')));
  }],
  ['a repeat goes on while a frame of another site changes', 'counter', async ({ act, ok }) => {
    const reply = await act({ do: 'repeat', times: 6, then: [{ do: 'click', on: 'Count' }] }, { do: 'read', on: { role: 'button', text: 'Count' } }, { do: 'expect', see: { text: '6' } });
    ok('six', reply.s.includes('Plan finished') && /^\s*6$/m.test((await act({ do: 'read' })).s + reply.s), reply.s);
  }],
  ['a native list with a drawn one beside it is one choice', 'twin', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Cinema', text: 'South' });
    ok('both show it', (await js('s.value + c.textContent')) === 'SouthSouth', reply.s);
  }],
  ['a message lying over a button is closed and told', 'lyingover', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Add to cart' }, { do: 'click', on: 'Open cart' });
    ok('opened', (await js('out.textContent')) === 'opened' && reply.s.includes('message was closed'), reply.s);
  }],
  ['a message without a close button is waited out', 'fading', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Add to cart' }, { do: 'click', on: 'Open cart' });
    ok('opened', (await js('out.textContent')) === 'opened', reply.s);
  }],
  ['a complaint about a field still to be filled does not stop, and an if left out is told', 'asks', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'From', text: 'Graz' }, { do: 'type', on: 'To', text: 'Linz' }, { do: 'if', see: 'Cookies', then: [{ do: 'click', on: 'To' }] });
    ok('both', (await js('a.value + b.value')) === 'GrazLinz' && reply.s.includes('Plan finished') && reply.s.includes('left out'), reply.s);
  }],
  ['a picture strip that moves is told, a dead button is not', 'slides', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Go on' }, { do: 'click', on: 'Go on' });
    ok('moved', reply.s.includes('something moved'), reply.s);
    await act({ do: 'click', on: 'Idle' });
    const idle = await act({ do: 'click', on: 'Idle' });
    ok('dead', idle.s.includes('nothing on screen changed') && !idle.s.includes('something moved'), idle.s);
  }],
  ['a read that fits several places reads them all', 'offers', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { role: 'link', text: 'Station' } }, { do: 'read', on: 'nav' });
    ok('all', reply.s.includes('Plan finished') && /Station blue[\s\S]*Station red/.test(reply.s) && /One[\s\S]*Two/.test(reply.s), reply.s);
  }],
  ['a sheet that takes a block only after Ctrl+V gets it', 'keyedsheet', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', at: [200, 150] }, { do: 'type', text: 'Item\tPrice\nPen\t2' });
    ok('all cells', (await js('out.textContent')) === '[["Item","Price"],["Pen","2"]]', reply.s + (await js('out.textContent')));
  }],
  ['a block that the page throws away is not reported as typed', 'deafsheet', async ({ act, ok }) => {
    const reply = await act({ do: 'click', at: [200, 150] }, { do: 'type', text: 'Item\tPrice\nPen\t2' });
    ok('told', reply.s.includes('has shown no change'), reply.s);
  }],
  ['a tab whose count goes up is still that tab', 'counted', async ({ act, js, ok, first }) => {
    const raw = /\[(e\d+)\] tab "Raw 9"/.exec(first.s)?.[1];
    const reply = await act({ do: 'first_of', cases: [{ on: 'Params', then: [{ do: 'click', on: 'Headers' }] }] }, { do: 'if', on: { role: 'tab', text: 'Raw' }, then: [{ do: 'click', on: raw }] });
    ok('raw', (await js('out.textContent')) === 'raw', reply.s);
  }],
  ['a button that slips away and leaves after the click counts as clicked', 'leaving', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Show result' }, { do: 'expect', see: 'result' });
    ok('finished', reply.s.includes('Plan finished') && reply.ms < 5000, reply.s);
  }],
  ['a control found by its words is not refused because its place held another before', 'facets', async ({ act, js, ok, first }) => {
    const [a, b] = ['Class A \\(83 hits\\)', 'Class B \\(12 hits\\)'].map(name => idOf(first.s, name));
    const reply = await act({ do: 'click', on: 'Filter' }, { do: 'click', on: { role: 'button', text: 'Class C' } });
    ok('found', (await js('out.textContent')) === 'Class C (1 hits)', reply.s);
    const old = await act({ do: 'click', on: b });
    ok('the old id is refused', /reused|belongs|gone/.test(old.s), old.s);
    const same = await act({ do: 'click', on: a });
    ok('a changed count is the same control', (await js('out.textContent')) === 'Class A (4 hits)', same.s);
  }],
  ['a search that starts a moment after Enter is waited for before the next read', 'latesearch', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: { role: 'searchbox', text: 'Search shop' }, text: 'lamp', enter: true }, { do: 'read', on: 'main', as: 'got' });
    ok('the new results are read', /got: .*Results for lamp/.test(reply.s), reply.s);
  }],
  ['"Only accept necessary" is the way to decline cookies', 'onlyaccept', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Open' });
    ok('few cookies, clicked', (await js('out.textContent + document.title')) === 'throughfew', reply.s);
  }],
  ['scroll goes to a thing named in "to", and says so when there is none', 'lowdown', async ({ act, js, ok }) => {
    await act({ do: 'scroll', to: 'Show the starting offers' });
    const at = +(await js('scrollY'));
    ok('at the button', at > 3000 && at < 4500, at);
    const none = await act({ do: 'scroll', to: 'No such words' });
    ok('a missing one is told', /Stopped/.test(none.s), none.s);
    await act({ do: 'scroll', to: 'bottom' });
    ok('at the end', +(await js('scrollY')) > 6000);
  }],
  ...['down', 'up'].map(kind => [`a button that acts on pointer${kind} and is drawn anew is pressed once`, 'redraw' + kind, async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Next Month' });
    ok('one month on', (await js('c.textContent')).includes('Month 2 '), reply.s);
    const three = await act({ do: 'click', on: 'Next Month' }, { do: 'click', on: 'Next Month' }, { do: 'click', on: 'Next Month' });
    ok('three more', (await js('c.textContent')).includes('Month 5 '), three.s);
  }]),
  ...['widget', 'widgetaway'].map(page => [`a booking widget in a frame (${page}): its words, its ids as "in", its list below the fold`, page, async ({ act, first, ok }) => {
    const area = first.s.match(/scroll area \[((?:f\d+)?e\d+)\]/)?.[1];
    ok('the list has an id', area, first.s);
    const month = await act({ do: 'click', on: 'Next month' }, { do: 'wait', see: 'JAN 2027' });
    ok('the shown words of a labelled button are seen', /Plan finished/.test(month.s), month.s);
    const time = await act({ do: 'click', on: { text: '7:00 PM', role: 'button', in: area } }, { do: 'wait', see: { text: '7:00 PM until 9:00 PM', css: '#out' }, secs: 3 });
    ok('the time in the list is taken', /Plan finished/.test(time.s), time.s);
    const other = await act({ do: 'click', on: { text: '9:30 PM until 11:30 PM', role: 'button' } }, { do: 'wait', see: { text: '9:30 PM until 11:30 PM', css: '#out' }, secs: 3 });
    ok('the last ones too', /Plan finished/.test(other.s), other.s);
  }]),
  ['a frame with a broken address does not close the page to the tool', 'blocked', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Open' });
    ok('clicked', (await js('out.textContent')) === 'through', reply.s);
  }],
  ['a choice may be given as either of two names', 'provinces', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: '#s' }, text: 'Vienna|Wien' }, { do: 'select', on: 'Country', text: 'Austria|Österreich' });
    ok('both chosen', (await js('s.value + b.textContent')) === 'WienAustria', reply.s);
  }],
  ['scroll and press with maybe go on when there is nothing', 'lowdown', async ({ act, js, ok }) => {
    const reply = await act({ do: 'scroll', on: { text: 'Nowhere', role: 'heading' }, maybe: true }, { do: 'press', key: 'Enter', on: { text: 'Nothing here', role: 'textbox' }, maybe: true }, { do: 'scroll', to: 'bottom' });
    ok('went on and told', /Plan finished/.test(reply.s) && (reply.s.match(/skipped: /g) || []).length === 2, reply.s);
    ok('at the end', +(await js('scrollY')) > 6000);
  }],
];
