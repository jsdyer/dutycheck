import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tradeContext,originLink} from '../web/model.mjs';
const parse=s=>tradeContext(new URLSearchParams(s),'2026-12-01');
const source='code=090111&origin=Brazil&year=2025&classification=HS2022';
test('trade comparison retains HS6, country and year only on a matching branch',()=>{
  assert.equal(originLink('0901.11.00.10', parse(source)),'/importtrail/origin-share/?code=090111&origin=Brazil&year=2025');
  assert.equal(originLink('0406.10.10',parse(source)),'/importtrail/origin-share/?code=040610');
  assert.equal(originLink('09.01',parse(source)),null);
  assert.equal(parse(source.replace('Brazil','Côte+d’Ivoire')).origin,'Côte d’Ivoire');
});
test('reject ambiguous, unsafe or incompatible context',()=>{
  for(const invalid of [source+'&origin=A',source+'&q=beans',source.replace('2025','2017'),source.replace('090111','09011100'),source.replace('HS2022','HS2017'),source.replace('Brazil','<x>')]) assert.equal(parse(invalid),null);
});
