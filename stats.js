/* BalticBite: lankomumo statistika (be slapukų), slapukų sutikimo juosta ir Meta Pixel tik su sutikimu.
   - window.BBstats.hit(t, data): anoniminis įvykis į {API}/api/public/hit (sendBeacon, text/plain). Visada, be sutikimo:
     jokių slapukų, jokių asmens duomenų (tik vienos prekės raktas / kategorijos id / užsakymo suma centais).
     Kontraktas su serveriu: {t,k,c,ref,us,um,uc,fb,l,m,d,val}; t = pv | cat | prod | cart | checkout | order.
     localhost siunčia tik su ?stats=1; ?stats=debug – kiekvienas įvykis į konsolę.
   - Sutikimas: localStorage "bb_consent" = {v:1, ads:true|false, at:ISO} (būtinas įrašas). Juosta – pirmo apsilankymo metu;
     poraštės nuoroda „Slapukų nustatymai“ ją atidaro vėl; atšaukus (ads:false) puslapis perkraunamas, kad Pixel nebeveiktų.
   - Meta Pixel: kraunamas TIK kai ads:true ir PIXEL_ID užpildytas. Iki tol – jokios užklausos į facebook.net.
   - Pirmasis prisilietimas: jei atėjus adrese buvo utm_source / utm_campaign / fbclid, localStorage "bb_ft" = {s,c,at} 30 d. –
     TIK su sutikimu ads:true (juostos tekstas tai mini; reklamos matavimas). Siunčiama kaip fs/fc su cart/checkout/order,
     kad krepšelis ir užsakymas būtų priskirti reklamai, net jei žmogus grįžo vėliau. Atšaukus sutikimą – ištrinama.
     Jokių asmens duomenų: tik reklamos šaltinio ir kampanijos pavadinimai bei laikas.
   - Savininko / bandymų įrenginys: atidarius bet kurį puslapį su ?stats=off, localStorage "bb_nostats"=1 ir šis įrenginys
     daugiau nesiunčia jokių įvykių į mūsų statistiką (?stats=on – vėl siunčia). Tai paties savininko įrenginio nustatymas,
     ne lankytojų sekimas. Tokiame įrenginyje nekraunamas ir Meta Pixel (net sutikus), kad bandomieji užsakymai nepatektų į
     tikrą reklamos paskyrą; tas pats localhost / 127.0.0.1 (ten Pixel – tik su ?stats=pixel). */
(function(){
"use strict";
const PIXEL_ID="1546978600658136";/* savininko Meta Pixel ID; kraunamas tik po sutikimo; tuščias – Pixel nekraunamas, juosta veikia */
const KEY="bb_consent";
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const API=LOCAL?"http://localhost:3100":"https://admin.balticbite.eu";
const QS=new URLSearchParams(location.search);
const SQ=QS.getAll("stats");/* ?stats=1 – send from localhost too; ?stats=debug – log every event to the console (both: ?stats=1&stats=debug) */
const DEBUG=SQ.indexOf("debug")>=0;
/* ?stats=off – šis įrenginys (savininko telefonas, bandymai) statistikos nebesiunčia; ?stats=on – vėl siunčia */
const NOKEY="bb_nostats";
try{if(SQ.indexOf("off")>=0)localStorage.setItem(NOKEY,"1");else if(SQ.indexOf("on")>=0)localStorage.removeItem(NOKEY)}catch(e){}
const OPTOUT=(()=>{try{return localStorage.getItem(NOKEY)==="1"}catch(e){return false}})();
const SEND=location.protocol!=="file:"&&(!LOCAL||SQ.indexOf("1")>=0)&&!OPTOUT;
/* Meta Pixel ne iš savininko / bandymų įrenginio ir ne vietiniuose bandymuose (išskyrus ?stats=pixel) – kad nekeltų netikrų pirkimų */
const NOPIXEL=OPTOUT||(LOCAL&&SQ.indexOf("pixel")<0);
if(DEBUG&&OPTOUT)console.info("[BBstats] ?stats=off – šis įrenginys statistikos nesiunčia (?stats=on – vėl siųs)");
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
/* the referrer is a page of this site: an internal navigation (e.g. a static /k/ or /p/ page link that carried the landing's
   utm_* / fbclid on, kp.js) – not a new landing, so its page view does not repeat the utm / fbclid fields */
const INTERNAL=(()=>{try{return !!document.referrer&&host(new URL(document.referrer).hostname)===host(location.hostname)}catch(e){return false}})();
/* the category id = its page slug /k/<slug>/ (scripts/seo_puslapiai.py slug of the LT name) */
const slug=s=>String(s||"").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");

/* ---------- first touch (only with consent ads:true) ---------- */
const FTKEY="bb_ft",FTDAYS=30;
/* this landing: utm_source (or "facebook" for an fbclid; else the referring host when only utm_campaign is given) + utm_campaign */
const LAND=(()=>{
  const us=cut(QS.get("utm_source"),60).trim(),uc=cut(QS.get("utm_campaign"),60).trim(),fb=QS.has("fbclid");
  if(!us&&!uc&&!fb)return null;
  const s=us||(fb?"facebook":"")||refHost();
  return s?{s,c:uc}:null;
})();
function ftGet(){
  try{
    const o=JSON.parse(localStorage.getItem(FTKEY)||"null");
    if(o&&typeof o.s==="string"&&o.s&&Number.isFinite(o.at)&&Date.now()-o.at<FTDAYS*864e5&&o.at<=Date.now()+864e5)return o;
    if(o)localStorage.removeItem(FTKEY);/* expired or broken */
  }catch(e){}
  return null;
}
/* remember the landing source – first touch: an unexpired earlier one is kept; never without consent */
function ftSave(){
  const c=consent();if(!LAND||!c||!c.ads||ftGet())return;
  try{localStorage.setItem(FTKEY,JSON.stringify({s:cut(LAND.s,60),c:cut(LAND.c,60),at:Date.now()}))}catch(e){}
}
function ftDrop(){try{localStorage.removeItem(FTKEY)}catch(e){}}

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
      if(!INTERNAL){body.us=cut(QS.get("utm_source"),60);body.um=cut(QS.get("utm_medium"),60);body.uc=cut(QS.get("utm_campaign"),60);
        body.fb=QS.has("fbclid")?1:0}
    }else if(t==="cart"||t==="checkout"||t==="order"){
      /* the ad this device first came from (≤ 30 d.) – only while consent ads:true */
      const c=consent(),f=c&&c.ads?ftGet():null;
      if(f){body.fs=f.s;body.fc=f.c||""}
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
  if(pixelOn||!PIXEL_ID||NOPIXEL)return;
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

/* ---------- banner texts ----------
   lab – heading; txt – short explanation; sh – one sentence instead of lab+txt+hint on phones (≤ 759 px); hint – where the choice can be changed later;
   yes/no – the two equal buttons; set – opens the details (settings); pol – privacy policy (section "Slapukai");
   foot – the footer link; nec/stat/ads – the settings rows [title, tag, description] (ads: [title, description]). */
const TX={
  lt:{lab:"Mums rūpi jūsų privatumas",
      txt:"Būtini slapukai ir naršyklės saugykla reikalingi, kad veiktų krepšelis ir užsakymas. Lankomumą skaičiuojame anonimiškai, be slapukų. Jei sutiksite, įkelsime ir Meta Pixel (Facebook): jis padeda matuoti reklamų veiksmingumą ir rodyti jums aktualesnes reklamas, o naršyklėje 30 d. įsiminsime, iš kurios reklamos atėjote.",
      sh:"Su jūsų sutikimu naudosime slapukus ir Meta Pixel, kad matuotume reklamų veiksmingumą ir rodytume jums aktualesnes reklamas.",
      hint:"Pasirinkimą bet kada pakeisite puslapio apačioje – „Slapukų nustatymai“.",
      yes:"Priimti visus",no:"Tik būtini",set:"Nustatymai",pol:"Privatumo politika",foot:"Slapukų nustatymai",save:"Išsaugoti pasirinkimą",close:"Uždaryti",
      nec:["Būtini","Visada įjungti","Krepšelis, kalba, pristatymo šalis ir šis pasirinkimas saugomi jūsų naršyklėje. Mokant per Stripe, jo slapukai naudojami tik Stripe mokėjimo puslapyje."],
      stat:["Lankomumo statistika","Be slapukų","Anoniminiai skaičiai (peržiūrėti puslapiai, iš kur ateinama). IP adresas nesaugomas."],
      ads:["Reklama – Meta Pixel","Meta Platforms Ireland gauna duomenis apie peržiūrėtus puslapius ir veiksmus parduotuvėje. Slapukai _fbp ir _fbc, iki 90 dienų. Naršyklėje 30 d. įsimenama, iš kurios reklamos atėjote (tik reklamos pavadinimas)."],
      now:["Dabar: tik būtini slapukai.","Dabar: priimti visi slapukai."]},
  en:{lab:"We care about your privacy",
      txt:"Necessary cookies and browser storage keep the cart and checkout working. We count visits anonymously, without cookies. If you agree, we will also load the Meta Pixel (Facebook): it helps us measure how well our ads work and show you more relevant ads, and your browser will remember for 30 days which ad brought you here.",
      sh:"With your consent we use cookies and the Meta Pixel to measure how well our ads work and show you more relevant ads.",
      hint:"You can change your choice at any time under “Cookie settings” at the bottom of the page.",
      yes:"Accept all",no:"Necessary only",set:"Settings",pol:"Privacy policy",foot:"Cookie settings",save:"Save my choice",close:"Close",
      nec:["Necessary","Always on","Cart, language, delivery country and this choice are stored in your browser. If you pay via Stripe, Stripe uses its cookies only on its own payment page."],
      stat:["Visit statistics","No cookies","Anonymous totals (pages viewed, where visitors come from). The IP address is not stored."],
      ads:["Advertising – Meta Pixel","Meta Platforms Ireland receives data on the pages viewed and actions in the shop. Cookies _fbp and _fbc, up to 90 days. Your browser remembers for 30 days which ad brought you here (the ad name only)."],
      now:["Current choice: necessary cookies only.","Current choice: all cookies accepted."]},
  ru:{lab:"Мы заботимся о вашей конфиденциальности",
      txt:"Необходимые файлы cookie и хранилище браузера нужны, чтобы работали корзина и оформление заказа. Посещения мы считаем анонимно, без cookie. Если вы согласитесь, мы также загрузим Meta Pixel (Facebook): он помогает оценивать эффективность рекламы и показывать вам более подходящую рекламу, а браузер 30 дней запомнит, с какой рекламы вы пришли.",
      sh:"С вашего согласия мы используем cookie и Meta Pixel, чтобы оценивать эффективность рекламы и показывать вам более подходящую рекламу.",
      hint:"Изменить выбор можно в любое время внизу страницы – «Настройки cookie».",
      yes:"Принять все",no:"Только необходимые",set:"Настройки",pol:"Политика конфиденциальности",foot:"Настройки cookie",save:"Сохранить выбор",close:"Закрыть",
      nec:["Необходимые","Всегда включены","Корзина, язык, страна доставки и этот выбор хранятся в вашем браузере. При оплате через Stripe его cookie используются только на платёжной странице Stripe."],
      stat:["Статистика посещений","Без cookie","Анонимные итоги (просмотренные страницы, откуда приходят посетители). IP-адрес не сохраняется."],
      ads:["Реклама – Meta Pixel","Meta Platforms Ireland получает данные о просмотренных страницах и действиях в магазине. Cookie _fbp и _fbc, до 90 дней. Браузер 30 дней помнит, с какой рекламы вы пришли (только название рекламы)."],
      now:["Сейчас: только необходимые cookie.","Сейчас: приняты все cookie."]},
  pl:{lab:"Dbamy o Twoją prywatność",
      txt:"Niezbędne pliki cookie i pamięć przeglądarki są potrzebne, aby działały koszyk i składanie zamówienia. Odwiedziny liczymy anonimowo, bez plików cookie. Jeśli wyrazisz zgodę, załadujemy też Meta Pixel (Facebook): pomaga mierzyć skuteczność reklam i pokazywać Ci trafniejsze reklamy, a przeglądarka przez 30 dni zapamięta, z której reklamy przyszedłeś.",
      sh:"Za Twoją zgodą używamy plików cookie i Meta Pixel, aby mierzyć skuteczność reklam i pokazywać Ci trafniejsze reklamy.",
      hint:"Wybór możesz w każdej chwili zmienić na dole strony – „Ustawienia plików cookie”.",
      yes:"Akceptuj wszystkie",no:"Tylko niezbędne",set:"Ustawienia",pol:"Polityka prywatności",foot:"Ustawienia plików cookie",save:"Zapisz wybór",close:"Zamknij",
      nec:["Niezbędne","Zawsze włączone","Koszyk, język, kraj dostawy i ten wybór są zapisywane w Twojej przeglądarce. Przy płatności przez Stripe jego pliki cookie są używane tylko na stronie płatności Stripe."],
      stat:["Statystyki odwiedzin","Bez plików cookie","Anonimowe sumy (odwiedzone strony, skąd przychodzą odwiedzający). Adres IP nie jest zapisywany."],
      ads:["Reklama – Meta Pixel","Meta Platforms Ireland otrzymuje dane o odwiedzonych stronach i działaniach w sklepie. Pliki cookie _fbp i _fbc, do 90 dni. Przeglądarka przez 30 dni pamięta, z której reklamy przyszedłeś (tylko nazwa reklamy)."],
      now:["Obecnie: tylko niezbędne pliki cookie.","Obecnie: zaakceptowano wszystkie pliki cookie."]},
  de:{lab:"Deine Privatsphäre ist uns wichtig",
      txt:"Notwendige Cookies und der Browserspeicher sorgen dafür, dass Warenkorb und Bestellung funktionieren. Besuche zählen wir anonym und ohne Cookies. Wenn du einwilligst, laden wir zusätzlich das Meta Pixel (Facebook): Es hilft uns, die Wirksamkeit unserer Werbung zu messen und dir relevantere Werbung zu zeigen. Außerdem merkt sich dein Browser 30 Tage lang, über welche Anzeige du gekommen bist.",
      sh:"Mit deiner Einwilligung nutzen wir Cookies und das Meta Pixel, um die Wirksamkeit unserer Werbung zu messen und dir relevantere Werbung zu zeigen.",
      hint:"Deine Auswahl kannst du jederzeit unten auf der Seite unter „Cookie-Einstellungen“ ändern.",
      yes:"Alle akzeptieren",no:"Nur notwendige",set:"Einstellungen",pol:"Datenschutzerklärung",foot:"Cookie-Einstellungen",save:"Auswahl speichern",close:"Schließen",
      nec:["Notwendig","Immer aktiv","Warenkorb, Sprache, Lieferland und diese Auswahl werden in deinem Browser gespeichert. Wenn du über Stripe bezahlst, setzt Stripe seine Cookies nur auf der eigenen Zahlungsseite."],
      stat:["Besuchsstatistik","Ohne Cookies","Anonyme Summen (aufgerufene Seiten, Herkunft der Besuche). Die IP-Adresse wird nicht gespeichert."],
      ads:["Werbung – Meta Pixel","Meta Platforms Ireland erhält Daten über aufgerufene Seiten und Aktionen im Shop. Cookies _fbp und _fbc, bis zu 90 Tage. Dein Browser merkt sich 30 Tage lang, über welche Anzeige du gekommen bist (nur der Name der Anzeige)."],
      now:["Aktuell: nur notwendige Cookies.","Aktuell: alle Cookies akzeptiert."]}
};
const tx=()=>TX[lang()]||TX.en;

/* ---------- banner ---------- */
const CSS=`
#bbCk{position:fixed;z-index:70;left:var(--gut,16px);bottom:calc(var(--gut,16px) + env(safe-area-inset-bottom));width:min(460px,calc(100vw - 2 * var(--gut,16px)));
  max-height:calc(100vh - 2 * var(--gut,16px));max-height:calc(100dvh - 2 * var(--gut,16px));overflow:auto;overscroll-behavior:contain;
  padding:18px 18px 14px;border:1px solid var(--line-2,#CDD2CD);border-radius:var(--r,4px);background:var(--surface,#fff);color:var(--ink,#162A26);
  box-shadow:0 18px 44px -18px rgba(0,0,0,.42);font:400 14px/1.45 var(--fb,system-ui,sans-serif);animation:bbck-in 200ms var(--ease,ease)}
#bbCk[hidden],#bbCk [hidden]{display:none}
#bbCk .btn[aria-pressed="true"]{background:color-mix(in srgb,var(--ink,#162A26) 9%,transparent)}
#bbCk .ck-h{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 0 6px}
#bbCk .ck-l{font:700 17px/1.25 var(--fb,system-ui,sans-serif);letter-spacing:0;color:var(--ink,#162A26);margin:0}
#bbCk .ck-x{flex:none;display:inline-grid;place-items:center;width:32px;height:32px;margin:-8px -8px -8px 0;border:0;border-radius:3px;background:none;color:var(--ink-2,#46534F);font:400 22px/1 var(--fb,system-ui,sans-serif);cursor:pointer}
#bbCk .ck-x:hover{color:var(--ink,#162A26);background:color-mix(in srgb,var(--ink,#162A26) 7%,transparent)}
#bbCk .ck-t{margin:0}
#bbCk .ck-ts{display:none;margin:0}
#bbCk .ck-hint,#bbCk .ck-now{margin:6px 0 0;color:var(--ink-3,#5F6964);font-size:13px}
#bbCk .ck-s{margin:12px 0 0;border-top:1px solid var(--line,#E2E5E2)}
#bbCk .ck-row{display:block;padding:10px 0;border-bottom:1px solid var(--line,#E2E5E2)}
#bbCk .ck-rh{display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:600}
#bbCk .ck-tag{flex:none;font:600 12px/1.2 var(--fb,system-ui,sans-serif);color:var(--ink-3,#5F6964)}
#bbCk .ck-row p,#bbCk .ck-d{display:block;margin:3px 0 0;color:var(--ink-2,#46534F);font-size:13px}
#bbCk .ck-sw{cursor:pointer}
#bbCk .ck-sw input{flex:none;width:22px;height:22px;margin:0;accent-color:var(--ink,#162A26);cursor:pointer}
#bbCk .ck-save{width:100%;min-height:44px;margin-top:10px;cursor:pointer}
#bbCk .ck-a{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
#bbCk .ck-a .btn{min-height:44px;padding:0 12px;white-space:normal;text-align:center;cursor:pointer}
#bbCk .ck-ln{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:8px}
#bbCk .ck-m{display:inline-block;padding:6px 0;border:0;background:none;color:var(--ink,#162A26);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#bbCk .ck-m:hover{color:var(--accent-tx,#A93E0A)}
#bbCk :focus-visible{outline:2px solid var(--focus,#162A26);outline-offset:2px}
@keyframes bbck-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#bbCk{animation:none}}
/* phones: compact (~130 px) – one sentence, two equal buttons, small links; the heading stays for screen readers only */
@media (max-width:759px){#bbCk{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);padding:10px 12px 2px;font-size:14px;line-height:1.4}
  #bbCk .ck-h{margin:0}
  #bbCk .ck-l{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  #bbCk .ck-x{position:absolute;top:2px;right:2px;margin:0}
  #bbCk .ck-t,#bbCk .ck-hint{display:none}
  #bbCk .ck-ts{display:block}
  #bbCk.ck-hasx .ck-ts,#bbCk.ck-hasx .ck-now{padding-right:30px}
  #bbCk .ck-now{margin-top:2px}
  #bbCk .ck-s{margin-top:8px}
  #bbCk .ck-a{margin-top:8px}
  #bbCk .ck-a .btn{min-height:42px;padding:0 8px}
  #bbCk .ck-ln{margin-top:0;font-size:13px}
  #bbCk .ck-m{padding:7px 0}}
/* while the banner is open the shop's toasts (e.g. "added to cart – View") sit above it, not under it */
@media (max-width:1023px){html.bbck-on .toasts{bottom:calc(var(--bbck-h,0px) + 8px)}}
@media print{#bbCk{display:none!important}}
`;
let box=null,reopened=false;
function el(){
  if(box)return box;
  const st=document.createElement("style");st.id="bbCkCss";st.textContent=CSS;document.head.appendChild(st);
  box=document.createElement("section");box.id="bbCk";box.hidden=true;box.setAttribute("aria-labelledby","bbCkL");
  box.innerHTML=`<div class="ck-h"><h2 class="ck-l" id="bbCkL"></h2><button type="button" class="ck-x" data-ck="x">×</button></div>
<p class="ck-t" id="bbCkT"></p><p class="ck-ts"></p><p class="ck-hint"></p><p class="ck-now" hidden></p>
<div class="ck-s" id="bbCkS" hidden>
<div class="ck-row"><div class="ck-rh"><span data-tx="nec.0"></span><span class="ck-tag" data-tx="nec.1"></span></div><p data-tx="nec.2"></p></div>
<div class="ck-row"><div class="ck-rh"><span data-tx="stat.0"></span><span class="ck-tag" data-tx="stat.1"></span></div><p data-tx="stat.2"></p></div>
<label class="ck-row ck-sw"><span class="ck-rh"><span data-tx="ads.0"></span><input type="checkbox" id="bbCkAds"></span><span class="ck-d" data-tx="ads.1"></span></label>
<button type="button" class="btn btn-g ck-save" data-ck="save"></button>
</div>
<div class="ck-a"><button type="button" class="btn btn-g" data-ck="yes"></button><button type="button" class="btn btn-g" data-ck="no"></button></div>
<div class="ck-ln"><button type="button" class="ck-m" data-ck="set" aria-expanded="false" aria-controls="bbCkS"></button><button type="button" class="ck-m" data-ck="more" aria-haspopup="dialog"></button></div>`;
  box.setAttribute("aria-describedby","bbCkT");
  box.addEventListener("click",e=>{const b=e.target.closest("[data-ck]");if(!b)return;const a=b.dataset.ck;
    if(a==="yes")decide(true);else if(a==="no")decide(false);else if(a==="save")decide(!!box.querySelector("#bbCkAds").checked);
    else if(a==="set")settings(box.querySelector("#bbCkS").hidden);else if(a==="x")hide();else if(a==="more")more(b)});
  box.addEventListener("keydown",e=>{if(e.key==="Escape"&&reopened){e.stopPropagation();hide()}});
  document.body.appendChild(box);
  return box;
}
function paint(){
  if(!box)return;const t=tx(),c=consent();
  box.setAttribute("lang",TX[lang()]?lang():"en");
  box.querySelector(".ck-l").textContent=t.lab;
  box.querySelector(".ck-t").textContent=t.txt;
  box.querySelector(".ck-ts").textContent=t.sh;
  const hn=box.querySelector(".ck-hint");hn.textContent=t.hint;hn.hidden=reopened;
  box.querySelectorAll("[data-tx]").forEach(n=>{const[k,i]=n.dataset.tx.split(".");n.textContent=t[k][+i]});
  box.querySelector('[data-ck="yes"]').textContent=t.yes;
  box.querySelector('[data-ck="no"]').textContent=t.no;
  box.querySelector('[data-ck="set"]').textContent=t.set;
  box.querySelector('[data-ck="save"]').textContent=t.save;
  box.querySelector('[data-ck="more"]').textContent=t.pol;
  const x=box.querySelector('[data-ck="x"]');x.setAttribute("aria-label",t.close);x.hidden=!c;/* closing without a choice only once a choice exists */
  box.classList.toggle("ck-hasx",!!c);
  const nw=box.querySelector(".ck-now");nw.hidden=!c||!reopened;if(c)nw.textContent=t.now[c.ads?1:0];
  /* reopened: the current choice is marked on its button */
  ["yes","no"].forEach(a=>{const b=box.querySelector(`[data-ck="${a}"]`);if(c&&reopened)b.setAttribute("aria-pressed",String(c.ads===(a==="yes")));else b.removeAttribute("aria-pressed")});
}
/* the settings rows: necessary (always on), statistics (no cookies), Meta Pixel (a checkbox, off unless accepted before) */
function settings(open){
  if(!box)return;
  const s=box.querySelector("#bbCkS"),b=box.querySelector('[data-ck="set"]');
  if(open){const c=consent();box.querySelector("#bbCkAds").checked=!!(c&&c.ads)}
  s.hidden=!open;b.setAttribute("aria-expanded",String(!!open));
  if(open)try{s.scrollIntoView({block:"nearest"})}catch(e){}
}
/* toasts above the open banner: html.bbck-on + --bbck-h = from the bottom of the screen to the banner's top edge */
let ro=null;
function lift(){
  const r=document.documentElement;
  if(!box||box.hidden){r.classList.remove("bbck-on");r.style.removeProperty("--bbck-h");return}
  /* computed bottom (with the safe area) + height – not the rect, which the slide-in animation still shifts */
  const h=Math.max(0,Math.round((parseFloat(getComputedStyle(box).bottom)||0)+box.offsetHeight));
  r.style.setProperty("--bbck-h",h+"px");r.classList.add("bbck-on");
}
function watchLift(){
  if(ro!==null)return;
  ro=false;window.addEventListener("resize",lift,{passive:true});
  if("ResizeObserver" in window){ro=new ResizeObserver(lift);ro.observe(box)}
}
function show(again){
  reopened=!!again;el();settings(false);paint();box.hidden=false;
  watchLift();lift();
  if(again){const b=box.querySelector('[data-ck="yes"]');try{b.focus({preventScroll:true})}catch(e){}}
}
function hide(){
  if(!box||box.hidden)return;
  const back=reopened&&box.contains(document.activeElement)?document.querySelector("[data-bbck]"):null;
  box.hidden=true;reopened=false;lift();
  if(back)try{back.focus({preventScroll:true})}catch(e){}
}
function decide(ads){
  const was=consent();saveConsent(ads);
  if(!ads){
    dropFbCookies();ftDrop();
    /* consent withdrawn: reload so the already loaded pixel stops */
    if(pixelOn||(was&&was.ads)){box.hidden=true;location.reload();return}
    hide();return;
  }
  hide();loadPixel();ftSave();
}
function more(btn){
  if(!(BB&&BB.openInfo))return;
  BB.openInfo("priv",btn);
  /* scroll to the section "Slapukai, naršyklės saugykla ir statistika" */
  requestAnimationFrame(()=>{const bd=document.getElementById("infoBody"),s=document.getElementById("info-ck");
    if(bd&&s)bd.scrollTop=Math.max(0,s.getBoundingClientRect().top-bd.getBoundingClientRect().top+bd.scrollTop-12)});
}

/* ---------- footer link "Slapukų nustatymai" (the footer list is re-rendered on every render, so it is put back) ---------- */
function footLink(){
  const ul=document.getElementById("fLinks");if(!ul)return;
  let b=ul.querySelector("[data-bbck]");
  if(!b){const li=document.createElement("li");b=document.createElement("button");b.type="button";b.className="fl";b.setAttribute("data-bbck","");
    b.addEventListener("click",()=>show(true));li.appendChild(b);ul.appendChild(li)}
  if(b.textContent!==tx().foot)b.textContent=tx().foot;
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
    /* add to cart from the static /k/ and /p/ pages (kp.js): data.value = price × qty in € – only for the pixel's AddToCart value
       (like the shop's own cart listener); it is not sent to our statistics */
    else if(t==="cart"&&data&&data.value!==undefined)px=withValue({},eur(+data.value));
    hit(t,data,px);
  },
  /* favourites heart (index.html "lists" module): Meta Pixel AddToWishlist only – with consent; not sent to our own statistics */
  wish:(k,price)=>{if(!pixelOn||typeof window.fbq!=="function")return;const p={content_type:"product",currency:"EUR"};if(k)p.content_ids=[String(k)];window.fbq("track","AddToWishlist",withValue(p,eur(price)))},
  open:()=>show(true),
  consent:()=>consent()
};

function start(){
  const c=consent();
  if(c&&!c.ads){dropFbCookies();ftDrop()}
  ftSave();
  loadPixel();
  wire();
  watchFoot();
  hit("pv");
  if(!c)show(false);
  /* "Gauk akcijas el. paštu" right after the cookie choice (akcijos-pastu.js) – loaded from here so that the static /k/ and /p/ pages have it too */
  const ak=document.createElement("script");ak.src="/akcijos-pastu.js";ak.async=true;document.head.appendChild(ak);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
