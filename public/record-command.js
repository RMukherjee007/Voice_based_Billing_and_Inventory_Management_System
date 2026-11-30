import {startLiveCaptions} from './live-captions.js';
import {prepareSpeech} from './audio-input.js';
// Independent of the browser's SpeechRecognition service. Audio stays in memory.
export function attachRecorder({button, language, status, onTranscript, getContext, onCaption}) {
  let recorder;
  let worker;
  let requestedStop = false;
  let stopCaptions;
  let pendingJob = Promise.resolve();

  function idle() {
    recorder = null;
    button.disabled = false;
    button.textContent = 'Start recording';
    button.setAttribute('aria-pressed', 'false');
  }

  async function recordingSamples(blob) {
    const decoder = new AudioContext();
    let decoded;
    try { decoded = await decoder.decodeAudioData(await blob.arrayBuffer()); }
    finally { await decoder.close(); }
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return prepareSpeech((await offline.startRendering()).getChannelData(0));
  }

  // Share one model and serialize requests. Final inference waits only for
  // the current preview; closing the tap prevents further preview requests.
  function request(data, onStatus, onPartial) {
    const run = () => new Promise((resolve,reject) => {
      worker ??= new Worker('./transcriber.js', {type:'module'});
      worker.onmessage = ({data:message}) => {
        if (message.status) onStatus?.(message.status);
        else if (message.partial !== undefined) onPartial?.(message.partial);
        else if (message.error) reject(new Error(message.error));
        else resolve(message);
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        reject(new Error('Could not open the bundled voice engine. Reopen the counter from the local server and try again.'));
      };
      worker.postMessage(data, data.samples ? [data.samples.buffer] : []);
    });
    const result = pendingJob.then(run);
    pendingJob = result.catch(() => {});
    return result;
  }

  function finishCaptions() {
    stopCaptions?.();
    stopCaptions = null;
    onCaption?.('');
  }

  button.onclick = async () => {
    if (button.disabled) return;
    if (recorder?.state === 'recording') {
      requestedStop = true;
      button.disabled = true;
      button.setAttribute('aria-pressed', 'false');
      finishCaptions();
      recorder.stop();
      return;
    }
    button.disabled = true;
    window.speechSynthesis?.cancel();
    button.textContent = 'Opening microphone…';
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw Error('Recording requires a browser with microphone support on HTTPS or localhost.');
      status('Allow microphone access to record a command.');
      stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1, noiseSuppression:true, autoGainControl:true, echoCancellation:true}});
      if (document.hidden) throw Error('Return to the counter to start recording.');
      recorder = new MediaRecorder(stream);
      const chunks = [];
      const lang = language();
      const context = getContext?.();
      requestedStop = false;
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        finishCaptions();
        stream.getTracks().forEach(track => track.stop());
        button.disabled = true;
        button.textContent = 'Transcribing…';
        try {
          if (!requestedStop) { status('Microphone disconnected or recording was interrupted. Start recording to try again.'); return; }
          status('Transcribing on this device…');
          const samples = await recordingSamples(new Blob(chunks,{type:recorder.mimeType}));
          const result = await request({mode:'final', samples, lang, context}, status);
          if (!result.text?.trim()) throw Error('No speech detected. Try recording again.');
          await onTranscript(result.text.trim(), result, context);
        } catch(error) { status(error.message); }
        finally { idle(); }
      };
      recorder.onerror = () => { requestedStop = false; stream.getTracks().forEach(track=>track.stop()); };
      recorder.start(1000);
      if (onCaption) {
        stopCaptions = startLiveCaptions(stream, {
          display:onCaption,
          warmup:onStatus => request({mode:'warmup'}, onStatus),
          decode:(samples, onPartial) => request({mode:'preview', samples, lang}, undefined, onPartial)
        });
      }
      button.disabled = false;
      button.textContent = 'Stop recording';
      button.setAttribute('aria-pressed', 'true');
      status('Recording… Click Stop recording when you’re finished.');
    } catch(error) {
      stream?.getTracks().forEach(track=>track.stop());
      idle();
      status(error.name==='NotAllowedError'?'Microphone permission was denied. Allow microphone access for this site in your browser and system settings.':error.message);
    }
  };
}
