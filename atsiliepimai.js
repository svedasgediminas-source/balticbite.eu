/* BalticBite: real buyer reviews (admin server: server/reviews.js).
   - ?ivertinti=<token> (link in the "rate your purchase" e-mail, sent only after the owner approves it in the admin app):
     a dialog with the ordered products, 1–5 stars and an optional text; &atsisakyti=1 – stop such e-mails.
     The token is removed from the address bar at once (before stats.js / Meta Pixel can see the URL).
   - Product dialog (BB.on("pd")): average stars + count and the list of APPROVED reviews, each marked "Verified purchase"; product cards: small stars.
   - For ANY rating the buyer gets a one-time 5 % code (shown in the thank-you view and when the link is opened again); disclosed in the list note.
     Nothing is shown for a product without an approved review. No sample or invented reviews, ever.
   - The summary {key:[avg, n]} is loaded once (sessionStorage cache, 10 min); a product's list once per page view.
     If the API cannot be reached, nothing is shown and nothing breaks.
   API: GET /api/public/reviews/summary, GET /api/public/reviews?k=, GET /api/public/reviews/request?t=,
        POST /api/public/reviews {t, items:[{k, rating, text}]}, POST /api/public/reviews/optout {t}. */
(function(){
"use strict";
const BB=window.BB;if(!BB||!BB.on)return;
const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
let devApi="";if(LOCAL){try{devApi=localStorage.getItem("bb_api_dev")||""}catch(e){}}/* local testing only: another admin port */
const API=LOCAL?(/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(devApi)?devApi:"http://localhost:3100"):"https://admin.balticbite.eu";

/* ---------- the e-mail link: read and hide the token at once ---------- */
const QS=new URLSearchParams(location.search);
const TOKEN=/^[\w-]{20,64}$/.test(QS.get("ivertinti")||"")?QS.get("ivertinti"):"";
const OPTOUT=QS.get("atsisakyti")==="1";
if(QS.has("ivertinti")){QS.delete("ivertinti");QS.delete("atsisakyti");try{history.replaceState(history.state,"",location.pathname+(QS.toString()?"?"+QS:"")+location.hash)}catch(e){}}

const TX={
  lt:{lab:"BalticBite",errL:"Nepavyko įkelti. Patikrink ryšį ir bandyk dar kartą.",h:"Įvertink pirkinį",intro:"Kaip tau patiko prekės? Pažymėk 1–5 žvaigždutes. Keli žodžiai – nebūtini, bet labai padeda kitiems žvejams.",
    stars:["Labai blogai","Blogai","Vidutiniškai","Gerai","Puikiai"],of:"{n} iš 5",txt:"Atsiliepimas (nebūtina)",ph:"Kuo prekė patiko ar nepatiko? Kaip ją naudojai?",left:"Liko simbolių: {n}",
    done:"Jau įvertinta – ačiū!",as:"Atsiliepimas bus rodomas su vardu „{n}“.",pub:"Paskelbsime jį prie prekės, kai patikrinsime (vien žvaigždutės matomos iš karto). Skelbiame ir teigiamus, ir neigiamus atsiliepimus; jei tekste yra asmens duomenų, įžeidimų ar reklamos, paskelbsime tik žvaigždutes.",
    priv:"Privatumo politika",send:"Siųsti įvertinimą",sending:"Siunčiama…",need:"Pažymėk bent vienos prekės žvaigždutes.",
    thanks:"Ačiū! Atsiliepimą gavome.",rest:"Įvertinti kitas prekes",thanksP:"Patikrinę jį paskelbsime prie prekės. Sėkmingos žūklės!",close:"Uždaryti",ok:"Gerai",
    err:"Nepavyko išsiųsti. Patikrink ryšį ir bandyk dar kartą.",bad:"Ši nuoroda negalioja arba jos laikas baigėsi.",load:"Kraunama…",allDone:"Visas šio užsakymo prekes jau įvertinai – ačiū!",
    outH:"Atsisakyti prašymų įvertinti",outP:"Daugiau nebesiųsime laiškų su prašymu įvertinti pirktas prekes šiuo el. pašto adresu. Kiti laiškai apie užsakymus (patvirtinimai, siuntos) bus siunčiami kaip įprasta.",outB:"Atsisakyti",outOk:"Atsisakyta. Prašymų įvertinti daugiau nesiųsime.",outRate:"Vis tiek noriu įvertinti",
    rvH:"Pirkėjų atsiliepimai",rvW:["atsiliepimas","atsiliepimai","atsiliepimų"],avg:"Vidutinis įvertinimas {a} iš 5",more:"Rodyti daugiau",
    note:"Atsiliepimus palieka tik pirkėjai: nuorodą įvertinti jie gauna el. paštu po užsakymo. Skelbiame visus atsiliepimus – ir teigiamus, ir neigiamus. Už bet kokį įvertinimą pirkėjas gauna −5 % nuolaidos kodą kitam pirkiniui.",ver:"Patvirtintas pirkimas",cIn:"Už bet kokį įvertinimą – ir teigiamą, ir neigiamą – iškart gausi −5 % nuolaidos kodą kitam pirkiniui.",cH:"Tavo −5 % kodas kitam pirkiniui",cP:"Galioja iki {d}, vieną kartą. Įvesk jį krepšelyje, laukelyje „Nuolaidos kodas“.",copy:"Kopijuoti",copied:"Nukopijuota"},
  en:{lab:"BalticBite",errL:"Could not load. Check your connection and try again.",h:"Rate your purchase",intro:"How did you like the products? Choose 1–5 stars. A few words are optional but really help other anglers.",
    stars:["Very bad","Bad","OK","Good","Excellent"],of:"{n} of 5",txt:"Review (optional)",ph:"What did you like or dislike? How did you use it?",left:"Characters left: {n}",
    done:"Already rated – thank you!",as:"Your review will be shown with the name “{n}”.",pub:"We will publish it next to the product after checking it (stars alone are shown at once). We publish positive and negative reviews alike; if the text contains personal data, insults or advertising, we publish only the stars.",
    priv:"Privacy policy",send:"Send rating",sending:"Sending…",need:"Choose the stars for at least one product.",
    thanks:"Thank you! We have received your review.",rest:"Rate the other products",thanksP:"We will publish it next to the product after checking it. Tight lines!",close:"Close",ok:"OK",
    err:"Could not send. Check your connection and try again.",bad:"This link is not valid or has expired.",load:"Loading…",allDone:"You have already rated all products of this order – thank you!",
    outH:"Stop requests to rate products",outP:"We will no longer send e-mails asking you to rate purchased products to this e-mail address. Other e-mails about your orders (confirmations, shipping) are sent as usual.",outB:"Unsubscribe",outOk:"Done. We will not send you requests to rate products any more.",outRate:"I still want to rate",
    rvH:"Customer reviews",rvW:["review","reviews","reviews"],avg:"Average rating {a} of 5",more:"Show more",
    note:"Only buyers can leave a review: they receive the link by e-mail after their order. We publish all reviews – positive and negative. For any rating, the buyer gets a 5% discount code for the next purchase.",ver:"Verified purchase",cIn:"For any rating – positive or negative – you instantly get a 5% discount code for your next purchase.",cH:"Your 5% code for the next purchase",cP:"Valid until {d}, once. Enter it in the cart, in the “Discount code” field.",copy:"Copy",copied:"Copied"},
  ru:{lab:"BalticBite",errL:"Не удалось загрузить. Проверьте соединение и попробуйте ещё раз.",h:"Оцените покупку",intro:"Как вам товары? Выберите от 1 до 5 звёзд. Несколько слов – по желанию, но они очень помогают другим рыболовам.",
    stars:["Очень плохо","Плохо","Средне","Хорошо","Отлично"],of:"{n} из 5",txt:"Отзыв (необязательно)",ph:"Что понравилось или не понравилось? Как вы использовали товар?",left:"Осталось символов: {n}",
    done:"Уже оценено – спасибо!",as:"Отзыв будет показан с именем «{n}».",pub:"Мы опубликуем его у товара после проверки (одни звёзды видны сразу). Публикуем как положительные, так и отрицательные отзывы; если в тексте есть персональные данные, оскорбления или реклама, опубликуем только звёзды.",
    priv:"Политика конфиденциальности",send:"Отправить оценку",sending:"Отправка…",need:"Выберите звёзды хотя бы для одного товара.",
    thanks:"Спасибо! Отзыв получен.",rest:"Оценить другие товары",thanksP:"После проверки мы опубликуем его у товара. Ни хвоста, ни чешуи!",close:"Закрыть",ok:"Хорошо",
    err:"Не удалось отправить. Проверьте соединение и попробуйте ещё раз.",bad:"Эта ссылка недействительна или срок её действия истёк.",load:"Загрузка…",allDone:"Вы уже оценили все товары этого заказа – спасибо!",
    outH:"Отказаться от просьб оценить товары",outP:"Мы больше не будем отправлять на этот адрес письма с просьбой оценить купленные товары. Другие письма о заказах (подтверждения, отправка) приходят как обычно.",outB:"Отказаться",outOk:"Готово. Больше не будем просить оценить товары.",outRate:"Всё же хочу оценить",
    rvH:"Отзывы покупателей",rvW:["отзыв","отзыва","отзывов"],avg:"Средняя оценка {a} из 5",more:"Показать ещё",
    note:"Отзывы оставляют только покупатели: ссылку для оценки они получают по e-mail после заказа. Мы публикуем все отзывы – и положительные, и отрицательные. За любую оценку покупатель получает код скидки −5 % на следующую покупку.",ver:"Подтверждённая покупка",cIn:"За любую оценку – и положительную, и отрицательную – вы сразу получите код скидки −5 % на следующую покупку.",cH:"Ваш код −5 % на следующую покупку",cP:"Действует до {d}, один раз. Введите его в корзине, в поле «Код скидки».",copy:"Копировать",copied:"Скопировано"},
  pl:{lab:"BalticBite",errL:"Nie udało się załadować. Sprawdź połączenie i spróbuj ponownie.",h:"Oceń zakup",intro:"Jak podobały Ci się produkty? Wybierz od 1 do 5 gwiazdek. Kilka słów jest opcjonalne, ale bardzo pomaga innym wędkarzom.",
    stars:["Bardzo źle","Źle","Średnio","Dobrze","Doskonale"],of:"{n} z 5",txt:"Opinia (opcjonalnie)",ph:"Co Ci się podobało lub nie? Jak używałeś produktu?",left:"Pozostało znaków: {n}",
    done:"Już ocenione – dziękujemy!",as:"Opinia będzie widoczna z podpisem „{n}”.",pub:"Opublikujemy ją przy produkcie po sprawdzeniu (same gwiazdki są widoczne od razu). Publikujemy zarówno pozytywne, jak i negatywne opinie; jeśli tekst zawiera dane osobowe, obelgi lub reklamę, opublikujemy tylko gwiazdki.",
    priv:"Polityka prywatności",send:"Wyślij ocenę",sending:"Wysyłanie…",need:"Wybierz gwiazdki dla co najmniej jednego produktu.",
    thanks:"Dziękujemy! Otrzymaliśmy Twoją opinię.",rest:"Oceń pozostałe produkty",thanksP:"Po sprawdzeniu opublikujemy ją przy produkcie. Połamania kija!",close:"Zamknij",ok:"OK",
    err:"Nie udało się wysłać. Sprawdź połączenie i spróbuj ponownie.",bad:"Ten link jest nieprawidłowy lub wygasł.",load:"Ładowanie…",allDone:"Oceniłeś już wszystkie produkty z tego zamówienia – dziękujemy!",
    outH:"Rezygnacja z próśb o ocenę",outP:"Nie będziemy już wysyłać na ten adres e-mail próśb o ocenę kupionych produktów. Inne wiadomości o zamówieniach (potwierdzenia, wysyłka) będą wysyłane jak zwykle.",outB:"Zrezygnuj",outOk:"Gotowe. Nie będziemy już prosić o ocenę produktów.",outRate:"Mimo to chcę ocenić",
    rvH:"Opinie klientów",rvW:["opinia","opinie","opinii"],avg:"Średnia ocena {a} z 5",more:"Pokaż więcej",
    note:"Opinie mogą wystawiać tylko kupujący: link do oceny otrzymują e-mailem po zamówieniu. Publikujemy wszystkie opinie – pozytywne i negatywne. Za każdą ocenę kupujący otrzymuje kod rabatowy −5% na kolejne zakupy.",ver:"Potwierdzony zakup",cIn:"Za każdą ocenę – pozytywną czy negatywną – od razu otrzymasz kod rabatowy −5% na kolejne zakupy.",cH:"Twój kod −5% na kolejne zakupy",cP:"Ważny do {d}, jednorazowo. Wpisz go w koszyku, w polu „Kod rabatowy”.",copy:"Kopiuj",copied:"Skopiowano"},
  de:{lab:"BalticBite",errL:"Laden fehlgeschlagen. Prüfe die Verbindung und versuche es erneut.",h:"Bewerte deinen Einkauf",intro:"Wie gefallen dir die Artikel? Wähle 1–5 Sterne. Ein paar Worte sind freiwillig, helfen anderen Anglern aber sehr.",
    stars:["Sehr schlecht","Schlecht","Mittel","Gut","Ausgezeichnet"],of:"{n} von 5",txt:"Bewertung (freiwillig)",ph:"Was hat dir gefallen oder nicht? Wie hast du den Artikel benutzt?",left:"Verbleibende Zeichen: {n}",
    done:"Bereits bewertet – danke!",as:"Die Bewertung wird mit dem Namen „{n}“ angezeigt.",pub:"Wir veröffentlichen sie nach einer Prüfung beim Artikel (reine Sternebewertungen sofort). Wir veröffentlichen positive wie negative Bewertungen; enthält der Text personenbezogene Daten, Beleidigungen oder Werbung, veröffentlichen wir nur die Sterne.",
    priv:"Datenschutzerklärung",send:"Bewertung senden",sending:"Wird gesendet…",need:"Wähle die Sterne für mindestens einen Artikel.",
    thanks:"Danke! Deine Bewertung ist eingegangen.",rest:"Weitere Artikel bewerten",thanksP:"Nach der Prüfung veröffentlichen wir sie beim Artikel. Petri Heil!",close:"Schließen",ok:"OK",
    err:"Senden fehlgeschlagen. Prüfe die Verbindung und versuche es erneut.",bad:"Dieser Link ist ungültig oder abgelaufen.",load:"Wird geladen…",allDone:"Du hast bereits alle Artikel dieser Bestellung bewertet – danke!",
    outH:"Keine Bewertungsanfragen mehr",outP:"Wir senden an diese E-Mail-Adresse keine Bitten mehr, gekaufte Artikel zu bewerten. Andere E-Mails zu Bestellungen (Bestätigungen, Versand) erhältst du wie gewohnt.",outB:"Abmelden",outOk:"Erledigt. Wir bitten dich nicht mehr um Bewertungen.",outRate:"Ich möchte trotzdem bewerten",
    rvH:"Kundenbewertungen",rvW:["Bewertung","Bewertungen","Bewertungen"],avg:"Durchschnittliche Bewertung {a} von 5",more:"Mehr anzeigen",
    note:"Bewerten können nur Käufer: Den Link erhalten sie nach der Bestellung per E-Mail. Wir veröffentlichen alle Bewertungen – positive wie negative. Für jede Bewertung erhält der Käufer einen Rabattcode über 5 % für den nächsten Einkauf.",ver:"Verifizierter Kauf",cIn:"Für jede Bewertung – ob positiv oder negativ – erhältst du sofort einen Rabattcode über 5 % für deinen nächsten Einkauf.",cH:"Dein 5-%-Code für den nächsten Einkauf",cP:"Gültig bis {d}, einmalig. Gib ihn im Warenkorb im Feld „Rabattcode“ ein.",copy:"Kopieren",copied:"Kopiert"}
};
const LOC={lt:"lt-LT",de:"de-DE",en:"en-GB",ru:"ru-RU",pl:"pl-PL"};
const lang=()=>{try{return BB.lang()}catch(e){return "lt"}};
const tx=()=>TX[lang()]||TX.en;
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(s,o)=>String(s).replace(/\{(\w+)\}/g,(m,k)=>o[k]!=null?o[k]:m);
const num=a=>{try{return Number(a).toLocaleString(LOC[lang()]||"lt-LT",{minimumFractionDigits:1,maximumFractionDigits:1})}catch(e){return String(a)}};
const plural=(n,w)=>{try{return BB.plural(n,w)}catch(e){return n===1?w[0]:w[1]}};
const date=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||""))return "";try{return new Date(d+"T12:00:00Z").toLocaleDateString(LOC[lang()]||"lt-LT",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"})}catch(e){return d}};
async function getJSON(url,opt){
  const ac="AbortController" in window?new AbortController():null,tm=ac?setTimeout(()=>ac.abort(),9000):0;
  try{const r=await fetch(API+url,Object.assign({credentials:"omit",signal:ac?ac.signal:undefined},opt||{}));let d=null;try{d=await r.json()}catch(e){}return{ok:r.ok,status:r.status,d:d||{}}}
  catch(e){return{ok:false,status:0,d:{}}}finally{clearTimeout(tm)}
}

/* ---------- styles (site variables and classes; star = SVG mask, partial fill for the average) ---------- */
const STAR="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.2l2.95 6.26 6.85.82-5.05 4.72 1.32 6.78L12 17.4l-6.07 3.38 1.32-6.78L2.2 9.28l6.85-.82z"/></svg>');
const CSS=`
.rv-st{--s:15px;display:inline-block;flex:none;width:calc(var(--s) * 5);height:var(--s);vertical-align:-2px;background:linear-gradient(90deg,var(--accent,#F26A1B) var(--p,0%),var(--line-2,#CDD2CD) var(--p,0%));
  -webkit-mask:url("${STAR}") 0 0/var(--s) var(--s) repeat-x;mask:url("${STAR}") 0 0/var(--s) var(--s) repeat-x}
@media (forced-colors:active){.rv-st{background:CanvasText}}
.rv-mini{display:flex;align-items:center;gap:6px;margin:6px 0 0;font:500 13px/1.2 var(--fb);color:var(--ink-3)}
.rv-mini .rv-st{--s:13px}
.rv-pdsum{display:inline-flex;align-items:center;gap:8px;margin:12px 0 0;padding:4px 0;border:0;background:none;color:var(--ink-2);font:500 14.5px/1.2 var(--fb);cursor:pointer;text-align:left}
.rv-pdsum b{color:var(--ink);font-weight:600}
.rv-pdsum span:last-child{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--line-2)}
.rv-pdsum:hover span:last-child{text-decoration-color:currentColor}
.pd-rv{margin-top:28px;padding-top:18px;border-top:1px solid var(--line)}
.pd-rv h3{font:600 22px/1.1 var(--fh);letter-spacing:.01em}
.pd-rv .rv-avg{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:10px 0 4px;color:var(--ink-2);font-size:15px}
.pd-rv .rv-avg .rv-st{--s:19px}
.pd-rv .rv-avg b{color:var(--ink);font:600 20px/1 var(--fb)}
.rv-list{list-style:none;margin:8px 0 0;padding:0}
.rv-list li{padding:14px 0;border-top:1px solid var(--line)}
.rv-list li:first-child{border-top:0}
.rv-who{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:14px;color:var(--ink-3)}
.rv-who b{color:var(--ink);font-weight:600}
.rv-list p{margin:6px 0 0;font-size:15.5px;line-height:1.5;color:var(--ink-2);white-space:pre-line;overflow-wrap:anywhere}
.rv-more{margin-top:8px}
.rv-note{margin-top:12px;font-size:13px;line-height:1.45;color:var(--ink-3)}
.rv-ver{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:600;color:var(--ink-2)}
.rv-ver svg{width:13px;height:13px;flex:none;color:#2E9D5F}
#rvDlg .rv-code{margin-top:16px;padding:14px 16px;border:1px dashed var(--line-2);border-radius:3px;background:var(--surface)}
#rvDlg .rv-code h3{font:600 16px/1.3 var(--fb)}
#rvDlg .rv-code .cd{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:8px}
#rvDlg .rv-code code{font:600 20px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.06em;color:var(--ink)}
#rvDlg .rv-code p{margin-top:8px;font-size:14px;line-height:1.45;color:var(--ink-2)}
#rvDlg .rv-intro{margin-top:10px;font-size:15.5px;line-height:1.5;color:var(--ink-2)}
#rvDlg fieldset{margin:18px 0 0;padding:16px 0 0;border:0;border-top:1px solid var(--line);min-width:0}
#rvDlg legend{float:left;width:100%;padding:0;font:600 16.5px/1.3 var(--fb);color:var(--ink)}
#rvDlg legend small{display:block;margin-top:2px;font:400 13.5px/1.35 var(--fb);color:var(--ink-3)}
#rvDlg .rv-pick{clear:both;display:flex;align-items:center;flex-wrap:wrap;gap:2px 12px;padding-top:8px}
#rvDlg .rv-stars{display:flex;gap:2px}
#rvDlg .rv-stars label{position:relative;display:grid;place-items:center;width:44px;height:44px;cursor:pointer;border-radius:3px}
#rvDlg .rv-stars input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
#rvDlg .rv-stars i{display:block;width:32px;height:32px;background:var(--line-2);-webkit-mask:url("${STAR}") center/contain no-repeat;mask:url("${STAR}") center/contain no-repeat;transition:background-color 120ms}
#rvDlg .rv-stars label.on i{background:var(--accent)}
#rvDlg .rv-stars label:has(input:focus-visible){outline:2px solid var(--focus,var(--ink));outline-offset:1px}
#rvDlg .rv-word{font-size:14.5px;color:var(--ink-2);min-height:1.2em}
#rvDlg .rv-f{display:block;margin-top:10px}
#rvDlg .rv-f>span{display:block;font-size:14px;color:var(--ink-2);margin-bottom:5px}
#rvDlg textarea{display:block;width:100%;min-height:84px;padding:10px 12px;border:1px solid var(--field);border-radius:3px;background:var(--surface);color:var(--ink);font:400 16px/1.4 var(--fb);resize:vertical}
#rvDlg textarea:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#rvDlg .rv-left{display:block;margin-top:4px;font-size:12.5px;color:var(--ink-3);text-align:right}
#rvDlg .rv-done{clear:both;padding-top:6px;font-size:14.5px;color:var(--ink-2)}
#rvDlg .rv-foot{margin-top:20px;padding-top:16px;border-top:1px solid var(--line)}
#rvDlg .rv-foot p{font-size:14px;line-height:1.45;color:var(--ink-3)}
#rvDlg .rv-foot p+p{margin-top:6px}
#rvDlg .rv-foot .lnk{color:var(--ink-2)}
#rvDlg .rv-act{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
#rvDlg .rv-act .btn{cursor:pointer}
#rvDlg .rv-msg{margin-top:12px;font-size:14.5px;font-weight:600;color:var(--accent-tx)}
#rvDlg .rv-msg:empty{display:none}
#rvDlg .rv-ok{margin-top:14px;font-size:15.5px;line-height:1.5;color:var(--ink-2)}
@media (max-width:759px){#rvDlg .rv-act .btn{flex:1 1 100%}#rvDlg .rv-stars label{width:48px;height:48px}#rvDlg .rv-stars i{width:34px;height:34px}}
@media print{.rv-mini,.rv-pdsum{display:none!important}}
`;
let cssOn=false;
function css(){if(cssOn)return;cssOn=true;const st=document.createElement("style");st.id="bbRvCss";st.textContent=CSS;document.head.appendChild(st)}
const starsHTML=(a,lbl)=>`<span class="rv-st" style="--p:${Math.max(0,Math.min(100,a/5*100)).toFixed(1)}%"${lbl?` role="img" aria-label="${esc(lbl)}"`:` aria-hidden="true"`}></span>`;

/* ---------- summary (once per session, 10 min) ---------- */
const SK="bb_rv",TTL=6e5;
let SUM=null;
function keyOf(i){const p=BB.P&&BB.P[i];return p&&p.k?String(p.k):""}
async function loadSum(){
  try{const o=JSON.parse(sessionStorage.getItem(SK)||"null");if(o&&o.d&&typeof o.d==="object"&&Date.now()-o.at<TTL){SUM=o.d;return}}catch(e){}
  const r=await getJSON("/api/public/reviews/summary");
  const d={};
  if(r.ok&&r.d&&typeof r.d==="object")Object.keys(r.d).forEach(k=>{const v=r.d[k];if(Array.isArray(v)&&+v[1]>0&&+v[0]>=1&&+v[0]<=5)d[k]=[+v[0],Math.floor(+v[1])]});
  SUM=d;
  if(r.ok){try{sessionStorage.setItem(SK,JSON.stringify({at:Date.now(),d}))}catch(e){}}
}
const sumOf=k=>SUM&&k&&SUM[k]||null;
function miniLabel(s){const t=tx();return fmt(t.avg,{a:num(s[0])})+", "+s[1]+" "+plural(s[1],t.rvW)}

/* ---------- product cards ---------- */
function paintCards(){
  if(!SUM||!Object.keys(SUM).length)return;
  css();
  document.querySelectorAll(".card[data-i]").forEach(c=>{
    const s=sumOf(keyOf(+c.dataset.i)),old=c.querySelector(".rv-mini");
    if(!s){if(old)old.remove();return}
    const h=`${starsHTML(s[0])}<span aria-hidden="true">${esc(num(s[0]))} (${s[1]})</span><span class="sr">${esc(miniLabel(s))}</span>`;
    if(old){if(old.dataset.h!==h){old.innerHTML=h;old.dataset.h=h}return}
    const nm=c.querySelector(".cname");if(!nm)return;
    const p=document.createElement("p");p.className="rv-mini";p.innerHTML=h;p.dataset.h=h;nm.after(p);
  });
}

/* ---------- product dialog ---------- */
const LISTS=new Map();let pdI=-1,shownN=5;
async function listOf(k){
  if(LISTS.has(k))return LISTS.get(k);
  const p=getJSON("/api/public/reviews?k="+encodeURIComponent(k)).then(r=>r.ok&&Array.isArray(r.d.items)?r.d:null);
  LISTS.set(k,p);const d=await p;if(!d)LISTS.delete(k);return d;
}
function clearPD(){const a=document.getElementById("pdRvS"),b=document.getElementById("pdRv");if(a)a.remove();if(b)b.remove()}
async function renderPD(i){
  if(i==null)i=pdI;pdI=i;const k=keyOf(i),s=sumOf(k);
  if(!s){clearPD();return}
  css();const t=tx();
  /* 1. stars under the name */
  let a=document.getElementById("pdRvS");
  if(!a){const T=document.getElementById("pdT");if(!T)return;a=document.createElement("button");a.type="button";a.id="pdRvS";a.className="rv-pdsum";T.after(a)}
  a.innerHTML=`${starsHTML(s[0])}<b>${esc(num(s[0]))}</b><span>${s[1]} ${esc(plural(s[1],t.rvW))}</span>`;
  a.setAttribute("aria-label",miniLabel(s));
  /* 2. the list above the related products */
  const d=await listOf(k);
  if(pdI!==i)return;
  let sec=document.getElementById("pdRv");
  if(!d||!d.n){if(sec)sec.remove();return}
  if(!sec){const slot=document.getElementById("slot-pd");if(!slot)return;sec=document.createElement("section");sec.id="pdRv";sec.className="pd-rv";sec.setAttribute("aria-labelledby","pdRvT");slot.before(sec)}
  const items=d.items.slice(0,shownN);
  sec.innerHTML=`<h3 id="pdRvT">${esc(t.rvH)}</h3>
<p class="rv-avg">${starsHTML(d.avg)}<b>${esc(num(d.avg))}</b><span>${esc(fmt(t.of,{n:""}).trim())} · ${d.n} ${esc(plural(d.n,t.rvW))}</span><span class="sr">${esc(fmt(t.avg,{a:num(d.avg)}))}</span></p>
<ul class="rv-list">${items.map(x=>`<li><div class="rv-who">${starsHTML(x.r,fmt(t.of,{n:x.r}))}<b>${esc(x.name||"—")}</b><span>${esc(date(x.d))}</span>${x.v?`<span class="rv-ver"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M4 12.5l5 5L20 6.5"/></svg>${esc(t.ver)}</span>`:""}</div>${x.t?`<p${x.lang&&TX[x.lang]?` lang="${x.lang}"`:""}>${esc(x.t)}</p>`:""}</li>`).join("")}</ul>
${d.items.length>shownN?`<button type="button" class="btn btn-q rv-more" data-rvmore>${esc(t.more)}</button>`:""}
<p class="rv-note">${esc(t.note)}</p>`;
}
document.addEventListener("click",e=>{
  const g=e.target.closest("#pdRvS");
  if(g){const sec=document.getElementById("pdRv");if(sec){sec.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});const h=sec.querySelector("h3");if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}return}
  const m=e.target.closest("[data-rvmore]");
  if(m){const last=document.querySelectorAll("#pdRv .rv-list li").length;shownN+=10;renderPD().then(()=>{const li=document.querySelectorAll("#pdRv .rv-list li")[last];if(li){li.tabIndex=-1;li.focus({preventScroll:false})}})}
});

/* ---------- the rating dialog (?ivertinti=) ---------- */
let dlg=null,REQ=null,view="load",netErr=false;
function dialog(){
  if(dlg)return dlg;
  css();
  dlg=document.createElement("dialog");dlg.id="rvDlg";dlg.className="idlg";dlg.setAttribute("aria-labelledby","rvT");
  dlg.innerHTML=`<div class="dlg-in"><button type="button" class="x" data-close><svg class="ui" viewBox="0 0 24 24" aria-hidden="true"><use href="#u-close"/></svg></button><div class="i-scroll" id="rvBody"></div></div>`;
  document.body.appendChild(dlg);
  dlg.addEventListener("change",onChange);dlg.addEventListener("input",onInput);dlg.addEventListener("click",onClick);
  dlg.addEventListener("submit",e=>{e.preventDefault();submit()});
  return dlg;
}
const draft=new Map();/* k -> {r, t} (kept when the language changes) */
function paint(msg){
  if(!dlg)return;const t=tx(),b=dlg.querySelector("#rvBody");
  dlg.setAttribute("lang",TX[lang()]?lang():"en");
  dlg.querySelector(".x").setAttribute("aria-label",t.close);
  const head=(h)=>`<p class="lab">${esc(t.lab)}</p><h2 id="rvT">${esc(h)}</h2>`;
  if(view==="load"){b.innerHTML=head(t.h)+`<p class="rv-intro" role="status">${esc(t.load)}</p>`;return}
  if(view==="bad"){b.innerHTML=head(t.h)+`<p class="rv-intro">${esc(netErr?t.errL:t.bad)}</p><div class="rv-act"><button type="button" class="btn btn-p" data-close>${esc(t.ok)}</button></div>`;return}
  if(view==="thanks"){b.innerHTML=head(t.thanks)+`<p class="rv-ok" role="status">${esc(t.thanksP)}</p>${codeHTML()}<div class="rv-act"><button type="button" class="btn btn-p" data-close>${esc(t.ok)}</button>${REQ.items.some(x=>!x.done)?`<button type="button" class="btn btn-q" data-rvrate>${esc(t.rest)}</button>`:""}</div>`;return}
  if(view==="out"){b.innerHTML=head(t.outH)+(REQ.optout?`<p class="rv-ok" role="status">${esc(t.outOk)}</p><div class="rv-act"><button type="button" class="btn btn-p" data-close>${esc(t.ok)}</button>${REQ.items.some(x=>!x.done)?`<button type="button" class="btn btn-q" data-rvrate>${esc(t.outRate)}</button>`:""}</div>`
    :`<p class="rv-intro">${esc(t.outP)}</p><div class="rv-act"><button type="button" class="btn btn-p" data-rvout>${esc(t.outB)}</button><button type="button" class="btn btn-q" data-rvrate>${esc(t.outRate)}</button></div><p class="rv-msg" role="alert">${esc(msg||"")}</p>`);return}
  /* form */
  const open=REQ.items.filter(x=>!x.done);
  b.innerHTML=head(t.h)+(open.length?`<p class="rv-intro">${esc(t.intro)}</p>${!codeOk(REQ.code)&&REQ.offer?`<p class="rv-intro">${esc(t.cIn)}</p>`:""}`:`<p class="rv-intro">${esc(t.allDone)}</p>${codeHTML()}`)+
    `<form novalidate>${REQ.items.map((x,n)=>{
      const i=BB.indexOfKey(x.k),p=i!=null&&BB.P[i],nm=p&&p[lang()]&&p[lang()].n||x.name,dr=draft.get(x.k)||{r:0,t:""};
      if(x.done)return `<fieldset><legend>${esc(nm)}${x.variant?`<small>${esc(x.variant)}</small>`:""}</legend><p class="rv-done">${esc(t.done)}</p></fieldset>`;
      return `<fieldset data-k="${esc(x.k)}"><legend id="rvL${n}">${esc(nm)}${x.variant?`<small>${esc(x.variant)}</small>`:""}</legend>
<div class="rv-pick"><div class="rv-stars" role="radiogroup" aria-labelledby="rvL${n}">${[1,2,3,4,5].map(v=>`<label class="${v<=dr.r?"on":""}" title="${esc(t.stars[v-1])}"><input type="radio" name="rv${n}" value="${v}"${v===dr.r?" checked":""} aria-label="${esc(fmt(t.of,{n:v})+" – "+t.stars[v-1])}"><i></i></label>`).join("")}</div><span class="rv-word" aria-hidden="true">${dr.r?esc(t.stars[dr.r-1]):""}</span></div>
<label class="rv-f"><span>${esc(t.txt)}</span><textarea maxlength="1000" placeholder="${esc(t.ph)}">${esc(dr.t)}</textarea><small class="rv-left" aria-live="polite">${esc(fmt(t.left,{n:1000-[...dr.t].length}))}</small></label></fieldset>`;
    }).join("")}
${open.length?`<div class="rv-foot">${REQ.name?`<p>${esc(fmt(t.as,{n:REQ.name}))}</p>`:""}<p>${esc(t.pub)} <button type="button" class="lnk" data-info="priv" aria-haspopup="dialog">${esc(t.priv)}</button></p></div>
<p class="rv-msg" role="alert">${esc(msg||"")}</p><div class="rv-act"><button type="submit" class="btn btn-p" data-rvsend>${esc(t.send)}</button></div>`:`<div class="rv-act"><button type="button" class="btn btn-p" data-close>${esc(t.ok)}</button></div>`}</form>`;
}
const codeOk=c=>typeof c==="string"&&/^[A-Z0-9-]{4,24}$/.test(c);
function codeHTML(){
  if(!REQ||!codeOk(REQ.code))return "";const t=tx();
  return `<div class="rv-code"><h3>${esc(t.cH)}</h3><div class="cd"><code>${esc(REQ.code)}</code><button type="button" class="btn btn-q" data-rvcopy>${esc(t.copy)}</button></div><p>${esc(fmt(t.cP,{d:date(REQ.until)||REQ.until||""}))}</p></div>`;
}
function fsOf(el){const f=el.closest("fieldset[data-k]");return f?{f,k:f.dataset.k}:null}
function onChange(e){
  const x=e.target.matches('.rv-stars input')&&fsOf(e.target);if(!x)return;
  const v=+e.target.value,dr=draft.get(x.k)||{r:0,t:""};dr.r=v;draft.set(x.k,dr);
  x.f.querySelectorAll(".rv-stars label").forEach((l,n)=>l.classList.toggle("on",n<v));
  x.f.querySelector(".rv-word").textContent=tx().stars[v-1];
  const m=dlg.querySelector(".rv-msg");if(m)m.textContent="";
}
function onInput(e){
  const x=e.target.matches("textarea")&&fsOf(e.target);if(!x)return;
  const dr=draft.get(x.k)||{r:0,t:""};dr.t=e.target.value;draft.set(x.k,dr);
  x.f.querySelector(".rv-left").textContent=fmt(tx().left,{n:Math.max(0,1000-[...dr.t].length)});
}
function onClick(e){
  if(e.target.closest("[data-rvrate]")){view="form";paint();focusFirst();return}
  if(e.target.closest("[data-rvout]")){optout(e.target.closest("[data-rvout]"));return}
  const cp=e.target.closest("[data-rvcopy]");
  if(cp&&REQ&&codeOk(REQ.code)){const done=()=>{cp.textContent=tx().copied};try{navigator.clipboard.writeText(REQ.code).then(done,()=>{})}catch(x){}return}
  /* star preview on hover (mouse only; the choice itself is the radio) */
}
dialogHover();
function dialogHover(){
  document.addEventListener("mouseover",e=>{const l=e.target.closest&&e.target.closest("#rvDlg .rv-stars label");if(!l)return;const ls=[...l.parentNode.children],n=ls.indexOf(l);ls.forEach((x,k)=>x.classList.toggle("on",k<=n))});
  document.addEventListener("mouseout",e=>{const g=e.target.closest&&e.target.closest("#rvDlg .rv-stars");if(!g||g.contains(e.relatedTarget))return;const c=g.querySelector("input:checked"),v=c?+c.value:0;[...g.children].forEach((x,k)=>x.classList.toggle("on",k<v))});
}
function focusFirst(){const i=dlg&&dlg.querySelector(".rv-stars input");if(i)try{i.focus({preventScroll:true})}catch(e){}}
async function submit(){
  const t=tx(),items=[];
  REQ.items.forEach(x=>{if(x.done)return;const dr=draft.get(x.k);if(dr&&dr.r>=1&&dr.r<=5)items.push({k:x.k,rating:dr.r,text:(dr.t||"").trim()})});
  const msg=dlg.querySelector(".rv-msg");
  if(!items.length){msg.textContent=t.need;focusFirst();return}
  const btn=dlg.querySelector("[data-rvsend]");btn.disabled=true;btn.textContent=t.sending;
  const r=await getJSON("/api/public/reviews",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({t:TOKEN,lang:lang(),items})});
  if(r.ok){items.forEach(x=>{const it=REQ.items.find(y=>y.k===x.k);if(it)it.done=true});if(codeOk(r.d.code)){REQ.code=r.d.code;REQ.until=String(r.d.code_until||"")}view="thanks";paint();const b=dlg.querySelector(".rv-act .btn");if(b)b.focus();return}
  btn.disabled=false;btn.textContent=t.send;
  if(r.status===404||r.status===410){view="bad";paint();return}
  msg.textContent=(lang()==="lt"&&r.d&&typeof r.d.message==="string"&&r.status===400&&r.d.message)||t.err;
}
async function optout(btn){
  btn.disabled=true;
  const r=await getJSON("/api/public/reviews/optout",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({t:TOKEN})});
  if(r.ok){REQ.optout=true;paint();const b=dlg.querySelector(".rv-act .btn");if(b)b.focus();return}
  if(r.status===404||r.status===410){view="bad";paint();return}
  btn.disabled=false;paint(tx().err);
}
async function openRate(){
  dialog();view="load";paint();
  BB.openDlg(dlg,null);
  const r=await getJSON("/api/public/reviews/request?t="+encodeURIComponent(TOKEN));
  if(!r.ok||!Array.isArray(r.d.items)){netErr=r.status===0||r.status>=500;view="bad";paint();return}/* no connection: "try again", not "invalid link" */
  REQ={name:typeof r.d.name==="string"?r.d.name:"",optout:!!r.d.optout,offer:+r.d.code_offer>0,code:codeOk(r.d.code)?r.d.code:"",until:String(r.d.code_until||""),items:r.d.items.filter(x=>x&&typeof x.k==="string").map(x=>({k:x.k,name:String(x.name||x.k),variant:String(x.variant||""),done:!!x.done}))};
  view=OPTOUT?"out":"form";paint();/* focus stays on the close button (BB.openDlg), as in the other dialogs */
}

/* ---------- start ---------- */
function start(){
  BB.on("pd",d=>{shownN=5;if(d&&Number.isInteger(d.i))renderPD(d.i)});
  BB.on("cards",paintCards);BB.on("render",paintCards);
  BB.on("lang",()=>{paintCards();const pd=document.getElementById("pd");if(pd&&pd.open&&pdI>=0)renderPD();if(dlg&&dlg.open&&REQ)paint()});
  if(TOKEN)openRate();
  loadSum().then(()=>{paintCards();const pd=document.getElementById("pd");if(pd&&pd.open&&pdI>=0)renderPD()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
