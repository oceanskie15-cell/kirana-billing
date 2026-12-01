import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithCredential,signOut} from 'firebase/auth';
import {getFirestore,doc,getDoc,setDoc} from 'firebase/firestore';
import {FirebaseAuthentication} from '@capacitor-firebase/authentication';
import {Browser} from '@capacitor/browser';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {Capacitor} from '@capacitor/core';
import {firebaseConfig,REPO} from './config.js';

// barcode reader (EAN/UPC/QR) for the Android WebView, which has no built-in BarcodeDetector
window.zxReady=import('@zxing/library').then(z=>{window.ZXing=z}).catch(()=>{});
const VERSION=__APP_VERSION__;
const fb=initializeApp(firebaseConfig),auth=getAuth(fb),db=getFirestore(fb);
window.appVersion=VERSION;
// saves the receipt PDF to the app cache and opens the Android share sheet (WhatsApp, Drive, Print…)
if(Capacitor.isNativePlatform())window.nativeSharePdf=async(b64,name,title)=>{
  const f=await Filesystem.writeFile({path:name,data:b64,directory:Directory.Cache});
  await Share.share({title,files:[f.uri],dialogTitle:'Share receipt'})};
let uid=null,timer;

const root=document.createElement('div');
root.style.cssText='position:fixed;inset:0;z-index:99;background:#0f7b4f;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:system-ui;padding:24px;text-align:center';
root.innerHTML='<div style="font-size:48px">🛒</div><h1 style="margin:0">Kirana Billing</h1><button id="gl" style="padding:14px 22px;border:0;border-radius:10px;font-size:16px;font-weight:600">Sign in with Google</button><div id="le" style="font-size:13px"></div>';
document.body.appendChild(root);

document.getElementById('gl').onclick=async()=>{
  try{const r=await FirebaseAuthentication.signInWithGoogle();
    await signInWithCredential(auth,GoogleAuthProvider.credential(r.credential.idToken));
  }catch(e){document.getElementById('le').textContent='Sign-in failed: '+(e.message||e)}};

auth.onAuthStateChanged(u=>{if(u&&!uid)start(u)});

async function start(u){
  uid=u.uid;window.userEmail=u.email;
  try{const s=await getDoc(doc(db,'users',uid));
    if(s.exists()){const d=s.data();['items','hist','cfg'].forEach(k=>d[k]&&localStorage.setItem('k_'+k,d[k]))}}catch(e){}
  root.remove();
  const sc=document.createElement('script');sc.src='./app.js';document.body.appendChild(sc);
  checkUpdate();
}
// the app calls this after every save; copies data to the user's cloud document
window.cloudPush=()=>{clearTimeout(timer);timer=setTimeout(async()=>{
  if(!uid)return;const d={t:Date.now()};
  ['items','hist','cfg'].forEach(k=>{const v=localStorage.getItem('k_'+k);if(v)d[k]=v});
  try{await setDoc(doc(db,'users',uid),d,{merge:true})}catch(e){}},800)};
window.logout=async()=>{
  try{await FirebaseAuthentication.signOut()}catch(e){}
  await signOut(auth);['items','hist','cfg'].forEach(k=>localStorage.removeItem('k_'+k));location.reload()};

const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);
  for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0)}return false};
async function checkUpdate(){try{
  const j=await(await fetch(`https://api.github.com/repos/${REPO}/releases/latest`)).json();
  const a=(j.assets||[]).find(x=>x.name.endsWith('.apk')),v=(j.tag_name||'').replace(/^v/,'');
  if(!a||!newer(v,VERSION))return;
  const b=document.createElement('div');
  b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:50;background:#0f7b4f;color:#fff;padding:10px 14px;padding-top:calc(10px + env(safe-area-inset-top,0px));display:flex;justify-content:space-between;align-items:center';
  b.innerHTML='<span>Update '+v+' available</span><button style="padding:8px 12px;border:0;border-radius:8px;font-weight:600">Update</button>';
  b.querySelector('button').onclick=()=>Browser.open({url:a.browser_download_url});
  document.body.appendChild(b);
}catch(e){}}
