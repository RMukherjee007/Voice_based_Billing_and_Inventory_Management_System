import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,applyAction} from '../public/ledger.js';
import {parseCommand} from '../public/commands.js';

test('receipt, mixed basket, correction and repeated confirmation',()=>{
  const state=seed();
  const receipt=parseCommand('Receive 30 Parle-G at 10',state.products);
  applyAction(state,{...receipt,productId:receipt.id});
  const basket=parseCommand('तीन पारले जी और आधा किलो चीनी',state.products);
  applyAction(state,{type:'basket',lines:basket.lines.map(l=>({productId:l.id,qty:l.qty}))});
  applyAction(state,{type:'set',productId:'parle-g',qty:2});
  const confirm={type:'sale',draftId:state.draft.id};
  applyAction(state,confirm);
  assert.equal(state.sales[0].total,45);
  assert.equal(state.products.find(p=>p.id==='parle-g').stock,28);
  assert.equal(state.products.find(p=>p.id==='sugar').stock,4.5);
  assert.throws(()=>applyAction(state,confirm));
  assert.equal(state.sales.length,1);
});
test('insufficient stock and fractional packet quantities are rejected',()=>{
  const state=seed();
  assert.throws(()=>applyAction(state,{type:'add',productId:'parle-g',qty:1}));
  assert.throws(()=>applyAction(state,{type:'receive',productId:'parle-g',qty:0.5}));
  assert.equal(state.sales.length,0);
});
