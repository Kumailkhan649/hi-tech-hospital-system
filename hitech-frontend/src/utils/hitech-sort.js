/* Reusable deterministic sorting for React list data; do not use DOM row rearrangement. */
export const HITECH_SORT_OPTIONS = [
  { value: 'alpha_asc', label: 'Alphabetical A–Z' },
  { value: 'alpha_desc', label: 'Alphabetical Z–A' },
  { value: 'numeric_asc', label: 'Numerical low–high' },
  { value: 'numeric_desc', label: 'Numerical high–low' },
];
const comparer = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function sortHitechRecords(records, key, mode = 'alpha_asc') {
  const list = Array.isArray(records) ? [...records] : [];
  const getter = typeof key === 'function' ? key : (row) => row?.[key];
  const numeric = mode.startsWith('numeric_');
  const descending = mode.endsWith('_desc');
  const sign = descending ? -1 : 1;
  return list.map((record, index) => ({ record, index })).sort((a, b) => {
    const av = getter(a.record);
    const bv = getter(b.record);
    const aMissing = av === null || av === undefined || av === '';
    const bMissing = bv === null || bv === undefined || bv === '';
    if (aMissing !== bMissing) return aMissing ? 1 : -1;
    if (aMissing) return a.index - b.index;
    let result;
    if (numeric) {
      const an = Number(String(av).replace(/[,\s]/g, ''));
      const bn = Number(String(bv).replace(/[,\s]/g, ''));
      const aBad = !Number.isFinite(an);
      const bBad = !Number.isFinite(bn);
      if (aBad !== bBad) return aBad ? 1 : -1;
      result = aBad ? comparer.compare(String(av), String(bv)) : an - bn;
    } else {
      result = comparer.compare(String(av), String(bv));
    }
    return result === 0 ? a.index - b.index : sign * Math.sign(result);
  }).map(({ record }) => record);
}
