/* BalticBite: lankomumo statistika (be slapukų), slapukų sutikimo juosta ir Meta Pixel tik su sutikimu.
   - window.BBstats.hit(t, data): anoniminis įvykis į {API}/api/public/hit (sendBeacon, text/plain). Visada, be sutikimo:
     jokių slapukų, jokių asmens duomenų (tik vienos prekės raktas / kategorijos id / užsakymo suma centais).
     Kontraktas su serveriu: {t,k,c,ref,us,um,uc,fb,l,m,d,val}; t = pv | cat | prod | cart | checkout | order.
     localhost siunčia tik su ?stats=1; ?stats=debug – kiekvienas įvykis į konsolę.
   - Sutikimas: localStorage "bb_consent" = {v:1, ads:true|false, at:ISO} (būtinas įrašas). Juosta – pirmo apsilankymo metu;
     poraštės nuoroda „Slapukų nustatymai“ ją atidaro vėl; atšaukus (ads:false) puslapis perkraunamas, kad Pixel nebeveiktų.
   - Meta Pixel: kraunamas TIK kai ads:true ir PIXEL_ID užpildytas. Iki tol – jokios užklausos į facebook.net. */
(function(){
"use strict";
const PIXEL_ID="1546978600658136";/* savininko Meta Pixel ID; kraunamas tik po sutikimo; tuščias – Pixel nekraunamas, juosta veikia */
const KEY="bb_consent";
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const API=LOCAL?"http://localhost:3100":"https://admin.balticbite.eu";
const QS=new URLSearchParams(location.search);
const SQ=QS.getAll("stats");/* ?stats=1 – send from localhost too; ?stats=debug – log every event to the console (both: ?stats=1&stats=debug) */
const DEBUG=SQ.indexOf("debug")>=0;
const SEND=location.protocol!=="file:"&&(!LOCAL||SQ.indexOf("1")>=0);
const BB=window.BB||null;

/* ---------- context ---------- */
const lang=()=>{try{if(BB&&BB.lang)return BB.lang()}catch(e){}return (document.documentElement.lang||"lt").slice(0,2)};
const mkt=()=>{try{if(BB&&BB.market){const m=BB.market();if(m==="lt"||m==="de")return m}}catch(e){}return"lt"};
function device(){
  const ua=navigator.userAgent||"",w=window.innerWidth||1024;
  if(w<768||/iPhone|iPod|Windows Phone|Android.+Mobile|Mobi/i.test(ua))return"m";
  if(/iPad|Tablet|PlayBook|Silk|Kindle|Android/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1))return"t";
  return"d";
}
const cut=(s,n)=>String(s==null?"":s).slice(0,n);
const host=h=>String(h||"").toLowerCase().replace(/^www\./,"");
function refHost(){
  try{
    if(!document.referrer)return"";
    const h=host(new URL(document.referrer).hostname);
    /* same site, and the return from the Stripe payment page, are not a traffic source */
    if(!h||h===host(location.hostname)||/(^|\.)stripe\.com$/.test(h))return"";
    return cut(h,100);
  }catch(e){return""}
}
/* the category id = its page slug /k/<slug>/ (scripts/seo_puslapiai.py slug of the LT name) */
const slug=s=>String(s||"").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");

/* ---------- beacon ---------- */
function send(body){
  if(DEBUG)console.info("[BBstats]",body.t,body);
  if(!SEND)return;
  const url=API+"/api/public/hit",data=JSON.stringify(body);
  try{if(navigator.sendBeacon&&navigator.sendBeacon(url,new Blob([data],{type:"text/plain"})))return}catch(e){}
  try{fetch(url,{method:"POST",body:data,keepalive:true,mode:"no-cors",credentials:"omit",headers:{"content-type":"text/plain"}}).catch(()=>{})}catch(e){}
}
/* t: event; data: {k, c, val}; px: extra Meta Pixel parameters (only used when the pixel is on) */
function hit(t,data,px){
  try{
    data=data||{};
    const body={t:cut(t,12),k:cut(data.k,80),c:cut(data.c,60),ref:"",us:"",um:"",uc:"",fb:0,l:lang(),m:mkt(),d:device(),
      val:Number.isFinite(+data.val)?Math.max(0,Math.round(+data.val)):0};
    if(t==="pv"){
      body.ref=refHost();
      body.us=cut(QS.get("utm_source"),60);body.um=cut(QS.get("utm_medium"),60);body.uc=cut(QS.get("utm_campaign"),60);
      body.fb=QS.has("fbclid")?1:0;
    }
    send(body);
    pixelEvent(t,body,px||{});
  }catch(e){if(DEBUG)console.warn("[BBstats]",e)}
}

/* ---------- consent ---------- */
function consent(){try{const o=JSON.parse(localStorage.getItem(KEY)||"null");return o&&o.v===1&&typeof o.ads==="boolean"?o:null}catch(e){return null}}
function saveConsent(ads){try{localStorage.setItem(KEY,JSON.stringify({v:1,ads:!!ads,at:new Date().toISOString()}))}catch(e){}}
function dropFbCookies(){
  const h=location.hostname,parts=h.split("."),doms=[""];
  for(let i=0;i<parts.length-1;i++)doms.push("; domain=."+parts.slice(i).join("."));
  ["_fbp","_fbc"].forEach(n=>{if(document.cookie.indexOf(n+"=")<0)return;doms.forEach(d=>{document.cookie=n+"=; Max-Age=0; path=/"+d})});
}

/* ---------- Meta Pixel (only with consent and a pixel id) ---------- */
let pixelOn=false;
function loadPixel(){
  if(pixelOn||!PIXEL_ID)return;
  const c=consent();if(!c||!c.ads)return;
  pixelOn=true;
  /* the standard fbevents.js snippet */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
  s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
  window.fbq("init",PIXEL_ID);
  window.fbq("track","PageView");
}
function pixelEvent(t,body,px){
  if(!pixelOn||typeof window.fbq!=="function")return;
  const p=Object.assign({},px);
  if(t==="prod"){if(body.k)p.content_ids=[body.k];p.content_type="product";p.currency="EUR";window.fbq("track","ViewContent",p)}
  else if(t==="cart"){if(body.k)p.content_ids=[body.k];p.content_type="product";p.currency="EUR";window.fbq("track","AddToCart",p)}
  else if(t==="checkout"){p.currency="EUR";window.fbq("track","InitiateCheckout",p)}
  else if(t==="order"){window.fbq("track","Purchase",Object.assign(p,{value:body.val/100,currency:"EUR"}))}
}
const eur=n=>Number.isFinite(n)&&n>0?Math.round(n*100)/100:undefined;
const withValue=(o,v)=>{if(v!==undefined)o.value=v;return o};

/* ---------- banner texts ---------- */
const TX={
  lt:{lab:"Slapukai",txt:"Naudojame būtinus slapukus parduotuvei veikti. Su jūsų sutikimu naudosime ir Meta (Facebook) slapukus, kad matuotume reklamų veiksmingumą ir rodytume jums aktualesnes reklamas.",
      yes:"Sutinku",no:"Tik būtini",more:"Plačiau",set:"Slapukų nustatymai",close:"Uždaryti",
      now:["Dabar: tik būtini slapukai.","Dabar: sutikta su Meta slapukais."]},
  en:{lab:"Cookies",txt:"We use necessary cookies to run the shop. With your consent, we will also use Meta (Facebook) cookies to measure how well our ads work and to show you more relevant ads.",
      yes:"Accept",no:"Necessary only",more:"Learn more",set:"Cookie settings",close:"Close",
      now:["Current choice: necessary cookies only.","Current choice: Meta cookies accepted."]},
  ru:{lab:"Файлы cookie",txt:"Мы используем необходимые файлы cookie для работы магазина. С вашего согласия мы также будем использовать файлы cookie Meta (Facebook), чтобы оценивать эффективность рекламы и показывать вам более подходящую рекламу.",
      yes:"Принять",no:"Только необходимые",more:"Подробнее",set:"Настройки cookie",close:"Закрыть",
      now:["Сейчас: только необходимые cookie.","Сейчас: cookie Meta разрешены."]},
  pl:{lab:"Pliki cookie",txt:"Używamy niezbędnych plików cookie, aby sklep mógł działać. Za Twoją zgodą będziemy też używać plików cookie Meta (Facebook), aby mierzyć skuteczność reklam i pokazywać Ci trafniejsze reklamy.",
      yes:"Akceptuję",no:"Tylko niezbędne",more:"Więcej",set:"Ustawienia plików cookie",close:"Zamknij",
      now:["Obecnie: tylko niezbędne pliki cookie.","Obecnie: zgoda na pliki cookie Meta."]},
  de:{lab:"Cookies",txt:"Wir verwenden notwendige Cookies, damit der Shop funktioniert. Mit deiner Einwilligung nutzen wir außerdem Cookies von Meta (Facebook), um die Wirksamkeit unserer Werbung zu messen und dir relevantere Werbung zu zeigen.",
      yes:"Alle akzeptieren",no:"Nur notwendige",more:"Mehr erfahren",set:"Cookie-Einstellungen",close:"Schließen",
      now:["Aktuell: nur notwendige Cookies.","Aktuell: Meta-Cookies erlaubt."]}
};
const tx=()=>TX[lang()]||TX.en;

/* ---------- banner ---------- */
const CSS=`
#bbCk{position:fixed;z-index:70;left:var(--gut,16px);bottom:calc(var(--gut,16px) + env(safe-area-inset-bottom));width:min(440px,calc(100vw - 2 * var(--gut,16px)));
  padding:16px 16px 14px;border:1px solid var(--line-2,#CDD2CD);border-radius:var(--r,4px);background:var(--surface,#fff);color:var(--ink,#162A26);
  box-shadow:0 18px 44px -18px rgba(0,0,0,.42);font:400 14px/1.45 var(--fb,system-ui,sans-serif);animation:bbck-in 200ms var(--ease,ease)}
#bbCk[hidden],#bbCk [hidden]{display:none}
#bbCk .btn[aria-pressed="true"]{background:color-mix(in srgb,var(--ink,#162A26) 9%,transparent)}
#bbCk .ck-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 6px}
#bbCk .ck-l{font:600 12px/1.2 var(--fb,system-ui,sans-serif);letter-spacing:.005em;color:var(--ink-2,#46534F);margin:0}
#bbCk .ck-x{display:inline-grid;place-items:center;width:32px;height:32px;margin:-8px -8px -8px 0;border:0;border-radius:3px;background:none;color:var(--ink-2,#46534F);font:400 22px/1 var(--fb,system-ui,sans-serif);cursor:pointer}
#bbCk .ck-x:hover{color:var(--ink,#162A26);background:color-mix(in srgb,var(--ink,#162A26) 7%,transparent)}
#bbCk .ck-t{margin:0}
#bbCk .ck-now{margin:6px 0 0;color:var(--ink-3,#5F6964);font-size:13px}
#bbCk .ck-a{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
#bbCk .ck-a .btn{min-height:44px;padding:0 12px;white-space:normal;text-align:center;cursor:pointer}
#bbCk .ck-m{display:inline-block;margin-top:10px;padding:4px 0;border:0;background:none;color:var(--ink,#162A26);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#bbCk .ck-m:hover{color:var(--accent-tx,#A93E0A)}
#bbCk :focus-visible{outline:2px solid var(--focus,#162A26);outline-offset:2px}
@keyframes bbck-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#bbCk{animation:none}}
@media (max-width:759px){#bbCk{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));padding:14px 14px 12px}}
@media print{#bbCk{display:none!important}}
`;
let box=null,reopened=false;
function el(){
  if(box)return box;
  const st=document.createElement("style");st.id="bbCkCss";st.textContent=CSS;document.head.appendChild(st);
  box=document.createElement("section");box.id="bbCk";box.hidden=true;box.setAttribute("aria-labelledby","bbCkL");
  box.innerHTML=`<div class="ck-h"><p class="ck-l" id="bbCkL"></p><button type="button" class="ck-x" data-ck="x">×</button></div>
<p class="ck-t" id="bbCkT"></p><p class="ck-now" hidden></p>
<div class="ck-a"><button type="button" class="btn btn-g" data-ck="yes"></button><button type="button" class="btn btn-g" data-ck="no"></button></div>
<button type="button" class="ck-m" data-ck="more" aria-haspopup="dialog"></button>`;
  box.setAttribute("aria-describedby","bbCkT");
  box.addEventListener("click",e=>{const b=e.target.closest("[data-ck]");if(!b)return;const a=b.dataset.ck;
    if(a==="yes")decide(true);else if(a==="no")decide(false);else if(a==="x")hide();else if(a==="more")more(b)});
  box.addEventListener("keydown",e=>{if(e.key==="Escape"&&reopened){e.stopPropagation();hide()}});
  document.body.appendChild(box);
  return box;
}
function paint(){
  if(!box)return;const t=tx(),c=consent();
  box.setAttribute("lang",TX[lang()]?lang():"en");
  box.querySelector(".ck-l").textContent=t.lab;
  box.querySelector(".ck-t").textContent=t.txt;
  box.querySelector('[data-ck="yes"]').textContent=t.yes;
  box.querySelector('[data-ck="no"]').textContent=t.no;
  box.querySelector('[data-ck="more"]').textContent=t.more;
  const x=box.querySelector('[data-ck="x"]');x.setAttribute("aria-label",t.close);x.hidden=!c;/* closing without a choice only once a choice exists */
  const nw=box.querySelector(".ck-now");nw.hidden=!c||!reopened;if(c)nw.textContent=t.now[c.ads?1:0];
  /* reopened: the current choice is marked on its button */
  ["yes","no"].forEach(a=>{const b=box.querySelector(`[data-ck="${a}"]`);if(c&&reopened)b.setAttribute("aria-pressed",String(c.ads===(a==="yes")));else b.removeAttribute("aria-pressed")});
}
function show(again){
  reopened=!!again;el();paint();box.hidden=false;
  if(again){const b=box.querySelector('[data-ck="yes"]');try{b.focus({preventScroll:true})}catch(e){}}
}
function hide(){
  if(!box||box.hidden)return;
  const back=reopened&&box.contains(document.activeElement)?document.querySelector("[data-bbck]"):null;
  box.hidden=true;reopened=false;
  if(back)try{back.focus({preventScroll:true})}catch(e){}
}
function decide(ads){
  const was=consent();saveConsent(ads);
  if(!ads){
    dropFbCookies();
    /* consent withdrawn: reload so the already loaded pixel stops */
    if(pixelOn||(was&&was.ads)){box.hidden=true;location.reload();return}
    hide();return;
  }
  hide();loadPixel();
}
function more(btn){
  if(!(BB&&BB.openInfo))return;
  BB.openInfo("priv",btn);
  /* scroll to the section "Slapukai ir naršyklės saugykla" */
  requestAnimationFrame(()=>{const bd=document.getElementById("infoBody"),s=document.getElementById("info-ck");
    if(bd&&s)bd.scrollTop=Math.max(0,s.getBoundingClientRect().top-bd.getBoundingClientRect().top+bd.scrollTop-12)});
}

/* ---------- footer link "Slapukų nustatymai" (the footer list is re-rendered on every render, so it is put back) ---------- */
function footLink(){
  const ul=document.getElementById("fLinks");if(!ul)return;
  let b=ul.querySelector("[data-bbck]");
  if(!b){const li=document.createElement("li");b=document.createElement("button");b.type="button";b.className="fl";b.setAttribute("data-bbck","");
    b.addEventListener("click",()=>show(true));li.appendChild(b);ul.appendChild(li)}
  if(b.textContent!==tx().set)b.textContent=tx().set;
}
function watchFoot(){
  footLink();
  const ul=document.getElementById("fLinks");
  if(ul&&"MutationObserver" in window)new MutationObserver(()=>{if(!ul.querySelector("[data-bbck]"))footLink()}).observe(ul,{childList:true});
}

/* ---------- shop events ---------- */
let lastPd=-1;
function wire(){
  if(!BB||!BB.on)return;
  BB.on("lang",()=>{paint();footLink()});
  /* product dialog: once per opened product (a language/market re-render of the same product is not a new view) */
  BB.on("pd",d=>{
    const i=d&&Number.isInteger(d.i)?d.i:-1,p=i>=0&&BB.P?BB.P[i]:null;if(!p||i===lastPd)return;lastPd=i;
    let v;try{v=eur(BB.vprice(p.v[BB.selOf(i)]))}catch(e){}
    hit("prod",{k:p.k},withValue({},v));
  });
  const pd=document.getElementById("pd");if(pd)pd.addEventListener("close",()=>{lastPd=-1});
  /* add to cart: only a quantity that went up (not a removal, not the cross-tab sync) */
  BB.on("cart",d=>{
    if(!d||d.sync||!d.key||!(d.n>d.prev))return;
    let k="",v;try{const r=BB.resolve(d.key);if(r){const p=BB.P[r.i];k=p.k;v=eur(BB.vprice(p.v[r.j])*(d.n-d.prev))}}catch(e){}
    if(!k)k=String(d.key).split("|")[0];
    hit("cart",{k},withValue({},v));
  });
  /* category opened (index.html setCat emits "cat" {k}) */
  BB.on("cat",d=>{const c=BB.C&&BB.C[d&&d.k];if(c&&c.lt)hit("cat",{c:slug(c.lt[0])})});
}

/* ---------- public ---------- */
window.BBstats={
  hit:(t,data)=>{
    /* checkout/order from checkout.js: the pixel gets the basket value / the order total */
    let px;
    if(t==="checkout"){try{const s=BB.totals();px=withValue({num_items:s.n},eur(s.s))}catch(e){}}
    hit(t,data,px);
  },
  open:()=>show(true),
  consent:()=>consent()
};

function start(){
  const c=consent();
  if(c&&!c.ads)dropFbCookies();
  loadPixel();
  wire();
  watchFoot();
  hit("pv");
  if(!c)show(false);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
