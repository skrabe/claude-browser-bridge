import fs from 'node:fs';
for (const n of ['one', 'two']) fs.writeFileSync(`/tmp/hands-${n}.txt`, n);
const one = '/tmp/hands-one.txt';
const two = '/tmp/hands-two.txt';
const names = `<p id=said></p><script>const tell=files=>said.textContent='got '+[...files].map(f=>f.name).join('+')</script>`;
export const pages = {
  child: `<title>Child</title><h1>Child window</h1><button onclick="opener&&opener.got('ok');window.close()">Allow</button>`,
  popup: `<title>Popup</title><h1>Parent</h1><button onclick="window.open('/windows/child','x','width=400,height=300')">Sign in with popup</button><button onclick="const w=window.open('','y','width=400,height=300');setTimeout(()=>w.location='/windows/child',500)">Blank first</button><button onclick="setTimeout(()=>window.open('/windows/child'),600)">Later</button><a href="/windows/child" target=_blank rel=opener>New tab link</a><p id=said></p><script>got=x=>said.textContent='answer '+x</script>`,
  printpop: `<title>Shop</title><h1>Shop</h1><button onclick="window.open('/windows/receipt')">Print receipt</button><button onclick="n.textContent=+n.textContent+1">Count</button><p id=n>0</p>`,
  emptied: `<title>Emptied</title><button onclick="document.open()">Empty</button>`,
  receipt: `<title>Receipt</title><h1>Receipt 41</h1><p>Total 12,50</p><script>onload=()=>{print();document.body.append('printed')}</script>`,
  print: `<title>Print</title><h1>Invoice</h1><button onclick="print();said.textContent='after print'">Print</button><p id=said></p>`,
  leave: `<title>Leave</title><h1>Draft</h1><input aria-label=Text oninput="window.dirty=1"><a href="/windows/child">Go away</a><script>addEventListener('beforeunload',e=>{if(window.dirty){e.preventDefault();e.returnValue='x'}})</script>`,
  dialogs: `<title>Dialogs</title><button onclick="alert('Hello there');said.textContent='alerted'">Alert</button><button onclick="said.textContent='confirm '+confirm('Delete it?')">Confirm</button><button onclick="said.textContent='prompt '+prompt('Your name?','Ana')">Prompt</button><p id=said></p>`,
  full: `<title>Full</title><div id=f style="background:#fff"><button onclick="document.fullscreenElement?document.exitFullscreen():f.requestFullscreen()">Fullscreen</button><button onclick="said.textContent='inside'">Inside</button><p id=said></p></div>`,
  files: `<title>Files</title><h1>Upload</h1><input type=file id=a multiple hidden onchange="tell(this.files)"><button onclick="a.click()">Choose files</button><button onclick="const i=document.createElement('input');i.type='file';i.onchange=()=>tell(i.files);i.click()">Attach one</button>${names}`,
  label: `<title>Label</title><label style="border:1px dashed;padding:20px;display:inline-block;cursor:pointer">Drop or pick a photo<input type=file style="display:none" multiple onchange="tell(this.files)"></label>${names}`,
  zone: `<title>Zone</title><div id=z style="border:2px dashed;padding:50px;width:300px">Drop files here</div>${names}<script>z.ondragenter=e=>{e.preventDefault();window.over=1};z.ondragover=e=>e.preventDefault();z.ondrop=e=>{e.preventDefault();if(over)tell(e.dataTransfer.files)}</script>`,
  zonelate: `<title>Zone</title><div id=z style="height:300px;border:1px solid">Message list</div>${names}<script>document.addEventListener('dragenter',e=>{if(!document.querySelector('#o')&&[...e.dataTransfer.types].includes('Files')){const o=document.createElement('div');o.id='o';o.textContent='Release to upload';o.style='position:fixed;inset:0;background:#fffc';o.ondragover=x=>x.preventDefault();o.ondrop=x=>{x.preventDefault();tell(x.dataTransfer.files);o.remove()};document.body.append(o)}});document.addEventListener('dragover',e=>e.preventDefault())</script>`,
};
const allow = text => async ({ act, js, ok }) => {
  const reply = await act({ do: 'click', on: { text } }, { do: 'click', on: { text: 'Allow' } });
  await new Promise(done => setTimeout(done, 300));
  ok('answered', (await js('said.textContent')) === 'answer ok', reply.s);
  const back = await act({ do: 'read', on: 'main' });
  ok('back on the parent', /Parent/.test(back.s) && !back.err, back.s);
};
export const cases = [
  ['a page written into its own address', 'child', async ({ open, act, ok }) => {
    const reply = await open('data:text/html,<h1>Hello</h1><button onclick="this.textContent=1+1">Press</button>');
    ok('it opens', /Hello/.test(reply.s), reply.s);
    ok('and works', /button "2"/.test((await act({ do: 'click', on: 'Press' })).s));
  }],
  ['scripts see the page\'s own variables', 'popup', async ({ act, ok }) => {
    const reply = await act({ do: 'js', code: 'typeof got' });
    ok('function', /script: function/.test(reply.s), reply.s);
  }],
  ['going back from a page with unsaved text', 'leave', async ({ act, ok, HOME }) => {
    const reply = await act({ do: 'goto', url: HOME + '/windows/print' }, { do: 'goto', url: HOME + '/windows/leave' }, { do: 'type', on: { text: 'Text' }, text: 'hi' }, { do: 'back' });
    ok('went back', /# Invoice/.test(reply.s), reply.s);
  }],
  ['popup window that closes itself', 'popup', allow('Sign in with popup')],
  ['popup that starts blank', 'popup', allow('Blank first')],
  ['popup that opens late', 'popup', allow('Later')],
  ['link to a new tab', 'popup', allow('New tab link')],
  ['a page emptied by its own script', 'emptied', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: 'Empty' });
    ok('answered', /Plan finished/.test(reply.s) && reply.ms < 9000, reply.ms + reply.s);
  }],
  ['a page that prints by itself', 'printpop', async ({ act, open, js, ok, HOME }) => {
    const reply = await act({ do: 'click', on: 'Print receipt' });
    ok('the window is read and saved', /Receipt 41/.test(reply.s) && /saved as \/tmp\/print-\w+\/Receipt/.test(reply.s), reply.s);
    const direct = await open(HOME + '/windows/receipt');
    ok('opened directly', /Receipt 41/.test(direct.s) && /saved as/.test(direct.s), direct.s);
    const later = await act({ do: 'read', on: 'main' });
    ok('saved once', !/saved as/.test(later.s), later.s);
    await new Promise(done => setTimeout(done, 2700));
    ok('print is given back', (await js('String(print)', '/windows/receipt')).includes('native code'));
  }],
  ['print', 'print', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Print' } });
    ok('one file', reply.s.split('saved as').length === 2, reply.s);
    ok('carries on', (await js('said.textContent')) === 'after print', reply.s);
    const file = /saved as (\S+\.pdf)/.exec(reply.s)?.[1];
    ok('a PDF', !!file && fs.readFileSync(file).subarray(0, 4).toString() === '%PDF', reply.s);
    await new Promise(done => setTimeout(done, 2700));
    ok('print is given back', (await js('String(print)')).includes('native code'), await js('String(print)'));
  }],
  ['leaving with unsaved text', 'leave', async ({ act, ok, call }) => {
    const reply = await act({ do: 'type', on: { text: 'Text' }, text: 'hi' }, { do: 'click', on: { text: 'Go away' } });
    ok('tells about the question', /dialog/i.test(reply.s), reply.s);
    const answer = await call('dialog', { accept: true });
    ok('left', /Child window/.test(answer.s), answer.s);
  }],
  ['goto from a page with unsaved text', 'leave', async ({ act, ok, HOME }) => {
    const reply = await act({ do: 'type', on: { text: 'Text' }, text: 'hi' }, { do: 'goto', url: HOME + '/windows/child' });
    ok('does not hang', reply.ms < 9000, reply.ms);
    ok('left or asks', /Child window|dialog/.test(reply.s), reply.s);
  }],
  ['alert, confirm, prompt', 'dialogs', async ({ act, js, ok, call }) => {
    const alerted = await act({ do: 'click', on: { text: 'Alert' } });
    ok('alert text', /Hello there/.test(alerted.s), alerted.s);
    await call('dialog', { accept: true });
    await act({ do: 'click', on: { text: 'Confirm' } });
    await call('dialog', { accept: false });
    ok('confirm', (await js('said.textContent')) === 'confirm false', await js('said.textContent'));
    const asked = await act({ do: 'click', on: { text: 'Prompt' } });
    ok('prompt text', /Your name/.test(asked.s), asked.s);
    await call('dialog', { accept: true, text: 'Mila' });
    ok('prompt', (await js('said.textContent')) === 'prompt Mila', await js('said.textContent'));
  }],
  ['fullscreen and back', 'full', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Fullscreen' } }, { do: 'click', on: { text: 'Inside' } }, { do: 'press', key: 'Escape' });
    ok('worked inside', (await js('said.textContent')) === 'inside', reply.s);
  }],
  ['button that opens the chooser, two files', 'files', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: { text: 'Choose files' }, files: [one, two] });
    ok('both', (await js('said.textContent')) === 'got hands-one.txt+hands-two.txt', reply.s);
    const single = await act({ do: 'upload', on: { text: 'Attach one' }, files: [one] });
    ok('one', (await js('said.textContent')) === 'got hands-one.txt', single.s);
  }],
  ['label around a hidden input', 'label', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: { text: 'Drop or pick' }, files: [one, two] });
    ok('both', (await js('said.textContent')) === 'got hands-one.txt+hands-two.txt', reply.s);
  }],
  ['files dropped onto a zone', 'zone', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: { text: 'Drop files here' }, files: [one, two] });
    ok('both', (await js('said.textContent')) === 'got hands-one.txt+hands-two.txt', reply.s);
  }],
  ['files dropped onto a layer that appears', 'zonelate', async ({ act, js, ok }) => {
    const reply = await act({ do: 'upload', on: { text: 'Message list' }, files: [one] });
    ok('got it', (await js('said.textContent')) === 'got hands-one.txt', reply.s);
  }],
];
