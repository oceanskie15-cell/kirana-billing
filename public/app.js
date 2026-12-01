
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const R=n=>'₹'+(+n).toFixed(2).replace(/\.00$/,'');
function ld(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}window.cloudPush&&window.cloudPush()}
let items=ld('k_items',[
 {id:1,name:'Parle-G 50g',price:5,unit:'pc',code:'8901719101120'},
 {id:2,name:'Maggi 70g',price:14,unit:'pc',code:'MAGGI70'},
 {id:3,name:'Rice (loose)',price:55,unit:'kg',code:''},
 {id:4,name:'Sugar (loose)',price:44,unit:'kg',code:''}]);
let hist=ld('k_hist',[]),cfg=ld('k_cfg',{shop:'My Kirana Store',upi:'',n:0}),cart=[],tab='bill',q='';
const save=()=>{sv('k_items',items);sv('k_hist',hist);sv('k_cfg',cfg)};
const total=()=>cart.reduce((a,c)=>a+c.price*c.qty,0);
const mdl=h=>{$('#mdl').innerHTML=h?`<div class="ov"><div class="md">${h}</div></div>`:''};

function nav(){$('#nav').innerHTML=[['bill','Bill'],['items','Items'],['hist','History'],['set','Settings']].map(([k,l])=>`<button class="${tab===k?'on':''}" onclick="tab='${k}';render()">${l}</button>`).join('')}
function render(){nav();({bill:rBill,items:rItems,hist:rHist,set:rSet})[tab]()}

/* ---------- BILL ---------- */
function rBill(){
 const res=q?items.filter(i=>i.name.toLowerCase().includes(q.toLowerCase())||(i.code&&sameCode(i.code,q))).slice(0,6):[];
 $('#app').innerHTML=`<h2>${esc(cfg.shop)}</h2>
 <button class="b full" onclick="scanBill()">📷 Scan product QR</button>
 <div class="card" style="margin-top:10px"><input id="srch" placeholder="Search item or loose item…" value="${esc(q)}" oninput="q=this.value;rRes()">
 <div id="res"></div></div>
 <div class="card"><h3>Current bill</h3><div id="cart"></div></div>`;
 rRes();rCart();
}
function rRes(){const el=$('#res');if(!el)return;
 const r=q?items.filter(i=>i.name.toLowerCase().includes(q.toLowerCase())||(i.code&&sameCode(i.code,q))).slice(0,6):[];
 el.innerHTML=r.map(i=>`<div class="li"><div>${esc(i.name)}<div class="mu">${R(i.price)} / ${i.unit}</div></div><button class="b sm" onclick="pick(${i.id})">Add</button></div>`).join('')||(q?'<div class="mu">No match. Add it in Items tab.</div>':'')}
function rCart(){const el=$('#cart');if(!el)return;
 if(!cart.length){el.innerHTML='<div class="mu">No items yet. Scan or search to add.</div>';return}
 el.innerHTML=cart.map((c,i)=>`<div class="li"><div style="flex:1">${esc(c.name)}<div class="mu">${R(c.price)} × ${c.qty} ${c.unit}</div></div>
 ${c.unit==='pc'?`<div class="q"><button onclick="chg(${i},-1)">−</button><b>${c.qty}</b><button onclick="chg(${i},1)">+</button></div>`:''}
 <b>${R(c.price*c.qty)}</b><button class="b d sm" onclick="cart.splice(${i},1);rCart()">✕</button></div>`).join('')+
 `<div class="li"><span>Total</span><span class="tot">${R(total())}</span></div>
 <div class="row"><button class="b s" onclick="cart=[];rCart()">Clear</button><button class="b" onclick="checkout()">Checkout</button></div>`}
function chg(i,d){cart[i].qty+=d;if(cart[i].qty<1)cart.splice(i,1);rCart()}
function addCart(it,qty){const e=cart.find(c=>c.id===it.id&&it.unit==='pc');
 if(e)e.qty+=qty;else cart.push({id:it.id,name:it.name,price:it.price,unit:it.unit,qty});rCart()}
function pick(id){const it=items.find(i=>i.id===id);
 if(it.unit==='pc'){addCart(it,1);q='';rBill();return}
 mdl(`<h3>${esc(it.name)}</h3><div class="mu">${R(it.price)} per ${it.unit}</div>
 <input id="qty" type="number" step="any" inputmode="decimal" placeholder="Quantity in ${it.unit} (e.g. 0.5)">
 <div class="row"><button class="b s" onclick="mdl('')">Cancel</button><button class="b" onclick="const v=parseFloat($('#qty').value);if(v>0){addCart(items.find(i=>i.id===${id}),v);q='';mdl('');rBill()}">Add</button></div>`);
 setTimeout(()=>$('#qty')&&$('#qty').focus(),50)}

/* ---------- ONLINE PRODUCT LOOKUP ---------- */
const sameCode=(a,b)=>a===b||(/^\d+$/.test(a)&&/^\d+$/.test(b)&&a.replace(/^0+/,'')===b.replace(/^0+/,''));
async function lookupProduct(code){
 const c=String(code).trim();if(!/^\d{6,14}$/.test(c))return null;
 const ids=c.length===12?['0'+c,c]:[c];
 for(const host of ['world.openfoodfacts.org','world.openbeautyfacts.org','world.openproductsfacts.org'])
  for(const id of ids){
   try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),6000);
    const r=await fetch(`https://${host}/api/v2/product/${id}.json?fields=product_name,product_name_en,generic_name,brands,quantity`,{signal:ctl.signal});
    clearTimeout(t);const j=await r.json();
    if(j.status===1&&j.product){const p=j.product;
     let n=(p.product_name||p.product_name_en||p.generic_name||'').trim();const b=(p.brands||'').split(',')[0].trim();
     if(!n&&!b)continue;
     if(b&&!n.toLowerCase().includes(b.toLowerCase()))n=(b+' '+n).trim();
     if(p.quantity&&!n.toLowerCase().includes(String(p.quantity).toLowerCase()))n+=' '+p.quantity;
     return{name:n.trim()}}
   }catch(e){}}
 return null}

/* new, unknown barcode: look it up online, shopkeeper only types the price once */
async function newProduct(code){
 paused=true;
 const box=document.createElement('div');box.className='ov';box.style.zIndex=20;
 box.innerHTML=`<div class="md"><h3>New product</h3><div class="mu" id="npm">Looking up online…</div>
  <div class="mu">Code ${esc(code)}</div>
  <input id="npn" placeholder="Product name">
  <div class="row"><input id="npp" type="number" step="any" inputmode="decimal" placeholder="Price ₹"><select id="npu"><option value="pc">per piece</option><option value="kg">per kg</option><option value="L">per litre</option></select></div>
  <div class="row"><button class="b s" id="npx">Skip</button><button class="b" id="nps">Save &amp; add to bill</button></div></div>`;
 document.body.appendChild(box);
 const close=()=>{box.remove();paused=false};
 box.querySelector('#npx').onclick=close;
 box.querySelector('#nps').onclick=()=>{
  const name=box.querySelector('#npn').value.trim(),price=parseFloat(box.querySelector('#npp').value),unit=box.querySelector('#npu').value;
  if(!name||!(price>=0)){box.querySelector('#npm').textContent='Enter the name and price';return}
  const it={id:Date.now(),name,price,unit,code};items.push(it);save();
  if(unit==='pc')addCart(it,1);
  const m=$('#smsg');if(m)m.textContent='Saved: '+name+(unit==='pc'?' — added ✓ — scan next':' — set quantity from search');
  close()};
 setTimeout(()=>{const e=box.querySelector('#npp');e&&e.focus()},50);
 const info=await lookupProduct(code),m=box.querySelector('#npm');
 if(!m)return;
 if(info){const n=box.querySelector('#npn');if(!n.value)n.value=info.name;m.textContent='Found online ✓ — just enter the price'}
 else m.textContent='Not found online — type the name once, next time it is saved'}

/* ---------- SCANNER ---------- */
let stream=null,scanning=false,paused=false,zr=null;
function zxDecode(cv){const Z=window.ZXing;if(!Z)return null;
 try{if(!zr){zr=new Z.MultiFormatReader();const h=new Map(),F=Z.BarcodeFormat;
   h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[F.QR_CODE,F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E,F.CODE_128,F.CODE_39]);
   h.set(Z.DecodeHintType.TRY_HARDER,true);zr.setHints(h)}
  return zr.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText()}catch(e){return null}}
function stopScan(){scanning=false;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}mdl('')}
async function startScan(onCode,title,keep){
 paused=false;
 mdl(`<h3>${title}</h3><video id="vid" playsinline muted></video><div id="smsg" class="mu" style="margin:8px 0"></div>
 <div class="row"><input id="man" placeholder="Or type code"><button class="b fit" onclick="const v=$('#man').value.trim();if(v){onCodeCb(v)}">OK</button></div>
 <button class="b s full" onclick="stopScan()">Close</button>`);
 window.onCodeCb=c=>{onCode(c);if(!keep)stopScan()};
 try{
  if(!('BarcodeDetector' in window)&&window.zxReady)await window.zxReady;
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
  const v=$('#vid');v.srcObject=stream;await v.play();scanning=true;
  const det=('BarcodeDetector' in window)?new BarcodeDetector({formats:['qr_code','ean_13','ean_8','upc_a','upc_e','code_128','code_39']}):null;
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});let last='',lt=0;
  let lastDec=0;
  const tick=async()=>{if(!scanning)return;if(paused){requestAnimationFrame(tick);return}let code=null;
   try{if(v.videoWidth){
    if(det){const r=await det.detect(v);if(r[0])code=r[0].rawValue}
    else if(window.ZXing||window.jsQR){const t=Date.now();
     if(t-lastDec>140){lastDec=t;const w=Math.min(v.videoWidth,960),h=Math.round(v.videoHeight*w/v.videoWidth);
      cv.width=w;cv.height=h;cx.drawImage(v,0,0,w,h);
      if(window.ZXing)code=zxDecode(cv);
      else{const d=cx.getImageData(0,0,w,h);const r=jsQR(d.data,w,h);if(r)code=r.data}}}}}catch(e){}
   const now=Date.now();
   if(code&&(code!==last||now-lt>2500)){last=code;lt=now;if(navigator.vibrate)navigator.vibrate(60);onCodeCb(code);if(!scanning)return}
   requestAnimationFrame(tick)};
  $('#smsg').textContent='Point the camera at the product QR';tick();
 }catch(e){const m=$('#smsg');if(m)m.textContent='Camera not available here. Allow camera access, or type the code below.'}
}
function scanBill(){startScan(code=>{
 const it=items.find(i=>i.code&&sameCode(i.code,code));const m=$('#smsg');
 if(it){addCart(it,1);if(m)m.textContent='Added: '+it.name+' ✓ — scan next'}
 else newProduct(code)},'Scan products',true)}

/* ---------- CHECKOUT ---------- */
function checkout(){
 mdl(`<h3>Total ${R(total())}</h3><div class="mu">How is the customer paying?</div>
 <div class="row" style="margin-top:10px"><button class="b" onclick="payCash()">💵 Cash</button><button class="b" onclick="payOnline()">📱 Online</button></div>
 <button class="b s full" style="margin-top:10px" onclick="mdl('')">Back</button>`)}
function payCash(){
 mdl(`<h3>Cash payment</h3><div class="tot">${R(total())}</div><div class="mu">Collect this amount in cash.</div>
 <div class="row" style="margin-top:10px"><button class="b s" onclick="checkout()">Back</button><button class="b" onclick="done('Cash')">Amount received</button></div>`)}
function payOnline(){
 if(!cfg.upi){mdl(`<h3>UPI ID needed</h3><div class="mu">Add your UPI ID in Settings first.</div><button class="b full" onclick="mdl('');tab='set';render()">Go to Settings</button>`);return}
 const a=total().toFixed(2);
 mdl(`<h3>Scan to pay ${R(total())}</h3><div class="qr" id="upiqr"></div><div class="mu" style="text-align:center">Waiting for payment…</div>
 <div class="row" style="margin-top:10px"><button class="b s" onclick="checkout()">Back</button><button class="b" onclick="done('Online')">✓ Paid</button></div>`);
 new QRCode($('#upiqr'),{text:`upi://pay?pa=${encodeURIComponent(cfg.upi)}&pn=${encodeURIComponent(cfg.shop)}&am=${a}&cu=INR&tn=Bill`,width:220,height:220})}
function done(mode){
 cfg.n++;const t={no:cfg.n,date:new Date().toISOString(),mode,total:total(),lines:cart.map(c=>({...c}))};
 hist.unshift(t);save();cart=[];showReceipt(t,true)}
function rcpt(t){const d=new Date(t.date);
 return `*${cfg.shop}*\nReceipt #${t.no}\n${d.toLocaleString('en-IN')}\n--------------------\n`+
 t.lines.map(l=>`${l.name}\n  ${l.qty} ${l.unit} × ${R(l.price)} = ${R(l.qty*l.price)}`).join('\n')+
 `\n--------------------\n*Total: ${R(t.total)}*\nPaid by: ${t.mode}\nThank you! Visit again.`}
function showReceipt(t,fresh){
 window._t=t;
 mdl(`<h3>${fresh?'✓ Payment recorded':'Receipt'}</h3>${t.mode==='Cash'?`<div class="mu">${R(t.total)} paid in cash</div>`:''}
 <pre>${esc(rcpt(t).replace(/\*/g,''))}</pre>
 <input id="ph" type="tel" inputmode="numeric" placeholder="Customer WhatsApp number (10 digits)">
 <div class="row"><button class="b" onclick="wa()">Share on WhatsApp</button><button class="b s" onclick="mdl('');render()">${fresh?'New bill':'Close'}</button></div>`);}
function wa(){let p=($('#ph').value||'').replace(/\D/g,'');if(p.length===10)p='91'+p;
 window.open('https://wa.me/'+p+'?text='+encodeURIComponent(rcpt(window._t)),'_blank')}

/* ---------- ITEMS ---------- */
function rItems(){
 $('#app').innerHTML=`<h2>Items &amp; prices</h2>
 <div class="card"><h3>Add / update item</h3>
 <input id="n" placeholder="Item name"><div class="row"><input id="p" type="number" step="any" placeholder="Price ₹"><select id="u"><option value="pc">per piece (packed)</option><option value="kg">per kg (loose)</option><option value="L">per litre (loose)</option></select></div>
 <div class="row"><input id="c" placeholder="QR code (for packed items)"><button class="b s fit" onclick="linkScan()">📷</button></div>
 <button class="b full" onclick="addItem()">Save item</button></div>
 <div class="card">${items.map(i=>`<div class="li"><div>${esc(i.name)}<div class="mu">${R(i.price)} / ${i.unit}${i.code?' · QR '+esc(i.code):''}</div></div>
 <div class="row fit"><button class="b s sm" onclick="editP(${i.id})">Price</button><button class="b d sm" onclick="items=items.filter(x=>x.id!==${i.id});save();rItems()">✕</button></div></div>`).join('')||'<div class="mu">No items</div>'}</div>`}
function linkScan(){startScan(async c=>{
 const ex=items.find(i=>i.code&&sameCode(i.code,c));rItems();$('#c').value=c;
 if(ex){$('#n').value=ex.name;$('#p').value=ex.price;$('#u').value=ex.unit;return}
 const info=await lookupProduct(c),n=$('#n');if(info&&n&&!n.value)n.value=info.name},'Scan code to link',false)}
function addItem(){const name=$('#n').value.trim(),price=parseFloat($('#p').value),unit=$('#u').value,code=$('#c').value.trim();
 if(!name||!(price>=0))return;const e=code&&items.find(i=>sameCode(i.code,code));
 if(e){e.name=name;e.price=price;e.unit=unit}else items.push({id:Date.now(),name,price,unit,code});save();rItems()}
function editP(id){const it=items.find(i=>i.id===id);
 mdl(`<h3>${esc(it.name)}</h3><input id="np" type="number" step="any" value="${it.price}">
 <div class="row"><button class="b s" onclick="mdl('')">Cancel</button><button class="b" onclick="const v=parseFloat($('#np').value);if(v>=0){items.find(i=>i.id===${id}).price=v;save();mdl('');rItems()}">Save</button></div>`)}

/* ---------- HISTORY ---------- */
function rHist(){
 const day=new Date().toDateString(),td=hist.filter(h=>new Date(h.date).toDateString()===day);
 const sum=m=>td.filter(h=>h.mode===m).reduce((a,h)=>a+h.total,0);
 $('#app').innerHTML=`<h2>Transactions</h2><div class="card"><div class="mu">Today</div><div class="tot">${R(sum('Cash')+sum('Online'))}</div><div class="mu">Cash ${R(sum('Cash'))} · Online ${R(sum('Online'))} · ${td.length} bills</div></div>
 <div class="card">${hist.map((h,i)=>`<div class="li" onclick="showReceipt(hist[${i}],false)" style="cursor:pointer"><div>#${h.no} · ${h.mode}<div class="mu">${new Date(h.date).toLocaleString('en-IN')} · ${h.lines.length} items</div></div><b>${R(h.total)}</b></div>`).join('')||'<div class="mu">No transactions yet</div>'}</div>`}

/* ---------- SETTINGS ---------- */
function rSet(){
 $('#app').innerHTML=`<h2>Settings</h2><div class="card"><label class="mu">Shop name</label><input id="sn" value="${esc(cfg.shop)}">
 <label class="mu">Your UPI ID (for online payment QR)</label><input id="su" placeholder="shopname@upi" value="${esc(cfg.upi)}">
 <button class="b full" onclick="cfg.shop=$('#sn').value.trim()||cfg.shop;cfg.upi=$('#su').value.trim();save();tab='bill';render()">Save</button></div>
 <div class="card"><div class="mu">Signed in as ${esc(window.userEmail||'')}</div><div class="mu">Version ${window.appVersion}</div><button class="b d full" style="margin-top:8px" onclick="window.logout()">Sign out</button></div>`}
render();
