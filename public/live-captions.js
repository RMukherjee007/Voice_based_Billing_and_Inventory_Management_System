import {prepareSpeech} from './audio-input.js';

// Keep the latest eight seconds. While inference runs, newer audio replaces
// old blocks. Slow devices never build up a queue of obsolete hypotheses.
export function startLiveCaptions(stream, {warmup, decode, display}) {
  let active = true;
  let ready = false;
  let decoding = false;
  let audio, source, tap;
  let blocks = [];
  let sequence = 0;
  let lastVoice = 0;
  let lastDecodedVoice = 0;
  let lastStarted = -4;
  let caption = '';

  const show = text => { if (active && text) display(text); };
  function release() {
    if (tap) {
      tap.port.onmessage = null;
      tap.port.close();
      tap.disconnect();
    }
    source?.disconnect();
    if (audio && audio.state !== 'closed') audio.close().catch(() => {});
    audio = source = tap = null;
    blocks = [];
  }

  async function preview() {
    if (!active || !ready || decoding || lastVoice <= lastDecodedVoice ||
        sequence - lastStarted < 4 || blocks.length < 3) return;
    const samples = new Float32Array(blocks.length * 4000);
    blocks.forEach((block,i) => samples.set(block, i * 4000));
    lastDecodedVoice = lastVoice;
    lastStarted = sequence;
    let clip;
    try { clip = prepareSpeech(samples); } catch { return; }
    decoding = true;
    try {
      const result = await decode(clip, partial => {
        // Each window starts decoding from its first token again. Keep the
        // visible sentence in place while the decoder retraces its prefix.
        if (!caption.startsWith(partial)) {
          caption = partial;
          show(caption);
        }
      });
      if (result.text) {
        caption = result.text;
        show(caption);
      }
    } catch {
      if (active) {
        show('Live captions unavailable. Stop recording for the full transcript.');
        release();
        ready = false;
      }
    } finally {
      decoding = false;
    }
  }

  async function start() {
    audio = new AudioContext();
    if (!audio.audioWorklet) throw Error('Audio worklet unavailable');
    await Promise.all([audio.audioWorklet.addModule('./caption-input.js'), audio.resume()]);
    if (!active) return;
    source = audio.createMediaStreamSource(stream);
    tap = new AudioWorkletNode(audio, 'caption-input', {channelCount:1, channelCountMode:'explicit'});
    tap.port.onmessage = ({data}) => {
      if (!active) return;
      sequence++;
      let energy = 0;
      for (const sample of data) energy += sample * sample;
      if (energy / data.length > 0.000001) lastVoice = sequence;
      // Keep a short pause for word boundaries, without letting trailing
      // silence evict speech while the model loads or a decode is in flight.
      if (sequence - lastVoice <= 2) {
        blocks.push(data);
        if (blocks.length > 32) blocks.shift();
      }
      void preview();
    };
    source.connect(tap);
    // The worklet emits silence on its output; only its message port carries audio.
    tap.connect(audio.destination);
    await warmup(show);
    if (!active) return;
    ready = true;
    show('Listening…');
    void preview();
  }

  show('Preparing live captions…');
  start().catch(() => {
    show('Live captions unavailable. Stop recording for the full transcript.');
    release();
  });

  return () => {
    active = false;
    release();
  };
}
