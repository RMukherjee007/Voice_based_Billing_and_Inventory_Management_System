import {openLedger} from './ledger.js';
import {understandTurn,numericValue} from './commands.js';
import {attachRecorder} from './record-command.js';
import {speak} from './speech.js';

const $ = selector => document.querySelector(selector);
const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0}).format(value);
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const getView = () => ['stock','sales'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'bill';
let setup = null, clarification = null, focusId = null, review = null;
function voiceContext() {
  return {products:state?.products, lines:state?.draft.lines.map(l => ({id:l.productId,qty:l.qty})),
    draftId:state?.draft.id, pendingAction:pending?.action, view:getView(), focusId, clarification, freeform:Boolean(setup || review)};
}
let ledger, state, pending = null, period = 'today', busy = false;
let spokenReplies = false;
try { spokenReplies = localStorage.getItem('dukaan-spoken-replies') === 'on'; } catch {}
const language = () => $('#lang').value;
const hi = () => language() === 'hi-IN';
const product = id => state.products.find(p=>p.id===id);
const unit = p => p.unit==='kg'?'kg':'pcs';
const linePrice = (p, qty) => Math.round(p.price * qty * 100)/100;
const total = () => state.draft.lines.reduce((sum,line)=>sum+linePrice(product(line.productId),line.qty),0);
const status = text => { $('#feedback').textContent = text; };
attachRecorder({
  button: $('#mic'), language, status,
  getContext: voiceContext,
  onCaption(text) {
    $('.caption-label').textContent = 'Live captions';
    $('#captions').hidden = !text;
    if ($('#captionText').textContent !== text) $('#captionText').textContent = text;
  },
  onTranscript: async (text, result, start) => {
    $('.caption-label').textContent = 'Heard';
    $('#captionText').textContent = result.original || text;
    $('#captions').hidden = false;
    const current = voiceContext();
    if (start.view !== current.view || start.draftId !== current.draftId || start.pendingAction !== current.pendingAction ||
        JSON.stringify(start.lines) !== JSON.stringify(current.lines) || start.focusId !== current.focusId ||
        start.clarification !== current.clarification || start.freeform !== current.freeform) {
      status('The counter changed while you were speaking. Please record the order again.');
      return;
    }
    if (result.review) {
      const command = understandTurn(text,state.products,current);
      if (command.type === 'unclear') { say(command.message,true); return; }
      setReview({text, draftId:state.draft.id, question:reviewQuestion(command,text)});
      say(review.question,true);
      return;
    }
    await execute(text, true);
  }
});
const channel = typeof BroadcastChannel==='function'?new BroadcastChannel('dukaan-ledger-updates'):null;

function setReview(candidate) {
  review = candidate;
  $('#reviewButtons').hidden = !candidate;
  if (candidate) {
    $('[data-review="yes"]').textContent = hi()?'हाँ, सही है':'Use this reading';
    $('[data-review="no"]').textContent = hi()?'नहीं':'Discard';
  }
}
function reviewQuestion(command, transcript) {
  const quantity = ({id,qty}) => {
    const item = product(id);
    const measure = item.unit === 'kg' ? (hi()?'किलो':'kg') : (hi()?'पीस':'pcs');
    return qty + ' ' + measure + ' ' + item.name;
  };
  let question;
  if (command.type === 'add' || command.type === 'set') {
    const items = command.lines.map(quantity).join(hi()?' और ':' and ');
    if (command.type === 'add') question = hi()?items+' बिल में जोड़ें?':'Add '+items+' to the bill?';
    else question = hi()?'मात्रा बदलकर '+items+' करें?':'Change the quantity to '+items+'?';
  } else if (command.type === 'receive') {
    const price = command.price === undefined ? '' : (hi()?' की कीमत ':' at ')+money(command.price);
    question = hi()?quantity(command)+price+' स्टॉक में जोड़ें?':'Receive '+quantity(command)+price+'?';
  } else {
    question = hi()?'क्या आपने कहा “'+transcript+'”?':'Did you mean “'+transcript+'”?';
  }
  return question + (hi()?' हाँ या नहीं कहें।':' Say yes or no.');
}
function say(text, vocal) {
  status(text);
  if (vocal && spokenReplies) speak(text, language());
}
async function write(action) {
  state = await ledger.update(action);
  channel?.postMessage('updated');
  render();
}
function report() {
  const start = new Date(), end = new Date();
  start.setHours(0,0,0,0);
  end.setHours(24,0,0,0);
  if(period==='week') start.setDate(start.getDate()-6);
  if(period==='yesterday') {start.setDate(start.getDate()-1); end.setDate(end.getDate()-1);}
  const sales = state.sales.filter(s=>new Date(s.createdAt)>=start && new Date(s.createdAt)<end);
  const categories=new Map(), items=new Map();
  for(const sale of sales) for(const row of sale.lines) {
    categories.set(row.category,(categories.get(row.category)||0)+linePrice(row,row.qty));
    if(row.unit!=='kg') items.set(row.name,(items.get(row.name)||0)+row.qty);
  }
  const ranked = scores => [...scores].sort((a,b)=>b[1]-a[1]);
  return {sales,sum:sales.reduce((n,s)=>n+s.total,0),categories:ranked(categories),items:ranked(items)};
}
function billAside() {
  const rows=state.draft.lines.map(line=>{
    const p=product(line.productId);
    return '<div class="line"><div><b>'+escape(p.name)+'</b><small><button class="editQty" data-quantity="'+escape(p.id)+'" aria-label="Edit quantity of '+escape(p.name)+'">'+line.qty+' '+unit(p)+'</button> × '+money(p.price)+'</small></div><b>'+money(linePrice(p,line.qty))+'</b><button data-remove="'+escape(p.id)+'" aria-label="Remove '+escape(p.name)+'">×</button></div>';
  }).join('');
  return '<div class="receiptHead"><h2>Current bill</h2><div class="sub">'+state.draft.lines.length+' '+(state.draft.lines.length===1?'line item':'line items')+'</div></div>'+
    (rows||'<div class="empty">Your bill is empty.<br><small>Speak a basket or choose an item.</small></div>')+
    '<div class="total">Total payable<strong>'+money(total())+'</strong></div><button class="primary" id="checkout" '+(!rows?'disabled':'')+'>Confirm bill</button>'+
    (rows?'<button class="secondary" id="clear">Discard draft</button>':'');
}
function render() {
  const view=getView();
  document.body.dataset.view = view;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + view) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const headings = {
    bill:['Billing counter','Speak the items,','build the bill.','Try “two packets of Maggi and half a kilo of sugar.”'],
    stock:['Stock register','Speak the delivery,','update your stock.','Try “receive thirty packets of Parle-G at ten rupees each.”'],
    sales:['Sales dashboard','Ask about sales,','see your totals.','Try “aaj ka hisaab batao” for today’s sales.']
  };
  const [label, title, emphasis, tip] = headings[view];
  $('#title').textContent = label;
  $('#voiceTitle span').textContent = title;
  $('#voiceTitle em').textContent = emphasis;
  $('#voiceTip').textContent = tip;
  const workspace=$('#workspace');
  if(view==='bill') {
    workspace.innerHTML='<div class="panel"><div class="sectionTop"><h2>Quick items</h2><span>Tap to add</span></div><div class="catalog">'+state.products.map(p=>'<button class="product" data-add="'+escape(p.id)+'"><span class="tile" aria-hidden="true">'+escape(p.name[0])+'</span><span><b>'+escape(p.name)+'</b><small>'+money(p.price)+' / '+unit(p)+'</small></span></button>').join('')+'</div></div>';
  } else if(view==='stock') {
    workspace.innerHTML='<div class="panel"><div class="sectionTop"><h2>Inventory</h2><button id="newItem">New item</button></div>'+state.products.map(p=>'<div class="line"><div><b>'+escape(p.name)+'</b><small>'+escape(p.category)+' · '+money(p.price)+' / '+unit(p)+'</small><button data-names="'+escape(p.id)+'">Voice names</button></div><span>'+p.stock+' '+unit(p)+'</span><button data-receive="'+escape(p.id)+'">Receive</button></div>').join('')+'</div>';
  } else {
    const r=report();
    workspace.innerHTML='<div class="panel"><div class="sectionTop"><h2>Sales overview</h2><select id="period" aria-label="Sales period"><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">Last 7 days</option></select></div><div class="line">Revenue<strong class="metric">'+money(r.sum)+'</strong></div><div class="line">Bills recorded<b>'+r.sales.length+'</b></div><div class="line">Top packaged item<b>'+escape(r.items[0]?.[0]||'—')+'</b></div><h2 class="summary">Category revenue</h2>'+ (r.categories.map(([name,v])=>'<div class="line">'+escape(name)+'<b>'+money(v)+'</b></div>').join('')||'<p class="empty">No sales in this period.</p>')+'</div>';
    $('#period').value=period;
  }
  if(view==='sales'){
    $('#aside').innerHTML='<div class="receiptHead"><h2>Recent bills</h2></div>'+(report().sales.slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,12).map(s=>'<div class="line"><div><b>'+new Date(s.createdAt).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})+'</b><small>'+s.lines.map(l=>escape(l.name)+' × '+l.qty).join(', ')+'</small></div><b>'+money(s.total)+'</b></div>').join('')||'<div class="empty">Confirmed bills appear here.</div>');
  } else $('#aside').innerHTML=billAside();
  if(pending) $('#aside').insertAdjacentHTML('afterbegin','<div class="receiptHead"><h2>Confirm delivery</h2><p>'+escape(pending.description)+'</p><button id="acceptReceipt">Receive stock</button> <button id="cancelReceipt">Cancel</button></div>');
}
async function confirm(vocal) {
  if(pending) {
    const action=pending.action;
    await write(action);
    pending=null; render();
    say(hi()?'स्टॉक अपडेट हो गया।':'Delivery saved. Stock updated.',vocal);
    return;
  }
  const payable=money(total());
  await write({type:'sale',draftId:state.draft.id});
  say(hi()?'बिल पक्का। कुल '+payable:'Bill saved · '+payable+'. Inventory updated.',vocal);
}
async function execute(text,vocal=false) {
  if(busy||!ledger) return;
  busy=true;
  try {
    const reply = text.trim().replace(/[.!?।]+$/u, '').trim();
    if (review) {
      const candidate = review;
      if (/^(?:yes(?: please)?|haan(?: ji)?|ji haan|(?:जी )?(?:हाँ|हां)(?: जी)?|(?:جی )?ہاں)$/iu.test(reply)) {
        setReview(null);
        if (state.draft.id !== candidate.draftId) {say('The bill changed. Please repeat your command.',vocal);return;}
        text = candidate.text;
      } else if (/^(no|cancel|nahi|नहीं|نہیں)$/i.test(reply)) {
        setReview(null);
        say('Discarded that reading. Please repeat your command.',vocal);return;
      } else {
        const replacement = understandTurn(text,state.products,voiceContext());
        if (['unclear','confirm','cancel','dismiss'].includes(replacement.type)) {
          say(candidate.question,vocal);
          return;
        }
        setReview(null);
      }
    }
    if(setup) {
      if (/^(cancel|radd karo|रद्द करो)$/i.test(reply)) { setup=null; say('Item setup cancelled.',vocal); return; }
      if(!setup.name) { setup.name=reply;say('Which category? For example, biscuits or staples.',vocal);return; }
      if(!setup.category){setup.category=reply;say('Sold by piece or kilogram?',vocal);return;}
      if(!setup.unit){
        if(/kg|kilo|किलो/i.test(text))setup.unit='kg';
        else if(/piece|packet|pack|पीस|पैकेट/i.test(text))setup.unit='pcs';
        else {say('Say piece or kilogram.',vocal);return;}
        say('Selling price in rupees?',vocal);return;
      }
      const value=numericValue(text);
      if(!setup.price){
        if(!(value>0)){say('Repeat the selling price, for example ten rupees.',vocal);return;}
        setup.price=value;say('How many units are in stock?',vocal);return;
      }
      if(value===undefined || value<0 || (setup.unit==='pcs' && !Number.isInteger(value))){say('Repeat the opening quantity.',vocal);return;}
      pending={action:{...setup,type:'create',stock:value,aliases:[]},description:setup.name+' · '+value+' '+setup.unit+' at '+money(setup.price)};
      setup=null;render();say(pending.description+' — confirm new item?',vocal);return;
    }
    const cmd=understandTurn(text,state.products,voiceContext());
    clarification=cmd.clarification||null;
    if(cmd.type==='dismiss') say('Request cancelled.',vocal);
    else if(cmd.type==='confirm') {
      if (cmd.target === 'stock' && !pending) say('There is no stock entry to confirm.',vocal);
      else if (cmd.target === 'bill' && pending) say('Confirm or cancel the stock entry first.',vocal);
      else await confirm(vocal);
    }
    else if(cmd.type==='cancel') {
      if(pending){pending=null;render();}else await write({type:'clear'});
      say(hi()?'रद्द कर दिया।':'Draft cancelled.',vocal);
    }else if(pending) say('Confirm or cancel the pending delivery first.',vocal);
    else if(cmd.type==='newProduct') {
      setup={};
      say('What is the product name?',vocal);
    }else if(cmd.type==='receive'){
      const p=product(cmd.id);
      pending={action:{type:'receive',productId:p.id,qty:cmd.qty,...(cmd.price===undefined?{}:{price:cmd.price})},description:p.name+' · '+cmd.qty+' '+unit(p)+' at '+money(cmd.price??p.price)};
      render();
      say(pending.description+(hi()?'। स्टॉक में जोड़ें?':' — confirm delivery?'),vocal);
    }else if(['add','set','remove'].includes(cmd.type)) {
      if(cmd.type==='add') await write({type:'basket',lines:cmd.lines.map(l=>({productId:l.id,qty:l.qty}))});
      else if(cmd.lines.length===1) await write({type:cmd.type,productId:cmd.lines[0].id,qty:cmd.lines[0].qty});
      else throw Error('Please correct one item at a time.');
      focusId = cmd.type !== 'remove' && cmd.lines.length === 1 ? cmd.lines[0].id : null;
      const added = cmd.type !== 'remove' ? cmd.lines.map(({id, qty}) => {
        const item = product(id);
        return qty + ' ' + unit(item) + ' ' + item.name;
      }).join(', ') + '. ' : '';
      say(added + (hi()?'बिल का कुल ':'Bill total · ')+money(total()),vocal);
    }else if(cmd.type==='total') say((hi()?'कुल ':'Bill total · ')+money(total()),vocal);
    else if(cmd.type==='stock'){
      const p=product(cmd.id);
      say(p.name+' · '+p.stock+' '+unit(p)+(hi()?' बाकी।':' in stock.'),vocal);
    }else if(cmd.type==='sales'){
      period=cmd.period||'today'; location.hash='sales';render();
      const r=report(), top=cmd.metric==='category'?r.categories[0]:cmd.metric==='product'?r.items[0]:null;
      say(top?top[0]+' · '+(cmd.metric==='category'?money(top[1]):top[1]+' pcs'):(hi()?'बिक्री ':'Sales · ')+money(r.sum)+' · '+r.sales.length+(hi()?' बिल':r.sales.length===1?' bill':' bills'),vocal);
    }else if(cmd.type==='help') guide();
    else if(cmd.type==='new') {location.hash='bill';say(state.draft.lines.length?'Finish or cancel your current bill first.':'Ready for items.',vocal);}
    else say(cmd.message||'Please repeat the item and quantity.',vocal);
  } catch(error){say(error.message,vocal);}
  finally {busy=false;}
}
function modal(title,body) {
  $('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=body;
  if(!$('#dialog').open) $('#dialog').showModal();
}
function guide() {
  const samples=['New product','Receive 30 Parle-G at 10','Confirm delivery','Teen Parle-G aur aadha kilo cheeni','Parle-G do kar do','Bill pakka','Parle-G kitne bache?','Aaj ka hisaab batao'];
  modal('Voice guide','<p>Tap Start recording, say the items and quantities, then tap Stop. Check the bill before confirming.</p><ul>'+samples.map(s=>'<li>'+s+'</li>').join('')+'</ul><label><input type="checkbox" id="spokenReplies" '+(spokenReplies?'checked':'')+'> Speak replies aloud</label>');
}
function editVoiceNames(id) {
  const item = product(id);
  modal('Voice names for ' + item.name,
    '<form id="namesForm"><label class="field">Names you use for this item, separated by commas' +
    '<input name="names" placeholder="For example, cheeni, shakkar"></label>' +
    '<p>You can also enter a spelling that appears in your transcript.</p><button class="primary">Save names</button></form>');
  const form = $('#namesForm');
  form.elements.names.value = (item.aliases ?? []).join(', ');
  form.onsubmit = async event => {
    event.preventDefault();
    const aliases = form.elements.names.value.split(',').map(name => name.trim()).filter(Boolean);
    try {
      await write({type:'voiceNames',productId:id,aliases});
      $('#dialog').close();
      status('Voice names saved for ' + item.name + '.');
    } catch (err) { form.elements.names.setCustomValidity(err.message); form.reportValidity(); }
  };
  form.oninput = () => form.elements.names.setCustomValidity('');
}
function editQuantity(id) {
  const item = product(id);
  const draftId = state.draft.id;
  const previous = state.draft.lines.find(line => line.productId === id).qty;
  const step = item.unit === 'kg' ? '0.001' : '1';
  modal('Edit ' + item.name, '<form id="quantityForm"><label class="field">Quantity (' + unit(item) +
    ')<input name="qty" type="number" required min="' + step + '" step="' + step +
    '" value="' + previous + '"></label><button class="primary">Save quantity</button></form>');
  const form = $('#quantityForm');
  form.onsubmit = async event => {
    event.preventDefault();
    try {
      await write({type:'set', productId:id, qty:Number(form.elements.qty.value), draftId, previous});
      $('#dialog').close();
      status('Quantity updated. Bill total · ' + money(total()));
    } catch (err) {
      form.elements.qty.setCustomValidity(err.message);
      form.reportValidity();
    }
  };
  form.oninput = () => form.elements.qty.setCustomValidity('');
}
function receiveForm(id) {
  const p=product(id);
  modal('Receive '+p.name,'<form id="receiveForm"><label class="field">Quantity ('+unit(p)+')<input name="qty" type="number" min="'+(p.unit==='kg'?'.001':'1')+'" step="'+(p.unit==='kg'?'.001':'1')+'" required></label><label class="field">Selling price (₹)<input type="number" name="price" min=".01" step=".01" value="'+p.price+'" required></label><button class="primary">Confirm delivery</button></form>');
  $('#receiveForm').onsubmit=async e=>{
    e.preventDefault();
    try{await write({type:'receive',productId:id,qty:Number(e.target.qty.value),price:Number(e.target.price.value)});$('#dialog').close();status('Delivery saved.');}catch(err){status(err.message);}
  };
}
function newItemForm(){
  modal('New inventory item','<form id="newForm"><label class="field">Product name<input name="itemName" required maxlength="60"></label><label class="field">Category<input name="category" required maxlength="40"></label><label class="field">Unit<select name="unit"><option value="pcs">Pieces</option><option value="kg">Kilograms</option></select></label><label class="field">Selling price (₹)<input type="number" name="price" min=".01" step=".01" required></label><label class="field">Opening stock<input type="number" name="stock" min="0" step=".001" required></label><button class="primary">Save item</button></form>');
  $('#newForm').onsubmit=async e=>{
    e.preventDefault();const f=e.target;
    try{await write({type:'create',name:f.itemName.value.trim(),category:f.category.value.trim(),unit:f.unit.value,price:Number(f.price.value),stock:Number(f.stock.value),aliases:[]});$('#dialog').close();status('Product saved.');}catch(err){status(err.message);$('#dialog').close();}
  };
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b||!state)return;
  try{
    if (b.dataset.review) {
      if (review) await execute(b.dataset.review);
      return;
    }
    if (b.dataset.add || b.dataset.remove || b.dataset.quantity || b.dataset.receive || ['checkout','clear','newItem'].includes(b.id)) {
      setReview(null);clarification=null;focusId=null;
    }
    if(pending && (b.dataset.add || b.dataset.remove || b.dataset.quantity || b.dataset.receive || b.id==='newItem' || b.id==='checkout' || b.id==='clear')){status('Confirm or cancel the pending stock entry first.');return;}
    if(b.dataset.add) {focusId=b.dataset.add;await write({type:'add',productId:b.dataset.add,qty:1});status('Added '+product(b.dataset.add).name+'.');}
    else if(b.dataset.remove) await write({type:'remove',productId:b.dataset.remove});
    else if(b.dataset.quantity) editQuantity(b.dataset.quantity);
    else if(b.dataset.names) editVoiceNames(b.dataset.names);
    else if(b.dataset.receive) receiveForm(b.dataset.receive);
    else if(b.id==='guide')guide();
    else if(b.id==='close')$('#dialog').close();
    else if(b.id==='newItem')newItemForm();
    else if(['checkout','acceptReceipt'].includes(b.id)) await execute('confirm');
    else if(b.id==='clear'||b.id==='cancelReceipt') await execute('cancel');
  }catch(err){status(err.message);}
});
document.addEventListener('change',e=>{
  if (e.target.id === 'spokenReplies') {
    spokenReplies = e.target.checked;
    if (!spokenReplies) window.speechSynthesis?.cancel();
    try { localStorage.setItem('dukaan-spoken-replies', spokenReplies?'on':'off'); } catch {}
  }
  if(e.target.id==='period'){period=e.target.value;render();}});
window.addEventListener('hashchange',()=>{setReview(null);clarification=null;focusId=null;if(state)render();});
$('#date').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric'});
try{
  ledger=await openLedger();state=await ledger.read();render();
  if(channel)channel.onmessage=async()=>{focusId=null;setReview(null);clarification=null;state=await ledger.read();render();};
}catch(err){status('Could not open the local ledger: '+err.message);}
if ('serviceWorker' in navigator) {
  const network = $('#network');
  const prepare = worker => {
    if (!worker) return;
    network.textContent = 'Saving offline copy…';
    worker.postMessage('prepare-offline');
  };
  navigator.serviceWorker.addEventListener('message', ({data}) => {
    if (data === 'offline-ready') network.textContent = 'Ready offline';
    if (data === 'offline-incomplete') network.textContent = 'Offline copy incomplete · keep local server open';
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => prepare(navigator.serviceWorker.controller));
  navigator.serviceWorker.ready.then(registration => prepare(registration.active));
  navigator.serviceWorker.register('./sw.js').catch(() => {
    if (!navigator.serviceWorker.controller) network.textContent = 'Local server required';
  });
}
