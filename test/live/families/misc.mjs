const said = `<p id=said></p><script>window.hits=[];window.hit=x=>{hits.push(x);said.textContent=x}</script>`;
export const pages = {
  plainfile: `<title>File</title><h1>File</h1><form><input type=file name=f><input type=submit value=Upload></form>`,
  delegated: `<title>Cities</title><h1>City</h1><ul id=u style="width:300px"><li>Paris<li>Berlin<li>Zagreb<li>Rome</ul><p id=said></p><script>L=[];for(const t of ['pointermove','pointerdown','click','resize'])addEventListener(t,e=>L.push([t,e.clientX|0,e.clientY|0,innerWidth,innerHeight,u.children[1].getBoundingClientRect().top|0,(e.target.textContent||'').slice(0,8),performance.now()|0].join(' ')),true);u.addEventListener('click',e=>{if(e.target.tagName=='LI')said.textContent=e.target.textContent})</script>`,
  moving: `<title>Moving</title><style>@keyframes m{from{transform:translateX(0)}to{transform:translateX(300px)}}#a{animation:m .9s ease-out}</style><button id=a onclick="hit('a')">Slide in</button><br><br><button id=b disabled onclick="hit('b')">Ready soon</button><div id=o style="position:fixed;inset:0;background:#fff9"></div>${said}<script>setTimeout(()=>o.remove(),900);setTimeout(()=>b.disabled=false,1300)</script>`,
  shift: `<title>Shift</title><div id=top></div><button onclick="hit('one')">One</button><button onclick="hit('two')">Two</button>${said}<script>let n=0;const t=setInterval(()=>{const d=document.createElement('div');d.style.height='40px';d.textContent='banner '+n;document.querySelector('#top').append(d);if(++n>5)clearInterval(t)},150)</script>`,
  inline: `<title>Inline</title><div style="width:210px;font:18px serif">Some words before <a href="#x" onclick="hit('link')">a link that wraps over two lines</a> and after.</div><img usemap=#m width=200 height=100 style="background:#cde"><map name=m><area shape=rect coords="0,0,100,100" href="#l" alt="Left half" onclick="hit('left')"><area shape=rect coords="100,0,200,100" href="#r" alt="Right half" onclick="hit('right')"></map><svg width=200 height=100><g role=button tabindex=0 aria-label="Node A" onclick="hit('A')" style="cursor:pointer"><circle cx=40 cy=50 r=30 fill=teal /></g><g onclick="hit('B')" style="cursor:pointer"><circle cx=140 cy=50 r=30 fill=pink /><text x=125 y=55>Node B</text></g></svg>${said}`,
  masks: `<title>Masks</title><label>Phone <input id=p></label><label>Card <input id=c maxlength=19></label><label>Amount <input id=a></label><label>Code <input id=k maxlength=4></label><div id=otp aria-label="Verification code" role=group>${[1, 2, 3, 4, 5, 6].map(n => `<input maxlength=1 aria-label="Digit ${n}" style="width:20px">`).join('')}</div><script>p.oninput=()=>{const d=p.value.replace(/\\D/g,'').slice(0,10);p.value=d.length>6?'('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6):d};c.oninput=()=>{c.value=c.value.replace(/\\D/g,'').replace(/(.{4})(?=.)/g,'$1 ')};a.onblur=()=>{a.value=Number(a.value.replace(/,/g,'')).toLocaleString('en-US',{minimumFractionDigits:2})};const o=[...otp.children];o.forEach((e,i)=>{e.oninput=()=>{if(e.value&&o[i+1])o[i+1].focus()}})</script>`,
  selects: `<title>Selects</title><label>Fruit <select id=f><optgroup label=Red><option>Apple<option>Cherry</optgroup><optgroup label=Yellow><option>Banana<option disabled>Lemon (sold out)</optgroup></select></label><label>Toppings <select id=t multiple size=4><option>Cheese<option>Ham<option>Olives<option>Corn</select></label><label>City <input id=c list=l></label><datalist id=l><option>Zagreb<option>Zadar</datalist>`,
  async: `<title>Async</title><label>Town <input id=q role=combobox aria-expanded=false aria-controls=lb></label><ul id=lb role=listbox hidden></ul>${said}<script>let t;q.oninput=()=>{clearTimeout(t);lb.hidden=true;t=setTimeout(()=>{lb.innerHTML='<li role=option>Searching…</li>';lb.hidden=false;setTimeout(()=>{lb.innerHTML=['Split, Croatia','Split Rock, USA','Splitsville'].filter(x=>x.toLowerCase().includes(q.value.toLowerCase())).map(x=>'<li role=option>'+x+'</li>').join('')},700)},350)};lb.onmousedown=e=>{e.preventDefault();q.value=e.target.textContent;lb.hidden=true;hit(q.value)}</script>`,
  menus: `<title>Menus</title><style>ul{list-style:none;padding:0;margin:0}nav>ul>li{display:inline-block;position:relative;padding:8px}nav li ul{display:none;position:absolute;background:#eee;width:160px}nav li:hover>ul{display:block}nav li li{position:relative;padding:6px}nav li li ul{left:160px;top:0}</style><nav><ul><li><a href="#p">Products</a><ul><li><a href="#s">Shoes</a><ul><li><a href="#b" onclick="hit('boots')">Boots</a></li><li><a href="#d" onclick="hit('sandals')">Sandals</a></li></ul></li><li><a href="#h">Hats</a></li></ul></li><li><a href="#c">Contact</a></li></ul></nav><div style="height:200px"></div><button id=acc aria-expanded=false aria-controls=am onclick="am.hidden=!am.hidden;acc.setAttribute('aria-expanded',!am.hidden)">Account</button><div id=am hidden><button onclick="hit('out')">Log out</button></div><details><summary>More options</summary><button onclick="hit('exp')">Export data</button></details>${said}`,
  layers: `<title>Layers</title><button popovertarget=pp>Open panel</button><div id=pp popover><p>Panel</p><button onclick="hit('panel')">Inside panel</button></div><button onclick="dd.showModal()">Open dialog</button><dialog id=dd><h2>First</h2><button onclick="d2.showModal()">Next dialog</button><button onclick="dd.close()">Close first</button></dialog><dialog id=d2><h2>Second</h2><button onclick="hit('deep');d2.close()">Confirm second</button></dialog><div inert><button onclick="hit('inert')">Sleeping</button></div>${said}`,
  sticky: `<title>Sticky column</title><div id=w style="width:600px;height:220px;overflow:auto"><table style="border-spacing:0;width:2600px">${Array.from({ length: 20 }, (_, r) => `<tr>${Array.from({ length: 18 }, (_, c) => `<td style="${c ? '' : 'position:sticky;left:0;background:#eef;width:200px;z-index:2'};${r ? '' : 'position:sticky;top:0;background:#dde;z-index:' + (c ? 1 : 3)}"><button onclick="hit('${r}/${c}')">R${r} C${c}</button></td>`).join('')}</tr>`).join('')}</table></div>${said}`,
  rerender: `<title>Rerender</title><div id=l></div>${said}<script>let items=['Milk','Bread','Eggs'];const draw=()=>{l.innerHTML=items.map((x,i)=>'<div class=i><span>'+x+'</span> <button onclick="items.splice('+i+',1);draw();hit(\\'x\\')">Remove</button></div>').join('')};draw();setInterval(draw,120)</script>`,
  feed: `<title>Feed</title><h1>Feed</h1><div id=l></div>${said}<script>let n=0;const add=()=>{for(let i=0;i<15;i++){const d=document.createElement('p');d.style.height='60px';d.innerHTML='<button onclick="hit('+n+')">Post '+n+'</button>';l.append(d);n++}};add();let busy=0;onscroll=()=>{if(!busy&&innerHeight+scrollY>document.body.scrollHeight-200&&n<200){busy=1;setTimeout(()=>{add();busy=0},300)}}</script>`,
  pick: `<title>Range</title><style>td{width:34px;height:30px;text-align:center;cursor:pointer}.s{background:#9cf}</style><h1>Stay</h1><button id=o aria-haspopup=dialog>Choose dates</button><div id=c hidden><button id=p aria-label="Previous month">‹</button><b id=m></b><button id=n aria-label="Next month">›</button><table id=t></table></div>${said}<script>let d=new Date(2027,0,1),a,b;const f=x=>x.toISOString().slice(0,10),u=(y,m,n)=>new Date(Date.UTC(y,m,n));const draw=()=>{m.textContent=d.toLocaleString('en',{month:'long',year:'numeric'});let h='<tr>';const k=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();for(let i=1;i<=k;i++){const v=f(u(d.getFullYear(),d.getMonth(),i));h+='<td data-d='+v+' class="'+(v===a||v===b?'s':'')+'">'+i+'</td>'+(i%7?'':'</tr><tr>')}t.innerHTML=h};o.onclick=()=>{c.hidden=!c.hidden;draw()};n.onclick=()=>{d.setMonth(d.getMonth()+1);draw()};p.onclick=()=>{d.setMonth(d.getMonth()-1);draw()};t.onclick=e=>{const v=e.target.dataset.d;if(!v)return;if(!a||b){a=v;b=null}else b=v;said.textContent=a+' to '+(b||'?');draw()}</script>`,
};
const hits = js => js('hits.join(" ")');
const clicks = (page, texts, wanted) => [`clicks: ${page}`, page, async ({ act, js, ok }) => {
  const reply = await act(...texts.map(text => ({ do: 'click', on: typeof text === 'string' ? { text } : text })));
  ok('hits', (await hits(js)) === wanted, `${await hits(js)} | ${reply.s.slice(0, 700)}`);
}];
export const cases = [
  ['a file field with no label, by the words on its button', 'plainfile', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: 'Choose File', files: [import.meta.filename] });
    ok('file set', (await js('document.querySelector("input").files[0]?.name')) === 'misc.mjs', reply.s);
  }],
  ['a list that listens on its container', 'delegated', async ({ act, open, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Berlin' });
    ok('hit', (await js('said.textContent')) === 'Berlin', (await js('L.join(" ; ")')) + reply.s);
  }],
  clicks('moving', ['Slide in', 'Ready soon'], 'a b'),
  ['a page that shifts under the mouse', 'shift', async ({ act, js, ok }) => {
    const reply = await act(...['One', 'Two', 'One'].map(text => ({ do: 'click', on: { text } })));
    const got = await hits(js);
    ok('each was clicked', /one.*two.*one/.test(got), got + reply.s.slice(0, 400));
    ok('extra clicks are told', got.split(' ').length === 3 || /page moved/.test(reply.s), got + reply.s.slice(0, 400));
  }],
  clicks('inline', ['a link that wraps', 'Left half', 'Right half', 'Node A', 'Node B'], 'link left right A B'),
  clicks('menus', ['Boots', 'Sandals'], 'boots sandals'),
  clicks('layers', ['Open panel', 'Inside panel', 'Open dialog', 'Next dialog', 'Confirm second', 'Close first'], 'panel deep'),
  clicks('sticky', ['R15 C12', 'R3 C1', 'R19 C0', 'R1 C17', 'R0 C5'], '15/12 3/1 19/0 1/17 0/5'),
  ['a hidden item names what opens it', 'menus', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Log out' } });
    ok('names Account', /not shown.*Account/s.test(reply.s), reply.s.slice(0, 500));
    const more = await act({ do: 'click', on: { text: 'Export data' } });
    ok('names More options', /not shown.*More options/s.test(more.s), more.s.slice(0, 500));
    const none = await act({ do: 'click', on: { text: 'Hats' } }, { do: 'click', on: { text: 'Account' } }, { do: 'click', on: { text: 'Log out' } });
    ok('works in order', (await hits(js)) === 'out', none.s.slice(0, 400));
  }],
  ['an inert button', 'layers', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Sleeping' } });
    ok('not clicked, said', /Stopped/.test(reply.s) && (await hits(js)) === '', reply.s.slice(0, 300));
  }],
  ['fields that reformat what is typed', 'masks', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { text: 'Phone' }, text: '4155550123' }, { do: 'type', on: { text: 'Card' }, text: '4242 4242 4242 4242' }, { do: 'type', on: { text: 'Amount' }, text: '1234.5' }, { do: 'type', on: { text: 'Code' }, text: '0042' });
    ok('values', (await js('[p.value,c.value,a.value,k.value].join("|")')) === '(415) 555-0123|4242 4242 4242 4242|1,234.50|0042', (await js('[p.value,c.value,a.value,k.value].join("|")')) + reply.s.slice(0, 300));
    const code = await act({ do: 'type', on: { text: 'Digit 1' }, text: '481902' });
    ok('one time code spreads', (await js('[...otp.children].map(x=>x.value).join("")')) === '481902', (await js('[...otp.children].map(x=>x.value).join("")')) + code.s.slice(0, 300));
    const long = await act({ do: 'type', on: { text: 'Code' }, text: '123456' });
    ok('cut text is told', /1234/.test(long.s.split('Notes')[1] || long.s.split('\n')[0]), long.s.slice(0, 300));
  }],
  ['native lists: groups, several, disabled, suggestions', 'selects', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Fruit' }, text: 'Banana' }, { do: 'select', on: { text: 'Toppings' }, text: ['Ham', 'Corn'] }, { do: 'type', on: { text: 'City' }, text: 'Zadar' });
    ok('values', (await js('f.value+"|"+[...t.selectedOptions].map(o=>o.text).join("+")+"|"+c.value')) === 'Banana|Ham+Corn|Zadar', (await js('f.value+"|"+[...t.selectedOptions].map(o=>o.text).join("+")+"|"+c.value')) + reply.s);
    const no = await act({ do: 'select', on: { text: 'Fruit' }, text: 'Lemon' });
    ok('disabled option refused', /disabled|cannot be chosen/.test(no.s.split('\n')[0]) && (await js('f.value')) === 'Banana', no.s.slice(0, 300));
  }],
  ['suggestions that arrive late', 'async', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { text: 'Town' }, text: 'Split, Croatia' });
    ok('picked', (await hits(js)) === 'Split, Croatia', (await hits(js)) + reply.s);
  }],
  ['a list redrawn all the time', 'rerender', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Remove', near: 'Bread' } });
    ok('bread gone', (await js('items.join()')) === 'Milk,Eggs', (await js('items.join()')) + reply.s.slice(0, 400));
  }],
  ['a feed that grows', 'feed', async ({ act, js, ok }) => {
    const reply = await act({ do: 'repeat', then: [{ do: 'scroll', to: 'end' }], until: { text: 'Post 95' }, max: 20 }, { do: 'click', on: { text: 'Post 95' } }, { do: 'click', on: { text: 'Post 3', which: 'first' } });
    ok('hits', (await hits(js)) === '95 3', (await hits(js)) + reply.s.slice(0, 300));
  }],
  ['a date range in a home-made calendar', 'pick', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Choose dates' } }, { do: 'repeat', then: [{ do: 'click', on: { text: 'Next month' } }], until: { text: 'March 2027' } }, { do: 'click', on: { text: '9' } }, { do: 'click', on: { text: '14' } });
    ok('range', (await js('said.textContent')) === '2027-03-09 to 2027-03-14', (await js('said.textContent')) + reply.s.slice(0, 600));
  }],
];
