const catalog=[
  ['parle-g','Parle-G',['biscuit','parle g','chhote biscuit','das wale biscuit'],'Biscuits','pcs',10,0],
  ['sugar','Sugar',['cheeni','चीनी'],'Staples','kg',50,5],
  ['marie','Marie Gold',['marie','biscuit'],'Biscuits','pcs',15,10],
  ['tata-salt','Tata Salt',['namak','salt'],'Staples','pcs',28,12],
  ['maggi','Maggi',['noodles'],'Pantry','pcs',14,24],
  ['lux','Lux',['soap','sabun'],'Personal care','pcs',20,8],
  ['amul-milk','Amul Milk',['doodh','milk'],'Dairy','pcs',28,10],
  ['atta','Atta',['flour'],'Staples','kg',40,20]
];
const freshDraft=()=>({id:crypto.randomUUID(),lines:[]});
export function seed(){
  return {products:catalog.map(([id,name,aliases,category,unit,price,stock])=>({id,name,aliases,category,unit,price,stock})),draft:freshDraft(),sales:[],movements:[]};
}
function validate(value,units,allowZero=false){
  if(!Number.isFinite(value)||value<0||(!allowZero&&value===0)||value>1000000)throw Error('Enter a valid positive quantity or price.');
  if(Math.abs(Math.round(value*units)-value*units)>0.000001)throw Error('Check the precision of the quantity or price.');
}
export function applyAction(state,a){
  const find=id=>{const p=state.products.find(p=>p.id===id);if(!p)throw Error('Product missing from catalog.');return p;};
  const qty=(p,v,zero)=>validate(v,p.unit==='kg'?1000:1,zero);
  const change=(id,v,replace)=>{
    const p=find(id);qty(p,v);
    let row=state.draft.lines.find(l=>l.productId===id);
    if (replace && a.draftId && (a.draftId !== state.draft.id || row?.qty !== a.previous)) {
      throw Error('The bill changed. Reopen this item to edit its current quantity.');
    }
    if(!row){row={productId:id,qty:0};state.draft.lines.push(row);}
    row.qty=Math.round((replace?v:row.qty+v)*1000)/1000;
    if(row.qty>p.stock)throw Error('Only '+p.stock+' '+p.unit+' of '+p.name+' recorded. Receive stock first.');
  };
  const now=new Date().toISOString();
  if(a.type==='sale'){
    if(a.draftId!==state.draft.id||!state.draft.lines.length)throw Error('No open bill to confirm.');
    const lines=state.draft.lines.map(row=>{
      const p=find(row.productId);
      if(row.qty>p.stock)throw Error('Insufficient stock for '+p.name);
      return {...row,name:p.name,unit:p.unit,category:p.category,price:p.price};
    });
    for(const row of lines){
      const p=find(row.productId);p.stock=Math.round((p.stock-row.qty)*1000)/1000;
    }
    state.sales.push({id:state.draft.id,createdAt:now,lines,total:lines.reduce((c,l)=>c+Math.round(l.qty*l.price*100),0)/100});
    state.draft=freshDraft();
  }else if(a.type==='receive'){
    const p=find(a.productId);qty(p,a.qty);
    if(a.price!==undefined){validate(a.price,100);p.price=a.price;}
    p.stock=Math.round((p.stock+a.qty)*1000)/1000;
    state.movements.push({productId:p.id,qty:a.qty,createdAt:now,type:'receive'});
  }else if(a.type==='create'){
    if(!a.name?.trim()||!a.category?.trim()||!['pcs','kg'].includes(a.unit))throw Error('Enter a name, category and unit.');
    if(state.products.some(p=>p.name.toLowerCase()===a.name.toLowerCase()))throw Error('Product already exists.');
    qty(a,a.stock,true);validate(a.price,100);
    state.products.push({id:crypto.randomUUID(),name:a.name,category:a.category,unit:a.unit,stock:a.stock,price:a.price,aliases:a.aliases||[]});
  }else if(a.type==='voiceNames'){
    const p=find(a.productId);
    const aliases = a.aliases;
    if (!Array.isArray(aliases) || aliases.length > 24 || aliases.some(alias =>
      typeof alias !== 'string' || !alias.trim() || alias.trim().length > 60)) {
      throw Error('Use up to 24 names, with at most 60 characters each.');
    }
    p.aliases = Array.from(new Set(aliases.map(alias => alias.trim())));
  }else if(a.type==='clear')state.draft=freshDraft();
  else if(a.type==='remove')state.draft.lines=state.draft.lines.filter(l=>l.productId!==a.productId);
  else if(a.type==='basket')for(const l of a.lines)change(l.productId,l.qty,false);
  else if(a.type==='add'||a.type==='set')change(a.productId,a.qty,a.type==='set');
  else throw Error('Unknown ledger action.');
  return state;
}
export async function openLedger(){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('dukaan-ledger-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('counter').put(seed(),'state');
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  function transact(action){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('counter',action?'readwrite':'readonly');
      const store=tx.objectStore('counter'),get=store.get('state');
      let state,error;
      get.onsuccess=()=>{
        try{state=get.result;if(action){applyAction(state,action);store.put(state,'state');}}
        catch(e){error=e;tx.abort();}
      };
      tx.oncomplete=()=>resolve(state);
      tx.onabort=()=>reject(error||tx.error||Error('Ledger write cancelled.'));
      tx.onerror=()=>reject(tx.error||Error('Ledger storage unavailable.'));
    });
  }
  return {read:()=>transact(),update:transact};
}
