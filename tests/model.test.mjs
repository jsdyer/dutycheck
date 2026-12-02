import test from 'node:test';
import assert from 'node:assert/strict';
import {digits,level,ancestry,rateItem,searchRows} from '../web/model.mjs';
const rows=[
 {code:'04.06',description:'Cheese and curd'},{code:'0406.10',description:'Fresh cheese'},
 {code:'0406.10.10',description:'Within commitment',rates:0},{code:'0406.10.10.10',description:'Cream cheese'},
 {code:'0406.10.20',description:'Over commitment',rates:1},{code:'0406.10.20.00',description:'Over commitment'},
 {code:'95.03',description:'Toys'},{code:'9503.00.90',description:'Other',rates:2}];
const map=new Map(rows.map(r=>[digits(r.code),r]));
test('exact eight-digit parents preserve leading zeros and first rate set',()=>{
 assert.equal(rateItem(rows[3],map),rows[2]);assert.equal(rateItem(rows[5],map),rows[4]);
 assert.equal(rateItem(rows[1],map),null);assert.equal(rateItem({code:'0406.10.99.00'},map),null);
 assert.equal(level(rows[3].code),'Statistical suffix');assert.equal(level('0406.10.10.1'),'Statistical grouping');
 assert.deepEqual(ancestry(rows[3].code,map).map(r=>r.code),['04.06','0406.10','0406.10.10','0406.10.10.10']);
});
test('dotted and compact codes, descriptions scoped to ancestor branches, chapters and types',()=>{
 for(const q of ['0406.10.10.10','0406101010'])assert.deepEqual(searchRows(rows,q),[rows[3]]);
 assert.deepEqual(searchRows(rows,'fresh cream','04'),[rows[3]]);
 assert.deepEqual(searchRows(rows,'cheese over','','Tariff item'),[rows[4]]);
 assert.deepEqual(searchRows(rows,'toys','95','Tariff item'),[rows[7]]);
 assert.deepEqual(searchRows(rows,'...'),[]);
});
