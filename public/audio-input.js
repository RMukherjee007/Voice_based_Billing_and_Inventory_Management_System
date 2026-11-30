// Whisper receives mono 16 kHz PCM. Keep quiet consonants around the voiced frames.
export function prepareSpeech(samples) {
  const frameSize = 320; // 20 ms
  const levels = [];
  let peak = 0;
  for (let start = 0; start < samples.length; start += frameSize) {
    const stop = Math.min(start + frameSize, samples.length);
    let energy = 0;
    for (let i = start; i < stop; i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
      energy += samples[i] ** 2;
    }
    levels.push(Math.sqrt(energy / (stop - start)));
  }
  const ordered = levels.slice().sort((a,b) => a-b);
  const voiced = ordered[Math.floor(ordered.length * 0.95)] || 0;
  const threshold = Math.max(0.0003, Math.min(voiced * 0.08, 0.012));
  const first = levels.findIndex(rms => rms >= threshold);
  const last = levels.findLastIndex(rms => rms >= threshold);
  if (peak < 0.001 || first < 0 || levels.filter(rms => rms >= threshold).length < 5) {
    throw Error('The microphone captured too little speech. Check the input device and try again.');
  }
  const clip = samples.slice(Math.max(0, first * frameSize - 4000), (last + 1) * frameSize + 4000);
  const gain = Math.min(6, 0.9 / peak);
  for (let i = 0; i < clip.length; i++) clip[i] *= gain;
  return clip;
}
