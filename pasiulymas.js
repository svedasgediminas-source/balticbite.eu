/* BalticBite: a one-time offer of a discount code (now NAUJI2027) after the visitor has been on the site for a while.
   - Shown once per browser (localStorage "bb_offer" = {code, seen:ISO, use:true|false}), only until OFFER.until,
     after 40 s on the site or when a 2nd different product is opened, whichever comes first.
   - Never over the cookie banner (waits until a cookie choice exists), an open dialog (product, cart, checkout, info) or a page in print.
   - "Naudoti kodą": checkout.js applies the code by itself when the order form opens (BB.checkout reads bb_offer.use).
   - Only text: no prices change; the discount itself is checked by the admin server (/api/public/promo/check).
   - ?pasiulymas=1 shows it at once (for checking); ?pasiulymas=0 never. To end the offer early, set OFFER.code to "". */
(function(){
"use strict";
const OFFER={code:"NAUJI2027",until:"2027-01-10T23:59:59+02:00",waitMs:40000,products:2};
const KEY="bb_offer";
const BB=window.BB||null;
const QS=new URLSearchParams(location.search);
if(!OFFER.code||QS.get("pasiulymas")==="0"||Date.now()>Date.parse(OFFER.until))return;

const TX={
  lt:{lab:"Naujametinė dovana jums",big:"−10 % su kodu",small:"Krepšeliui nuo 60 €, galioja iki sausio 10 d. Netaikoma akcijinėms prekėms. Vienas kartas vienam el. pašto adresui.",
      use:"Naudoti kodą",no:"Ne, ačiū",copy:"Kopijuoti",copied:"Nukopijuota",close:"Uždaryti",
      done:"Puiku! Kodas {c} prisitaikys pats, kai atidarysi užsakymą."},
  en:{lab:"A New Year gift for you",big:"−10% with code",small:"For baskets from €60, valid until 10 January. Not valid on sale items. One use per e-mail address.",
      use:"Use the code",no:"No, thanks",copy:"Copy",copied:"Copied",close:"Close",
      done:"Great! The code {c} will be applied automatically at checkout."},
  ru:{lab:"Новогодний подарок для вас",big:"−10 % по коду",small:"Для корзины от 60 €, действует до 10 января. Не распространяется на товары со скидкой. Один раз на один e-mail.",
      use:"Использовать код",no:"Нет, спасибо",copy:"Копировать",copied:"Скопировано",close:"Закрыть",
      done:"Отлично! Код {c} применится автоматически при оформлении заказа."},
  pl:{lab:"Noworoczny prezent dla Ciebie",big:"−10% z kodem",small:"Dla koszyka od 60 €, ważny do 10 stycznia. Nie dotyczy produktów w promocji. Jeden raz na adres e-mail.",
      use:"Użyj kodu",no:"Nie, dziękuję",copy:"Kopiuj",copied:"Skopiowano",close:"Zamknij",
      done:"Świetnie! Kod {c} zostanie zastosowany automatycznie przy składaniu zamówienia."},
  de:{lab:"Ein Neujahrsgeschenk für dich",big:"−10 % mit dem Code",small:"Ab 60 € Warenwert, gültig bis 10. Januar. Nicht für reduzierte Artikel. Einmal pro E-Mail-Adresse.",
      use:"Code verwenden",no:"Nein, danke",copy:"Kopieren",copied:"Kopiert",close:"Schließen",
      done:"Super! Der Code {c} wird an der Kasse automatisch eingelöst."}
};
const lang=()=>{try{if(BB&&BB.lang)return BB.lang()}catch(e){}return (document.documentElement.lang||"lt").slice(0,2)};
const tx=()=>TX[lang()]||TX.en;

function state(){try{const o=JSON.parse(localStorage.getItem(KEY)||"null");return o&&o.code===OFFER.code?o:null}catch(e){return null}}
function save(use){try{localStorage.setItem(KEY,JSON.stringify({code:OFFER.code,seen:new Date().toISOString(),use:!!use}))}catch(e){}}
if(state()&&QS.get("pasiulymas")!=="1")return;

/* ---------- when ---------- */
const FORCE=QS.get("pasiulymas")==="1";
let t0=Date.now(),seenP=new Set(),shown=false,timer=0;
function cookieChosen(){try{return !!(window.BBstats&&window.BBstats.consent&&window.BBstats.consent())}catch(e){return true}}
function blocked(){
  if(document.querySelector("dialog[open]"))return true;
  const ck=document.getElementById("bbCk");if(ck&&!ck.hidden)return true;
  if(window.BBak&&window.BBak.open()){t0=Date.now();seenP.clear();return true}/* the e-mail sign-up card first; the 40 s start when it is closed */
  if(!cookieChosen())return true;
  if(document.visibilityState==="hidden")return true;
  return false;
}
function ready(){return FORCE||Date.now()-t0>=OFFER.waitMs||seenP.size>=OFFER.products}
function tick(){
  if(shown)return;
  if(Date.now()>Date.parse(OFFER.until)){clearInterval(timer);return}
  if(ready()&&!blocked())show();
}

/* ---------- box ---------- */
const CSS=`
#bbOf{position:fixed;z-index:69;left:var(--gut,16px);bottom:calc(var(--gut,16px) + env(safe-area-inset-bottom));width:min(380px,calc(100vw - 2 * var(--gut,16px)));
  padding:18px 18px 14px;border:1px solid var(--line-2,#CDD2CD);border-radius:var(--r,4px);background:var(--surface,#fff);color:var(--ink,#162A26);
  box-shadow:0 18px 44px -18px rgba(0,0,0,.42);font:400 14px/1.45 var(--fb,system-ui,sans-serif);animation:bbof-in 220ms var(--ease,ease)}
#bbOf[hidden],#bbOf [hidden]{display:none}
#bbOf .of-h{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 0 4px}
#bbOf .of-l{margin:0;font:600 13px/1.3 var(--fb,system-ui,sans-serif);color:var(--accent-tx,#A93E0A)}
#bbOf .of-x{flex:none;display:inline-grid;place-items:center;width:32px;height:32px;margin:-8px -8px -8px 0;border:0;border-radius:3px;background:none;color:var(--ink-2,#46534F);font:400 22px/1 var(--fb,system-ui,sans-serif);cursor:pointer}
#bbOf .of-x:hover{color:var(--ink,#162A26);background:color-mix(in srgb,var(--ink,#162A26) 7%,transparent)}
#bbOf .of-b{margin:0;font:700 26px/1.15 var(--fh,var(--fb,system-ui,sans-serif))}
#bbOf .of-code{display:flex;align-items:center;gap:8px;margin:10px 0 0}
#bbOf .of-code b{flex:1;padding:8px 12px;border:1px dashed var(--ink-3,#5F6964);border-radius:3px;font:700 18px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.08em;text-align:center;user-select:all}
#bbOf .of-cp{min-height:40px;padding:0 12px;cursor:pointer}
#bbOf .of-s{margin:10px 0 0;color:var(--ink-3,#5F6964);font-size:13px}
#bbOf .of-a{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
#bbOf .of-a .btn{min-height:44px;padding:0 12px;white-space:normal;text-align:center;cursor:pointer}
#bbOf .of-ok{margin:12px 0 0;font-weight:600}
#bbOf :focus-visible{outline:2px solid var(--focus,#162A26);outline-offset:2px}
@keyframes bbof-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#bbOf{animation:none}}
@media (max-width:759px){#bbOf{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));padding:14px 14px 12px}}
@media print{#bbOf{display:none!important}}
`;
let box=null;
function el(){
  if(box)return box;
  const st=document.createElement("style");st.id="bbOfCss";st.textContent=CSS;document.head.appendChild(st);
  box=document.createElement("section");box.id="bbOf";box.hidden=true;box.setAttribute("aria-labelledby","bbOfL");box.setAttribute("aria-describedby","bbOfB");
  box.innerHTML=`<div class="of-h"><p class="of-l" id="bbOfL"></p><button type="button" class="of-x" data-of="x">×</button></div>
<p class="of-b" id="bbOfB"></p>
<div class="of-code"><b></b><button type="button" class="btn btn-q of-cp" data-of="copy"></button></div>
<p class="of-s"></p>
<div class="of-a"><button type="button" class="btn btn-p" data-of="use"></button><button type="button" class="btn btn-g" data-of="no"></button></div>
<p class="of-ok" role="status" hidden></p>`;
  box.addEventListener("click",e=>{const b=e.target.closest("[data-of]");if(!b)return;const a=b.dataset.of;
    if(a==="use")use();else if(a==="no"||a==="x")close(false);else if(a==="copy")copy(b)});
  box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close(false)}});
  document.body.appendChild(box);
  return box;
}
function paint(){
  if(!box)return;const t=tx();
  box.setAttribute("lang",TX[lang()]?lang():"en");
  box.querySelector(".of-l").textContent=t.lab;
  box.querySelector(".of-b").textContent=t.big;
  box.querySelector(".of-code b").textContent=OFFER.code;
  const cp=box.querySelector('[data-of="copy"]');if(!cp.dataset.done)cp.textContent=t.copy;
  box.querySelector(".of-s").textContent=t.small;
  box.querySelector('[data-of="use"]').textContent=t.use;
  box.querySelector('[data-of="no"]').textContent=t.no;
  box.querySelector('[data-of="x"]').setAttribute("aria-label",t.close);
  const ok=box.querySelector(".of-ok");if(!ok.hidden)ok.textContent=t.done.replace("{c}",OFFER.code);
}
function show(){
  shown=true;clearInterval(timer);
  save(false);/* shown once, even if the page is left without an answer */
  el();paint();box.hidden=false;
}
function close(){if(box)box.hidden=true}
function use(){
  save(true);
  const ok=box.querySelector(".of-ok");ok.hidden=false;ok.textContent=tx().done.replace("{c}",OFFER.code);
  box.querySelector(".of-a").hidden=true;
  const x=box.querySelector('[data-of="x"]');try{x.focus({preventScroll:true})}catch(e){}
  setTimeout(close,6000);
}
async function copy(b){
  let ok=false;
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(OFFER.code);ok=true}}catch(e){}
  if(!ok){try{const r=document.createRange();r.selectNodeContents(box.querySelector(".of-code b"));const s=getSelection();s.removeAllRanges();s.addRange(r);ok=document.execCommand("copy")}catch(e){}}
  if(ok){b.dataset.done="1";b.textContent=tx().copied;setTimeout(()=>{delete b.dataset.done;paint()},2500)}
}

function start(){
  if(BB&&BB.on){
    BB.on("lang",paint);
    BB.on("pd",d=>{if(d&&Number.isInteger(d.i))seenP.add(d.i)});/* not shown at once: "pd" comes before the product dialog opens; the next tick waits until it is closed */
  }
  timer=setInterval(tick,2000);
  tick();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
