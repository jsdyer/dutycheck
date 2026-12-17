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
// Search hints point to branches to read. Keep them separate from CBSA wording.
export const productHints = [
  ['8471','Computers','computer computers pc pcs computing'],
  ['847130','Portable computers','laptop laptops computer computers notebook notebooks macbook chromebook portable'],
  ['847141','All-in-one computers','desktop desktops computer computers pc imac all in one'],
  ['847149','Computer systems','desktop desktops computer computers pc pcs gaming system systems'],
  ['847150','Processing units','desktop desktops computer computers pc tower server servers'],
  ['8471600050','Keyboards','keyboard computer computers keyboards'],
  ['847160','Input and output devices','computer mouse mice trackpad'],
  ['847170','Computer storage','computer computers hard drive drives disk hdd ssd storage'],
  ['847330','Computer parts','computer computers pc parts accessories motherboard motherboards'],
  ['852852','Computer monitors','monitor computer computers monitors display screen screens'],
  ['844332','Connected printers','printer computer printers printing inkjet laser'],
  ['852351','Solid-state storage','usb computer flash drive drives thumb stick ssd'],
  ['851713','Smartphones','phone phones mobile cell cellphone cellphones smartphone smartphones iphone android'],
  ['851714','Other mobile phones','phone phones mobile cell cellphone cellphones'],
  ['851762','Network equipment','router computer routers wifi wi fi modem ethernet network switch'],
  ['85183090','Headphones and earphones','headphone headphones earbuds earphones headset airpods'],
  ['850440','Power converters','charger laptop phone usb power chargers adapter adaptor'],
  ['850760','Lithium-ion batteries','battery batteries lithium ion rechargeable'],
  ['950450','Video game consoles','playstation xbox nintendo switch video gaming console consoles'],
  ['8525890020','Digital cameras','camera cameras digital dslr mirrorless'],
  ['852872','Colour television sets','tv tvs television televisions smart'],
  ['8418','Refrigeration','fridge fridges refrigerator freezer'],
  ['851650','Microwave ovens','microwave microwaves'],
  ['85167110','Coffee makers','coffee machine maker espresso'],
  ['8712','Non-motorized bicycles','bike bikes bicycle bicycles pedal'],
  ['871160','Cycles with electric motors','electric bicycle bike bikes ebike ebikes e'],
  ['8703','Passenger vehicles','car cars automobile automobiles suv sedan'],
  ['8708','Vehicle parts','car cars auto parts accessories'],
  ['6109','Knitted or crocheted shirts','t shirt shirts tshirt tshirts tee tees'],
  ['4202','Bags and cases','backpack backpacks luggage suitcase handbag purse laptop bag bags']
];
export function chapterLabel(key,title) {
  const text=key+' · '+title;
  return text.length<=54 ? text : text.slice(0,53).replace(/\s+\S*$/,'')+'…';
}
const tokens = value => fold(value).split(/[^a-z0-9]+/).filter(Boolean);
// A laptop alone should not suggest every bag or power adapter.
const accessoryWords={
  '4202':['backpack','backpacks','luggage','suitcase','handbag','purse','bag','bags'],
  '850440':['charger','chargers','adapter','adaptor','power']
};
const hints=productHints.map(([prefix,label,terms])=>({prefix,label,words:new Set(tokens(terms))})).sort((a,b)=>b.prefix.length-a.prefix.length);
export function searchRows(rows, query, chapter='', kind='') {
  const value=query.trim(), numeric=value && /^[\d.\s]+$/.test(value);
  const eligible=r=>(!chapter || r.code.startsWith(chapter)) && (!kind || level(r.code)===kind);
  if (numeric) {
    const prefix=value.replace(/[.\s]/g,'');
    return rows.filter(r=>prefix && eligible(r) && digits(r.code).startsWith(prefix));
  }
  const cleaned=fold(value)
    .replace(/^(?:(?:what is |how much is )?(?:the )?(?:customs )?(?:duty|tariff|hs)(?: rate| code)? (?:on|for) |importing )(?:a |an |the )?/,'');
  const words=tokens(cleaned);
  if (!words.length) return value ? [] : rows.filter(eligible);
  const byCode=new Map(rows.map(r=>[digits(r.code),r]));
  const relevant=hints.filter(h=>words.some(w=>h.words.has(w)) &&
    (!accessoryWords[h.prefix] || words.some(w=>accessoryWords[h.prefix].includes(w))));
  const matches=[];
  for (const row of rows) {
    if (!eligible(row)) continue;
    const code=digits(row.code);
    const context=ancestry(row.code,byCode).map(r=>fold(r.description)).join(' ');
    const missing=words.filter(w=>!context.includes(w));
    const hint=relevant.find(h=>code.startsWith(h.prefix) && missing.every(w=>h.words.has(w)));
    if (missing.length && !hint) continue;
    const direct=fold(row.description);
    // A rate-bearing item is usually the most useful first stop for a product.
    const guided=hint && words.every(w=>hint.words.has(w));
    const generalComputer=words.every(w=>['computer','computers','pc','pcs','computing'].includes(w));
    const rank=(guided ? 12 : 0)+(generalComputer && code.startsWith('8471') ? 20 : 0)
      +(code.length===8 ? 4 : 0)+(words.every(w=>direct.includes(w)) ? 2 : 0)
      +(hint && code===hint.prefix ? 1 : 0)
      +(guided && words.some(w=>tokens(hint.label).some(t=>t===w || t===w+'s')) ? 2 : 0)
      +(guided && ['847130','851713','8712'].includes(hint.prefix) ? 3 : 0);
    matches.push({rank,row:hint ? {...row,hint:hint.label} : row});
  }
  return matches.sort((a,b)=>b.rank-a.rank).map(m=>m.row);
}

// The trade series is an annual HS6 observation. It does not identify an
// eight-digit Canadian tariff item or determine eligibility for a treatment.
export function tradeContext(params, effective) {
  if (params.has('q') || ['code','year','origin','classification'].some(k=>params.getAll(k).length!==1)) return null;
  const code=params.get('code'), year=params.get('year'), origin=params.get('origin').trim();
  if (!/^\d{6}$/.test(code) || !/^\d{4}$/.test(year) || params.get('classification')!=='HS2022'
      || year<'2022' || year>effective.slice(0,4) || !/^[\p{L}][\p{L}\p{M} .,’'()&-]{0,95}$/u.test(origin)) return null;
  return {code,year,origin};
}
export function originLink(item,context) {
  const code=digits(item).slice(0,6);
  if(!/^\d{6}$/.test(code))return null;
  const query=new URLSearchParams({code});
  if(context?.code===code) {
    query.set('origin',context.origin);
    query.set('year',context.year);
  }
  return '/importtrail/origin-share/?'+query;
}
