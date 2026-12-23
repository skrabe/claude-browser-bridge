const CHOICE = `<style>.trigger{cursor:pointer;border:1px solid #999;padding:6px;width:260px}.list{display:none;position:absolute;background:#fff;border:1px solid #999;width:260px;z-index:5}.list.open{display:block}.list div{padding:5px;cursor:pointer}</style>
<script>addEventListener('click', event => {
  const trigger = event.target.closest('.trigger');
  if (trigger) return trigger.parentElement.querySelector('.list').classList.toggle('open');
  const item = event.target.closest('.list [data-value]');
  if (!item) return;
  const box = item.closest('.box');
  box.querySelectorAll('.picked').forEach(each => each.classList.remove('picked', 'selected'));
  item.classList.add('picked', 'selected');
  box.querySelector('.shown').textContent = item.textContent.trim();
  box.querySelector('.list').classList.remove('open');
});</script>`;
const choice = (shown, items, picked) => `<div class=box><div class=trigger><span class=shown>${shown}</span> <span>▾</span></div><div class=list>${items.map((item, at) => `<div data-value="v${at}" class="${item === picked ? 'picked selected' : ''}">${item}</div>`).join('')}</div></div>`;
const BANKS = ['Harbor ****1200 (checking)', 'Summit ****3400 (savings)', 'Coastal ****5600 (checking)'];
const drugs = ['Fexofen 10 mg', 'Dolorin 200 mg', 'Zentra 5 mg', 'Calmid 25 mg'];
const flip = `<svg class="fold-arrow" width=12 height=12 viewBox="0 0 12 12"><path d="M2 4l4 4 4-4"/></svg>`;
const heart = (fill, d = 'M8 14L2 8a4 4 0 016-5 4 4 0 016 5z') => `<svg width=18 height=18 viewBox="0 0 16 16" fill="${fill}"><path d="${d}" stroke="#d33"/></svg>`;
const rail = (rows, style = '') => `<style>.rail{width:220px}.it{display:flex;gap:8px;padding:5px 12px;cursor:pointer;${style}}.it.in{padding-left:36px}.dot{width:10px;height:10px;background:#36c}</style><nav class=rail>${rows.map(([name, inner]) => `<div class="it${inner ? ' in' : ''}" onclick="void 0"><span class=dot></span><span>${name}</span></div>`).join('')}</nav>`;

export const pages = {
  choice: `<title>Transfer</title>${CHOICE}<h1>Move money</h1>
<div class=group><label class=form-label>From account <b>*</b></label>${choice(BANKS[0], BANKS, BANKS[0])}</div>
<div class=group><label class=form-label>Reason</label>${choice('Select reason...', ['Moved away', 'Too expensive'])}</div>
<div class=group style="display:flex"><span>Repeat</span>${choice('Weekly', ['Weekly', 'Monthly'], 'Weekly')}<div class=toggle-switch style="cursor:pointer;width:36px;height:20px;background:#aaa"></div></div>
<div class=group><label for=note>Note</label><input id=note value=rent></div>
<div class=box><button class=trigger>Actions ▾</button><div class=list><div data-value=a>Refund</div><div data-value=b>Cancel</div></div></div>
<label id=la>Plan</label><button role=combobox aria-labelledby=la aria-expanded=false aria-haspopup=listbox>Team <span aria-hidden=true>⌄</span></button>
<p id=lm>Size</p><div id=vm role=combobox tabindex=0 aria-haspopup=listbox aria-labelledby="lm vm" aria-expanded=false>Large</div>`,
  nochoice: `<title>Menus</title><style>.top{display:flex;gap:12px}.drop{display:none;position:absolute}.drop a{display:block}</style><nav class=top><div><button class=dropdown-toggle>Products ▾</button><div class=drop><a href=#a class=active>Boards</a><a href=#b>Charts</a></div></div><div><button>Save ▾</button><div class=drop><a href=#c>Save</a><a href=#d>Save as</a></div></div></nav>
<h1>Dashboard</h1><div class=card><div class=label>Orders today</div><div onclick="void 0" style="cursor:pointer">42 <i class="arrow-up"></i></div></div>`,
  rows: `<title>Medicines</title><style>.row{display:flex;justify-content:space-between;border-bottom:1px solid #ccc;padding:8px}</style><h1>Medicines</h1><div>${drugs.map(name => `<div class=row><div><div><span>Active</span></div><div>${name}</div><div>Take one tablet by mouth once daily in the morning with water</div><div>Last filled: Jan 8</div></div><div><div><button onclick="this.nextElementSibling.hidden=false">Actions</button><div hidden>shown</div></div><div><button onclick="const row=this.closest('.row');row.outerHTML=row.outerHTML.replace('Active','Paused')">Pause</button></div></div></div>`).join('')}</div>`,
  sidebar: `<title>Issue</title><h1>Issue 53</h1>${['Assignees', 'Labels', 'Milestone', 'Weight'].map(name => `<div class=field><div>${name} <button>Edit</button></div><div>None</div></div>`).join('')}`,
  tabs: `<title>Tabs</title><nav><button class=active>Feed</button><button>Employers</button></nav><main><h2>News</h2><div><button class=active>All</button><button>Employers</button><button>Intros</button></div></main>`,
  sections: `<title>Clinic</title><style>.head{display:flex;justify-content:space-between}</style><main><section><div class=head><div><h2>Vitals History</h2><p>3 records</p></div><button>Add vitals</button></div><div><table><tr><th>Date</th><th>BP</th></tr><tr><td>Feb 15</td><td>132/82</td></tr><tr><td>Feb 1</td><td>130/80</td></tr></table></div></section>
<section><div class=head><div><h2>Medicines</h2></div><button>Refill all</button></div><p>Nothing here yet</p></section>
<div class=panel><div class=panel-title>Authorized applications</div><div><div>Raycast read write <button>Revoke access</button></div><div>Zapier read <button>Revoke access</button></div></div></div>
<div class=panel><div class=panel-title>Sessions</div><div>Firefox on Linux <button>Sign out</button></div></div></main>`,
  prose: `<title>Prose</title><main><h1>Rivers</h1>${Array.from({ length: 12 }, (_, at) => `<p>The <a href="#r${at}">river ${at}</a> runs through the <a href="#v${at}">valley ${at}</a> and carries sand to the sea, where the old harbour used to be.</p>`).join('')}<p><a href="#all">All rivers</a></p><button>Share</button><button aria-label=Print><svg width=16 height=16></svg></button><label><input type=checkbox checked> Follow</label><input aria-label=Comment value="fine [e1] text"></main>`,
  grid: `<title>Payments</title><style>.line{display:grid;grid-template-columns:200px 120px 120px}</style><main><h1>Payments</h1><h2>Latest</h2><div>${[['Payee', 'Date', 'Amount'], ['Ana Horvat', '3 May', '$12'], ['Ivo Babic', '4 May', '$15'], ['Mia Kovac', '5 May', '$19']].map(cells => `<div class=line>${cells.map(cell => `<div>${cell}</div>`).join('')}</div>`).join('')}</div></main>`,
  plain: `<title>Plain</title><main><h1>Patient Wu</h1><h2>Problem List</h2><p>Asthma</p><h2>Latest Vitals</h2><p>120/80</p><button onclick="pop.hidden=false">Options</button></main><div id=pop hidden style="position:absolute;top:40px;left:300px;background:#fff;border:1px solid"><b>Choose a layout</b> <button>Wide</button> <button>Narrow</button></div>`,
  folds: `<title>Alerts</title><style>.head{display:flex;cursor:pointer;padding:6px}.toggle-switch{width:36px;height:20px;background:#aaa;border-radius:9px;cursor:pointer}.toggle-switch.on{background:#36c}.disabled{pointer-events:none;opacity:.5}.line{display:flex;gap:9px}</style><main><h2>Alerts</h2>${['Email', 'Slack', 'Phone'].map((name, at) => `<div class=channel><div class=head data-action=toggleExpand onclick="const body=this.nextElementSibling;body.style.display=body.style.display==='none'?'block':'none'"><span>${name}</span>${flip}</div><div class=channel-body style="display:${at < 2 ? 'block' : 'none'}"><div class="${at === 1 ? 'disabled' : ''}">${['Mentions', 'Comments'].map((label, row) => `<div class="line toggle-row"><span>${label}</span><div class="toggle-switch${row ? '' : ' on'}${at === 1 ? ' disabled' : ''}" onclick="this.classList.toggle('on')"><div class=toggle-knob></div></div></div>`).join('')}</div>${at ? '' : '<h4>Delivery</h4><div class=line><span>At once</span><div class="toggle-switch on" onclick="void 0"></div></div>'}</div></div>`).join('')}</main>`,
  cards: `<title>Cards</title><style>.card{cursor:pointer;padding:8px}</style><main><div class=card onclick="void 0">Annual report <i class="arrow-right"></i></div><p>The report of the year.</p><details><summary>More</summary><button>Inside</button></details><details open><summary>Less</summary><button>Within</button></details></main>`,
  feed: `<title>Feed</title><main><h1>Feed</h1>${[['Ana', 1, 0], ['Ivo', 0, 1], ['Mia', 0, 0]].map(([name, liked, kept]) => `<article><h3>${name}</h3><button class="act ${liked ? 'liked' : ''}">${heart(liked ? '#d33' : 'none')} 12</button><button class="act ${kept ? 'bookmarked' : ''}" title=Bookmark>${heart(kept ? '#36c' : 'none', 'M4 2h8v12l-4-3-4 3z')}</button><button class="saved" title=Share>${heart('none', 'M2 8h12')}</button></article>`).join('')}<button class=star data-testid=mail-star-1>☆</button><button class=close>×</button></main>`,
  axes: `<title>Font</title><style>.row{display:flex;gap:8px}</style><h1>Font</h1>${[['Weight', 100, 900, 450], ['Slant', -10, 0, -5]].map(([name, low, high, now]) => `<div class=axis><div class=axis-top><span>${name}</span></div><div class=axis-control><div class=row><input type=range min=${low} max=${high} value=${now}><input type=text value=${now} size=5></div><div class=range><span>${low}</span> <span>${high}</span></div></div></div>`).join('')}<div class=row><label>Indent</label><div><div><input type=text value=4 size=4><span>px</span></div></div></div>`,
  nested: `<title>Mail</title>${rail([['Inbox'], ['Work'], ['Projects', 1], ['Meetings', 1], ['Personal'], ['Family', 1]])}`,
  centred: `<title>Centred</title>${rail([['Home'], ['A much longer name'], ['Mid name'], ['Us'], ['Contact']], 'justify-content:center')}<div style="width:200px">${['Copy', 'Paste it here', 'Cut'].map((name, at) => `<button style="display:block;width:200px;text-align:left">${at === 1 ? '' : heart('none')}${name}</button>`).join('')}</div>`,
};

const readOf = text => text.split('\nRead:\n')[1]?.split(/\n\(t\d+\) /)[0] || '';
const lineWith = (text, words) => text.split('\n').find(line => line.includes(words)) || '';
const indent = line => line.length - line.trimStart().length;
export const cases = [
  ['a custom dropdown reads as one, with label, value and options', 'choice', async ({ first, ok }) => {
    ok('value', /dropdown "From account \*" = "Harbor \*{4}1200 \(checking\)" other options: Summit \*{4}3400 \(savings\) \| Coastal/.test(first.s), first.s);
    ok('beside a switch', /dropdown "Repeat" = "Weekly" other options: Monthly/.test(first.s) && !/switch "Weekly/.test(first.s), first.s);
    ok('the label once', !/^\s*From account \*$/m.test(first.s), first.s);
    ok('nothing chosen yet', /dropdown "Reason" hint "Select reason\.\.\." options: Moved away \| Too expensive/.test(first.s), first.s);
    ok('a menu of actions stays a button', /button "Actions ▾"/.test(first.s), first.s);
    ok('marked ones too', /combobox "Plan" = "Team"/.test(lineWith(first.s, '"Plan"')) && /combobox "Size" = "Large"/.test(first.s), first.s);
  }],
  ['a custom dropdown can be named by label or value', 'choice', async ({ act, js, ok }) => {
    const shown = at => js(`document.querySelectorAll(".shown")[${at}].textContent`);
    const one = await act({ do: 'select', on: 'From account', text: 'Summit' });
    ok('by label', /Summit/.test(await shown(0)), one.s);
    ok('the reply shows it', /dropdown "From account \*" = "Summit/.test(one.s), one.s);
    const two = await act({ do: 'select', on: { text: 'Reason', role: 'dropdown' }, text: 'Moved away' });
    ok('by role', (await shown(1)) === 'Moved away', two.s);
    const three = await act({ do: 'click', on: { text: 'Moved away' } }, { do: 'click', on: { text: 'Too expensive' } });
    ok('by value', (await shown(1)) === 'Too expensive', three.s);
    const four = await act({ do: 'click', on: { text: 'From account', role: 'clickable' } }, { do: 'click', on: { text: 'Coastal' } });
    ok('clicked by label', /Coastal/.test(await shown(0)), four.s);
  }],
  ['menus and figures are not called dropdowns', 'nochoice', async ({ first, ok }) => ok('none', !/dropdown "/.test(first.s), first.s)],
  ['repeated controls name their row by its first own words', 'rows', async ({ first, act, ok }) => {
    for (const name of drugs) ok(name, new RegExp(`button "Actions" in "${name}"\\s*$`, 'm').test(first.s), first.s);
    const reply = await act({ do: 'click', on: { text: 'Pause', near: 'Zentra 5 mg' } });
    ok('in the list of changes', /button "Pause"[^\n]* in "Zentra 5 mg"/.test(reply.s.split('Changes on screen')[1] || ''), reply.s);
    const next = await act({ do: 'click', on: { text: 'Actions', in: 'Calmid 25 mg' } });
    ok('usable', /shown/.test(next.s) && !/Stopped/.test(next.s), next.s);
  }],
  ['the edit buttons of a list of fields', 'sidebar', async ({ first, ok }) => ok('milestone', /Milestone \[e\d+\] button "Edit"(\n| in "Milestone")/.test(first.s), first.s)],
  ['a neighbouring button is not taken for the section', 'tabs', async ({ first, ok }) => {
    ok('not a button', !/ in "(All|Feed|Employers)"/.test(first.s), first.s);
    ok('the heading', /button "Employers" in "News"/.test(first.s), first.s);
  }],
  ['a heading reads as its whole section', 'sections', async ({ act, ok }) => {
    const table = await act({ do: 'read', on: 'Vitals History' });
    ok('table', /Feb 15 \| 132\/82/.test(readOf(table.s)) && /Feb 1 \| 130/.test(readOf(table.s)), table.s);
    ok('ends there', !/Refill|Nothing here/.test(readOf(table.s)), table.s);
    const titled = await act({ do: 'read', on: 'Authorized applications' });
    ok('a title that is no heading', /Raycast/.test(readOf(titled.s)) && /Zapier/.test(readOf(titled.s)) && !/Firefox/.test(readOf(titled.s)), titled.s);
    ok('ids', (readOf(titled.s).match(/\[e\d+\] Revoke access/g) || []).length === 2, titled.s);
    const id = /Zapier read \[(e\d+)\]/.exec(readOf(titled.s))?.[1];
    ok('usable', /Plan finished/.test((await act({ do: 'hover', on: id })).s), titled.s);
    const last = await act({ do: 'read', on: { text: 'Medicines', role: 'heading' } });
    ok('the last one', /Nothing here yet/.test(readOf(last.s)) && !/Vitals/.test(readOf(last.s)), last.s);
  }],
  ['ids in a read stay few in prose and are never made by the page', 'prose', async ({ act, js, ok }) => {
    const reply = await act({ do: 'read', on: 'main', as: 'all' });
    const text = readOf(reply.s);
    ok('no ids inside sentences', !/The \[e\d+\]/.test(text) && /The river 3 runs/.test(text), text);
    ok('ids', /\[e\d+\] All rivers/.test(text) && /\[e\d+\] Share/.test(text) && /\[e\d+\] Print/.test(text) && /\[e\d+\] \[x\] Follow/.test(text), text);
    ok('forged', /fine \(e1\) text/.test(text), text);
    await act({ do: 'read', on: 'main', as: 'all' }, { do: 'type', on: 'Comment', text: '{{all}}' });
    ok('not typed', !/e\d+\]/.test(await js('document.querySelector("[aria-label=Comment]").value')), await js('document.querySelector("[aria-label=Comment]").value'));
  }],
  ['a grid drawn from blocks reads as a table', 'grid', async ({ act, ok }) => {
    const reply = await act({ do: 'read', on: 'table' });
    ok('rows', /Ivo Babic/.test(readOf(reply.s)) && /not marked as a table|marked as a table/.test(reply.s), reply.s);
  }],
  ['a read of what is not there tells what is', 'plain', async ({ act, ok }) => {
    const none = await act({ do: 'read', on: 'table' });
    ok('sections', /no table/.test(none.s) && /Problem List/.test(none.s.split('\n')[0]) && /Latest Vitals/.test(none.s.split('\n')[0]), none.s);
    const dialog = await act({ do: 'click', on: 'Options' }, { do: 'read', on: 'dialog' });
    ok('what came up', /Choose a layout/.test(readOf(dialog.s)) && !/Asthma/.test(readOf(dialog.s)), dialog.s);
  }],
  ['folding sections show their state and hold their switches', 'folds', async ({ first, act, ok }) => {
    ok('states', /"Email" expanded/.test(first.s) && /"Slack" expanded/.test(first.s) && /"Phone" collapsed/.test(first.s), first.s);
    ok('named', /"Mentions" on[^\n]* in "Email"/.test(first.s) && /"Mentions" on[^\n]*disabled[^\n]* in "Slack"/.test(first.s) && /"Comments" off[^\n]*disabled/.test(first.s), first.s);
    ok('not by the later heading', !/"(Mentions|Comments)"[^\n]* in "Delivery"/.test(first.s), first.s);
    ok('inside it', indent(lineWith(first.s, 'switch "Mentions"')) > indent(lineWith(first.s, '"Email" expanded')), first.s);
    const read = await act({ do: 'read', on: 'Slack' });
    ok('read', /Mentions\s+\[e\d+\] \[x\]\s+Comments\s+\[e\d+\] \[ \]/.test(readOf(read.s)) && !/^\s*\[e\d+\]\s*$/m.test(readOf(read.s)) && !/Delivery/.test(readOf(read.s)), read.s);
    const reply = await act({ do: 'click', on: 'Phone' });
    ok('opened', /"Phone" expanded/.test(reply.s), reply.s);
    const held = await act({ do: 'check', on: { text: 'Comments', in: 'Phone' } });
    ok('in', !/Stopped/.test(held.s) && /"Comments" on[^\n]* in "Phone"/.test(held.s), held.s);
  }],
  ['a card with an arrow is no folding section', 'cards', async ({ first, ok }) => {
    ok('card', !/"Annual report" (expanded|collapsed)/.test(first.s), first.s);
    ok('details', /"More" collapsed/.test(first.s) && /"Less" expanded/.test(first.s) && indent(lineWith(first.s, 'Within')) > indent(lineWith(first.s, 'Less')), first.s);
  }],
  ['liked and saved show when class and drawing agree', 'feed', async ({ first, ok }) => {
    ok('liked', (first.s.match(/marked "liked"/g) || []).length === 1 && /button "12" marked "liked"[^\n]*in "Ana"/.test(first.s), first.s);
    ok('kept', (first.s.match(/marked "bookmarked"/g) || []).length === 1, first.s);
    ok('no more', !/marked "saved"/.test(first.s), first.s);
    ok('a sign tells its name', /button "☆" \(maybe "mail star"\)/.test(first.s) && /button "×"\s*$/m.test(first.s), first.s);
  }],
  ['sliders and fields take the label, not their limits or unit', 'axes', async ({ first, act, js, ok }) => {
    ok('slider', /slider "Weight" = "450" \(100 to 900\)/.test(first.s) && /textbox "Slant" = "-5"/.test(first.s), first.s);
    ok('unit', /textbox "Indent" = "4"/.test(first.s), first.s);
    await act({ do: 'type', on: { text: 'Weight', role: 'textbox' }, text: '700' });
    ok('typed', (await js('document.querySelectorAll("[type=text]")[0].value')) === '700');
  }],
  ['nested items are set in', 'nested', async ({ first, ok }) => {
    const at = name => indent(lineWith(first.s, `"${name}"`));
    ok('levels', at('Projects') === at('Work') + 1 && at('Meetings') === at('Projects') && at('Personal') === at('Work') && at('Family') === at('Personal') + 1 && at('Inbox') === at('Work'), first.s);
  }],
  ['centred items and missing icons are no nesting', 'centred', async ({ first, ok }) => {
    const levels = ['Home', 'A much longer name', 'Mid name', 'Us', 'Contact'].map(name => indent(lineWith(first.s, `"${name}"`)));
    const buttons = ['Copy', 'Paste it here', 'Cut'].map(name => indent(lineWith(first.s, `"${name}"`)));
    ok('flat', new Set(levels).size === 1 && new Set(buttons).size === 1, first.s);
  }],
];
