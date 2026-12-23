const month = (name, shift, off) => `<table role=grid aria-label="${name}"><tr>${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => `<th>${d}</th>`).join('')}</tr>${Array.from({ length: 5 }, (_, w) => `<tr>${Array.from({ length: 7 }, (_, d) => { const n = w * 7 + d + 1; return n > 31 ? '<td></td>' : `<td><button ${off(n) ? 'disabled' : ''} aria-label="${n} ${name}" onclick="said.textContent=this.getAttribute('aria-label')">${n}</button></td>`; }).join('')}</tr>`).join('')}</table>`;
const long = n => `/catalog/section/item?id=${n}&session=8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c&ref=home_page_recommendations_widget_${n}`;
const tools = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Image', 'Table', 'Quote', 'Rule', 'Undo', 'Redo', 'Left', 'Centre', 'Right', 'Justify', 'Bullets', 'Numbers', 'Indent', 'Outdent', 'Clear', 'Print', 'Zoom in', 'Zoom out', 'Find', 'Replace', 'Comment', 'Share', 'Spelling', 'Emoji'];
export const pages = {
  calendar: `<title>Calendar</title><style>table{display:inline-table}</style><h1>Dates</h1>${month('January 2027', 0, n => n < 29)}${month('February 2027', 0, n => n > 6)}<p id=said></p>`,
  toolbar: `<title>Toolbar</title><div role=toolbar aria-label=Format>${tools.map(t => `<button aria-label="${t}" aria-pressed=false onclick="this.setAttribute('aria-pressed','true');said.textContent='${t} on'">${t[0]}</button>`).join('')}</div><h1>Document</h1>${tools.map(t => `<p>${t} is described here in a sentence that is long enough to matter.</p>`).join('')}<p id=said></p>`,
  links: `<title>Links</title><h1>Goods</h1>${Array.from({ length: 24 }, (_, i) => `<p><a href="${long(i)}">Item ${i}</a> <span>${i} EUR</span></p>`).join('')}`,
  swap: `<title>Swap</title><nav>${tools.slice(0, 14).map(t => `<a href="#${t}">${t}</a> `).join('')}</nav><main id=m>${Array.from({ length: 25 }, (_, i) => `<p>Old line ${i} about the first subject</p>`).join('')}</main><button onclick="m.innerHTML=Array.from({length:22},(_,i)=>'<p>New line '+i+' about the second subject</p>').join('')">Next subject</button>`,
  options: `<title>Options</title><label>Country <select>${Array.from({ length: 200 }, (_, i) => `<option>Country number ${i}</option>`).join('')}</select></label><div role=listbox aria-label=Hours>${Array.from({ length: 48 }, (_, i) => `<div role=option aria-disabled=${i < 40} tabindex=-1>${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}</div>`).join('')}</div>`,
};
export const cases = [
  ['a calendar tells its disabled days in short', 'calendar', async ({ first, act, js, ok }) => {
    ok('short', first.s.length < 1500, `${first.s.length}\n${first.s}`);
    ok('free days have ids', (first.s.match(/\[e\d+\]/g) || []).length >= 9, first.s);
    ok('says which are off', /28 disabled: 1 January 2027/.test(first.s), first.s);
    const no = await act({ do: 'click', on: { text: '5 January 2027' } });
    ok('disabled day refused', /disabled/.test(no.s), no.s.slice(0, 200));
    const yes = await act({ do: 'click', on: { text: '30 January 2027' } });
    ok('free day', (await js('said.textContent')) === '30 January 2027', yes.s);
  }],
  ['a toolbar click does not list the page again', 'toolbar', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Bold', role: 'button' } });
    ok('short', reply.s.length < 700, `${reply.s.length}\n${reply.s}`);
    ok('shows the state', /Bold" pressed/.test(reply.s), reply.s);
  }],
  ['long addresses are not repeated', 'links', async ({ act, ok, call }) => {
    const read = await act({ do: 'read', on: 'main', links: true });
    ok('short', read.s.length < 4200, read.s.length);
    ok('addresses still whole once or usable', /item\?id=3/.test(read.s), read.s.slice(0, 800));
  }],
  ['a page that changed a lot keeps what stayed out', 'swap', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Next subject' } });
    ok('new text', /New line 0/.test(reply.s) && /New line 21/.test(reply.s), reply.s);
    ok('no unchanged links', !/"Bold"/.test(reply.s), reply.s);
  }],
  ['long option lists', 'options', async ({ first, ok }) => {
    ok('short', first.s.length < 1100, `${first.s.length}\n${first.s}`);
  }],
];
