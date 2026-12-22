// Personal import receipts in CAD cents. No rate assumptions or network calls.
export const charges = ['duty','tax','handling','brokerage','disbursement','other'];
export const modes = {
  courier: {
    title:'Courier', service:'Courier fees', pay:'Collected on delivery',
    fees:['brokerage','disbursement','handling','other'],
    hint:'Use the courier’s itemized invoice. Count a tax or duty the courier advanced only once. Enter any separate fee for advancing it under disbursement.',
    sample:{collected:'60', estimate:'32', duty:'8', tax:'24', brokerage:'22', disbursement:'0', handling:'0', other:'0'}
  },
  mail: {
    title:'Postal mail', service:'Postal fees', pay:'Collected by post',
    fees:['handling','other'],
    hint:'Find duty and taxes on the CBSA Postal Import Form (E14). Enter the postal handling fee separately. Use the fee shown on your own notice.',
    sample:{collected:'33.95', estimate:'24', duty:'4', tax:'20', handling:'9.95', other:'0'}
  },
  traveller: {
    title:'Traveller', service:'', pay:'Paid at the border',
    fees:[],
    hint:'For a personal purchase you carried across the border, use the CBSA receipt. The traveller estimator excludes surtaxes. This check cannot determine your exemption.',
    sample:{collected:'45', estimate:'40', duty:'15', tax:'30'}
  }
};

export const labels = {
  duty:'Duty including surtax', tax:'Import taxes', handling:'Handling',
  brokerage:'Brokerage', disbursement:'Disbursement', other:'Other service charges',
  collected:'Amount collected', prepaid:'Credit', estimate:'Estimate'
};

export function cents(value){
  const raw = String(value ?? '').trim().replace(/^\$\s*/, '').replace(',', '.');
  if (String(value ?? '').trim()==='') return null;
  if (!/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw)) {
    throw Error('Use a positive CAD amount or zero, up to 8 digits plus 2 decimals. Omit thousands separators.');
  }
  const [whole, d=''] = raw.split('.');
  return Number(whole)*100 + Number(d.padEnd(2,'0'));
}

export function reconcile(values, kind='courier'){
  const mode = modes[kind];
  const active = ['duty','tax', ...mode.fees];
  const applicable = [...active, 'collected', 'estimate'];
  // Net lines must never be reduced a second time, including stale hidden fields.
  const credit = mode.fees.length ? (values.credit ?? (values.prepaid===undefined ? 'none' : 'gross')) : 'none';
  if (credit==='gross') applicable.push('prepaid');
  const amounts = {};
  for (const key of applicable) {
    try { amounts[key] = cents(values[key]); }
    catch (error) { error.field=key; throw error; }
  }
  const sum = keys => keys.reduce((n,k)=>n+(amounts[k] ?? 0),0);
  const missing = active.filter(k=>amounts[k]===null);
  const government = sum(['duty','tax']);
  const carrier = sum(mode.fees);
  const listed = government + carrier;
  const credited = credit==='gross' ? amounts.prepaid : 0;
  const due = credited===null ? null : listed - credited;
  const gap = due===null || amounts.collected===null ? null : amounts.collected - due;
  const publicOnly = values.scope==='government';
  const actual = publicOnly ? (amounts.tax===null || amounts.duty===null ? null : government) : amounts.collected;
  const difference = actual===null || amounts.estimate===null ? null : actual-amounts.estimate;
  return {mode, active, missing, amounts, government, carrier, listed, credited, due, gap,
    credit, publicOnly, actual, difference};
}

// Only fixed labels and parsed amounts enter the spreadsheet.
export function csv(result, source){
  const {mode, active, amounts, government, carrier, credit, credited, due, gap, publicOnly, actual, difference, missing} = result;
  const cash = n => n===null ? 'Unknown' : (n/100).toFixed(2);
  const row = (label,n) => [label,cash(n)];
  const rows = [
    ['Duty Check',mode.title],['Inputs',source],['Amounts','CAD'],
    ...active.map(key=>row(labels[key],amounts[key])),
    row('Duty and tax entered',government),
    ...(mode.fees.length ? [row(mode.service+' entered',carrier)] : []),
    ['Credit treatment',{none:'None',gross:'Deduct once', net:'Already in lines'}[credit]],
    row('Credit deducted here',credited),row('Entered charges after credit',due),
    row(mode.pay,amounts.collected),row('Collected minus entered charges after credit',gap),
    ['Estimate covers',publicOnly?'Duty and tax':'Amount collected'],
    row('Estimate',amounts.estimate),row('Comparable amount',actual),row('Actual minus estimate',difference),
    ['Incomplete charge lines',missing.length?'Yes':'No'],
    ['Reminder','Only entered amounts count. A difference does not establish an overcharge.']
  ];
  return rows.map(pair=>pair.join(',')).join('\r\n')+'\r\n';
}
