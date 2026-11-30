export function speak(text, language = 'en-IN') {
    const synthesis = window.speechSynthesis;
    if (!text || !synthesis || !window.SpeechSynthesisUtterance) return;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    const voices = synthesis.getVoices();
    const matching = voices.filter(voice => voice.lang.startsWith(utterance.lang.slice(0, 2)));
    const local = matching.filter(voice => voice.localService);
    const preferred = local.find(voice => voice.lang === utterance.lang) || local[0];
    if (!preferred) return;
    utterance.voice = preferred;
    synthesis.speak(utterance);
  }
