import {digits,level,ancestry,rateItem,searchRows,chapterLabel,tradeContext,originLink} from './model.mjs?v=3';
const $=id=>document.getElementById(id);
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
const link=(label,url)=>{const n=el('a',label);n.href=url;return n;};
let context=null;
let status, rates, selected, selectedMap, found=[], shown=0, run=0, selectionRun=0;
const files=new Map();
function get(file) {
  if (!files.has(file)) {
    const request=fetch('./data/'+file).then(r=>{if(!r.ok) throw Error('Could not load this part of the tariff.');return r.json();})
      .catch(e=>{files.delete(file);throw e;});
    files.set(file,request);
  }
  return files.get(file);
}
function describe(row) {
  const path=ancestry(row.code,selectedMap);
  const article=$('selected'); article.replaceChildren();
  const tag=el('p',level(row.code));tag.className='eyebrow';
  article.append(tag,el('h3',row.code),el('p',row.description));
  if (row.unit) article.append(el('p','Unit in workbook: '+row.unit));
  if (row.note) article.append(el('p','Workbook note: '+row.note));
  if (row.subchapter) article.append(el('p',row.subchapter));
  const list=el('ol','');list.className='path';
  for (const part of path) {
    const li=el('li','');li.append(el('b',part.code),' ',el('span',part.description));list.append(li);
  }
  article.append(el('h4','Classification path'),list,link('Read the official chapter and its notes ↗',status.chapters[row.code.slice(0,2)].url));
  const route=originLink(row.code,context);
  if(route) article.append(link('Compare trade by origin for HS '+digits(row.code).slice(0,6)+' in Import Trail →',route));
  const owner=rateItem(row,selectedMap), panel=$('schedule');panel.replaceChildren();
  $('treatment-controls').hidden=!owner;
  if (!owner) {
    panel.append(el('p','This heading has no rate row. Select an eight-digit tariff item or its statistical suffix.'));
    return;
  }
  panel.append(el('h3','Rates from '+owner.code),el('p',owner.code===row.code?'This eight-digit row supplies the duty rates.':'The workbook supplies the rates on the eight-digit parent '+owner.code+'.'));
  const values=rates[owner.rates];
  const treatment=$('treatment').value;
  if (treatment) {
    const focus=el('p',treatment+' · '+(values[treatment] ?? 'No rate listed'));focus.className='focus-rate';panel.append(focus);
  }
  const table=el('table','');const caption=table.createCaption();caption.textContent='Duty rates as published in '+status.edition;
  const header=table.createTHead().insertRow();for (const title of ['Treatment','Published rate']){const th=el('th',title);th.scope='col';header.append(th);}
  const body=table.createTBody();
  for (const key of status.treatments) {
    const tr=body.insertRow(), label=el('th',key);label.scope='row';tr.append(label);tr.insertCell().textContent=values[key]??'No rate listed';
  }
  panel.append(table);
}
async function choose(code) {
  const token=++selectionRun;selected=null;$('selected').replaceChildren(el('p','Loading classification…'));$('schedule').replaceChildren();$('treatment-controls').hidden=true;
  try {
    const rows=await get('chapters/'+code.slice(0,2)+'.json');
    if(token!==selectionRun) return;
    selectedMap=new Map(rows.map(row=>[digits(row.code),row]));
    selected=selectedMap.get(digits(code));if (!selected) throw Error('This code is not in the selected edition.');
    describe(selected);
    for(const b of $('results').querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.code===code));
  } catch(e){if(token===selectionRun)$('selected').replaceChildren(el('p',e.message));}
}
function more() {
  const end=Math.min(found.length,shown+24);
  for (const row of found.slice(shown,end)) {
    const li=el('li',''), b=el('button','');b.type='button';b.dataset.code=row.code;b.setAttribute('aria-pressed',String(selected?.code===row.code));
    b.append(el('strong',row.code));
    if(row.hint) b.append(el('small','Search guide · '+row.hint));
    b.append(el('span',row.description));b.addEventListener('click',()=>choose(row.code));li.append(b);$('results').append(li);
  }
  shown=end;$('more').hidden=end===found.length;
}
async function search() {
  $('origin').hidden=true;
  const token=++run;selectionRun++;selected=null;found=[];shown=0;
  $('results').replaceChildren();$('more').hidden=true;$('selected').replaceChildren();$('schedule').replaceChildren();$('treatment-controls').hidden=true;
  const query=$('q').value.trim(),chapter=$('chapter').value,kind=$('kind').value;
  if(!query&&!chapter) { $('count').textContent='Enter a tariff code or description, or choose a chapter.';return; }
  $('count').textContent='Searching the published edition…';
  try {
    const numeric=/^[\d.\s]+$/.test(query)?query.replace(/[.\s]/g,''):'';
    const ch=chapter || (numeric.length>=2 ? numeric.slice(0,2) : '');
    const rows=ch ? (status.chapters[ch] ? await get('chapters/'+ch+'.json') : []) :
      (await get('search.json')).map(([code,description])=>({code,description}));
    if(token!==run)return;
    found=searchRows(rows,query,chapter,kind);
    $('count').textContent=found.length?`${found.length.toLocaleString()} matching ${found.length===1?'row':'rows'}. Select a code to read its classification and rates.`:'No matches. Try another product name, fewer words, a shorter code or All chapters.';
    if(found.some(r=>r.hint)) $('count').textContent+=' Search guide labels suggest places to look. Check the official wording, chapter notes and your product specifications before choosing a code.';
    more();
    const items=found.filter(row=>level(row.code)==='Tariff item');
    if(context && numeric===context.code) {
      const banner=$('origin');
      banner.hidden=false;
      const heading=el('h3',context.origin+' · '+context.year+' imports · HS '+context.code);
      const info=el('p','The link used HS 2022. This tariff is '+status.edition+', effective '+status.effective_date+'. The trade year and country do not select a duty rate.');
      banner.replaceChildren(heading,info);
      if (items.length>1) banner.append(el('p',items.length+' tariff items match. Choose the eight-digit item that describes your goods to see its rates.'));
      if (!found.length) banner.append(el('p','No matching code in this edition with these filters. Check the chapter and classification before comparing.'));
      banner.append(link('Return to the '+context.year+' origin comparison →',originLink(context.code,context)));
    }
    if(numeric.length===6 && items.length>1) {
      $('selected').replaceChildren(el('h3','Which item applies?'),el('p','Several Canadian tariff items share these six digits. Select one from the results to read its wording and rates.'));
    } else if(found.length) await choose(items.length===1 && numeric.length===6 ? items[0].code : found[0].code);
  } catch(e){if(token===run)$('count').textContent=e.message;}
}
$('search').addEventListener('submit',e=>{e.preventDefault();if(status)search();});
function chapterText() {
  const key=$('chapter').value, box=$('full-chapter');
  box.hidden=!key;
  box.open=false;
  $('chapter-text').textContent=key ? status.chapters[key].title : '';
}
$('chapter').addEventListener('change',chapterText);
$('reset').addEventListener('click',()=>{ $('q').value='';$('chapter').value='';$('kind').value='';$('treatment').value='';chapterText();search();$('q').focus(); });
$('more').addEventListener('click',more);
$('treatment').addEventListener('change',()=>{if(selected)describe(selected);});
try {
  [status,rates]=await Promise.all([get('status.json'),get('rates.json')]);
  for(const key of Object.keys(status.chapters).sort()) $('chapter').add(new Option(chapterLabel(key,status.chapters[key].title),key));
  for(const key of status.treatments) $('treatment').add(new Option(key,key));
  const params=new URLSearchParams(location.search);
  $('q').value=(params.get('q')??params.get('code')??'6401.10.11.00').slice(0,160);$('submit').disabled=false;
  context=tradeContext(params,status.effective_date);
  if(!context && params.has('treatment')) $('treatment').value=params.get('treatment');
  await search();
} catch { $('count').textContent='Could not load the lookup. The source links and worked examples below remain available.';}

import {reconcile} from './invoice.mjs';
{
 const panel=$('invoice-form'),output=$('invoice-answer'),totals=$('invoice-totals');
 const fmt=c=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(Math.abs(c)/100);
 function review(){
  try{
   const inputs=Object.fromEntries(new FormData(panel));
   const {government,carrier,listed,credited,gap,difference,missing}=reconcile(inputs);
   const lines=[['Duty + tax',government],['Carrier + other',carrier],['Listed after credit',listed-credited]];
   totals.replaceChildren(...lines.map(([name,amount])=>{
    const part=el('div','');part.append(el('dt',name),el('dd',(amount<0?'−':'')+fmt(amount)));return part;
   }));
   const result=gap===null?'Enter the amount collected to check the difference.':gap>0?fmt(gap)+' still unexplained':gap<0?fmt(gap)+' more listed than collected':'The entered amounts balance.';
   output.textContent=result;
   $('invoice-explain').textContent=[
    gap===null?'':gap>0?'Check for an unlisted charge or a credit already deducted.':gap<0?'Look for a missing credit or duplicate line.':'Check the original invoice before drawing conclusions.',
    difference===null?'':difference===0?'The amount collected matches the estimate.':fmt(difference)+(difference>0?' above':' below')+' the estimated amount due.',
    missing.length?'No amount entered for '+missing.join(', ')+'. Only entered lines count.':'',
    credited>listed?'The credit exceeds the charges entered.':''
   ].filter(Boolean).join(' ');
  }catch(error){totals.replaceChildren();output.textContent=error.message;$('invoice-explain').textContent='';}
 }
 panel.addEventListener('input',review);
 panel.addEventListener('submit',event=>event.preventDefault());
 $('invoice-empty').onclick=()=>{for(const input of panel.querySelectorAll('input'))input.value='';review();panel.elements.collected.focus();};
 $('invoice-example').onclick=()=>{panel.reset();review();};
 review();
}
