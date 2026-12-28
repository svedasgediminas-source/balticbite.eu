/* BalticBite statiniai puslapiai /k/<kategorija>/ ir /p/<raktas>/ (generuoja scripts/seo_puslapiai.py): „Į krepšelį“,
   krepšelio nuoroda su prekių skaičiumi, statistikos įvykiai. Vienas bendras failas visiems puslapiams (be JS kiekvienai kortelei).
   - Krepšelis – TAS PATS, kurį naudoja parduotuvė (index.html loadCart/saveCart): localStorage "bb-cart" =
     {lt:{"<prekės raktas>|<SKU>":kiekis}, de:{…}}. Puslapiai lietuviški su LT kainomis, todėl rašoma į "lt", o įdėjus prekę
     parduotuvės rinka "bb-market" nustatoma į "lt" (kitaip parduotuvė rodytų kitos rinkos krepšelį). Kitų įrašų neliečiame.
   - Mygtukas: <button data-add="<raktas>|<SKU>" data-mx="N" data-n="pavadinimas">; data-mx – likutis / akcijos riba vienam
     užsakymui (nėra – 99, kaip index.html maxQ). Parduotuvė krepšelį įkeldama VĖL patikrina kiekvieną eilutę pagal dabartinį
     katalogą (resolve, stockOf, maxQ), todėl pasenęs statinis puslapis netinkamos eilutės į užsakymą neįleis.
   - Krepšelio nuoroda /#krepselis – parduotuvė atidaro krepšelį (index.html, modulis „links“).
   - Statistika: stats.js (įkeltas prieš šį failą, defer) siunčia „pv“; čia – „cat“ {c:<kategorijos id = /k/ adreso dalis>}
     (<body data-kc>; ne, kai ateinama iš kito tos pačios kategorijos puslapio /k/<id>/N/ – parduotuvė „cat“ siunčia tik pakeitus
     kategoriją), „prod“ {k:<prekės raktas>} (<body data-kp>) ir įdėjus – „cart“ {k, value: kaina €} (stats.js jį perduoda ir
     Meta Pixel AddToCart su verte, tik su sutikimu; value į mūsų statistiką nesiunčiama). Tik per viešą BBstats.hit.
   - Akcijos: elementai su data-nuo / data-iki (Vilniaus data, imtinai – kaip index.html akcList) rodomi tik tame lange, todėl
     pasibaigusi akcija (perbraukta kaina, „−N %“, akcijų eilutė) nerodoma ir neperleidus generatoriaus.
   - Pirmasis prisilietimas: kol lankytojas dar neapsisprendė dėl slapukų, vidinėms nuorodoms pridedami atėjimo adreso utm_* ir
     fbclid, kad sutikus kitame puslapyje (pvz. parduotuvėje) stats.js išsaugotų bb_ft, o Pixel gautų fbclid (_fbc). Tokio
     vidinio perėjimo „pv“ stats.js utm laukų nekartoja (nukreipėjas – ta pati svetainė). Niekas į saugyklą nerašoma. */
(function(){
"use strict";
var SK="bb-cart",SKM="bb-market",CART="/#krepselis";
function read(){
  var o=null;try{o=JSON.parse(localStorage.getItem(SK)||"null")}catch(e){}
  if(!o||typeof o!=="object"||Array.isArray(o))o={};
  ["lt","de"].forEach(function(l){if(!o[l]||typeof o[l]!=="object"||Array.isArray(o[l]))o[l]={}});
  return o;
}
function qty(m,k){var n=Math.floor(+m[k]);return n>0?n:0}
function count(){var m=read().lt,n=0;Object.keys(m).forEach(function(k){if(k.indexOf("|")>0)n+=qty(m,k)});return n}
function word(n){var a=n%10,b=n%100;return a===1&&b!==11?"prekė":a>=2&&a<=9&&(b<12||b>19)?"prekės":"prekių"}
function stat(t,d){try{if(window.BBstats&&window.BBstats.hit)window.BBstats.hit(t,d)}catch(e){}}
/* šiandiena Vilniuje (kaip index.html vilniusDay) */
function today(){try{return new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Vilnius"})}catch(e){return new Date().toISOString().slice(0,10)}}

/* ---------- akcijų langai: data-nuo / data-iki ---------- */
function windows(){
  var t=today();
  Array.prototype.forEach.call(document.querySelectorAll("[data-nuo],[data-iki]"),function(e){
    var a=e.getAttribute("data-nuo"),b=e.getAttribute("data-iki");e.hidden=!!(a&&t<a)||!!(b&&t>b);
  });
}

/* ---------- atėjimo utm_* / fbclid vidinėms nuorodoms (tik kol nėra sutikimo sprendimo) ---------- */
var CARRY=["utm_source","utm_medium","utm_campaign","utm_content","utm_term","fbclid"],LQ=(function(){
  var o=[];try{var s=new URLSearchParams(location.search);CARRY.forEach(function(k){var v=s.get(k);if(v)o.push([k,v])})}catch(e){}
  return o.length?o:null;
})();
function undecided(){try{return !(window.BBstats&&window.BBstats.consent&&window.BBstats.consent())}catch(e){return true}}
function carry(h){
  if(!LQ||!h||h.charAt(0)==="#"||!undecided())return h;
  try{var u=new URL(h,location.href);if(u.origin!==location.origin)return h;
    LQ.forEach(function(p){if(!u.searchParams.has(p[0]))u.searchParams.set(p[0],p[1])});return u.pathname+u.search+u.hash}catch(e){return h}
}

/* ---------- krepšelio skaičius antraštėje ir „Krepšelyje: N“ prie mygtukų ---------- */
function paint(){
  var o=read().lt,n=count();
  Array.prototype.forEach.call(document.querySelectorAll("[data-cc]"),function(b){
    b.textContent=String(n);var a=b.closest("a");if(a)a.setAttribute("aria-label","Krepšelis: "+n+" "+word(n));
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-add]"),function(b){
    var q=qty(o,b.getAttribute("data-add")),s=b.nextElementSibling;
    if(s&&!s.classList.contains("inc"))s=null;
    if(!q){if(s)s.remove();return}
    if(!s){s=document.createElement("small");s.className="inc";b.parentNode.insertBefore(s,b.nextSibling)}
    s.textContent="✓ Krepšelyje: "+q+" vnt.";
  });
}

/* ---------- patvirtinimas ---------- */
var box=null,tm=0;
function toast(head,name,ok){
  if(!box){
    box=document.createElement("div");box.className="kp-t";box.setAttribute("role","status");box.setAttribute("aria-live","polite");
    box.innerHTML='<p><b></b><span></span></p><a href="'+CART+'">Peržiūrėti krepšelį ir pirkti</a><button type="button" class="x" aria-label="Uždaryti">×</button>';
    box.querySelector(".x").addEventListener("click",function(){box.hidden=true});
    document.body.appendChild(box);
  }
  box.querySelector("b").textContent=head;box.querySelector("span").textContent=name||"";
  box.querySelector("a").hidden=!ok;box.hidden=false;
  clearTimeout(tm);tm=setTimeout(function(){box.hidden=true},8000);
}

/* ---------- „Į krepšelį“ ---------- */
function nameOf(b){
  var n=b.getAttribute("data-n");if(n)return n;
  var c=b.closest(".c"),a=c&&c.querySelector(".cn");if(a)return a.textContent;
  var h=document.querySelector("h1");return h?h.textContent:"";
}
/* kaina € Pixel AddToCart vertei: data-pr; akcijos variantui po data-pu "<iki>|<buvusi>" – buvusi */
function price(b){
  var p=+b.getAttribute("data-pr"),u=(b.getAttribute("data-pu")||"").split("|");
  if(u.length===2&&today()>u[0]&&+u[1]>0)p=+u[1];
  return p>0?Math.round(p*100)/100:undefined;
}
function add(b){
  var key=b.getAttribute("data-add")||"",i=key.indexOf("|");
  if(i<1||i===key.length-1)return;
  var mx=Math.floor(+b.getAttribute("data-mx"));if(!(mx>=1&&mx<=99))mx=99;
  var o=read(),cur=qty(o.lt,key),nm=nameOf(b);
  if(cur>=mx){toast("Daugiau įdėti negalima – krepšelyje jau "+cur+" vnt. (daugiausia "+mx+")",nm,true);return}
  o.lt[key]=cur+1;
  try{localStorage.setItem(SK,JSON.stringify(o));if(localStorage.getItem(SKM)!=="lt")localStorage.setItem(SKM,"lt")}
  catch(e){/* saugykla išjungta / pilna – tegul perka parduotuvėje */location.href=carry("/?p="+encodeURIComponent(key.slice(0,i))+"&v="+encodeURIComponent(key.slice(i+1)));return}
  paint();
  toast("Įdėta į krepšelį",nm,true);
  var pr=price(b),d={k:key.slice(0,i)};if(pr!==undefined)d.value=pr;
  stat("cart",d);
}
document.addEventListener("click",function(e){
  var t=e.target;if(!t||!t.closest)return;
  var b=t.closest("[data-add]");if(b){e.preventDefault();add(b);return}
  /* slapukų juostos „Privatumo politika“: parduotuvėje ją atidaro BB.openInfo – čia jo nėra, todėl – į parduotuvės skyrių „Slapukai“ */
  if(t.closest('#bbCk [data-ck="more"]')){e.preventDefault();location.href=carry("/#info-ck");return}
  var a=t.closest("a[href]");
  if(a&&LQ){var h=a.getAttribute("href"),c=carry(h);if(c!==h)a.setAttribute("href",c)}
},true);
/* kitame lange (parduotuvėje) pakeistas krepšelis */
addEventListener("storage",function(e){if(e.key===SK)paint()});
/* grįžus mygtuku „Atgal“ (bfcache) – krepšelis galėjo pasikeisti */
addEventListener("pageshow",function(e){if(e.persisted){windows();paint()}});
/* neįsikėlusi tiekėjo nuotrauka – be „sulaužyto“ ženkliuko */
document.addEventListener("error",function(e){var t=e.target;if(t&&t.tagName==="IMG"&&t.closest&&t.closest(".ci"))t.classList.add("bad")},true);

/* ---------- prekės puslapis: ?v=<SKU> pažymi variantą lentelėje ---------- */
function markVariant(){
  var v;try{v=new URLSearchParams(location.search).get("v")}catch(e){}
  if(!v)return;
  var rows=document.querySelectorAll("tr[data-v]");
  for(var i=0;i<rows.length;i++)if(rows[i].getAttribute("data-v")===v){rows[i].classList.add("sel");break}
}

/* atėjo iš kito tos pačios kategorijos puslapio (/k/<id>/, /k/<id>/2/ …) – ne naujas kategorijos peržiūrėjimas */
function sameCat(kc){
  try{if(!document.referrer)return false;var u=new URL(document.referrer);return u.origin===location.origin&&u.pathname.indexOf("/k/"+kc+"/")===0}
  catch(e){return false}
}
/* žaidimo juosta iki 2027-01-24 (kaip parduotuvės #dovBan; tik kvietimas – taisyklės puslapio apačioje). Akcijai pasibaigus nebesirodo pati */
function game(){
  if(today()>"2027-01-24"||document.getElementById("dovBar"))return;
  var h=document.querySelector("body>header");if(!h)return;
  var a=document.createElement("a");a.id="dovBar";a.href="/";
  a.style.cssText="display:block;background:#162A26;color:#fff;text-align:center;text-decoration:none;padding:11px 14px;font-weight:700;font-size:17px;line-height:1.35";
  a.innerHTML='Pirk už 100 € <span style="color:#FF8A3D">ir dalyvauk žaidime</span> – laimėk 145 € vertės spiningą';
  h.insertAdjacentElement("afterend",a);
}
function start(){
  windows();paint();markVariant();game();
  var kc=document.body.getAttribute("data-kc"),kp=document.body.getAttribute("data-kp");
  if(kc&&sameCat(kc))kc=null;
  var go=function(){if(kc)stat("cat",{c:kc});if(kp)stat("prod",{k:kp})};
  /* stats.js įkeltas anksčiau (defer eilė), bet jei dar ne – po load */
  if(window.BBstats)go();else addEventListener("load",function(){if(window.BBstats)go()},{once:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
