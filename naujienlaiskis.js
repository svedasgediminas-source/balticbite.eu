/* BalticBite: the weekly newsletter "Kas kimba šį savaitgalį" – the sign-up form at the top of the footer.
   - Shown only from OPEN (25 Dec 2026, Vilnius time) so that it does not compete with the KALEDOS offer; before that the
     form is not in the page at all. ?nl=preview shows it at once (for checking), ?nl=0 never.
   - Double opt-in: the admin server (POST /api/public/newsletter/subscribe) stores the address as "waiting" and sends a
     confirmation link; only confirmed addresses get the newsletter. Every newsletter has a one-click unsubscribe link.
   - The answer is always the same "check your mailbox" (whether the address is new, waiting or already confirmed), so the
     form does not reveal who is subscribed. No discount for subscribing.
   - Sent: e-mail, language of the page, market (lt/de), consent text version. Nothing else (no name, no tracking). */
(function(){
"use strict";
const OPEN="2026-12-25T00:00:00+02:00";
const QS=new URLSearchParams(location.search);
const BB=window.BB||null;
if(QS.get("nl")==="0"||(QS.get("nl")!=="preview"&&Date.now()<Date.parse(OPEN)))return;
const API=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?"http://localhost:3100":"https://admin.balticbite.eu";
const CONSENT="2026-12";

const TX={
  lt:{lab:"Naujienlaiškis",h:"Kas kimba šį savaitgalį",
      p:"Kartą per savaitę, penktadienį: savaitgalio kibimo prognozė Klaipėdai, Vilniui ir Kaunui ir tam metui tinkančios prekės. Atsisakyti galima vienu paspaudimu kiekviename laiške.",
      em:"El. paštas",go:"Prenumeruoti",
      acc:["Sutinku, kad BalticBite (MB „Baltgate“) siųstų man savaitinį naujienlaiškį el. paštu. Sutikimą galiu bet kada atšaukti. Daugiau – ","privatumo politikoje","."],
      bad:"Įrašyk teisingą el. pašto adresą.",noAcc:"Pažymėk sutikimą gauti naujienlaiškį.",
      ok:"Beveik baigta! Išsiuntėme laišką su patvirtinimo nuoroda – paspausk ją, ir naujienlaiškis pradės ateiti. Jei laiško nėra, patikrink „Reklamos“ ar „Šlamšto“ aplanką.",
      fail:"Nepavyko užregistruoti. Pabandyk vėliau arba parašyk mums: balticbite.eu@gmail.com.",busy:"Siunčiama…"},
  en:{lab:"Newsletter",h:"What's biting this weekend",
      p:"Once a week, on Friday: the weekend bite forecast for Klaipėda, Vilnius and Kaunas and the gear that suits the season. Unsubscribe with one click in any e-mail.",
      em:"E-mail",go:"Subscribe",
      acc:["I agree that BalticBite (MB „Baltgate“) may send me its weekly newsletter by e-mail. I can withdraw my consent at any time. More in the ","privacy policy","."],
      bad:"Please enter a valid e-mail address.",noAcc:"Please tick the box to agree to receive the newsletter.",
      ok:"Almost done! We have sent you an e-mail with a confirmation link – click it and the newsletter will start coming. If you cannot find it, check your spam or promotions folder.",
      fail:"Could not sign you up. Please try later or write to balticbite.eu@gmail.com.",busy:"Sending…"},
  ru:{lab:"Рассылка",h:"Что клюёт в эти выходные",
      p:"Раз в неделю, в пятницу: прогноз клёва на выходные для Клайпеды, Вильнюса и Каунаса и подходящие по сезону товары. Отписаться можно одним нажатием в любом письме.",
      em:"Эл. почта",go:"Подписаться",
      acc:["Я согласен(-на), чтобы BalticBite (MB „Baltgate“) присылал мне еженедельную рассылку по эл. почте. Согласие можно отозвать в любое время. Подробнее – в ","политике конфиденциальности","."],
      bad:"Введите правильный адрес эл. почты.",noAcc:"Отметьте согласие на получение рассылки.",
      ok:"Почти готово! Мы отправили письмо со ссылкой для подтверждения – нажмите на неё, и рассылка начнёт приходить. Если письма нет, проверьте папки «Спам» и «Промоакции».",
      fail:"Не удалось подписаться. Попробуйте позже или напишите нам: balticbite.eu@gmail.com.",busy:"Отправка…"},
  pl:{lab:"Newsletter",h:"Co bierze w ten weekend",
      p:"Raz w tygodniu, w piątek: prognoza brań na weekend dla Kłajpedy, Wilna i Kowna oraz sprzęt pasujący do pory roku. Rezygnacja jednym kliknięciem w każdym e-mailu.",
      em:"E-mail",go:"Zapisz się",
      acc:["Zgadzam się, aby BalticBite (MB „Baltgate“) wysyłał mi cotygodniowy newsletter e-mailem. Zgodę mogę wycofać w każdej chwili. Więcej w ","polityce prywatności","."],
      bad:"Wpisz poprawny adres e-mail.",noAcc:"Zaznacz zgodę na otrzymywanie newslettera.",
      ok:"Prawie gotowe! Wysłaliśmy e-mail z linkiem potwierdzającym – kliknij go, a newsletter zacznie przychodzić. Jeśli go nie widzisz, sprawdź folder spam lub oferty.",
      fail:"Nie udało się zapisać. Spróbuj później lub napisz do nas: balticbite.eu@gmail.com.",busy:"Wysyłanie…"},
  de:{lab:"Newsletter",h:"Was beißt am Wochenende",
      p:"Einmal pro Woche, freitags: die Beißprognose fürs Wochenende für Klaipėda, Vilnius und Kaunas und passendes Zubehör zur Saison. Abmelden mit einem Klick in jeder E-Mail.",
      em:"E-Mail",go:"Abonnieren",
      acc:["Ich bin einverstanden, dass BalticBite (MB „Baltgate“) mir den wöchentlichen Newsletter per E-Mail schickt. Die Einwilligung kann ich jederzeit widerrufen. Mehr in der ","Datenschutzerklärung","."],
      bad:"Bitte gib eine gültige E-Mail-Adresse ein.",noAcc:"Bitte bestätige die Einwilligung zum Newsletter.",
      ok:"Fast geschafft! Wir haben dir eine E-Mail mit einem Bestätigungslink geschickt – klick darauf, dann kommt der Newsletter. Falls du sie nicht findest, schau im Spam- oder Werbung-Ordner nach.",
      fail:"Die Anmeldung hat nicht geklappt. Bitte versuche es später oder schreib uns: balticbite.eu@gmail.com.",busy:"Wird gesendet…"}
};
const lang=()=>{try{if(BB&&BB.lang)return BB.lang()}catch(e){}return(document.documentElement.lang||"lt").slice(0,2)};
const market=()=>{try{if(BB&&BB.market)return BB.market()}catch(e){}return"lt"};
const tx=()=>TX[lang()]||TX.en;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const css=`
.nl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px 48px;align-items:start;padding:48px 0 44px;border-bottom:1px solid var(--foot-line)}
.nl .nl-lab{display:block;font:600 12px/1.2 var(--fb);letter-spacing:.005em;color:var(--foot-ink-2);margin-bottom:10px}
.nl h2.nl-h{font:600 clamp(22px,2.4vw,28px)/1.15 var(--fh);letter-spacing:-.01em;color:var(--foot-ink);margin:0 0 10px}
.nl .nl-p{font-size:15px;line-height:1.5;color:var(--foot-ink-2);max-width:520px}
.nl-row{display:flex;gap:10px}
.nl-row input{flex:1 1 auto;min-width:0;min-height:46px;padding:10px 12px;border:1px solid var(--foot-ink-2);border-radius:3px;background:transparent;color:var(--foot-ink);font:400 16px/1.3 var(--fb)}
.nl-row input::placeholder{color:var(--foot-ink-2)}
.nl-row input:focus{outline:0;border-color:var(--foot-ink);box-shadow:0 0 0 1px var(--foot-ink)}
.nl-row .btn{flex:none}
.nl-acc{display:flex;gap:12px;align-items:flex-start;margin-top:14px;font-size:14px;line-height:1.45;color:var(--foot-ink-2);cursor:pointer}
.nl-acc input{width:20px;height:20px;accent-color:var(--accent);flex:none;margin:0}
.nl-acc .lnk{color:var(--foot-ink);text-decoration-color:var(--foot-ink-2)}
.nl-msg{margin-top:12px;font-size:14.5px;line-height:1.45;color:var(--foot-ink)}
.nl-msg:empty{display:none}
.nl-msg.err{font-weight:600}
.nl-hp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}
.nl [hidden]{display:none!important}
/* phone: e-mail, consent, then the button (the box is ticked before pressing, not after an error) */
@media (max-width:759px){.nl{grid-template-columns:1fr;padding:36px 0 32px}
  .nl-f{display:flex;flex-direction:column}.nl-row{display:contents}
  .nl-row input{order:1}.nl-acc{order:2}.nl-row .btn{order:3;width:100%;margin-top:16px}.nl-msg{order:4}.nl-hp{order:5}}
`;

let root=null,form=null,done=false;
function render(){
  const t=tx();
  root.innerHTML=`<div><span class="nl-lab">${esc(t.lab)}</span><h2 class="nl-h" id="nlT">${esc(t.h)}</h2><p class="nl-p">${esc(t.p)}</p></div>
<form class="nl-f" novalidate aria-labelledby="nlT">
  <div class="nl-row"><label class="sr" for="nlEm">${esc(t.em)}</label><input id="nlEm" type="email" name="email" autocomplete="email" inputmode="email" maxlength="160" placeholder="${esc(t.em)}" required>
  <button type="submit" class="btn btn-p">${esc(t.go)}</button></div>
  <label class="nl-acc"><input type="checkbox" name="accept" required><span>${esc(t.acc[0])}<button type="button" class="lnk" data-info="priv" aria-haspopup="dialog">${esc(t.acc[1])}</button>${esc(t.acc[2])}</span></label>
  <div class="nl-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
  <p class="nl-msg" role="status" aria-live="polite"></p>
</form>`;
  form=root.querySelector("form");
  if(done)showDone();
}
function msg(s,err){const m=form.querySelector(".nl-msg");m.textContent=s||"";m.classList.toggle("err",!!err)}
function showDone(){form.querySelector(".nl-row").hidden=true;form.querySelector(".nl-acc").hidden=true;msg(tx().ok)}
async function submit(e){
  e.preventDefault();
  const t=tx(),f=form,em=f.email.value.trim(),btn=f.querySelector("button[type=submit]");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)||em.length>160){msg(t.bad,true);f.email.focus();return}
  if(!f.accept.checked){msg(t.noAcc,true);f.accept.focus();return}
  btn.disabled=true;msg(t.busy);
  try{
    const r=await fetch(API+"/api/public/newsletter/subscribe",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({email:em,lang:lang(),market:market(),consent:CONSENT,website:f.website.value})});
    if(!r.ok)throw new Error(r.status);
    done=true;showDone();
  }catch(err){msg(t.fail,true)}
  finally{btn.disabled=false}
}
function mount(){
  const w=document.querySelector("footer.foot .wrap");if(!w||root)return;
  const st=document.createElement("style");st.textContent=css;document.head.append(st);
  root=document.createElement("section");root.className="nl";root.id="naujienlaiskis";root.setAttribute("aria-labelledby","nlT");
  w.prepend(root);render();
  root.addEventListener("submit",submit);
  if(BB&&BB.on)BB.on("lang",()=>{const v=form&&!done?form.email.value:"",c=form&&form.accept.checked;render();if(!done){form.email.value=v;form.accept.checked=!!c}});
  if(location.hash==="#naujienlaiskis")root.scrollIntoView();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
