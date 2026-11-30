import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../public/ledger.js';
import {chooseRecovery} from '../public/speech-recovery.js';
import {understandTurn} from '../public/commands.js';

const ctx = {products:seed().products, view:'bill', lines:[]};
const heardBasket = '3 Parle Ji & Radha Kilok Chini';
const correctBasket = 'three Parle-G and half a kilo cheeni';
test('bilingual retries preserve the heard catalog items, line count and quantities', () => {
  assert.equal(chooseRecovery(heardBasket,[correctBasket],ctx),correctBasket);
  for (const candidate of ['half a kilo cheeni','three Maggi and half a kilo cheeni',
    'one Parle G and three kg sugar','three Parle G and half a kilo atta','confirm bill']) {
    assert.equal(chooseRecovery(heardBasket,[candidate],ctx),null,candidate);
  }
  const ambiguous = [correctBasket,'three Parle-G and one kilo cheeni'];
  assert.equal(chooseRecovery(heardBasket,ambiguous,ctx),null);
});

test('a misheard unit can be suggested with an explicit amount and a grounded item', () => {
  assert.equal(chooseRecovery('آگھا کے لوگ چینی',['Adha Keloq Chini'],ctx),'Adha kilo Chini');
  assert.equal(chooseRecovery('two packets of mystery cereal',['two packets of Maggi'],ctx),null);
  assert.equal(chooseRecovery('do not add sugar',['two kg sugar'],ctx),null);
  assert.equal(chooseRecovery('two packets of parallel G',['two packets of Parle-G'],ctx),'two packets of Parle-G');
});

test('mixed Hindi orders transcribed in Urdu retain both items and units', () => {
  assert.deepEqual(understandTurn('دو پککٹ مگی اور آدھا کلو شگر',ctx.products,ctx),{
    type:'add', lines:[{id:'maggi',qty:2},{id:'sugar',qty:.5}]
  });
});

test('a bilingual retry cannot turn an unclear gram amount into kilos', () => {
  assert.equal(chooseRecovery('بھائسو گرام چینی',['2.5 kg sugar'],ctx),null);
});

test('a quantity clarification retains the first product in a mixed-script basket', () => {
  for (const phrase of ['دو پاککٹ مگی اور رادھا کے لوگ چینی','دو پاکیت مگی اور رادھا کے لوگ چینی']) {
    const first = understandTurn(phrase,ctx.products,ctx);
    assert.equal(first.clarification.quantityId,'sugar');
    assert.deepEqual(understandTurn('half a kilo',ctx.products,{...ctx,clarification:first.clarification}),{
      type:'add', lines:[{id:'maggi',qty:2},{id:'sugar',qty:0.5}]
    });
  }
});

test('a quantity-only retry uses the pending item and requires a consistent reading and unit', () => {
  const {clarification} = understandTurn('sugar',ctx.products,ctx);
  const active = {...ctx,clarification};
  assert.equal(chooseRecovery('آگھا کلو',['Aadhaa Kilo'],active),'Aadhaa Kilo');
  assert.equal(chooseRecovery('آگھا کلو',['Aadhaa Kilo','one kilo'],active),null);
  assert.equal(chooseRecovery('آگھا کلو',['half gram'],active),null);
});
