const icon = '<svg width=16 height=16 viewBox="0 0 16 16"><path d="M2 8h12"/></svg>';
const lots = Array.from({ length: 30 }, (_, i) => `<div class=person onclick="void 0"><div><span>Participant</span> <span>Participant</span></div><button>Participant ${i + 1}</button></div>`).join('');
export const pages = {
  beside: `<title>Beside</title><style>.r{display:flex;gap:8px;align-items:center;padding:6px}button{width:30px;height:26px}</style><h1>Editor</h1>
<div class=r><button onclick="said.textContent='load'">${icon}</button><span>Load</span></div>
<div class=r><span>Volume down</span><button onclick="said.textContent='down'" class="css-1x2y3z">${icon}</button></div>
<div class=r><button data-testid="btn-17" onclick="said.textContent='export'">${icon}</button><div>Export file</div></div>
<div class=r><div role=button tabindex=0 onclick="said.textContent='reload'" style="cursor:pointer;width:24px;height:24px">${icon}</div><label>Reload all</label></div><p id=said></p>`,
  synonyms: `<title>Synonyms</title><h1>Shop</h1><input role=combobox aria-label="Search products" aria-expanded=false><label>City <input list=c></label><datalist id=c><option>Zagreb</datalist><label>Age <input type=number></label><label><input type=checkbox> Express</label><button role=switch aria-checked=false aria-label=Alerts onclick="this.setAttribute('aria-checked',this.getAttribute('aria-checked')!=='true')">x</button><button aria-haspopup=menu>More</button><a href=#x role=button>Go on</a><div role=menuitemradio tabindex=0 aria-checked=false onclick="this.setAttribute('aria-checked','true')">Compact</div><button role=tab aria-selected=false onclick="this.setAttribute('aria-selected','true')">Reviews</button><label>Notes <textarea></textarea></label><div role=spinbutton tabindex=0 aria-label=Guests aria-valuenow=2 aria-valuemin=1 aria-valuemax=9 onkeydown="const n=+this.getAttribute('aria-valuenow')+({ArrowUp:1,ArrowDown:-1}[event.key]||0);this.setAttribute('aria-valuenow',n);this.textContent=n">2</div>`,
  find: `<title>Find</title><style>.person{cursor:pointer;padding:4px;border-bottom:1px solid #ddd}</style><h1>People</h1><div id=all onclick="void 0" style="cursor:pointer">${lots}</div><button style="width:0;height:0;padding:0;border:0;overflow:hidden">Participant ghost</button><div style="height:0;overflow:hidden"><button>Participant folded</button></div><button style="position:absolute;left:-9999px">Participant far</button>`,
  radios: `<title>Radios</title><style>label.o{display:flex;gap:8px;cursor:pointer;padding:8px;border:1px solid #aaa;width:300px;margin:4px}.wrap{cursor:pointer;padding:8px;width:300px;border:1px solid #aaa;margin:4px}</style><h1>Delivery</h1>
${['Home', 'Office', 'Locker'].map(n => `<label class=o><input type=radio name=a>${n}</label>`).join('')}
${['Slow', 'Fast'].map((n, i) => `<div class=wrap onclick="this.querySelector('input').checked=true"><input type=radio name=b id=b${i}><label for=b${i}>${n}</label> <span>${i ? '2 days' : '9 days'}</span></div>`).join('')}
${['Gift wrap', 'Receipt'].map((n, i) => `<div class=wrap onclick="this.querySelector('input').click()"><input type=checkbox aria-label="${n}" onclick="event.stopPropagation()"> <span style="cursor:pointer">${n}</span></div>`).join('')}`,
};
export const cases = [
  ['icon buttons by the text beside them', 'beside', async ({ act, js, ok, first }) => {
    for (const [text, said] of [['Load', 'load'], ['Volume down', 'down'], ['Export file', 'export'], ['Reload all', 'reload']]) {
      const reply = await act({ do: 'click', on: { text } });
      ok(text, (await js('said.textContent')) === said, `${await js('said.textContent')} | ${reply.s.slice(0, 300)}`);
      const typed = await act({ do: 'click', on: { text, role: 'button' } });
      ok(text + ' as button', !/Stopped/.test(typed.s), typed.s.slice(0, 300));
    }
  }],
  ['near-synonym roles', 'synonyms', async ({ act, js, ok }) => {
    const tries = [
      ['type', { text: 'Search products', role: 'searchbox' }], ['type', { text: 'Search products', role: 'textbox' }], ['type', { role: 'searchbox' }], ['type', { text: 'City', role: 'textbox' }], ['type', { text: 'City', role: 'combobox' }],
      ['type', { text: 'Notes', role: 'textarea' }], ['type', { text: 'Notes', role: 'input' }], ['type', { text: 'City', role: 'field' }], ['check', { text: 'Alerts', role: 'checkbox' }], ['check', { text: 'Express', role: 'switch' }], ['check', { text: 'Alerts', role: 'toggle' }],
      ['click', { text: 'More', role: 'menu button' }], ['click', { text: 'More', role: 'combobox' }], ['click', { text: 'Go on', role: 'link' }], ['click', { text: 'Reviews', role: 'button' }], ['click', { text: 'Compact', role: 'radio' }], ['click', { text: 'Compact', role: 'menuitem' }], ['click', { text: 'Reviews', role: 'link' }],
    ];
    for (const [kind, on] of tries) {
      const reply = await act({ do: kind, on, ...(kind === 'type' ? { text: 'x' } : {}) });
      ok(kind + ' ' + JSON.stringify(on), !/Stopped/.test(reply.s), reply.s.slice(0, 200));
    }
    const age = await act({ do: 'type', on: { text: 'Age', role: 'textbox' }, text: '41' }, { do: 'type', on: { text: 'Guests', role: 'spinbutton' }, text: '5' });
    ok('numbers', (await js('document.querySelector("[type=number]").value+document.querySelector("[role=spinbutton]").textContent')) === '415', age.s);
  }],
  ['find leaves out containers and what has no area', 'find', async ({ find, ok }) => {
    const reply = await find('Participant 7');
    ok('one line', reply.s.split('\n').filter(line => /^\[/.test(line)).length === 1, reply.s.slice(0, 900));
    const all = await find('Participant');
    ok('no ghosts', !/ghost|folded|far/.test(all.s), all.s.slice(-300));
    ok('no repeated words', !/Participant Participant/.test(all.s), all.s.slice(0, 400));
    ok('short', all.s.length < 3000, all.s.length);
  }],
  ['one entry per radio', 'radios', async ({ first, act, js, ok }) => {
    ok('no clickable', !/clickable/.test(first.s), first.s);
    ok('ids', (first.s.match(/\[e\d+\]/g) || []).length === 7, first.s);
    const reply = await act({ do: 'click', on: { text: 'Office' } }, { do: 'click', on: { text: 'Fast' } }, { do: 'check', on: { text: 'Gift wrap' } });
    ok('picked', (await js('[...document.querySelectorAll("input")].map(x=>+x.checked).join("")')) === '0100110', (await js('[...document.querySelectorAll("input")].map(x=>+x.checked).join("")')) + reply.s);
  }],
];
