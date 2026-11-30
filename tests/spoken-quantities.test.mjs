import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../public/ledger.js';
import {numericValue, understandTurn} from '../public/commands.js';

const products = seed().products;
const order = (text,context) => understandTurn(text,products,context);
const single = qty => ({type:'add', lines:[{id:'sugar',qty}]});

test('spoken fractions and hundreds have the same quantity across scripts and units', () => {
  for (const [phrase,qty] of [
    ['सवा किलो चीनी',1.25], ['sawa do kilo sugar',2.25], ['साढ़े तीन किलो चीनी',3.5],
    ['paune do kilo cheeni',1.75], ['ढाई सौ ग्राम चीनी',0.25], ['do sau pachaas gram sugar',0.25],
    ['डेढ़ सौ ग्राम चीनी',0.15], ['पौने दो सौ ग्राम चीनी',0.175], ['सवा सौ ग्राम चीनी',0.125],
    ['सात सौ पचास ग्राम चीनी',0.75], ['two and a quarter kilos of sugar',2.25],
    ['three quarters of a kilo of sugar',0.75]
  ]) assert.deepEqual(order(phrase),single(qty),phrase);
});

test('quantity parsing preserves basket boundaries, questions, corrections and ambiguous speech', () => {
  assert.deepEqual(order('do maggi aur sawa kilo cheeni'),{
    type:'add',lines:[{id:'maggi',qty:2},{id:'sugar',qty:1.25}]
  });
  assert.deepEqual(order('how much sugar do we have'),{type:'stock',id:'sugar'});
  assert.deepEqual(order('sugar do kar do',{lines:[{id:'sugar',qty:1}]}),{type:'set',lines:[{id:'sugar',qty:2}]});
  for (const phrase of ['saadhe kilo cheeni','teen do kilo sugar','पौने किलो चीनी','साढ़े तीन पैकेट मैगी']) {
    assert.equal(order(phrase).type,'unclear',phrase);
  }
  const clarify = order('kilo sugar').clarification;
  assert.deepEqual(order('sawa do',{clarification:clarify}),single(2.25));
  assert.equal(numericValue('सवा दो सौ रुपये'),225);
});
