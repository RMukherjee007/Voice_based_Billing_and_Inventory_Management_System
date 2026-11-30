// Fold grammatical amounts before the basket parser splits on "and" or "aur".
// Leave unrelated adjoining numbers separate so the counter can ask which is meant.
const english = {
  zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9,
  ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16,
  seventeen:17, eighteen:18, nineteen:19, twenty:20, thirty:30, forty:40,
  fifty:50, sixty:60, seventy:70, eighty:80, ninety:90
};
const hindi = {
  ek:1, do:2, teen:3, char:4, chaar:4, paanch:5, panch:5, chhe:6, saat:7, aath:8, nau:9,
  das:10, dus:10, ग्यारह:11, gyarah:11, बारह:12, barah:12, तेरह:13, terah:13,
  चौदह:14, chaudah:14, पंद्रह:15, पन्द्रह:15, pandrah:15, pandra:15, सोलह:16, solah:16,
  सत्रह:17, satrah:17, अठारह:18, atharah:18, उन्नीस:19, unnis:19, bees:20,
  इक्कीस:21, ikkis:21, बाईस:22, बाइस:22, bais:22, तेईस:23, teis:23, चौबीस:24,
  chaubis:24, chaubees:24, पच्चीस:25, pachis:25, pachchees:25, पचहत्तर:75, pachhattar:75,
  tees:30, चालीस:40, chalees:40, pachaas:50, pachas:50, साठ:60,
  सत्तर:70, sattar:70, अस्सी:80, assi:80, नब्बे:90, nabbe:90,
  डेढ़:1.5, dedh:1.5, ढाई:2.5, dhai:2.5, ڈیڑھ:1.5, ڈھائی:2.5,
  ایک:1, چار:4, پانچ:5, سات:7, آٹھ:8, نو:9, پچاس:50, پچیس:25
};
const hindiFractions = new Map([
  ...['सवा','sava','sawa','sawaa','سوا'].map(w => [w,0.25]),
  ...['साढ़े','साढे','saadhe','sadhe','saade','ساڑھے'].map(w => [w,0.5]),
  ...['पौने','पौना','paune','pauna','پونے'].map(w => [w,-0.25])
]);
const hundred = new Set(['hundred','sau','सौ','سو']);

function atom(word) {
  if (Object.hasOwn(english,word)) return english[word];
  if (Object.hasOwn(hindi,word)) return hindi[word];
  if (/^\d+(?:\.\d+)?$/.test(word)) return Number(word);
}

function readFraction(words, i) {
  const offset = hindiFractions.get(words[i]);
  const next = atom(words[i+1]);
  if (Number.isInteger(next) && next >= 1 && next < 100) return {value:next + offset, end:i+1};
  // Sawa kilo = 1¼ kilos; pauna kilo = ¾ kilo. Saadhe/paune need a base.
  if (offset === 0.25) return {value:1.25,end:i};
  if (offset === -0.25 && (['पौना','pauna'].includes(words[i]) || hundred.has(words[i+1]))) {
    return {value:0.75,end:i};
  }
  return null;
}

export function foldNumbers(text) {
  const words = text.normalize('NFC')
    .replace(/\ba and a half\b/g,'1.5')
    .replace(/\bhalf (?:a|an)\b/g,'half')
    .replace(/\b(?:three|3) quarters?\b/g,'threequarters')
    .replace(/\b(?:a|one) quarter\b/g,'quarter')
    .replace(/\b(\d+)\s*\/\s*(2|4)\b/g, (_,n,d) => String(Number(n)/Number(d)))
    .split(/\s+/);
  const result = [];
  for (let i = 0; i < words.length; i++) {
    const start = i, token = words[i];
    let value = atom(token);
    if (hindiFractions.has(token)) {
      const fraction = readFraction(words,i);
      if (fraction) { value = fraction.value; i = fraction.end; }
    } else if (token === 'threequarters') value = 0.75;
    else if (hundred.has(token)) value = 100;
    if (value === undefined) {
      result.push(token);
      continue;
    }

    if (value > 0 && value <= 9.75 && hundred.has(words[i+1])) {
      value *= 100;
      i++;
    }
    if (hundred.has(words[i])) {
      const next = i + (words[i+1] === 'and' ? 2 : 1);
      const remainder = atom(words[next]);
      if (value % 100 === 0 && Number.isInteger(remainder) && remainder > 0 && remainder < 100) {
        value += remainder;
        i = next;
      }
    }
    // Only English tens take a separate unit word (twenty five). Hindi
    // adjacent cardinals are separate readings, not an additive phrase.
    const units = english[words[i+1]];
    if (Object.hasOwn(english,words[i]) && english[words[i]] >= 20 && english[words[i]] % 10 === 0 && units > 0 && units < 10) {
      value += units;
      i++;
    }
    if (words[i+1] === 'and') {
      const next = i + (words[i+2] === 'a' ? 3 : 2);
      const fractions = {half:0.5, quarter:0.25, threequarters:0.75};
      if (Number.isInteger(value) && Object.hasOwn(fractions,words[next])) {
        value += fractions[words[next]];
        i = next;
      }
    }
    if (words[i+1] === 'point' && Number.isInteger(value)) {
      let digits = '';
      let end = i + 2;
      while (end < words.length && Object.hasOwn(english,words[end]) && english[words[end]] < 10) {
        digits += english[words[end++]];
      }
      if (digits) {
        value += Number('0.' + digits);
        i = end - 1;
      }
    }
    // "do" may be the English auxiliary or the Hindi imperative in "kar do".
    result.push(token === 'do' && start === i ? token : value);
  }
  return result.join(' ');
}
