const wall = `<title>Wall</title><style>body{margin:0;background:#fff;font:15px sans-serif}</style><h2>We value your privacy</h2><p>We and our 812 partners use cookies to show ads.</p><button onclick="parent.postMessage('yes','*')">Accept all</button> <button onclick="parent.postMessage('no','*')">Reject all</button>`;
const holder = src => `<title>News</title><style>#w{position:fixed;inset:0;background:#0008;display:flex;align-items:center;justify-content:center}#w iframe{width:600px;height:260px;border:0;background:#fff}</style><h1>Headlines</h1><button onclick="said.textContent='opened'">Read more</button><p id=said></p><div id=w><iframe src="${src}" title="Privacy"></iframe></div><script>window.chose='';addEventListener('message',e=>{if(/^(yes|no)$/.test(e.data)){chose=e.data;w.remove()}})</script>`;
const inner = name => `<title>${name}</title><label>${name} name <input id=i></label> <button onclick="done.textContent='saved '+i.value">Save ${name}</button><p id=done></p><div style="height:500px"></div><button onclick="done.textContent='deep'">Deep ${name}</button>`;
export const pages = {
  attach: `<title>Jobs</title><h1>Apply</h1><iframe src="AWAY/frames/attachinner" width=500 height=200></iframe>`,
  attachinner: `<title>Attach</title><input type=file id=f hidden onchange="said.textContent='got '+f.files[0].name"><button onclick="f.click()">Attach CV</button><p id=said></p>`,
  wall, inner: inner('Inner'),
  cross: holder('AWAY/frames/wall'), same: holder('/frames/wall'),
  late: `<title>Late</title><h1>Shop</h1><button onclick="said.textContent='opened'">Open cart</button><p id=said></p><script>window.chose='';setTimeout(()=>{const w=document.createElement('div');w.id='w';w.style='position:fixed;inset:0;background:#0008';w.innerHTML='<iframe src="AWAY/frames/wall" style="width:600px;height:260px;background:#fff"></iframe>';document.body.append(w)},1500);addEventListener('message',e=>{if(/^(yes|no)$/.test(e.data)){chose=e.data;w.remove()}})</script>`,
  shadowwall: `<title>Shadow wall</title><h1>Daily</h1><button onclick="said.textContent='opened'">Read more</button><p id=said></p><div id=h></div><script>window.chose='';const r=h.attachShadow({mode:'open'});r.innerHTML='<div style="position:fixed;inset:0;background:#0008"><div style="background:#fff;margin:100px;padding:20px"><p>This site uses cookies.</p><button id=y>Accept</button><button id=n>Reject all</button></div></div>';r.getElementById('y').onclick=()=>{chose='yes';h.remove()};r.getElementById('n').onclick=()=>{chose='no';h.remove()}</script>`,
  middlesame: `<title>Middle</title><p>middle</p><iframe src="AWAY/frames/inner" width=500 height=160></iframe>`,
  middlecross: `<title>Middle</title><p>middle</p><iframe src="HOME/frames/inner" width=500 height=160></iframe>`,
  outersame: `<title>Outer</title><h1>Outer</h1><iframe src="/frames/middlesame" width=600 height=260></iframe>`,
  outercross: `<title>Outer</title><h1>Outer</h1><iframe src="AWAY/frames/middlecross" width=600 height=260 style="border:9px solid #ccc;padding:7px"></iframe>`,
  low: `<title>Low</title><h1>Low</h1><div style="height:1800px">tall</div><iframe src="AWAY/frames/inner" width=600 height=160></iframe>`,
  vanish: `<title>Vanish</title><h1>Vanish</h1><button id=b>Go</button><p id=said></p><script>b.onclick=()=>{const d=document.createElement('div');d.innerHTML='<style>.css-1{color:red;display:block}</style><span>Saved your work</span><script>var a=1;function x(){}<\\/script>';document.body.append(d);const s=document.createElement('span');s.style='position:absolute;left:-9999px;font-size:300px';s.textContent='mmmmmmmmmmlli';document.body.append(s);const j=document.createElement('div');j.style.display='none';j.textContent='{"config":{"id":1}}';document.body.append(j);said.textContent='done';setTimeout(()=>{d.remove();s.remove();j.remove()},25)}</script>`,
};
const opens = label => async ({ act, js, ok }) => {
  const reply = await act({ do: 'click', on: { text: label } });
  ok('declined', (await js('chose')) === 'no', await js('chose'));
  ok('opened', (await js('said.textContent')) === 'opened', reply.s);
};
const fills = where => async ({ act, js, ok }) => {
  const reply = await act({ do: 'type', on: { text: 'Inner name' }, text: 'Mila' }, { do: 'click', on: { text: 'Save Inner' } });
  ok('saved', (await js('done.textContent', '/frames/inner')) === 'saved Mila', reply.s);
  const deep = await act({ do: 'click', on: { text: 'Deep Inner' } });
  ok('deep', (await js('done.textContent', '/frames/inner')) === 'deep', deep.s);
};
export const cases = [
  ['file chooser inside a frame from another site', 'attach', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: 'Attach CV', files: [import.meta.filename] });
    ok('file arrives', /frames\.mjs/.test(reply.s), reply.s);
  }],
  ['cookie wall in a frame from another site', 'cross', opens('Read more')],
  ['cookie wall in a frame of this site', 'same', opens('Read more')],
  ['cookie wall that arrives late, in a frame', 'late', async tools => {
    await tools.act({ do: 'wait', secs: 2 });
    await opens('Open cart')(tools);
  }],
  ['cookie wall in a shadow root', 'shadowwall', opens('Read more')],
  ['other site in same site in page', 'outersame', fills()],
  ['same site in other site in page', 'outercross', fills()],
  ['frame far below the fold', 'low', fills()],
  ['appeared and gone shows only what people could read', 'vanish', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Go' } });
    const line = /Appeared and already gone: .*/.exec(reply.s)?.[0] || '';
    ok('tells the message', /Saved your work/.test(line), reply.s);
    ok('no code', !/css-1|function|config|mmmm/.test(line), line);
  }],
];
