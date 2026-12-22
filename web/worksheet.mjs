import {charges, csv, labels, modes, reconcile} from './invoice.mjs';

const $ = id => document.getElementById(id);
const form = $('invoice-form');
const field = key => form.elements.namedItem(key);
const dollar = new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const money = cents => cents===null ? "Unknown" : dollar.format((cents || 0)/100);
const tabs = document.querySelectorAll('#invoice [data-kind]');
const states = new Map();
let kind, stage, current;

function rows(target, lines) {
  target.replaceChildren(...lines.map(([name, amount, group]) => {
    const row = document.createElement('div');
    if (group) row.className = group;
    const term = document.createElement('dt');
    const value = document.createElement('dd');
    term.textContent = name;
    value.textContent = money(amount);
    row.append(term,value);
    return row;
  }));
}

function displayCredit() {
  const treatment = field('credit').value;
  const paid = field('prepaid');
  paid.disabled = treatment!=='gross' || kind==='traveller';
  paid.parentElement.hidden = paid.disabled;
  $('credit-note').textContent = {
    gross:'Subtract only a credit applied to the lines above. Enter the amount still collected after that credit in step 1.',
    net:'Enter each line as reduced on the invoice. No extra credit will be deducted. Compare only with an estimate on the same basis.',
    none:'Choose “Before credit” if you paid part in advance and the lines above show the full charges.'
  }[treatment];
}

function differenceText({difference,amounts,publicOnly}) {
  if (amounts.estimate===null) return 'Add an estimate to compare.';
  if (difference===null) return publicOnly ? 'Enter duty and tax to compare.' : 'Enter the amount collected to compare.';
  return difference===0 ? 'Matches the estimate.' :
    money(Math.abs(difference))+(difference>0?' above':' below')+' the estimate.';
}

function explain({gap, missing,mode,amounts,due,credited,active}) {
  let title, note;
  if (amounts.collected===null) title='Enter the amount collected.';
  else if (credited===null) title='Enter the prepaid credit.';
  else if (missing.length===active.length) title='Add the itemized charges.';
  else if (due<0) title='Credit exceeds entered charges.';
  else if (gap>0) title=money(gap)+' still unexplained';
  else if (gap<0) title=money(-gap)+' more listed than collected';
  else title=missing.length ? 'Entered lines match so far.' : 'The entered amounts balance.';
  if (missing.length) {
    note='Only entered lines count. Still blank — '+missing.map(k=>labels[k].toLowerCase()).join(', ')+'.';
  } else if (gap!==null && gap>0 && due>=0) {
    note=money(due)+' in listed charges after credits against '+money(amounts.collected)+' collected.';
  } else {
    note='Check each entry against the original '+(mode.fees.length?'invoice.':'border receipt.');
  }
  return [title,note];
}

function nextStep({gap, credited, due, difference, publicOnly, amounts, missing}) {
  if (credited===null || due<0) return 'Check that the prepayment applies here and has not already been taken off each line.';
  if (missing.length || gap===null) return 'Ask for each line separately. Leave any unconfirmed amount blank.';
  if (gap<0) return 'Look for a credit, a duplicated line or a fee already paid elsewhere.';
  if (gap>0) return {
    courier:'Ask the courier for an itemized statement. Check for a service fee or a tax on that fee.',
    mail:'Compare the E14 duty and tax with the postal receipt. Check whether handling appears on a separate line.',
    traveller:'Compare the assessment with the border receipt. Check for an omitted surtax or another tax line.'
  }[kind];
  if (publicOnly && difference!==null && difference!==0) return 'Check the customs value, classification and qualifying origin on the assessment.';
  if (kind==='traveller') return 'Check the purchase receipt and any exemptions against the assessment.';
  if (publicOnly && difference===0 && amounts.collected!==amounts.estimate)
    return 'The duty and tax match the estimate. The service charges and any credit account for the rest.';
  return 'Keep the receipt and compare any carrier fees with the service you chose.';
}

function render() {
  current=null;
  displayCredit();
  for (const input of form.querySelectorAll('input')) input.removeAttribute('aria-invalid');
  $('input-state').textContent=stage;
  $('receipt-kind').textContent=modes[kind].title+' · '+stage;
  const values=Object.fromEntries(new FormData(form));
  try {
    current=reconcile(values,kind);
  } catch (error) {
    if (!error.field) throw error;
    field(error.field).setAttribute('aria-invalid','true');
    $('invoice-answer').textContent='Check '+labels[error.field].toLowerCase()+'.';
    $('invoice-explain').textContent=error.message;
  }
  $('breakdown').hidden=!current;
  $('bill-print').disabled=$('bill-save').disabled=!current;
  if (current) {
    const {mode,active,amounts,government,carrier,credited,credit,due,gap,publicOnly,actual,missing}=current;
    const [title,note]=explain(current);
    $('invoice-answer').textContent=title;
    $('invoice-explain').textContent=note;
    const hasGovernment = amounts.tax!==null || amounts.duty!==null;
    const hasFees = mode.fees.some(key=>amounts[key]!==null);
    const hasCharges = hasGovernment || hasFees;
    const sums = [
      ['Duty + tax entered',hasGovernment?government:null,'public'],
      ...(mode.fees.length?[[mode.service+' entered',hasFees?carrier:null,'service']]:[]),
      ...(credit==='gross'?[['Less prepaid credit',credited===null?null:-credited]]:[]),
      ...(credit==='net'?[['Further credit deducted',0]]:[]),
      ['Listed after credit',hasCharges?due:null],
      [mode.pay,amounts.collected],
      [missing.length?'Gap so far':'Collected less listed',hasCharges?gap:null,'gap']
    ];
    rows($('invoice-totals'),sums);
    rows(document.querySelector('#print-lines dl'),active.map(key=>[labels[key],amounts[key]]));
    const bars=$('bill-bars');
    const parts=[government,carrier,Math.max(gap??0,0)];
    // Only show the bar when entered lines and any positive gap account for
    // the entire amount including credit. Uncertain data stays textual.
    bars.hidden=!!missing.length || gap===null || gap<0 || due<0 || !parts.some(Boolean);
    [...bars.children].forEach((node,index)=>node.style.flexGrow=parts[index]);
    $('comparison-title').textContent=publicOnly?'DUTY + TAX COMPARISON':'AMOUNT DUE COMPARISON';
    rows($('estimate-totals'),[['Estimate',amounts.estimate],[publicOnly?'Duty + tax':mode.pay,actual]]);
    $('estimate-note').textContent=differenceText(current);
    $('bill-next').textContent=nextStep(current);
  }
  $('mobile-due').textContent=$('invoice-answer').textContent;
}

function load(next, action='switch') {
  if (kind && action==='switch') {
    states.set(kind,{stage, data:Object.fromEntries([...form.elements].filter(e=>e.name).map(e=>[e.name,e.value]))});
  }
  kind=next;
  const mode=modes[kind];
  const saved=action==='switch' && states.get(kind);
  const blank=action==='clear';
  const data=saved ? saved.data : {credit:'none',scope:'government',...(blank ? {} : mode.sample)};
  stage=saved ? saved.stage : blank ? 'Your entries' : 'Fictional example';
  for (const node of [...form.elements]) if (node.name) node.value=data[node.name]??'';
  tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.kind===kind)));
  $('route-help').textContent=mode.hint;
  $('paid-label').textContent=mode.pay;
  $('service-title').textContent=mode.service;
  $('service-section').hidden=$('credit-section').hidden=!mode.fees.length;
  for (const key of charges.slice(2)) {
    field(key).parentElement.hidden=field(key).disabled=!mode.fees.includes(key);
  }
  field('credit').disabled=!mode.fees.length;
  render();
}

form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',()=>{
  if (stage==='Fictional example') stage='Edited example';
  render();
});
tabs.forEach(tab=>tab.addEventListener('click',()=>{
  load(tab.dataset.kind);
  if (document.body.classList.contains('receipt-page')) {
    // Only a public route name may leave the form. Keep the lookup URL untouched.
    history.replaceState(null, '', '#'+kind);
  }
}));
window.addEventListener('hashchange',()=>{
  const next=location.hash.slice(1);
  if (Object.hasOwn(modes,next) && kind!==next) load(next);
});
$('invoice-empty').onclick=()=>{ load(kind,'clear');field('collected').focus(); };
$('invoice-example').onclick=()=>load(kind,'reset');
$('bill-print').onclick=()=>{
  document.body.classList.add('print-bill');
  window.print();
};
window.addEventListener('afterprint',()=>document.body.classList.remove('print-bill'));
$('bill-save').onclick=()=>{
  const url=URL.createObjectURL(new Blob([csv(current,stage)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url; a.download='duty-check-'+kind+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
const requested=location.hash.slice(1);
load(Object.hasOwn(modes,requested)?requested:'courier');
$('bill-work').hidden=false;
