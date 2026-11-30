importScripts('./voice-assets.js');

const scope = self.registration.scope;
const shellPrefix = 'dukaan-hisaab-shell-' + scope;
const shellName = shellPrefix + '-v20';
const voicePrefix = 'dukaan-hisaab-voice-' + scope;
const voiceName = voicePrefix + self.voicePack.version;
const absolute = file => new URL(file, scope).href;
const shell = new Set([
  'index.html', 'style.css', 'app.js', 'ledger.js', 'commands.js', 'spoken-numbers.js',
  'speech-recovery.js', 'speech.js', 'record-command.js', 'audio-input.js', 'caption-input.js',
  'live-captions.js', 'transcriber.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'
].map(absolute));
const voice = new Set(self.voicePack.files.map(absolute));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellName);
    await cache.addAll([...shell].map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      const oldVoice = name.startsWith(voicePrefix) && name !== voiceName &&
        /^[a-f0-9]{64}$/.test(name.slice(voicePrefix.length));
      if ((name.startsWith(shellPrefix + '-v') && name !== shellName) || oldVoice) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// Save one shared copy from the local installation. Small devices can still
// use live voice against the local server if the browser runs out of space.
let preparation;
async function saveVoice() {
  const cache = await caches.open(voiceName);
  const saved = new Set((await cache.keys()).map(request => request.url));
  for (const url of voice) {
    if (!saved.has(url)) await cache.add(new Request(url, {cache:'no-store'}));
  }
}

self.addEventListener('message', event => {
  if (event.data !== 'prepare-offline') return;
  event.waitUntil((async () => {
    try {
      preparation ??= saveVoice().finally(() => { preparation = undefined; });
      await preparation;
      event.source?.postMessage('offline-ready');
    } catch {
      event.source?.postMessage('offline-incomplete');
    }
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(scope)) return;
  const target = event.request.mode === 'navigate' ? absolute('index.html') : url.href;
  const name = shell.has(target) ? shellName : voice.has(target) ? voiceName : null;
  if (!name) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    return await cache.match(target) || fetch(event.request);
  })());
});
