export const pages = {
  names: `<title>Names</title><h1>Patients</h1><ul><li><a href="#1">Garcia, Linda</a></li><li><a href="#2">Garcia, Lin</a></li></ul><button title="green-star" onclick="said.textContent='green'">★</button><button title="red-star">★</button><p id=said></p>`,
  list: `<title>List</title><h1>Mail</h1><div id=n></div><button onclick="if(left){left--;draw()}">Remove one</button><script>var left=4;const draw=()=>n.textContent=left?'1-'+left+' of '+left:'Nothing here';draw()</script>`,
  outside: `<title>Outside</title><style>body{margin:0;height:100vh;overflow:hidden}.o{position:fixed;inset:0;background:#fff}.s{position:absolute;top:100%;left:20px;right:20px}.s div{padding:8px;cursor:pointer}</style><h1>Behind</h1><div class=o role=dialog><h2>New visit</h2><div style="overflow:auto;height:200px"><label>Patient <input id=q autocomplete=off placeholder="Who is it for"></label><div style="height:400px"></div><div class=s id=s></div></div><p id=said>none</p></div><script>const all=['Linda Garcia','Linda Chen','Omar Reyes'];q.oninput=()=>{s.innerHTML=all.filter(x=>x.toLowerCase().includes(q.value.toLowerCase())).map(x=>'<div>'+x+'</div>').join('')};s.onclick=e=>{const d=e.target.closest('.s div');if(d){said.textContent='picked '+d.textContent;q.value=d.textContent;s.innerHTML=''}}</script>`,
};
export const cases = [
  ['a name in another word order', 'names', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Linda Garcia' } });
    ok('clicked', (await js('location.hash')) === '#1', reply.s);
  }],
  ['find tells symbols apart by their hover title', 'names', async ({ find, ok }) => {
    const reply = await find('★');
    ok('titles', /green-star/.test(reply.s) && /red-star/.test(reply.s), reply.s);
  }],
  ['a condition wrapped twice still counts', 'list', async ({ act, js, ok }) => {
    const reply = await act({ do: 'repeat', max: 9, until: { see: { text: '1-1 of 1' } }, then: [{ do: 'click', on: { text: 'Remove one' } }] });
    ok('ran until it held', (await js('left')) === 1, reply.s);
  }],
  ['nonsense conditions are refused before anything runs', 'list', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Remove one' } }, { do: 'wait', see: { visible: 'x' } });
    ok('refused', /is not something to look for\. Nothing was done/.test(reply.s), reply.s);
    ok('nothing pressed', (await js('left')) === 4);
    const gone = await act({ do: 'repeat', max: 9, until: { not: { text: ' of ' } }, then: [{ do: 'click', on: { text: 'Remove one' } }] });
    ok('not works', (await js('left')) === 0, gone.s);
  }],
  ['an unknown setting is named', 'list', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Remove one' }, twice: true });
    ok('named', /"twice" means nothing on click and was ignored/.test(reply.s), reply.s);
  }],
  ['suggestions drawn outside the window', 'outside', async ({ act, js, ok }) => {
    const typed = await act({ do: 'type', on: { text: 'Who is it for', role: 'textbox' }, text: 'Linda' });
    ok('shown', /outside the window[\s\S]*Linda Garcia/.test(typed.s) && !/already gone[^\n]*Garcia/.test(typed.s), typed.s);
    const reply = await act({ do: 'click', on: { text: 'Linda Garcia' } });
    ok('picked', (await js('said.textContent')) === 'picked Linda Garcia', reply.s);
    ok('told', /clicked by script/.test(reply.s), reply.s);
  }],
];
