export const pages = {
  tools: `<title>Tools</title><style>span.star{cursor:default;font-size:30px;padding:10px}</style><button title="Slide view" onclick="out.textContent='slides'">☰</button><button title="Grid view" onclick="out.textContent='grid'">▦</button><span class=star data-star=4 onclick="out.textContent='star 4'">★</span><span class=star data-star=5 onclick="out.textContent='star 5'">★</span><p id=out>none</p>`,
  twice: `<title>Twice</title><h2>Database</h2><button onclick="out.textContent='edit '+(n=(window.n||0)+1)">Edit</button> <button onclick="out.textContent='wrong'">Edit</button><button onclick="last.textContent='saved'">Save</button><p id=out>none</p><p id=last>open</p>`,
};
export const cases = [
  ['a control by the tip printed beside it', 'tools', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Grid view' });
    ok('clicked', (await js('out.textContent')) === 'grid', reply.s);
  }],
  ['a selector as css, on the step or as a name', 'tools', async ({ act, js, ok }) => {
    let reply = await act({ do: 'click', on: { css: '[data-star="5"]' } });
    ok('in on', (await js('out.textContent')) === 'star 5', reply.s);
    reply = await act({ do: 'click', css: "[data-star='4']" });
    ok('on the step', (await js('out.textContent')) === 'star 4', reply.s);
    reply = await act({ do: 'click', on: '[data-star="5"]' });
    ok('as a name', (await js('out.textContent')) === 'star 5', reply.s);
    reply = await act({ do: 'click', selector: '.star', which: 'first' });
    ok('several', (await js('out.textContent')) === 'star 4', reply.s);
  }],
  ['the target written on the step itself', 'tools', async ({ act, js, ok }) => {
    let reply = await act({ do: 'click', text: 'Slide view', role: 'button' });
    ok('text', (await js('out.textContent')) === 'slides', reply.s);
    const at = await js('(()=>{const b=document.querySelector("[data-star=\\"5\\"]").getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()');
    reply = await act({ do: 'click', at });
    ok('a point of the window', (await js('out.textContent')) === 'star 5', reply.s);
  }],
  ['the whole page by the name body', 'tools', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: 'body' });
    ok('read', /none/.test(reply.s), reply.s);
  }],
  ['choosing between two is not done twice', 'twice', async ({ act, call, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Edit' }, { do: 'click', on: 'Save' });
    ok('stopped', /2 controls match/.test(reply.s) && /the same step on the right one/.test(reply.s), reply.s);
    const id = /\[(e\d+)\] button "Edit"/.exec(reply.s)[1];
    const next = await call('act', { resume: 'retry', steps: [{ do: 'click', on: id }] });
    ok('once', (await js('out.textContent')) === 'edit 1' && (await js('last.textContent')) === 'saved', JSON.stringify(next));
  }],
  ['stop with new steps runs them', 'twice', async ({ act, call, js, ok }) => {
    await act({ do: 'click', on: 'Edit' }, { do: 'click', on: 'Save' });
    const next = await call('act', { resume: 'stop', steps: [{ do: 'click', on: { text: 'Edit', which: 'first' } }] });
    ok('ran', (await js('out.textContent')) === 'edit 1' && (await js('last.textContent')) === 'open', JSON.stringify(next));
  }],
];
