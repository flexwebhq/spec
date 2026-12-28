// Canonical form of a WHERE tree (schemas/acl/evaluation.md §5).
const jcs = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v)
  : Array.isArray(v) ? `[${v.map(jcs).join(',')}]`
  : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${jcs(v[k])}`).join(',')}}`);
const byJcs = (a, b) => (jcs(a) < jcs(b) ? -1 : jcs(a) > jcs(b) ? 1 : 0);
const uniq = (xs) => xs.filter((x, i) => xs.findIndex((y) => jcs(y) === jcs(x)) === i);
export function canonical(node) {
  if (typeof node === 'boolean') return node;
  if ('not' in node) {
    const c = canonical(node.not);
    return typeof c === 'boolean' ? !c : 'not' in c ? c.not : { not: c };
  }
  for (const [op, unit, zero] of [['all', true, false], ['any', false, true]]) {
    if (!(op in node)) continue;
    const kids = node[op].map(canonical).flatMap((c) => (c !== null && typeof c === 'object' && op in c ? c[op] : [c]));
    if (kids.includes(zero)) return zero;
    const rest = uniq(kids.filter((c) => c !== unit)).sort(byJcs);
    return rest.length === 0 ? unit : rest.length === 1 ? rest[0] : { [op]: rest };
  }
  if (Array.isArray(node.value) && (node.op === 'in' || node.op === 'not_in')) {
    if (node.value.length === 0) return node.op === 'not_in';
    return { ...node, value: uniq(node.value).sort(byJcs) };
  }
  return node;
}
