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
