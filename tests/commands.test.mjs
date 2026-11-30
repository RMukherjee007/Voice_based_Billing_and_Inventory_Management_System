import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommand,numericValue} from '../public/commands.js';
const products=[
  {id:'p',name:'Parle-G',aliases:['biscuit','parle g'],unit:'pcs'},
  {id:'m',name:'Marie',aliases:['biscuit'],unit:'pcs'},
  {id:'s',name:'Sugar',aliases:['cheeni'],unit:'kg'}
];
const parse=(text,context)=>parseCommand(text,products,context);
test('mixed-language basket and Hindi script give the same items',()=>{
  const basket={type:'add',lines:[{id:'p',qty:3},{id:'s',qty:0.5}]};
  assert.deepEqual(parse('Teen Parle-G aur aadha kilo cheeni'),basket);
  assert.deepEqual(parse('तीन पारले जी और आधा किलो चीनी'),basket);
});
test('set quantity in current basket; ambiguous catalog item asks for clarification',()=>{
  assert.deepEqual(parse('biscuit do kar do',{lines:[{id:'p',qty:3}]}),{type:'set',lines:[{id:'p',qty:2}]});
  assert.equal(parse('2 biscuit').type,'unclear');
});
test('delivery, confirmation and stock lookup',()=>{
  assert.deepEqual(parse('Receive 30 Parle-G at 10'),{type:'receive',id:'p',qty:30,price:10});
  assert.equal(parse('बिल पक्का').type,'confirm');
  assert.deepEqual(parse('Parle-G kitne bache?'),{type:'stock',id:'p'});
  assert.equal(numericValue('दस रुपये'),10);
});
test('the reported sugar order survives mixed scripts, ASR homophones and English unit plurals',()=>{
  for(const phrase of ['do kilo sugar','two kilo sugar','दो किलो शुगर','to kilo sugar.','2 kgs of sugar']) {
    assert.deepEqual(parse(phrase),{type:'add',lines:[{id:'s',qty:2}]},phrase);
  }
  assert.equal(parse('kilo sugar').type,'unclear');
  assert.equal(parse('unknown kilo sugar').type,'unclear');
});
test('ASR ampersands and brand spellings preserve both basket lines',()=>{
  const maggi={id:'maggi',name:'Maggi',unit:'pcs',aliases:[]};
  const result=parseCommand('2 packets of Maggie & half kilo sugar',[...products,maggi]);
  assert.deepEqual(result.lines,[{id:'maggi',qty:2},{id:'s',qty:.5}]);
});
