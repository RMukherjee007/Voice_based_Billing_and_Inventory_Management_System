import {normalize, numericValue, understandTurn} from './commands.js';

const possibleActions = new Set(['add','set','stock','receive']);
function weightUnits(clause) {
  return clause.replace(/\b(\d+(?:\.\d+)?) g\b/g, '$1 gram')
    .replace(/\b(?:gm|gms)\b/g, 'gram').split(' ').filter(word => word === 'kg' || word === 'gram');
}

const words = text => normalize(text).split(/\s+/).filter(Boolean);

function nameKey(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{M}]/gu,'').replace(/([a-z])\1+/g,'$1');
}

// Allow small spelling errors in product names only. Never use spelling
// distance to choose a number, a unit or an action.
function nearby(a,b) {
  if (a === b) return true;
  const limit = Math.min(a.length,b.length) >= 6 ? 2 : 1;
  if (Math.min(a.length,b.length) < 4 || a[0] !== b[0] || Math.abs(a.length-b.length) > limit) return false;
  let row = Array.from({length:b.length+1},(_,i)=>i);
  for (let i=1; i<=a.length; i++) {
    const next = [i];
    for (let j=1; j<=b.length; j++) {
      next[j] = Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
    }
    row = next;
  }
  return row[b.length] <= limit;
}

function itemMentioned(product, tokens) {
  for (const alias of [product.name, ...(product.aliases ?? [])]) {
    const parts = words(alias);
    const key = nameKey(parts.join(''));
    if (!key) continue;
    for (let i=0; i+parts.length<=tokens.length; i++) {
      const part = tokens.slice(i,i+parts.length);
      if (part.join(' ') === parts.join(' ')) return true;
      if (parts.some(w=>/\d/.test(w)) || part.some(w=>/\d/.test(w))) continue;
      if (nearby(key,nameKey(part.join('')))) return true;
    }
  }
  return false;
}

function productIds(command) {
  if (command.lines) return command.lines.map(line=>line.id);
  return command.id ? [command.id] : [];
}

// A romanized Hindi reading sometimes splits "kilo" or adds a final k.
// Repair only the unit between a recognized quantity and a following noun.
function repairUnit(text) {
  return text.replace(/(\S+)\s+(?:k[ie]lo[kq]|ke lok)(?=\s+[\p{L}\p{M}])/giu,
    (match, amount) => numericValue(amount) !== undefined ? amount + ' kilo' : match);
}

// When answering “how much Sugar?”, the shopkeeper only has to repeat the
// amount. The pending question supplies the item and the rest of the basket.
function recoverQuantityReply(tokens, candidates, context) {
  if (!context.clarification?.quantityId || tokens.length !== 2 ||
      !['kg','gram','packet','piece'].includes(tokens[1]) ||
      context.products.some(item => itemMentioned(item, tokens))) return null;
  const readings = new Map();
  for (const text of candidates) {
    const parts = words(text);
    if (parts.length !== 2 || parts[1] !== tokens[1]) continue;
    const amount = numericValue(parts[0]);
    if (!(amount > 0)) continue;
    const action = understandTurn(text,context.products,context);
    if (action.type === context.clarification.type) readings.set(amount,text);
  }
  return readings.size === 1 ? readings.values().next().value : null;
}

export function chooseRecovery(original, candidates, context) {
  const {products} = context;
  const heard = understandTurn(original,products,context);
  if (!heard.retrySpeech) return null;
  const tokens = words(original);
  const quantityReply = recoverQuantityReply(tokens, candidates, context);
  if (quantityReply) return quantityReply;
  const amounts = tokens.filter(w=>/^\d+(?:\.\d+)?$/.test(w));
  const prior = heard.clarification;
  const clauses = prior?.clauses ?? tokens.join(' ').split(/\s+(?:and|aur)\s+/);
  const agreed = new Map();
  for (const raw of candidates) {
    const text = repairUnit(raw);
    const command = understandTurn(text,products,context);
    if (!possibleActions.has(command.type)) continue;
    if (prior && prior.type !== command.type) continue;
    const ids = productIds(command);
    if (prior?.quantityId && !ids.includes(prior.quantityId)) continue;
    if (ids.some(id=>!itemMentioned(products.find(p=>p.id===id),tokens))) continue;
    const candidateTokens = words(text);
    if (!amounts.every(amount=>candidateTokens.includes(amount))) continue;
    // A retry must preserve an explicitly heard weight unit on the same line.
    const alternatives = candidateTokens.join(' ').split(/\s+(?:and|aur)\s+/);
    if (clauses.some((clause, index) => weightUnits(clause).some(unit =>
      !weightUnits(alternatives[index] || '').includes(unit)))) continue;
    // Keep *all* previously resolved lines, including their quantities.
    if (clauses.length > 1) {
      if (command.lines?.length !== clauses.length) continue;
      const dropped = clauses.some((clause,index)=>{
        if (clause === prior?.phrase) return false;
        const known = understandTurn(clause,products,context).lines?.[0];
        return known && (known.id !== command.lines[index].id || known.qty !== command.lines[index].qty);
      });
      if (dropped) continue;
    }
    // Group alternate spellings by the action they'd actually perform.
    const signature = JSON.stringify(command);
    if (!agreed.has(signature)) agreed.set(signature,text);
  }
  return agreed.size === 1 ? agreed.values().next().value : null;
}
