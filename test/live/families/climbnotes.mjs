const list = ['Fix login', 'Add labels', 'Clean cache', 'Write docs'];
export const pages = {
  slowsearch: `<title>Slow search</title><h1>Tasks</h1><main><input id=q placeholder="Search tasks" oninput="clearTimeout(window.t);t=setTimeout(draw,350)"><div id=rows></div></main>
    <script>function draw(){rows.innerHTML=${JSON.stringify(list)}.filter(x=>x.toLowerCase().includes(q.value.toLowerCase())).map(x=>'<p>'+x+'</p>').join('')||'<p>Nothing found</p>'}draw()</script>`,
  epics: `<title>Epics</title><main id=m></main><div id=dlg style="display:none;position:fixed;inset:20px;background:#fff"><h2>Set epic</h2><button onclick="dlg.style.display='none'">×</button><div id=body></div><button onclick="save()">Save</button></div>
    <script>const held={1:'None',2:'Beta'};const at=()=>location.hash.slice(1)||'1';
    function draw(){m.innerHTML='<h1>Issue '+at()+'</h1><p>Epic '+held[at()]+'</p><button onclick="edit()">Edit epic</button>'}
    function edit(){body.innerHTML=['None','Alpha','Beta'].map(x=>'<label><input type=radio name=epic value='+x+(held[at()]===x?' checked':'')+'> '+x+'</label>').join('');dlg.style.display='block'}
    function save(){held[at()]=document.querySelector('[name=epic]:checked').value;dlg.style.display='none';draw()}
    onhashchange=draw;draw()</script>`,
  reverts: `<title>Alerts</title><h1>Alerts</h1><div id=box></div><script>function draw(){box.innerHTML='<label>Timeframe <select><option>Never</option><option selected>24 hours</option></select></label><button onclick="draw()">Store settings</button>'}draw()</script>`,
  cards: `<title>Meds</title><h1>Meds</h1><main>${['Lisinopril', 'Metformin', 'Atorvastatin'].map((name, at) => `<div class=card><div class=n>${name} ${at + 1}0mg</div><div>Take ${at + 1} daily</div><button>Actions</button></div>`).join('')}</main>`,
  icons: `<title>Icons</title><h1>Icons</h1><button onclick="out.textContent='starred'"><svg class="icon-star" data-icon="star" width=20 height=20><rect width=20 height=20 /></svg></button><button onclick="out.textContent='binned'"><svg data-icon="trash" width=20 height=20><rect width=20 height=20 /></svg></button>
    <div style="cursor:pointer;width:400px;padding:4px" onclick="out.textContent+='row '"><span style="display:inline-block;width:20px">MP</span><span style="cursor:pointer;display:inline-block;width:360px" onclick="out.textContent+='subject '">Research findings of March</span></div>
    <p id=out></p>`,
  idle: `<title>Idle</title><h1>Idle</h1><button>Home</button><p>Saved text</p>`,
  long: `<title>Same</title><h1>Same</h1><main><p>${'The same words stand here for every row. '.repeat(5)}</p></main><button onclick="1">One</button>`,
};
export const cases = [
  ['a read after typing waits for a search that starts late', 'slowsearch', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Search tasks', text: 'labels' }, { do: 'read', on: 'main', as: 'one' }, { do: 'type', on: 'Search tasks', text: 'zzz' }, { do: 'read', on: 'main', as: 'two' }, { do: 'type', on: 'Search tasks', text: '' }, { do: 'read', on: 'main', as: 'three' });
    const [one, two, three] = ['one', 'two', 'three'].map(name => new RegExp(`- ${name}: ([^]*?)(?=\\n- |\\n\\(t)`).exec(reply.s)?.[1] || '');
    ok('filtered', /Add labels/.test(one) && !/Fix login/.test(one), reply.s);
    ok('empty', /Nothing found/.test(two), reply.s);
    ok('all back', /Fix login/.test(three) && /Write docs/.test(three), reply.s);
  }],
  ['a look after typing waits as well', 'slowsearch', async ({ act, ok }) => {
    const reply = await act({ do: 'type', on: 'Search tasks', text: 'cache' }, { do: 'look' });
    ok('filtered', /Clean cache/.test(reply.s) && !/^(?!-).*Fix login/m.test(reply.s), reply.s);
  }],
  ['a change stays with the page it was made on', 'epics', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Edit epic' }, { do: 'click', on: { role: 'radio', text: 'Alpha' } }, { do: 'click', on: 'Save' }, { do: 'goto', url: '#2' }, { do: 'click', on: 'Edit epic' });
    ok('own values', /changed: Set epic: None -> Alpha/.test(reply.s), reply.s);
  }],
  ['a choice the page takes back is told, also when it draws the field anew', 'reverts', async ({ act, ok }) => {
    const reply = await act({ do: 'select', on: 'Timeframe', text: 'Never' }, { do: 'click', on: 'Store settings' });
    ok('told', /Timeframe shows "24 hours" again after .*Store settings/.test(reply.s) && !/-> Never/.test(reply.s), reply.s);
  }],
  ['rows named one or the other are all read', 'cards', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: { role: 'row', text: 'Lisinopril|Atorvastatin|Ibuprofen' } });
    ok('both', /Take 1 daily/.test(reply.s) && /Take 3 daily/.test(reply.s) && !/Take 2 daily[^]*\(t/.test(reply.s.split('(t')[0]), reply.s);
    ok('the missing one', /no row with "Ibuprofen"/.test(reply.s), reply.s);
  }],
  ['an icon is found by its guessed name with css', 'icons', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { css: 'button', text: 'star' } });
    ok('pressed', (await js('out.textContent')) === 'starred', reply.s);
  }],
  ['two names for one spot are no choice', 'icons', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: 'Research findings' });
    ok('pressed once', (await js('out.textContent')) === 'subject row ', reply.s);
  }],
  ['a click without effect does not stop mere reading', 'idle', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Home' }, { do: 'read', on: 'body' });
    ok('read', /Plan finished/.test(reply.s) && /no visible effect/.test(reply.s) && /Saved text/.test(reply.s), reply.s);
  }],
  ['the same read in a loop is printed once', 'long', async ({ act, ok }) => {
    const reply = await act({ do: 'each', of: ['a', 'b', 'c'], then: [{ do: 'read', on: 'main', as: 'it' }, { do: 'js', code: '1' }] });
    ok('once', (reply.s.match(/the same as the one above/g) || []).length === 2 && !/ran a script[^]*ran a script/.test(reply.s), reply.s);
  }],
];
