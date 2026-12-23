function (budget) {
  const started = performance.now();
  const seen = new Set();
  const queue = [];
  for (let index = 0; index < this.length; index++) queue.push(this[index]?.object || this[index]);
  let router = null;
  let kit = null;
  let visited = 0;
  while (queue.length && !router && !kit && performance.now() - started < budget) {
    const value = queue.shift();
    if (!value || typeof value !== 'object' || seen.has(value) || value === window || value instanceof Node) continue;
    seen.add(value);
    visited++;
    try {
      if (Array.isArray(value.config) && typeof value.navigateByUrl === 'function') router = value;
      else if (Array.isArray(value) && value.length && typeof value[0]?.id === 'string' && typeof value[0].exec === 'function' && 'leaf' in value[0]) kit = value;
      else if (value instanceof Map) for (const item of value.values()) queue.push(item);
      else for (const key of Object.getOwnPropertyNames(value).slice(0, 3000)) {
        const slot = Object.getOwnPropertyDescriptor(value, key);
        if (slot?.value && typeof slot.value === 'object') queue.push(slot.value);
      }
    } catch {}
  }
  const list = [];
  const walk = (routes, base) => {
    for (const route of routes || []) {
      const path = `${base}/${route.path || ''}`.replace(/\/+/g, '/');
      if (route.path && route.path !== '**' && !route.redirectTo) list.push(path);
      walk(route.children || route._loadedRoutes, path);
    }
  };
  if (router) walk(router.config, '');
  if (kit) for (const route of kit) list.push(route.id.replace(/\/\([^)]*\)/g, '') || '/');
  return { kind: router ? 'angular' : kit ? 'sveltekit' : '', list: [...new Set(list)], visited, ms: +(performance.now() - started).toFixed(1) };
}
