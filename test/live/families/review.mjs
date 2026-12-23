const out = `<p id=out>-</p><script>const hits=[];const hit=t=>{hits.push(t);out.textContent=hits.join()}</script>`;
export const pages = {
  sex: `<title>sex</title>${out}<form onsubmit="hit(new FormData(this).get('sex'));return false"><fieldset><legend>Sex</legend><label><input type=radio name=sex value=Male>Male</label><label><input type=radio name=sex value=Female checked>Female</label></fieldset><button>Next</button></form>`,
  rows: `<title>rows</title>${out}<ul>${[1, 2, 3, 4, 5].map(n => `<li>Row ${n} <button ${n === 3 ? 'disabled id=third' : ''} onclick="hit(${n})">Approve</button></li>`).join('')}</ul><button onclick="hit('after')">Finish</button><button onclick="third.disabled=false">Unlock</button>`,
  rounds: `<title>rounds</title>${out}<button id=b onclick="hit(hits.length+1);if(hits.length===2)b.disabled=true">More</button><button onclick="hit('after')">Finish</button><button onclick="b.disabled=false;b.onclick=()=>hit(hits.length+1)">Unlock</button>`,
  watcher: `<title>watcher</title>${out}<button onclick="hit('save')">Save</button><button onclick="hit('next')">Next</button><p>Popup here</p><button disabled id=c onclick="hit('closed')">Close popup</button><button onclick="c.disabled=false">Unlock</button>`,
  twice: `<title>twice</title>${out}<form onsubmit="return false"><label><input type=checkbox>Terms</label><label><input type=checkbox>Weekly mail</label><button>Send</button></form>`,
  comment: `<title>comment</title>${out}<form onsubmit="hit('sent '+t.value);const li=document.createElement('li');li.textContent=t.value;list.append(li);return false"><label>Comment <textarea id=t></textarea></label><button>Post</button></form><ul id=list></ul>`,
  cleared: `<title>cleared</title>${out}<form onsubmit="hit('sent '+t.value);const li=document.createElement('li');li.textContent=t.value;list.append(li);t.value='';return false"><label>Comment <textarea id=t></textarea></label><button>Post</button></form><ul id=list></ul>`,
  saved: `<title>saved</title>${out}<form onsubmit="hit('sent');m.textContent='Saved '+new Date().toLocaleTimeString();return false"><label>Name <input id=t></label><button>Save</button></form><p id=m></p>`,
  phones: `<title>phones</title>${out}<label>Code <select id=s style="width:2px;height:2px"><option value=44>UK<option value=1>United States<option value=1>Canada</select></label>`,
};
export const cases = [
  ['a radio button whose name holds the answer is not taken for it', 'sex', async ({ act, js, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Sex', a: 'Male' }], next: 'Next' });
    ok('Male, once', (await js('hits.join()')) === 'Male', reply.s);
  }],
  ['a loop that stopped goes on with the rows that are left', 'rows', async ({ act, call, js, ok }) => {
    const stopped = await act({ do: 'each', on: { role: 'button', text: 'Approve' }, then: [{ do: 'click', on: '$it' }] }, { do: 'click', on: 'Finish' });
    const reply = await call('act', { resume: 'retry', steps: [{ do: 'click', on: 'Unlock' }] });
    ok('all rows', (await js('hits.join()')) === '1,2,3,4,5,after', stopped.s + reply.s + (await js('hits.join()')));
  }],
  ['a repeat that stopped does the rounds that are left', 'rounds', async ({ act, call, js, ok }) => {
    const stopped = await act({ do: 'repeat', times: 5, then: [{ do: 'click', on: 'More' }] }, { do: 'click', on: 'Finish' });
    const reply = await call('act', { resume: 'retry', steps: [{ do: 'click', on: 'Unlock' }] });
    ok('five rounds', (await js('hits.join()')) === '1,2,3,4,5,after', stopped.s + reply.s + (await js('hits.join()')));
  }],
  ['the step a watch interrupted is not lost when the watch fails', 'watcher', async ({ call, js, ok }) => {
    const stopped = await call('act', { watch: [{ see: 'Popup here', then: [{ do: 'click', on: 'Close popup' }] }], steps: [{ do: 'click', on: 'Save' }, { do: 'click', on: 'Next' }] });
    await js('c.disabled=false');
    const reply = await call('act', { resume: 'retry' });
    ok('saved, then next', /save,next$/.test(await js('hits.join()')), stopped.s + reply.s + (await js('hits.join()')));
  }],
  ['an answer that matched no field is named although another had the same value', 'twice', async ({ act, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Terms', a: 'yes' }, { q: 'Newsletter', a: 'yes' }] });
    ok('told', /no field matched: "Newsletter"/.test(reply.s), reply.s);
  }],
  ['of two options with one value the named one is chosen', 'phones', async ({ act, js, ok }) => {
    const reply = await act({ do: 'select', on: { css: '#s' }, text: 'Canada' });
    ok('Canada', (await js('s.selectedIndex')) === 2, reply.s + (await js('s.selectedIndex')));
  }],
  ...['comment', 'cleared', 'saved'].map(page => [`a form that stays on the page is sent once (${page})`, page, async ({ act, js, ok }) => {
    const reply = await act({ do: 'form', answers: [{ q: 'Comment|Name', a: 'Hello' }], next: 'Post|Save' });
    ok('once, and told', (await js('hits.length')) === 1 && /not pressed again/.test(reply.s), (await js('hits.length')) + reply.s);
  }]),
];
