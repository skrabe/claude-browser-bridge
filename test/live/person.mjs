export const person = async cdp => {
  const socket = new WebSocket(cdp);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = fail;
  });
  let next = 0;
  const waiting = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) waiting.get(message.id)?.(message);
  };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    const id = ++next;
    waiting.set(id, message => (message.error ? fail(new Error(method + ': ' + message.error.message)) : done(message.result)));
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const targets = async () => (await send('Target.getTargets')).targetInfos;
  const attach = async targetId => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  const evaluate = async (session, expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, session);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  let worker;
  const extension = async expression => {
    if (!worker) for (const each of (await targets()).filter(each => each.type === 'service_worker')) {
      const session = await attach(each.targetId);
      if (await evaluate(session, 'typeof handoffs === "object"')) worker = session;
    }
    return evaluate(worker, expression);
  };
  const signals = () => extension(`(async () => ({
    groups: (await chrome.tabGroups.query({})).map(each => each.title + ' [' + each.color + ']'),
    badge: await chrome.action.getBadgeText({}),
    tooltip: await chrome.action.getTitle({}),
    notifications: Object.keys(await chrome.notifications.getAll()),
    front: (await chrome.tabs.query({ active: true, lastFocusedWindow: true })).map(each => each.title),
  }))()`);
  const bring = () => extension('showHandoff([...handoffs.keys()][0])');
  const skip = () => extension('[...handoffs.values()][0].declined = true');
  const press = button => extension(`(async () => chrome.notifications.onButtonClicked.dispatch(Object.keys(await chrome.notifications.getAll())[0], ${button}))()`);
  const page = async words => {
    const session = await attach((await targets()).find(each => each.type === 'page' && (each.url + each.title).includes(words)).targetId);
    return {
      run: expression => evaluate(session, expression),
      type: text => send('Input.insertText', { text }, session),
      key: async (key, code) => {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : undefined }, session);
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code }, session);
      },
      shot: async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' }, session)).data, 'base64'),
    };
  };
  const hands = async words => {
    const target = (await targets()).find(each => each.type === 'page' && (each.url + each.title).includes(words));
    const session = await attach(target.targetId);
    const place = name => evaluate(session, `(() => {
      const label = element => (element.getAttribute('aria-label') || element.innerText || '').trim();
      const all = [...document.querySelectorAll('button,a,label,select')].filter(each => each.offsetWidth && label(each).split('\\n')[0].trim() === ${JSON.stringify(name)});
      const found = all.at(-1);
      if (!found) return null;
      const box = (found.control || found).getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    })()`);
    return {
      click: async name => {
        const spot = await place(name);
        if (!spot) throw new Error('the person sees no ' + name);
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: spot[0], y: spot[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }, session);
        await new Promise(done => setTimeout(done, 350));
      },
      keys: async text => {
        for (const key of text) {
          await send('Input.dispatchKeyEvent', { type: 'keyDown', key, text: key }, session);
          await send('Input.dispatchKeyEvent', { type: 'keyUp', key }, session);
        }
        await new Promise(done => setTimeout(done, 60));
      },
      heard: () => extension(`(() => { try { return JSON.stringify([...state.values()].flatMap(each => (each.events || []).filter(event => event.method === 'Runtime.bindingCalled').map(event => event.params.payload))); } catch { return null; } })()`),
    };
  };
  return { targets, signals, bring, skip, press, page, hands, close: () => socket.close() };
};
