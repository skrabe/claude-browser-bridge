export const pages = {
  offbutton: `<title>offbutton</title><button disabled>Save</button><button onclick="out.textContent='closed'">Close</button><p id=out>-</p>`,
  daycells: `<title>daycells</title><p id=out>-</p><div role=grid><div role=row><div role=gridcell tabindex=-1 onclick="out.textContent='19'" style="display:inline-block;width:40px;height:30px;cursor:pointer"><span aria-hidden=true>19</span><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">tisdag 19 januari 2027</span></div><div role=gridcell tabindex=-1 onclick="out.textContent='20'" style="display:inline-block;width:40px;height:30px;cursor:pointer"><span aria-hidden=true>20</span><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">onsdag 20 januari 2027</span></div></div></div>`,
  modalframe: `<title>modalframe</title><p><a href="#t">Terms of Service</a></p><iframe src="/round/framedialog" style="width:600px;height:300px"></iframe>`,
  framedialog: `<title>framedialog</title><button onclick="d.hidden=false">Toggle</button><div id=d hidden role=dialog aria-modal=true style="position:fixed;top:40px;left:40px;padding:20px;background:#eee"><h3>Terms of Service</h3><button onclick="d.hidden=true">Close modal</button></div>`,
  livedialog: `<title>livedialog</title><button onclick="d.style.display='block'">Open</button><div id=d class=popup role=dialog aria-modal=true aria-live=assertive aria-labelledby=dt tabindex=-1 style="display:none;position:fixed;top:60px;left:60px;padding:20px;background:#eee"><h2 id=dt>Select field validation</h2><p>Select a fruit</p><button onclick="d.style.display='none';out.textContent='done'">OK</button></div><p id=out>-</p>`,
  boardframe: `<title>boardframe</title><style>iframe{position:absolute;left:300px;top:150px;width:700px;height:400px;border:0}</style><iframe id=f src="/round/board"></iframe>`,
  datetime: `<title>datetime</title><label>Start <input id=d readonly></label><div id=p hidden style="position:absolute;top:60px;background:#fff"><div><button aria-label="Previous month"><</button><span id=h></span><button aria-label="Next month">></button></div><div id=g style="display:grid;grid-template-columns:repeat(7,30px)"></div><div><input type=number aria-label=Hour id=hh value=12><input type=number aria-label=Minute id=mm value=00><span id=ap tabindex=0>AM</span></div></div><script>let y=2026,m=11,day=0;const n='January February March April May June July August September October November December'.split(' ');const show=()=>d.value=day?y+'-'+(m+1)+'-'+day+' '+hh.value+':'+mm.value+' '+ap.textContent:'';const draw=()=>{h.textContent=n[m]+' '+y;g.innerHTML='';for(let k=1;k<=new Date(y,m+1,0).getDate();k++){const c=document.createElement('span');c.tabIndex=0;c.textContent=k;c.onclick=()=>{day=k;show()};g.append(c)}};const turn=by=>{m+=by;y+=Math.floor(m/12);m=(m+12)%12;draw()};p.querySelectorAll('button')[0].onclick=()=>turn(-1);p.querySelectorAll('button')[1].onclick=()=>turn(1);hh.oninput=mm.oninput=show;ap.onclick=()=>{ap.textContent=ap.textContent==='AM'?'PM':'AM';show()};d.onclick=()=>{p.hidden=false;draw()}</script>`,
  hoverbar: `<title>hoverbar</title><div id=menu style="position:absolute;top:0;left:0;width:100%;height:60px;background:#ddd">Recipes<div id=drop style="display:none;position:absolute;top:60px;left:0;width:100%;height:90px;background:#ffd;z-index:5"><a href="#gone" onclick="out.textContent='left'" style="display:block;height:90px">React</a></div></div><style>#menu:hover #drop{display:block!important}</style><p style="margin-top:70px" id=out>-</p><div class="cm-editor" style="border:1px solid"><div class="cm-scroller"><div class="cm-content" id=c contenteditable=true role=textbox style="white-space:pre;outline:0"><div class="cm-line">old</div><div class="cm-line"> </div><div class="cm-line"> </div><div class="cm-line"> </div><div class="cm-line"> </div></div></div></div>`,
  tallcode: `<title>tallcode</title><h1>Playground</h1><div id=pane style="height:200px;overflow-y:scroll;border:1px solid"><div class="cm-editor" id=ed><div class="cm-scroller"><div class="cm-content" id=c contenteditable=true role=textbox style="white-space:pre;outline:0">${Array.from({ length: 80 }, (_, at) => `<div class="cm-line">line ${at}</div>`).join('')}</div></div></div></div><p><a href="#demos">Demos</a> <a href="#demos">Demos</a></p><h2 id=demos>Demos</h2><p>Tokyo railways</p><h2>Other</h2><p>unrelated</p><script>pane.scrollTop=900</script>`,
  slowmenu: `<title>slowmenu</title><style>#m{position:absolute;top:60px;width:200px;overflow:hidden;background:#eee}</style><button aria-haspopup=menu id=b onclick="setTimeout(()=>{m.hidden=false;m.animate([{height:'0px'},{height:'80px'}],250)},300)">Column options</button><p id=n>-</p><div id=m role=menu hidden style="height:80px"><div role=menuitem tabindex=-1>Sort upwards</div></div><script>b.addEventListener('click',()=>n.textContent='pressed')</script>`,
  videoask: `<title>videoask</title><section><h2>Consent needed for the video</h2><p>YouTube may set cookies.</p><button onclick="n.textContent=+n.textContent+1">Refuse</button><button>Accept</button></section><p id=n>0</p><button onclick="out.textContent=+out.textContent+1">Next day</button><p id=out>0</p>`,
  wide: `<title>wide</title><div id=w tabindex=0 aria-label="Wide table" style="width:300px;height:200px;overflow:auto"><div style="width:2000px;height:2000px;background:linear-gradient(red,blue)">cells</div></div>`,
  ace: `<title>ace</title><div class="ace_editor" id=box style="position:relative;width:500px;height:200px;border:1px solid"><textarea class="ace_text-input" id=t style="position:absolute;width:1px;height:1px;border:0;padding:0;opacity:0"></textarea><div class="ace_content" id=v style="white-space:pre;font:14px monospace;height:190px"></div></div><script>let value='let a = {\\n    data: [120, 101, 134],\\n    more: [120, 101, 135]\\n};',from=0,to=0;const draw=()=>v.textContent=value;draw();box.onmousedown=e=>{e.preventDefault();t.focus();from=to=value.length};const start=at=>value.lastIndexOf('\\n',at-1)+1;const move=(at,key)=>{if(key==='Home')return 0;if(key==='ArrowDown'){const col=at-start(at);const next=value.indexOf('\\n',at);return next<0?value.length:next+1+col}if(key==='ArrowRight')return value.slice(at,at+4)==='    '&&at===start(at)?at+4:Math.min(value.length,at+1);return Math.max(0,at-1)};t.onkeydown=e=>{if(e.key==='a'&&e.ctrlKey){from=0;to=value.length;e.preventDefault()}else if(/Home|Arrow/.test(e.key)){e.preventDefault();if(!e.shiftKey&&from!==to)from=to=e.key==='ArrowRight'?Math.max(from,to):Math.min(from,to);else{to=move(to,e.key);if(!e.shiftKey)from=to}}};const cut=()=>[Math.min(from,to),Math.max(from,to)];t.oncopy=e=>{e.preventDefault();e.clipboardData.setData('text/plain',value.slice(...cut()))};const put=x=>{const [a,b]=cut();value=value.slice(0,a)+x+value.slice(b);from=to=a+x.length;draw()};t.onpaste=e=>{e.preventDefault();put(e.clipboardData.getData('text/plain'))};t.oninput=()=>{put(t.value);t.value=''}</script>`,
  shownvalue: `<title>shownvalue</title><div><input type=text readonly value="23. Prosinac, 2026" onclick="out.textContent='opened'"></div><input type=password value="Prosinac"><p id=out>-</p>`,
  shifting: `<title>shifting</title><div id=form style="padding:20px"><label id=ol>Operator</label><div id=c role=combobox tabindex=0 aria-haspopup=listbox aria-expanded=false aria-labelledby=ol style="width:200px;height:30px;border:1px solid">=</div></div><p>Which colour do you like best, of those on the card? <button onclick="out.textContent='asked'">Which colour do you like best, of those on the card?</button></p><p id=out>-</p><script>c.onmousedown=()=>{c.setAttribute('aria-expanded','true');form.style.paddingLeft='60px';const o=document.createElement('div');o.innerHTML='<div style="position:fixed;inset:0"></div><div role=listbox aria-labelledby=ol style="position:absolute;top:90px;background:#fff"></div>';for(const n of ['=','!=','>','>=']){const e=document.createElement('div');e.role='option';e.tabIndex=-1;e.textContent=n;e.onclick=()=>{c.textContent=n;c.setAttribute('aria-expanded','false');form.style.paddingLeft='20px';o.remove()};o.lastChild.append(e)}document.body.append(o)}</script>`,
  board: `<title>board</title><style>#b{position:absolute;left:100px;top:100px;width:80px;height:40px;background:#ccd}</style><div style="height:500px"><div id=b>Card</div></div><p id=out>-</p><script>b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);const x=e.clientX-b.offsetLeft,y=e.clientY-b.offsetTop;b.onpointermove=m=>{b.style.left=m.clientX-x+'px';b.style.top=m.clientY-y+'px'};b.onpointerup=()=>{b.onpointermove=null}}</script>`,
  straydays: `<title>straydays</title><p><b>1</b> of <b>9</b></p><main style="height:300px"><label>Start <input id=d readonly placeholder="Pick"></label></main><div id=p hidden style="position:absolute;top:120px;background:#fff"><button aria-label="previous period"><i class="btn__left-icon">x</i></button><button aria-label="switch view" id=h></button><button aria-label="next period"><i class="btn__left-icon">x</i></button><div id=g style="display:grid;grid-template-columns:repeat(7,30px)"></div></div><script>let y=2026,m=11;const n='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');const draw=()=>{h.innerHTML=y+'<span>'+n[m]+'</span>';g.innerHTML='';for(let k=1;k<=new Date(y,m+1,0).getDate();k++){const c=document.createElement('div');c.tabIndex=0;c.textContent=k;c.onclick=()=>{d.value=(m+1)+'/'+k+'/'+y;p.hidden=true};g.append(c)}};const turn=by=>{m+=by;y+=Math.floor(m/12);m=(m+12)%12;draw()};p.children[0].onclick=()=>turn(-1);p.children[2].onclick=()=>turn(1);d.onclick=()=>{p.hidden=false;draw()}</script>`,
  twoframes: `<title>twoframes</title><h1>Charts</h1>${['one', 'two'].map(name => `<iframe title="Chart ${name}" id=${name} src="AWAY/round/holder?${name}" width=400 height=160></iframe>`).join('')}`,
  holder: `<title>holder</title><iframe src="/round/shade" width=300 height=100></iframe>`,
  shade: `<title>shade</title><button onclick="out.textContent='blue'">blue</button><p id=out>-</p>`,
  columns: `<title>columns</title>${['id', 'note'].map(name => `<div class=line><input value="${name}" aria-label=Name><button role=combobox aria-expanded=false aria-label=selected onclick="out.textContent='${name} type'">Type</button></div>`).join('')}<p id=out>-</p>`,
  calendarbar: `<title>bar</title><style>.leg{padding:20px;border:1px solid;position:relative}.pop{position:absolute;top:60px;left:20px;background:#fff;border:1px solid;z-index:3}</style><div id=legs><div class=leg><span>Outward</span> <button id=day onclick="pop.hidden=false">23 Dec 2026</button> <button onclick="out.textContent='time outward '+day.textContent">Time</button><span>Choose the time 3:00</span><div class=pop id=pop role=dialog hidden><h3 id=month>December 2026</h3><button aria-label=Next onclick="month.textContent='January 2027'">&gt;</button> <button onclick="day.textContent='13 Jan 2027';pop.hidden=true">13</button></div></div><div class=leg><span>Return</span> <button>Add return</button> <button onclick="out.textContent='time return'">Time</button><span>Choose the time back</span></div><div class=leg><span>People</span> <button>1 adult</button></div></div><p id=out>-</p>`,
  reuse: `<title>reuse</title><ul id=list></ul><button id=turn onclick="page=1-page;draw()">Turn page</button><p id=out>-</p><script>let page=0;const sets=[['Ana Horvat','Ivo Babic','Mia Kos'],['Luka Maric','Ema Novak','Jan Vidic']];const draw=()=>sets[page].forEach((name,at)=>{let li=list.children[at];if(!li){li=document.createElement('li');li.innerHTML='<b></b> <span>member since 2020</span> <button>Remove</button>';li.lastChild.onclick=()=>out.textContent='removed '+li.firstChild.textContent;list.append(li)}li.firstChild.textContent=name});draw()</script>`,
  cascade: `<title>cascade</title><style>.pop{position:absolute;top:60px;left:10px;border:1px solid;background:#fff}</style><button id=go onclick="pop.hidden=false">Pick a region</button><div class=pop id=pop hidden></div><div style="height:2200px"></div><section><div role=menu><div role=menuitemcheckbox aria-checked=false>North</div><div role=menuitemcheckbox aria-checked=false>South</div></div></section><p id=out>-</p><script>const level=names=>{const box=document.createElement('div');box.setAttribute('role','menu');for(const name of names){const item=document.createElement('div');item.setAttribute('role','menuitemcheckbox');item.setAttribute('aria-checked','false');item.textContent=name;item.style.cursor='pointer';item.onclick=()=>{if(name==='North')level(['Harbour','Forest']);else{out.textContent=go.textContent='North / '+name;pop.hidden=true}};box.append(item)}pop.append(box)};level(['North','South'])</script>`,
  spare: `<title>spare</title><style>#side{position:fixed;left:0;top:0;width:260px;height:400px;overflow:auto;background:#eee}main{margin-left:300px}</style><div id=side><div style="height:3000px">long list</div></div><main><div style="height:1600px">text</div><button onclick="out.textContent='saved '+side.scrollTop">Save it</button><p id=out>-</p></main>`,
  blurdate: `<title>blurdate</title><label>Arrival <input id=day></label><label>Note <input id=note></label><script>day.onblur=()=>setTimeout(()=>{if(/june/i.test(day.value))day.value='12/9/2026'},40)</script>`,
  editcell: `<title>editcell</title><style>td{width:160px;height:30px;border:1px solid;position:relative}td input{position:absolute;inset:0 30px 0 0}td i{position:absolute;right:0;top:0;width:30px;height:30px;background:#ccc}</style><table><tr><td>Fern<td id=cell>9.58</table><p id=out>-</p><script>cell.onclick=()=>{if(cell.firstElementChild)return;const over=document.createElement('div');over.style.cssText='position:absolute;background:#fff;left:'+(cell.offsetLeft+8)+'px;top:'+(cell.offsetTop+8)+'px;width:160px;height:30px';over.innerHTML='<input style="width:60px;height:24px"><button style="width:90px;height:28px">+</button>';over.lastChild.onclick=()=>{over.firstChild.value=+over.firstChild.value+1};over.firstChild.value=cell.textContent;over.firstChild.onkeydown=e=>{if(e.key==='Enter'){cell.textContent=over.firstChild.value;over.remove()}};document.body.append(over);over.firstChild.focus()}</script>`,
  pressed: `<title>pressed</title><main><div role=toolbar aria-label="Heart failure"><button aria-pressed=true onclick="flip(this)">No</button><button aria-pressed=false onclick="flip(this)">Yes</button></div><p id=out>score 3</p></main><main><h2>Second part</h2><p>more words here</p></main><script>const flip=b=>{const on=b.getAttribute('aria-pressed')==='true';for(const each of b.parentElement.children)each.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed',String(!on));out.textContent=on?'fill in all fields':'score 3'}</script>`,
  panels: `<title>panels</title><header><button>Filters</button> <button>Map</button></header><div style="height:60px"></div><div><p>Filters</p><div><button onclick="out.textContent='nine'">9+</button><button>8+</button></div></div><p>Offers <a href="#terms" onclick="out.textContent='terms'">T&amp;Cs apply.</a></p><p id=out>-</p>`,
  value: `<title>value</title><label>Add filter <select id=s><option><option>Tracker<option>Category</select></label><span role=combobox aria-label=dropdownlist aria-expanded=false tabindex=0><input readonly value="Country" tabindex=-1></span><p id=n>0</p><button onclick="n.textContent=+n.textContent+1">More</button>`,
  veil: `<title>veil</title><button id=go onclick="veil.style.display='block';setTimeout(()=>veil.style.display='none',5000)">Regional</button> <button onclick="out.textContent='sorted'">Sort</button><p id=out>-</p><div id=veil role=progressbar aria-label="Loading..." style="display:none;position:fixed;inset:0;background:#fffc">Loading...</div>`,
  twins: `<title>twins</title><nav style="position:fixed;right:0;top:0"><div role=listbox><div role=option tabindex=0 onclick="out.textContent='Introduction'">Introduction</div></div></nav><main>${['Overview', 'Header position', 'Slots'].map(name => `<h2>${name}</h2>${'<div>'.repeat(9)}<label>First and last<input data-in="${name}"></label><button>Next</button>${'</div>'.repeat(9)}`).join('')}<div><input role=combobox aria-label=State aria-expanded=false aria-controls=menu onclick="menu.hidden=false;this.setAttribute('aria-expanded','true')"></div><p id=out>-</p></main><div id=menu role=listbox hidden><div role=option tabindex=0 onclick="out.textContent='Ohio'">Ohio</div><div role=option tabindex=0>Utah</div></div>`,
  cells: `<title>cells</title><div id=box contenteditable style="border:1px solid"><p>A preferred plan</p><table><tr><td><b>red</b><td><b>blue</b><tr><td><b>green</b><td><b>red</b></table></div><table id=grid><tr><td>Ana<td aria-label="4 stars"><svg width=20 height=20></svg></table><p class=part>first part</p><p class=part>second part</p>`,
  longlist: `<title>longlist</title><button onclick="out.textContent='wrong'">Type</button><div><input role=combobox aria-label=Filter aria-expanded=false aria-controls=pop onclick="show()"></div><div style="margin-top:14px"><button onclick="out.textContent+=' next'">Next field</button></div><p id=out>-</p><div id=pop role=listbox hidden style="position:absolute;background:#fff;width:300px;height:150px;overflow:auto"><div id=space style="height:1800px;position:relative"></div></div><script>const f=document.querySelector('input');const names=Array.from({length:60},(_,i)=>i===47?'Type':'Entry '+i);const draw=()=>{const first=Math.floor(pop.scrollTop/30);space.innerHTML=names.slice(first,first+6).map((n,i)=>'<div role=option tabindex=0 style="position:absolute;height:30px;width:100%;top:'+(first+i)*30+'px">'+n+'</div>').join('')};pop.onscroll=draw;pop.onclick=e=>{out.textContent='chose '+e.target.textContent;f.focus()};const show=()=>{pop.hidden=false;f.setAttribute('aria-expanded','true');draw()};f.onkeydown=e=>{if(e.key==='Escape'){pop.hidden=true;f.setAttribute('aria-expanded','false')}}</script>`,
  month: `<title>month</title><div role=dialog style="position:absolute;top:20px"><b>March 2027</b><table role=grid>${Array.from({ length: 6 }, (_, week) => `<tr>${Array.from({ length: 7 }, (_, day) => week * 7 + day).map(at => `<td role=gridcell onclick="out.textContent='${at < 1 ? 'Feb' : at > 31 ? 'Apr' : 'Mar'} '+this.textContent">${at < 1 ? 28 : at > 31 ? at - 31 : at}</td>`).join('')}</tr>`).join('')}</table><p id=out>-</p></div>`,
  placed: `<title>placed</title><div id=rows style="position:relative;height:130px"></div><p id=out>-</p><div role=tree><div role=treeitem tabindex=0 aria-expanded=true>Maple<div role=treeitem tabindex=0>Red</div><div role=treeitem tabindex=0>Sugar</div></div></div><div id=board style="width:300px;height:120px;border:1px solid"></div><script>for(const at of [2,3,1,0])rows.innerHTML+='<div role=row class=r style="position:absolute;top:'+at*30+'px;height:28px;width:300px"><span role=gridcell tabindex=0>Task '+at+'</span> <i title="'+at*10+'%" role=img aria-label="'+at*10+'%" style="display:inline-block;width:20px;height:10px;background:red"></i></div>';rows.onclick=e=>out.textContent=e.target.textContent;let from;board.onmousedown=e=>from=e.clientX;board.onmouseup=e=>out.textContent='pulled '+(e.clientX-from)</script>`,
  promo: `<title>promo</title><h1>Data analyst</h1><p>Company Kovac, hybrid work.</p><table role=grid aria-label=Offers><tr><td>first offer</table><dialog id=d><p>Meet our assistant</p><button onclick="d.close()">Close</button></dialog><script>d.showModal()</script>`,
  layout: `<title>layout</title><table><tr><td>Style: <select id=style><option>One<option>Family</select></td></tr><tr><td><table id=people><tr><th>Name<th>Kind<th>Address<tr><td>Kelly<td><select id=kind><option>Friend<option>Family</select><td>766 Baker Cir<tr><td>Helen<td><select><option>Friend<option>Family</select><td>836 Williams St</table></td></tr></table><table><tr><td>1-15 of 250</table><a href="#kelly" onclick="out.textContent='opened'">KELLY PLC</a><p id=out>-</p><dialog id=d aria-label="Travel dates"><button>Close</button><p>June 2027</p><button disabled>(0) Apply</button></dialog><button onclick="d.showModal()">Dates</button>`,
  datebutton: `<title>datebutton</title><button id=b aria-haspopup=dialog onclick="open_()">Pick date</button><div id=pop role=dialog hidden style="position:absolute;background:#fff"><button aria-label="Previous month" onclick="turn(-1)">&lt;</button><b id=head></b><button aria-label="Next month" onclick="turn(1)">&gt;</button><table id=t></table></div><div id=editor style="margin-top:300px"><div class=line contenteditable>tea</div><div class=line contenteditable>milk</div><div class=bar style="display:none"><button class=tune onclick="out.textContent='tuned'">::</button></div></div><style>#editor:hover .bar{display:block!important}</style><input type=range id=r min=0 max=100 value=0><p id=out>-</p><script>let at=new Date(2026,11,1);const draw=()=>{head.textContent=at.toLocaleString('en',{month:'long',year:'numeric'});const n=new Date(at.getFullYear(),at.getMonth()+1,0).getDate();t.innerHTML=Array.from({length:5},(_,w)=>'<tr>'+Array.from({length:7},(_,d)=>w*7+d+1).filter(d=>d<=n).map(d=>'<td><button onclick="pick('+d+')">'+d+'</button></td>').join('')).join('')};const turn=by=>{at=new Date(at.getFullYear(),at.getMonth()+by,1);draw()};const open_=()=>{pop.hidden=false;draw()};const pick=d=>{b.textContent=at.toLocaleString('en',{month:'long'})+' '+d+', '+at.getFullYear();pop.hidden=true}</script>`,
};
export const cases = [
  ['a date typed into a button is picked in its calendar', 'datebutton', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { role: 'button', text: 'Pick date' }, text: '9 April 2027' });
    ok('picked', (await js('b.textContent')) === 'April 9, 2027', reply.s);
  }],
  ['a css place, a css control shown on hover, sixty key presses', 'datebutton', async ({ act, js, ok }) => {
    const reply = await act({ do: 'hover', on: { text: 'milk', in: { css: '#editor' } } }, { do: 'hover', on: 'Pick date' }, { do: 'click', on: { css: '.tune' } }, { do: 'press', on: { role: 'slider' }, key: 'ArrowRight', times: 60 });
    ok('tuned and at 60', (await js('out.textContent + r.value')) === 'tuned60', reply.s + (await js('out.textContent + r.value')));
  }],
  ['the nearest of nested tables, several tables read, a role written before the name, a dialog by its name', 'layout', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: 'select', near: '766 Baker Cir' }, text: 'Family' }, { do: 'read', on: 'table' }, { do: 'click', on: 'link KELLY PLC' });
    ok('all three', (await js('kind.value + style.value + out.textContent')) === 'FamilyOneopened' && reply.s.includes('1-15 of 250'), reply.s + (await js('kind.value + style.value + out.textContent')));
    const shut = await act({ do: 'click', on: 'Dates' }, { do: 'click', on: { role: 'button', text: 'Apply', in: 'Travel dates' } });
    ok('told that it is disabled', shut.s.includes('is disabled'), shut.s);
  }],
  ['read of main gives the page although a dialog is open, read takes in alone', 'promo', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: 'main' });
    ok('page text', reply.s.includes('Company Kovac'), reply.s);
    const part = await act({ do: 'click', on: 'Close' }, { do: 'read', in: { role: 'grid' }, max: 200 });
    ok('only the grid', part.s.includes('first offer') && !/Read:[^]*Company Kovac/.test(part.s.split('(t')[0]), part.s);
  }],
  ['rows placed out of order are read and counted as they are seen', 'placed', async ({ act, js, ok, first }) => {
    ok('look', first.s.indexOf('Task 0') < first.s.indexOf('Task 2'), first.s);
    ok('tree item without its children', /treeitem "Maple"/.test(first.s), first.s);
    const reply = await act({ do: 'read', on: { css: '#rows' } }, { do: 'expect', see: { text: '30%', in: { role: 'row', text: 'Task 3' } } }, { do: 'click', on: { css: '.r span', which: 'first' } });
    ok('read, label, first', reply.s.indexOf('Task 0') < reply.s.indexOf('Task 2') && (await js('out.textContent')) === 'Task 0', reply.s);
    const [x, y] = JSON.parse(await js('JSON.stringify([board.getBoundingClientRect().left + 40, board.getBoundingClientRect().top + 40])'));
    const pulled = await act({ do: 'drag', from: [Math.round(x), Math.round(y)], by: [100, 20] });
    ok('dragged', (await js('out.textContent')) === 'pulled 100', pulled.s);
  }],
  ['mark takes exactly the words, also at the start of a cell', 'cells', async ({ act, js, ok }) => {
    await act({ do: 'mark', on: { css: '#box' }, text: 'blue' });
    ok('only blue', (await js('getSelection().toString() + getSelection().getRangeAt(0).startContainer.nodeValue')) === 'blueblue', await js('getSelection().getRangeAt(0).startContainer.nodeValue'));
    const reply = await act({ do: 'mark', on: { css: '#box' }, text: 'red', which: 'last' });
    ok('last whole word', (await js('getSelection().getRangeAt(0).startContainer.parentElement.closest("tr").rowIndex')) === 1, reply.s);
    const read = await act({ do: 'read', on: { css: '#grid' } }, { do: 'read', on: { css: '.part' } });
    ok('drawn cell and both parts', read.s.includes('4 stars') && read.s.includes('first part') && read.s.includes('second part'), read.s);
  }],
  ['an option further down a long list is found, and the list still open is closed', 'longlist', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Filter' }, { do: 'click', on: { text: 'Type', role: 'option' } }, { do: 'click', on: 'Next field' });
    ok('chosen, then next', (await js('out.textContent')) === 'chose Type next', reply.s);
  }],
  ['a day that is shown twice means the one of this month', 'month', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'gridcell', text: '5', in: { role: 'grid', which: 'last' } } });
    ok('5 March', (await js('out.textContent')) === 'Mar 5', reply.s);
    await act({ do: 'click', on: '28' });
    ok('28 March', (await js('out.textContent')) === 'Mar 28', await js('out.textContent'));
  }],
  ['fields with the same name are told apart and found near their heading', 'twins', async ({ act, js, ok, find }) => {
    const found = await find('First and last');
    ok('each named by its part', /Overview/.test(found.s) && /Header position/.test(found.s) && /Slots/.test(found.s), found.s);
    const reply = await act({ do: 'type', on: { text: 'First and last', role: 'textbox', near: 'Header position' }, text: 'Mila' });
    ok('typed there', (await js('document.querySelector("[data-in^=Header]").value')) === 'Mila', reply.s);
  }],
  ['the first option is one of the list just opened', 'twins', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'State' }, { do: 'click', on: { role: 'option', which: 'first' } });
    ok('picked', (await js('out.textContent')) === 'Ohio', reply.s);
  }],
  ['a row whose own date changed is still the same row', 'calendarbar', async ({ act, js, ok, first }) => {
    const time = /\[(e\d+)\] button "Time"/.exec(first.s)?.[1];
    const reply = await act({ do: 'click', on: '23 Dec 2026' }, { do: 'click', on: 'Next' }, { do: 'click', on: { text: '13', in: 'January 2027' } }, { do: 'click', on: time });
    ok('time', (await js('out.textContent')) === 'time outward 13 Jan 2027', reply.s);
  }],
  ['rows that carry other people after a page turn are refused', 'reuse', async ({ act, js, ok, first }) => {
    const remove = /\[(e\d+)\] button "Remove"/.exec(first.s)?.[1];
    const reply = await act({ do: 'click', on: 'Turn page' }, { do: 'click', on: remove });
    ok('nobody removed', (await js('out.textContent')) === '-', reply.s);
  }],
  ['levels of a menu are clicked one after another, in the popup that opened', 'cascade', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Pick a region' }, { do: 'click', on: 'North' }, { do: 'click', on: 'Harbour' });
    ok('picked', (await js('out.textContent')) === 'North / Harbour', reply.s);
  }],
  ['bringing a button into view does not scroll the list under the mouse', 'spare', async ({ act, js, ok }) => {
    const reply = await act({ do: 'hover', on: 'long list' }, { do: 'click', on: 'Save it' });
    ok('list stood still', (await js('out.textContent')) === 'saved 0', reply.s + (await js('out.textContent')));
  }],
  ['a date the page understood differently stops the plan', 'blurdate', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Arrival', text: '9 June 2027' }, { do: 'press', key: 'Tab' }, { do: 'wait', secs: 0.3 }, { do: 'type', on: 'Note', text: 'late' });
    ok('told', reply.s.includes('12/9/2026') && reply.s.includes('Stopped'), reply.s);
  }],
  ['a double click ends once the cell shows its editor', 'editcell', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: '9.58', double: true }, { do: 'press', key: 'Enter' });
    ok('value kept', (await js('cell.textContent')) === '9.58', reply.s + (await js('cell.textContent')));
  }],
  ['a choice that was on already is told, and read shows it', 'pressed', async ({ act, ok }) => {
    const before = await act({ do: 'read', on: 'main' });
    ok('both mains, pressed shown', /\[e\d+\] \(pressed\) No/.test(before.s) && before.s.includes('more words here'), before.s);
    const reply = await act({ do: 'click', on: 'No' });
    ok('told', reply.s.includes('was on already'), reply.s);
  }],
  ['a panel named by plain text, although a button has the same words', 'panels', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: '9+', in: 'Filters' } });
    ok('clicked', (await js('out.textContent')) === 'nine', reply.s);
    const skipped = await act({ do: 'click', on: { role: 'button', text: 'Apply' }, maybe: true, secs: 1 });
    ok('a sentence with that word is not taken', (await js('out.textContent')) === 'nine' && skipped.s.includes('skipped'), skipped.s);
  }],
  ['select takes value, repeat takes times, conditions take css', 'value', async ({ act, js, ok, first }) => {
    ok('value of a wrapped field', first.s.includes('"Country"'), first.s);
    const reply = await act({ do: 'select', on: 'Add filter', value: 'Tracker' }, { do: 'repeat', times: 4, then: [{ do: 'click', on: 'More' }] }, { do: 'if', see: { css: '#n' }, then: [{ do: 'click', on: 'More' }] });
    ok('all three', (await js('s.value + n.textContent')) === 'Tracker5', reply.s + (await js('s.value + n.textContent')));
    const empty = await act({ do: 'select', on: 'Add filter' });
    ok('nothing to pick is refused', empty.s.includes('needs "text"'), empty.s);
  }],
  ['a loading cover is waited for', 'veil', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Regional' }, { do: 'click', on: 'Sort' });
    ok('sorted', (await js('out.textContent')) === 'sorted', reply.s);
  }],
  ['a calendar is found beside other small numbers, its arrows by their names', 'straydays', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Start', text: '12 May 2027' });
    ok('picked', (await js('d.value')) === '5/12/2027', reply.s);
  }],
  ['in names a frame, also for a control in a frame inside it', 'twoframes', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'blue', in: { css: '#two' } } }, { do: 'click', on: { text: 'blue', in: 'Chart one' } });
    ok('both clicked', reply.s.includes('Plan finished'), reply.s);
  }],
  ['near takes what a field holds', 'columns', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'combobox', near: 'note' } });
    ok('that row', (await js('out.textContent')) === 'note type', reply.s);
  }],
  ['going back a while after the last step is not taken for the user', 'columns', async ({ act, ok, HOME }) => {
    const reply = await act({ do: 'goto', url: HOME + '/round/straydays' }, { do: 'wait', secs: 9 }, { do: 'back' }, { do: 'read' });
    ok('went back', reply.s.includes('Plan finished') && !reply.s.includes('the user'), reply.s);
  }],
  ['a list that opens on the press and shifts its field is not pressed again, and a sign is an option', 'shifting', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: 'Operator', text: '>' });
    ok('picked', (await js('c.textContent')) === '>', reply.s);
    const asked = await act({ do: 'click', on: { role: 'button', text: 'Which colour do you like best?' } });
    ok('a question mark after a shortened question', (await js('out.textContent')) === 'asked', asked.s);
  }],
  ['a drag from a point may name the point it goes to', 'board', async ({ act, js, ok }) => {
    const reply = await act({ do: 'drag', from: [140, 120], to: [340, 220] });
    ok('moved there', /^(29|30)\d/.test(await js('String(b.offsetLeft)')) && /^(19|20)\d/.test(await js('String(b.offsetTop)')), reply.s + (await js('b.offsetLeft + " " + b.offsetTop')));
  }],
  ['mark finds and replaces inside a code editor', 'ace', async ({ act, js, ok }) => {
    const reply = await act({ do: 'mark', on: { role: 'code editor' }, text: '101', which: 2, with: '600' });
    ok('only the second', (await js('value')) === 'let a = {\n    data: [120, 101, 134],\n    more: [120, 600, 135]\n};', reply.s + (await js('value')));
  }],
  ['a field without a name is found by what it shows', 'shownvalue', async ({ act, js, ok, find }) => {
    const found = await find('23. Prosinac, 2026');
    ok('find', /\[e\d+\] textbox/.test(found.s), found.s);
    const reply = await act({ do: 'click', on: '23. Prosinac, 2026' });
    ok('clicked', (await js('out.textContent')) === 'opened', reply.s);
  }],
  ['a refusal that does not go away is not pressed over and over', 'videoask', async ({ act, js, ok }) => {
    const reply = await act(...Array(6).fill({ do: 'click', on: 'Next day' }));
    ok('days', (await js('out.textContent')) === '6', reply.s);
    ok('at most twice', +(await js('n.textContent')) < 3, await js('n.textContent'));
  }],
  ['scroll takes pixels in by', 'wide', async ({ act, js, ok }) => {
    const reply = await act({ do: 'scroll', on: { css: '#w' }, by: [700, 0] }, { do: 'scroll', on: { css: '#w' }, by: [0, 300] });
    ok('both ways', Math.abs((await js('w.scrollLeft')) - 700) < 70 && Math.abs((await js('w.scrollTop')) - 300) < 70, reply.s + (await js('w.scrollLeft+" "+w.scrollTop')));
  }],
  ['a menu that slides open late is in the reply', 'slowmenu', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Column options' });
    ok('menu', /menuitem "Sort upwards"/.test(reply.s), reply.s);
  }],
  ['a tall code editor scrolled inside its pane is typed into', 'tallcode', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { css: '#c' }, text: 'fresh' });
    ok('replaced', (await js('c.innerText.trim()')) === 'fresh', reply.s + (await js('c.innerText.slice(0,80)')));
  }],
  ['read in a heading gives its part, although links have the same name', 'tallcode', async ({ act, ok }) => {
    const reply = await act({ do: 'read', in: 'Demos' });
    ok('that part', reply.s.includes('Tokyo railways') && !reply.s.includes('unrelated'), reply.s);
  }],
  ['a time goes into the calendar of a read-only field too', 'datetime', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: 'Start', text: '21 March 2027 14:45' });
    ok('both', (await js('d.value')) === '2027-3-21 2:45 PM', reply.s + (await js('d.value')));
  }],
  ['an editor under a menu that the mouse opened is not clicked through it', 'hoverbar', async ({ act, js, ok }) => {
    const reply = await act({ do: 'hover', on: { css: '#menu' } }, { do: 'type', on: { css: '#c' }, text: 'fresh' });
    ok('typed', (await js('c.innerText.trim()')) === 'fresh' && (await js('out.textContent')) === '-', reply.s + (await js('c.innerText + out.textContent')));
  }],
  ['a point on the page inside a frame is the same point for a drag', 'boardframe', async ({ act, js, ok }) => {
    const reply = await act({ do: 'drag', from: [440, 270], by: [100, 60] });
    const left = await js('f.contentDocument.getElementById("b").offsetLeft');
    ok('moved', Math.abs(left - 200) < 12, reply.s + left);
  }],
  ['a dialog that announces itself is no error, and css finds the open dialog', 'livedialog', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Open' }, { do: 'read', on: { css: '.popup' } }, { do: 'click', on: { role: 'button', text: 'OK', in: { css: '.popup' } } });
    ok('done', (await js('out.textContent')) === 'done' && reply.s.includes('Select a fruit') && !/reported a problem/.test(reply.s), reply.s);
  }],
  ['a day is found by its date although the number stands before it', 'daycells', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'button', text: '20 januari 2027' } });
    ok('picked', (await js('out.textContent')) === '20', reply.s);
    const missed = await act({ do: 'click', on: { role: 'button', text: '19 februari' }, secs: 0.5 });
    ok('closest first', /Closest:\s+\[e\d+\] \w+ "19 /.test(missed.s), missed.s);
  }],
  ['a closed dialog in a frame is gone although a link has its title', 'modalframe', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'button', in: 'iframe', which: 'first' } }, { do: 'click', on: 'Close modal' }, { do: 'wait', see: { role: 'dialog', text: 'Terms of Service', gone: true }, secs: 2 });
    ok('gone', reply.s.includes('Plan finished'), reply.s);
    const still = await act({ do: 'expect', see: { role: 'button', text: 'Toggle', gone: true }, secs: 0.5 });
    ok('says it is still there', still.s.includes('still there'), still.s);
  }],
  ['an optional click on a disabled button is skipped and told', 'offbutton', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Save', maybe: true }, { do: 'click', on: 'Close' });
    ok('went on', (await js('out.textContent')) === 'closed' && /skipped: .*disabled/.test(reply.s), reply.s);
  }],
];
