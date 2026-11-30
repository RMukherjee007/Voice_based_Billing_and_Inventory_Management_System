import test from 'node:test';
import assert from 'node:assert/strict';
import {understandTurn} from '../public/commands.js';
import {seed} from '../public/ledger.js';

const products = seed().products;
const openBill = {lines:[{id:'maggi',qty:4},{id:'sugar',qty:1}],focusId:'maggi'};
const hear = (words,context = openBill) => understandTurn(words,products,context);
const line = (id,qty) => ({id,qty});

test('Hinglish add and give imperatives retain both quantity and action', () => {
  for (const words of ['bill mein do packet Maggi add kar do','बिल में दो पैकेट मैगी ऐड कर दो']) {
    assert.deepEqual(hear(words),{type:'add',lines:[line('maggi',2)]},words);
  }
  for (const words of ['do packet Maggi aur aadha kilo cheeni de do','दो पैकेट मैगी और आधा किलो चीनी दे दो']) {
    assert.deepEqual(hear(words),{type:'add',lines:[line('maggi',2),line('sugar',0.5)]},words);
  }
  assert.deepEqual(hear('nahi isko teen packet kar do'),{type:'set',lines:[line('maggi',3)]});
  assert.equal(hear('इसे तीन कर दो',{lines:openBill.lines}).type,'unclear');
});

test('multi-item dictation tolerates commas, Oxford commas, and missing connectors', () => {
  const expected = {type:'add',lines:[line('maggi',2),line('sugar',0.5),line('lux',1)]};
  for (const words of ['do packets Maggi, aadha kilo cheeni, ek Lux', 'two Maggi, half a kilo sugar, and one Lux',
    'two Maggi half kilo sugar one Lux','two Maggi, half kilo sugar and one Lux']) {
    assert.deepEqual(hear(words),expected,words);
  }
  for (const words of ['2 biscuit 3 Lux','2 Maggi sugar','2 Maggi plus cereal 3 Lux','2 Maggi half kg salt']) {
    assert.equal(hear(words).type,'unclear',words);
  }
});

test('a correction to the last item preserves preceding items and their units', () => {
  for (const words of ['two Maggi and a kilo of sugar, sorry half a kilo', 'two Maggi and one kg sugar, mera matlab aadha kg sugar']) {
    assert.deepEqual(hear(words),{type:'add',lines:[line('maggi',2),line('sugar',0.5)]},words);
  }
  assert.deepEqual(hear('two Maggi and 250 grams of sugar, I mean 500'),
    {type:'add',lines:[line('maggi',2),line('sugar',0.5)]});
  assert.deepEqual(hear('250 grams of sugar and one kilo of atta, sorry two'),
    {type:'add',lines:[line('sugar',0.25),line('atta',2)]});
  assert.equal(hear('two Maggi, sorry three Lux').type,'unclear');
});

test('Hinglish inventory receipts, availability questions, and negation never add sale items', () => {
  for (const words of ['stock mein teen packet maggi daal do','स्टॉक में तीन पैकेट मैगी डाल दो']) {
    assert.deepEqual(hear(words),{type:'receive',id:'maggi',qty:3},words);
  }
  for (const words of ['do we have any Maggi?', 'मैगी है क्या?', 'is Maggi available?', 'have we got Maggi?']) {
    assert.deepEqual(hear(words),{type:'stock',id:'maggi'},words);
  }
  for (const words of ['teen packet maggi mat daalna','मैगी मत डालो','no add two Maggi','maggi nahi do packet']) {
    const result = hear(words);
    assert.equal(result.type,'unclear',words);
    assert.notEqual(result.retrySpeech,true,words);
  }
});
