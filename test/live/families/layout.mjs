const grid = `<button onclick="hit('A')">Alpha</button><button onclick="hit('B')">Beta</button><label>Name <input id=n></label>`;
const said = `<p id=said></p><script>window.hits=[];window.hit=x=>{hits.push(x);said.textContent=x}</script>`;
const rows = (n, from = 0) => Array.from({ length: n }, (_, i) => `<p style="height:30px;margin:0"><button onclick="hit('r${i + from}')">Row ${i + from}</button></p>`).join('');
const virtual = `<title>Virtual</title><div id=v style="height:400px;width:500px;overflow:auto;border:1px solid" aria-label=Log role=region><div id=t style="position:relative"></div></div>${said}<script>const N=20000,H=30;t.style.height=N*H+'px';const draw=()=>{const a=Math.floor(v.scrollTop/H);t.innerHTML='';for(let i=a;i<Math.min(N,a+15);i++){const d=document.createElement('div');d.style='position:absolute;height:30px;top:'+i*H+'px';d.innerHTML='<button onclick="hit('+i+')">Entry '+i+'</button>';t.append(d)}};v.onscroll=()=>requestAnimationFrame(draw);v.scrollTop=9000*H;draw()</script>`;
const both = async ({ act, js, ok }) => {
  const reply = await act({ do: 'click', on: { text: 'Alpha' } }, { do: 'click', on: { text: 'Beta' } }, { do: 'type', on: { text: 'Name' }, text: 'Mila' });
  ok('clicked', (await js('hits.join("")')) === 'AB', (await js('hits.join("")')) + reply.s);
  ok('typed', (await js('(window.root||document).querySelector("#n").value')) === 'Mila', reply.s);
};
const shadow = mode => `<title>Shadow</title><h1>Shadow</h1><x-a></x-a>${said}<script>customElements.define('x-a',class extends HTMLElement{constructor(){super();const r=this.attachShadow({mode:'${mode}'});r.innerHTML='<section><x-b></x-b></section>'}});customElements.define('x-b',class extends HTMLElement{constructor(){super();const r=this.attachShadow({mode:'${mode}'});window.root=r;r.innerHTML=${JSON.stringify(grid)}}})</script>`;
export const pages = {
  csszoom: `<title>Zoom</title><body style="zoom:1.5">${grid}<div style="zoom:.7">${rows(3)}</div><div style="height:1500px"></div>${rows(3, 90)}${said}`,
  scale: `<title>Scale</title><div style="transform:scale(.6) translate(80px,40px);transform-origin:0 0;width:900px">${grid}${rows(4)}</div>${said}`,
  rotate: `<title>Rotate</title><div style="margin:160px;transform:rotate(-28deg);width:500px">${grid}</div>${said}`,
  sticky: `<title>Sticky</title><style>header{position:sticky;top:0;height:130px;background:#eee;z-index:5}footer{position:fixed;bottom:0;left:0;right:0;height:120px;background:#ddd}</style><header>Top <button onclick="hit('head')">Menu</button></header>${rows(120)}<footer><button onclick="hit('foot')">Chat</button></footer>${said}<div style="height:160px"></div>`,
  rtl: `<html dir=rtl lang=ar><title>RTL</title>${grid}<div id=w style="width:400px;overflow-x:auto;white-space:nowrap">${Array.from({ length: 20 }, (_, i) => `<button onclick="hit('c${i}')" style="width:120px">Column ${i}</button>`).join('')}</div>${said}`,
  wide: `<title>Wide</title><div id=w style="width:700px;overflow:auto"><table style="width:4000px" border=1><tr>${Array.from({ length: 30 }, (_, i) => `<th>Head ${i}`).join('')}</tr>${[1, 2, 3].map(r => `<tr>${Array.from({ length: 30 }, (_, i) => `<td><button onclick="hit('${r}-${i}')">Cell ${r}-${i}</button>`).join('')}</tr>`).join('')}</table></div>${said}`,
  pagewide: `<title>Page wide</title><div style="width:5000px;height:200px;position:relative"><button style="position:absolute;left:4700px;top:60px" onclick="hit('far')">Far right</button></div>${said}`,
  nested: `<title>Nested</title><div id=o style="height:400px;width:600px;overflow:auto;border:1px solid"><div style="height:700px">outer top</div><div id=i style="height:200px;overflow:auto;border:1px solid">${rows(60)}</div><div style="height:700px"></div></div>${said}`,
  virtual, open: shadow('open'), closed: shadow('closed'),
  inframe: `<title>In frame</title>${grid}<div style="height:900px"></div><button onclick="hit('C')">Gamma</button>${said}`,
  scaledframes: `<title>Scaled frames</title><h1>Frames</h1><div style="transform:scale(.7);transform-origin:0 0"><iframe id=x src="AWAY/layout/inframe" width=600 height=200 style="border:8px solid #ccc"></iframe></div>`,
  scaledsame: `<title>Scaled frames</title><h1>Frames</h1><div style="transform:scale(.7);transform-origin:0 0"><iframe id=x src="/layout/inframe" width=600 height=200 style="border:8px solid #ccc"></iframe></div>`,
  zoomedframes: `<title>Zoomed frames</title><h1>Frames</h1><div style="zoom:1.4"><iframe id=x src="AWAY/layout/inframe" width=600 height=200 style="border:8px solid #ccc"></iframe></div>`,
  toptobottom: `<title>Chat</title><div id=v style="height:300px;overflow:auto;display:flex;flex-direction:column-reverse;width:400px">${Array.from({ length: 80 }, (_, i) => `<div style="min-height:30px"><button onclick="hit('m${i}')">Message ${i}</button></div>`).join('')}</div>${said}`,
};
const inFrame = async ({ act, js, ok }) => {
  const inside = text => js(text, '/layout/inframe');
  const reply = await act({ do: 'click', on: { text: 'Alpha' } }, { do: 'click', on: { text: 'Beta' } }, { do: 'type', on: { text: 'Name' }, text: 'Mila' }, { do: 'click', on: { text: 'Gamma' } });
  ok('clicked', (await inside('hits.join("")')) === 'ABC', (await inside('hits.join("")')) + reply.s);
  ok('typed', (await inside('n.value')) === 'Mila', reply.s);
};
export const cases = [
  ['scaled frame from another site', 'scaledframes', inFrame],
  ['scaled frame of this site', 'scaledsame', tools => inFrame({ ...tools, js: expression => tools.js(`x.contentWindow.eval(${JSON.stringify(expression)})`) })],
  ['zoomed frame from another site', 'zoomedframes', inFrame],
  ['CSS zoom', 'csszoom', async tools => {
    await both(tools);
    const reply = await tools.act({ do: 'click', on: { text: 'Row 2' } }, { do: 'click', on: { text: 'Row 92' } });
    tools.ok('rows', (await tools.js('hits.join("")')) === 'ABr2r92', (await tools.js('hits.join("")')) + reply.s);
  }],
  ['scaled', 'scale', both],
  ['rotated', 'rotate', both],
  ['sticky header and fixed footer cover targets', 'sticky', async ({ act, js, ok }) => {
    const reply = await act(...[60, 2, 119, 0, 58].map(n => ({ do: 'click', on: { text: 'Row ' + n } })));
    ok('hit the rows', (await js('hits.join(" ")')) === 'r60 r2 r119 r0 r58', (await js('hits.join(" ")')) + reply.s.slice(0, 400));
  }],
  ['right to left', 'rtl', async tools => {
    await both(tools);
    const reply = await tools.act({ do: 'click', on: { text: 'Column 17' } }, { do: 'click', on: { text: 'Column 1' } });
    tools.ok('columns', (await tools.js('hits.join("")')) === 'ABc17c1', (await tools.js('hits.join("")')) + reply.s);
  }],
  ['table wider than its box', 'wide', async ({ act, js, ok, find }) => {
    const reply = await act({ do: 'click', on: { text: 'Cell 2-27' } }, { do: 'click', on: { text: 'Cell 1-0' } });
    ok('cells', (await js('hits.join(" ")')) === '2-27 1-0', (await js('hits.join(" ")')) + reply.s);
  }],
  ['scroll sideways by step', 'wide', async ({ act, js, ok }) => {
    const reply = await act({ do: 'scroll', on: { text: 'Cell 1-0' }, sideways: true, pages: 1 });
    ok('moved', (await js('w.scrollLeft')) > 300, (await js('w.scrollLeft')) + reply.s);
  }],
  ['page wider than the window', 'pagewide', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Far right' } });
    ok('hit', (await js('hits.join("")')) === 'far', reply.s);
  }],
  ['scroll area in a scroll area', 'nested', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Row 55' } }, { do: 'click', on: { text: 'Row 1' } });
    ok('rows', (await js('hits.join(" ")')) === 'r55 r1', (await js('hits.join(" ")')) + reply.s);
  }],
  ['endless list, down and up', 'virtual', async ({ first, act, js, ok }) => {
    const area = /\[(e\d+)\]/.exec(first.s.split('\n').find(line => /Log/.test(line)) || '')?.[1];
    ok('area listed', !!area, first.s);
    const down = await act({ do: 'repeat', then: [{ do: 'scroll', on: area, pages: 1 }], until: { see: 'Entry 9080', text: 'Entry 9080' }, max: 20 }, { do: 'click', on: { text: 'Entry 9080' } });
    ok('down', (await js('hits.join(" ")')) === '9080', down.s.slice(0, 500));
    const up = await act({ do: 'repeat', then: [{ do: 'scroll', on: area, pages: -1 }], until: { text: 'Entry 8950' }, max: 30 }, { do: 'click', on: { text: 'Entry 8950' } });
    ok('up', (await js('hits.join(" ")')) === '9080 8950', up.s.slice(0, 500));
    const end = await act({ do: 'scroll', on: area, to: 'end' });
    ok('to the end', /Entry 19999/.test(end.s), end.s.slice(0, 500));
    const top = await act({ do: 'scroll', on: area, to: 'top' });
    ok('to the top', /Entry 0"/.test(top.s), top.s.slice(0, 500));
  }],
  ['list that grows upwards', 'toptobottom', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Message 70' } }, { do: 'click', on: { text: 'Message 0' } });
    ok('both', (await js('hits.join(" ")')) === 'm70 m0', (await js('hits.join(" ")')) + reply.s);
  }],
  ['open shadow roots, nested', 'open', both],
  ['closed shadow roots, nested', 'closed', both],
];
