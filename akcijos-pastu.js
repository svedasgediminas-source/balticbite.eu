/* BalticBite: "Gauk akcijas el. paštu" – a small card right after the cookie choice (or on entering, when the choice was made before).
   - Loaded by stats.js on every page (the shop and the static /k/ and /p/ pages), so it must work without window.BB.
   - Consent is separate from the cookies: the visitor types the e-mail and presses "Noriu akcijų"; the sentence above the button says what
     that means (the admin keeps the same text as the consent record, server/offers.js OFFER_CONSENT – change both together).
     Double opt-in: the order app sends a confirmation link; ads go only to confirmed addresses.
   - Shown only when the order app supports it (/api/public/config offers_on). localStorage "bb_akc" = {v:1,st:"no"|"ok",at}: closed -> not
     again for 30 days, signed up (here or in the order form) -> never again. Left without an answer -> once per browser session.
   - Never over the cookie banner, an open dialog or the offer window (pasiulymas.js waits while this one is open).
   - After signing up: a link to follow the shop on Facebook. ?akcijos-pastas=1 shows it at once (for checking), =0 never. */
(function(){
"use strict";
if(window.BBak)return;
const KEY="bb_akc",AGAIN=30*864e5,FB="https://www.facebook.com/profile.php?id=61597298706166";
const BB=window.BB||null,QS=new URLSearchParams(location.search),FORCE=QS.get("akcijos-pastas")==="1";
const API=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?"http://localhost:3100":"https://admin.balticbite.eu";
const TX={
  lt:{h:"Gauk akcijas el. paštu",p:"Pranešime, kai atpigs kostiumai, valai, masalai ir kitos žvejybos prekės.",em:"Tavo el. paštas",go:"Noriu akcijų",no:"Ne, ačiū",close:"Uždaryti",
      c:"Paspaudus „Noriu akcijų“ sutinki, kad BalticBite (MB „Baltgate“) siųstų tau akcijas, pasiūlymus ir žvejybos naujienas el. paštu. Atsisakyti gali bet kada.",priv:"Privatumo politika",
      bad:"Įrašyk teisingą el. pašto adresą.",busy:"Siunčiama…",fail:"Nepavyko. Pabandyk dar kartą.",
      okT:"Liko vienas žingsnis",ok:"Išsiuntėme tau laišką. Paspausk jame patvirtinimo mygtuką, ir akcijos pradės ateiti. Jei laiško nematai, žvilgtelėk į „Reklamos“ ar „Šlamšto“ aplanką.",fb:"Sekti „Facebook“"},
  en:{h:"Get our offers by e-mail",p:"We will tell you when suits, lines, baits and other fishing gear get cheaper.",em:"Your e-mail",go:"Send me offers",no:"No, thanks",close:"Close",
      c:"By pressing “Send me offers” you agree that BalticBite (MB „Baltgate“) may send you offers, deals and fishing news by e-mail. You can unsubscribe at any time.",priv:"Privacy policy",
      bad:"Please enter a valid e-mail address.",busy:"Sending…",fail:"That did not work. Please try again.",
      okT:"One step left",ok:"We have sent you an e-mail. Press the confirmation button in it and the offers will start coming. If you cannot see it, check your promotions or spam folder.",fb:"Follow on Facebook"},
  ru:{h:"Получайте акции по эл. почте",p:"Сообщим, когда подешевеют костюмы, леска, приманки и другие рыболовные товары.",em:"Ваша эл. почта",go:"Хочу акции",no:"Нет, спасибо",close:"Закрыть",
      c:"Нажимая «Хочу акции», вы соглашаетесь, что BalticBite (MB „Baltgate“) будет присылать вам акции, предложения и рыболовные новости по эл. почте. Отписаться можно в любое время.",priv:"Политика конфиденциальности",
      bad:"Введите правильный адрес эл. почты.",busy:"Отправка…",fail:"Не получилось. Попробуйте ещё раз.",
      okT:"Остался один шаг",ok:"Мы отправили вам письмо. Нажмите в нём кнопку подтверждения, и акции начнут приходить. Если письма нет, проверьте папки «Промоакции» и «Спам».",fb:"Подписаться в Facebook"},
  pl:{h:"Promocje na Twój e-mail",p:"Damy znać, gdy stanieją kombinezony, żyłki, przynęty i inny sprzęt wędkarski.",em:"Twój e-mail",go:"Chcę promocje",no:"Nie, dziękuję",close:"Zamknij",
      c:"Klikając „Chcę promocje”, zgadzasz się, aby BalticBite (MB „Baltgate“) wysyłał Ci e-mailem promocje, oferty i nowości wędkarskie. Możesz zrezygnować w każdej chwili.",priv:"Polityka prywatności",
      bad:"Wpisz poprawny adres e-mail.",busy:"Wysyłanie…",fail:"Nie udało się. Spróbuj ponownie.",
      okT:"Został jeden krok",ok:"Wysłaliśmy Ci e-mail. Kliknij w nim przycisk potwierdzenia, a promocje zaczną przychodzić. Jeśli go nie widzisz, sprawdź folder oferty lub spam.",fb:"Obserwuj na Facebooku"},
  de:{h:"Angebote per E-Mail",p:"Wir melden uns, wenn Anzüge, Schnüre, Köder und anderes Angelzubehör günstiger werden.",em:"Deine E-Mail",go:"Angebote erhalten",no:"Nein, danke",close:"Schließen",
      c:"Mit Klick auf „Angebote erhalten“ willigst du ein, dass BalticBite (MB „Baltgate“) dir Angebote, Aktionen und Angel-News per E-Mail schickt. Du kannst dich jederzeit abmelden.",priv:"Datenschutzerklärung",
      bad:"Bitte gib eine gültige E-Mail-Adresse ein.",busy:"Wird gesendet…",fail:"Das hat nicht geklappt. Bitte versuche es noch einmal.",
      okT:"Noch ein Schritt",ok:"Wir haben dir eine E-Mail geschickt. Klick darin auf den Bestätigungsbutton, dann kommen die Angebote. Falls du sie nicht siehst, schau im Werbung- oder Spam-Ordner nach.",fb:"Auf Facebook folgen"}
};
const lang=()=>{try{if(BB&&BB.lang)return BB.lang()}catch(e){}return(document.documentElement.lang||"lt").slice(0,2)};
const market=()=>{try{if(BB&&BB.market)return BB.market()}catch(e){}return"lt"};
const tx=()=>TX[lang()]||TX.en;
const state=()=>{try{const o=JSON.parse(localStorage.getItem(KEY)||"null");return o&&o.v===1?o:null}catch(e){return null}};
const save=st=>{try{localStorage.setItem(KEY,JSON.stringify({v:1,st,at:Date.now()}))}catch(e){}};
const joined=()=>{const s=state();return!!(s&&s.st==="ok")};
/* also used by the order form (checkout.js): the same sign-up, source "apmokejimas" */
async function join(email,source){
  const r=await fetch(API+"/api/public/newsletter/subscribe",{method:"POST",keepalive:true,headers:{"content-type":"application/json"},
    body:JSON.stringify({email,lang:lang(),market:market()==="de"?"de":"lt",kind:"offers",source,website:""})});
  if(!r.ok)throw new Error("HTTP "+r.status);
  save("ok");
}
window.BBak={join,joined,FB,open:()=>!!(box&&!box.hidden)};

const CSS=`
#bbAk{position:fixed;z-index:69;left:var(--gut,16px);bottom:calc(var(--gut,16px) + env(safe-area-inset-bottom));box-sizing:border-box;width:min(400px,calc(100vw - 2 * var(--gut,16px)));
  max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;
  padding:18px 18px 14px;border:1px solid var(--line-2,#CDD2CD);border-radius:var(--r,4px);background:var(--surface,#fff);color:var(--ink,#162A26);
  box-shadow:0 18px 44px -18px rgba(0,0,0,.42);font:400 14px/1.45 var(--fb,"Segoe UI",system-ui,sans-serif);animation:bbak-in 220ms var(--ease,ease)}
#bbAk *{box-sizing:border-box}
#bbAk[hidden],#bbAk [hidden]{display:none!important}
#bbAk .ak-h{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
#bbAk h2{margin:0;font:700 21px/1.2 var(--fh,var(--fb,"Segoe UI",system-ui,sans-serif));letter-spacing:0;color:inherit}
#bbAk .ak-x{flex:none;display:inline-grid;place-items:center;width:36px;height:36px;margin:-10px -10px -6px 0;border:0;border-radius:3px;background:none;color:var(--ink-2,#46534F);font:400 24px/1 var(--fb,system-ui,sans-serif);cursor:pointer}
#bbAk .ak-x:hover{color:var(--ink,#162A26);background:color-mix(in srgb,var(--ink,#162A26) 7%,transparent)}
#bbAk .ak-p{margin:4px 0 0}
#bbAk form{margin:12px 0 0}
#bbAk .ak-l{display:block;margin:0 0 4px;font-weight:600}
#bbAk .ak-i{display:block;width:100%;min-height:46px;padding:10px 12px;border:1px solid var(--ink-3,#5F6964);border-radius:3px;background:var(--surface,#fff);color:inherit;font:400 16px/1.3 var(--fb,"Segoe UI",system-ui,sans-serif)}
#bbAk .ak-c{margin:8px 0 0;color:var(--ink-3,#5F6964);font-size:12.5px;line-height:1.4}
#bbAk .ak-c a{color:inherit;text-decoration:underline;text-underline-offset:2px}
#bbAk .ak-a{display:grid;grid-template-columns:1.35fr 1fr;gap:8px;margin-top:12px}
#bbAk .btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;margin:0;padding:0 12px;border:1px solid var(--ink,#162A26);border-radius:3px;background:transparent;color:var(--ink,#162A26);font:600 15px/1.15 var(--fb,"Segoe UI",system-ui,sans-serif);white-space:normal;text-align:center;cursor:pointer;text-decoration:none}
#bbAk .ak-go{border-color:#F26A1B;background:#F26A1B;color:#14211D}
#bbAk .ak-go:hover{background:#FF7E33;border-color:#FF7E33}
#bbAk .ak-m{margin:8px 0 0;font-weight:600}
#bbAk .ak-m:empty{display:none}
#bbAk .ak-fb{display:flex;width:100%;margin-top:14px}
#bbAk .ak-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
#bbAk :focus-visible{outline:2px solid var(--focus,#162A26);outline-offset:2px}
@keyframes bbak-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#bbAk{animation:none}}
@media (max-width:759px){#bbAk{left:8px;right:8px;width:auto;bottom:calc(8px + env(safe-area-inset-bottom));padding:14px 14px 12px}}
@media (max-width:1023px){html.bbak-on .toasts{bottom:calc(var(--bbak-h,0px) + 16px)}}
@media print{#bbAk{display:none!important}}
`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let box=null,shown=false,done=false,timer=0,cfgOk=FORCE?true:null,ro=null;
function lift(){const r=document.documentElement,on=!!(box&&!box.hidden);r.classList.toggle("bbak-on",on);if(on)r.style.setProperty("--bbak-h",box.offsetHeight+"px")}
function render(){
  const t=tx(),old=box.querySelector(".ak-i"),v=old?old.value:"";
  box.setAttribute("lang",TX[lang()]?lang():"en");
  const head=h=>`<div class="ak-h"><h2 id="bbAkH">${esc(h)}</h2><button type="button" class="ak-x" data-ak="x" aria-label="${esc(t.close)}">×</button></div>`;
  box.innerHTML=done?`${head(t.okT)}<p class="ak-p" role="status">${esc(t.ok)}</p><a class="btn btn-g ak-fb" href="${FB}" target="_blank" rel="noopener">${esc(t.fb)}</a>`
  :`${head(t.h)}<p class="ak-p">${esc(t.p)}</p>
<form novalidate><label class="ak-l" for="bbAkE">${esc(t.em)}</label><input class="ak-i" id="bbAkE" type="email" name="email" autocomplete="email" inputmode="email" maxlength="160" required>
<div class="ak-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
<p class="ak-m" role="alert"></p>
<p class="ak-c">${esc(t.c)} <a href="/#info-priv" data-ak="priv">${esc(t.priv)}</a></p>
<div class="ak-a"><button type="submit" class="btn btn-p ak-go">${esc(t.go)}</button><button type="button" class="btn btn-g" data-ak="no">${esc(t.no)}</button></div></form>`;
  const i=box.querySelector(".ak-i");if(i)i.value=v;
}
function show(){
  shown=true;clearInterval(timer);
  try{sessionStorage.setItem(KEY,"1")}catch(e){}
  const st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
  box=document.createElement("section");box.id="bbAk";box.setAttribute("aria-labelledby","bbAkH");
  box.addEventListener("click",e=>{const b=e.target.closest("[data-ak]");if(!b)return;const a=b.dataset.ak;
    if(a==="priv"){if(BB&&BB.openInfo){e.preventDefault();BB.openInfo("priv",b)}return}
    close()});
  box.addEventListener("submit",submit);
  box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close()}});
  render();document.body.appendChild(box);
  if("ResizeObserver" in window){ro=new ResizeObserver(lift);ro.observe(box)}
  lift();
}
function close(){if(!done)save("no");box.hidden=true;lift()}
async function submit(e){
  e.preventDefault();
  const t=tx(),f=e.target,em=f.email.value.trim(),m=f.querySelector(".ak-m"),b=f.querySelector(".ak-go");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)||em.length>160){m.textContent=t.bad;f.email.setAttribute("aria-invalid","true");f.email.focus();return}
  if(f.website.value){done=true;render();return}
  b.disabled=true;b.textContent=t.busy;m.textContent="";
  try{await join(em,"langelis");done=true;render();const x=box.querySelector(".ak-x");try{x.focus({preventScroll:true})}catch(z){}}
  catch(x){const n=box.querySelector(".ak-m"),g=box.querySelector(".ak-go");if(n)n.textContent=tx().fail;if(g){g.disabled=false;g.textContent=tx().go}}
}
function blocked(){
  if(document.visibilityState==="hidden"||document.querySelector("dialog[open]"))return true;
  try{if(!(window.BBstats&&window.BBstats.consent()))return true}catch(e){return true}
  return["bbCk","bbOf"].some(id=>{const n=document.getElementById(id);return n&&!n.hidden});
}
function tick(){
  if(shown)return;
  if(!FORCE&&joined()){clearInterval(timer);return}/* signed up in the order form meanwhile */
  if(blocked())return;
  if(cfgOk===null){cfgOk=false;
    fetch(API+"/api/public/config").then(r=>r.ok?r.json():null).then(c=>{if(c&&c.offers_on===true){cfgOk=true;tick()}else clearInterval(timer)}).catch(()=>clearInterval(timer));
    return}
  if(cfgOk)show();
}
function start(){
  if(BB&&BB.on)BB.on("lang",()=>{if(box&&!box.hidden)render()});
  if(QS.get("akcijos-pastas")==="0")return;
  if(!FORCE){
    const s=state();if(s&&(s.st==="ok"||Date.now()-s.at<AGAIN))return;
    try{if(sessionStorage.getItem(KEY))return}catch(e){}
  }
  timer=setInterval(tick,700);tick();
}
start();
})();
