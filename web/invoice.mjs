export const charges=['duty','tax','handling','brokerage','disbursement','other'];
function cents(value){
  const raw=String(value??'').trim();
  if(!raw)return null;
  if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw))throw Error('Use non-negative CAD amounts with up to two decimals. Leave unknown amounts blank.');
  const [whole,d='']=raw.split('.');
  return Number(whole)*100+Number(d.padEnd(2,'0'));
}
export function reconcile(values){
  const amounts=Object.fromEntries([...charges,'prepaid','collected','estimate'].map(k=>[k,cents(values[k])]));
  const sum=keys=>keys.reduce((n,k)=>n+(amounts[k]??0),0);
  const government=sum(charges.slice(0,2)),carrier=sum(charges.slice(2));
  const listed=government+carrier,credited=amounts.prepaid??0;
  const gap=amounts.collected===null?null:amounts.collected+credited-listed;
  return {government,carrier,listed,credited,gap,missing:charges.filter(k=>amounts[k]===null),
    difference:amounts.estimate===null||amounts.collected===null?null:amounts.collected-amounts.estimate};
}
