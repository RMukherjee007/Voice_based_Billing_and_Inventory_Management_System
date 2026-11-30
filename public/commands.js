import {foldNumbers} from './spoken-numbers.js';
// Interpret only shop actions we can identify. Ambiguous speech never produces a write.
const vocabulary = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5',
  '६': '6', '७': '7', '८': '8', '९': '9',
  'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char', 'पाँच': 'paanch',
  'पांच': 'paanch', 'छह': 'chhe', 'सात': 'saat', 'आठ': 'aath', 'नौ': 'nau',
  'दस': 'das', 'बीस': 'bees', 'तीस': 'tees', 'पचास': 'pachaas',
  'आधा': 'aadha', 'आधे': 'aadha', 'पाव': 'pav', 'पौना': 'pauna',
  'किलो': 'kg', 'ग्राम': 'gram', 'किलोग्राम': 'kg', 'और': 'aur', 'या': 'ya',
  'बिस्कुट': 'biscuit', 'बिस्किट': 'biscuit', 'बिस्किट्स': 'biscuits',
  'पारले': 'parle', 'जी': 'g', 'मारी': 'marie', 'चीनी': 'cheeni', 'दूध': 'doodh',
  'नमक': 'namak', 'चाय': 'chai', 'चावल': 'chawal', 'आटा': 'atta',
  'छोटे': 'chhote', 'छोटा': 'chhota', 'बड़े': 'bade', 'बड़ा': 'bada',
  'पैकेट': 'packet', 'पैकेट्स': 'packets', 'पैकेटों': 'packets', 'नया': 'naya',
  'बिल': 'bill', 'पक्का': 'pakka', 'रद्द': 'radd', 'टोटल': 'total',
  'कर': 'kar', 'करो': 'karo', 'कम': 'kam', 'डालो': 'daalo', 'करना': 'karna',
  'आज': 'aaj', 'का': 'ka', 'की': 'ki', 'के': 'ke', 'कितने': 'kitne',
  'कितना': 'kitna', 'कितनी': 'kitni', 'बचा': 'bacha', 'बची': 'bachi', 'बचे': 'bache',
  'हिसाब': 'hisaab', 'बताओ': 'batao', 'सुनाओ': 'sunao', 'बिका': 'bika',
  'बिके': 'bike', 'बेचा': 'becha', 'सबसे': 'sabse', 'ज़्यादा': 'zyada', 'ज्यादा': 'zyada',
  'आए': 'aaye', 'आये': 'aaye', 'आया': 'aaya', 'जोड़ो': 'jodo', 'जोड़': 'jod',
  'स्टॉक': 'stock', 'में': 'mein', 'हां': 'haan', 'हाँ': 'haan', 'नहीं': 'nahi',
  'रुपये': 'rupaye', 'रुपए': 'rupaye', 'रुपया': 'rupaya', 'बेचना': 'bechna',
  'है': 'hai', 'हैं': 'hain', 'हटा': 'hata', 'हटाओ': 'hatao', 'रहने': 'rehne',
  'वाला': 'wala', 'वाले': 'wale', 'वाली': 'wali', 'कार्टन': 'carton',
  'कल': 'kal', 'हफ्ते': 'hafte', 'पिछले': 'pichhle', 'श्रेणी': 'category',
  'शुगर':'sugar', 'शुगर्':'sugar', 'शक्कर':'cheeni', 'सक्कर':'cheeni', 'शुगर।':'sugar',
  'हाफ':'half', 'केजी':'kg', 'किलोग्रैम':'kg', 'किलोग्रॉम':'kg', 'किलोज':'kg',
  'मैगी':'maggi', 'मैग्गी':'maggi', 'मैगीज़':'maggi', 'पार्लेजी':'parle g', 'पारलेजी':'parle g',
  'पार्ले':'parle', 'लक्स':'lux', 'अमूल':'amul', 'टाटा':'tata',
  'सेल्स':'sales', 'कन्फर्म':'confirm', 'किलोस':'kg', 'पैकिट':'packet', 'पैकेज':'packet',
  'دو':'do', 'کلو':'kg', 'چینی':'cheeni', 'شگر':'sugar', 'اور':'aur', 'ہاف':'half',
  'آدھا':'aadha', 'حصاب':'hisaab', 'حساب':'hisaab', 'آج':'aaj', 'کا':'ka', 'بتاؤ':'batao', 'بتاو':'batao',
  'پاکیت':'packet', 'پاککٹ':'packet', 'پاکٹ':'packet', 'پکٹ':'packet', 'پککٹ':'packet', 'پیکٹس':'packets', 'مگی':'maggi', 'میگھی':'maggi',
  'آٹا':'atta', 'نمک':'namak', 'دودھ':'doodh', 'کلوگرام':'kg', 'گرام':'gram',
  'پیکٹوں':'packet', 'آدھے':'aadha',
  'تین':'teen', 'پیکٹ':'packet', 'میگی':'maggi', 'بل':'bill', 'پکا':'pakka',
  'पका':'pakka', 'बिक्री':'bikri', 'मुझे':'mujhe', 'देना':'dena', 'चाहिए':'chahiye',
  'मिल्क':'milk', 'साबुन':'sabun', 'पीस':'piece', 'मॅगी':'maggi', 'अजका':'aaj ka',
  'गोल्ड':'gold', 'नूडल्स':'noodles', 'दे':'de', 'डाल':'daal', 'ऐड':'add', 'एड':'add',
  'इसको':'isko', 'इसे':'ise', 'उसको':'usko', 'करदो':'kardo', 'मत':'mat',
  'क्या':'kya', 'बिना':'without', 'नही':'nahi', 'अभी':'abhi', 'आयी':'aayi', 'आई':'aayi', 'मेरा':'mera', 'मतलब':'matlab',
  'माफ़':'maaf', 'सॉरी':'sorry', 'क्वांटिटी':'quantity', 'स्टाक':'stock',
  aadhaa:'aadha', adhaa:'aadha', nahin:'nahi', shakkar:'cheeni', chini:'cheeni',
  paaka:'pakka', paka:'pakka', 'जी.':'g', ji:'g',
  maggie:'maggi', parleji:'parle g', 'parleg':'parle g', kgs:'kg', hisab:'hisaab',
  kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg', grams: 'gram',
  parley: 'parle', biscuits: 'biscuit', biskut: 'biscuit',
  biscuit: 'biscuit', biscut: 'biscuit', biskit: 'biscuit', biscuitss: 'biscuit',
  chota: 'chhota', chote: 'chhote', packets: 'packet', paiket: 'packet',
  pieces: 'piece', units: 'unit', cartons: 'carton', packs: 'pack'
};

const amounts = {
  one: 1, ek: 1, two: 2, do: 2, three: 3, teen: 3, four: 4, char: 4, chaar: 4,
  five: 5, paanch: 5, panch: 5, six: 6, chhe: 6, seven: 7, saat: 7,
  eight: 8, aath: 8, nine: 9, nau: 9, ten: 10, das: 10, dus: 10,
  twelve: 12, barah: 12, twenty: 20, bees: 20, thirty: 30, tees: 30,
  fifty: 50, pachaas: 50, half: 0.5, aadha: 0.5, adha: 0.5, pav: 0.25,
  paav: 0.25, quarter: 0.25, pauna: 0.75
};

export function normalize(input) {
  const latinDigits = String(input).normalize('NFKC').toLowerCase()
    .replace(/(?:don['’]t|dont)\b/g, 'do not')
    .replace(/(\d)\s*\/\s*(\d+)/g, (_,n,d) => Number(d) ? String(Number(n)/Number(d)) : 'invalid')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/&/g, ' and ')
    .replace(/\bpar(?:le|ley|lay|la|alle|ola)\s*(?:jee|ji|gie|gee)\b/g, 'parle g')
    .replace(/[०-९]/gu, d => vocabulary[d])
    .replace(/[۰-۹٠-٩]/gu, digit => String(digit.charCodeAt(0) & 15))
    .replace(/(\d)(?=[\p{L}])/gu, '$1 ')
    .replace(/\.(?!\d)/gu, ' ')
    .replace(/[^\p{L}\p{M}\p{N}.]+/gu, ' ');
  return foldNumbers(latinDigits.trim().split(/\s+/u).map(w => Object.hasOwn(vocabulary,w) ? vocabulary[w] : w).join(' '));
}

const unclear = message => ({ type: 'unclear', message });

function numberOf(word) {
  if (Object.hasOwn(amounts, word)) return amounts[word];
  return /^\d+(?:\.\d+)?$/.test(word) ? Number(word) : undefined;
}

export function numericValue(input) {
  const words = normalize(input).split(' ').filter(word=>!['rs','rupees','rupaye','rupaya','packet','piece','kg','units','unit'].includes(word));
  if(words.length!==1)return undefined;
  if(['zero','shunya','शून्य'].includes(words[0]))return 0;
  return numberOf(words[0]);
}

function matchProduct(text, products) {
  const padded = ' ' + text + ' ';
  const choices = [];
  for (const product of products) {
    let best = '';
    for (const alias of [product.name, ...(product.aliases ?? [])]) {
      const name = normalize(alias);
      if (name && padded.includes(' ' + name + ' ') && name.length > best.length) best = name;
    }
    if (best) choices.push({ product, alias: best });
  }
  // A full product name wins over its shorter, shared alias.
  const specific = choices.filter(a => !choices.some(b =>
    b.alias !== a.alias && (' ' + b.alias + ' ').includes(' ' + a.alias + ' ')));
  if (specific.length === 1) return specific[0];
  if (!specific.length) return {...unclear('Which item? Say its name as it appears in Stock.'),retrySpeech:true};
  const names = specific.map(x => x.product.name);
  return {...unclear('Which item did you mean: ' + names.join(' or ') + '?'), choices:specific.map(c=>({id:c.product.id,alias:c.alias}))};
}

function quantityFor(text, item, fallback) {
  // Recognizers often spell “two kilos” as “to kilo”. Only repair it in a quantity slot.
  text = text.replace(/^(?:add |please add )?to (?=kg\b|gram\b|packet\b|piece\b)/, 'two ');
  const words = text.trim().split(/\s+/u);
  const quantities = words.map(numberOf).filter(n => n !== undefined);
  if (!quantities.length && /\b(?:a|an) (?:kg|gram|packet|piece|pack|carton)\b/.test(text)) quantities.push(1);
  if (quantities.length > 1) return unclear('I heard more than one quantity. Please repeat the item and its quantity.');
  const weight = /\b(?:kg|g|gm|gms|gram)\b/.test(text);
  const allowed = new Set(['add','please','the','of','a','an','packet','pack','piece','unit','kg','g','gm','gms','gram',
    'carton','to','my','bill','in','basket','for','me','put','give','i','need','want','some','another',
    'aur','jodo','daalo','dalo','mujhe','dena','chahiye','ka','ki','ke','mein','hai','hain',
    'receive','received','delivery','restock','stock','aaye','aaya','aayi','into','inventory','just','we','got','our','today','me','make','change','set','quantity','it','that']);
  if (words.some(word => word && numberOf(word) === undefined && !allowed.has(word))) {
    if (!quantities.length && item.unit === 'kg') {
      return {...unclear('How much ' + item.name + '? Say the quantity and unit.'),needsQuantity:true,retrySpeech:true};
    }
    return {...unclear('I couldn’t match the whole request. Please repeat the item, quantity and unit.'),retrySpeech:true};
  }
  if (!quantities.length && (fallback === undefined || weight || item.unit === 'kg')) {
    return {...unclear('How much ' + item.name + '? Say the quantity and unit.'), needsQuantity:true};
  }
  if (item.unit === 'kg' && /\b(?:packet|pack|piece|unit)\b/.test(text)) {
    return unclear(item.name + ' is sold by weight. Please say how many kilos or grams.');
  }
  let qty = quantities[0] ?? fallback;
  if (weight && /\bkg\b/.test(text) && /\b(?:gram|g|gm|gms)\b/.test(text)) return unclear('Please use one weight unit.');
  if (weight && item.unit !== 'kg') return unclear('Please give the number of packs for ' + item.name + '.');
  if (item.unit === 'kg' && /\b(?:g|gm|gms|gram)\b/.test(text)) qty /= 1000;
  if (/\bcarton\b/.test(text)) {
    if (!item.cartonSize) return unclear('How many individual units arrived? The carton size is unknown.');
    qty *= item.cartonSize;
  }
  if (qty <= 0 || !Number.isFinite(qty) || qty > 1000000 ||
      (item.unit !== 'kg' && !Number.isInteger(qty))) {
    return unclear('Please repeat a valid quantity for ' + item.name + '.');
  }
  return { id: item.id, qty };
}

function lineFor(phrase, products, fallback) {
  const chosen = matchProduct(phrase, products);
  if (!chosen.product) return chosen;
  const withoutName = (' ' + phrase + ' ').replace(' ' + chosen.alias + ' ', ' ').trim();
  return quantityFor(withoutName, chosen.product, fallback);
}

// A recognizer can omit both the pause and the conjunction between two
// products. Infer the boundary only after a complete quantity + catalog name,
// when the next token starts a fresh quantity and every line validates.
function splitSpokenList(phrase, products) {
  if (!matchProduct(phrase, products).choices) return [phrase];
  const parts = [];
  const words = phrase.split(' ');
  let start = 0;
  for (let i = 1; i < words.length; i++) {
    if (numberOf(words[i]) === undefined) continue;
    const prefix = words.slice(start, i).join(' ');
    const match = matchProduct(prefix, products);
    if (match.product && (' ' + prefix).endsWith(' ' + match.alias) && !lineFor(prefix, products).type) {
      parts.push(prefix);
      start = i;
    }
  }
  const tail = words.slice(start).join(' ');
  return parts.length && !lineFor(tail, products).type ? [...parts, tail] : [phrase];
}

export function parseCommand(input, products, context = {}) {
  const commaParts = String(input).split(/[,，]/u);
  const mentionsItem = phrase => {
    const match = matchProduct(phrase, products);
    return match.product || match.choices;
  };
  let joined = commaParts[0];
  for (let i = 1; i < commaParts.length; i++) {
    const previous = normalize(commaParts[i - 1]);
    const next = normalize(commaParts[i]);
    const alreadyLinked = /\b(?:and|aur)$/.test(previous) ||
      /^(?:and|aur|sorry|i mean|actually|mera matlab|no|nahi)\b/.test(next);
    joined += (!alreadyLinked && mentionsItem(previous) && mentionsItem(next) ? ' and ' : ',') + commaParts[i];
  }
  let text = normalize(joined)
    // Combine adjacent weight units before splitting a spoken basket at "and".
    .replace(/\b(\d+(?:\.\d+)?) kg (?:and |aur )?(\d+) (?:gram|gms?|g)\b/g,
      (_, kilos, grams) => (Number(kilos) * 1000 + Number(grams)) + ' gram')
    .replace(/^(?:(?:um|uh|okay|ok|please|actually|hey|can you|could you|would you)\s+)+/, '')
    .replace(/\s+(?:please|thank you|thanks)$/, '')
    // In “add kar do” and “de do”, the final do belongs to the verb.
    .replace(/\badd (?:kar do|kardo|karo)\b/g, 'add')
    .replace(/\b(?:jod|jood) do\b/g, 'jodo')
    .replace(/\b(?:daal|dal|daalna) do\b/g, 'daalo')
    .replace(/\bde do\b/g, 'dena')
    .replace(/^(?:nahi |no )?(?:isko|ise|usko) (.+?) (?:kar do|kardo|karo)$/, 'make that $1');
  if (!text) return unclear('I didn’t hear a command. Please try again.');
  if (/\b(?:not|never add|no|nahi|mat|without|except|instead|minus|negative)\b/.test(text) || /[-−]\s*\d/.test(input)) {
    return unclear('Please say the final item and quantity you want on the bill.');
  }
  if (/\b(?:or|ya)\b/.test(text)) return unclear('Please choose one item and one quantity.');
  if (/^(?:new product|new item|naya samaan|naya सामान)$/.test(text)) return {type:'newProduct'};
  if (/^(?:help|madad|examples|commands|what can i say)$/.test(text)) return { type: 'help' };
  if (/^(?:cancel(?: (?:bill|sale|receipt))?|bill (?:cancel|radd)(?: karo)?|radd karo|never mind)$/.test(text)) return { type: 'cancel' };
  if (/^(?:confirm delivery|confirm receipt|confirm new item)$/.test(text)) return {type:'confirm',target:'stock'};
  if (/^(?:confirm bill|confirm sale)$/.test(text)) return {type:'confirm',target:'bill'};
  if (/^(?:bill (?:pakka|pukka)(?: karo)?|confirm(?: (?:bill|sale|receipt|delivery|new item))?|finish (?:bill|sale)|checkout|check out|haan(?: jodo)?|yes)$/.test(text)) return { type: 'confirm' };
  if (/^(?:total(?: (?:batao|please))?|bill total|hisaab sunao|what is the total|how much is the bill|what s the total|what is my total|tell me the total)$/.test(text)) return { type: 'total' };

  const stockLocation = /\b(?:stock|inventory) (?:mein|me)\b/.test(text);
  const stockAddition = stockLocation && /\b(?:add|daalo|dalo|jodo)\b/.test(text);
  const receiptIntent = stockAddition || /\b(?:receive|received|delivery|restock|aaye|aaya|aayi|add stock|into stock|to (?:the |my )?(?:stock|inventory)|stock (?:mein|me) (?:jodo|daalo))\b/.test(text);
  const stockQuery = /\b(?:bache|bacha|bachi|left|remaining|check stock|stock of|in stock)\b/.test(text) ||
    (text.includes('stock') && /kitn|how many/.test(text)) ||
    /^(?:do (?:we|i) have|have (?:we|i) got)\b/.test(text) ||
    /^(?:is|are) .+ available$/.test(text) || /\b(?:hai|hain) kya$/.test(text);
  if ((!receiptIntent && stockQuery) || /\b(?:kitna|kitni|kitne)\b.*\b(?:hai|hain)\b/.test(text) || /\bhow (?:much|many)\b.*\b(?:do (?:we|i) have|available)\b/.test(text)) {
    const result = matchProduct(text, products);
    if (result.choices) return {...result,clarification:{phrase:text,clauses:[text],type:'stock',choices:result.choices}};
    return result.product ? { type: 'stock', id: result.product.id } : result;
  }
  if (/\b(?:sales|revenue|bikri|becha|bika|bike|top seller|best selling|aaj ka hisaab|today s summary|dashboard|best seller|sold the most|sold today)\b/.test(text)) {
    let metric = 'summary';
    if (/\bcategory\b/.test(text)) metric = 'category';
    else if (/\b(?:top|best|sabse|most)\b/.test(text)) metric = 'product';
    else if (/\brevenue\b/.test(text)) metric = 'revenue';
    const period = /week|hafte/.test(text) ? 'week' : /yesterday|kal/.test(text) ? 'yesterday' : 'today';
    return { type: 'sales', metric, period };
  }
  if (receiptIntent && /^(?:did|how|when|what|do we|is|was)\b/.test(text)) return unclear('Ask for current stock or say the quantity received.');
  if (receiptIntent) {
    const chosen = matchProduct(text, products);
    if (chosen.choices) return {...chosen,clarification:{phrase:text,clauses:[text],type:'receive',choices:chosen.choices}};
    if (!chosen.product) return chosen;
    const priced = /\s+(?:at|price) (?:rs |rupees )?([\w.]+)(?: (?:rupees|rs|rupaye|rupaya))?(?: (?:each|per (?:packet|piece|kg)))?$|\s+([\w.]+) (?:rupaye|rupaya|rupees|rs)(?: each)?$/.exec(text);
    const price = priced ? numberOf(priced[1] ?? priced[2]) : undefined;
    if (priced && (!price || !Number.isFinite(price))) return unclear('Please repeat the selling price.');
    const quantityText = priced ? text.slice(0, priced.index) : text;
    const line = lineFor(quantityText, products);
    if (line.needsQuantity) return {...line,clarification:{quantityId:chosen.product.id,phrase:quantityText,clauses:[quantityText],type:'receive',price}};
    if (line.type) return line;
    return { type: 'receive', ...line, ...(price === undefined ? {} : {price}) };
  }
  if (/^(?:how|what|when|why|is|are|can|does|do we|kitna|kitne|kitni)\b/.test(text)) {
    return unclear('Try asking for the stock, bill total or sales.');
  }
  const repair = /^(.+?)\s+(?:sorry|i mean|mera matlab|actually)\s+(?:(?:make (?:it|that)|i meant) )?(.+)$/.exec(text);
  if (repair) {
    const original = parseCommand(repair[1], products, context);
    if (original.type !== 'add') return unclear('Please repeat the corrected order.');
    const last = original.lines[original.lines.length - 1];
    const item = products.find(p => p.id === last.id);
    let finalAmount = repair[2];
    const repeatedName = matchProduct(finalAmount, products);
    if (repeatedName.product?.id === item.id) {
      finalAmount = (' ' + finalAmount + ' ').replace(' ' + repeatedName.alias + ' ', ' ').trim();
    }
    const lastPhrase = repair[1].split(/\s+(?:and|aur)\s+/).pop();
    const finalClause = splitSpokenList(lastPhrase, products).pop();
    const {alias} = matchProduct(finalClause,[item]);
    const unitPhrase = (' ' + finalClause + ' ').replace(' ' + alias + ' ', ' ');
    if (item.unit === 'kg' && numberOf(finalAmount) !== undefined && /\b(?:g|gram|gm|gms)\b/.test(unitPhrase)) {
      finalAmount += ' gram';
    }
    // An inline correction must explicitly state the replacement quantity.
    if (!finalAmount.split(' ').some(w => numberOf(w) !== undefined) || /\b(?:and|aur|remove|add|set|change)\b/.test(finalAmount)) {
      return unclear('Please repeat the corrected order.');
    }
    const line = quantityFor(finalAmount, item);
    return line.type ? unclear('Please repeat the corrected order.') : {type:'add', lines:[...original.lines.slice(0,-1),line]};
  }
  // A spoken correction may name the last item by reference.
  const ref = /^(?:make|change|set) (?:it|that)(?: to)? (.+)$/.exec(text);
  if (ref) {
    const rows = context.lines ?? [];
    const row = rows.find(row => row.id === context.focusId) ?? (rows.length === 1 ? rows[0] : null);
    if (!row) return unclear('Which item should I change? Say its name and final quantity.');
    const item = products.find(item => item.id === row.id);
    if (!item) return unclear('Which item should I change?');
    const line = quantityFor(ref[1], item);
    return line.type ? line : {type:'set', lines:[line]};
  }
  const startsBill = /^(?:naya bill|new bill|new sale)\b/.test(text);
  text = text.replace(/^(?:naya bill|new bill|new sale)\s*/, '');
  if (!text) return { type: 'new' };
  if (/\b(?:sorry|actually|rather|instead|not)\b/.test(text)) return unclear('Please repeat the corrected order.');
  const change = /\b(?:make|change|set|kar do|kardo)\b/.test(text);
  const remove = /\b(?:remove|hata do|hatao|rehne do)\b/.test(text);
  const type = remove ? 'remove' : change ? 'set' : 'add';
  if (/\b(?:less|subtract|minus|kam)\b/.test(text)) return unclear('Say the final quantity, for example “biscuit do kar do”.');
  // “Kar do” and “hata do” contain the same word as the number two.
  text = text.replace(/\b(?:kar do|kardo|hata do|rehne do)\b/g, '').trim();
  const activeIds = new Set((context.lines ?? []).map(row => row.id));
  const pool = type !== 'add' && activeIds.size ? products.filter(item => activeIds.has(item.id)) : products;
  let clauses = text.split(/\s+(?:aur|and)\s+/);
  // “Ek aur biscuit daalo” is one addition.
  if (clauses.length === 2 && numberOf(clauses[0]) !== undefined) clauses.splice(0, 2, clauses.join(' '));
  if (type === 'add') clauses = clauses.flatMap(clause => splitSpokenList(clause, pool));
  const lines = [];
  for (const clause of clauses) {
    const chosen = matchProduct(clause, pool);
    if (!chosen.product) {
      return {...chosen, ...(chosen.choices ? {clarification:{phrase:clause, clauses, type, choices:chosen.choices}} : {})};
    }
    if (remove) {
      const rest = (' ' + clause + ' ').replace(' ' + chosen.alias + ' ', ' ').trim();
      if (!/^(?:(?:remove|hatao|the|from|my|bill|please)\s*)*$/.test(rest)) {
        return unclear('To remove the whole line, say remove and the item name. To change it, say the final quantity.');
      }
    }
    const line = remove ? { id: chosen.product.id, qty: 0 } : lineFor(clause, pool, change ? undefined : 1);
    if (line.needsQuantity) {
      const heard = lines.map(l => {
        const item = products.find(p => p.id === l.id);
        return l.qty + ' ' + item.unit + ' ' + item.name;
      }).join(', ');
      const message = heard ? 'I heard ' + heard + '. ' + line.message : line.message;
      return {...line, message, clarification:{quantityId:chosen.product.id, phrase:clause, clauses, type}};
    }
    if (line.type) return line;
    lines.push(line);
  }
  // A bare stock-screen quantity follows the screen's delivery workflow.
  if (type === 'add' && !startsBill && context.view === 'stock' && !/\b(?:bill|basket|sale)\b/.test(text)) {
    return lines.length === 1 ? {type:'receive', ...lines[0]} : unclear('Please receive one product at a time.');
  }
  return { type, lines };
}


// A follow-up can fill a missing slot without losing the other lines of a basket.
// Treat unrelated replies as fresh commands and revalidate the complete request.
export function understandTurn(input, products, context = {}) {
  const prior = context.clarification;
  if (!prior) return parseCommand(input, products, context);
  const answer = normalize(input);
  if (/^(?:yes|haan)$/.test(answer)) return {...unclear('Please say the item name or quantity so I can finish the request.'),clarification:prior};
  if (/^(?:no|nahi|cancel|never mind)$/.test(answer)) return {type:'dismiss'};
  let replacement;
  if (prior.quantityId && /^(?:[\p{L}\p{M}\d.]+)(?: (?:kg|gram|g|gm|gms|packet|piece|pack))?$/u.test(answer)) {
    const item = products.find(p => p.id === prior.quantityId);
    if (item && numberOf(answer.split(' ')[0]) !== undefined) {
      const originalUnit = (' ' + prior.phrase + ' ').replace(' ' + (matchProduct(prior.phrase,[item]).alias || item.name) + ' ', ' ').match(/\b(?:kg|gram|gms|gm|g)\b/)?.[0];
      const quantity = (answer.includes(' ') || !originalUnit) ? answer : answer + ' ' + originalUnit;
      replacement = quantity + ' ' + item.name;
    }
  } else if (prior.choices) {
    const matched = matchProduct(answer, products);
    if (matched.product && matched.alias === answer && prior.choices.some(c => c.id === matched.product.id)) {
      replacement = (' ' + prior.phrase + ' ').replace(' ' + prior.choices.find(c => c.id === matched.product.id).alias + ' ', ' ' + matched.product.name + ' ').trim();
    }
  }
  if (!replacement) {
    const fresh = parseCommand(input, products, context);
    if (fresh.type === 'unclear' && !fresh.clarification) {
      const item = products.find(p => p.id === prior.quantityId);
      const message = item && fresh.retrySpeech ? 'Please repeat the quantity and unit for ' + item.name + '.' : fresh.message;
      return {...fresh,message,clarification:prior};
    }
    return fresh;
  }
  let full = prior.clauses.map(c => c === prior.phrase ? replacement : c).join(' and ');
  if (prior.type === 'receive' && prior.quantityId) {
    full = 'receive ' + full + (prior.price === undefined ? '' : ' at ' + prior.price);
  }
  if (prior.type === 'set') full += ' kar do';
  if (prior.type === 'remove') full += ' hata do';
  return parseCommand(full, products, context);
}
