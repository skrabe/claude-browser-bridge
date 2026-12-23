const style = '<style>body{font:15px sans-serif}.c{border:1px solid #999;padding:8px 14px;margin:0 0 6px;background:#fff;width:260px;cursor:grab}.col{display:inline-block;vertical-align:top;width:300px;min-height:200px;background:#eee;margin:8px;padding:8px}</style>';
const kit = (prefix, count, more = '') => `<div id=r></div><script src=/vendor/dnd.js></script><script>mountKit(r,{prefix:'${prefix}',count:${count}${more}})</script>`;
const list = (prefix, count) => Array.from({ length: count }, (_, i) => `<div class=c>${prefix} ${i + 1}</div>`).join('');
const native = `<script>
let held=null;
document.addEventListener('dragstart',e=>{held=e.target;e.dataTransfer.setData('text/plain',e.target.textContent);e.dataTransfer.effectAllowed='move';setTimeout(()=>held&&(held.style.opacity=.4))});
document.addEventListener('dragend',()=>{if(held)held.style.opacity='';held=null;document.querySelectorAll('.line').forEach(x=>x.classList.remove('line'))});
document.addEventListener('dragover',e=>{const col=e.target.closest('.col');if(!col||!held)return;e.preventDefault();e.dataTransfer.dropEffect='move'});
document.addEventListener('drop',e=>{const col=e.target.closest('.col');if(!col)return;e.preventDefault();const text=e.dataTransfer.getData('text/plain');const over=e.target.closest('.c');if(!text||!held)return;if(over&&over!==held){const b=over.getBoundingClientRect();over[e.clientY<b.top+b.height/2?'before':'after'](held)}else if(!over)col.append(held)});
</script>`;
const order = (js, prefix) => js(`[...document.querySelectorAll('[data-list="${prefix}"] > *')].map(e=>e.textContent.replace('${prefix} ','')).join(' ')`);
const sorted = async ({ act, js, ok }, prefix, from, onto, wanted) => {
  const reply = await act({ do: 'drag', on: `${prefix} ${from}`, onto: `${prefix} ${onto}` });
  await new Promise(done => setTimeout(done, 350));
  const now = await order(js, prefix);
  ok(`${prefix} ${from} onto ${onto}`, now === wanted, `${now} | ${reply.s.slice(0, 200)}`);
};
const both = prefix => async tools => {
  await sorted(tools, prefix, 1, 4, '2 3 4 1 5 6');
  await sorted(tools, prefix, 5, 3, '2 5 3 4 1 6');
  await sorted(tools, prefix, 2, 5, '5 2 3 4 1 6');
  await sorted(tools, prefix, 6, 5, '6 5 2 3 4 1');
};
const far = prefix => async tools => {
  await tools.act({ do: 'drag', on: `${prefix} 2`, onto: `${prefix} 30` });
  await new Promise(done => setTimeout(done, 400));
  const now = (await order(tools.js, prefix)).split(' ');
  tools.ok('2 stands at place 30', now[29] === '2', now.slice(24, 34).join(' ') + ' | 2 at ' + (now.indexOf('2') + 1));
};
export const pages = {
  kit: `<title>dnd-kit</title>${style}${kit('Kit', 6)}`,
  kithold: `<title>dnd-kit hold</title>${style}${kit('Kit', 6, ',delay:1')}`,
  kitlong: `<title>dnd-kit long</title>${style}${kit('Kit', 40, ',height:260')}`,
  react: `<title>React DnD</title>${style}<div id=r></div><script src=/vendor/dnd.js></script><script>mountDnd(r,{prefix:'Dnd',count:6})</script>`,
  reactlong: `<title>React DnD long</title>${style}<div id=r style="height:260px;overflow:auto;width:320px"></div><script src=/vendor/dnd.js></script><script>mountDnd(r,{prefix:'Dnd',count:40})</script>`,
  sortable: `<title>Sortable</title>${style}<div data-list=Sort id=s>${list('Sort', 6)}</div><script src=/vendor/dnd.js></script><script>Sortable.create(s,{animation:150})</script>`,
  sortfallback: `<title>Sortable fallback</title>${style}<div data-list=Sort id=s>${list('Sort', 6)}</div><script src=/vendor/dnd.js></script><script>Sortable.create(s,{animation:150,forceFallback:true})</script>`,
  sortlong: `<title>Sortable long</title>${style}<div data-list=Sort id=s style="height:260px;overflow:auto;width:320px">${list('Sort', 40)}</div><script src=/vendor/dnd.js></script><script>Sortable.create(s,{animation:100})</script>`,
  sortgroups: `<title>Groups</title>${style}<h3>Todo</h3><div class=col id=a data-list=A>${list('A', 3)}</div><h3>Done</h3><div class=col id=b data-list=B aria-label=Done></div><script src=/vendor/dnd.js></script><script>for(const x of [a,b])Sortable.create(x,{group:'g',animation:100})</script>`,
  native: `<title>Native</title>${style}<div class=col aria-label=Todo role=group id=a data-list=N>${list('N', 6).replaceAll('class=c', 'class=c draggable=true')}</div><div class=col aria-label=Done role=group id=b data-list=D></div>${native}`,
  nativelong: `<title>Native long</title>${style}<div class=col data-list=N style="height:260px;overflow:auto">${list('N', 40).replaceAll('class=c', 'class=c draggable=true')}</div>${native}`,
  pageslong: `<title>Page long</title>${style}<div class=col data-list=N>${list('N', 60).replaceAll('class=c', 'class=c draggable=true')}</div>${native}`,
  framed: `<title>Framed</title><h1>Board</h1><div style="height:120px">top</div><iframe src="AWAY/drag/native" width=700 height=420></iframe>`,
  framedsame: `<title>Framed</title><h1>Board</h1><div style="height:700px">top</div><iframe id=x src="/drag/sortfallback" width=700 height=420></iframe><div style="height:700px"></div>`,
  framednative: `<title>Framed</title><h1>Board</h1><div style="height:700px">top</div><iframe id=x src="/drag/sortable" width=700 height=420></iframe><div style="height:700px"></div>`,
  plainlist: `<title>Plain</title><div style="height:1500px"></div><div data-list=Sort id=s>${list('Sort', 6).replaceAll('class=c', 'class=q style="padding:12px;border:1px solid #ccc"')}</div><script src=/vendor/dnd.js></script><script>Sortable.create(s,{animation:150})</script>`,
  manylists: `<title>Many</title><h2>Plain</h2><div data-list=Sort id=s style="cursor:grab" onclick="1">${list('Sort', 6).replaceAll('class=c', 'class=q style="padding:12px;border:1px solid #ccc"')}</div><div style="height:900px"></div><h2>With handles</h2><div id=t>${Array.from({ length: 6 }, (_, i) => `<div style="padding:12px"><i class="handle" style="cursor:grab;display:inline-block;width:16px;height:16px;background:#888"></i> Sort ${i + 1}</div>`).join('')}</div><script src=/vendor/dnd.js></script><script>Sortable.create(s,{animation:150});Sortable.create(t,{animation:150,handle:'.handle'})</script>`,
  split: `<title>Split</title><style>#p{display:flex;width:800px;height:200px}#l{width:300px;background:#dde}#g{width:6px;background:#333;cursor:col-resize}#rr{flex:1;background:#ded}</style><div id=p><div id=l>Left</div><div id=g role=separator aria-label="Resize panels" aria-valuenow=300 tabindex=0></div><div id=rr>Right</div></div><script>g.onpointerdown=e=>{g.setPointerCapture(e.pointerId);const x=e.clientX,w=l.offsetWidth;g.onpointermove=m=>{l.style.width=w+m.clientX-x+'px';g.setAttribute('aria-valuenow',l.offsetWidth)};g.onpointerup=()=>{g.onpointermove=null}}</script>`,
};
export const cases = [
  ['dnd-kit list, down and up', 'kit', both('Kit')],
  ['dnd-kit that needs a held press', 'kithold', both('Kit')],
  ['dnd-kit list that scrolls', 'kitlong', far('Kit')],
  ['React DnD list, down and up', 'react', both('Dnd')],
  ['React DnD list that scrolls', 'reactlong', far('Dnd')],
  ['SortableJS list, down and up', 'sortable', both('Sort')],
  ['SortableJS without native drag', 'sortfallback', both('Sort')],
  ['SortableJS list that scrolls', 'sortlong', far('Sort')],
  ['SortableJS into an empty list', 'sortgroups', async ({ act, js, ok }) => {
    await act({ do: 'drag', on: 'A 2', onto: { text: 'Done' } }, { do: 'drag', on: 'A 1', onto: { in: 'Done', text: 'A 2' } });
    ok('both moved', (await js('b.innerText.replace(/\\s+/g," ")')).includes('A 1') && (await js('a.children.length')) === 1, await js('a.innerText+" / "+b.innerText'));
  }],
  ['native drag, down and up', 'native', both('N')],
  ['native drag to an empty column', 'native', async ({ act, js, ok }) => {
    const reply = await act({ do: 'drag', on: 'N 3', onto: { text: 'Done' } });
    ok('in Done', (await js('b.innerText')).includes('N 3'), reply.s);
  }],
  ['native list that scrolls', 'nativelong', far('N')],
  ['native drag over a long page', 'pageslong', async tools => {
    await tools.act({ do: 'drag', on: 'N 2', onto: 'N 50' });
    const now = (await order(tools.js, 'N')).split(' ');
    tools.ok('2 stands at place 50', now[49] === '2', 'at ' + (now.indexOf('2') + 1));
  }],
  ['native drag inside a frame from another site', 'framed', async ({ act, js, ok }) => {
    const reply = await act({ do: 'drag', on: 'N 3', onto: 'N 5' });
    ok('moved', (await order(expression => js(expression, '/drag/native'), 'N')) === '1 2 4 5 3 6', (await order(expression => js(expression, '/drag/native'), 'N')) + reply.s.slice(0, 300));
  }],
  ['SortableJS in a frame of this site, below the fold', 'framedsame', tools => both('Sort')({ ...tools, js: text => tools.js(`x.contentWindow.eval(${JSON.stringify(text)})`) })],
  ['SortableJS with native drag in a frame of this site', 'framednative', tools => both('Sort')({ ...tools, js: text => tools.js(`x.contentWindow.eval(${JSON.stringify(text)})`) })],
  ['SortableJS items with no sign of being draggable', 'plainlist', both('Sort')],
  ['the first of two lists with the same names, inside one clickable box', 'manylists', async tools => {
    const twice = await tools.act({ do: 'drag', on: 'Sort 1', onto: 'Sort 4' });
    tools.ok('two items with one name are asked about', /2 controls match/.test(twice.s), twice.s);
    await tools.act({ do: 'drag', on: { text: 'Sort 1', which: 'first' }, onto: 'Sort 4' });
    const names = await tools.js("[...s.children].map(e => e.textContent.trim().split(' ').at(-1)).join(' ')");
    tools.ok('first list sorted', names === '2 3 4 1 5 6', names);
    await tools.act({ do: 'drag', on: { text: 'Sort 1', in: 'With handles' }, onto: 'Sort 4' });
    const other = await tools.js("[...t.children].map(e => e.textContent.trim().split(' ').at(-1)).join(' ')");
    tools.ok('second list sorted, by its handle', other === '2 3 4 1 5 6', other);
  }],
  ['splitter by pixels', 'split', async ({ act, js, ok }) => {
    const reply = await act({ do: 'drag', on: 'Resize panels', by: [120, 0] });
    ok('left is 420 wide', Math.abs((await js('l.offsetWidth')) - 420) < 3, (await js('l.offsetWidth')) + reply.s);
  }],
];
