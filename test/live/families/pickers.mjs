const native = `<title>Native</title><h1>Booking</h1><form>${[['Arrival', 'date'], ['Time', 'time'], ['Month', 'month'], ['Week', 'week'], ['Colour', 'color'], ['Meeting', 'datetime-local']].map(([n, t]) => `<p><label>${n} <input type=${t} name=${t} oninput="log.push(this.name+'='+this.value)"></label></p>`).join('')}<p><label>Volume <input type=range name=range min=0 max=100 step=5 value=20></label></p><p><label>Late <input type=date name=late min=2027-01-01 max=2027-12-31></label></p></form><script>log=[]</script>`;
const custom = `<title>Custom colour</title><style>#sq{width:200px;height:150px;position:relative;cursor:crosshair;background:linear-gradient(to top,#000,#0000),linear-gradient(to right,#fff,#f00)}#dot{position:absolute;width:12px;height:12px;border:2px solid #fff;border-radius:9px;margin:-8px}#pop{border:1px solid #999;padding:10px;width:220px;display:none}</style><h1>Theme</h1><button id=open>Accent colour</button><div id=pop><div id=sq role=slider aria-label="Saturation and brightness" tabindex=0><div id=dot></div></div><p><label>Hex <input id=hex value="#ff0000"></label></p><button id=done>Apply</button></div><p id=said></p><script>open.onclick=0;document.querySelector('#open').onclick=()=>{pop.style.display='block'};const set=e=>{const b=sq.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),y=Math.max(0,Math.min(1,(e.clientY-b.top)/b.height));dot.style.left=x*200+'px';dot.style.top=y*150+'px';window.at=[x,y];const v=1-y,h=n=>Math.round(n*255).toString(16).padStart(2,'0');hex.value='#'+h(v)+h(v*(1-x))+h(v*(1-x))};sq.onpointerdown=e=>{sq.setPointerCapture(e.pointerId);set(e);sq.onpointermove=set};sq.onpointerup=()=>sq.onpointermove=null;done.onclick=()=>said.textContent='applied '+hex.value</script>`;
export const pages = {
  native, custom,
  shoelace: `<title>Shoelace</title><link rel=stylesheet href=/vendor/shoe.css><script type=module src=/vendor/shoe.js></script><h1>Theme</h1><sl-color-picker id=k label="Pick a colour" value="#4a90e2"></sl-color-picker><p id=said></p><script>k.addEventListener('sl-change',()=>said.textContent=k.value)</script>`,
  flat: `<title>Flat</title><link rel=stylesheet href=/vendor/flatpickr.css><h1>Trip</h1><p><label>Departure <input id=a placeholder="Select date.."></label></p><p><label>Stay <input id=b placeholder="Select dates.."></label></p><p><label>Limited <input id=c></label></p><h2>Always open</h2><input id=d hidden><div id=dd></div><script src=/vendor/flatpickr.js></script><script>flatpickr(d,{inline:true,appendTo:dd});flatpickr(a,{});flatpickr(b,{mode:'range'});flatpickr(c,{maxDate:new Date().fp_incr(20)})</script>`,
  parts: `<title>Parts</title><h1>Trip</h1><style>#g span{padding:4px}#g{display:inline-block;border:1px solid}</style><label id=lab>Start date</label><div role=group aria-labelledby=lab id=g>${[['Month', 12, 2, 'MM'], ['Day', 31, 2, 'DD'], ['Year', 9999, 4, 'YYYY']].map(([n, max, w, p]) => `<span role=spinbutton contenteditable=true aria-label=${n} aria-valuemin=1 aria-valuemax=${max} data-w=${w}>${p}</span>`).join('/')}</div><script>for(const s of g.querySelectorAll('[role]')){let held='';s.onfocus=()=>held='';s.addEventListener('beforeinput',e=>{e.preventDefault();if(!/\\d/.test(e.data||''))return;held=(held+e.data).slice(-s.dataset.w);s.textContent=held.padStart(s.dataset.w,'0');s.setAttribute('aria-valuenow',+held);if(held.length==s.dataset.w&&s.nextElementSibling)s.nextElementSibling.focus()})}</script>`,
  inlinemodal: `<title>Inline</title><h1>Rooms</h1><p><a href="#a">Home</a> <button>Book</button></p><div style="width:300px"><div role=dialog aria-modal=true aria-label="Choose Date" style="position:relative"><button>Previous Month</button><button>Next Month</button><p>December</p></div></div><p><button>Pay</button></p>`,
  hiddenrange: `<title>Range</title><h1>Sound</h1><span style="position:relative;display:inline-block;width:300px;height:20px"><span style="position:absolute;left:0;right:0;top:9px;height:3px;background:#39f"></span><span id=thumb style="position:absolute;left:30%;top:2px;width:16px;height:16px;border-radius:9px;background:#39f"><input id=v type=range aria-label=Volume value=30 oninput="thumb.style.left=v.value+'%'" style="border:0;clip:rect(0 0 0 0);height:100%;margin:-1px;overflow:hidden;padding:0;position:absolute;white-space:nowrap;width:100%"></span></span>`,
  hiddenrange2: `<title>Range</title><h1>Sound</h1><span style="position:relative;display:inline-block;width:300px;height:20px;background:#eee"><span id=thumb style="position:absolute;left:30%;top:2px;width:16px;height:16px;border-radius:9px;background:#39f"><input id=v type=range aria-label=Volume value=30 oninput="thumb.style.left=v.value+'%'" style="clip-path:inset(50%);height:100%;overflow:hidden;position:absolute;width:100%"></span></span>`,
  own: `<html lang=de><title>Kalender</title><h1>Reise</h1><p><label>Anreise <input id=a readonly></label></p><div id=pop hidden style="width:300px;border:1px solid"><button id=back>‹</button> <b id=title></b> <button id=on>›</button><table id=t></table></div><script>let m=new Date(2026,11,1);const draw=()=>{title.textContent=m.toLocaleDateString('de',{month:'long',year:'numeric'});const lead=(m.getDay()+6)%7,count=new Date(m.getFullYear(),m.getMonth()+1,0).getDate();let h='';for(let i=0;i<42;i++){const d=i-lead+1;if(i%7==0)h+='<tr>';h+='<td style="padding:6px;cursor:pointer">'+(d>0&&d<=count?d:'')}t.innerHTML=h};draw();a.onclick=()=>pop.hidden=false;back.onclick=()=>{m.setMonth(m.getMonth()-1);draw()};on.onclick=()=>{setTimeout(()=>{m.setMonth(m.getMonth()+1);draw()},120)};t.onclick=e=>{if(!+e.target.textContent)return;a.value=e.target.textContent+'.'+(m.getMonth()+1)+'.'+m.getFullYear();pop.hidden=true}</script>`,
  shoeinline: `<title>Shoelace</title><link rel=stylesheet href=/vendor/shoe.css><script type=module src=/vendor/shoe.js></script><h1>Theme</h1><sl-color-picker id=k inline label="Pick a colour" value="#4a90e2"></sl-color-picker>`,
  menus: `<title>Menus</title><style>.m{display:none;border:1px solid;width:160px}.m.open{display:block}.m div,.t{padding:6px;cursor:pointer;width:150px;border:1px solid}</style><h1>Privacy</h1>${[['Photo', 'dead'], ['Email', 'works'], ['Phone', 'slow'], ['City', 'stays']].map(([n, k]) => `<h3>${n}</h3><div class=d data-k=${k}><div class=t>Nobody</div><div class=m>${['Everyone', 'Contacts only', 'Nobody'].map(o => `<div>${o}</div>`).join('')}</div></div>`).join('')}<script>document.querySelectorAll('.d').forEach(d=>{const t=d.querySelector('.t'),m=d.querySelector('.m'),k=d.dataset.k;t.onclick=()=>m.classList.toggle('open');m.querySelectorAll('div').forEach(i=>i.onclick=()=>{if(k!='stays')m.classList.remove('open');if(k=='works')t.textContent=i.textContent;if(k=='slow')setTimeout(()=>t.textContent=i.textContent,400)})})</script>`,
};
const values = js => js('[...document.querySelectorAll("input")].map(x=>x.name+"="+x.value).join(" ")');
export const cases = [
  ['a date field made of month, day and year parts', 'parts', async ({ act, js, first, ok }) => {
    ok('the label is no trap', /spinbutton "Month"/.test(first.s), first.s);
    const reply = await act({ do: 'type', on: 'Start date', text: '14 March 2027' });
    ok('filled', (await js('g.innerText.replace(/\\s/g,"")')) === '03/14/2027', (await js('g.innerText')) + reply.s);
    const part = await act({ do: 'type', on: { text: 'Month', role: 'spinbutton' }, text: '2027-11-05' });
    ok('from one part', (await js('g.innerText.replace(/\\s/g,"")')) === '11/05/2027', (await js('g.innerText')) + part.s);
  }],
  ['an inline calendar that calls itself modal', 'inlinemodal', async ({ first, act, ok, js }) => {
    ok('the page is still listed', /button "Book"/.test(first.s) && !/cannot be used until/.test(first.s), first.s);
  }],
  ...['hiddenrange', 'hiddenrange2'].map(page => ['a slider whose input is hidden behind a drawn one, ' + page, page, async ({ first, act, ok, js }) => {
    ok('listed', /slider "Volume" = "30"/.test(first.s), first.s);
    const reply = await act({ do: 'type', on: 'Volume', text: '55' });
    ok('set and shown', (await js('v.value')) === '55' && /55/.test(reply.s), reply.s);
  }]),
  ['read-only date field with a flatpickr calendar', 'flat', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Departure', text: '14 March 2027' }, { do: 'type', on: 'Stay', text: '2027-02-03 to 2027-02-09' });
    const now = await js('a.value+" / "+b.value');
    ok('the other calendar was left alone', (await js('d.value')) === '');
    ok('both filled', now === '2027-03-14 / 2027-02-03 to 2027-02-09', now + ' ' + reply.s);
    const closed = await act({ do: 'type', on: 'Limited', text: '14 March 2027' });
    ok('a closed date is told', /cannot be chosen|could not be reached/.test(closed.s), closed.s);
  }],
  ['days of an open calendar are single controls', 'flat', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Departure' });
    ok('no day lump', !/clickable "[^"]*\b8 9 10 11/.test(reply.s), reply.s);
    const picked = await act({ do: 'click', on: { text: '15', which: 'last' } });
    ok('day taken', /-15$/.test(await js('a.value')), (await js('a.value')) + picked.s);
    ok('short', reply.s.length < 2700, reply.s.length + ' ' + reply.s);
  }],
  ['own calendar in German without dates in its markup', 'own', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Anreise', text: '2027-03-05' });
    ok('filled', (await js('a.value')) === '5.3.2027', (await js('a.value')) + reply.s);
  }],
  ['native inputs, plain values', 'native', async ({ act, js, ok }) => {
    const reply = await act(...[['Arrival', '2027-02-03'], ['Time', '14:30'], ['Month', '2027-05'], ['Week', '2027-W09'], ['Colour', '#12ab34'], ['Meeting', '2027-02-03T09:15'], ['Volume', '65'], ['Late', '2027-06-07']].map(([text, value]) => ({ do: 'type', on: { text }, text: value })));
    ok('all set', (await values(js)) === 'date=2027-02-03 time=14:30 month=2027-05 week=2027-W09 color=#12ab34 datetime-local=2027-02-03T09:15 range=65 late=2027-06-07', (await values(js)) + reply.s.slice(0, 300));
  }],
  ['native inputs, the way people write them', 'native', async ({ act, js, ok }) => {
    const reply = await act(...[['Arrival', '3 February 2027'], ['Time', '2:30 PM'], ['Month', 'May 2027'], ['Week', 'week 9, 2027'], ['Colour', 'rebeccapurple'], ['Meeting', '2027-02-03 09:15'], ['Volume', '65%']].map(([text, value]) => ({ do: 'type', on: { text }, text: value })));
    ok('all set', (await values(js)).startsWith('date=2027-02-03 time=14:30 month=2027-05 week=2027-W09 color=#663399 datetime-local=2027-02-03T09:15 range=65'), (await values(js)) + reply.s.slice(0, 300));
  }],
  ['native inputs through form', 'native', async ({ act, js, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Arrival', a: '2027-02-03' }, { q: 'Time', a: '2:30 pm' }, { q: 'Colour', a: 'rgb(18, 171, 52)' }, { q: 'Volume', a: '65' }] });
    ok('set', /date=2027-02-03 time=14:30 .*color=#12ab34 .*range=65/.test(await values(js)), (await values(js)) + reply.s.slice(0, 300));
  }],
  ['a date outside the limits is reported', 'native', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: { text: 'Late' }, text: '2026-01-05' });
    ok('says so', /2027-01-01|limit|earliest/i.test(reply.s.split('\n').slice(0, 3).join(' ')), reply.s.slice(0, 400));
  }],
  ['a value that is no date is refused with the format', 'native', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: { text: 'Arrival' }, text: 'soon' });
    ok('says format', /YYYY-MM-DD/.test(reply.s), reply.s.slice(0, 300));
  }],
  ['own colour square, aimed', 'custom', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Accent colour' } }, { do: 'click', on: { text: 'Saturation' }, at: [0.5, 0.25] }, { do: 'click', on: { text: 'Apply' } });
    const at = JSON.parse(await js('JSON.stringify(window.at||[0,0])'));
    ok('aimed', Math.abs(at[0] - 0.5) < 0.03 && Math.abs(at[1] - 0.25) < 0.03 && /applied/.test(await js('said.textContent')), JSON.stringify(at) + reply.s);
  }],
  ['Shoelace opens on the first click', 'shoelace', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'button', text: 'colour' } });
    ok('open', (await js('k.shadowRoot.querySelector("sl-dropdown")?.open')) === true, reply.s);
  }],
  ['Shoelace hue and typed hex', 'shoeinline', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { text: 'Hue' }, text: '120' });
    ok('hue', Math.abs((await js('k.hue')) - 120) < 4, (await js('k.hue')) + reply.s.slice(0, 500));
    const hex = await act({ do: 'type', on: { role: 'textbox' }, text: '#c81180', enter: true });
    ok('hex', /c81180/i.test(await js('k.value')), (await js('k.value')) + hex.s.slice(0, 300));
  }],
  ['a menu choice the page did not take is told, and no other', 'menus', async ({ act, ok }) => {
    const dead = (await act({ do: 'click', on: { text: 'Nobody', which: 1 } }, { do: 'click', on: { text: 'Contacts only' } })).s;
    ok('dead is told', /"Contacts only" was clicked and its list closed, but \[e\d+\] still shows "Nobody"/.test(dead), dead.slice(0, 700));
    const slow = await act({ do: 'click', on: { text: 'Nobody', which: 3 } }, { do: 'click', on: { text: 'Contacts only' } });
    ok('slow is quiet', !/did not take/.test(slow.s) && /Contacts only/.test(slow.s), slow.s.slice(0, 500));
    const good = (await act({ do: 'click', on: { text: 'Nobody', which: 2 } }, { do: 'click', on: { text: 'Everyone' } })).s;
    ok('working is quiet', !/did not take/.test(good), good.slice(0, 500));
    const stays = await act({ do: 'click', on: { text: 'Nobody', which: 'last' } }, { do: 'click', on: { text: 'Everyone' } });
    ok('an open list is quiet', !/did not take/.test(stays.s), stays.s.slice(0, 500));
  }],
];
