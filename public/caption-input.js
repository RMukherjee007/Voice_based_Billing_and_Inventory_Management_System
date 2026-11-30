// The recorder keeps the full utterance. This muted audio tap sends only a
// quarter second of mono 16 kHz PCM per message for the live caption window.
class CaptionInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(4000);
    this.index = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.block[this.index++] = this.sum / this.count;
      this.sum = this.count = 0;
      if (this.index === this.block.length) {
        this.port.postMessage(this.block, [this.block.buffer]);
        this.block = new Float32Array(4000);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('caption-input', CaptionInput);
