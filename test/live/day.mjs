import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { launch } from './launch.mjs';
import { CODE, SERVER } from './where.mjs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
const PAGES = {
  '/moving': `<title>moving</title><div id=ad></div><p><a href="#x" onclick="document.title='clicked '+(window.n=(window.n||0)+1)">Phone 17</a></p><script>document.querySelector('a').addEventListener('mouseover',()=>{if(!window.done){window.done=1;setTimeout(()=>ad.style.height='160px',70)}})</script>`,
  '/main': `<title>main</title><header><main><form><input aria-label=Search><button>Go</button></form></main></header>${'<p>Weight 177 g. Battery 3692 mAh.</p>'.repeat(40)}`,
  '/fit': `<title>fit</title><label>In Kategorie suchen <select><option>Alle<option>Kameras</select></label> <input role=combobox aria-label="Bei uns suchen"><p><a href="#a">Italian</a> <label><input type=checkbox id=it>Italian</label></p>`,
  '/facets': `<title>facets</title><style>.checkbox-box{display:inline-block;width:18px;height:18px;border:1px solid}label{display:block;cursor:pointer}label input{position:absolute;opacity:0}.n{margin-left:8px}</style><div><div>Rooms</div><div id=list></div></div><script>const counts=[[2,121],[3,57],[4,9]];const draw=()=>counts.forEach(([n,c],i)=>{let l=list.children[i];if(!l){l=document.createElement('label');l.className='opt';l.innerHTML='<input type=checkbox id=r'+n+'><span class=checkbox-box></span><span>'+n+'</span><span class=n></span>';l.firstChild.onchange=()=>{counts.forEach(x=>x[1]=Math.max(1,x[1]-7));draw()};list.append(l)}l.lastChild.textContent=c});draw()</script>`,
  '/frozen': `<title>frozen</title><body style="pointer-events:none"><div style="position:relative;pointer-events:auto"><h1>Results</h1><button>Save search</button><p>40 ads</p></div></body>`,
  '/wall': `<title>wall</title><h1>Flats</h1><p>247 flats</p><div id=w role=dialog aria-modal=true style="position:fixed;inset:0;background:#fff"><p>We use cookies. Your consent matters.</p><button onclick="w.remove()" aria-label="Ablehnen und Schließen: Verarbeitung ablehnen">Ablehnen und Schließen</button><button>Akzeptieren</button></div>`,
  '/slots': `<title>slots</title><main id=m></main><script>customElements.define('x-card',class extends HTMLElement{connectedCallback(){this.attachShadow({mode:'open'}).innerHTML='<div><slot></slot></div>'}});m.attachShadow({mode:'open'}).innerHTML='<div><slot></slot></div>';m.innerHTML='<x-card><p>Departs 08:05</p></x-card><x-card><p>Arrives 10:48</p></x-card>'</script>`,
  '/section': `<title>section</title><main><h2>Alpha</h2><p>one</p><div><h2>Filters</h2></div><div><label>Year <input value=2015></label><h3>Sub</h3><p>two</p></div><h2>Gamma</h2><p>three</p><button>Save ad</button><button>Save ad</button></main>`,
  '/erforderlich': `<title>de</title><h1>Tickets</h1><p>12 Termine</p><div id=w role=dialog aria-modal=true style="position:fixed;inset:0;background:#fff"><p>Wir nutzen Cookies. Mit deiner Einwilligung zeigen wir Werbung.</p><button>Einverstanden</button><button>Einstellungen</button><button onclick="w.remove()">Nur Erforderliches</button></div>`,
  '/badge': `<title>badge</title><h1>Kettles</h1><button onclick="p.textContent='added'">Add</button><p id=p></p><div class=grecaptcha-badge style="position:fixed;right:0;bottom:14px;width:256px;height:60px"><div style="width:256px;height:60px"><textarea name=g-recaptcha-response style="display:none"></textarea></div></div>`,
  '/cover': `<title>cover</title><button style="position:absolute;top:60px;left:20px;width:200px;height:40px" onclick="document.title='wrong'">JPG</button><button onclick="m.hidden=false;setTimeout(()=>{const b=document.createElement('button');b.textContent='JPG';b.onclick=()=>document.title='right';m.append(b)},900)">Export</button><div id=m role=menu hidden style="position:absolute;top:50px;left:10px;width:300px;height:200px;background:#eee"><p>&nbsp;</p><p>&nbsp;</p><p>Formats</p></div>`,
  '/save': `<title>save</title><a href="/note.txt">Plain text</a><p><img alt="Red square" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60'><rect width='60' height='60' fill='red'/></svg>" width=60 height=60></p><a id=b>Blob</a><script>b.href=URL.createObjectURL(new Blob(['from memory']))</script>`,
  '/dash': `<title>dash</title><nav><a href="#main" onclick="document.title='skipped'">Skip to main content</a></nav><main style="height:3000px"><h1>Noise</h1><label><input type=checkbox id=c>42\u201344 dB</label><p>Don\u2019t panic</p></main>`,
  '/hop': `<title>hop</title><h1>Shop</h1><a id=go>Other shop</a><script>go.href='http://'+(location.hostname==='localhost'?'127.0.0.1':'localhost')+':'+location.port+'/hop?'+Math.random()</script>`,
  '/sheet': `<title>sheet</title><button>Outside</button><div role=dialog aria-label=Photos style="position:fixed;inset:40px;background:#fff"><h2>Photos</h2><div id=inner style="height:300px;overflow:auto"><p style="height:2000px">Kitchen</p></div></div>`,
  '/pickonly': `<title>pickonly</title><h1>Cars</h1>${['Region', 'Fuel'].map(name => `<div class=wrap id=${name} style="width:240px;margin:20px;position:relative"><span aria-live=polite style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></span><div class=control style="display:flex;height:38px;border:1px solid"><div style="flex:1;display:grid"><div id=ph${name} class=shown style="grid-area:1/1">${name}</div><input readonly role=combobox aria-expanded=false aria-haspopup=true aria-describedby=ph${name} style="grid-area:1/1;opacity:0;width:1px;border:0;padding:0;transform:scale(.01)"></div><span aria-hidden=true>v</span></div></div>`).join('')}<script>document.querySelectorAll('.control').forEach(c=>c.onmousedown=e=>{e.preventDefault();const w=c.parentElement,i=c.querySelector('input');i.focus();if(document.getElementById('list'+w.id))return;i.ariaExpanded='true';const l=document.createElement('div');l.role='listbox';l.style.cssText='position:absolute;top:40px;background:#fff;border:1px solid;z-index:2;width:100%';l.id='list'+w.id;const bare=w.id==='Fuel';if(bare)l.removeAttribute('role');i.setAttribute('aria-controls',l.id);w.querySelector('[aria-live]').textContent='option North focused, 1 of 3';for(const n of ['North','Beograd','South']){const o=document.createElement('div');if(bare)o.tabIndex=-1;else o.role='option';o.textContent=n;o.onclick=()=>{w.querySelector('.shown').textContent=n;i.ariaExpanded='false';l.remove()};l.append(o)}w.append(l)})</script>`,
  '/palette': `<title>palette</title><div role=listbox id=l>${['Ellipse', 'Export', 'Edit diagram'].map(name => `<div class=o role=option onclick="document.title='ran '+this.dataset.n" data-n="${name}">${name}</div>`).join('')}</div><button onclick="const o=document.querySelectorAll('.o');o[2].append(' \u21b5');l.prepend(Object.assign(document.createElement('h3'),{textContent:'Actions found'}));fetch('/xK1/aB2c/Zz9Q/pL0w',{method:'POST'})">Filter</button>`,
  '/rooms': `<title>rooms</title><div id=bar>We use cookies to improve this site. <button>Accept analytics cookies</button> <button onclick="bar.remove()">Reject analytics cookies</button></div><input role=combobox aria-label="Destination"><table><tbody>${['Comfort room', 'Family room'].map(name => `<tr><td><a href="#x">${name}</a><td><select aria-label="Select rooms" onchange="this.closest('tr').dataset.taken=this.value"><option>0<option>1</select>`).join('')}</tbody></table><fieldset aria-describedby=h><legend>What is your background?</legend><div role=radiogroup>${['Asian', 'White'].map(name => `<div><input type=radio name=b id=${name} aria-describedby=${name}h><label for=${name}>${name}</label><div id=${name}h>Includes any other ${name} background.</div></div>`).join('')}</div></fieldset>`,
  '/districts': `<title>districts</title><h1>Homes</h1><ul><li>Beograd (šira okolina)</ul><div style="position:relative;width:240px"><div id=box style="height:38px;border:1px solid;display:flex"><div style="flex:1"><div><span id=shown>District</span></div><input id=i readonly role=combobox aria-label=District aria-expanded=false aria-haspopup=true aria-controls=menu style="opacity:0;width:0;border:0;padding:0;position:absolute"></div></div><div id=menu hidden>${['Beograd (uži)', 'Beograd (širi)', 'Borski'].map(name => `<div tabindex=-1 id=option-${name.length}>${name}</div>`).join('')}</div></div><label>Department <select id=dep><option value="">-<option value=13>13 - Bouches-du-Rhône<option value=69>69 - Rhône</select></label><p id=opens>0</p><script>const show=on=>{menu.hidden=!on;i.ariaExpanded=on};box.onmousedown=e=>{e.preventDefault();i.focus();opens.textContent=+opens.textContent+1;show(menu.hidden)};menu.onclick=e=>{const t=e.target.textContent;setTimeout(()=>shown.textContent=shown.textContent==='District'?t:shown.textContent+' + '+t,700)}</script>`,
  '/oldpick': `<title>oldpick</title><main><h1>Chord</h1>${[['Root', ['C', 'F', 'F']], ['Kind', ['major', 'minor']]].map(([name, options]) => `<div style="position:relative;width:200px;margin:9px"><div class=box style="display:flex;height:38px;border:1px solid"><div style="flex:1;position:relative"><div class=v style="position:absolute">${options[0]}</div><input readonly tabindex=0 style="opacity:0;width:1px;border:0;padding:0;position:absolute;left:-100px" value=""></div></div><div class=m hidden style="border:1px solid;cursor:pointer">${options.map((option, index) => `<div tabindex=-1 id="pick-${name}-option-${index}" style="cursor:pointer">${option}</div>`).join('')}</div></div>`).join('')}<script>document.querySelectorAll('.box').forEach(box=>{const menu=box.nextElementSibling;box.onmousedown=e=>{e.preventDefault();box.querySelector('input').focus();menu.hidden=!menu.hidden};box.addEventListener('mousedown',()=>menu.querySelectorAll('div').forEach(d=>{const n=d.cloneNode(true);d.replaceWith(n);n.addEventListener('click',()=>{box.querySelector('.v').textContent=n.textContent;menu.hidden=true})}))})</script></main>`,
  '/long': `<title>long</title><main>${'<p>A long line of plain words that goes on.</p>'.repeat(900)}</main>`,
  '/skip': `<title>skip</title><main><main><p>part</p></main><style>#s{position:absolute;width:1px;height:1px;overflow:hidden}#s:focus{position:static;display:block;width:auto;height:44px}</style><a id=s href="#q">Skip to main content</a></nav><main style="height:3000px"><h1>Noise</h1><label><input type=checkbox id=c>42\u201344 dB</label><p>Don\u2019t panic</p></main>`,
  '/skip': `<title>skip</title><main><main><p>part</p></main><a id=s href="#q" style="position:absolute;clip:rect(0 0 0 0)" onfocus="this.style.cssText='display:block;height:44px;padding:9px'" onblur="this.style.cssText='position:absolute;clip:rect(0 0 0 0)'">Skip to main content</a><form onsubmit="event.preventDefault();document.title='sent '+(new FormData(this).get('own')||'nothing')"><fieldset><legend>Are you buying it yourself?</legend><label><input type=radio name=own value=yes>Yes</label><label><input type=radio name=own value=no>No</label></fieldset><button>Continue</button></form><button type=button onclick="1">Idle</button><p>whole page</p></main>`,
  '/todo': `<title>todo</title><main><ul id=list><li><div><input type=checkbox><label>laundry</label></div></ul></main><script>list.ondblclick=e=>{if(e.target.tagName!=='LABEL')return;const f=document.createElement('input');f.value=e.target.textContent;f.setAttribute('aria-label','Edit');f.onkeydown=k=>{if(k.key==='Enter'){f.replaceWith(e.target);e.target.textContent=f.value}};e.target.replaceWith(f);f.focus();f.setSelectionRange(7,7)}</script>`,
  '/maths': `<title>maths</title><h1>Graph</h1><div id=box style="height:40px;border:1px solid;cursor:text"><span id=shown>old</span><span style="position:absolute;width:0;height:0;overflow:hidden"><textarea id=t aria-label="Expression" style="width:0;height:0;border:0;padding:0"></textarea></span></div><script>let all=false;box.onmousedown=e=>{e.preventDefault();t.focus()};t.onkeydown=e=>{if(e.ctrlKey&&e.key==='a')all=true};t.oninput=()=>{const v=t.value;t.value='';shown.textContent=all?v:shown.textContent+v;all=false}</script>`,
  '/ranks': `<title>ranks</title><button onclick="document.querySelectorAll('.r').forEach((r,i)=>r.cells[1].insertAdjacentHTML('beforeend','<p>'+i+' votes and more words</p>'))">More</button><table>${['Rose', 'Alienist', 'Historian'].map((name, index) => `<tr class=r><td>${index + 1}<td><a href="/b${index}">The ${name} book</a> <a href="/b${index}#x">4.1 avg rating</a><td><table><tr><td><button>Want to read</button></table>`).join('')}</table>`,
  '/shifty': `<title>shifty</title><label>Country <input id=c role=combobox readonly aria-expanded=false aria-controls=l></label><ul id=l role=listbox hidden></ul><p id=said></p><script>let n=0;const draw=()=>{l.innerHTML='';for(const x of ['Austria','Croatia','Italy']){const o=document.createElement('li');o.setAttribute('role','option');o.textContent=x;o.onclick=()=>{c.value=x;l.hidden=true;said.textContent='took '+x};l.append(o)}};c.onclick=()=>{l.hidden=false;c.setAttribute('aria-expanded','true');draw();let k=0;const t=setInterval(()=>{l.innerHTML='';setTimeout(draw,60);if(++k>3)clearInterval(t)},130)}</script>`,
  '/plane': `<title>plane</title><canvas id=v width=400 height=300 aria-label=Plane style="border:1px solid"></canvas><p id=said>0</p><script>let last=-9999;v.onclick=()=>{const now=performance.now();if(now-last<450)said.textContent='zoomed';last=now}</script>`,
  '/chart': `<title>chart</title><h1>Rates</h1><canvas role=application aria-label="A chart of the rate" width=400 height=200></canvas><button onclick="side.hidden=false">Shops</button><div id=side hidden><div style="position:fixed;right:0;top:0;width:340px;height:100vh;background:#fff"><h2>Pick your shop</h2><button>Arena</button></div></div><div id=bar>We use cookies to improve this site. <button>Prihvati sve</button> <button onclick="bar.remove()">Samo bitno</button></div>`,
  '/keep': `<title>keep</title><button onclick="keep(false)">Save as</button> <button onclick="keep(true)">Stream out</button><p id=done></p><script>const keep=async pipe=>{const h=await showSaveFilePicker({suggestedName:pipe?'piped.txt':'kept.txt'});const w=await h.createWritable();if(pipe)await new Blob(['piped words']).stream().pipeTo(w);else{await w.write('kept words');await w.close()}done.textContent='Saved '+h.name}</script>`,
  '/twomonths': `<title>two months</title><div id=bar><h2>Kolačići (cookies)</h2><button>Prihvati sve</button> <button onclick="bar.remove()">Odbijte sve, osim neophodnih</button></div><input id=d aria-label=Departure readonly value="Today, 23 Dec"><div id=p role=dialog aria-label="Select departure date" hidden style="position:absolute;background:#fff"></div><script>let first=11;const names='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');const full='January February March April May June July August September October November December'.split(' ');const draw=()=>{p.innerHTML='<button id=b aria-label="Show previous month"></button><button id=n aria-label="Show next month"></button>';for(const at of [first,first+1]){const date=new Date(2026,at,1);const box=document.createElement('section');box.innerHTML='<h3>'+full[date.getMonth()]+' '+date.getFullYear()+'</h3><table></table>';let row;for(let k=1;k<=new Date(2026,at+1,0).getDate();k++){if(k%7===1)row=box.querySelector('table').insertRow();const old=at===11&&k<23;const cell=row.insertCell();cell.innerHTML=old?'<span>'+k+'</span>':'<button aria-label="'+k+' '+names[date.getMonth()]+'">'+k+'</button>';if(!old)cell.firstChild.onclick=()=>{d.value=k+' '+names[date.getMonth()]+' '+date.getFullYear();p.hidden=true}}p.append(box)}p.querySelector('#n').onclick=()=>{first++;draw()};p.querySelector('#b').disabled=first===11;p.querySelector('#b').onclick=()=>{first--;draw()}};d.onclick=()=>{p.hidden=false;draw()}</script>`,
  '/monaco': `<title>slow paste</title><div class="monaco-editor" style="position:relative;width:500px;height:200px;border:1px solid"><div class="view-lines" id=v style="white-space:pre;height:180px"></div><textarea id=t class=inputarea style="position:absolute;width:1px;height:1px;border:0;padding:0;left:0;top:0"></textarea></div><script>let value='';let all=false;const box=document.querySelector('.monaco-editor');const put=x=>{value=all?x:value+x;all=false;v.textContent=value};box.onmousedown=e=>{e.preventDefault();t.focus()};t.onkeydown=e=>{if(e.ctrlKey&&e.key==='a'){all=true;e.preventDefault();box.querySelector('.inline-progress-widget')?.remove()}};t.oncopy=e=>{e.preventDefault();e.clipboardData.setData('text/plain',value)};t.oninput=()=>{put(t.value+'}');t.value=''};t.onpaste=e=>{e.preventDefault();const x=e.clipboardData.getData('text/plain');const w=document.createElement('div');w.className='inline-progress-widget';w.setAttribute('role','button');w.style.cssText='position:absolute;left:9px;top:9px;width:16px;height:19px';w.onclick=()=>{w.remove();put(x)};box.append(w)}</script>`,
  '/places': `<title>places</title><label>From <input id=f role=combobox aria-expanded=false aria-controls=l></label><ul id=l role=listbox hidden>${[['Zagreb', 'City of Zagreb, Croatia'], ['Zagreb Airport', 'Croatia'], ['Zagreb Dubrava', 'Croatia']].map(([name, where]) => `<li role=option onclick="f.value='${name}';l.hidden=true;f.setAttribute('aria-expanded','false')"><div>${name}</div><div>${where}</div></li>`).join('')}</ul><script>f.oninput=f.onclick=()=>{l.hidden=false;f.setAttribute('aria-expanded','true')}</script>`,
  '/board': `<title>board</title><h1>Draw</h1><div id=w style="width:500px;height:300px;border:1px solid"><svg id=v width=500 height=300></svg></div><p id=said>empty</p><script>let from;w.addEventListener('mousedown',e=>{from=[e.offsetX,e.offsetY]});w.addEventListener('mouseup',e=>{if(!from)return;const r=document.createElementNS('http://www.w3.org/2000/svg','rect');for(const [k,x] of Object.entries({x:from[0],y:from[1],width:Math.abs(e.offsetX-from[0]),height:Math.abs(e.offsetY-from[1])}))r.setAttribute(k,x);v.append(r);said.textContent='drew '+Math.round(e.offsetX-from[0]);from=null})</script>`,
  '/tour': `<title>tour</title><div id=bar style="position:fixed;bottom:0;background:#fff">Niniejsza strona korzysta z plików cookie. <div style="cursor:pointer" onclick="bar.remove()">Tylko niezbędne</div> <div style="cursor:pointer">Zaakceptuj wszystkie</div></div><h1>Tour</h1><ul>${['11.30', '14.00'].map(time => `<li><label><input type=radio name=t value="${time}" style="position:absolute;opacity:0"><span style="cursor:pointer;border:1px solid;padding:9px" onmousedown="1">${time}</span></label>`).join('')}</ul><div id=out contenteditable style="border:1px solid">荷物は木曜日に届きます</div><h2>Pay</h2><input aria-label=Kwota><script>const stamp=sessionStorage.n=+(sessionStorage.n||0)+1</script>`,
  '/zoommap': `<title>zoommap</title><body style="margin:0;overflow:hidden"><canvas id=c style="display:block;width:100vw;height:calc(100vh + 2px);background:#cde" onwheel="z++" onclick="k++"></canvas><script>var z=0,k=0,h=0;c.onmousemove=()=>h++</script>`,
  '/mapabove': `<title>mapabove</title><body style="margin:0"><canvas id=c style="display:block;width:100vw;height:90vh;background:#cde" onclick="k++"></canvas><div style="height:900px"></div><button onclick="this.textContent='Saved'">Store</button><div style="height:300px"></div><script>var z=0,k=0;c.addEventListener('wheel',event=>{z++;event.preventDefault()},{passive:false})</script>`,
  '/headform': `<title>headform</title><h2>Other</h2><label>Age <input name=other></label><h2>Calculator</h2><label>Age <input name=age></label><label>City <input name=city></label><h2>Off</h2><label>Code <input name=code disabled value="K7"></label><button disabled onpointerenter="1" title="Fill in the city first">Go on</button><script>document.querySelector('button').onmouseover=()=>{}</script>`,
  '/stations': `<title>stations</title><h2>Flat</h2><p>Two rooms</p><div style="height:2500px"></div><div id=panel><div><h3>NEAREST STATIONS</h3><button aria-label="Note on nearest stations"><svg width=16 height=16></svg></button><span style="visibility:hidden" role=tooltip>Distances are straight line measurements from the centre of the postcode</span></div><ul id=list></ul></div><p id=none></p><div style="height:900px"></div><script>new IntersectionObserver(([seen])=>{if(seen.isIntersecting)setTimeout(()=>{list.innerHTML='<li><span>Clifton Down</span> <span>0.3 miles</span></li>'},400)}).observe(list)</script>`,
  '/bubbles': `<title>bubbles</title><body style="margin:0"><button style="position:absolute;left:300px;top:200px;width:60px;height:40px">Croatia</button><button style="position:absolute;left:380px;top:200px;width:60px;height:40px">Slovenia</button><div id=tip style="display:none;position:absolute;left:300px;top:190px;width:200px;height:60px;background:#ffc;z-index:5">16.6k</div><script>const [a,b]=document.querySelectorAll('button');a.onmouseenter=()=>tip.style.display='block';document.onmousemove=event=>{if(event.clientX<290||event.clientX>510||event.clientY<180||event.clientY>260)tip.style.display='none'};b.onclick=()=>b.textContent='chosen';b.onmouseenter=()=>b.title='seen'</script>`,
  '/filemenu': `<title>filemenu</title><button id=file>File</button><div id=menu hidden style="width:300px" oncontextmenu="return false"></div><p id=out></p><script>file.onclick=()=>{menu.hidden=false;menu.innerHTML='<div>New... Alt+Ctrl + N</div><div>Open... Ctrl + O</div><div>Open &amp; Place...</div><div>Save as PSD</div><div>Export Layers...</div>';const rows=[...menu.children];for(const row of rows)row.style.padding='6px';rows[1].addEventListener('click',()=>{const pick=document.createElement('input');pick.type='file';pick.onchange=()=>out.textContent='opened '+pick.files[0].name;pick.click()})}</script>`,
  '/clipless': `<title>clipless</title><body style="margin:0;overflow:hidden;height:100vh"><div style="overflow:hidden;height:0"><div style="position:absolute;inset:0;overflow:auto"><canvas width=300 height=600></canvas><div style="height:300px"></div><button onclick="this.textContent='opened'">Large photo</button><div style="height:900px"></div><p>The end</p></div></div>`,
  '/codemirror': `<title>codemirror</title><div class=CodeMirror role=textbox contenteditable=true style="width:400px;height:120px;font:14px monospace"></div><script>const box=document.querySelector('.CodeMirror');const show=text=>{box.innerHTML=text.split('\\n').map((line,index)=>'<div><div class="CodeMirror-gutter-wrapper" contenteditable=false><div class="CodeMirror-linenumber">'+(index+1)+'</div></div><pre class="CodeMirror-line">'+line+'</pre></div>').join('')};show('');box.addEventListener('paste',event=>{event.preventDefault();show(event.clipboardData.getData('text/plain'))});box.addEventListener('beforeinput',event=>{event.preventDefault();if(event.data)show(event.data)})</script>`,
  '/tooltipname': `<title>tooltipname</title><div class=bar><span>BPM</span> <input id=bpm title="Use up and down" value=110> <span>Instrument</span> <b id=what>Loading</b></div><script>setTimeout(()=>{bpm.title='BPM';what.textContent='Electric Piano'},900)</script>`,
  '/ends': `<title>ends</title><a href="/main">First tour 135</a> <a href="/fit">Second tour 170</a>`,
  '/apply': `<title>apply</title><button onclick="const tab=window.open('about:blank');setTimeout(()=>tab.location='/hopon',300)">Apply now</button>`,
  '/hopon': `<title>hopon</title><script>setTimeout(()=>location.replace('/landed'),900)</script>`,
  '/landed': `<title>landed</title><h1>Application form</h1>`,
  '/named': `<title>named</title><section role=region aria-label="Code editor panel" style="width:300px;height:80px">Motion Looks Sound</section><aside aria-label="Results list">First job</aside><button onclick="fetch('http://localhost:1/x',{method:'POST'}).catch(()=>{});this.textContent='started'">Start</button>`,
  '/aimed': `<title>aimed</title><body style="margin:0"><canvas id=c style="display:block;width:100vw;height:80vh;background:#cde"></canvas><script>c.onclick=event=>document.title='at '+Math.round(event.clientX)+' '+Math.round(event.clientY)</script>`,
  '/zoomer': `<title>zoomer</title><div class=box><div><button id=in onclick="document.title='in'">+</button><span id=level>Level 5</span></div><div><button id=out onclick="document.title='out'">-</button><span id=note>Scale 20 km</span></div><div><button onclick="document.title='home'">Home</button></div></div><button onclick="level.textContent='Level 6';note.textContent='Scale 10 km'">Refresh</button>`,
  '/stuck': `<title>stuck</title><p>words</p><script>setTimeout(()=>{const end=Date.now()+20000;while(Date.now()<end);},50)</script>`,
  '/blank': '<title>blank</title>',
  '/later': `<title>later</title><button onclick="done.textContent='Merging';setTimeout(()=>{const a=document.createElement('a');a.href='/note.txt';a.download='later.txt';a.click();done.textContent='Ready'},700)">Merge</button><p id=done></p>`,
  '/note.txt': 'a note',
  '/files': `<title>files</title><button id=pick>Open From Computer</button><div id=zone style="width:300px;height:120px;border:1px dashed" onclick="1">Drop files here</div><p id=said></p><script>pick.onclick=async()=>{const [h]=await showOpenFilePicker();said.textContent='picked '+(await h.getFile()).size};zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();said.textContent='dropped '+e.dataTransfer.files[0].size}</script>`,
  '/people': `<title>people</title><label>Guests <select id=s>${Array.from({ length: 30 }, (_, i) => `<option ${i > 5 ? 'disabled' : ''}>${i > 5 ? '×' : '○'} ${i + 1}名`).join('')}</select></label>`,
  '/late': `<title>late</title><form><label>Power <input id=p></label><div id=more></div></form><script>p.onchange=()=>setTimeout(()=>{more.innerHTML='<label>Department <input id=d></label>'},120)</script>`,
};
const paper = () => {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [4 0 R] /DA (/F 40 Tf 0 g) /DR << /Font << /F 5 0 R >> >> >> >>',
    '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Annots [4 0 R] >>',
    '<< /Type /Annot /Subtype /Widget /FT /Tx /T (owner) /Rect [0 200 600 400] /DA (/F 40 Tf 0 g) /P 3 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] >>',
  ];
  let body = '%PDF-1.7\n';
  const at = objects.map((object, index) => {
    const start = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return start;
  });
  const table = body.length;
  return `${body}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(start => String(start).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`;
};
const server = http.createServer((q, a) => {
  if (q.url === '/form.pdf') return a.setHeader('content-type', 'application/pdf').end(paper());
  if (q.url === '/note.txt') return a.setHeader('content-type', 'text/plain').end(PAGES[q.url]);
  a.setHeader('content-type', 'text/html; charset=utf-8'); a.end('<!doctype html>' + PAGES[q.url.split('?')[0]]); });
await new Promise(done => server.listen(0, done));
const folder = fs.mkdtempSync(os.tmpdir() + '/daytest-');
fs.mkdirSync(folder + '/files');
if (await fetch(`http://127.0.0.1:${9600 + +(process.env.INDEX || 64)}/json/version`).then(() => true, () => false)) throw new Error('another browser holds this port: stop it or set INDEX');
const browser = await launch(+(process.env.INDEX || 64), { downloads: folder + '/files' });
process.once('SIGTERM', () => browser.close().then(() => process.exit(1)));
const client = (path, env) => {
  const child = spawn(process.execPath, [path], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, ...env } });
  const waiting = new Map();
  let last = 0;
  createInterface({ input: child.stdout }).on('line', line => {
    const answer = JSON.parse(line);
    waiting.get(answer.id)?.(answer);
  });
  const call = (name, args) => new Promise(done => {
    waiting.set(++last, ({ result, error }) => {
      const parts = result?.content || [{ type: 'text', text: JSON.stringify(error) }];
      done({ s: parts.map(part => part.text || '<image>').join('\n'), images: parts.filter(part => part.data).map(part => part.data) });
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: last, method: 'tools/call', params: { name, arguments: args } }) + '\n');
  });
  return { call, end: () => child.stdin.end() };
};
const agent = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0' });
let bad = 0;
const { size } = fs.statSync(import.meta.filename);
const check = (name, holds, reply) => { if (!holds) bad++; console.log(holds ? 'ok ' : 'BAD', name, holds ? '' : '\n' + reply); };
const open = path => agent.call('open', { dev: false, url: `http://127.0.0.1:${server.address().port}` + path }).then(reply => reply.s);
const act = (...steps) => agent.call('act', { steps }).then(reply => reply.s);
let said;
await open('/moving');
said = await act({ do: 'click', on: { text: 'Phone 17' } });
check('a link that moves away is clicked once', said.includes('clicked 1'), said);
await open('/main');
said = await act({ do: 'read', on: 'main' });
check('read main falls back to the page', said.includes('Weight 177'), said);
await open('/fit');
said = await act({ do: 'type', on: { text: 'suchen' }, text: 'camera' }, { do: 'check', on: { text: 'Italian' } }, { do: 'js', code: 'document.querySelector("[role=combobox]").value + it.checked' });
check('steps choose a control that fits', said.includes('cameratrue'), said);
said = await open('/facets');
check('one line per checkbox, count apart', said.includes('checkbox "2 121"') && (said.match(/checkbox/g) || []).length === 3, said);
said = await act({ do: 'check', on: { text: '2', role: 'checkbox' } }, { do: 'check', on: { text: '3', role: 'checkbox' } }, { do: 'js', code: 'r2.checked + "," + r3.checked' });
check('ids survive changing counts', said.includes('true,true'), said);
said = await open('/frozen');
check('pointer-events off is no dialog', !said.includes('dialog or menu is open'), said);
said = await open('/wall');
check('open declines the cookie wall', said.includes('247 flats') && !said.includes('Akzeptieren'), said);
await open('/slots');
said = await act({ do: 'read', on: 'main' });
check('slotted text is read', said.includes('Departs 08:05') && said.includes('Arrives 10:48'), said);
await open('/section');
said = await act({ do: 'read', as: 'part', on: { text: 'Filters', role: 'heading' } }, { do: 'click', on: { text: 'Save', role: 'button' }, maybe: true });
check('a heading reads as its section', said.includes('Year [2015]') && !said.includes('- part: one'), said);
check('an optional loose match is skipped', said.includes('Plan finished'), said);
said = await act({ do: 'wait', secs: 1, see: { see: { text: 'never there' } } });
check('see inside see is not always true', said.includes('Stopped'), said);
said = await open('/erforderlich');
check('open declines with "Nur Erforderliches"', said.includes('12 Termine') && !said.includes('Einverstanden'), said);
said = await open('/badge');
check('an invisible bot check is not announced', said.includes('Kettles') && !said.includes('still checking'), said);
await open('/cover');
said = await act({ do: 'click', on: { text: 'Export' } }, { do: 'click', on: { text: 'JPG' } });
check('a covered match gives way to one that appears later', said.includes('right'), said);
await open('/save');
said = await act({ do: 'js', code: "const link = document.createElement('a'); link.href = '/note.txt'; link.download = 'script.txt'; link.click(); 1" });
said += await act({ do: 'save', on: { text: 'Plain text' }, as: 'mine.txt' }, { do: 'save', on: { text: 'Red square', role: 'img' }, as: 'red.svg' });
await open('/save');
said += await act({ do: 'save', on: { text: 'Blob' }, as: 'blob.txt' });
const kept = fs.readdirSync(folder + '/files');
check('links, pictures and blobs are saved, and a script download is reported', ['mine.txt', 'red.svg', 'blob.txt', 'script.txt'].every(name => kept.includes(name) && said.includes(name)), kept + '\n' + said);
await open('/dash');
said = await act({ do: 'check', on: { text: '42-44 dB' } }, { do: 'wait', see: "Don't panic" }, { do: 'scroll', on: 'main', pages: 1 }, { do: 'js', code: 'c.checked + "," + (scrollY > 100)' });
check('dashes and quotes match however they are typed, scroll takes main', said.includes('true,true'), said);
await open('/sheet');
said = await act({ do: 'scroll', on: { text: 'Photos', role: 'dialog' }, pages: 1 }, { do: 'js', code: 'inner.scrollTop > 100' });
check('scrolling a dialog scrolls the part inside it that can', said.includes('script: true'), said);
await open('/hop');
const hops = [];
for (let hop = 0; hop < 6; hop++) hops.push(await act({ do: 'click', on: { text: 'Other shop' } }, { do: 'read', on: 'main' }));
check('a page on another site keeps its helpers', hops.every(each => each.includes('Shop') && !each.includes('not defined')), hops.join('\n'));
said = await open('/pickonly');
check('a dropdown without a search field is listed', /combobox "Region"/.test(said) && /combobox "Fuel"/.test(said), said);
said = await act({ do: 'select', on: { text: 'Region' }, text: 'Beograd' }, { do: 'select', on: { text: 'Fuel' }, text: 'South' }, { do: 'js', code: "document.querySelector('#phRegion').textContent + '/' + document.querySelector('#phFuel').textContent" });
check('a dropdown without a search field takes a choice', said.includes('Beograd/South'), said);
said = await open('/palette');
const entry = /\[(e\d+)\] option "Edit diagram"/.exec(said)?.[1];
said = await act({ do: 'click', on: { text: 'Filter' } }, { do: 'click', on: entry });
check('a mark added to a name does not make its id stale', said.includes('ran Edit diagram'), said);
check('bot sensor requests are left out of the notes', !said.includes('xK1'), said);
said = await open('/rooms');
check('a cookie bar that names its cookies is declined', !said.includes('Accept analytics'), said);
said = await act({ do: 'select', on: { role: 'combobox', near: 'Family room' }, text: '1' }, { do: 'form', answers: [{ q: 'background', a: 'White' }] }, { do: 'js', code: "[...document.querySelectorAll('tr')].map(row => row.dataset.taken || '-').join('') + White.checked" });
check('a native list is found by role and place, and a question by its legend', said.includes('-1true'), said);
await open('/districts');
said = await act({ do: 'select', on: { text: 'District', role: 'combobox' }, text: ['Beograd (uži)', 'Beograd (širi)'] }, { do: 'select', on: { text: 'Department' }, text: 'Rhône' }, { do: 'js', code: "shown.textContent + '/' + dep.value + '/' + opens.textContent" });
check('two choices in a list that stays open, and a name behind a number', said.includes('Beograd (uži) + Beograd (širi)/69/1'), said);
said = await act({ do: 'wait', see: 'nothing like this|Homes', secs: 1 });
check('see takes alternatives', said.includes('Plan finished') && !said.includes('did not see'), said);
said = await open('/oldpick');
check('a dropdown without any ARIA is listed', said.split('combobox').length === 3, said);
said = await act({ do: 'select', on: { role: 'combobox', which: 1 }, text: 'F' }, { do: 'select', on: { role: 'combobox', which: 2 }, text: 'minor' }, { do: 'js', code: "[...document.querySelectorAll('.v')].map(each => each.textContent).join('')" });
check('a dropdown without any ARIA takes a choice, also one listed twice', said.includes('Fminor'), said);
await open('/long');
const reply = await act({ do: 'read', on: 'h1', maybe: true, as: 'short' }, ...['a', 'b', 'c'].map(as => ({ do: 'read', on: 'main', max: 30000, as })), { do: 'js', code: "'kept whole'" });
check('a reply stays within what the reader can take', reply.length > 38000 && reply.length < 48000 && reply.includes('cut here: the whole reply') && reply.includes('kept whole'), reply.length + reply.slice(-600));
await open('/skip');
await act({ do: 'js', code: 's.focus()' });
said = await act({ do: 'form', answers: [{ q: 'buying it yourself', a: 'Yes' }] }, { do: 'js', code: "document.querySelector('[value=yes]').checked + ' ticked'" });
check('a choice whose click the page moved away is taken all the same', said.includes('true ticked'), said);
said = await act({ do: 'click', on: { text: 'Idle' }, maybe: true }, { do: 'read', on: 'main' }, { do: 'click', on: { text: 'Send|Continue', role: 'button' } });
check('an optional click without effect does not stop, nested mains read as one, on takes alternatives', said.includes('whole page') && said.includes('sent yes'), said);
const site = `http://127.0.0.1:${server.address().port}`;
const slow = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0', CBB_TABS_LIMIT: '4000' });
await slow.call('open', { url: site + '/long' });
const since = Date.now();
said = (await slow.call('act', { steps: [{ do: 'tabs', urls: [...Array(9)].map((_, index) => site + (index === 1 ? '/main' : '/stuck?' + index)), then: [{ do: 'wait', secs: 1 }, { do: 'read', on: 'main', maybe: true }] }] })).s;
check('tabs that hang are given up and the rest named', Date.now() - since < 25000 && said.includes('hung while open with the others') && said.includes('not opened') && said.includes('Battery'), Date.now() - since + said);
slow.end();
await open('/todo');
said = await act({ do: 'click', on: { text: 'laundry', in: 'main' }, double: true }, { do: 'press', key: 'Control+a' }, { do: 'type', text: 'ironing', enter: true }, { do: 'js', code: "list.innerText.trim() + list.querySelector('[type=checkbox]').checked" });
check('a double click reaches the words beside a tick box, and typing replaces what is selected', said.includes('ironingfalse'), said);
await open('/maths');
said = await act({ do: 'click', on: { text: 'old' } }, { do: 'press', key: 'Control+a' }, { do: 'type', text: 'y=x^2-4x' }, { do: 'js', code: 'shown.textContent' });
check('typing into a drawn field that passes its text on', said.includes('script: y=x^2-4x'), said);
await open('/ranks');
said = await act({ do: 'read', on: { role: 'row', text: 'Alienist' } }, { do: 'click', on: { text: 'More' } }, { do: 'read', on: { role: 'row', text: 'Alienist' }, as: 'again' });
check('a table row is still itself after more text appears in it', said.includes('again: 2') && said.includes('1 votes'), said);
await open('/shifty');
said = await act({ do: 'select', on: { text: 'Country' }, text: 'Croatia' }, { do: 'js', code: 'said.textContent' });
check('an option redrawn while it is being clicked is found again', said.includes('script: took Croatia'), said);
await open('/plane');
said = await act({ do: 'click', on: { text: 'Plane' }, at: [0.2, 0.2] }, { do: 'click', on: { text: 'Plane' }, at: [0.7, 0.6] }, { do: 'js', code: "'drawn ' + said.textContent" });
check('two single clicks on a drawing do not make a double click', said.includes('drawn 0'), said);
said = await open('/chart');
check('a chart with a role is a drawing, and only essential cookies are taken', said.includes('canvas 400x200 "A chart of the rate"') && said.includes('Samo bitno'), said);
said = await act({ do: 'read', on: 'main', as: 'all' }, { do: 'click', on: { text: 'Shops' } }, { do: 'read', on: { role: 'dialog', text: 'Pick your shop' }, as: 'panel' });
check('main is the page where there is no main, a panel without a role is a dialog', said.includes('all: Rates') && /panel: Pick your shop/.test(said) && said.includes('Arena'), said);
await open('/keep');
said = await act({ do: 'click', on: { text: 'Save as' } }, { do: 'wait', secs: 1 }, { do: 'click', on: { text: 'Stream out' } }, { do: 'wait', secs: 1 });
const saved = name => { try { return fs.readFileSync(folder + '/files/' + name, 'utf8'); } catch { return ''; } };
check('a file saved through the save window lands in the downloads', said.includes('kept.txt') && saved('kept.txt') === 'kept words' && said.includes('Saved'), said);
check('a file streamed through the save window lands there too', saved('piped.txt') === 'piped words', said);
await open('/plane');
said = await act({ do: 'hover', on: { text: 'Plane' }, at: [916, -109] });
check('a place outside the target is refused', said.includes('is outside'), said);
said = await open('/twomonths');
check('a decline-all-except cookie button is taken', said.includes('osim neophodnih') && said.includes('closed on the way'), said);
said = await act({ do: 'type', on: { text: 'Departure' }, text: '16 January 2027' }, { do: 'js', code: "'first ' + d.value" }, { do: 'type', on: { text: 'Departure' }, text: '3 April 2027' }, { do: 'js', code: "'then ' + d.value" });
check('a calendar that shows two months at once', said.includes('first 16 Jan 2027') && said.includes('then 3 Apr 2027'), said);
await open('/monaco');
said = await act({ do: 'type', on: { role: 'code editor' }, text: '{"a": 1}' }, { do: 'js', code: "'holds ' + value" });
check('a code editor whose paste handlers hang gets a plain paste', said.includes('holds {"a": 1}'), said);
await open('/places');
said = await act({ do: 'select', on: { text: 'From' }, text: 'Zagreb' }, { do: 'js', code: "'from ' + f.value + '.'" });
check('the option headed by exactly the wanted name wins', said.includes('from Zagreb.'), said);
said = await open('/board');
check('an SVG drawing board is a drawing', /drawing 5\d\dx3\d\d/.test(said), said);
said = await act({ do: 'drag', on: { role: 'canvas' }, from: [0.2, 0.2], by: [120, 60] }, { do: 'js', code: 'said.textContent' });
check('and can be drawn on', /drew 1[12]\d/.test(said), said);
said = await open('/tour');
check('a cookie bar whose buttons are plain boxes is declined', said.includes('Tylko niezbędne') && said.includes('closed on the way'), said);
const kwota = /\[(e\d+)\] textbox "Kwota"/.exec(said)?.[1];
said = await act({ do: 'click', on: { text: '11.30' } }, { do: 'wait', see: { text: '木曜', in: { role: 'textbox', which: 'first' } }, secs: 1 }, { do: 'js', code: "document.querySelector(':checked').value + ' taken'" });
check('a time and its label are one choice, words inside a field are seen', said.includes('11.30 taken') && said.includes('Plan finished'), said);
said = await act({ do: 'js', code: "setTimeout(() => location.reload(), 30)" }, { do: 'wait', secs: 1 }, { do: 'type', on: kwota, text: '9000' }, { do: 'js', code: "'sum ' + document.querySelector('[aria-label=Kwota]').value + ' ' + stamp" });
check('an id still works after the page reloaded itself', said.includes('sum 9000 2'), said);
const cold = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0' });
said = (await cold.call('act', { steps: [{ do: 'goto', url: `http://127.0.0.1:${server.address().port}/main` }, { do: 'read', on: 'main' }] })).s;
check('a plan that begins with goto needs no page first', said.includes('Battery'), said);
cold.end();
await open('/blank');
const bare = await agent.call('look', { text: true, see: true });
check('a blank page is said to be blank, with its picture', bare.s.includes('shows no text') && bare.images?.length === 1, bare.s);
await open('/later');
said = await act({ do: 'click', on: { text: 'Merge' } }, { do: 'wait', see: 'Ready' }, { do: 'wait', secs: 1 });
check('a download that starts by itself is reported once', said.split('later.txt').length === 2, said);
fs.writeFileSync(folder + '/own.pdf', paper());
said = await agent.call('open', { url: 'file://' + folder + '/own.pdf' }).then(reply => reply.s);
check('a file on disk is opened when its address is written out', /own\.pdf/.test(said) && !/cannot be opened|not found|ERR_/i.test(said) && said.length > 150, said);
said = await agent.call('open', { url: 'chrome://downloads/' }).then(reply => reply.s);
check('a browser page is refused with a reason', said.includes("browser's own pages"), said);
process.env.CBB_SOCK = browser.sock;
const link = (await import(CODE + '/link.mjs')).connect();
const { id: grabbed } = await link.call('createTab', { url: `http://127.0.0.1:${server.address().port}/main`, active: false });
const shots = await Promise.all([1, 2, 3, 4].map(() => link.call('grabFrame', { tabId: grabbed }, 8000)));
check('screenshots asked for at once all arrive', shots.every(shot => shot.data?.length > 1000), JSON.stringify(shots.map(shot => shot.data?.length)));
await link.call('closeAgentTab', { tabId: grabbed });
await open('/files');
said = await act({ do: 'upload', on: { text: 'Open From Computer' }, files: [import.meta.filename] }, { do: 'wait', see: 'picked' });
check('upload through the file picker API', said.includes('picked ' + size), said);
said = await act({ do: 'upload', on: { text: 'Drop files here' }, files: [import.meta.filename] }, { do: 'wait', see: 'dropped' });
check('upload by dropping', said.includes('dropped ' + size), said);
await open('/people');
said = await act({ do: 'select', on: { text: 'Guests' }, text: '4名' }, { do: 'js', code: 's.value' });
check('a number picks its own option', said.includes('○ 4名'), said);
await open('/late');
said = await act({ do: 'form', answers: [{ q: 'Power', a: '6' }, { q: 'Department', a: '69' }] }, { do: 'js', code: 'd.value' });
check('form finds a question that appears on leaving a field', said.includes('Department = 69'), said);
said = await open('/form.pdf#toolbar=0&navpanes=0&view=Fit');
check('a PDF form is announced', said.includes('It is a form to fill in'), said);
said = await act({ do: 'read', on: 'main', max: 3000 });
check('read gives the text of a PDF', !said.includes('(empty)') && said.includes('It is a form to fill in'), said);
const weigh = async (...steps) => {
  const reply = await agent.call('act', { steps });
  said = reply.s;
  return reply.images?.[0]?.length || 0;
};
const empty = await weigh({ do: 'click', at: [720, 150] });
const typed = await weigh({ do: 'type', at: [720, 150], text: 'Mila Kovac' });
const longer = await weigh({ do: 'type', text: ' of Zagreb' });
const cleared = await weigh({ do: 'type', at: [720, 150], text: '' });
check('a PDF form takes text by position and replaces it', empty && typed > empty + 2000 && longer > typed + 2000 && cleared < empty + 1000, [empty, typed, longer, cleared].join(' ') + said);
const turned = await weigh({ do: 'scroll', pages: 1 });
check('a PDF scrolls', turned && turned !== cleared, turned + said);
said = await act({ do: 'click', on: { text: 'Send' } });
check('a PDF step without a position says what it needs', said.includes('use click and type with at'), said);
await open('/zoommap');
said = await act({ do: 'click', on: { role: 'canvas' }, at: [300, 200] }, { do: 'hover', on: { role: 'canvas' }, at: [500, 300] }, { do: 'js', code: '"zoomed " + z + " clicked " + k + " moved " + (h > 0)' });
check('a map a little taller than the window is clicked without turning the wheel over it', said.includes('zoomed 0 clicked 1 moved true'), said);
await open('/mapabove');
said = await act({ do: 'click', on: { role: 'canvas' }, at: [300, 200] }, { do: 'click', on: { text: 'Store' } }, { do: 'js', code: '"zoomed " + z + " clicked " + k + document.querySelector("button").textContent' });
check('the page is not scrolled with the wheel while the mouse is over a map', said.includes('zoomed 0 clicked 1Saved'), said);
said = await open('/headform');
said = await act({ do: 'form', in: 'Calculator', answers: [{ q: 'Age', a: '41' }] }, { do: 'form', in: { role: 'heading', text: 'Calculator' }, answers: [{ q: 'City', a: 'Split' }] }, { do: 'hover', on: { role: 'button', text: 'Go on' } }, { do: 'read', on: { role: 'textbox', text: 'Code' } }, { do: 'js', code: '[...document.querySelectorAll("input")].map(each => each.value).join("/")' });
check('a form step inside a heading fills its section, a disabled control can be hovered and read', said.includes('/41/Split/K7'), said);
await open('/stations');
said = await act({ do: 'read', on: { text: 'NEAREST STATIONS' } }, { do: 'read', on: { text: 'Note on nearest', role: 'button' }, as: 'note' });
check('a section that fills when it comes into view is read, past a hidden hint', said.includes('0.3 miles') && said.includes('note: Note on nearest stations'), said);
await open('/bubbles');
said = await act({ do: 'hover', on: { text: 'Croatia', role: 'button' } }, { do: 'hover', on: { text: 'Slovenia', role: 'button' } }, { do: 'hover', on: { text: 'Croatia', role: 'button' } }, { do: 'click', on: { text: 'Slovenia', role: 'button' } }, { do: 'read' });
check('a tooltip left by the mouse does not block the next control', said.includes('chosen') && !said.includes('Stopped'), said);
await open('/filemenu');
fs.writeFileSync(folder + '/poster.txt', 'x');
said = await act({ do: 'click', on: { text: 'File', role: 'button' } }, { do: 'upload', on: { text: 'Open...', which: 'first' }, files: [folder + '/poster.txt'] }, { do: 'js', code: 'out.textContent' });
check('an entry of a menu is meant, not the whole menu that contains its words', said.includes('opened poster.txt'), said);
await open('/clipless');
said = await act({ do: 'scroll', pages: 0.5 }, { do: 'js', code: '"at " + (document.querySelector("div > div").scrollTop > 100)' }, { do: 'scroll', to: 'top' }, { do: 'click', on: { text: 'Large photo', role: 'button' } }, { do: 'read' });
check('a page that scrolls in an inner area is scrolled, and what lies in it is not taken as hidden', said.includes('at true') && said.includes('opened'), said);
said = await open('/codemirror');
said = await act({ do: 'type', on: { role: 'textbox' }, text: 'CREATE TABLE a (x INT);\nSELECT 1;' });
check('line numbers of an editor are not part of its text', !said.includes('Stopped') && said.includes('SELECT 1'), said);
said = await open('/tooltipname');
await new Promise(done => setTimeout(done, 1200));
said = await act({ do: 'type', on: /\[(e\d+)\] textbox/.exec(said)[1], text: '120', enter: true }, { do: 'js', code: 'bpm.value' });
check('a field whose hint and toolbar change is still the same field', said.includes('script: 120'), said);
said = await open('/ends');
const [one, two] = [...said.matchAll(/\[(e\d+)\] link/g)].map(match => match[1]);
said = await act({ do: 'tabs', urls: [one, two], then: [{ do: 'js', code: 'document.title' }] }, { do: 'read', on: one, links: true });
check('tabs takes links by their ids, and a link is read with its address', said.includes('/main') && said.includes('/fit') && /First tour 135/.test(said) && !said.includes('failed'), said);
await open('/apply');
said = await act({ do: 'click', on: { text: 'Apply now' } }, { do: 'wait', secs: 2 }, { do: 'read', on: 'main' });
check('a new tab that goes on by itself is not taken for the user', said.includes('Application form') && !said.includes('the user took'), said);
await open('/named');
said = await act({ do: 'read', on: { role: 'region', text: 'Code editor panel' } }, { do: 'read', on: { role: 'complementary', text: 'Results list' } });
check('a part of the page is found by its label', said.includes('Motion Looks') && said.includes('First job'), said);
said = await open('/zoomer');
const minus = said.match(/\[(e\d+)\] button "-"/)?.[1];
said = await act({ do: 'click', on: { text: 'Refresh' } }, { do: 'click', on: minus || 'none' }, { do: 'js', code: 'document.title' });
check('a button keeps its id when the words beside it change', !!minus && said.includes('out') && !said.includes('belongs to'), minus + ' ' + said);
await open('/aimed');
const shot = await agent.call('look', { see: true });
const side = Buffer.from(shot.image || shot.images?.[0] || '', 'base64');
let [wide, spotAt] = [0, 2];
while (spotAt < side.length) {
  if (side[spotAt + 1] >= 0xc0 && side[spotAt + 1] <= 0xc2) { wide = side.readUInt16BE(spotAt + 7); break; }
  spotAt += 2 + side.readUInt16BE(spotAt + 2);
}
said = await act({ do: 'click', on: { role: 'canvas' }, at: [400, 200] }, { do: 'js', code: '[document.title, innerWidth, devicePixelRatio].join(" | ")' });
check('the picture has the same pixels as the page', said.includes(`at 400 200 | ${wide} |`), said + ' picture ' + wide);
agent.end();
await browser.close();
fs.rmSync(folder, { recursive: true });
server.close();
console.log(bad ? bad + ' bad' : 'all fine');
process.exit(bad ? 1 : 0);
