import test from 'node:test';
import assert from 'node:assert/strict';
import {startLiveCaptions} from '../public/live-captions.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

test('captions keep speech during model startup, coalesce previews and ignore late results after Stop', async t => {
  let tap, closed = 0, disconnected = 0;
  class Context {
    audioWorklet = {addModule:async () => {}};
    resume() {}
    createMediaStreamSource() { return {connect(){},disconnect(){}}; }
    close() { closed++; return Promise.resolve(); }
  }
  class Worklet {
    constructor() { tap = this; }
    port = {close(){}};
    connect() {}
    disconnect() { disconnected++; }
  }
  globalThis.AudioContext = Context;
  globalThis.AudioWorkletNode = Worklet;
  t.after(() => { delete globalThis.AudioContext; delete globalThis.AudioWorkletNode; });

  const output = [], jobs = [];
  let loaded;
  const stop = startLiveCaptions({}, {
    display:text => output.push(text),
    warmup:() => new Promise(resolve => { loaded = resolve; }),
    decode:(samples, partial) => new Promise(resolve => jobs.push({samples,partial,resolve}))
  });
  await tick();
  const input = amplitude => tap.port.onmessage({data:new Float32Array(4000).fill(amplitude)});
  for (let i=0; i<5; i++) input(0.05);
  for (let i=0; i<50; i++) input(0);
  assert.equal(jobs.length,0);
  loaded();
  await tick();
  assert.equal(jobs.length,1);
  assert.ok(jobs[0].samples.some(sample => sample > 0.04));
  jobs[0].partial('two');
  jobs[0].partial('two kilo');
  assert.equal(output.at(-1),'two kilo');
  for (let i=0; i<40; i++) input(0.1);
  assert.equal(jobs.length,1);
  jobs[0].resolve({text:'two kilo'});
  await tick();
  input(0.1);
  assert.equal(jobs.length,2);
  assert.ok(jobs[1].samples.length <= 8 * 16000);
  jobs[1].partial('two');
  assert.equal(output.at(-1),'two kilo');
  stop();
  assert.equal(tap.port.onmessage,null);
  assert.equal(closed,1);
  assert.equal(disconnected,1);
  jobs[1].partial('late');
  jobs[1].resolve({text:'late result'});
  await tick();
  assert.equal(output.at(-1),'two kilo');
});
