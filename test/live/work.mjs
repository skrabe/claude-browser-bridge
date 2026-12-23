import http from 'node:http';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { SERVER } from './where.mjs';
const base = `http://127.0.0.1:${process.env.PORT || 8977}`;
const pages = {
  '/': `<title>Work</title><h1>Work</h1><style>.dd{position:absolute;background:#fff;border:1px solid;cursor:pointer;width:200px}.dd div div{height:28px}.drawer{position:fixed;top:0;right:0;width:300px;height:100%;background:#eee;transform:translateX(320px);transition:transform .9s}.drawer.in{transform:none}</style>
<div class=field><span id=tag></span><input id=kind placeholder=Kind autocomplete=off></div><div id=dd class=dd hidden><div>${['Customer', 'Investor', 'Partner', 'Reseller'].map(name => `<div>${name}</div>`).join('')}</div></div>
<div><b id=late></b><div><input id=city placeholder=City role=combobox></div></div><div id=cities hidden>${['Split', 'Zadar'].map(name => `<div role=option>${name}</div>`).join('')}</div>
<button id=run onclick="said.textContent='restarted'">Restart and run all cells</button><button onclick="menu.hidden=false">Run</button><div id=menu role=menu hidden><div role=menuitemcheckbox tabindex=0 onclick="said.textContent='ran'">Run all cells</div></div>
<button onclick="said.textContent='signed in'">Sign in</button><button onclick="drawer.classList.add('in')">Open drawer</button><div id=drawer class=drawer><button onclick="said.textContent='saved'">Download file</button></div>
<div id=box draggable=false style="width:120px;height:30px;cursor:grab">Fixed card</div><p id=said></p>
<script>kind.onfocus=()=>dd.hidden=false;dd.onmousedown=e=>{e.preventDefault();tag.textContent=e.target.textContent;dd.hidden=true};city.onfocus=()=>cities.hidden=false;cities.onclick=e=>{cities.hidden=true;city.value='';setTimeout(()=>late.textContent=e.target.textContent,600)}</script>`,
  '/outer': `<title>Outer</title><iframe src="http://localhost:${process.env.PORT || 8977}/inner" style="width:900px;height:600px"></iframe>`,
  '/inner': `<div id=wait>Loading sheet...</div><div id=app hidden><h2>Invoices</h2><button onclick="document.title='x'"><i class="icon-bold"></i></button><iframe srcdoc="<canvas id=c width=400 height=200 style='background:#ddd'></canvas><textarea id=t style='position:absolute;left:-500px'></textarea><p id=o></p><script>c.onmousedown=e=>{e.preventDefault();t.focus();o.textContent='cell'};t.onpaste=e=>{e.preventDefault();o.textContent=e.clipboardData.getData('text/plain').split('\\n').length+' rows'}</script>" style="width:500px;height:300px"></iframe></div><script>setTimeout(()=>{document.getElementById('wait').remove();app.hidden=false},1800)</script>`,
};
pages['/two'] = `<title>Two</title><style>body{margin:0}.gap{height:900px}.card{position:relative;width:260px;height:60px;border:1px solid}.veil{position:absolute;inset:0}</style>
<div role=progressbar aria-label="Loading..." aria-hidden=true style="position:fixed;inset:0;pointer-events:none"></div><div style="position:absolute;top:-300px">Loading orders...</div>
<table><tr><td><a href="#row">Processing</a></td></tr></table><button role=tab aria-selected=true onclick="said.textContent='tab'">Processing 147</button>
<aside aria-label="Details panel"><p>Match 1</p></aside>
<ul><li class=card draggable=true onclick="said.textContent='card'"><h3><a href="#card">book stand</a></h3><span class=veil></span></li></ul>
<div id=tree style="cursor:pointer" onclick="said.textContent='tree '+event.target.textContent"><span>Places</span> <span>Images</span> <span>Videos</span> <span>Images and more folders</span></div>
<div role=textbox contenteditable=true onbeforeinput="event.preventDefault()" aria-readonly=true aria-label="Result">fixed</div>
<button onclick="setTimeout(()=>{const a=document.createElement('a');a.href='data:text/plain,hello';a.download='late.txt';a.click()},1200)">Export file</button>
<svg id=svg width=700 height=400 style="background:#eee"><rect width=700 height=400 fill=none pointer-events=all></rect><g><rect x=20 y=20 width=60 height=40 fill=#99f></rect></g><g><circle cx=200 cy=90 r=20></circle></g></svg>
<div draggable=true style="width:600px;cursor:grab" id=quarter><span style="cursor:pointer" ondblclick="said.textContent='picked quarter'">Last 4 quarters</span></div><p id=said></p><div class=gap></div><input id=price type=number step=0.5 aria-label=Price value=10 style="display:block;margin:300px;width:900px;height:200px"><div class=gap></div><button onclick="said.textContent='price '+price.value;document.title='price '+price.value">Save price</button>
<script>addEventListener('wheel',()=>{},{passive:true});svg.onclick=e=>said.textContent='svg '+Math.round(e.offsetX)+','+Math.round(e.offsetY);svg.onmousedown=e=>e.preventDefault()</script>`;
pages['/three'] = `<title>Three</title><style>.back{position:fixed;inset:0;background:#0008}.box{position:fixed;left:300px;top:80px;width:600px;height:500px;background:#fff}#drop{position:absolute;left:320px;top:190px;width:300px;background:#fff;border:1px solid;z-index:9}</style><p>Behind</p><div class=back></div><div class=box role=dialog aria-modal=true><h2>New entry</h2><div style="height:20px"></div><input role=combobox aria-label=Project aria-expanded=false aria-controls=drop onclick="drop.hidden=false;this.setAttribute('aria-expanded',true)"><p id=said></p></div><div id=drop role=listbox hidden><div role=option onclick="said.textContent='took '+this.textContent;drop.hidden=true">Dolorem</div><div role=option>Ipsam</div></div>`;
const cover = body => `<title>Four</title><body style="margin:0"><x-app></x-app><script>const root=document.querySelector('x-app').attachShadow({mode:'open'});root.innerHTML='<iframe style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>';root.firstChild.srcdoc=${JSON.stringify(body)}</script>`;
pages['/four'] = cover('<button onclick="setTimeout(()=>this.textContent=\'Pressed\',400)">Ellipse</button>');
pages['/five'] = `<title>Five</title><iframe src="http://localhost:${process.env.PORT || 8977}/login" style="width:900px;height:500px"></iframe>`;
pages['/login'] = '<button onclick="fetch(\'/slow\',{method:\'POST\'}).then(()=>{document.body.innerHTML=\'<h2>Catalog</h2>\'})">Log in</button>';
pages['/six'] = `<title>Six</title><style>body{margin:0}#tray{position:sticky;top:0;background:#fff;height:50px}td{width:200px;height:150px;border:1px solid;vertical-align:top;cursor:pointer}.far{height:1500px}</style><div id=tray><span class=e id=one style="display:inline-block;background:#cde;cursor:grab;padding:8px">My Event 1</span></div><table>${[1, 2, 3, 4, 5, 6].map(week => `<tr>${[1, 2, 3].map(day => `<td tabindex=0>December ${week * 3 + day}, 2026</td>`).join('')}</tr>`).join('')}</table><p id=said></p><div class=far></div><div id=bin style="width:300px;height:80px;background:#fcc" tabindex=0>Archive 2026</div>
<script>let held=null;addEventListener('mousedown',e=>{held=e.target.closest('.e');if(held)e.preventDefault()});addEventListener('mouseup',e=>{const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('td,#bin');if(held&&to){to.append(held.cloneNode(true));to.lastChild.removeAttribute('id');said.textContent='dropped on '+to.firstChild.data;document.title=said.textContent}held=null})</script>`;
pages['/seven'] = `<title>Seven</title><style>body{margin:0;font:16px sans-serif}td{width:120px;height:30px;border:1px solid}</style>
<ul role=menubar style="display:flex;list-style:none;padding:0"><li role=menuitem tabindex=0 id=file style="width:80px" onclick="sub.hidden=!sub.hidden">File<ul role=menu id=sub hidden style="position:absolute;background:#eee;padding:8px;list-style:none"><li role=menuitem tabindex=0 onclick="document.title='menu Open'">Open file</li><li role=menuitem tabindex=0 onclick="document.title='menu Download'">Download copy</li></ul></li><li role=menuitem tabindex=0 style="width:80px">Edit</li></ul>
<table><tr><td>Processing</td><td>Order 12</td></tr></table>
<p>Quantity <span id=pair><input id=shown aria-label=Quantity value="1"><input id=real type=number value=1 hidden></span></p>
<p><label>Status <select disabled aria-label=State><option>Draft</select></label></p>
<div id=pad contenteditable=true aria-label="Pad" role=textbox style="border:1px solid;padding:6px"><div>Weekly</div><div>Second line</div></div>
<table role=grid aria-label=Cells><tr role=row><td role=gridcell tabindex=-1>Ito</td><td role=gridcell tabindex=-1>Tanaka</td></tr></table>
<div id=list></div><button onclick="fill()">Refill</button>
<x-field id=shut role=input tabindex=0 style="display:block;width:200px;height:30px"></x-field>
<script>
shown.onfocus=()=>{shown.hidden=true;real.hidden=false;real.focus()};
real.onblur=()=>{shown.value=real.value;real.hidden=true;shown.hidden=false;document.title='quantity '+real.value};
document.querySelectorAll('[role=gridcell]').forEach(cell=>{cell.onmousedown=event=>{event.preventDefault();cell.focus()};cell.onkeydown=event=>{if(event.target!==cell||event.key.length>1)return;const box=document.createElement('input');box.style.width='90px';cell.textContent='';cell.append(box);box.focus();box.onkeydown=inner=>{if(inner.key!=='Enter')return;const text=box.value;box.remove();cell.textContent=text;cell.focus();inner.stopPropagation()}}});
const fill=()=>{list.innerHTML=['Austin','Lisbon'].map(city=>'<div><label style="cursor:pointer"><input type=checkbox aria-label=Unchecked> <i class="fake checkbox" style="display:inline-block;width:14px;height:14px"></i> '+city+'</label></div>').join('')};fill();
const root=shut.attachShadow({mode:'closed'});root.innerHTML='<input aria-label="Fill colour" value="red" style="width:180px">';root.querySelector('input').onchange=event=>{document.title='colour '+event.target.value};
</script>`;
pages['/eight'] = `<title>Eight</title><iframe src=/seven style="width:900px;height:700px"></iframe>`;
pages['/nine'] = `<title>Nine</title><style>body{font:16px sans-serif}td{border:1px solid;padding:4px}</style>
<table><tbody id=lines></tbody></table><div class=field><label>Due date <input type=date id=due></label></div><div class=field><label>Discount <input id=off></label> <button onclick="this.nextElementSibling.textContent='Percent'">Percent</button><span>Amount</span></div><div class=field><label>Tags <input></label></div>
<script>lines.innerHTML=[1,2].map(n=>'<tr><td><input aria-label=Item></td><td><input aria-label=Cost></td><td><input aria-label=Quantity></td><td class=sum>$ 0.00</td></tr>').join('');
lines.addEventListener('focusout',event=>{const row=event.target.closest('tr');const [,cost,count]=row.querySelectorAll('input');row.querySelector('.sum').textContent='$ '+((+cost.value||0)*(+count.value||1)).toFixed(2)});
due.onblur=()=>{document.title='due '+due.value}</script>`;
pages['/ten'] = `<title>Ten</title><style>span[role=spinbutton]{display:inline-block;min-width:24px;padding:4px}</style><div role=group aria-label="Date of birth" id=birth>${[['Day', 31, 'dd'], ['Month', 12, 'mm'], ['Year', 9999, 'yyyy']].map(([name, max, hint]) => `<span role=spinbutton contenteditable=true tabindex=0 aria-label="${name}" aria-valuemin=1 aria-valuemax=${max} data-hint=${hint}>${hint}</span>`).join('/')}</div>
<h3 id=boardname>Task board</h3><table id=totals><tr><th></th><th>Asia</th><th>Europe</th></tr><tr><td>Berlin</td><td></td><td>145</td></tr><tr><td></td><td>161</td><td></td></tr></table><section role=region aria-labelledby=boardname><p>Order badges</p><p>Book room</p></section>
<span title="Draw connectors"><button aria-label=dropdownbutton>v</button></span><svg id=plan width=600 height=400 onclick="1" style="display:block"><rect x=40 y=40 width=100 height=60 fill="#cde"></rect><text x=60 y=75>Check stock</text></svg><canvas id=board width=300 height=100 style="background:#eee" onclick="this.typing=''"></canvas><script>document.addEventListener('keydown',event=>{if(board.typing!=null&&event.key.length===1){board.typing+=event.key;document.title='drew '+board.typing}});</script>
<script>const parts=[...birth.querySelectorAll('span')];parts.forEach((part,index)=>{let typed='';part.onfocus=()=>{typed=''};part.onbeforeinput=event=>event.preventDefault();part.onkeydown=event=>{if(event.key==='Backspace'){typed='';part.textContent=part.dataset.hint;part.removeAttribute('aria-valuenow');return}if(!/^\\d$/.test(event.key))return;event.preventDefault();typed+=event.key;part.textContent=typed;part.setAttribute('aria-valuenow',+typed);if(typed.length>=part.dataset.hint.length&&parts[index+1])parts[index+1].focus();document.title=parts.map(each=>each.textContent).join('.')}})</script>`;
pages['/eleven'] = `<title>Eleven</title><main><form><div class=row><span>Temperature</span> <input type=number placeholder="--.-"> <span>DEG C</span></div><div class=row><span>Heart rate</span> <input type=number placeholder="--"> <span>beats</span></div><div class=row><span>Weight</span> <input type=number placeholder="--.-"> <span>kg</span></div></form>
<svg id=art width=700 height=360 style="border:1px solid;cursor:grab" tabindex=0><g><rect x=5 y=5 width=120 height=40 fill=#ddd></rect><text x=15 y=30>Prepare the offer</text></g><g><rect x=205 y=5 width=120 height=40 fill=#ddd></rect><text x=215 y=30>Send it</text></g></svg>
<div class="monaco-editor" style="width:400px;height:80px;border:1px solid;position:relative"><div class=native-edit-context role=textbox aria-label="Editor content" tabindex=0 style="position:absolute;inset:0"></div><div class=view-lines style="pointer-events:none"><div class=view-line id=line>old text</div></div></div><p id=said></p></main><script>art.addEventListener('pointerdown',()=>{});const pad=document.querySelector('.native-edit-context');const context=new EditContext({text:'old text',selectionStart:0,selectionEnd:0});pad.editContext=context;const draw=()=>line.textContent=context.text;let from=0,to=0;const put=text=>{const next=context.text.slice(0,from)+text+context.text.slice(to);context.updateText(0,context.text.length,next);from=to=from+text.length;context.updateSelection(from,to);draw()};context.addEventListener('textupdate',event=>{const before=context.text;from=to=event.selectionStart;draw()});pad.addEventListener('keydown',event=>{if(event.key==='a'&&event.ctrlKey){event.preventDefault();from=0;to=context.text.length;context.updateSelection(from,to)}});</script>`;
pages['/twelve'] = `<title>Twelve</title><style>.active-cell{outline:2px solid}.col{width:220px;border:1px solid;float:left;margin:4px;padding:4px}.item{padding:6px;border:1px solid #ccc;margin:4px}header{cursor:grab}#tools span{display:inline-block;border:1px solid;padding:4px;cursor:grab}#tools canvas{pointer-events:none}</style>
<main><button aria-label="Add Sheet" onclick="refuse()">+</button> <button id=when aria-label="Time range selected: Last 6 hours"></button><p id=told></p><div id=tools><span id=proc><canvas width=40 height=30 title="Process"></canvas></span></div>
<div id=crumbs role=menubar><span role=menuitem tabindex=0 id=crumb>Landscape</span></div><div style="cursor:pointer;width:200px" onclick="crumb.remove()">Landscape folder</div>
<div id=board>${['To do', 'Doing', 'Done'].map((name, at) => `<div class=col><header draggable=true>${name}</header><div class=items>${at ? '' : '<div class=item>Item 1</div><div class=item>Item 2</div>'}</div><footer><span tabindex=0 class=add role=button aria-label="Add card to the bottom of the board">+</span></footer></div>`).join('')}</div>
<div id=book tabindex=0 style="clear:both;width:420px"><input type=file hidden><div role=grid aria-label=Content><table>${[1, 2, 3].map(() => `<tr>${[1, 2, 3].map(() => '<td style="width:130px;height:24px;border:1px solid"></td>').join('')}</tr>`).join('')}</table></div></div></main>
<script>const refuse=()=>fetch('/refuse',{method:'POST'}).then(()=>setTimeout(()=>{told.textContent='This action is not permitted here'},120));
proc.addEventListener('pointerdown',()=>{document.title='grabbed'});
board.addEventListener('click',event=>{if(!event.target.matches('.add'))return;const list=event.target.closest('.col').querySelector('.items');const box=document.createElement('input');list.append(box);box.focus();box.onkeydown=key=>{if(key.key!=='Enter')return;const text=box.value;box.remove();const card=document.createElement('div');card.className='item';card.textContent=text;list.append(card);list.querySelectorAll('.item').forEach((each,at)=>{if(/^Item/.test(each.textContent))each.textContent='Card '+at})}});
let at=null;book.addEventListener('mousedown',event=>{at=event.target.closest('td')||at;at.classList.add('active-cell');setTimeout(()=>book.focus())});book.addEventListener('keydown',event=>{if(!at)return;if(event.key==='Enter')at=at.parentElement.nextElementSibling.cells[at.cellIndex];else if(event.key==='Tab'){event.preventDefault();at=at.nextElementSibling}else if(/^Arrow/.test(event.key)){const row=at.parentElement;at=event.key==='ArrowUp'?row.previousElementSibling?.cells[at.cellIndex]||at:event.key==='ArrowDown'?row.nextElementSibling?.cells[at.cellIndex]||at:event.key==='ArrowRight'?at.nextElementSibling||at:at}else if(event.key.length===1&&!event.ctrlKey)at.textContent+=event.key;document.querySelectorAll('.active-cell').forEach(each=>each.classList.remove('active-cell'));at.classList.add('active-cell')});book.addEventListener('paste',event=>{event.preventDefault();const rows=event.clipboardData.getData('text/plain').split(String.fromCharCode(10));let row=at.parentElement;for(const line of rows){line.split(String.fromCharCode(9)).forEach((text,index)=>{if(row)row.cells[at.cellIndex+index].textContent=text});row=row&&row.nextElementSibling}});</script>`;
pages['/thirteen'] = `<title>Thirteen</title><style>td{border:1px solid;padding:6px;width:120px}.formula{position:relative;width:300px;height:30px;border:1px solid;margin:6px}.formula span{position:absolute}.formula textarea{position:absolute;width:1px;height:1px;padding:0;border:0;clip:rect(1em,1em,1em,1em)}#ban{position:fixed;left:0;right:0;bottom:0;height:240px;background:#fff;border-top:1px solid}.block{width:200px;height:60px;background:#cde;position:absolute;left:20px}</style>
<main><button disabled>Redo</button><div role=listbox aria-label=Colours><div role=option tabindex=0 onclick="document.title='red picked'">Red</div></div>
<div role=grid aria-label=First><table>${['alpha', 'beta'].map(name => `<tr role=row><td role=gridcell>${name}</td><td role=gridcell>one</td></tr>`).join('')}</table></div>
<div role=grid aria-label=Second><table>${['alpha', 'beta'].map(name => `<tr role=row><td role=gridcell>${name}</td><td role=gridcell>two</td></tr>`).join('')}<tr role=row><td role=gridcell><input value=gamma aria-label=Code></td><td role=gridcell><input value=Watch aria-label=Title></td></tr></table></div>
<div class=formula id=formula><span id=drawn></span><textarea aria-label="Formula"></textarea></div>
<label>Country <input id=country></label><p>Loading maps</p>
<input id=namebox aria-label="Name box"><div id=sheet tabindex=0><div role=grid aria-label=Sheet><table><tr><td class=active-cell style="height:24px"></td><td></td></tr></table></div></div>
<div id=plan style="position:relative;height:1500px;width:400px"><div class=block id=block style="top:500px">Block</div></div></main>
<script>const area=formula.querySelector('textarea');let whole=false;area.addEventListener('keydown',event=>{if(event.key==='a'&&event.ctrlKey){whole=true;event.preventDefault()}});area.addEventListener('input',()=>{if(area.value.length===1)drawn.textContent=(whole?'':drawn.textContent)+area.value;whole=false;area.value=''});formula.onclick=()=>area.focus();
country.oninput=()=>{clearTimeout(window.late);window.late=setTimeout(()=>country.value='',300)};
sheet.addEventListener('mousedown',event=>{event.preventDefault();sheet.focus()});
block.onpointerdown=event=>{const from=event.pageY,top=block.offsetTop;onpointermove=move=>{block.style.top=top+move.pageY-from+'px'};onpointerup=()=>{onpointermove=onpointerup=null}}</script>`;
pages['/fourteen'] = `<title>Fourteen</title><main><h1>Team day</h1><p style="position:absolute;top:200px">More details are on <a href="/one">the example website</a>.</p><p style="position:absolute;top:230px;left:200px"><a href="/a">First</a> <a href="/b">Second</a> <a href="/c">Third</a> <a href="/d">Fourth</a></p></main><div style="position:fixed;inset:150px 0 0 142px;background:#fff"><button>Close banner</button></div>`;
pages['/fifteen'] = `<title>Fifteen</title><style>.swatch{width:15px;height:15px;display:inline-block}.tile{width:30px;height:20px;display:inline-block;cursor:pointer}#sheetpage{position:relative;width:500px;height:200px;border:1px solid}#sheetpage canvas{pointer-events:none}#catch{position:absolute;opacity:0;width:300px;height:100px;pointer-events:none;border:0}</style>
<main><button disabled>Redo</button><div role=option tabindex=0 onclick="document.title='red option'">Red</div>
<div id=palette>${['black', 'hsl(350, 100%, 50%)', '#04ce1f', '#66CCFF'].map(color => `<div class="swatch color-button" data-color="${color}"><canvas width=13 height=13 style="pointer-events:none"></canvas></div>`).join('')}</div>
<div role=grid aria-label=Tiles><div role=row>${['#000000ff', '#f44336ff', '#2196f3ff'].map(color => `<span class=tile role=gridcell tabindex=-1 aria-label="${color}" style="background:${color}" onclick="document.title='tile ${color}'"></span>`).join('')}</div></div>
<table role=grid aria-label=Empty><tr><td role=gridcell style="width:80px;height:24px" onclick="document.title='empty cell'"></td><td role=gridcell></td></tr></table>
<div id=sheetpage><iframe id=catch srcdoc="<body><div contenteditable=true role=textbox style='color:transparent;width:100%;height:80px'></div></body>"></iframe><canvas id=paper width=500 height=200></canvas></div><p id=words></p>
<label>Query <textarea id=query></textarea></label><textarea readonly aria-label=Export>id,customer
1,Birch Cafe</textarea></main>
<script>for(const each of document.querySelectorAll('.swatch'))each.addEventListener('pointerdown',()=>{document.title='picked '+each.dataset.color});
const frame=document.getElementById('catch');frame.onload=()=>{const box=frame.contentDocument.querySelector('div');box.addEventListener('beforeinput',event=>{event.preventDefault();if(event.data?.length===1)words.textContent+=event.data});box.addEventListener('keydown',event=>{if(event.key==='Enter')words.textContent+='/'})};
sheetpage.addEventListener('mousedown',event=>{event.preventDefault();frame.contentWindow.focus();frame.contentDocument.querySelector('div').focus()})</script>`;
pages['/sixteen'] = `<title>Sixteen</title><style>header{position:sticky;top:0;height:70px;background:#ddd;z-index:5}</style><header>Bar</header><p style="height:500px">Above</p><iframe src="http://localhost:${process.env.PORT || 8977}/palette" style="width:900px;height:650px;border:0"></iframe><p style="height:900px">Below</p>`;
pages['/palette'] = `<title>Palette</title><body style="margin:0;height:650px"><div id=chip draggable=true style="position:absolute;left:700px;top:20px;width:120px;height:40px;background:#fc8">Chip node</div><div id=pane role=region aria-label=Pane style="position:absolute;left:0;top:0;width:600px;height:640px;background:#cde"></div><button style="position:absolute;left:700px;top:600px" onclick="this.textContent='Count '+pane.children.length">Count</button><script>chip.ondragstart=event=>event.dataTransfer.effectAllowed='move';pane.ondragover=event=>{event.preventDefault();event.dataTransfer.dropEffect='move'};pane.ondrop=event=>{event.preventDefault();const made=document.createElement('p');made.textContent='Node at '+Math.round(event.clientY);pane.append(made)}</script>`;
pages['/seventeen'] = `<title>Seventeen</title><style>body{margin:0}header{position:sticky;top:0;height:80px;background:#ddd;z-index:5}td{border:1px solid;height:24px;width:120px}</style><header>Bar</header><div style="height:300px"><button id=off disabled ondragover=1>Save form</button> <span id=mover style="display:inline-block;width:90px;height:30px;background:#fc8;cursor:grab">Mover</span></div><canvas id=sheet width=500 height=600 style="background:#eef" aria-label=Drawing></canvas><p id=strokes>0 strokes</p><svg width=300 height=100><g id=lines></g></svg><div id=grid style="position:relative"><table role=grid><tr><td role=gridcell>Birch Clinic</td></tr></table><table role=grid style="position:absolute;left:0;top:0;background:#fff"><tr><td role=gridcell ondblclick="document.title='opened '+(event.isTrusted)">Birch Clinic</td></tr></table></div><button onclick="const made=window.open();setTimeout(()=>{made.document.body.innerHTML='<h1>Picture ready</h1><button>Fine</button>'},50)">Export picture</button><p style="height:900px"></p><script>let held=0;sheet.onpointerdown=event=>{held=1;sheet.setPointerCapture(event.pointerId)};sheet.onpointerup=()=>{if(held)strokes.textContent=(parseInt(strokes.textContent)+1)+' strokes';held=0};mover.onpointerdown=event=>{mover.setPointerCapture(event.pointerId);mover.onpointerup=up=>{lines.innerHTML+='<path d="M0 0L90 90" stroke="red"/>';if(up.clientX<120)document.title='on the button'}}</script>`;
pages['/eighteen'] = `<title>Eighteen</title><iframe id=inner srcdoc="<h1 contenteditable=true role=textbox style='width:400px'>Build without coding</h1>" style="width:700px;height:300px"></iframe><script>inner.onload=()=>{for(const type of ['pointerdown','click'])inner.contentWindow.addEventListener(type,event=>{const copy=new PointerEvent(type,{bubbles:true,clientX:event.clientX,clientY:event.clientY});inner.dispatchEvent(copy)})}</script>`;
pages['/nineteen'] = `<title>Nineteen</title><style>body{margin:0}header{position:sticky;top:0;height:90px;background:#ddd;z-index:5}</style><header>Site bar <a role=checkbox aria-checked=true title="Show read" href="#" onclick="this.setAttribute('aria-checked',false);document.title='read off'">&#9745;</a></header><p style="height:300px">Above</p><iframe id=demo style="width:800px;height:900px;border:0" srcdoc="<div style='position:fixed;left:0;right:0;top:10px;height:200px;background:#eef' role=dialog aria-label='Edit form'><button onclick='top.document.title=&quot;saved&quot;'>Save entry</button></div>"></iframe>
<div class=monaco-editor style="width:400px;height:60px;position:relative"><textarea class=inputarea style="width:1px;height:1px;opacity:0"></textarea><div class=quick-input-widget id=palette hidden><input aria-label="Command search" oninput="document.title='searching '+this.value"></div></div><span style="cursor:pointer" onclick="document.title='left'">Bullets and Numbering</span><button onclick="palette.hidden=false;palette.firstChild.focus()">Commands</button>
<div style="overflow:hidden;height:0"><div style="position:absolute;top:2300px;left:20px"><button onclick="document.title='sample loaded'">Large photo</button></div></div>
<div><span id=event style="display:inline-block;width:120px;height:30px;background:#fc8;cursor:grab">Review</span><div id=ask></div></div>
<ul><li><span class=opt style="cursor:pointer" onclick="shade.textContent=shade.textContent==='#ff4040'?'#00aa00':'#ff4040';document.title='stroke '+shade.textContent">Stroke</span> <span id=shade>#ff4040</span></li><li><span class=opt style="cursor:pointer" onclick="document.title='wrong'">Stroke</span> <span>Circle Triangle</span></li></ul><button onclick="const link=document.createElement('a');link.href=window.URL.createObjectURL(new Blob(['twice']));link.download='late-once.txt';this.textContent='Saving once';setTimeout(()=>link.click(),900)">Save once</button><p style="height:900px"></p>
<script>event0=document.getElementById('event');event0.onpointerdown=down=>{event0.setPointerCapture(down.pointerId);event0.onpointerup=()=>setTimeout(()=>ask.innerHTML='<div role=dialog aria-label=Question>Move only this one?</div>',420)}</script>`;
pages['/twentyone'] = `<title>Twentyone</title><style>body{margin:0;font:14px sans-serif}[role=menubar]{display:flex}[role=menubar] button{height:28px;width:70px}.menu{position:absolute;top:28px;width:260px;background:#eee}.menu div{height:30px}.char{position:relative;width:30px;height:30px;display:inline-block}.char.on::after{content:"";position:absolute;inset:0;background:#08f2}</style>
<div role=menubar><button role=menuitem data-m=table aria-haspopup=true>Table</button><button role=menuitem data-m=notes aria-haspopup=true>Notes</button></div><div id=host></div>
<div style="height:140px"></div><div id=chars style="width:300px"></div>
<div role=dialog aria-label=Cookies style="position:fixed;bottom:0;height:30px">We use cookies</div>
<div role=dialog aria-label=Edit style="border:1px solid"><label id=pl>Unit cost</label><span><input id=face role=spinbutton aria-labelledby=pl value="$18.00"><input id=real title="Unit cost" style="display:none" value=18></span><button onclick="document.title='saved '+real.value">Store</button></div>
<div id=sheet tabindex=1><table class=jexcel><tbody>${[1, 2, 3].map(row => `<tr><td>${row}</td><td data-x=0>Item ${row}</td><td data-x=1>${row * 11}</td></tr>`).join('')}</tbody></table></div>
<button id=cells>Insert cells</button><div id=rich contenteditable=true style="height:120px;border:1px solid" aria-label="Rich note"><p>Start</p></div>
<style>.drop ul{display:none}.drop:focus-within ul{display:block}</style><div class=drop><button>More ways</button><ul><li><button>Save a copy</button></li></ul></div><textarea style="position:absolute;left:-700px;top:300px;width:7px;height:7px">Copied Mazda</textarea><button id=run>Run code</button><iframe id=out style="width:300px;height:90px"></iframe>
<script>
const items = { table: ['Row settings', 'Drop table'], notes: ['Add note', 'All notes'] };
const side = name => { document.querySelectorAll('.side').forEach(each => each.remove()); host.insertAdjacentHTML('beforeend', '<div class="menu side" role=menu style="left:262px;width:200px">' + ['above', 'over', 'last'].map(word => '<div role=menuitem tabindex=-1 onclick="document.title=this.innerText">' + name + ' ' + word + '</div>').join('') + '</div>'); };
host.addEventListener('mouseover', event => { const item = event.target.closest('.menu:not(.side) > div'); if (item) side(item.innerText); });
const open = kind => { host.innerHTML = '<div class=menu role=menu style="left:' + (kind === 'table' ? 0 : 70) + 'px">' + items[kind].map(name => '<div role=menuitem tabindex=-1 onclick="document.title=\\'chose ' + name + '\\';host.innerHTML=\\'\\'">' + name + '</div>').join('') + '</div>'; };
document.querySelectorAll('[data-m]').forEach(each => { each.onclick = () => open(each.dataset.m); each.onmouseenter = () => { if (host.innerHTML) open(each.dataset.m); }; });
[['$', 'dollar sign'], ['&euro;', 'euro sign'], ['&pound;', 'pound sign'], ['&yen;', 'yen sign']].forEach(([sign, name]) => { const cell = document.createElement('div'); cell.className = 'char'; cell.tabIndex = -1; cell.setAttribute('aria-label', name); cell.innerHTML = '<div>' + sign + '</div>'; chars.append(cell); });
chars.addEventListener('mouseover', event => { document.querySelectorAll('.char').forEach(each => each.classList.toggle('on', each.contains(event.target))); });
chars.addEventListener('click', event => { document.title = 'sign ' + event.target.closest('.char').getAttribute('aria-label'); });
face.onfocus = () => { face.style.display = 'none'; real.style.display = ''; real.focus(); };
real.onblur = () => { real.style.display = 'none'; face.style.display = ''; face.value = '$' + Number(real.value).toFixed(2); };
let picked = null;
sheet.addEventListener('mousedown', event => { const cell = event.target.closest('td[data-x]'); if (!cell || cell.querySelector('input')) return; document.querySelectorAll('.highlight-selected').forEach(each => each.classList.remove('highlight-selected')); cell.classList.add('highlight-selected'); picked = cell; });
sheet.addEventListener('keydown', event => { if (!picked || event.target.matches('input') || event.key.length !== 1) return; const cell = picked; cell.innerHTML = '<input>'; const box = cell.firstChild; box.focus(); const done = () => { if (box.isConnected) cell.textContent = box.value; }; box.onblur = done; box.onkeydown = pressed => { pressed.stopPropagation(); if (pressed.key === 'Enter') { box.blur(); sheet.focus(); } }; });
cells.onmousedown = event => event.preventDefault();
cells.onclick = () => { rich.innerHTML = '<p>Start</p><table border=1><tr><td id=one>&nbsp;</td><td id=two>&nbsp;</td></tr></table><p>End</p>'; rich.focus(); getSelection().setPosition(one, 0); };
rich.onkeydown = event => { if (event.key === 'Tab' && one.contains(getSelection().anchorNode)) { event.preventDefault(); getSelection().setPosition(two, 0); } };
run.onclick = () => { out.srcdoc = '<button onclick="setTimeout(() => { document.getElementById(\\'sum\\').textContent = \\'Sum 42\\'; }, 60)">Add up</button><p id=sum>Not yet</p>'; };
</script>`;
const server = http.createServer((request, response) => {
  if (request.url === '/refuse') response.statusCode = 403;
  response.setHeader('content-type', 'text/html');
  setTimeout(() => response.end(pages[request.url] || ''), request.url === '/slow' ? 1500 : 0);
}).listen(+process.env.PORT || 8977);
const browser = await launch(+process.env.INDEX || 88);
for (const kind of ['uncaughtException', 'unhandledRejection']) process.on(kind, async error => {
  console.log('BAD', error.stack);
  await browser.close();
  process.exit(1);
});
const agent = client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: '0' });
let bad = 0;
const check = (name, holds, reply) => {
  if (!holds) bad++;
  console.log(holds ? 'ok ' : 'BAD', name, `${reply.ms} ms`, holds ? '' : '\n' + reply.s.slice(0, 700));
};
const act = (...steps) => agent.call('act', { steps });
let reply = await act({ do: 'goto', url: base + '/' });
check('a plan may start with goto', /Plan finished/.test(reply.s) && /# Work/.test(reply.s), reply);
reply = await act({ do: 'select', on: { text: 'Kind' }, text: 'Customer' }, { do: 'read', on: { text: 'Customer' } });
check('a list whose rows share one click handler: the right row', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'select', on: { text: 'City' }, text: 'Zadar' });
check('a choice that shows up late, outside the field', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Run', role: 'button', which: 'last' } }, { do: 'click', on: { text: 'Run all cells', role: 'menuitem' } }, { do: 'expect', see: 'ran' });
check('a menu item with a check mark counts as a menu item', /Plan finished/.test(reply.s) && !/restarted/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Log in|Sign in', role: 'button' } }, { do: 'expect', see: 'signed in' });
check('alternatives with |', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Open drawer' }, { do: 'click', on: 'Download file' }, { do: 'expect', see: 'saved' });
check('a button that is still sliding in', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'expect', see: 'never there', maybe: true }, { do: 'js', code: '() => 41 + 1' }, { do: 'drag', on: 'Fixed card', by: [60, 0] });
check('expect maybe, js function, drag without effect', /Plan finished/.test(reply.s) && /did not see/.test(reply.s) && /: 42/.test(reply.s) && /nothing moved/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/outer' });
check('open waits for an app inside a frame', /Invoices/.test(reply.s), reply);
reply = await agent.call('look', { text: true });
check('look text reads the frame', /Invoices/.test(reply.s), reply);
reply = await act({ do: 'read', on: 'main', as: 'main' });
check('read main reads the frame', /main: .*Invoices/s.test(reply.s.split('Outer ·')[0]), reply);
reply = await agent.call('find', { queries: ['bold'] });
check('find looks into the frame', /f\d+e\d+/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'canvas' }, at: [50, 50] }, { do: 'type', text: 'a\tb\nc\td' }, { do: 'expect', see: '2 rows' });
check('click a canvas in a nested frame, paste a block', /Plan finished/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/two' });
check('no loading note for a sign nobody sees', !/still loading/.test(reply.s) && /readonly/.test(reply.s), reply);
reply = await act({ do: 'expect', see: { text: 'Processing', role: 'tab', is: 'on' } }, { do: 'click', on: { text: 'Processing', role: 'tab' } }, { do: 'expect', see: 'tab' }, { do: 'read', on: { role: 'complementary', text: 'Details panel' }, as: 'panel' });
check('the tab, not the link in the row; a panel by its label', /Plan finished/.test(reply.s) && /panel: .*Match 1/s.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'book stand', role: 'link' } }, { do: 'expect', see: 'card' });
check('a card under its own empty layer', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Images' }, { do: 'expect', see: 'tree Images' });
check('a word inside one big clickable area', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: { role: 'textbox', text: 'Result' }, text: 'other' });
check('a read-only field says so', /read-only/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Last 4 quarters', double: true }, { do: 'expect', see: 'picked quarter' });
check('the clickable text in a wide draggable row', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Export file' });
check('a download that starts late is reported', /downloaded: .*late/.test(reply.s), reply);
reply = await act({ do: 'drag', on: 'Export file', onto: { role: 'drawing' }, at: [100, 300] });
check('dragging a tool onto a drawing is no drag without effect', !/where it was before/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'drawing' }, at: [300, 200] }, { do: 'expect', see: 'svg 300,200' });
check('a point in a drawing', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: 'Price', text: '149.5' }, { do: 'click', on: 'Save price' }, { do: 'expect', see: { title: 'price 149.5' } }, { do: 'read', on: 'Price' });
check('scrolling does not turn a number field', /Plan finished/.test(reply.s) && /149\.5/.test(reply.s), reply);
const targets = await (await fetch(browser.cdp + '/json')).json();
const socket = new WebSocket(targets.find(each => each.type === 'page' && /\/two/.test(each.url)).webSocketDebuggerUrl);
await new Promise(done => (socket.onopen = done));
socket.send(JSON.stringify({ id: 1, method: 'Input.setIgnoreInputEvents', params: { ignore: true } }));
await new Promise(done => (socket.onmessage = done));
reply = await act({ do: 'click', on: { text: 'Save price', role: 'link|button' } });
check('a window of the browser over the tab: says so', /window of its own/.test(reply.s), reply);
socket.close();
reply = await act({ do: 'read', on: 'Price' }, { do: 'type', on: 'Price', text: '7' }, { do: 'read', on: 'Price' });
check('two reads of the same thing are both kept', /before step 3\): 149\.5/.test(reply.s) && /Price": 7/.test(reply.s), reply);
await agent.call('open', { url: base + '/three' });
reply = await act({ do: 'click', on: 'Project' });
check('a list drawn outside its dialog is read', /option "Dolorem"/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Dolorem', role: 'option' } }, { do: 'expect', see: 'took Dolorem' });
check('and can be used', /Plan finished/.test(reply.s), reply);
await agent.call('open', { url: base + '/four' });
reply = await act({ do: 'click', on: 'Ellipse' }, { do: 'press', key: 'x' }, { do: 'expect', see: 'Pressed' });
check('an app in a frame over the whole page is not called blocked', /Plan finished/.test(reply.s), reply);
await agent.call('open', { url: base + '/five' });
reply = await act({ do: 'click', on: { text: 'Log in', role: 'button' } }, { do: 'expect', see: 'Catalog' });
check('a click in a frame waits for the request it starts', /Plan finished/.test(reply.s) && /POST \S*\/slow/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/six' });
const cell = /\[(e\d+)\] (?:[a-z ]+"December 8, 2026"|8(?!\d))/.exec(reply.s)?.[1];
reply = await act({ do: 'drag', on: 'My Event 1', onto: 'December 20, 2026' }, { do: 'expect', see: { title: 'dropped on December 20, 2026' } });
check('a drop target below the fold is brought into view', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'drag', on: { text: 'My Event 1', which: 'first' }, onto: 'December 7, 2026' }, { do: 'drag', on: { text: 'My Event 1', which: 'first' }, onto: cell }, { do: 'expect', see: { title: 'dropped on December 8, 2026' } });
check('a cell keeps its id when its row changes', /Plan finished/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/seven' });
check('a status word in a table is no loading sign', !/still loading/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'File', role: 'menuitem' } }, { do: 'click', on: { text: 'Download copy', role: 'menuitem' } }, { do: 'expect', see: { title: 'menu Download' } });
check('items of a menu inside its own menu item', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: 'Quantity', text: '4' }, { do: 'press', key: 'Tab' }, { do: 'expect', see: { title: 'quantity 4' } });
check('a field that swaps itself on focus takes the text once', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'read', on: { text: 'State', role: 'select' }, as: 'state' });
check('a disabled field can be read', /state: .*Draft/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Pad' }, { do: 'press', key: 'Control+Home' }, { do: 'press', key: 'Shift+End' }, { do: 'type', text: 'Weekly ops' }, { do: 'read', on: 'Pad', as: 'pad' });
check('typing replaces what the keys selected', /pad: Weekly ops\s+Second line/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Ito', role: 'gridcell' } }, { do: 'type', text: 'Ivanov', enter: true }, { do: 'click', on: { text: 'Tanaka', role: 'gridcell' } }, { do: 'type', text: 'Žižek', enter: true }, { do: 'read', on: { role: 'grid' }, as: 'grid' });
check('typing into a selected grid cell', /grid: Ivanov \| Žižek/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Lisbon', role: 'checkbox' } }, { do: 'expect', see: { text: 'Lisbon', role: 'checkbox', is: 'on' } });
check('a checkbox by its label, not by its state word', /Plan finished/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/eight' });
check('a closed component in a frame is read', /textbox "Fill colour"/.test(reply.s), reply);
reply = await act({ do: 'type', on: 'Fill colour', text: '#008000', enter: true }, { do: 'read', on: 'Fill colour', as: 'colour' });
check('and typed into', /colour: #008000/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/nine' });
const discount = /\[(e\d+)\] textbox "Discount"/.exec(reply.s)?.[1];
reply = await act({ do: 'type', on: { text: 'Cost', which: 2 }, text: '14.5' }, { do: 'type', on: { text: 'Quantity', which: 2 }, text: '12' }, { do: 'press', key: 'Tab' }, { do: 'expect', see: '$ 174.00' });
check('a total that changes while the next field is clicked', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: 'Due date', text: '2027-01-31' }, { do: 'expect', see: { title: 'due 2027-01-31' } });
check('a date is handed over when the field is left', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Percent', role: 'button' } }, { do: 'read' }, { do: 'type', on: discount, text: '10' }, { do: 'read', on: discount, as: 'discount' });
check('a named field keeps its id when the words beside it change', /discount: 10/.test(reply.s), reply);
await agent.call('open', { url: base + '/ten' });
reply = await act({ do: 'form', answers: [{ q: 'Date of birth', a: '1991-04-17' }] }, { do: 'expect', see: { title: '17.04.1991' } });
check('a date in separate parts', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'read', on: 'Task board', as: 'board' });
check('an area can be read by its label alone', /board: .*Book room/s.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'canvas' }, at: [50, 50] }, { do: 'type', text: 'Kovac 5' }, { do: 'expect', see: { title: 'drew Kovac 5' } });
check('typing into a drawing that listens on the page', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'expect', see: { text: '145', role: 'cell' } }, { do: 'read', on: 'table', as: 'totals' });
check('plain table cells count as cells, and empty ones keep their place', /totals: \| Asia \| Europe\s+Berlin \| \| 145\s+\| 161 \|/.test(reply.s), reply);
reply = await act({ do: 'read', on: { role: 'drawing' }, as: 'plan' }, { do: 'expect', see: { text: 'Draw connectors', role: 'button' } });
check('a drawing is read with its shapes and their places', /"Check stock": at \[\d+, \d+\]/.test(reply.s) && /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'expect', see: { words: 'Order badges' } });
check('a condition that says nothing is refused', /not something to look for|says nothing to look for/.test(reply.s), reply);
reply = await act({ do: 'wait', see: { see: { text: 'Book room', gone: true } }, secs: 0.3 });
check('a condition wrapped twice is still understood', /did not happen/.test(reply.s), reply);
await agent.call('open', { url: base + '/eleven' });
reply = await act({ do: 'type', on: { text: 'Temperature', role: 'spinbutton' }, text: '37.2' }, { do: 'read', on: 'main', as: 'vitals' });
check('a field is found by the words beside it', /Temperature\s+\[37\.2\]/.test(reply.s), reply);
reply = await act({ do: 'expect', see: { text: 'Prepare the offer', in: { role: 'drawing' } } });
check('words inside a drawing are seen there', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'code editor' } }, { do: 'press', key: 'Control+a' }, { do: 'type', text: 'new words' }, { do: 'read', on: { role: 'code editor' }, as: 'code' });
check('typing into a code editor that was clicked', /code: new words/.test(reply.s), reply);
await agent.call('open', { url: base + '/twelve' });
reply = await act({ do: 'expect', see: { text: 'Add Sheet' } }, { do: 'read', on: { text: 'Time range selected', role: 'button' }, as: 'when' });
check('a button known only by its label is seen and read', /when: Time range selected: Last 6 hours/.test(reply.s), reply);
reply = await act({ do: 'expect', see: { text: 'Item 1', in: { text: 'To do', role: 'draggable' } } }, { do: 'expect', see: { text: 'Item 1', in: { text: 'Doing', role: 'draggable' }, gone: true } });
check('"in" a column named by its title bar', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'read' }, { do: 'click', on: { text: 'Landscape folder' } }, { do: 'wait', see: { text: 'Landscape', role: 'menuitem', gone: true }, secs: 1 });
check('gone looks at the role it was listed with', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'drag', on: { role: 'canvas' }, by: [60, 40], maybe: true }, { do: 'expect', see: { title: 'grabbed' } });
check('a picture that passes the mouse to its holder can be dragged', /Plan finished/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/twelve' });
const adds = [...reply.s.matchAll(/\[(e\d+)\] button "Add card/g)].map(each => each[1]);
reply = await act({ do: 'click', on: adds[0] }, { do: 'type', text: 'Order badges', enter: true }, { do: 'click', on: adds[0] }, { do: 'type', text: 'Book room', enter: true }, { do: 'expect', see: 'Book room' });
check('typing in a column does not cost its buttons their ids', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'grid' }, at: [30, 12] }, { do: 'type', text: 'Item\tPieces\nPen\t50' }, { do: 'read', on: { role: 'grid' }, as: 'cells' });
check('a block typed after a click on a cell', /cells: Item \| Pieces \|\s+Pen \| 50/.test(reply.s), reply);
await act({ do: 'js', code: "for (const cell of book.querySelectorAll('td')) cell.textContent=''; window.addEventListener('paste', event => event.stopImmediatePropagation(), true); return 1" });
reply = await act({ do: 'click', on: { role: 'grid' }, at: [30, 12] }, { do: 'type', text: 'Item\tPieces\nPen\t50' }, { do: 'read', on: { role: 'grid' }, as: 'cells' });
check('the same block where pasting is not taken', /cells: Item \| Pieces \|\s+Pen \| 50/.test(reply.s) && /cell by cell/.test(reply.s), reply);
reply = await act({ do: 'click', on: 'Add Sheet' }, { do: 'wait', secs: 0.1 });
check('what the page says about a refusal is in the reply', /answered 403/.test(reply.s) && /not permitted here/.test(reply.s), reply);
await agent.call('open', { url: base + '/thirteen' });
reply = await act({ do: 'read', on: { role: 'row', text: 'alpha', in: { role: 'grid', which: 2 } }, as: 'second' }, { do: 'read', on: { role: 'row', text: 'alpha', in: { role: 'grid', which: 1 } }, as: 'first' });
check('"in" the second table means the second table', /second: alpha \| two/.test(reply.s) && /first: alpha \| one/.test(reply.s), reply);
reply = await act({ do: 'type', on: { text: 'Title', in: { role: 'row', text: 'gamma' } }, text: 'Clock' }, { do: 'read', on: { role: 'row', text: 'Clock' }, as: 'row' });
check('a row is found by what its fields hold', /row: .*gamma.*Clock/.test(reply.s), reply);
reply = await act({ do: 'wait', see: { role: 'table' }, secs: 1 });
check('a table is seen whichever table role the page gave it', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Red', role: 'button|radio|option' } }, { do: 'expect', see: { title: 'red picked' } });
check('Red is not taken for Redo', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Red', role: 'button' }, secs: 0.5 });
check('a disabled near match is named', /the only match is "Redo"|Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: { text: 'Formula', role: 'textbox' }, text: 'y=ax^2-3' }, { do: 'expect', see: 'y=ax^2-3' }, { do: 'type', on: { text: 'Formula', role: 'textbox' }, text: 'y=x+1' }, { do: 'expect', see: { text: 'y=ax^2-3', gone: true } }, { do: 'expect', see: 'y=x+1' });
check('a formula field that draws its keys itself', /Plan finished/.test(reply.s) && /one at a time/.test(reply.s), reply);
reply = await act({ do: 'type', on: { text: 'Country' }, text: 'India' }, { do: 'wait', secs: 0.5 });
check('a field the page empties again is reported', /the page emptied/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Name box' } }, { do: 'press', key: 'x' }, { do: 'click', on: { role: 'grid', text: 'Sheet' }, at: [30, 12] }, { do: 'type', text: 'Item\tPieces' }, { do: 'wait', secs: 0.1 });
check('a sheet that ignores typing stops the plan', /typing changed nothing/.test(reply.s), reply);
reply = await act({ do: 'js', code: 'return namebox.value' });
check('a block for a cell does not land in the field used before', /script: x\n/.test(reply.s + '\n'), reply);
reply = await act({ do: 'scroll', to: 'top' }, { do: 'drag', on: { text: 'Block' }, by: [0, 420] }, { do: 'js', code: 'return block.offsetTop' });
check('a drag that ends below the window goes the whole way', /script: 9[12]\d/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/fourteen' });
check('a covered link stays in its sentence', /More details are on the example website/.test(reply.s), reply);
reply = await agent.call('open', { url: base + '/fifteen' });
check('a palette is listed by its colours', /color #FF002A red/.test(reply.s) && /#f44336ff red/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'color #04CE1F' } }, { do: 'expect', see: { title: 'picked #04ce1f' } }, { do: 'click', on: { text: '#f44336ff' } }, { do: 'expect', see: { title: 'tile #f44336ff' } });
check('a colour is picked by its name', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'gridcell', in: { role: 'grid', text: 'Empty' }, which: 'first' } }, { do: 'expect', see: { title: 'empty cell' } });
check('an empty cell can be meant by its place', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Redo|Red', role: 'option' } }, { do: 'expect', see: { title: 'red option' } }, { do: 'js', code: "document.title='';return 1" }, { do: 'click', on: { text: 'Red', role: 'button' } }, { do: 'expect', see: { title: 'red option' } });
check('Red as a button means the option Red', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { role: 'canvas', text: 'paper' }, at: [60, 40], maybe: true }, { do: 'type', on: { role: 'canvas', which: 'last' }, text: 'Offer 2027' }, { do: 'press', key: 'Enter' }, { do: 'type', text: 'two\nthree' }, { do: 'expect', see: 'Offer 2027/two/three' });
check('typing into a page drawn on a canvas', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: { text: 'Query' }, text: 'select 1' }, { do: 'wait', secs: 0.2 });
check('words in a text area the page filled are seen', /Plan finished/.test((await act({ do: 'expect', see: 'Birch Cafe' }, { do: 'expect', see: { text: 'select 1', gone: true } })).s), reply);
check('a field that kept its text raises no alarm', !/emptied/.test(reply.s) && /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'read', on: { role: 'textbox', text: 'Birch Cafe' }, as: 'found' });
check('a text area is found by what stands in it', /found: [^]*Birch Cafe/.test(reply.s), reply);
await agent.call('open', { url: base + '/sixteen' });
for (const [round, spot] of [[1, [100, 610]], [2, [300, 560]], [3, [100, 200]]]) {
  reply = await act({ do: 'drag', on: { text: 'Chip node' }, onto: { role: 'region', text: 'Pane' }, at: spot }, { do: 'click', on: { text: 'Count' } }, { do: 'expect', see: 'Count ' + round }, { do: 'read', on: { role: 'region', text: 'Pane' } });
  check(`drop ${round} on a spot of a frame that reaches below the window`, new RegExp('Node at ' + String(spot[1]).slice(0, 2)).test(reply.s) && !/put it back/.test(reply.s), reply);
}
reply = await act({ do: 'click', on: { text: 'Count' } }, { do: 'expect', see: 'Count 3' });
check('a click after those drops', /Plan finished/.test(reply.s), reply);
await agent.call('open', { url: base + '/seventeen' });
reply = await act({ do: 'drag', on: { text: 'Mover' }, onto: { text: 'Save form', role: 'button' } });
check('a disabled button can be dropped on, and a new line is noticed', /Plan finished/.test(reply.s) && !/put it back/.test(reply.s) && /on the button/.test(reply.s), reply);
await act({ do: 'js', code: 'scrollTo(0, 340); return 1' });
reply = await act({ do: 'drag', on: { text: 'Drawing' }, from: [100, 60], by: [80, 60] }, { do: 'expect', see: '1 strokes' });
check('a drag from a spot under a fixed bar', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Birch Clinic', role: 'gridcell' }, double: true }, { do: 'expect', see: { title: 'opened' } });
check('a cell shown twice at one place is the one in front', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Export picture' } }, { do: 'expect', see: 'Picture ready' });
check('an empty window the page writes into is taken over', /Plan finished/.test(reply.s), reply);
await agent.call('open', { url: base + '/eighteen' });
reply = await act({ do: 'click', on: { text: 'Build without coding' } }, { do: 'press', key: 'Control+a' }, { do: 'type', text: 'Hello team' }, { do: 'expect', see: 'Hello team' });
check('events a page copies from its frame do not count as strays', /Plan finished/.test(reply.s) && !/moving away/.test(reply.s), reply);
await agent.call('open', { url: base + '/nineteen' });
reply = await agent.call('find', { queries: ['Show read'] });
check('a control is found by its hover title', /" \(Show read\)/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Show read', role: 'checkbox' } }, { do: 'expect', see: { title: 'read off' } });
check('and used by it', /Plan finished/.test(reply.s), reply);
await act({ do: 'js', code: 'scrollTo(0, 420); return 1' });
reply = await act({ do: 'click', on: { text: 'Save entry' } }, { do: 'expect', see: { title: 'saved' } });
check('a fixed dialog of a frame lying under the bar of the page', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Commands' } }, { do: 'type', text: 'theme' }, { do: 'expect', see: { title: 'searching theme' } }, { do: 'type', on: { text: 'Command search' }, text: 'dark' }, { do: 'expect', see: { title: 'searching dark' } });
check('the search box over a code editor is a field of its own', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Bullets', role: 'button', which: 'first' }, secs: 0.6 });
check('a button is not taken for a longer entry that only begins with its name', /Closest/.test(reply.s) && /Bullets and Numbering/.test(reply.s) && !/· left/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Large photo', role: 'button' } }, { do: 'expect', see: { title: 'sample loaded' } });
check('a box lifted out of an empty clipping parent is not hidden', /Plan finished/.test(reply.s), reply);
await act({ do: 'scroll', to: 'top' });
reply = await act({ do: 'drag', on: { text: 'Review' }, by: [200, 0] }, { do: 'expect', see: 'Move only this one' });
check('a drag that makes the page ask something is not called put back', /Plan finished/.test(reply.s) && !/put it back/.test(reply.s), reply);
reply = await act({ do: 'js', code: "document.querySelector('[role=dialog]').remove(); return 1" });
reply = await agent.call('find', { queries: ['Stroke'] });
const stroke = /\[(e\d+)\] \w+ "Stroke"/.exec(reply.s)?.[1];
await act({ do: 'click', on: stroke });
reply = await act({ do: 'click', on: stroke });
if (/use it again/.test(reply.s)) reply = await act({ do: 'click', on: stroke });
check('an id whose row changes its words can be used again', /Plan finished/.test(reply.s) && /stroke #ff4040/.test(reply.s), reply);
const place = /"Stroke" in: (.*)/.exec((await agent.call('find', { queries: ['Stroke'] })).s)?.[1];
reply = await act({ do: 'click', on: { text: 'Stroke', in: { text: place } } }, { do: 'expect', see: { title: 'stroke' } });
check('the place a list names can be given back as "in"', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Save once' } }, { do: 'wait', secs: 1 });
check('a download is named once', reply.s.split('late-once').length === 2, reply);
await agent.call('open', { url: base + '/twentyone' });
reply = await act({ do: 'click', on: { text: 'Table', role: 'menuitem' } }, { do: 'click', on: { text: 'Drop table', role: 'menuitem' } }, { do: 'expect', see: { title: 'chose Drop table' } });
check('the way to a menu entry does not cross the next menu', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Table', role: 'menuitem' } }, { do: 'hover', on: { text: 'Row settings', role: 'menuitem', which: 'first' } }, { do: 'click', on: { text: 'Row settings last', role: 'menuitem' } }, { do: 'expect', see: { title: 'Row settings last' } });
check('the way into a submenu does not cross the entries below', /Plan finished/.test(reply.s), reply);
await act({ do: 'js', code: "host.innerHTML=''; return 1" });
reply = await act({ do: 'click', on: { text: 'euro sign' } }, { do: 'expect', see: { title: 'sign euro sign' } }, { do: 'click', on: { text: '\u00a3' } }, { do: 'expect', see: { title: 'sign pound sign' } });
check('signs in a palette are found by name and by sign', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'type', on: { text: 'Unit cost', in: { role: 'dialog' } }, text: '21.5' }, { do: 'click', on: { text: 'Store' } }, { do: 'expect', see: { title: 'saved 21.5' } }, { do: 'expect', see: { text: '$21.50', in: { role: 'dialog' } } });
check('a number field that swaps its box on focus is replaced, not added to', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Item 2' } }, { do: 'type', text: 'Pencil', enter: true }, { do: 'type', on: { text: '33' }, text: '7', enter: true }, { do: 'read', on: { role: 'table' } });
check('a cell of a homemade sheet takes typing', /Plan finished/.test(reply.s) && /Pencil/.test(reply.s) && !/Item 2 \|/.test(reply.s.split('Read')[1] || '') && /Item 3 \| 7/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Insert cells' } }, { do: 'type', text: 'Task' }, { do: 'press', key: 'Tab' }, { do: 'type', text: 'Owner' }, { do: 'js', code: "return [one.innerText.trim(), two.innerText.trim()].join('/')", as: 'cells' });
check('typing after a toolbar button goes where the page put the cursor', /Task\/Owner/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'Run code' } }, { do: 'wait', see: 'Not yet' }, { do: 'click', on: { text: 'Add up' } }, { do: 'wait', see: 'Sum 42' });
check('a change in a frame nobody has read yet counts', /Plan finished/.test(reply.s), reply);
reply = await act({ do: 'click', on: { text: 'More ways' } }, { do: 'click', on: { text: 'Save a copy' }, maybe: true });
check('a menu opened by the style sheet alone counts', /Plan finished/.test(reply.s) && !/skipped/.test(reply.s), reply);
reply = await act({ do: 'read', on: 'grid', as: 'sheet' });
check('grid as a place means the table', /Pencil/.test(reply.s), reply);
reply = await agent.call('find', { queries: ['Mazda'] });
check('a clipboard box kept outside the page is not a control', !/\[e\d+\][^\n]*Mazda/.test(reply.s), reply);
reply = await act({ do: 'tabs', urls: ['/nineteen'] });
check('tabs takes addresses of this site without the host', /Nineteen/.test(reply.s), reply);
agent.end();
server.close();
await browser.close();
process.exit(bad);
