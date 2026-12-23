function (budget) {
  const started = performance.now();
  const seen = new Set();
  const queue = [];
  for (let index = 0; index < this.length; index++) queue.push([this[index]?.object || this[index], 0]);
  const kindOf = value => (value._zod || (value._def && typeof value.safeParse === 'function') ? 'zod' : value.__isYupSchema__ ? 'yup' : value.kind === 'schema' && value.entries ? 'valibot' : '');
  let schema = null;
  let kind = '';
  while (queue.length && !schema && performance.now() - started < budget) {
    const [value, depth] = queue.shift();
    if (!value || typeof value !== 'object' || seen.has(value) || value === window || value instanceof Node || depth > 5) continue;
    seen.add(value);
    try {
      kind = kindOf(value);
      if (kind) schema = value;
      else for (const key of Object.getOwnPropertyNames(value).slice(0, 400)) {
        const slot = Object.getOwnPropertyDescriptor(value, key);
        if (slot?.value && typeof slot.value === 'object') queue.push([slot.value, depth + 1]);
      }
    } catch {}
  }
  if (!schema) return { kind: '', fields: [], ms: performance.now() - started };
  const fields = [];
  const describe = (name, field) => {
    let part = field;
    let optional = false;
    for (let guard = 0; part && guard < 8; guard++) {
      const def = part._zod?.def || part._def || {};
      const type = def.type || def.typeName || '';
      if (/optional|nullable|default/i.test(type)) optional = true;
      const inner = def.innerType || (typeof def.schema === 'object' ? def.schema : null) || def.in;
      if (!inner) break;
      part = inner;
    }
    const def = part?._zod?.def || part?._def || {};
    const checks = (def.checks || []).map(check => {
      const rule = check._zod?.def || check;
      const word = rule.kind || rule.check || rule.format || '';
      const amount = rule.minimum ?? rule.maximum ?? rule.value ?? '';
      return /^(min|max|min_length|max_length|email|regex|url|string_format|length)$/.test(word) ? `${(rule.format || word).replace('_length', '')}${typeof amount === 'number' ? ' ' + amount : ''}` : '';
    }).filter(Boolean);
    const values = def.values && Array.isArray(def.values) ? def.values : def.entries ? Object.values(def.entries) : null;
    fields.push(name + (optional ? '' : '*') + (checks.length ? ` (${[...new Set(checks)].join(', ')})` : '') + (values && values.length < 12 ? ` {${values.join('|')}}` : ''));
  };
  const open = (value, guard = 0) => {
    if (!value || guard > 8) return;
    const def = value._zod?.def || value._def || {};
    const shape = typeof def.shape === 'function' ? def.shape() : def.shape || value.fields || value.entries;
    if (shape) for (const name of Object.keys(shape)) describe(name, shape[name]);
    else if (def.options) for (const option of def.options.values ? [...def.options.values()] : def.options) open(option, guard + 1);
    else if (def.left) { open(def.left, guard + 1); open(def.right, guard + 1); }
    else open(def.innerType || def.schema || def.in, guard + 1);
  };
  try { open(schema); } catch {}
  return { kind, fields: [...new Set(fields)].slice(0, 40), ms: +(performance.now() - started).toFixed(1) };
}
