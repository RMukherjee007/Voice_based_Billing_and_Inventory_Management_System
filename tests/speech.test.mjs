import test from 'node:test';
import assert from 'node:assert/strict';
import {attachRecorder} from '../public/record-command.js';

test('recording survives silence until a second click stops it and releases the microphone', async t=>{
  let stops=0, released=false;
  class Recorder {
    start(){ this.state='recording'; }
    stop(){ stops++; this.state='inactive'; this.onstop(); }
  }
  t.mock.timers.enable({apis:['setTimeout']});
  globalThis.window={MediaRecorder:Recorder};
  globalThis.document={hidden:false};
  globalThis.MediaRecorder=Recorder;
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    getUserMedia:async()=>({getTracks:()=>[{stop:()=>{released=true;}}]})
  }});
  t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.MediaRecorder;delete navigator.mediaDevices;});
  const button={setAttribute(){}};
  attachRecorder({button,language:()=>'en-IN',status(){},onTranscript(){}});
  await button.onclick();
  t.mock.timers.tick(120000);
  assert.equal(button.textContent,'Stop recording');
  assert.equal(stops,0);
  assert.equal(released,false);
  await button.onclick();
  await Promise.resolve();
  assert.equal(stops,1);
  assert.equal(released,true);
});
