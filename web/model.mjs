export const digits = code => code.replaceAll('.', '');
export function level(code) {
  const n = digits(code).length;
  if (n === 8) return 'Tariff item';
  if (n === 10) return 'Statistical suffix';
  return n === 9 ? 'Statistical grouping' : 'Heading';
}
export function ancestry(code, byCode) {
  const key = digits(code), path = [];
  for (let i=4; i<=key.length; i++) {
    const item = byCode.get(key.slice(0,i));
    if (item) path.push(item);
  }
  return path;
}
export function rateItem(row, byCode) {
  const key=digits(row.code);
  if (key.length<8) return null;
  const parent = byCode.get(key.slice(0,8));
  return Number.isInteger(parent?.rates) ? parent : null;
}
const fold = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export function searchRows(rows, query, chapter='', kind='') {
  const byCode = new Map(rows.map(r => [digits(r.code), r]));
  const value = query.trim(), numeric = value && /^[\d.\s]+$/.test(value);
  const prefix = numeric ? value.replace(/[.\s]/g,'') : '';
  const words = fold(value).split(/\s+/).filter(Boolean);
  return rows.filter(row => {
    if (chapter && !row.code.startsWith(chapter) || kind && level(row.code) !== kind) return false;
    if (numeric) return Boolean(prefix && digits(row.code).startsWith(prefix));
    if (!words.length) return true;
    const context=fold(ancestry(row.code,byCode).map(r=>r.description).join(' '));
    return words.every(word=>context.includes(word));
  });
}
