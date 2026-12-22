import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from '../web/invoice.mjs';
test('invoice money reconciles in cents, with credits counted once',()=>{
 const x={collected:'60',tax:'24',duty:'8',brokerage:'22',estimate:'32'};
 assert.equal(reconcile(x).gap,600);assert.equal(reconcile(x).difference,2800);
 assert.equal(reconcile({...x,brokerage:'28'}).gap,0);
 assert.equal(reconcile({...x,prepaid:'10',collected:'44'}).gap,0);
 assert.equal(reconcile({collected:'0.30',duty:'0.10',tax:'0.20'}).gap,0);
 assert.equal(reconcile({collected:'0',duty:'5'}).gap,-500);
 assert.equal(reconcile({}).gap,null);assert.equal(reconcile({}).missing.length,6);
 for(const v of ['-2','1e4','0.999','abc'])assert.throws(()=>reconcile({handling:v}));
});

import {cents, modes, csv} from '../web/invoice.mjs';

test('partial amounts, decimal comma and validation at the CAD boundary',()=>{
  assert.equal(cents(' '), null);
  assert.equal(cents(0), 0);
  assert.equal(cents('$ 23,45'),2345);
  assert.equal(cents('.5'),50);
  for (const amount of ['1.009','1,000','10.99.00','+3','-3','=99*10','$','999999999','NaN','2 USD']){
    assert.throws(()=>cents(amount));
  }
  assert.throws(()=>reconcile({brokerage:'bad'}),{field:'brokerage'});
});

test('same amount as government estimate can differ from a doorstep quote',()=>{
  const a={...modes.courier.sample,scope:'government'};
  assert.equal(reconcile(a).difference,0);
  assert.equal(reconcile({...a,scope:'total'}).difference,2800);
  assert.equal(reconcile({...a,tax:''}).difference,null);
  assert.equal(reconcile({...a,tax:'0'}).difference,-2400);
  assert.equal(reconcile({...a,estimate:''}).difference,null);
  assert.equal(reconcile({...a,collected:''}).difference,0);
  assert.equal(reconcile({...a,scope:'total',collected:''}).difference,null);
});

test('no credit and already reduced ignore stale inputs while gross charges require a credit',()=>{
  const a={...modes.courier.sample,disbursement:6,prepaid:'10',collected:'50'};
  assert.equal(reconcile({...a,credit:'gross'}).gap,0);
  assert.equal(reconcile({...a,credit:'net'}).gap,-1000);
  assert.equal(reconcile({...a,credit:'none',prepaid:'bad'}).gap,-1000);
  assert.equal(reconcile({...a,credit:'gross',prepaid:''}).gap,null);
  assert.equal(reconcile({...a,credit:'gross',prepaid:''}).due,null);
});

test('mail ignores brokerage, traveller has no postal charges or prepaid credits',()=>{
  const extra={brokerage:'122',disbursement:'invalid'};
  const mail=reconcile({...modes.mail.sample,...extra},'mail');
  assert.equal(mail.carrier,995);
  assert.equal(mail.gap,0);
  const hand=reconcile({...modes.traveller.sample,...extra,handling:4,credit:'gross',prepaid:3,scope:'government'},'traveller');
  assert.equal(hand.gap,0);
  assert.equal(hand.carrier,0);
  assert.equal(hand.difference,500);
  assert.deepEqual(hand.missing,[]);
});

test('new amounts beyond sample sizes keep cent precision and unknown lines in CSV',()=>{
  const report=reconcile({...modes.courier.sample,collected:'2984.45',other:'29.63',handling:'',credit:'gross',prepaid:'5.75'});
  const contents=csv(report,'Your entries');
  assert.equal(report.gap,290657);
  assert.match(contents,/Handling,Unknown/);
  assert.match(contents,/Disbursement,0.00/);
  assert.match(contents,/charges after credit,2906.57/);
  assert.match(contents,/Incomplete charge lines,Yes/);
  assert.ok(contents.trim().split('\r\n').every(line=>line.split(',').length===2));
});
