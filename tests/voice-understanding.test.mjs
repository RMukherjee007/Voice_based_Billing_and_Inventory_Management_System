import test from 'node:test';
import assert from 'node:assert/strict';
import {understandTurn} from '../public/commands.js';
import {seed,applyAction} from '../public/ledger.js';

const catalog = seed().products;
const understand = (words, context) => understandTurn(words, catalog, context);
const line = (type,id,qty) => ({type,lines:[{id,qty}]});

test('English and Hindi quantities preserve weight and do not split compound numbers into products', () => {
  for (const [words,qty] of [
    ['please add two hundred and fifty grams of sugar',0.25],
    ['one point two five kilo sugar',1.25], ['two and a half kilos of sugar',2.5],
    ['ढाई किलो चीनी',2.5], ['1/2 kg sugar',0.5], ['quarter kilo sugar',0.25],
    ['one kilo and two hundred grams of sugar',1.2], ['1.5kg 250g sugar',1.75],
    ['एक किलो दो सौ पचास ग्राम चीनी',1.25], ['۲۵۰ گرام چینی',0.25]
  ]) assert.deepEqual(understand(words),line('add','sugar',qty),words);
});

test('stock questions and deliveries never add a line to the bill', () => {
  for (const words of ['how much sugar do we have?', 'kitni cheeni hai?', 'sugar kitna bacha?']) {
    assert.deepEqual(understand(words),{type:'stock',id:'sugar'},words);
  }
  assert.deepEqual(understand('add two kilos of sugar to stock'),{type:'receive',id:'sugar',qty:2});
  assert.deepEqual(understand('we received twenty four packets of Maggi at fourteen rupees each'),
    {type:'receive',id:'maggi',qty:24,price:14});
  assert.deepEqual(understand('two kilos of sugar',{view:'stock'}),{type:'receive',id:'sugar',qty:2});
});

test('negation, partial matches, ambiguous amounts and incompatible units never dispatch a write', () => {
  for (const words of [
    'please do not add 2 kilos of sugar','no sugar please','remove two packets of Maggi',
    '2 sugar and magic cereal','2 sugar magic cereal','2 packets sugar','1 kg grams sugar',
    'two three kg sugar','receive two sugar at ten or twelve','receive two sugar at ten million',
    'two kg sugar or three kg atta','does two kilos sugar cost 100','-2 kg sugar'
  ]) assert.equal(understand(words).type,'unclear',words);
});

test('a correction can refer only to a uniquely identified draft line', () => {
  const rows=[{id:'maggi',qty:1},{id:'sugar',qty:1}];
  assert.deepEqual(understand('actually, make that three packets',{lines:rows,focusId:'maggi'}),line('set','maggi',3));
  assert.equal(understand('make it three',{lines:rows}).type,'unclear');
  assert.deepEqual(understand('two packets of Maggi, sorry make that three'),line('add','maggi',3));
  assert.deepEqual(understand('250 grams of sugar, I mean 500'),line('add','sugar',0.5));
});

test('a follow-up quantity or product resolves the original basket atomically', () => {
  const first=understand('two Maggi and grams of sugar');
  assert.deepEqual(understand('250',{clarification:first.clarification}),{type:'add',lines:[
    {id:'maggi',qty:2},{id:'sugar',qty:0.25}
  ]});
  const ambiguous=understand('two biscuits and three Maggi');
  assert.deepEqual(understand('Marie Gold',{clarification:ambiguous.clarification}),{type:'add',lines:[
    {id:'marie',qty:2},{id:'maggi',qty:3}
  ]});
});

test('owner-supplied names participate in matching and collisions ask for clarification', () => {
  const shop=seed();
  const learn=id=>applyAction(shop,{type:'voiceNames',productId:id,aliases:['chini powder']});
  learn('sugar');
  assert.deepEqual(understandTurn('two kg chini powder',shop.products),line('add','sugar',2));
  learn('atta');
  assert.equal(understandTurn('two kg chini powder',shop.products).type,'unclear');
});

test('clarifications retain the stock action and a bare yes cannot check out a different bill', () => {
  const ask = words => ({clarification:understand(words).clarification});
  assert.deepEqual(understand('Marie Gold',ask('how many biscuits are left')), {type:'stock',id:'marie'});
  assert.deepEqual(understand('three kg',ask('receive sugar at 51')), {type:'receive',id:'sugar',qty:3,price:51});
  assert.equal(understand('yes',ask('kilo sugar')).type,'unclear');
  assert.equal(understand('cancel',ask('kilo sugar')).type,'dismiss');
  assert.deepEqual(understand('confirm delivery'),{type:'confirm',target:'stock'});
});
