import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareSpeech} from '../public/audio-input.js';

test('quiet utterance survives long pauses and receives bounded gain',()=>{
  const x=new Float32Array(16000*4);
  for(let i=32000;i<36000;i++)x[i]=0.02*Math.sin(i/10);
  const clip=prepareSpeech(x);
  assert.ok(clip.length<20000 && clip.length>=4000);
  assert.ok(clip.some(v=>Math.abs(v)>.05));
  assert.equal(clip[0],0);
});
test('silence and a single mic click cannot produce a billing command',()=>{
  const x=new Float32Array(16000);
  assert.throws(()=>prepareSpeech(x),/too little speech/);
  x[400]=1;assert.throws(()=>prepareSpeech(x),/too little speech/);
});
