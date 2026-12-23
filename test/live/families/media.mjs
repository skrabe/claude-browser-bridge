const player = how => `<title>Player</title><style>body{font:15px sans-serif;margin:20px}#p{position:relative;width:640px;height:360px;background:#000}video{width:640px;height:360px}#c{position:absolute;left:0;right:0;bottom:0;height:44px;background:#0009;display:flex;gap:8px;align-items:center}#c button{height:30px}#bar{flex:1;height:10px;background:#777;position:relative;cursor:pointer}#fill{height:10px;background:#f44;width:0}.idle #c{${how}}</style>
<h1>Clip</h1><div id=p class=idle><video id=v src=/vendor/clip.webm muted preload=auto></video><div id=c><button id=play aria-label=Play>▶</button><div id=bar role=slider tabindex=0 aria-label=Seek aria-valuemin=0 aria-valuemax=60 aria-valuenow=0><div id=fill></div></div><button id=mute aria-label=Mute>M</button><button id=cc aria-label="Subtitles" aria-pressed=false>CC</button><button id=set aria-label=Settings>S</button></div></div><p>Below the player</p><button>Like</button>
<script>let t;const wake=()=>{p.classList.remove('idle');clearTimeout(t);t=setTimeout(()=>p.classList.add('idle'),1200)};p.onmousemove=wake;p.onmouseleave=()=>p.classList.add('idle');
play.onclick=()=>v.paused?v.play():v.pause();v.onplay=()=>play.setAttribute('aria-label','Pause');v.onpause=()=>play.setAttribute('aria-label','Play');mute.onclick=()=>{v.muted=!v.muted;window.muted=(window.muted||0)+1};cc.onclick=()=>cc.setAttribute('aria-pressed',cc.getAttribute('aria-pressed')!=='true');
v.ontimeupdate=()=>{fill.style.width=v.currentTime/60*100+'%';bar.setAttribute('aria-valuenow',Math.round(v.currentTime))};bar.onpointerdown=e=>{const b=bar.getBoundingClientRect();v.currentTime=(e.clientX-b.left)/b.width*60};bar.onkeydown=e=>{const by={ArrowRight:5,ArrowLeft:-5}[e.key];if(by)v.currentTime+=by}</script>`;
const drive = async ({ act, js, ok, first }) => {
  const reply = await act({ do: 'click', on: { text: 'Subtitles' } }, { do: 'click', on: { text: 'Play' } });
  ok('subtitles on', (await js('cc.getAttribute("aria-pressed")')) === 'true', reply.s);
  ok('plays', (await js('!v.paused')) === true, reply.s);
  await new Promise(done => setTimeout(done, 1800));
  const later = await act({ do: 'click', on: { text: 'Mute' } }, { do: 'click', on: { text: 'Pause', role: 'button' } });
  ok('muted once', (await js('window.muted')) === 1, later.s);
  ok('paused', (await js('v.paused')) === true, later.s);
};
export const pages = {
  opacity: player('opacity:0;transition:opacity .2s'),
  gone: player('display:none'),
  hidden: player('visibility:hidden;opacity:0'),
  inert: player('opacity:0;pointer-events:none'),
  card: `<title>Cards</title><style>.k{border:1px solid #999;padding:12px;width:300px;margin:8px;height:60px}.k .t{display:none}.k:hover .t{display:inline-block}</style><h1>Files</h1>${['Budget', 'Photos', 'Letters'].map(n => `<div class=k><b>${n}</b> <span>12 MB</span> <span class=t><button onclick="said.textContent='deleted ${n}'">Delete</button></span></div>`).join('')}<p id=said></p>`,
};
export const cases = [
  ['controls that fade by opacity', 'opacity', drive],
  ['controls that go to display none', 'gone', drive],
  ['controls that go to visibility hidden', 'hidden', drive],
  ['faded controls that ignore the mouse', 'inert', drive],
  ['the error names the hidden control', 'gone', async ({ act, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Fullscreen' } });
    ok('stops', /Stopped/.test(reply.s), reply.s);
  }],
  ['row buttons that exist only while hovering', 'card', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { text: 'Delete', near: 'Photos' } });
    ok('deleted Photos', (await js('said.textContent')) === 'deleted Photos', reply.s);
  }],
  ['seek by typing a value', 'opacity', async ({ act, js, ok }) => {
    const reply = await act({ do: 'type', on: { text: 'Seek' }, text: '30' });
    ok('at 30', Math.abs((await js('v.currentTime')) - 30) < 3, (await js('v.currentTime')) + reply.s);
  }],
];
