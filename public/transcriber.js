import {chooseRecovery} from './speech-recovery.js';
import {understandTurn} from './commands.js';

let transcriber;

async function load() {
  const {pipeline, env} = await import('./vendor/transformers/transformers.min.js');
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.useBrowserCache = false;
  env.localModelPath = new URL('./models/', import.meta.url).href;
  env.backends.onnx.wasm.wasmPaths = new URL('./vendor/transformers/', import.meta.url).href;
  env.backends.onnx.wasm.numThreads = 1;
  return pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
    quantized: true,
    progress_callback(event) {
      if (event.status === 'progress' && event.total && event.file.endsWith('.onnx')) {
        self.postMessage({status: 'Loading local voice model · ' + Math.floor(event.progress) + '%'});
      }
    }
  });
}

// Supply the shop's actual vocabulary as preceding context for a short
// recording. Decode only newly generated tokens, never the prompt itself.
async function decodeWithCatalog(samples, language, products) {
  const {tokenizer, processor, model} = transcriber;
  const names = products.slice(0, 32).map(p => [p.name, ...(p.aliases ?? []).slice(0, 2)].join(', '));
  const terms = language === 'hindi' ? 'किलो, आधा किलो, ग्राम, पैकेट, चीनी' : 'kilos, half a kilo, grams, packets';
  const prompt = tokenizer.encode(' ' + terms + ', ' + names.join(', '), null, {add_special_tokens:false}).slice(0, 96);
  const tokenId = token => tokenizer.model.tokens_to_ids.get(token);
  const prefix = [tokenId('<|startofprev|>'), ...prompt, tokenId('<|startoftranscript|>'),
    ...tokenizer.get_decoder_prompt_ids({language, task:'transcribe', no_timestamps:true}).map(pair => pair[1])];
  const features = await processor(samples);
  const sequences = await model.generate(features.input_features, {
    decoder_input_ids:prefix, forced_decoder_ids:null, num_beams:3, num_return_sequences:3, max_new_tokens:128
  });
  return sequences.map(tokens => tokenizer.decode(tokens.slice(prefix.length), {skip_special_tokens:true}).trim());
}

self.onmessage = async ({data}) => {
  try {
    transcriber ??= await load();
    if (data.mode === 'warmup') {
      self.postMessage({ready:true});
      return;
    }
    const language = data.lang === 'hi-IN' ? 'hindi' : 'english';
    if (data.mode === 'preview') {
      let last = '';
      const result = await transcriber(data.samples, {
        language, task:'transcribe', num_beams:1, max_new_tokens:64,
        callback_function(beams) {
          const partial = transcriber.tokenizer.decode(beams[0].output_token_ids, {skip_special_tokens:true}).trim();
          if (partial && partial !== last && !partial.endsWith('�')) {
            last = partial;
            self.postMessage({partial});
          }
        }
      });
      self.postMessage({text:result.text.trim()});
      return;
    }
    async function decode(language, beams) {
      const {text} = await transcriber(data.samples, {
        language, task:'transcribe', num_beams:beams,
        chunk_length_s:30, stride_length_s:5, max_new_tokens:160
      });
      return text.trim();
    }
    self.postMessage({status:'Transcribing on this device…'});
    // Keep previews fast. Compare three decoding paths for the committed order.
    const text = await decode(language, 3);
    const context = data.context;
    if (context?.products && !context.freeform) {
      const interpret = words => understandTurn(words, context.products, context);
      const first = interpret(text);
      // Keep explicit clarifications and refusals. Only revisit audio that the
      // catalog/grammar couldn't ground. A recovered reading requires review.
      if (first.retrySpeech) {
        self.postMessage({status:'Checking the recording in Hindi and English…'});
        const alternateLanguage = language === 'english' ? 'hindi' : 'english';
        const readings = [];
        // A Hindi utterance can yield a mix of Roman, Hindi and Urdu script.
        // The translation pass supplies a second reading of the same audio.
        if (language === 'hindi' && first.clarification?.quantityId) {
          try {
            const alternate = await transcriber(data.samples,{
              language, task:'translate', num_beams:1, chunk_length_s:30, stride_length_s:5, max_new_tokens:160
            });
            readings.push(alternate.text.trim());
          } catch {
            // A failed secondary pass should never discard the first transcript.
          }
        }
        for (const candidateLanguage of [language, alternateLanguage]) {
          try {
            if (data.samples.length <= 28 * 16000) {
              readings.push(...await decodeWithCatalog(data.samples, candidateLanguage, context.products));
            } else {
              readings.push(await decode(candidateLanguage, 3));
            }
          } catch {
            // Evaluate any reading already available from the previous pass.
          }
        }
        const candidate = chooseRecovery(text, readings, context);
        if (candidate) {
          self.postMessage({text:candidate, original:text, review:true});
          return;
        }
      }
    }
    self.postMessage({text});
  } catch (error) {
    self.postMessage({error:'Local transcription failed: ' + error.message});
  }
};
