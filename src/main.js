import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithCredential,signOut} from 'firebase/auth';
import {getFirestore,doc,getDoc,setDoc} from 'firebase/firestore';
import {FirebaseAuthentication} from '@capacitor-firebase/authentication';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {firebaseConfig,REPO} from './config.js';

// barcode reader (EAN/UPC/QR) for the Android WebView, which has no built-in BarcodeDetector
window.zxReady=import('@zxing/library').then(z=>{window.ZXing=z}).catch(()=>{});
const VERSION=__APP_VERSION__;
// tiny native plugin (created in the GitHub build) that opens the Android APK installer
const ApkInstaller=registerPlugin('ApkInstaller');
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
  b.innerHTML='<span id="um">Update '+v+' available</span><button style="padding:8px 12px;border:0;border-radius:8px;font-weight:600">Update</button>';
  const btn=b.querySelector('button'),msg=b.querySelector('#um');
  btn.onclick=()=>installUpdate(a.browser_download_url,v,btn,msg);
  document.body.appendChild(b);
}catch(e){}}

// downloads the APK inside the app (with progress) and opens the Android installer
async function installUpdate(url,v,btn,msg){
  if(!Capacitor.isNativePlatform())return;
  btn.disabled=true;btn.textContent='...';msg.textContent='Downloading update '+v+'… 0%';
  let h;
  try{
    h=await Filesystem.addListener('progress',p=>{
      if(p.contentLength>0)msg.textContent='Downloading update '+v+'… '+Math.round(p.bytes/p.contentLength*100)+'%';
      else msg.textContent='Downloading update '+v+'… '+(p.bytes/1048576).toFixed(1)+' MB'});
    const r=await Filesystem.downloadFile({url,path:'kirana-update.apk',directory:Directory.Cache,progress:true});
    await h.remove();h=null;
    let path=r.path;
    if(!path){const u=await Filesystem.getUri({path:'kirana-update.apk',directory:Directory.Cache});path=u.uri}
    msg.textContent='Download complete. Tap Install.';
    btn.disabled=false;btn.textContent='Install';
    const open=async()=>{try{await ApkInstaller.install({path})}
      catch(e){msg.textContent='Could not open installer: '+(e.message||e)}};
    btn.onclick=open;
    await open();
  }catch(e){
    if(h)try{await h.remove()}catch(_){}
    msg.textContent='Download failed. Check internet and retry.';
    btn.disabled=false;btn.textContent='Retry';
    btn.onclick=()=>installUpdate(url,v,btn,msg);
  }
}
