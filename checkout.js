/* BalticBite checkout: the cart's "Pereiti prie apmokėjimo" opens this form; the order goes to the shop's order app
   (admin.balticbite.eu), which checks every price and stock flag against this catalog and answers with the order number.
   The button stays disabled ("Užsakymų kol kas nepriimame") while the order app says orders are closed; while its settings load the button
   waits for them, and when they cannot be loaded it says "Nepavyko prisijungti prie parduotuvės" and tries again on tap (cfgLoad). */
(function(){
"use strict";
const BB=window.BB;
if(!BB||document.getElementById("co"))return;
const API=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?"http://localhost:3100":"https://admin.balticbite.eu";
const $=(s,r)=>(r||document).querySelector(s);
const esc=BB.esc;
const eur=c=>BB.money(c/100);
/* „Kas 10-as pirkėjas laimi“: paskutinė /api/public/winner būsena (žr. wnLoad) */
let WN=null,wnAt=0,wnBusy=false;

const S={
lt:{t:"Užsakymas",back:"Atgal į krepšelį",contact:"Kontaktai",name:"Vardas ir pavardė",email:"El. paštas",phone:"Telefonas",
  dlv:"Pristatymas",pastomatas:"Į paštomatą",kurjeris:"Kurjeriu į namus",lockerL:"Paštomatas (tinklas, miestas, adresas)",lockerP:"pvz. LP Express, Vilnius, Ozo g. 25",
  addr:"Adresas",city:"Miestas",zip:"Pašto kodas",comment:"Pastaba (nebūtina)",items:"Prekės",ship:"Pristatymas",free:"nemokamai",total:"Iš viso",
  acc:["Sutinku su ","pirkimo sąlygomis",", ","privatumo politika"," ir ","atsisakymo informacija","."],payNote:"Apmokėjimas bankiniu pavedimu. Užsakymą patvirtinsime el. paštu – tada sudaroma sutartis – ir atsiųsime mokėjimo duomenis.",
  send:"Užsakyti ir sumokėti",sending:"Siunčiama…",min:"Mažiausia užsakymo suma – {s}. Trūksta {d}.",
  okT:"Ačiū! Užsakymas gautas",okNr:"Užsakymo numeris",okP:"Užsakymą gavome. Sutartis sudaroma, kai el. paštu jį patvirtinsime. Mokėjimo duomenys pateikti žemiau ir bus patvirtinimo laiške. Prekes išsiųsime gavę apmokėjimą.",
  payT:"Mokėjimo duomenys",recv:"Gavėjas",bankL:"Bankas",purpose:"Mokėjimo paskirtis",amount:"Suma",okBtn:"Grįžti į parduotuvę",
  e:{saleLimit:"Akcijos prekių vienam užsakymui galima pirkti ribotą kiekį. Atnaujink puslapį – krepšelis bus pataisytas.",stock:"Kai kurių prekių liko mažiau, nei yra krepšelyje. Atnaujink puslapį – krepšelis bus pataisytas pagal likutį.",closed:"Šiuo metu užsakymų nepriimame.",unavailable:"Kai kurių prekių nebėra arba pasikeitė kaina. Atnaujink puslapį ir patikrink krepšelį.",
    contact:"Nurodyk el. paštą ir telefoną.",address:"Nurodyk pristatymo adresą arba paštomatą.",terms:"Pažymėk, kad sutinki su pirkimo sąlygomis.",
    rate:"Per daug bandymų. Pabandyk po valandos.",net:"Nepavyko susisiekti su parduotuve. Patikrink ryšį ir bandyk dar kartą.",min:"Nepasiekta mažiausia užsakymo suma. Atnaujink puslapį ir patikrink krepšelį.",email:"Neteisingas el. pašto adresas. Patikrink jį ir bandyk dar kartą.",delivery:"Neteisingas pristatymo būdas. Pasirink pristatymą dar kartą.",any:"Užsakymo pateikti nepavyko."}},
de:{t:"Bestellung",back:"Zurück zum Warenkorb",contact:"Kontakt",name:"Vor- und Nachname",email:"E-Mail",phone:"Telefon",
  dlv:"Versand",pastomatas:"An Packstation",kurjeris:"Paketdienst nach Hause",lockerL:"Packstation (Anbieter, Ort, Adresse)",lockerP:"z. B. DHL Packstation 123, Berlin",
  addr:"Straße und Hausnummer",city:"Ort",zip:"PLZ",comment:"Anmerkung (optional)",items:"Artikel",ship:"Versand",free:"kostenlos",total:"Gesamt",
  acc:["Ich akzeptiere die ","Kaufbedingungen",", die ","Datenschutzerklärung"," und die ","Informationen zum Widerruf","."],payNote:"Zahlung per Banküberweisung. Wir bestätigen die Bestellung per E-Mail – damit kommt der Vertrag zustande – und senden die Zahlungsdaten.",
  send:"Zahlungspflichtig bestellen",sending:"Wird gesendet…",min:"Mindestbestellwert {s}. Es fehlen {d}.",
  okT:"Danke! Bestellung erhalten",okNr:"Bestellnummer",okP:"Wir haben deine Bestellung erhalten. Der Vertrag kommt zustande, wenn wir sie per E-Mail bestätigen. Die Zahlungsdaten stehen unten und folgen auch in der Bestätigungs-E-Mail. Wir versenden nach Zahlungseingang.",
  payT:"Zahlungsdaten",recv:"Empfänger",bankL:"Bank",purpose:"Verwendungszweck",amount:"Betrag",okBtn:"Zurück zum Shop",
  e:{saleLimit:"Aktionsartikel sind pro Bestellung mengenbegrenzt. Bitte Seite neu laden – der Warenkorb wird angepasst.",stock:"Von einigen Artikeln ist weniger vorrätig als im Warenkorb. Bitte Seite neu laden – der Warenkorb wird an den Bestand angepasst.",closed:"Derzeit nehmen wir keine Bestellungen an.",unavailable:"Einige Artikel sind nicht mehr verfügbar oder der Preis hat sich geändert. Bitte Seite neu laden und Warenkorb prüfen.",
    contact:"Bitte E-Mail und Telefon angeben.",address:"Bitte Lieferadresse oder Packstation angeben.",terms:"Bitte die Kaufbedingungen akzeptieren.",
    rate:"Zu viele Versuche. Bitte in einer Stunde erneut versuchen.",net:"Keine Verbindung zum Shop. Bitte Verbindung prüfen und erneut versuchen.",min:"Der Mindestbestellwert ist nicht erreicht. Bitte Seite neu laden und Warenkorb prüfen.",email:"Ungültige E-Mail-Adresse. Bitte prüfen und erneut versuchen.",delivery:"Ungültige Versandart. Bitte Versand erneut wählen.",any:"Bestellung konnte nicht gesendet werden."}},
en:{t:"Order",back:"Back to cart",contact:"Contact",name:"Full name",email:"Email",phone:"Phone",
  dlv:"Delivery",pastomatas:"To a parcel locker",kurjeris:"Courier to your door",lockerL:"Parcel locker (network, city, address)",lockerP:"e.g. LP Express, Vilnius, Ozo g. 25",
  addr:"Address",city:"City",zip:"Postcode",comment:"Note (optional)",items:"Items",ship:"Delivery",free:"free",total:"Total",
  acc:["I agree to the ","terms of purchase",", the ","privacy policy"," and the ","withdrawal information","."],payNote:"Payment by bank transfer. We will confirm the order by email – the contract is concluded then – and send the payment details.",
  send:"Order and pay",sending:"Sending…",min:"Minimum order {s}. {d} to go.",
  okT:"Thank you! Order received",okNr:"Order number",okP:"We have received your order. The contract is concluded when we confirm it by email. The payment details are shown below and will also be in the confirmation email. Items ship once payment is received.",
  payT:"Payment details",recv:"Recipient",bankL:"Bank",purpose:"Payment reference",amount:"Amount",okBtn:"Back to the shop",
  e:{saleLimit:"Sale items are limited per order. Reload the page – the cart will be adjusted.",stock:"Fewer of some items are left than are in your cart. Reload the page – the cart will be adjusted to the stock.",closed:"We are not taking orders right now.",unavailable:"Some items are no longer available or their price changed. Reload the page and check your cart.",
    contact:"Enter your email and phone.",address:"Enter a delivery address or parcel locker.",terms:"Please accept the terms of purchase.",
    rate:"Too many attempts. Try again in an hour.",net:"Couldn't reach the shop. Check your connection and try again.",min:"The minimum order value has not been reached. Reload the page and check your cart.",email:"Invalid email address. Check it and try again.",delivery:"Invalid delivery method. Choose a delivery option again.",any:"The order couldn't be placed."}},
ru:{t:"Заказ",back:"Назад в корзину",contact:"Контакты",name:"Имя и фамилия",email:"Эл. почта",phone:"Телефон",
  dlv:"Доставка",pastomatas:"В почтомат",kurjeris:"Курьером на дом",lockerL:"Почтомат (сеть, город, адрес)",lockerP:"напр. LP Express, Vilnius, Ozo g. 25",
  addr:"Адрес",city:"Город",zip:"Почтовый индекс",comment:"Примечание (необязательно)",items:"Товары",ship:"Доставка",free:"бесплатно",total:"Итого",
  acc:["Я согласен с ","условиями покупки",", ","политикой конфиденциальности"," и ","информацией об отказе от договора","."],payNote:"Оплата банковским переводом. Мы подтвердим заказ по эл. почте – в этот момент заключается договор – и пришлём платёжные данные.",
  send:"Заказать и оплатить",sending:"Отправка…",min:"Минимальная сумма заказа – {s}. Не хватает {d}.",
  okT:"Спасибо! Заказ получен",okNr:"Номер заказа",okP:"Мы получили ваш заказ. Договор заключается, когда мы подтвердим его по эл. почте. Платёжные данные указаны ниже и будут в письме с подтверждением. Товары отправим после оплаты.",
  payT:"Платёжные данные",recv:"Получатель",bankL:"Банк",purpose:"Назначение платежа",amount:"Сумма",okBtn:"Вернуться в магазин",
  e:{saleLimit:"Акционные товары ограничены количеством на один заказ. Обновите страницу – корзина будет исправлена.",stock:"Некоторых товаров осталось меньше, чем в корзине. Обновите страницу – корзина будет исправлена по остатку.",closed:"Сейчас заказы не принимаются.",unavailable:"Некоторых товаров уже нет или изменилась цена. Обновите страницу и проверьте корзину.",
    contact:"Укажите эл. почту и телефон.",address:"Укажите адрес доставки или почтомат.",terms:"Отметьте согласие с условиями покупки.",
    rate:"Слишком много попыток. Попробуйте через час.",net:"Не удалось связаться с магазином. Проверьте соединение и попробуйте ещё раз.",min:"Минимальная сумма заказа не достигнута. Обновите страницу и проверьте корзину.",email:"Неверный адрес эл. почты. Проверьте его и попробуйте ещё раз.",delivery:"Неверный способ доставки. Выберите доставку ещё раз.",any:"Не удалось оформить заказ."}},
pl:{t:"Zamówienie",back:"Wróć do koszyka",contact:"Kontakt",name:"Imię i nazwisko",email:"E-mail",phone:"Telefon",
  dlv:"Dostawa",pastomatas:"Do paczkomatu",kurjeris:"Kurierem do domu",lockerL:"Paczkomat (sieć, miasto, adres)",lockerP:"np. LP Express, Vilnius, Ozo g. 25",
  addr:"Adres",city:"Miasto",zip:"Kod pocztowy",comment:"Uwagi (opcjonalnie)",items:"Produkty",ship:"Dostawa",free:"gratis",total:"Razem",
  acc:["Akceptuję ","warunki zakupu",", ","politykę prywatności"," i ","informację o odstąpieniu od umowy","."],payNote:"Płatność przelewem bankowym. Potwierdzimy zamówienie e-mailem – wtedy zostaje zawarta umowa – i prześlemy dane do płatności.",
  send:"Zamawiam i płacę",sending:"Wysyłanie…",min:"Minimalna wartość zamówienia {s}. Brakuje {d}.",
  okT:"Dziękujemy! Zamówienie przyjęte",okNr:"Numer zamówienia",okP:"Otrzymaliśmy zamówienie. Umowa zostaje zawarta, gdy potwierdzimy je e-mailem. Dane do płatności są poniżej i znajdą się też w e-mailu z potwierdzeniem. Wysyłka po zaksięgowaniu wpłaty.",
  payT:"Dane do płatności",recv:"Odbiorca",bankL:"Bank",purpose:"Tytuł przelewu",amount:"Kwota",okBtn:"Wróć do sklepu",
  e:{saleLimit:"Produkty w promocji są ograniczone ilościowo na jedno zamówienie. Odśwież stronę – koszyk zostanie poprawiony.",stock:"Niektórych produktów zostało mniej, niż jest w koszyku. Odśwież stronę – koszyk zostanie dopasowany do stanu.",closed:"Obecnie nie przyjmujemy zamówień.",unavailable:"Niektóre produkty są niedostępne lub zmieniła się cena. Odśwież stronę i sprawdź koszyk.",
    contact:"Podaj e-mail i telefon.",address:"Podaj adres dostawy lub paczkomat.",terms:"Zaakceptuj warunki zakupu.",
    rate:"Zbyt wiele prób. Spróbuj za godzinę.",net:"Brak połączenia ze sklepem. Sprawdź połączenie i spróbuj ponownie.",min:"Nie osiągnięto minimalnej wartości zamówienia. Odśwież stronę i sprawdź koszyk.",email:"Nieprawidłowy adres e-mail. Sprawdź go i spróbuj ponownie.",delivery:"Nieprawidłowy sposób dostawy. Wybierz dostawę ponownie.",any:"Nie udało się złożyć zamówienia."}}
};
/* Payment by Stripe Checkout (online: card, Apple Pay, Google Pay, PayPal) next to the bank transfer. Offered only when the order app reports
   stripe:true in /api/public/config; otherwise the form is exactly the bank-transfer form. Texts here; terms/privacy texts are not touched. */
const X={
lt:{sendB:"Užsakyti",pendT:"Užsakymas gautas",legend:"Apmokėjimo būdas",online:"Mokėti internetu (kortelė, Apple Pay, Google Pay, PayPal)",bank:"Bankinis pavedimas",
  noteOnline:"Būsite nukreipti į saugų Stripe mokėjimo puslapį. Sutartis sudaroma po sėkmingo mokėjimo; jį patvirtinsime el. paštu.",redir:"Nukreipiame į mokėjimo puslapį…",
  failed:"Nepavyko pereiti prie mokėjimo internetu. Užsakymas išsaugotas – galite sumokėti bankiniu pavedimu žemiau nurodytais duomenimis.",
  off:"Mokėjimas internetu šiuo metu neprieinamas. Pasirink bankinį pavedimą.",
  paidT:"Ačiū!",paidP:"Mokėjimą gavome – sutartis sudaryta. Patvirtinimą atsiųsime el. paštu.",
  pendP:"Mokėjimo patvirtinimo dar nesulaukėme (paprastai užtrunka kelias minutes). Jei mokėjimas pavyko, patvirtinimą atsiųsime el. paštu.",
  cancT:"Mokėjimas nebaigtas",cancP:"Užsakymas išsaugotas, bet mokėjimas internetu nebaigtas. Galite sumokėti bankiniu pavedimu žemiau nurodytais duomenimis; sutartis sudaroma, kai užsakymą patvirtinsime el. paštu.",
  cancNo:"Jei norite sumokėti bankiniu pavedimu, parašykite info@balticbite.eu nurodydami užsakymo numerį. Neapmokėtą užsakymą laikome {h} val.: el. paštu atsiųsime priminimą su nauja mokėjimo nuoroda, o po to neapmokėtas užsakymas atšaukiamas automatiškai.",
  cancPend:"Dar nepavyko patvirtinti, ar mokėjimas nutrauktas – galbūt jis vis dar vyksta. Kol nežinome, kuo tai baigėsi, bankiniu pavedimu nemokėkite. Jei mokėjimas pavyko, atsiųsime patvirtinimą el. paštu; jei abejojate, rašykite info@balticbite.eu nurodydami užsakymo numerį.",cancDone:"Šis užsakymas atšauktas. Jei mokėjimas vis dėlto buvo atliktas, rašykite info@balticbite.eu nurodydami užsakymo numerį. Jei vis dar norite pirkti, pateikite naują užsakymą.",deClosed:"Užsakymai į Vokietiją laikinai nepriimami. Prekes ir kainas galima peržiūrėti."},
de:{sendB:"Zahlungspflichtig bestellen",pendT:"Bestellung erhalten",legend:"Zahlungsart",online:"Online bezahlen (Karte, Apple Pay, Google Pay, PayPal)",bank:"Banküberweisung",
  noteOnline:"Sie werden zur sicheren Zahlungsseite von Stripe weitergeleitet. Der Vertrag kommt nach erfolgreicher Zahlung zustande; die Zahlung bestätigen wir per E-Mail.",redir:"Weiterleitung zur Zahlungsseite…",
  failed:"Die Weiterleitung zur Online-Zahlung ist fehlgeschlagen. Ihre Bestellung ist gespeichert – Sie können per Banküberweisung mit den unten stehenden Daten zahlen.",
  off:"Die Online-Zahlung ist derzeit nicht verfügbar. Bitte Banküberweisung wählen.",
  paidT:"Danke!",paidP:"Wir haben Ihre Zahlung erhalten – der Vertrag ist zustande gekommen. Die Bestätigung senden wir per E-Mail.",
  pendP:"Die Zahlungsbestätigung steht noch aus (dauert meist wenige Minuten). Wenn die Zahlung erfolgreich war, senden wir die Bestätigung per E-Mail.",
  cancT:"Zahlung nicht abgeschlossen",cancP:"Ihre Bestellung ist gespeichert, aber die Online-Zahlung wurde nicht abgeschlossen. Sie können per Banküberweisung mit den unten stehenden Daten zahlen; der Vertrag kommt zustande, wenn wir die Bestellung per E-Mail bestätigen.",
  cancNo:"Wenn Sie per Banküberweisung zahlen möchten, schreiben Sie uns an info@balticbite.eu mit der Bestellnummer. Eine unbezahlte Bestellung halten wir {h} Stunden bereit: Wir senden Ihnen per E-Mail eine Erinnerung mit einem neuen Zahlungslink, danach wird die unbezahlte Bestellung automatisch storniert.",
  cancPend:"Die Zahlungsseite konnte noch nicht geschlossen werden – möglicherweise läuft die Zahlung noch. Bitte zahlen Sie in der Zwischenzeit nicht per Banküberweisung. Wenn die Zahlung erfolgreich war, senden wir die Bestätigung per E-Mail; bei Zweifeln schreiben Sie an info@balticbite.eu mit der Bestellnummer.",cancDone:"Diese Bestellung wurde storniert. Falls die Zahlung dennoch erfolgt ist, schreiben Sie an info@balticbite.eu mit der Bestellnummer. Wenn Sie weiterhin kaufen möchten, geben Sie bitte eine neue Bestellung auf.",deClosed:"Bestellungen nach Deutschland nehmen wir vorübergehend nicht an. Artikel und Preise können Sie weiterhin ansehen."},
en:{sendB:"Place order",pendT:"Order received",legend:"Payment method",online:"Pay online (card, Apple Pay, Google Pay, PayPal)",bank:"Bank transfer",
  noteOnline:"You will be redirected to Stripe's secure payment page. The contract is concluded after the payment succeeds; we will confirm the payment by email.",redir:"Redirecting to the payment page…",
  failed:"We couldn't open the online payment. Your order is saved – you can pay by bank transfer using the details below.",
  off:"Online payment is not available right now. Please choose bank transfer.",
  paidT:"Thank you!",paidP:"We have received your payment – the contract is concluded. We will send a confirmation by email.",
  pendP:"We are still waiting for the payment confirmation (usually a few minutes). If the payment went through, we will send a confirmation by email.",
  cancT:"Payment not completed",cancP:"Your order is saved, but the online payment was not completed. You can pay by bank transfer using the details below; the contract is concluded when we confirm the order by email.",
  cancNo:"To pay by bank transfer, email info@balticbite.eu with your order number. We keep an unpaid order for {h} hours: we will email you a reminder with a new payment link, after which the unpaid order is cancelled automatically.",
  cancPend:"We couldn't close the payment page yet – the payment may still be in progress. Please don't pay by bank transfer for now. If the payment went through, we will send a confirmation by email; if in doubt, write to info@balticbite.eu with your order number.",cancDone:"This order was cancelled. If a payment was made after all, write to info@balticbite.eu with your order number. If you still want to buy, please place a new order.",deClosed:"Orders to Germany are temporarily not accepted. You can still browse products and prices."},
ru:{sendB:"Оформить заказ",pendT:"Заказ получен",legend:"Способ оплаты",online:"Оплатить онлайн (карта, Apple Pay, Google Pay, PayPal)",bank:"Банковский перевод",
  noteOnline:"Вы будете перенаправлены на защищённую страницу оплаты Stripe. Договор заключается после успешной оплаты; оплату подтвердим по эл. почте.",redir:"Переходим на страницу оплаты…",
  failed:"Не удалось перейти к онлайн-оплате. Заказ сохранён – вы можете оплатить банковским переводом по указанным ниже данным.",
  off:"Онлайн-оплата сейчас недоступна. Выберите банковский перевод.",
  paidT:"Спасибо!",paidP:"Мы получили вашу оплату – договор заключён. Подтверждение пришлём по эл. почте.",
  pendP:"Подтверждения оплаты пока нет (обычно это занимает несколько минут). Если оплата прошла, мы пришлём подтверждение по эл. почте.",
  cancT:"Оплата не завершена",cancP:"Заказ сохранён, но онлайн-оплата не завершена. Вы можете оплатить банковским переводом по данным ниже; договор заключается, когда мы подтвердим заказ по эл. почте.",
  cancNo:"Чтобы оплатить банковским переводом, напишите на info@balticbite.eu, указав номер заказа. Неоплаченный заказ мы храним {h} ч: пришлём напоминание по эл. почте с новой ссылкой для оплаты, после чего неоплаченный заказ отменяется автоматически.",
  cancPend:"Не удалось закрыть страницу оплаты – возможно, платёж ещё обрабатывается. Пока не оплачивайте банковским переводом. Если оплата прошла, мы пришлём подтверждение по эл. почте; при сомнениях напишите на info@balticbite.eu, указав номер заказа.",cancDone:"Этот заказ отменён. Если оплата всё же была произведена, напишите на info@balticbite.eu, указав номер заказа. Если вы всё ещё хотите купить, оформите новый заказ.",deClosed:"Заказы в Германию временно не принимаются. Товары и цены можно смотреть."},
pl:{sendB:"Zamów",pendT:"Zamówienie przyjęte",legend:"Sposób płatności",online:"Zapłać online (karta, Apple Pay, Google Pay, PayPal)",bank:"Przelew bankowy",
  noteOnline:"Zostaniesz przekierowany na bezpieczną stronę płatności Stripe. Umowa zostaje zawarta po udanej płatności; płatność potwierdzimy e-mailem.",redir:"Przekierowanie do strony płatności…",
  failed:"Nie udało się przejść do płatności online. Zamówienie zostało zapisane – możesz zapłacić przelewem bankowym według danych poniżej.",
  off:"Płatność online jest obecnie niedostępna. Wybierz przelew bankowy.",
  paidT:"Dziękujemy!",paidP:"Otrzymaliśmy płatność – umowa została zawarta. Potwierdzenie wyślemy e-mailem.",
  pendP:"Wciąż czekamy na potwierdzenie płatności (zwykle kilka minut). Jeśli płatność się powiodła, wyślemy potwierdzenie e-mailem.",
  cancT:"Płatność niezakończona",cancP:"Zamówienie zostało zapisane, ale płatność online nie została zakończona. Możesz zapłacić przelewem bankowym według danych poniżej; umowa zostaje zawarta, gdy potwierdzimy zamówienie e-mailem.",
  cancNo:"Aby zapłacić przelewem, napisz na info@balticbite.eu, podając numer zamówienia. Nieopłacone zamówienie przechowujemy przez {h} godz.: wyślemy e-mailem przypomnienie z nowym linkiem do płatności, a potem nieopłacone zamówienie jest automatycznie anulowane.",
  cancPend:"Nie udało się jeszcze zamknąć strony płatności – płatność może być w toku. Na razie nie płać przelewem. Jeśli płatność się powiodła, wyślemy potwierdzenie e-mailem; w razie wątpliwości napisz na info@balticbite.eu, podając numer zamówienia.",cancDone:"To zamówienie zostało anulowane. Jeśli płatność została jednak dokonana, napisz na info@balticbite.eu, podając numer zamówienia. Jeśli nadal chcesz kupić, złóż nowe zamówienie.",deClosed:"Zamówienia do Niemiec są tymczasowo wstrzymane. Produkty i ceny można nadal przeglądać."}
};
/* Shipping methods for the LT market (LP Express / Omniva / DPD Pickup / Venipak parcel lockers, courier). Shown only when the order app answers
   GET /api/public/shipping with at least one enabled method; otherwise the old two-option form (parcel locker text field + courier) is used.
   Locker lists come from the order app (GET /api/public/lockers) – the browser never contacts a carrier. Same meaning in all 5 languages. */
const H={
lt:{m:{lpexpress:"LP Express paštomatas",omniva:"Omniva paštomatas",dpd:"DPD Pickup paštomatas",venipak:"Venipak paštomatas",courier:"Kurjeris į namus"},
  country:"Šalis",countryV:"Lietuva",onlyLt:"Pristatome tik Lietuvoje (LT rinka).",
  lqL:"Paieška (miestas arba adresas)",lqP:"pvz. Vilnius arba Ozo g. 25",lHint:"Įvesk bent 2 simbolius, kad parodytume paštomatus.",lWait:"Ieškoma…",lNone:"Paštomatų nerasta. Pabandyk kitą miestą ar adresą.",
  lFail:"Nepavyko gauti paštomatų sąrašo. Įrašyk paštomato adresą ranka.",lChosen:"Pasirinktas paštomatas",lmL:"Paštomato adresas / pavadinimas",lmP:"pvz. Vilnius, Ozo g. 25",
  e:{locker:"Pasirink paštomatą iš sąrašo.",postcode:"Pašto kodą sudaro 5 skaitmenys (pvz. 01100 arba LT-01100)."}},
de:{m:{lpexpress:"LP Express Paketautomat",omniva:"Omniva Paketautomat",dpd:"DPD Pickup Paketautomat",venipak:"Venipak Paketautomat",courier:"Paketdienst nach Hause"},
  country:"Land",countryV:"Litauen",onlyLt:"Wir liefern nur nach Litauen (LT-Markt).",
  lqL:"Suche (Ort oder Adresse)",lqP:"z. B. Vilnius oder Ozo g. 25",lHint:"Geben Sie mindestens 2 Zeichen ein, um Paketautomaten anzuzeigen.",lWait:"Suche…",lNone:"Keine Paketautomaten gefunden. Versuchen Sie einen anderen Ort oder eine andere Adresse.",
  lFail:"Die Liste der Paketautomaten konnte nicht geladen werden. Bitte geben Sie die Adresse des Paketautomaten manuell ein.",lChosen:"Gewählter Paketautomat",lmL:"Adresse / Name des Paketautomaten",lmP:"z. B. Vilnius, Ozo g. 25",
  e:{locker:"Bitte wählen Sie einen Paketautomaten aus der Liste.",postcode:"Die Postleitzahl hat 5 Ziffern (z. B. 01100 oder LT-01100)."}},
en:{m:{lpexpress:"LP Express parcel locker",omniva:"Omniva parcel locker",dpd:"DPD Pickup parcel locker",venipak:"Venipak parcel locker",courier:"Courier to your door"},
  country:"Country",countryV:"Lithuania",onlyLt:"We deliver only in Lithuania (LT market).",
  lqL:"Search (city or address)",lqP:"e.g. Vilnius or Ozo g. 25",lHint:"Type at least 2 characters to see parcel lockers.",lWait:"Searching…",lNone:"No parcel lockers found. Try another city or address.",
  lFail:"We couldn't load the parcel locker list. Please enter the locker address manually.",lChosen:"Selected parcel locker",lmL:"Parcel locker address / name",lmP:"e.g. Vilnius, Ozo g. 25",
  e:{locker:"Please choose a parcel locker from the list.",postcode:"The postcode has 5 digits (e.g. 01100 or LT-01100)."}},
ru:{m:{lpexpress:"Почтомат LP Express",omniva:"Почтомат Omniva",dpd:"Почтомат DPD Pickup",venipak:"Почтомат Venipak",courier:"Курьером на дом"},
  country:"Страна",countryV:"Литва",onlyLt:"Мы доставляем только по Литве (рынок LT).",
  lqL:"Поиск (город или адрес)",lqP:"напр. Vilnius или Ozo g. 25",lHint:"Введите не менее 2 символов, чтобы показать почтоматы.",lWait:"Идёт поиск…",lNone:"Почтоматы не найдены. Попробуйте другой город или адрес.",
  lFail:"Не удалось загрузить список почтоматов. Введите адрес почтомата вручную.",lChosen:"Выбранный почтомат",lmL:"Адрес / название почтомата",lmP:"напр. Vilnius, Ozo g. 25",
  e:{locker:"Выберите почтомат из списка.",postcode:"Почтовый индекс состоит из 5 цифр (напр. 01100 или LT-01100)."}},
pl:{m:{lpexpress:"Paczkomat LP Express",omniva:"Paczkomat Omniva",dpd:"Paczkomat DPD Pickup",venipak:"Paczkomat Venipak",courier:"Kurierem do domu"},
  country:"Kraj",countryV:"Litwa",onlyLt:"Dostarczamy tylko na Litwie (rynek LT).",
  lqL:"Wyszukiwanie (miasto lub adres)",lqP:"np. Vilnius lub Ozo g. 25",lHint:"Wpisz co najmniej 2 znaki, aby zobaczyć paczkomaty.",lWait:"Szukam…",lNone:"Nie znaleziono paczkomatów. Spróbuj inne miasto lub adres.",
  lFail:"Nie udało się pobrać listy paczkomatów. Wpisz adres paczkomatu ręcznie.",lChosen:"Wybrany paczkomat",lmL:"Adres / nazwa paczkomatu",lmP:"np. Vilnius, Ozo g. 25",
  e:{locker:"Wybierz paczkomat z listy.",postcode:"Kod pocztowy ma 5 cyfr (np. 01100 lub LT-01100)."}}
};
/* Big / long items (rods, tents, landing nets…) do not fit a parcel locker: courier only, at its own price. The order app decides which
   products these are (admin server/bulky.js) and lists their keys in GET /api/public/shipping (bulky, bulky_cents). */
const B={
lt:{noFit:"netelpa",note:"Krepšelyje yra didelė prekė (meškerė, palapinė ar pan.) – ji netelpa į paštomatą, todėl pristatome tik kurjeriu.",
  pd:"Pristatymas: paštomatu nuo {l}, kurjeriu {c}",pdBig:"Didelė prekė – pristatome tik kurjeriu: {c}",free:"nemokamai nuo {f}",
  cart:"Pristatymas: paštomatu nuo {l}, kurjeriu {c}",cartBig:"Krepšelyje yra didelė prekė – pristatome tik kurjeriu: {c}"},
de:{noFit:"passt nicht",note:"Im Warenkorb ist ein großer Artikel (Rute, Zelt o. Ä.) – er passt nicht in einen Paketautomaten, daher nur per Paketdienst.",
  pd:"Versand: Paketautomat ab {l}, Paketdienst {c}",pdBig:"Großer Artikel – nur per Paketdienst: {c}",free:"kostenlos ab {f}",
  cart:"Versand: Paketautomat ab {l}, Paketdienst {c}",cartBig:"Im Warenkorb ist ein großer Artikel – nur per Paketdienst: {c}"},
en:{noFit:"does not fit",note:"Your cart has a large item (rod, tent or similar) – it does not fit a parcel locker, so we deliver by courier only.",
  pd:"Delivery: parcel locker from {l}, courier {c}",pdBig:"Large item – courier delivery only: {c}",free:"free from {f}",
  cart:"Delivery: parcel locker from {l}, courier {c}",cartBig:"Your cart has a large item – courier delivery only: {c}"},
ru:{noFit:"не помещается",note:"В корзине крупный товар (удилище, палатка и т. п.) – он не помещается в почтомат, поэтому доставляем только курьером.",
  pd:"Доставка: почтомат от {l}, курьер {c}",pdBig:"Крупный товар – доставка только курьером: {c}",free:"бесплатно от {f}",
  cart:"Доставка: почтомат от {l}, курьер {c}",cartBig:"В корзине крупный товар – доставка только курьером: {c}"},
pl:{noFit:"nie mieści się",note:"W koszyku jest duży produkt (wędka, namiot itp.) – nie mieści się w paczkomacie, dlatego dostarczamy tylko kurierem.",
  pd:"Dostawa: paczkomat od {l}, kurier {c}",pdBig:"Duży produkt – dostawa tylko kurierem: {c}",free:"za darmo od {f}",
  cart:"Dostawa: paczkomat od {l}, kurier {c}",cartBig:"W koszyku jest duży produkt – dostawa tylko kurierem: {c}"}
};
/* Gift vouchers ("dovanų kuponai"): the code field in the order form (POST /api/public/giftcards/check, gift_code in the order), the voucher
   purchase in this same dialog (POST /api/public/giftcards/buy; opened from the promotions strip, the footer link and ?kuponas=1) and the codes
   on the return screen (gift_cards in POST /api/public/orders/status). The order app decides the amounts; the page only shows them. */
const G={
lt:{have:"Turi dovanų kuponą?",codeL:"Dovanų kupono kodas",apply:"Pritaikyti",checking:"Tikrinama…",line:"Dovanų kuponas {c}",applied:"Pritaikytas dovanų kuponas {c}",
  bal:"Likutis {b}, galioja iki {d}",rest:"po užsakymo liks {r}",remove:"Pašalinti",removeL:"Pašalinti dovanų kuponą",due:"Mokėti",
  sendGift:"Užsakyti (apmokėta kuponu)",noteGift:"Visa suma apmokama dovanų kuponu – papildomai mokėti nereikės. Sutartis sudaroma pateikus užsakymą; patvirtinimą atsiųsime el. paštu.",
  paidGiftP:"Užsakymas apmokėtas dovanų kuponu – sutartis sudaryta. Patvirtinimą atsiųsime el. paštu.",giftPart:"Dovanų kuponu apmokėta {x}.",
  t:"Dovanų kuponas",intro:["Elektroninis kuponas: kodą atsiųsime el. paštu ir parodysime po apmokėjimo.","Galioja 12 mėnesių, tinka bet kurioms balticbite.eu prekėms ir jų pristatymui.","Galima naudoti dalimis – nepanaudotas likutis lieka kupono kode iki galiojimo pabaigos.","Į grynuosius pinigus nekeičiamas."],
  amountL:"Kupono vertė",other:"Kita suma",customL:"Suma eurais (nuo 10 iki 500)",qtyL:"Kiekis",buyer:"Pirkėjas",phoneO:"Telefonas (nebūtina)",rcpt:"Gavėjas (nebūtina)",toL:"Kam dovanojama (vardas)",msgL:"Sveikinimas (iki 200 simbolių)",
  send:"Pirkti ir sumokėti",sendB:"Pirkti kuponą",payNote:"Apmokėjimas bankiniu pavedimu. Mokėjimo duomenis parodysime iškart ir atsiųsime el. paštu. Kuponą išsiųsime, kai gausime apmokėjimą.",
  noteOnline:"Būsite nukreipti į saugų Stripe mokėjimo puslapį. Po sėkmingo mokėjimo kuponą parodysime ir atsiųsime el. paštu.",
  okP:"Užsakymą gavome. Kuponą atsiųsime el. paštu, kai gausime apmokėjimą. Mokėjimo duomenys pateikti žemiau ir bus patvirtinimo laiške.",
  cardsT:"Tavo dovanų kuponai",copy:"Kopijuoti kodą",copied:"Nukopijuota",valid:"galioja iki {d}",print:"Atsispausdinti kuponą",cardsMail:"Kuponus taip pat siunčiame el. paštu.",
  cardsWait:"Kupono kodą atsiųsime el. paštu ir parodysime čia, kai tik gausime apmokėjimą.",
  e:{unknown:"Tokio dovanų kupono nėra. Patikrink kodą.",expired:"Šio dovanų kupono galiojimas baigėsi.",used:"Šis dovanų kuponas jau panaudotas – likutis 0 €.",inactive:"Šis dovanų kuponas dar neaktyvus – jis įsigalioja gavus apmokėjimą.",
    format:"Įvesk kupono kodą, pvz. BB-7K3P-Q9XM.",fail:"Nepavyko patikrinti kupono. Bandyk dar kartą.",
    amount:"Pasirink kupono vertę: nuo 10 iki 500 € (sveikais eurais).",qty:"Kiekis – nuo 1 iki 10.",contact:"Nurodyk vardą ir el. paštą.",long:"Gavėjo vardas – iki 80, sveikinimas – iki 200 simbolių."}},
de:{have:"Hast du einen Geschenkgutschein?",codeL:"Gutscheincode",apply:"Einlösen",checking:"Wird geprüft…",line:"Geschenkgutschein {c}",applied:"Geschenkgutschein {c} eingelöst",
  bal:"Guthaben {b}, gültig bis {d}",rest:"nach der Bestellung bleiben {r}",remove:"Entfernen",removeL:"Geschenkgutschein entfernen",due:"Zu zahlen",
  sendGift:"Zahlungspflichtig bestellen (mit Gutschein bezahlt)",noteGift:"Der gesamte Betrag wird mit dem Geschenkgutschein bezahlt – du musst nichts weiter zahlen. Der Vertrag kommt mit Absenden der Bestellung zustande; die Bestätigung senden wir per E-Mail.",
  paidGiftP:"Die Bestellung ist mit dem Geschenkgutschein bezahlt – der Vertrag ist zustande gekommen. Die Bestätigung senden wir per E-Mail.",giftPart:"Mit Geschenkgutschein bezahlt: {x}.",
  t:"Geschenkgutschein",intro:["Elektronischer Gutschein: Den Code senden wir per E-Mail und zeigen ihn nach der Zahlung an.","12 Monate gültig, für alle Artikel auf balticbite.eu und deren Versand.","In Teilbeträgen einlösbar – das Restguthaben bleibt bis zum Ablauf auf dem Code.","Keine Barauszahlung."],
  amountL:"Gutscheinwert",other:"Anderer Betrag",customL:"Betrag in Euro (10 bis 500)",qtyL:"Anzahl",buyer:"Käufer",phoneO:"Telefon (optional)",rcpt:"Beschenkte Person (optional)",toL:"Name der beschenkten Person",msgL:"Grußtext (bis 200 Zeichen)",
  send:"Zahlungspflichtig bestellen",sendB:"Zahlungspflichtig bestellen",payNote:"Zahlung per Banküberweisung. Die Zahlungsdaten zeigen wir sofort an und senden sie per E-Mail. Den Gutschein senden wir nach Zahlungseingang.",
  noteOnline:"Sie werden zur sicheren Zahlungsseite von Stripe weitergeleitet. Nach erfolgreicher Zahlung zeigen wir den Gutschein an und senden ihn per E-Mail.",
  okP:"Wir haben deine Bestellung erhalten. Den Gutschein senden wir per E-Mail, sobald die Zahlung eingegangen ist. Die Zahlungsdaten stehen unten und folgen auch in der Bestätigungs-E-Mail.",
  cardsT:"Deine Geschenkgutscheine",copy:"Code kopieren",copied:"Kopiert",valid:"gültig bis {d}",print:"Gutschein drucken",cardsMail:"Die Gutscheine senden wir auch per E-Mail.",
  cardsWait:"Den Gutscheincode senden wir per E-Mail und zeigen ihn hier an, sobald die Zahlung eingegangen ist.",
  e:{unknown:"Diesen Gutscheincode gibt es nicht. Bitte prüfen.",expired:"Dieser Geschenkgutschein ist abgelaufen.",used:"Dieser Geschenkgutschein ist bereits aufgebraucht (Guthaben 0 €).",inactive:"Dieser Geschenkgutschein ist noch nicht aktiv – er gilt ab Zahlungseingang.",
    format:"Bitte den Gutscheincode eingeben, z. B. BB-7K3P-Q9XM.",fail:"Der Gutschein konnte nicht geprüft werden. Bitte erneut versuchen.",
    amount:"Bitte einen Gutscheinwert von 10 bis 500 € (ganze Euro) wählen.",qty:"Anzahl: 1 bis 10.",contact:"Bitte Name und E-Mail angeben.",long:"Name bis 80, Grußtext bis 200 Zeichen."}},
en:{have:"Have a gift voucher?",codeL:"Gift voucher code",apply:"Apply",checking:"Checking…",line:"Gift voucher {c}",applied:"Gift voucher {c} applied",
  bal:"Balance {b}, valid until {d}",rest:"{r} will remain after this order",remove:"Remove",removeL:"Remove gift voucher",due:"To pay",
  sendGift:"Place order (paid by voucher)",noteGift:"The full amount is paid with the gift voucher – nothing else to pay. The contract is concluded when you place the order; we will confirm it by email.",
  paidGiftP:"Your order is paid with the gift voucher – the contract is concluded. We will send a confirmation by email.",giftPart:"Paid with gift voucher: {x}.",
  t:"Gift voucher",intro:["Electronic voucher: we email the code and show it after payment.","Valid for 12 months, for any products on balticbite.eu and their delivery.","Can be used in parts – the remaining balance stays on the code until it expires.","Cannot be exchanged for cash."],
  amountL:"Voucher value",other:"Other amount",customL:"Amount in euros (10 to 500)",qtyL:"Quantity",buyer:"Buyer",phoneO:"Phone (optional)",rcpt:"Recipient (optional)",toL:"Recipient's name",msgL:"Greeting (up to 200 characters)",
  send:"Buy and pay",sendB:"Buy voucher",payNote:"Payment by bank transfer. We show the payment details right away and email them to you. We send the voucher once payment is received.",
  noteOnline:"You will be redirected to Stripe's secure payment page. After the payment succeeds we show the voucher and email it to you.",
  okP:"We have received your order. We will email the voucher once payment is received. The payment details are shown below and will also be in the confirmation email.",
  cardsT:"Your gift vouchers",copy:"Copy code",copied:"Copied",valid:"valid until {d}",print:"Print voucher",cardsMail:"We also send the vouchers by email.",
  cardsWait:"We will email the voucher code and show it here as soon as payment is received.",
  e:{unknown:"This gift voucher code doesn't exist. Please check it.",expired:"This gift voucher has expired.",used:"This gift voucher has already been used up (balance €0).",inactive:"This gift voucher is not active yet – it becomes valid once payment is received.",
    format:"Enter the voucher code, e.g. BB-7K3P-Q9XM.",fail:"We couldn't check the voucher. Please try again.",
    amount:"Choose a voucher value from €10 to €500 (whole euros).",qty:"Quantity: 1 to 10.",contact:"Enter your name and email.",long:"Name up to 80, greeting up to 200 characters."}},
ru:{have:"Есть подарочный сертификат?",codeL:"Код подарочного сертификата",apply:"Применить",checking:"Проверка…",line:"Подарочный сертификат {c}",applied:"Применён подарочный сертификат {c}",
  bal:"Остаток {b}, действует до {d}",rest:"после заказа останется {r}",remove:"Удалить",removeL:"Удалить подарочный сертификат",due:"К оплате",
  sendGift:"Заказать (оплачено сертификатом)",noteGift:"Вся сумма оплачивается подарочным сертификатом – доплачивать ничего не нужно. Договор заключается при оформлении заказа; подтверждение пришлём по эл. почте.",
  paidGiftP:"Заказ оплачен подарочным сертификатом – договор заключён. Подтверждение пришлём по эл. почте.",giftPart:"Оплачено подарочным сертификатом: {x}.",
  t:"Подарочный сертификат",intro:["Электронный сертификат: код пришлём по эл. почте и покажем после оплаты.","Действует 12 месяцев, на любые товары balticbite.eu и их доставку.","Можно использовать частями – остаток сохраняется на коде до окончания срока.","Не обменивается на наличные."],
  amountL:"Номинал",other:"Другая сумма",customL:"Сумма в евро (от 10 до 500)",qtyL:"Количество",buyer:"Покупатель",phoneO:"Телефон (необязательно)",rcpt:"Получатель (необязательно)",toL:"Имя получателя",msgL:"Поздравление (до 200 символов)",
  send:"Купить и оплатить",sendB:"Купить сертификат",payNote:"Оплата банковским переводом. Платёжные данные покажем сразу и пришлём по эл. почте. Сертификат отправим после поступления оплаты.",
  noteOnline:"Вы будете перенаправлены на защищённую страницу оплаты Stripe. После успешной оплаты покажем сертификат и пришлём его по эл. почте.",
  okP:"Мы получили ваш заказ. Сертификат пришлём по эл. почте после поступления оплаты. Платёжные данные указаны ниже и будут в письме с подтверждением.",
  cardsT:"Ваши подарочные сертификаты",copy:"Копировать код",copied:"Скопировано",valid:"действует до {d}",print:"Распечатать сертификат",cardsMail:"Сертификаты также отправляем по эл. почте.",
  cardsWait:"Код сертификата пришлём по эл. почте и покажем здесь, как только поступит оплата.",
  e:{unknown:"Такого подарочного сертификата нет. Проверьте код.",expired:"Срок действия этого подарочного сертификата истёк.",used:"Этот подарочный сертификат уже использован (остаток 0 €).",inactive:"Этот подарочный сертификат ещё не активен – он вступит в силу после оплаты.",
    format:"Введите код сертификата, напр. BB-7K3P-Q9XM.",fail:"Не удалось проверить сертификат. Попробуйте ещё раз.",
    amount:"Выберите номинал от 10 до 500 € (целые евро).",qty:"Количество: от 1 до 10.",contact:"Укажите имя и эл. почту.",long:"Имя – до 80, поздравление – до 200 символов."}},
pl:{have:"Masz bon podarunkowy?",codeL:"Kod bonu podarunkowego",apply:"Zastosuj",checking:"Sprawdzanie…",line:"Bon podarunkowy {c}",applied:"Zastosowano bon podarunkowy {c}",
  bal:"Saldo {b}, ważny do {d}",rest:"po zamówieniu zostanie {r}",remove:"Usuń",removeL:"Usuń bon podarunkowy",due:"Do zapłaty",
  sendGift:"Zamawiam (opłacone bonem)",noteGift:"Cała kwota jest opłacana bonem podarunkowym – nie musisz nic dopłacać. Umowa zostaje zawarta z chwilą złożenia zamówienia; potwierdzenie wyślemy e-mailem.",
  paidGiftP:"Zamówienie opłacone bonem podarunkowym – umowa została zawarta. Potwierdzenie wyślemy e-mailem.",giftPart:"Opłacono bonem podarunkowym: {x}.",
  t:"Bon podarunkowy",intro:["Bon elektroniczny: kod wyślemy e-mailem i pokażemy po opłaceniu.","Ważny 12 miesięcy, na dowolne produkty z balticbite.eu i ich dostawę.","Można wykorzystywać w częściach – pozostałe saldo zostaje na kodzie do końca ważności.","Nie podlega wymianie na gotówkę."],
  amountL:"Wartość bonu",other:"Inna kwota",customL:"Kwota w euro (od 10 do 500)",qtyL:"Ilość",buyer:"Kupujący",phoneO:"Telefon (opcjonalnie)",rcpt:"Obdarowany (opcjonalnie)",toL:"Imię obdarowanego",msgL:"Życzenia (do 200 znaków)",
  send:"Kupuję i płacę",sendB:"Kup bon",payNote:"Płatność przelewem bankowym. Dane do płatności pokażemy od razu i wyślemy e-mailem. Bon wyślemy po zaksięgowaniu wpłaty.",
  noteOnline:"Zostaniesz przekierowany na bezpieczną stronę płatności Stripe. Po udanej płatności pokażemy bon i wyślemy go e-mailem.",
  okP:"Otrzymaliśmy zamówienie. Bon wyślemy e-mailem po zaksięgowaniu wpłaty. Dane do płatności są poniżej i znajdą się też w e-mailu z potwierdzeniem.",
  cardsT:"Twoje bony podarunkowe",copy:"Kopiuj kod",copied:"Skopiowano",valid:"ważny do {d}",print:"Wydrukuj bon",cardsMail:"Bony wysyłamy też e-mailem.",
  cardsWait:"Kod bonu wyślemy e-mailem i pokażemy tutaj, gdy tylko wpłata dotrze.",
  e:{unknown:"Taki bon podarunkowy nie istnieje. Sprawdź kod.",expired:"Ten bon podarunkowy stracił ważność.",used:"Ten bon podarunkowy został już wykorzystany (saldo 0 €).",inactive:"Ten bon podarunkowy nie jest jeszcze aktywny – zacznie obowiązywać po zaksięgowaniu wpłaty.",
    format:"Wpisz kod bonu, np. BB-7K3P-Q9XM.",fail:"Nie udało się sprawdzić bonu. Spróbuj ponownie.",
    amount:"Wybierz wartość bonu od 10 do 500 € (pełne euro).",qty:"Ilość: od 1 do 10.",contact:"Podaj imię i e-mail.",long:"Imię do 80, życzenia do 200 znaków."}}
};
const gt=()=>G[BB.lang()]||G.en;
/* Discount codes (e.g. NAUJI2027) share the voucher field: a BB-XXXX-XXXX code is a gift voucher, anything else is checked as a discount code
   (POST /api/public/promo/check {code, items, email, market} -> {valid, code, discount_cents, skipped} | {valid:false, reason, min_cents}). */
const P={
lt:{haveP:"Turi nuolaidos kodą?",codeP:"Nuolaidos kodas",have:"Turi nuolaidos kodą ar dovanų kuponą?",codeL:"Nuolaidos kodas arba dovanų kupono kodas",ph:"pvz. NAUJI2027",line:"Nuolaida ({c})",applied:"Pritaikytas nuolaidos kodas {c}",skip:"Kai kurioms krepšelio prekėms (akcijos prekėms arba prekėms, kurių kaina neleidžia nuolaidos) nuolaida netaikoma.",part:"Pritaikyta nuolaida {x}.",
  e:{unknown:"Tokio nuolaidos ar dovanų kupono kodo nėra. Patikrink kodą.",inactive:"Šis nuolaidos kodas nebegalioja.",not_started:"Šis nuolaidos kodas dar negalioja.",expired:"Šio nuolaidos kodo galiojimas baigėsi.",used_up:"Šis nuolaidos kodas jau išnaudotas.",used_by_you:"Šį nuolaidos kodą jau panaudojai.",min:"Nuolaidos kodas taikomas, kai prekių suma ne mažesnė nei {m}.",none:"Šioms prekėms nuolaidos kodas netaikomas (akcijos prekės jau su nuolaida).",none_loss:"Laimėtojo kodas šiam krepšeliui netaikomas: prekių kaina per maža nuolaidai. Pridėk daugiau prekių – kodas lieka galioti."}},
de:{haveP:"Rabattcode?",codeP:"Rabattcode",have:"Rabattcode oder Gutschein?",codeL:"Rabattcode oder Gutscheincode",ph:"z. B. NAUJI2027",line:"Rabatt ({c})",applied:"Rabattcode {c} angewendet",skip:"Für einige Artikel im Warenkorb gilt der Rabatt nicht (Aktionsartikel oder Artikel, deren Preis keinen Rabatt zulässt).",part:"Rabatt angewendet: {x}.",
  e:{unknown:"Diesen Rabatt- oder Gutscheincode gibt es nicht. Bitte prüfen.",inactive:"Dieser Rabattcode gilt nicht mehr.",not_started:"Dieser Rabattcode gilt noch nicht.",expired:"Dieser Rabattcode ist abgelaufen.",used_up:"Dieser Rabattcode ist aufgebraucht.",used_by_you:"Sie haben diesen Rabattcode bereits verwendet.",min:"Der Rabattcode gilt ab einem Warenwert von {m}.",none:"Für diese Artikel gilt der Rabattcode nicht (Aktionsartikel sind bereits reduziert).",none_loss:"Der Gewinncode gilt für diesen Warenkorb nicht: Der Preis der Artikel ist für einen Rabatt zu niedrig. Fügen Sie weitere Artikel hinzu – der Code bleibt gültig."}},
en:{haveP:"Have a discount code?",codeP:"Discount code",have:"Have a discount code or gift voucher?",codeL:"Discount code or gift voucher code",ph:"e.g. NAUJI2027",line:"Discount ({c})",applied:"Discount code {c} applied",skip:"The discount does not apply to some items in the basket (sale items or items whose price does not allow a discount).",part:"Discount applied: {x}.",
  e:{unknown:"This discount or gift voucher code doesn't exist. Please check it.",inactive:"This discount code is no longer valid.",not_started:"This discount code is not valid yet.",expired:"This discount code has expired.",used_up:"This discount code has been used up.",used_by_you:"You have already used this discount code.",min:"The discount code applies from an items total of {m}.",none:"The discount code does not apply to these items (sale items are already reduced).",none_loss:"The prize code does not apply to this basket: the items are priced too low for a discount. Add more items – the code stays valid."}},
ru:{haveP:"Есть промокод?",codeP:"Промокод",have:"Есть промокод или подарочный сертификат?",codeL:"Промокод или код сертификата",ph:"напр. NAUJI2027",line:"Скидка ({c})",applied:"Промокод {c} применён",skip:"На некоторые товары в корзине скидка не распространяется (акционные товары или товары, цена которых не позволяет скидку).",part:"Применена скидка {x}.",
  e:{unknown:"Такого промокода или сертификата нет. Проверьте код.",inactive:"Этот промокод больше не действует.",not_started:"Этот промокод ещё не действует.",expired:"Срок действия промокода истёк.",used_up:"Этот промокод уже исчерпан.",used_by_you:"Вы уже использовали этот промокод.",min:"Промокод действует при сумме товаров от {m}.",none:"На эти товары промокод не распространяется (акционные товары уже со скидкой).",none_loss:"Призовой код не действует для этой корзины: цена товаров слишком мала для скидки. Добавьте ещё товары – код остаётся действительным."}},
pl:{haveP:"Masz kod rabatowy?",codeP:"Kod rabatowy",have:"Masz kod rabatowy lub bon?",codeL:"Kod rabatowy lub kod bonu",ph:"np. NAUJI2027",line:"Rabat ({c})",applied:"Zastosowano kod rabatowy {c}",skip:"Rabat nie obejmuje niektórych produktów w koszyku (produktów w promocji lub produktów, których cena nie pozwala na rabat).",part:"Zastosowano rabat {x}.",
  e:{unknown:"Taki kod rabatowy lub bon nie istnieje. Sprawdź kod.",inactive:"Ten kod rabatowy już nie obowiązuje.",not_started:"Ten kod rabatowy jeszcze nie obowiązuje.",expired:"Ten kod rabatowy wygasł.",used_up:"Ten kod rabatowy został wykorzystany.",used_by_you:"Ten kod rabatowy został już przez Ciebie użyty.",min:"Kod rabatowy obowiązuje od wartości produktów {m}.",none:"Kod rabatowy nie obejmuje tych produktów (produkty w promocji są już przecenione).",none_loss:"Kod nagrody nie dotyczy tego koszyka: cena produktów jest zbyt niska na rabat. Dodaj więcej produktów – kod pozostaje ważny."}}
};
const pt=()=>P[BB.lang()]||P.en;
const cartSig=ls=>ls.map(l=>l.sku+"*"+l.qty).join(",");
const promoPartHTML=c=>Number.isInteger(c)&&c>0?`<p class="note">${esc(pt().part.replace("{x}",eur(c)))}</p>`:"";
const bx=()=>B[BB.lang()]||B.en;
/* small cart (LT): items below small_lt_cents -> + small_fee_cents on delivery (no order minimum). BS – product line suffix, BN – order form note */
const BS={lt:"užsakymui iki {m} +{f}",de:"Bestellung unter {m}: +{f}",en:"orders under {m}: +{f}",ru:"заказ до {m}: +{f}",pl:"zamówienie poniżej {m}: +{f}"};
const BN={lt:"Užsakymui iki {m} prie pristatymo pridedama {f}. Pridėk prekių dar už {x} – pristatymas atpigs.",
  de:"Bei Bestellungen unter {m} kommen {f} zum Versand hinzu. Noch {x} – dann entfällt der Aufschlag.",
  en:"Orders under {m} add {f} to delivery. Add {x} more and delivery gets cheaper.",
  ru:"Для заказа до {m} к доставке добавляется {f}. Добавьте ещё {x} – и доставка подешевеет.",
  pl:"Przy zamówieniu poniżej {m} do dostawy doliczamy {f}. Dodaj jeszcze {x}, a dostawa stanieje."};
/* {lim, fee} from /api/public/shipping (or /api/public/config LT); null = not used */
function smallCfg(){if(MK()!=="LT")return null;
  const lt=cfg&&cfg.LT,lim=ship&&Number.isInteger(ship.smallC)?ship.smallC:lt&&Number.isInteger(lt.small_cents)?lt.small_cents:0,
    fee=ship&&Number.isInteger(ship.smallFee)?ship.smallFee:lt&&Number.isInteger(lt.small_fee_cents)?lt.small_fee_cents:0;
  return lim>0&&fee>0?{lim,fee}:null}
const smallFee=items=>{const c=smallCfg();return c&&items<c.lim?c.fee:0};
const hs=()=>H[BB.lang()]||H.en;
const s=()=>S[BB.lang()]||S.en;
const xs=()=>X[BB.lang()]||X.en;
/* "Remind me once" checkbox under the e-mail field (unticked by default). The admin keeps its own copy of these texts as the consent record
   (server/reminders.js CART_CONSENT) – change both together. */
const REMT={
lt:{cb:"Priminkite man vieną kartą el. paštu, jei nebaigsiu užsakymo",priv:"Privatumo politika"},
de:{cb:"Erinnern Sie mich einmal per E-Mail, falls ich die Bestellung nicht abschließe",priv:"Datenschutzerklärung"},
en:{cb:"Remind me once by email if I don’t finish my order",priv:"Privacy policy"},
ru:{cb:"Напомните мне один раз по эл. почте, если я не завершу заказ",priv:"Политика конфиденциальности"},
pl:{cb:"Przypomnijcie mi raz e-mailem, jeśli nie dokończę zamówienia",priv:"Polityka prywatności"}};
const rt=()=>REMT[BB.lang()]||REMT.en;
/* "Send me offers" checkbox under the e-mail (unticked by default; shown when the order app supports it and this browser has not signed up yet).
   Sent once the box is ticked and the e-mail is complete – also when the order is not finished; the address still has to be confirmed by a link
   (akcijos-pastu.js BBak.join). The admin keeps the same texts as the consent record (server/offers.js OFFER_BOX) – change both together. */
const OFT={
lt:{cb:"Noriu gauti BalticBite (MB „Baltgate“) akcijas, pasiūlymus ir žvejybos naujienas el. paštu. Atsisakyti galiu bet kada.",fb:"Sek mus „Facebook“ – ten akcijos ir žvejybos naujienos",go:"Sekti „Facebook“"},
en:{cb:"I want to receive BalticBite (MB „Baltgate“) offers, deals and fishing news by e-mail. I can unsubscribe at any time.",fb:"Follow us on Facebook for offers and fishing news",go:"Follow on Facebook"},
ru:{cb:"Хочу получать акции, предложения и рыболовные новости BalticBite (MB „Baltgate“) по эл. почте. Отписаться можно в любое время.",fb:"Подпишитесь на нас в Facebook: акции и рыболовные новости",go:"Подписаться в Facebook"},
pl:{cb:"Chcę otrzymywać promocje, oferty i nowości wędkarskie BalticBite (MB „Baltgate“) e-mailem. Mogę zrezygnować w każdej chwili.",fb:"Obserwuj nas na Facebooku: promocje i nowości wędkarskie",go:"Obserwuj na Facebooku"},
de:{cb:"Ich möchte Angebote, Aktionen und Angel-News von BalticBite (MB „Baltgate“) per E-Mail erhalten. Ich kann mich jederzeit abmelden.",fb:"Folge uns auf Facebook: Angebote und Angel-News",go:"Auf Facebook folgen"}};
const oft=()=>OFT[BB.lang()]||OFT.en;
let ofOn=false,ofSent="";
const ofShow=()=>!!(cfg&&cfg.offers_on===true&&window.BBak&&(ofOn||!window.BBak.joined()));
function ofSend(email){
  const em=String(email||"").trim().toLowerCase();
  if(!ofOn||!ofShow()||em===ofSent||!REM_EM.test(em)||em.length>160)return;
  ofSent=em;window.BBak.join(em,"apmokejimas").catch(()=>{ofSent=""});
}
/* ---------- gift from 100 € (order app config "dov": {on,min_cents,suit_cents,to,draw}; LT market only) ----------
   Items from min_cents -> 2 spinners; a suit from suit_cents -> an ice rod. Only for people who follow the shop on Facebook: the buyer types the
   Facebook name, the owner checks it in admin before the gift is added. Not together with a discount code. The order app decides (server/dovana.js).
   Full rules (Lithuanian): /dovanos-taisykles/ – the dates and the 30 participants there must match. Sharing is NOT a condition (Meta rules). */
const DOV_URL="/dovanos-taisykles/",DOV_FB="https://www.facebook.com/profile.php?id=61597298706166";
const DT={
lt:{g:{blizges:"2 blizgės",meskere:"žieminė meškerė"},left:"Iki dovanos (2 blizgės) liko {x}",has:"Dovana: {g} – sekantiems mus „Facebook“",no:"su nuolaidos kodu nesumuojama",pd:"Perkant šią prekę iki {d} dovana – {g} (sekantiems mus „Facebook“)",leg:"🎁 Dovana: {g}",p:"Dovana tik tiems, kas seka BalticBite „Facebook“. Paspausk „Sekti“ ir įrašyk savo vardą – patikrinsime ir įdėsime dovaną į siuntą.",go:"Sekti „Facebook“",f:"Tavo vardas „Facebook“ (nebūtina)",code:"Su nuolaidos kodu dovana neteikiama. Jei nori dovanos – išimk kodą.",dr:"Kartu dalyvausi burtuose {w}: prizas – 145 € vertės spiningas. Burtai vyksta, jei yra bent 30 dalyvių.",rl:"Skaityti taisykles",ok:"🎁 Dovana ({g}): patikrinsime, ar seki mus „Facebook“, ir įdėsime į siuntą."},
en:{g:{blizges:"2 lures",meskere:"an ice fishing rod"},left:"{x} more to get a gift (2 lures)",has:"Gift: {g} – for our Facebook followers",no:"not combined with a discount code",pd:"Buy this by {d} and get a gift – {g} (for our Facebook followers)",leg:"🎁 Gift: {g}",p:"The gift is only for people who follow BalticBite on Facebook. Follow us and enter your Facebook name – we will check it and add the gift to your parcel.",go:"Follow on Facebook",f:"Your Facebook name (optional)",code:"No gift with a discount code. Remove the code if you prefer the gift.",dr:"You also enter the draw on {w}: a spinning rod worth €145. The draw takes place if there are at least 30 participants.",rl:"Read the rules (in Lithuanian)",ok:"🎁 Gift ({g}): we will check that you follow us on Facebook and add it to your parcel."},
ru:{g:{blizges:"2 блесны",meskere:"зимняя удочка"},left:"До подарка (2 блесны) осталось {x}",has:"Подарок: {g} – для подписчиков в Facebook",no:"не суммируется с кодом скидки",pd:"При покупке этого товара до {d} – подарок: {g} (для подписчиков в Facebook)",leg:"🎁 Подарок: {g}",p:"Подарок только для подписчиков BalticBite в Facebook. Подпишитесь и укажите своё имя в Facebook – мы проверим и положим подарок в посылку.",go:"Подписаться в Facebook",f:"Ваше имя в Facebook (необязательно)",code:"С кодом скидки подарок не предоставляется. Хотите подарок – уберите код.",dr:"Вы также участвуете в розыгрыше {w}: спиннинг за 145 €. Розыгрыш состоится, если участников не менее 30.",rl:"Читать правила (на литовском)",ok:"🎁 Подарок ({g}): мы проверим подписку в Facebook и положим его в посылку."},
pl:{g:{blizges:"2 błystki",meskere:"wędka podlodowa"},left:"Do prezentu (2 błystki) brakuje {x}",has:"Prezent: {g} – dla obserwujących nas na Facebooku",no:"nie łączy się z kodem rabatowym",pd:"Kup ten produkt do {d}, a dostaniesz prezent: {g} (dla obserwujących nas na Facebooku)",leg:"🎁 Prezent: {g}",p:"Prezent tylko dla osób obserwujących BalticBite na Facebooku. Zaobserwuj nas i wpisz swoje imię z Facebooka – sprawdzimy i dołożymy prezent do paczki.",go:"Obserwuj na Facebooku",f:"Twoje imię na Facebooku (opcjonalnie)",code:"Z kodem rabatowym prezent nie przysługuje. Jeśli wolisz prezent, usuń kod.",dr:"Bierzesz też udział w losowaniu {w}: spinning o wartości 145 €. Losowanie odbędzie się, jeśli będzie co najmniej 30 uczestników.",rl:"Czytaj regulamin (po litewsku)",ok:"🎁 Prezent ({g}): sprawdzimy, czy obserwujesz nas na Facebooku, i dołożymy go do paczki."},
de:{g:{blizges:"2 Blinker",meskere:"eine Eisangelrute"},left:"Noch {x} bis zum Geschenk (2 Blinker)",has:"Geschenk: {g} – für unsere Facebook-Follower",no:"nicht mit Rabattcode kombinierbar",pd:"Beim Kauf dieses Artikels bis {d} gibt es ein Geschenk: {g} (für unsere Facebook-Follower)",leg:"🎁 Geschenk: {g}",p:"Das Geschenk gibt es nur für Follower von BalticBite auf Facebook. Folge uns und trage deinen Facebook-Namen ein – wir prüfen das und legen das Geschenk ins Paket.",go:"Auf Facebook folgen",f:"Dein Facebook-Name (freiwillig)",code:"Mit Rabattcode gibt es kein Geschenk. Entferne den Code, wenn du das Geschenk möchtest.",dr:"Du nimmst auch an der Verlosung am {w} teil: eine Spinnrute im Wert von 145 €. Sie findet ab 30 Teilnehmern statt.",rl:"Regeln lesen (auf Litauisch)",ok:"🎁 Geschenk ({g}): Wir prüfen, ob du uns auf Facebook folgst, und legen es ins Paket."}};
const dt=()=>DT[BB.lang()]||DT.en;
function dovC(){const d=cfg&&cfg.dov;return d&&d.on===true&&MK()==="LT"&&Number.isInteger(d.min_cents)&&d.min_cents>0&&Number.isInteger(d.suit_cents)&&/^\d{4}-\d\d-\d\d$/.test(d.to||"")?d:null}
/* "" | "blizges" | "meskere" – the same rule as the order app */
function dovKind(ls){const d=dovC();if(!d||!ls.length)return"";
  if(d.suit_cents&&ls.some(l=>/kostium/i.test(l.lt)&&l.cents>=d.suit_cents))return"meskere";
  return ls.reduce((a,l)=>a+l.cents*l.qty,0)>=d.min_cents?"blizges":""}
function dovDay(x){try{return new Intl.DateTimeFormat(BB.lang()==="en"?"en-GB":BB.lang(),{day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(x+"T12:00:00Z"))}catch(e){return x}}
/* the big strip above the shop's first screen (index.html #dovBan): short invitation only, the rules stay in the footer link */
const DOVB={lt:["Pirk už {x}","ir dalyvauk žaidime","Laimėk 145 € vertės spiningą"],en:["Spend {x}","and join the game","Win a spinning rod worth €145"],
  ru:["Купи на {x}","и участвуй в игре","Выиграй спиннинг за 145 €"],pl:["Kup za {x}","i weź udział w grze","Wygraj spinning o wartości 145 €"],de:["Kaufe für {x}","und spiel mit","Gewinne eine Spinnrute im Wert von 145 €"]};
function dovBan(){const e=document.getElementById("dovBan");if(!e)return;const d=dovC(),t=DOVB[BB.lang()]||DOVB.en;
  if(!d||!d.draw){e.hidden=true;return}
  e.innerHTML=`<div class="di" aria-hidden="true"></div><div class="wrap"><strong>${esc(t[0].replace("{x}",Math.round(d.min_cents/100)+" €"))} <em>${esc(t[1])}</em></strong><span class="dw">${esc(t[2])}</span></div>`;e.hidden=false}
const dovT=(t,k)=>t.replace("{g}",dt().g[k]);
function dovForm(ls,code){const k=dovKind(ls);if(!k)return"";const t=dt(),d=dovC();
  return `<fieldset class="dov"><legend>${esc(dovT(t.leg,k))}</legend>${code?`<p class="note">${esc(t.code)}</p>`:`<p class="note">${esc(t.p)}</p>
    <a class="btn btn-g" href="${DOV_FB}" target="_blank" rel="noopener">${esc(t.go)}</a>
    <label class="f"><span>${esc(t.f)}</span><input type="text" name="dov_fb" maxlength="80" autocomplete="off" value="${esc(draft.dov_fb||"")}"></label>`}
    <p class="note sm">${!code&&d.draw?esc(t.dr.replace("{w}",dovDay(d.draw)))+" ":""}<a class="lnk" href="${DOV_URL}" target="_blank" rel="noopener">${esc(t.rl)}</a></p></fieldset>`}
const dovOk=k=>k&&dt().g[k]?`<p class="note">${esc(dovT(dt().ok,k))}</p>`:"";
/* product window: a line under the delivery line when this product alone brings the gift (the cheapest variant counts) */
function dovPd(p){
  const e=xmasEl("coDovPd","coShipPd");if(!e)return;const d=dovC();
  const c=p&&d?p.v.filter(v=>["out","vote"].indexOf(String(v[5]||""))<0).map(v=>Math.round(BB.vprice(v)*100)).filter(x=>x>0):[];
  const k=c.length?dovKind([{lt:String((p.lt||{}).n||""),cents:Math.min.apply(null,c),qty:1}]):"";
  e.hidden=!k;e.innerHTML=k?`<span>🎁 ${esc(dovT(dt().pd,k).replace("{d}",dovDay(d.to)))}</span>`:"";
}
/* thank-you screens: a link to follow the shop on Facebook */
function fbMount(){
  const box=$("#coF .ok");if(!box||box.querySelector(".fbf"))return;
  const d=document.createElement("div");d.className="fbf";
  d.innerHTML=`<p>${esc(oft().fb)}</p><a class="btn btn-g" href="https://www.facebook.com/profile.php?id=61597298706166" target="_blank" rel="noopener">${esc(oft().go)}</a>`;
  box.appendChild(d);
}
const sendTxt=()=>online()?s().send:xs().sendB;
const MK=()=>BB.market()==="de"?"DE":"LT";
/* DE užsakymus savininkas įjungia admin nustatymuose (orders_de_open) – iki LUCID registracijos jie sustabdyti: DE rinkoje prekes ir kainas matyti galima, užsakyti – ne.
   Senas admin be cfg.DE.open laukelio = neblokuojama. */
const deOff=()=>!!(cfg&&MK()==="DE"&&cfg.DE&&cfg.DE.open===false);
const isOpen=()=>!!(cfg&&cfg.open&&!deOff());

/* ---------- styles (site tokens) ---------- */
const css=document.createElement("style");
css.textContent=`
#co{position:fixed;inset:0 0 0 auto;margin:0;width:min(520px,100vw);height:100%;max-height:100%;border-left:1px solid var(--line);box-shadow:-24px 0 60px -30px rgba(0,0,0,.35)}
#co[open]{animation:sheet-in 180ms var(--ease)}
#co .co-head{display:flex;align-items:center;gap:10px;padding:18px 64px 14px 16px;border-bottom:1px solid var(--line)}
#co .co-head h2{font:600 26px/1 var(--fh);letter-spacing:.01em;margin:0}
#co .co-bk{width:40px;height:40px;display:grid;place-items:center;border:0;background:transparent;color:var(--ink);border-radius:var(--r)}
#co .co-body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:8px 24px 24px}
#co fieldset{border:0;margin:0;padding:0}
#co legend,#co h3{font:600 13px/1 var(--fb);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);margin:22px 0 10px;padding:0}
#co .f{display:block;margin:0 0 12px}
#co .f>span{display:block;font-size:14px;color:var(--ink-2);margin-bottom:5px}
#co input[type=text],#co input[type=email],#co input[type=tel],#co textarea{display:block;width:100%;min-height:46px;padding:10px 12px;border:1px solid var(--field);border-radius:3px;background:var(--surface);color:var(--ink);font:400 16px/1.3 var(--fb)}
#co textarea{min-height:76px;resize:vertical}
#co input:focus,#co textarea:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#co .row2{display:grid;grid-template-columns:2fr 1fr;gap:10px}
#co .opt{display:flex;align-items:center;gap:12px;min-height:50px;padding:10px 14px;border:1px solid var(--line-2);border-radius:3px;margin-bottom:8px;cursor:pointer}
#co .opt:has(input:checked){border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#co .opt b{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums}
#co .opt.off{opacity:.5;cursor:not-allowed}
#co .opt.off b{font-weight:400;font-size:14px}
.co-shipinfo{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--ink-2);margin:12px 0 0;line-height:1.4}
.co-shipinfo .ui{width:17px;height:17px;flex:none}
#slot-cart>.co-shipinfo{order:-1;padding:0 24px 12px}
.co-xmas{margin-top:6px}
#slot-cart>.co-xmas{margin-top:0}
.co-xmas .lnk{font:inherit;font-weight:600}
#coGoal{display:grid;gap:4px;margin:0 0 8px}
#coGoal[hidden]{display:none}
#coGoal p{display:flex;align-items:flex-start;gap:8px;margin:0;font-size:13.5px;line-height:1.4;color:var(--ink-2)}
#coGoal p .ui{width:16px;height:16px;flex:none;margin-top:1px}
#coGoal b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
#coGoal .co-gn{color:var(--ink-3)}
@media print{#coGoal{display:none!important}}
#coWin{margin:0 0 8px}#coWin[hidden],#coWinF[hidden]{display:none!important}
#coWin p{display:flex;align-items:flex-start;gap:8px;margin:0;font-size:13.5px;line-height:1.4;color:var(--ink-2)}
#coWin .lnk,#coWinF .lnk{font:inherit;white-space:nowrap}
@media print{#coWin,#coWinF{display:none!important}}
#co .opt input,#co .acc input{width:20px;height:20px;accent-color:var(--accent);flex:none;margin:0}
#co .lks{max-height:280px;overflow:auto;overscroll-behavior:contain;margin:0 0 8px}
#co .lk span{display:block;min-width:0}#co .lk small{display:block;font-size:13px;color:var(--ink-3)}
#co input[disabled]{opacity:1;background:var(--bg-2);color:var(--ink-2);cursor:not-allowed}
#co .sum{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
#co .sum li{display:flex;gap:12px;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line);font-size:14.5px}
#co .sum li span{color:var(--ink-2)}
#co .sum li b{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
#co .sum li.tot{border-bottom:0;font-size:18px}#co .sum li.tot span{color:var(--ink)}
#co .acc{display:flex;gap:12px;align-items:flex-start;margin:18px 0 6px;font-size:14.5px;line-height:1.45;cursor:pointer}
#co .dov{margin-top:20px}
#co .dov .btn{margin:2px 0 14px}
#co .dov .note.sm,#co .dov .sm .lnk{font-size:12.5px;color:var(--ink-3)}
#co .acc.rem{margin:-4px 0 14px;font-size:14px;color:var(--ink-2)}
#co .acc.rem .nw{white-space:nowrap}
#co .fbf{margin-top:18px;padding-top:14px;border-top:1px solid var(--line)}
#co .fbf p{margin:0 0 10px}
#co .fbf .btn{min-height:44px;text-decoration:none}
#co .note{font-size:13.5px;color:var(--ink-3);margin:8px 0 0}
#co .note.only{margin:4px 0 14px}
#co .err{margin:14px 0 0;padding:10px 12px;border-left:3px solid var(--accent);background:var(--bg-2);font-size:14.5px}
#co .co-foot{padding:14px 24px calc(18px + env(safe-area-inset-bottom));border-top:1px solid var(--ink);background:var(--surface)}
#co .co-foot .btn{width:100%;min-height:50px}
#co .hp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}
#co .ok{padding-top:18px}
#co .sv{margin:22px 0 4px;padding:16px 0 0;border-top:1px solid var(--line)}
#co .sv h4{font:600 16px/1.3 var(--fb);margin:0}
#co .sv .q{margin:12px 0 6px;font-size:14.5px;color:var(--ink-2)}
#co .sv .ch{display:flex;flex-wrap:wrap;gap:6px}
#co .sv .ch button{min-height:40px;padding:6px 12px;border:1px solid var(--line-2);border-radius:3px;background:var(--surface);color:var(--ink);font:500 14px/1.2 var(--fb);cursor:pointer}
#co .sv .ch button[aria-pressed="true"]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink);background:var(--bg-2)}
#co .sv .st{display:flex;gap:2px}
#co .sv .st button{width:44px;height:44px;padding:0;border:0;background:none;cursor:pointer;color:var(--line-2);font-size:30px;line-height:1}
#co .sv .st button.on{color:var(--accent)}
#co .sv .go{margin-top:14px}
#co .sv .m{margin:10px 0 0;font-size:14px;color:var(--ink-2)}
#co .sv .m:empty{display:none}
#co .ok .nr{font:600 34px/1.1 var(--fh);margin:6px 0 14px;font-variant-numeric:tabular-nums}
#co dl.pay{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;font-size:14.5px}
#co dl.pay dt{color:var(--ink-2)}#co dl.pay dd{margin:0;font-weight:600;word-break:break-word}
#co [hidden]{display:none!important}
#co select{display:block;width:100%;min-height:46px;padding:10px 12px;border:1px solid var(--field);border-radius:3px;background:var(--surface);color:var(--ink);font:400 16px/1.3 var(--fb)}
#co select:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#co .sum li.gift b{color:var(--ink)}
#co details.gc{margin:14px 0 0}
#co details.gc>summary{display:inline-flex;align-items:center;gap:8px;min-height:32px;cursor:pointer;font-size:14.5px;color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--line-2)}
#co details.gc>summary:hover{text-decoration-color:currentColor}
#co .gc-row{display:flex;gap:8px;align-items:flex-end;margin-top:8px}
#co .gc-row .f{flex:1 1 auto;margin:0}
#co .gc-row input{text-transform:uppercase;letter-spacing:.04em}
#co .gc-row .btn{flex:none;min-height:46px}
#co .gc-on{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0 0;padding:10px 12px;border:1px dashed var(--ink);border-radius:3px;font-size:14.5px}
#co .gc-on p{margin:0;line-height:1.4}#co .gc-on small{color:var(--ink-2);font-size:13.5px}
#co .gc-on .lnk{flex:none;min-height:32px}
#co .gc-info{margin:14px 0 10px;padding:0 0 0 20px;list-style:disc;font-size:14.5px;line-height:1.45;color:var(--ink-2)}
#co .gc-info li{margin:0 0 4px}
#co .chips{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:0 0 12px}
#co .chips .opt{position:relative;justify-content:center;gap:8px;margin:0;padding:8px 6px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
#co .chips .opt input{position:absolute;opacity:0;pointer-events:none}
#co .chips .opt:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
#co .gcard{margin:0 0 12px;padding:14px 16px;border:1px solid var(--ink);border-radius:3px}
#co .gcard .gc-code{margin:0 0 4px;font:600 30px/1.1 var(--fh);letter-spacing:.05em;user-select:all;word-break:break-all}
#co .gcard .gc-meta{margin:0 0 12px;font-size:14.5px;color:var(--ink-2)}#co .gcard .gc-meta b{color:var(--ink);font-variant-numeric:tabular-nums}
#co .gcard .gc-act{display:flex;flex-wrap:wrap;gap:8px;margin:0}
#co .gcard .gc-act .btn{min-height:42px;padding:0 14px}
@media (max-width:480px){#co .co-body{padding:8px 16px 20px}#co .co-foot{padding:12px 16px calc(16px + env(safe-area-inset-bottom))}#co .chips{grid-template-columns:repeat(3,minmax(0,1fr))}#co .gcard .gc-code{font-size:26px}}
`;
document.head.appendChild(css);

/* ---------- dialog ---------- */
const dl=document.createElement("dialog");
dl.id="co";dl.setAttribute("aria-labelledby","coT");
dl.innerHTML=`<div class="dlg-in">
  <div class="co-head"><button type="button" class="co-bk" id="coBack"><span style="display:inline-flex;transform:scaleX(-1)">${BB.ui("u-arrow")}</span></button><h2 id="coT"></h2></div>
  <button type="button" class="x" data-close>${BB.ui("u-close")}</button>
  <form class="co-body" id="coF" novalidate></form>
  <div class="co-foot" id="coFoot"><button type="submit" form="coF" class="btn btn-p" id="coGo"></button></div>
</div>`;
document.body.appendChild(dl);

let cfg=null,cfgDone=false,busy=false,draft={};
/* /api/public/config nepasiekiamas (tinklas, HTTP klaida, lėta Facebook naršyklė): ne „nepriimame“, o „nepavyko prisijungti“; mygtukas bando vėl */
let cfgErr=false,cfgP=null;
const NETT={lt:"Nepavyko prisijungti prie parduotuvės – bandykite dar kartą.",en:"Could not connect to the shop – please try again.",de:"Verbindung zum Shop fehlgeschlagen – bitte versuchen Sie es erneut.",
  ru:"Не удалось подключиться к магазину – попробуйте ещё раз.",pl:"Nie udało się połączyć ze sklepem – spróbuj ponownie."};
const netT=()=>NETT[BB.lang()]||NETT.en;
const cfgWait=()=>!cfg&&!cfgErr;/* dar kraunama: mygtukas paspaudžiamas, užrašo „nepriimame“ nėra */
/* mode of the shared dialog: "order" (the cart's order form) or "gift" (buying a gift voucher); the return screen keeps its own state (ret) */
let mode="order",formCov=false;
function lines(){
  /* a product vote ("Noriu šios prekės", stock "vote") is never ordered – the page never puts one in the basket; this is the last guard */
  return Array.from(BB.cart()).map(([key,q])=>{const r=BB.resolve(key);if(!r||(BB.isVote&&BB.isVote(r.i)))return null;const p=BB.P[r.i],v=p.v[r.j],L=p[BB.lang()]||p.lt;
    const lab=BB.vlabel(v);return{sku:String(v[0]),qty:q,lt:String((p.lt||{}).n||""),name:L.n+(lab&&lab!==L.n?", "+lab:""),cents:Math.round(BB.vprice(v)*100)}}).filter(x=>x&&x.cents>0)/* a variant without a price ("Kaina netrukus") is never ordered */;
}
/* ---------- shipping methods from the order app (LT market only) ---------- */
let ship=null,shipSig="";
const SHIP_IDS=["lpexpress","omniva","dpd","venipak","courier"];
function cleanShip(d){
  if(!d||typeof d!=="object"||!Array.isArray(d.methods))return null;
  const seen={},ms=[];
  d.methods.forEach(m=>{if(m&&SHIP_IDS.indexOf(m.id)>=0&&!seen[m.id]&&Number.isInteger(m.price_cents)&&m.price_cents>=0){seen[m.id]=1;ms.push({id:m.id,price_cents:m.price_cents})}});
  if(!ms.length)return null;
  const l=d.lockers&&typeof d.lockers==="object"?d.lockers:{};
  return{methods:ms,lockers:{lpexpress:l.lpexpress===true,omniva:l.omniva===true,dpd:l.dpd===true,venipak:l.venipak===true},freeSet:Number.isInteger(d.free_lt_cents)&&d.free_lt_cents>=0,free:d.free_lt_cents,
    bulky:new Set(Array.isArray(d.bulky)?d.bulky.filter(k=>typeof k==="string"):[]),bulkyC:Number.isInteger(d.bulky_cents)&&d.bulky_cents>=0?d.bulky_cents:null,
    smallC:Number.isInteger(d.small_lt_cents)&&d.small_lt_cents>=0?d.small_lt_cents:null,smallFee:Number.isInteger(d.small_fee_cents)&&d.small_fee_cents>=0?d.small_fee_cents:null};
}
function loadShip(){
  return fetch(API+"/api/public/shipping").then(r=>r.ok?r.json():null).then(d=>{
    ship=cleanShip(d);const sig=JSON.stringify(ship,(k,v)=>v instanceof Set?Array.from(v):v);
    if(sig!==shipSig){shipSig=sig;if(typeof rerender==="function")rerender();paintInfo()}
  }).catch(()=>{if(ship){ship=null;shipSig="";if(typeof rerender==="function")rerender();paintInfo()}});
}
const shipNew=()=>MK()==="LT"&&!!ship;/* false = the old form (also whenever /api/public/shipping fails or has no methods) */
const shipMethod=id=>ship&&ship.methods.find(m=>m.id===id);
const isLocker=id=>id==="lpexpress"||id==="omniva"||id==="dpd"||id==="venipak";
const lockerList=id=>!!(ship&&ship.lockers[id]&&!draft.lfail);/* searchable list only when the order app has the carrier's list and it loaded */
const ZIP=/^(LT-)?\d{5}$/i;
const keyBulky=k=>!!(ship&&ship.bulky.has(String(k).split("|")[0]));/* cart keys are "<product key>|<sku>" */
const cartBulky=()=>shipNew()&&Array.from(BB.cart().keys()).some(keyBulky);
/* null = this method is not possible (a big item and a parcel locker) */
function shipCents(items,dlv,bulky){
  if(shipNew()){const m=shipMethod(dlv);if(!m)return 0;if(bulky&&isLocker(dlv))return null;const lt=cfg&&cfg.LT;const fr=ship.freeSet?ship.free:(lt&&lt.free_cents)||0;/* free-delivery limit from the server */
    if(fr&&items>=fr)return 0;return (bulky&&ship.bulkyC!=null?Math.max(ship.bulkyC,m.price_cents):m.price_cents)+smallFee(items)}
  const m=cfg&&cfg[MK()];if(!m)return 0;return m.free_cents&&items>=m.free_cents?0:m.ship_cents+smallFee(items)}
function keep(){const f=$("#coF");if(mode!=="order"||!f||!f.elements.name||f.querySelector(".ok"))return;["name","email","phone","address","city","postcode","comment","dov_fb"].forEach(k=>{if(f.elements[k])draft[k]=f.elements[k].value});const d=f.querySelector("[name=delivery]:checked");if(d)draft.delivery=d.value;const pm=f.querySelector("[name=pay]:checked");if(pm)draft.pay=pm.value;
  if(f.elements.accept)draft.accept=f.elements.accept.checked;if(f.elements.gcode)draft.gcode=f.elements.gcode.value;const gc=f.querySelector("details.gc");if(gc)draft.gcOpen=gc.open}
const online=()=>!!(cfg&&cfg.stripe)&&draft.pay!=="transfer";/* online payment is the default when the order app offers it; the bank transfer stays one click away */

/* checkbox text: [text, link, text, link, text, link, text]; the links open the info sections terms, priv and withdraw (the same dialog as the footer links) */
function accHTML(a){
  const L=["terms","priv","withdraw"];
  return esc(a[0])+L.map((k,i)=>`<button type="button" class="lnk" data-info="${k}">${esc(a[1+2*i])}</button>${esc(a[2+2*i])}`).join("");
}
function renderForm(err){
  if(deOff())err=xs().deClosed;
  const t=s(),mk=MK(),ls=lines(),items=ls.reduce((a,l)=>a+l.cents*l.qty,0);
  const nw=shipNew(),h=hs();
  const opts=mk==="DE"?["kurjeris"]:nw?ship.methods.map(m=>m.id):["pastomatas","kurjeris"];
  const bulky=nw&&cartBulky(),ok=o=>!(bulky&&isLocker(o));
  let dlv=opts.indexOf(draft.delivery)>=0&&ok(draft.delivery)?draft.delivery:(opts.find(ok)||opts[0]);draft.delivery=dlv;
  const sh=shipCents(items,dlv,bulky)||0,min=(cfg&&cfg[mk]&&cfg[mk].min_cents)||0,short=min&&items<min?min-items:0;
  /* gift voucher: the free-delivery limit above is on the items BEFORE the voucher; the voucher covers items + delivery up to its balance */
  if(draft.promo&&draft.promo.sig!==cartSig(ls))draft.promo=null;/* the cart changed since the code was checked: apply it again */
  const pr=draft.promo||null,pcut=pr?Math.min(pr.cents,items):0;
  const g=gt(),gf=draft.gift||null,gcut=gf?Math.min(gf.balance,items+sh-pcut):0,due=items+sh-pcut-gcut,cov=!!gf&&due<=0;formCov=cov;
  const v=k=>esc(draft[k]||"");
  $("#coT").textContent=t.t;$("#coBack").setAttribute("aria-label",t.back);$("#coBack").hidden=false;
  dl.querySelector(".x").setAttribute("aria-label",(BB.D().close)||"×");
  $("#coF").innerHTML=`
  <fieldset><legend>${esc(t.contact)}</legend>
    <label class="f"><span>${esc(t.name)}</span><input type="text" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"></label>
    <label class="f"><span>${esc(t.email)}</span><input type="email" name="email" autocomplete="email" required maxlength="160" value="${v("email")}"></label>
    ${cfg&&cfg.remind_cart?`<label class="acc rem"><input type="checkbox" name="remind"${rem.on?" checked":""}><span>${esc(rt().cb)} <span class="nw">(<button type="button" class="lnk" data-info="priv">${esc(rt().priv)}</button>)</span></span></label>`:""}
    ${ofShow()?`<label class="acc rem"><input type="checkbox" name="offers"${ofOn?" checked":""}><span>${esc(oft().cb)}</span></label>`:""}
    <label class="f"><span>${esc(t.phone)}</span><input type="tel" name="phone" autocomplete="tel" required maxlength="40" value="${v("phone")}"></label>
  </fieldset>
  <fieldset><legend>${esc(t.dlv)}</legend>
    ${opts.map(o=>{const p=shipCents(items,o,bulky),off=p===null;return `<label class="opt${off?" off":""}"><input type="radio" name="delivery" value="${o}"${o===dlv?" checked":""}${off?" disabled":""}><span>${esc(nw?h.m[o]:t[o])}</span><b>${off?esc(bx().noFit):p?eur(p):esc(t.free)}</b></label>`}).join("")}
    ${bulky?`<p class="note">${esc(bx().note)}</p>`:""}
    ${sh&&smallFee(items)?`<p class="note">${esc((BN[BB.lang()]||BN.en).replace("{m}",eur0(smallCfg().lim)).replace("{f}",eur0(smallCfg().fee)).replace("{x}",eur(smallCfg().lim-items)))}</p>`:""}
    ${nw?`<p class="note only">${esc(h.onlyLt)}</p>`:""}
    <div id="coAddr"></div>
  </fieldset>
  <label class="f"><span>${esc(t.comment)}</span><textarea name="comment" maxlength="1000">${v("comment")}</textarea></label>
  ${cfg&&cfg.stripe&&!cov?`<fieldset><legend>${esc(xs().legend)}</legend>
    <label class="opt"><input type="radio" name="pay" value="stripe"${online()?" checked":""}><span>${esc(xs().online)}</span></label>
    <label class="opt"><input type="radio" name="pay" value="transfer"${online()?"":" checked"}><span>${esc(xs().bank)}</span></label>
  </fieldset>`:""}
  <h3>${esc(t.items)}</h3>
  <ul class="sum">${ls.map(l=>`<li><span>${esc(l.name)} × ${l.qty}</span><b>${eur(l.cents*l.qty)}</b></li>`).join("")}
    <li><span>${esc(t.ship)}</span><b>${sh?eur(sh):esc(t.free)}</b></li>
    ${pr?`<li class="gift"><span>${esc(pt().line.replace("{c}",pr.code))}</span><b>−${eur(pcut)}</b></li>`:""}
    ${gf?`<li class="gift"><span>${esc(g.line.replace("{c}",gf.code))}</span><b>−${eur(gcut)}</b></li>`:""}
    <li class="tot"><span>${esc(gf||pr?g.due:t.total)}</span><b>${eur(due)}</b></li></ul>
  <p class="note" id="coWinF" hidden></p>
  ${dovForm(ls,!!pr)}
  ${giftBoxHTML(items+sh-pcut)}
  ${short?`<p class="err" role="alert">${esc(t.min.replace("{s}",eur(min)).replace("{d}",eur(short)))}</p>`:""}
  <label class="acc"><input type="checkbox" name="accept" required${draft.accept?" checked":""}><span>${accHTML(t.acc)}</span></label>
  <p class="note" id="coPayNote">${esc(cov?g.noteGift:online()?xs().noteOnline:t.payNote)}</p>
  <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
  <div id="coErr">${err?`<p class="err" role="alert">${esc(err)}</p>`:""}</div>`;
  renderAddr(dlv);paintWinF();
  const go=$("#coGo");go.textContent=cov?g.sendGift:sendTxt();go.disabled=!ls.length||!!short||deOff();
  $("#coFoot").hidden=false;
}
/* ---------- gift voucher in the order form ---------- */
const GC_RE=/^[A-Z0-9][A-Z0-9-]{2,39}$/,GIFT_RE=/^BB-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
/* "bb-7k3p q9xm" / "BB7K3PQ9XM" -> "BB-7K3P-Q9XM" */
function normCode(x){let c=String(x||"").toUpperCase().replace(/\s+/g,"");if(/^BB[A-Z0-9]{8}$/.test(c))c="BB-"+c.slice(2,6)+"-"+c.slice(6);return c}
const GLOC={lt:"lt-LT",de:"de-DE",en:"en-GB",ru:"ru-RU",pl:"pl-PL"};
function gDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d||""))return d||"";try{return new Date(d+"T12:00:00Z").toLocaleDateString(GLOC[BB.lang()]||"en-GB",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"})}catch(e){return d}}
function giftBoxHTML(base){
  const g=gt(),p=pt(),gf=draft.gift,pr=draft.promo;let h="";
  if(pr)h+=`<div class="gc-on"><p><b>${esc(p.applied.replace("{c}",pr.code))}: −${eur(pr.cents)}</b>${pr.skip?`<br><small>${esc(p.skip)}</small>`:""}</p><button type="button" class="lnk" data-pcoff aria-label="${esc(g.remove)} ${esc(pr.code)}">${esc(g.remove)}</button></div>`;
  if(gf){const rest=Math.max(0,gf.balance-base);
    h+=`<div class="gc-on"><p><b>${esc(g.applied.replace("{c}",gf.code))}</b><br><small>${esc(g.bal.replace("{b}",eur(gf.balance)).replace("{d}",gDate(gf.exp)))}${rest?" · "+esc(g.rest.replace("{r}",eur(rest))):""}</small></p><button type="button" class="lnk" data-gcoff aria-label="${esc(g.removeL)}">${esc(g.remove)}</button></div>`}
  if(gf&&pr)return h;
  return h+`<details class="gc"${draft.gcOpen?" open":""}><summary>${esc(gf?p.haveP:pr?g.have:p.have)}</summary>
    <div class="gc-row"><label class="f"><span>${esc(gf?p.codeP:pr?g.codeL:p.codeL)}</span><input type="text" name="gcode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(gf?p.ph:pr?"BB-XXXX-XXXX":p.ph)}" value="${esc(draft.gcode||"")}"${draft.gcErr?' aria-invalid="true" aria-describedby="coGcErr"':""}></label>
    <button type="button" class="btn btn-g" data-gcapply>${esc(gcBusy?g.checking:g.apply)}</button></div>
    <div id="coGcErr" aria-live="polite">${draft.gcErr?`<p class="err" role="alert">${esc(draft.gcErr)}</p>`:""}</div></details>`;
}
let gcBusy=false,gcSeq=0;
function gcFocus(){const i=$("#coF [name=gcode]");if(i){i.focus({preventScroll:true});i.scrollIntoView({block:"center",behavior:"auto"})}}
async function gcApply(){
  const f=$("#coF");if(gcBusy||mode!=="order"||!f||!f.elements.gcode)return;
  keep();const g=gt(),code=normCode(draft.gcode);draft.gcode=code;draft.gcOpen=true;
  if(!GC_RE.test(code)){draft.gcErr=g.e.format;renderForm();gcFocus();return}
  if(!GIFT_RE.test(code)){promoApply(code);return}
  gcBusy=true;const seq=++gcSeq,b=f.querySelector("[data-gcapply]");if(b){b.disabled=true;b.textContent=g.checking}
  let r=null,d={};
  try{r=await fetch(API+"/api/public/giftcards/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({code})});d=await r.json().catch(()=>({}))}catch(x){r=null}
  gcBusy=false;
  if(seq!==gcSeq||!dl.open||mode!=="order"||$("#coF .ok"))return;
  keep();
  let err="";
  if(!r)err=s().e.net;
  else if(r.status===429)err=s().e.rate;
  else if(r.ok&&d&&d.valid===true&&Number.isInteger(d.balance_cents)){
    if(d.balance_cents<=0)err=g.e.used;
    else{draft.gift={code:typeof d.code==="string"&&d.code?d.code.toUpperCase():code,balance:d.balance_cents,exp:typeof d.expires_on==="string"?d.expires_on:""};draft.gcErr="";draft.gcode=""}
  }
  else if(r.ok&&d&&d.valid===false)err=g.e[d.reason]||g.e.unknown;
  else err=g.e.fail;
  if(err){draft.gift=null;draft.gcErr=err}
  renderForm();
  if(err)gcFocus();else{const x=$("#coF [data-gcoff]");if(x)x.focus({preventScroll:true})}
}
/* code chosen in the offer and not yet used from this browser, or "" */
function offerCode(){try{const o=JSON.parse(localStorage.getItem("bb_offer")||"null");return o&&o.use&&typeof o.code==="string"&&GC_RE.test(o.code)&&localStorage.getItem("bb_promo_used")!==o.code&&!(o.code===KAL.code&&vDay()>KAL.end)?o.code:""}catch(e){return""}}
/* auto: applied without a click – no error text (the code stays in the field) and the focus stays where the buyer is typing */
async function promoApply(code,auto){
  if(gcBusy)return;
  const f=$("#coF"),p=pt(),g=gt();
  if(draft.promo){draft.gcErr=p.e.unknown;renderForm();gcFocus();return}
  gcBusy=true;const seq=++gcSeq,b=f.querySelector("[data-gcapply]");if(b){b.disabled=true;b.textContent=g.checking}
  const ls=lines();let r=null,d={};
  try{r=await fetch(API+"/api/public/promo/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({code,items:ls.map(l=>({sku:l.sku,qty:l.qty})),email:(draft.email||"").trim(),market:MK()})});d=await r.json().catch(()=>({}))}catch(x){r=null}
  gcBusy=false;
  if(seq!==gcSeq||!dl.open||mode!=="order"||$("#coF .ok"))return;
  const ae=document.activeElement,an=auto&&ae&&ae.form===$("#coF")&&/^(name|email|phone|address|city|postcode|comment|lq|gcode)$/.test(ae.name)?ae.name:"";let ss=null;try{if(an)ss=[ae.selectionStart,ae.selectionEnd]}catch(x){}
  keep();if(auto&&normCode(draft.gcode||"")!==code)return;/* the buyer is typing another code */
  let err="";
  if(!r)err=s().e.net;
  else if(r.status===429)err=s().e.rate;
  else if(r.ok&&d&&d.valid===true&&Number.isInteger(d.discount_cents)&&d.discount_cents>0){
    draft.promo={code:typeof d.code==="string"&&d.code?d.code.toUpperCase():code,cents:d.discount_cents,skip:Array.isArray(d.skipped)&&d.skipped.length>0,sig:cartSig(ls)};draft.gcErr="";draft.gcode=""}
  else if(r.ok&&d&&d.valid===false){err=(p.e[d.reason]||p.e.unknown).replace("{m}",Number.isInteger(d.min_cents)?eur(d.min_cents):"");if(d.reason==="used_by_you")kalMark(code)}
  else err=g.e.fail;
  if(err&&!auto){draft.gcErr=err}
  renderForm();
  if(auto){const x=an&&$("#coF [name="+an+"]");if(x){x.focus({preventScroll:true});try{if(ss)x.setSelectionRange(ss[0],ss[1])}catch(z){}}return}
  if(err)gcFocus();else{const x=$("#coF [data-pcoff]");if(x)x.focus({preventScroll:true})}
}
function pcRemove(){keep();offerOff=true;draft.promo=null;draft.gcErr="";draft.gcOpen=true;renderForm();const i=$("#coF [name=gcode]");if(i)i.focus({preventScroll:true})}
function gcRemove(){keep();draft.gift=null;draft.gcErr="";draft.gcOpen=true;renderForm();const i=$("#coF [name=gcode]");if(i)i.focus({preventScroll:true})}
const lkLabel=x=>[x.name,x.address,x.city].filter(Boolean).join(", ");
function lockerListHTML(){
  const h=hs(),r=draft.lres,sel=draft.locker;
  const chosen=sel?`<p class="note" id="coLkSel"><b>${esc(h.lChosen)}:</b> ${esc(lkLabel(sel))}</p>`:"";
  if(draft.lbusy)return chosen+`<p class="note">${esc(h.lWait)}</p>`;
  if(!r)return chosen+`<p class="note">${esc(h.lHint)}</p>`;
  if(!r.length)return chosen+`<p class="note">${esc(h.lNone)}</p>`;
  return chosen+r.map(x=>`<label class="opt lk"><input type="radio" name="locker" value="${esc(x.id)}"${sel&&sel.id===x.id?" checked":""}><span>${esc(x.name)}<small>${esc([x.address,x.city].filter(Boolean).join(", "))}</small></span></label>`).join("");
}
function renderAddr(dlv){
  const t=s(),h=hs();const v=k=>esc(draft[k]||"");
  if(shipNew()&&isLocker(dlv)){
    $("#coAddr").innerHTML=lockerList(dlv)
      ?`<label class="f"><span>${esc(h.lqL)}</span><input type="text" name="lq" autocomplete="off" maxlength="80" placeholder="${esc(h.lqP)}" value="${v("lq")}"></label><div id="coLk" class="lks">${lockerListHTML()}</div>`
      :`${draft.lfail?`<p class="note">${esc(h.lFail)}</p>`:""}<label class="f"><span>${esc(h.lmL)}</span><input type="text" name="address" required maxlength="240" placeholder="${esc(h.lmP)}" value="${v("address")}"></label>`;
    return;
  }
  if(shipNew()){/* courier: the country is fixed to Lithuania */
    $("#coAddr").innerHTML=`<label class="f"><span>${esc(t.addr)}</span><input type="text" name="address" autocomplete="street-address" required maxlength="240" value="${v("address")}"></label>
      <div class="row2"><label class="f"><span>${esc(t.city)}</span><input type="text" name="city" autocomplete="address-level2" required maxlength="80" value="${v("city")}"></label>
      <label class="f"><span>${esc(t.zip)}</span><input type="text" name="postcode" autocomplete="postal-code" inputmode="text" required maxlength="8" placeholder="LT-01100" value="${v("postcode")}"></label></div>
      <label class="f"><span>${esc(h.country)}</span><input type="text" name="country_fixed" value="${esc(h.countryV)}" readonly disabled tabindex="-1"></label>`;
    return;
  }
  $("#coAddr").innerHTML=dlv==="pastomatas"
    ?`<label class="f"><span>${esc(t.lockerL)}</span><input type="text" name="address" required maxlength="240" placeholder="${esc(t.lockerP)}" value="${v("address")}"></label>`
    :`<label class="f"><span>${esc(t.addr)}</span><input type="text" name="address" autocomplete="street-address" required maxlength="240" value="${v("address")}"></label>
      <div class="row2"><label class="f"><span>${esc(t.city)}</span><input type="text" name="city" autocomplete="address-level2" required maxlength="80" value="${v("city")}"></label>
      <label class="f"><span>${esc(t.zip)}</span><input type="text" name="postcode" autocomplete="postal-code" inputmode="numeric" required maxlength="20" value="${v("postcode")}"></label></div>`;
}
function bankHTML(pay,total){
  const t=s();
  return pay&&pay.iban?`<h3>${esc(t.payT)}</h3><dl class="pay"><dt>${esc(t.recv)}</dt><dd>${esc(pay.receiver||"")}</dd><dt>IBAN</dt><dd>${esc(pay.iban)}</dd>${pay.bank?`<dt>${esc(t.bankL||"Bank")}</dt><dd>${esc(pay.bank)}</dd>`:""}<dt>${esc(t.purpose)}</dt><dd>${esc(pay.purpose)}</dd><dt>${esc(t.amount)}</dt><dd>${eur(total)}</dd></dl>`:"";
}
/* ---------- short survey on the thank-you screen (optional; 2 questions; one answer per order) ----------
   POST /api/public/survey {number, email, source, ease, lang} – the order app checks the order no. + e-mail. Nothing is sent unless the buyer presses "Send". */
const SVT={
  lt:{h:"Du trumpi klausimai (nebūtina)",q1:"Kaip sužinojai apie BalticBite?",q2:"Kaip lengva buvo užsisakyti?",src:{facebook:"Facebook",instagram:"Instagram",google:"Google",kainos:"Kainų palyginimas",draugai:"Draugai, pažįstami",kita:"Kita"},of:"{n} iš 5",send:"Siųsti atsakymus",need:"Pasirink bent vieną atsakymą.",ok:"Ačiū už atsakymus!",err:"Nepavyko išsiųsti. Bandyk dar kartą."},
  en:{h:"Two quick questions (optional)",q1:"How did you hear about BalticBite?",q2:"How easy was it to order?",src:{facebook:"Facebook",instagram:"Instagram",google:"Google",kainos:"Price comparison",draugai:"Friends",kita:"Other"},of:"{n} of 5",send:"Send answers",need:"Choose at least one answer.",ok:"Thank you for your answers!",err:"Could not send. Try again."},
  ru:{h:"Два коротких вопроса (необязательно)",q1:"Как вы узнали о BalticBite?",q2:"Насколько легко было оформить заказ?",src:{facebook:"Facebook",instagram:"Instagram",google:"Google",kainos:"Сравнение цен",draugai:"Друзья, знакомые",kita:"Другое"},of:"{n} из 5",send:"Отправить ответы",need:"Выберите хотя бы один ответ.",ok:"Спасибо за ответы!",err:"Не удалось отправить. Попробуйте ещё раз."},
  pl:{h:"Dwa krótkie pytania (opcjonalnie)",q1:"Skąd wiesz o BalticBite?",q2:"Jak łatwo było złożyć zamówienie?",src:{facebook:"Facebook",instagram:"Instagram",google:"Google",kainos:"Porównywarka cen",draugai:"Znajomi",kita:"Inne"},of:"{n} z 5",send:"Wyślij odpowiedzi",need:"Wybierz co najmniej jedną odpowiedź.",ok:"Dziękujemy za odpowiedzi!",err:"Nie udało się wysłać. Spróbuj ponownie."},
  de:{h:"Zwei kurze Fragen (freiwillig)",q1:"Wie bist du auf BalticBite aufmerksam geworden?",q2:"Wie einfach war die Bestellung?",src:{facebook:"Facebook",instagram:"Instagram",google:"Google",kainos:"Preisvergleich",draugai:"Freunde, Bekannte",kita:"Sonstiges"},of:"{n} von 5",send:"Antworten senden",need:"Wähle mindestens eine Antwort.",ok:"Danke für deine Antworten!",err:"Senden fehlgeschlagen. Versuche es erneut."}
};
const svt=()=>SVT[BB.lang()]||SVT.en;
let SV={nr:"",e:"",src:"",ease:0};
function svOrder(nr,e){if(typeof nr==="string"&&typeof e==="string"&&e)SV={nr,e,src:"",ease:0}}
function svDone(nr){try{return sessionStorage.getItem("bbSv:"+nr)==="1"}catch(x){return false}}
function svMount(nr){
  const box=$("#coF .ok");if(!box||!nr||SV.nr!==nr||!SV.e||svDone(nr)||box.querySelector(".sv"))return;
  const t=svt(),d=document.createElement("div");d.className="sv";d.setAttribute("role","group");d.setAttribute("aria-labelledby","svH");
  d.innerHTML=`<h4 id="svH">${esc(t.h)}</h4><p class="q" id="svQ1">${esc(t.q1)}</p><div class="ch" role="group" aria-labelledby="svQ1">${Object.keys(t.src).map(k=>`<button type="button" data-svs="${k}" aria-pressed="${SV.src===k}">${esc(t.src[k])}</button>`).join("")}</div>
<p class="q" id="svQ2">${esc(t.q2)}</p><div class="st" role="group" aria-labelledby="svQ2">${[1,2,3,4,5].map(v=>`<button type="button" data-sve="${v}" class="${v<=SV.ease?"on":""}" aria-pressed="${v===SV.ease}" aria-label="${esc(t.of.replace("{n}",v))}">★</button>`).join("")}</div>
<button type="button" class="btn btn-q go" data-svsend>${esc(t.send)}</button><p class="m" role="status"></p>`;
  box.appendChild(d);
}
document.addEventListener("click",async e=>{
  const sv=e.target.closest&&e.target.closest("#coF .sv");if(!sv)return;
  const s1=e.target.closest("[data-svs]"),s2=e.target.closest("[data-sve]"),go=e.target.closest("[data-svsend]"),m=sv.querySelector(".m");
  if(s1){SV.src=SV.src===s1.dataset.svs?"":s1.dataset.svs;sv.querySelectorAll("[data-svs]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.svs===SV.src)));m.textContent="";return}
  if(s2){SV.ease=+s2.dataset.sve;sv.querySelectorAll("[data-sve]").forEach(b=>{const v=+b.dataset.sve;b.classList.toggle("on",v<=SV.ease);b.setAttribute("aria-pressed",String(v===SV.ease))});m.textContent="";return}
  if(!go)return;
  const t=svt();if(!SV.src&&!SV.ease){m.textContent=t.need;return}
  go.disabled=true;
  try{
    const r=await fetch(API+"/api/public/survey",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({number:SV.nr,email:SV.e,source:SV.src||undefined,ease:SV.ease||undefined,lang:BB.lang()})});
    if(!r.ok)throw 0;
    try{sessionStorage.setItem("bbSv:"+SV.nr,"1")}catch(x){}
    sv.innerHTML=`<p class="m" role="status" tabindex="-1">${esc(t.ok)}</p>`;const p=sv.querySelector(".m");if(p)p.focus();
  }catch(x){go.disabled=false;m.textContent=t.err}
});
function renderOk(r,warn){
  const t=s();
  $("#coT").textContent=t.t;
  const pay=r.pay||{};
  $("#coF").innerHTML=`<div class="ok" role="status">
    <h3>${esc(t.okT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(r.number)}</p>
    ${warn?`<p class="err" role="alert">${esc(warn)}</p>`:""}
    <p>${esc(t.okP)}</p>
    ${dovOk(r.dov)}${promoPartHTML(r.promo_cents)}${giftPartHTML(r.gift_cents)}
    ${bankHTML(pay,r.total_cents)}
  </div>`;
  svMount(r.number);fbMount();
  const go=$("#coGo");go.textContent=t.okBtn;go.disabled=false;
}
const giftPartHTML=c=>Number.isInteger(c)&&c>0?`<p class="note">${esc(gt().giftPart.replace("{x}",eur(c)))}</p>`:"";
/* the whole order paid by the gift voucher (pay_method "gift", total 0): no Stripe, no bank details */
function renderGiftPaid(r){
  const t=s();
  $("#coT").textContent=t.t;
  $("#coF").innerHTML=`<div class="ok" role="status">
    <h3>${esc(xs().paidT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(r.number)}</p>
    <p>${esc(gt().paidGiftP)}</p>${dovOk(r.dov)}${giftPartHTML(r.gift_cents)}
  </div>`;
  svMount(r.number);fbMount();
  $("#coFoot").hidden=false;
  const go=$("#coGo");go.textContent=t.okBtn;go.disabled=false;
}

let lkTimer=0,lkSeq=0;
function lockerSearch(car,q){
  const seq=++lkSeq;draft.lbusy=true;const box=$("#coLk");if(box)box.innerHTML=lockerListHTML();
  fetch(API+"/api/public/lockers?carrier="+encodeURIComponent(car)+"&q="+encodeURIComponent(q)).then(r=>r.ok?r.json():Promise.reject()).then(a=>{
    if(seq!==lkSeq||!Array.isArray(a))return Promise.reject(seq!==lkSeq?"stale":undefined);
    draft.lres=a.slice(0,50).filter(x=>x&&(typeof x.id==="string"||typeof x.id==="number")&&typeof x.name==="string").map(x=>({id:String(x.id).slice(0,60),name:x.name.slice(0,120),address:typeof x.address==="string"?x.address.slice(0,160):"",city:typeof x.city==="string"?x.city.slice(0,80):""}));
    draft.lbusy=false;const b=$("#coLk");if(b)b.innerHTML=lockerListHTML();
  }).catch(x=>{if(x==="stale")return;draft.lbusy=false;draft.lfail=true;draft.lres=null;if(dl.open&&mode==="order"&&!$("#coF .ok")){keep();renderAddr(draft.delivery)}});
}
$("#coF").addEventListener("input",e=>{
  if(mode==="gift"){giftInput(e);return}
  if(e.target.name==="email"){remLater();return}
  if(e.target.name!=="lq")return;
  const car=draft.delivery,q=e.target.value.trim();draft.lq=e.target.value;clearTimeout(lkTimer);
  if(q.length<2){lkSeq++;draft.lbusy=false;draft.lres=null;const b=$("#coLk");if(b)b.innerHTML=lockerListHTML();return}
  lkTimer=setTimeout(()=>lockerSearch(car,q),300);
});
$("#coF").addEventListener("change",e=>{
  if(mode==="gift"){giftChange(e);return}
  if(e.target.name==="remind"){remToggle(e.target.checked);return}
  if(e.target.name==="offers"){ofOn=e.target.checked;ofSend(e.target.form.elements.email.value);return}
  if(e.target.name==="email"){ofSend(e.target.value);return}
  if(e.target.name==="locker"){const x=(draft.lres||[]).find(y=>y.id===e.target.value);if(x){draft.locker=x;const b=$("#coLk");if(b)b.innerHTML=lockerListHTML()}return}
  if(e.target.name==="delivery"){
    const prev=draft.delivery;keep();
    if(shipNew()&&prev!==draft.delivery){/* another carrier or kind: the old locker, search and typed address do not apply */
      clearTimeout(lkTimer);lkSeq++;draft.locker=null;draft.lres=null;draft.lq="";draft.lbusy=false;draft.lfail=false;
      if(isLocker(prev)!==isLocker(draft.delivery))draft.address=""}
    renderForm()}
  else if(e.target.name==="pay"){keep();const n=$("#coPayNote");if(n)n.textContent=online()?xs().noteOnline:s().payNote;const g=$("#coGo");if(g&&!$("#coF .ok")&&!busy)g.textContent=sendTxt()}/* no re-render: the typed fields and the consent box stay as they are */
});
$("#coF").addEventListener("submit",async e=>{
  e.preventDefault();
  if($("#coF .ok")){BB.closeDlg(dl);return}
  if(busy)return;
  if(mode==="gift"){giftSubmit(e.target);return}
  if(deOff()){renderForm();return}
  /* Enter in the voucher code field applies the code (it does not send the order) */
  if(document.activeElement&&document.activeElement.name==="gcode"&&e.target.contains(document.activeElement)){gcApply();return}
  const f=e.target,t=s(),el=f.elements;keep();
  const bad=Array.from(f.querySelectorAll("input[required],textarea[required]")).find(i=>i.type==="checkbox"?!i.checked:!i.value.trim()||(i.type==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim())));
  if(bad){const k=bad.name==="accept"?"terms":(bad.name==="address"||bad.name==="city"||bad.name==="postcode")?"address":"contact";
    $("#coErr").innerHTML=`<p class="err" role="alert">${esc(t.e[k])}</p>`;bad.focus();return}
  const ls=lines();if(!ls.length)return;
  const dlv=draft.delivery||(MK()==="DE"?"kurjeris":"pastomatas");
  const nw=shipNew()&&!!shipMethod(dlv),h=hs(),lk=nw&&isLocker(dlv)&&lockerList(dlv);
  /* new shipping form: the price is NOT sent (the order app computes it); only the chosen method, the locker or the Lithuanian address */
  if(lk&&!draft.locker){$("#coErr").innerHTML=`<p class="err" role="alert">${esc(h.e.locker)}</p>`;const q=f.querySelector("[name=lq]");q&&q.focus();return}
  if(nw&&dlv==="courier"&&!ZIP.test((draft.postcode||"").trim())){$("#coErr").innerHTML=`<p class="err" role="alert">${esc(h.e.postcode)}</p>`;const q=f.querySelector("[name=postcode]");q&&q.focus();return}
  const body={market:MK(),name:draft.name.trim(),email:draft.email.trim(),phone:draft.phone.trim(),delivery:nw?(dlv==="courier"?"kurjeris":"pastomatas"):dlv,
    address:(draft.address||"").trim(),city:dlv==="kurjeris"||dlv==="courier"?(draft.city||"").trim():"",postcode:dlv==="kurjeris"||dlv==="courier"?(draft.postcode||"").trim():"",
    country:MK(),comment:(draft.comment||"").trim(),accept:true,website:el.website.value,items:ls.map(l=>({sku:l.sku,qty:l.qty}))};
  if(nw){
    body.carrier=dlv;
    if(dlv==="courier"){body.country="LT";body.postcode=body.postcode.toUpperCase()}/* the country is fixed, not an input */
    else if(lk){body.locker_id=draft.locker.id;body.locker_name=draft.locker.name;body.address=lkLabel(draft.locker).slice(0,240)}
    else body.locker_name=body.address;/* typed locker address / name (no list for this carrier) */
  }
  /* gift voucher: only the code is sent; the order app deducts min(balance, items + delivery). Covered in full -> no online payment */
  if(draft.gift)body.gift_code=draft.gift.code;
  if(draft.promo)body.promo_code=draft.promo.code;
  else if((draft.dov_fb||"").trim()&&dovKind(ls))body.dov_fb=draft.dov_fb.trim();
  const cov=!!draft.gift&&formCov;
  const wantOnline=!cov&&online();/* the bank-transfer request is exactly the old one (no extra fields) unless the order app offers online payment */
  body.lang=BB.lang();/* the order app keeps the language for the "rate your purchase" e-mail */
  if(cfg&&cfg.stripe){body.pay=wantOnline?"stripe":"transfer";body.lang=BB.lang()}
  busy=true;const go=$("#coGo");go.disabled=true;go.textContent=t.sending;
  let r,data={};
  try{r=await fetch(API+"/api/public/orders",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});data=await r.json().catch(()=>({}))}
  catch(x){busy=false;renderForm(t.e.net);return}
  busy=false;
  if(r.ok&&data.number){
    if(window.BBstats)BBstats.hit("order",{val:data.total_cents});
    if(body.promo_code)kalMark(body.promo_code);/* the cart's code reminder (paintGoal) stops */
    ofSend(body.email);
    remDone();/* the order app marks this e-mail's unfinished-order draft as ordered: no reminder */
    Array.from(BB.cart().keys()).forEach(k=>BB.setQty(k,0));
    svOrder(data.number,body.email);/* the thank-you survey (optional) needs the order no. + e-mail */
    if(data.pay_method==="gift"||(data.total_cents===0&&data.paid===true)){draft={};renderGiftPaid(data);return}
    if(wantOnline&&typeof data.url==="string"&&/^https:\/\//.test(data.url)){
      /* the order exists (status "new") until the webhook confirms the payment; the return page needs the e-mail to ask for its status */
      try{sessionStorage.setItem("bbOrder",JSON.stringify({n:data.number,e:body.email}))}catch(x){}
      draft={};
      $("#coF").innerHTML=`<div class="ok redir" role="status" data-nr="${esc(data.number)}"><p>${esc(xs().redir)}</p></div>`;
      $("#coFoot").hidden=true;
      location.href=data.url;return}
    draft={};renderOk(data);return}
  if(r.status===502&&data.error==="stripe_failed"&&data.number){
    /* online payment could not be started, but the order is saved: show it with the bank details */
    remDone();
    Array.from(BB.cart().keys()).forEach(k=>BB.setQty(k,0));
    svOrder(data.number,body.email);
    draft={};renderOk(data,xs().failed);return}
  const code=r.status===429?"rate":data.error;
  /* the voucher was refused (gift_invalid | gift_expired | gift_used): the message goes next to the code field, the code stays typed in */
  if(typeof code==="string"&&code.indexOf("gift_")===0){
    const g=gt(),k={gift_invalid:"unknown",gift_expired:"expired",gift_used:"used",gift_inactive:"inactive"}[code];
    draft.gcode=body.gift_code||draft.gcode||"";draft.gift=null;draft.gcOpen=true;
    draft.gcErr=(BB.lang()==="lt"&&typeof data.message==="string"&&data.message)||g.e[k]||g.e.unknown;
    renderForm();gcFocus();return}
  if(typeof code==="string"&&code.indexOf("promo_")===0){
    const p=pt(),k={promo_invalid:"unknown",promo_expired:"expired",promo_used:"used_by_you",promo_min:"min",promo_none:"none",promo_none_loss:"none_loss",promo_not_started:"not_started"}[code]||"unknown";
    draft.gcode=body.promo_code||"";draft.promo=null;draft.gcOpen=true;if(k==="used_by_you")kalMark(body.promo_code);
    draft.gcErr=(BB.lang()==="lt"&&typeof data.message==="string"&&data.message)||p.e[k].replace("{m}","");
    renderForm();gcFocus();return}
  if(code==="closed"){cfg&&(cfg.open=false);setButton()}
  if(code==="de_closed"){cfg&&cfg.DE&&(cfg.DE.open=false);setButton();renderForm();return}
  /* error codes of POST /api/public/orders for the shipping choice (admin server: carrier, carrier_off, carrier_country, locker_required, locker_unknown, postcode) */
  if(code==="carrier"||code==="carrier_off"||code==="carrier_country"){loadShip();renderForm(t.e.delivery);return}
  if(code==="locker_required"||code==="locker_unknown"){if(code==="locker_unknown"){draft.locker=null;draft.lres=null}renderForm(hs().e.locker);return}
  if(code==="postcode"){renderForm(hs().e.postcode);return}
  if(code==="bulky_locker"){loadShip();renderForm(bx().note);return}/* a big item and a parcel locker (the list changed since the page loaded) */
  if(code==="stripe_off"){cfg&&(cfg.stripe=false);renderForm(xs().off);return}
  if(code==="sale_limit"){renderForm((BB.lang()==="lt"&&typeof data.message==="string"&&data.message)||t.e.saleLimit);return}/* more of a sale item than its promotion allows per order (akc max) */
  if(code==="stock"){renderForm((BB.lang()==="lt"&&typeof data.message==="string"&&data.message)||t.e.stock);return}/* fewer left than in the cart (admin server: catalog q minus orders since the morning refresh) */
  renderForm(t.e[code]||(BB.lang()==="lt"&&data.message)||t.e.any);
});
$("#coBack").addEventListener("click",()=>{keep();BB.closeDlg(dl,true);BB.openCart()});
$("#coF").addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-gcapply],[data-gcoff],[data-pcoff],[data-gccopy]");if(!b)return;
  if(b.hasAttribute("data-gcapply"))gcApply();
  else if(b.hasAttribute("data-pcoff"))pcRemove();
  else if(b.hasAttribute("data-gcoff"))gcRemove();
  else gcCopy(b);
});
$("#coF").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.name==="gcode"&&mode==="order"){e.preventDefault();gcApply()}});

/* ---------- buying a gift voucher (same dialog, mode "gift") ----------
   POST /api/public/giftcards/buy {amount_cents, qty, name, email, phone?, to_name?, message?, pay, accept, lang, website}; the answers have the
   shapes of POST /api/public/orders (Stripe -> redirect and the same ?order=…&paid= return; transfer -> bank details). Only while ordering is open. */
const GC_AMTS=[2000,3000,5000,10000];
const freshGd=()=>({amt:3000,custom:"",qty:1,name:"",email:"",phone:"",to_name:"",message:"",pay:"",accept:false});
let gd=freshGd();
const eur0=c=>c%100?eur(c):eur(c).replace(/[.,]00(?!\d)/,"");/* "20 €" on the chips */
const gOnline=()=>!!(cfg&&cfg.stripe)&&gd.pay!=="transfer";
function gAmount(){
  if(gd.amt!=="custom")return GC_AMTS.indexOf(gd.amt)>=0?gd.amt:0;
  const m=/^\s*(\d{1,3})(?:[.,]0{1,2})?\s*€?\s*$/.exec(gd.custom||"");if(!m)return 0;
  const n=+m[1];return n>=10&&n<=500?n*100:0;
}
function keepGift(){
  const f=$("#coF");if(mode!=="gift"||!f||!f.elements.email||f.querySelector(".ok"))return;
  ["custom","name","email","phone","to_name","message"].forEach(k=>{if(f.elements[k])gd[k]=f.elements[k].value});
  const a=f.querySelector("[name=amt]:checked");if(a)gd.amt=a.value==="custom"?"custom":+a.value;
  if(f.elements.qty)gd.qty=+f.elements.qty.value||1;
  const pm=f.querySelector("[name=pay]:checked");if(pm)gd.pay=pm.value;
  if(f.elements.accept)gd.accept=f.elements.accept.checked;
}
function giftSumTxt(){const a=gAmount();return{l:`${gd.qty} × ${a?eur0(a):"–"}`,t:a?eur(a*gd.qty):"–"}}
function giftSum(){const x=giftSumTxt(),l=$("#gcSumL"),t=$("#gcTot");if(l){l.textContent=x.l;if(l.nextElementSibling)l.nextElementSibling.textContent=x.t}if(t)t.textContent=x.t}
function renderGift(err){
  const t=s(),g=gt(),xt=xs(),go=$("#coGo");
  $("#coT").textContent=g.t;$("#coBack").hidden=true;
  dl.querySelector(".x").setAttribute("aria-label",(BB.D().close)||"×");
  $("#coFoot").hidden=false;
  const info=`<ul class="gc-info">${g.intro.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`;
  if(!isOpen()){/* the same "ordering closed" state as the cart (DE: closed for Germany); nothing to fill in; no connection -> "Nepavyko prisijungti" */
    $("#coF").innerHTML=info+(cfg||cfgErr?`<p class="err" role="alert">${esc(!cfg&&cfgErr?netT():deOff()?xt.deClosed:BB.D().checkoutNote||t.e.closed)}</p>`:"");
    go.textContent=g.sendB;go.disabled=true;return}
  const v=k=>esc(gd[k]||""),sm=giftSumTxt(),on=gOnline();
  $("#coF").innerHTML=info+`
  <fieldset><legend>${esc(g.amountL)}</legend>
    <div class="chips">${GC_AMTS.map(a=>`<label class="opt"><input type="radio" name="amt" value="${a}"${gd.amt===a?" checked":""}><span>${esc(eur0(a))}</span></label>`).join("")}<label class="opt"><input type="radio" name="amt" value="custom"${gd.amt==="custom"?" checked":""}><span>${esc(g.other)}</span></label></div>
    <label class="f" data-custom${gd.amt==="custom"?"":" hidden"}><span>${esc(g.customL)}</span><input type="text" name="custom" inputmode="numeric" maxlength="6" autocomplete="off" value="${v("custom")}"></label>
    <label class="f"><span>${esc(g.qtyL)}</span><select name="qty">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}"${gd.qty===n?" selected":""}>${n}</option>`).join("")}</select></label>
  </fieldset>
  <fieldset><legend>${esc(g.buyer)}</legend>
    <label class="f"><span>${esc(t.name)}</span><input type="text" name="name" autocomplete="name" maxlength="120" value="${v("name")}"></label>
    <label class="f"><span>${esc(t.email)}</span><input type="email" name="email" autocomplete="email" maxlength="160" value="${v("email")}"></label>
    <label class="f"><span>${esc(g.phoneO)}</span><input type="tel" name="phone" autocomplete="tel" maxlength="40" value="${v("phone")}"></label>
  </fieldset>
  <fieldset><legend>${esc(g.rcpt)}</legend>
    <label class="f"><span>${esc(g.toL)}</span><input type="text" name="to_name" autocomplete="off" maxlength="80" value="${v("to_name")}"></label>
    <label class="f"><span>${esc(g.msgL)}</span><textarea name="message" maxlength="200">${v("message")}</textarea></label>
  </fieldset>
  ${cfg&&cfg.stripe?`<fieldset><legend>${esc(xt.legend)}</legend>
    <label class="opt"><input type="radio" name="pay" value="stripe"${on?" checked":""}><span>${esc(xt.online)}</span></label>
    <label class="opt"><input type="radio" name="pay" value="transfer"${on?"":" checked"}><span>${esc(xt.bank)}</span></label>
  </fieldset>`:""}
  <h3>${esc(g.t)}</h3>
  <ul class="sum"><li><span id="gcSumL">${esc(sm.l)}</span><b>${esc(sm.t)}</b></li>
    <li class="tot"><span>${esc(t.total)}</span><b id="gcTot">${esc(sm.t)}</b></li></ul>
  <label class="acc"><input type="checkbox" name="accept"${gd.accept?" checked":""}><span>${accHTML(t.acc)}</span></label>
  <p class="note" id="coPayNote">${esc(on?g.noteOnline:g.payNote)}</p>
  <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
  <div id="coErr">${err?`<p class="err" role="alert">${esc(err)}</p>`:""}</div>`;
  go.textContent=on?g.send:g.sendB;go.disabled=false;
}
function giftInput(e){const n=e.target.name;if(n==="custom"||n==="name"||n==="email"||n==="phone"||n==="to_name"||n==="message"){gd[n]=e.target.value;if(n==="custom"){giftSum()}}}
function giftChange(e){
  const n=e.target.name,f=$("#coF");
  if(n==="amt"){gd.amt=e.target.value==="custom"?"custom":+e.target.value;const c=f.querySelector("[data-custom]");if(c){c.hidden=gd.amt!=="custom";if(gd.amt==="custom"){const i=c.querySelector("input");if(i)i.focus()}}giftSum()}
  else if(n==="qty"){gd.qty=+e.target.value||1;giftSum()}
  else if(n==="pay"){gd.pay=e.target.value;const p=$("#coPayNote");if(p)p.textContent=gOnline()?gt().noteOnline:gt().payNote;const go=$("#coGo");if(go&&!busy)go.textContent=gOnline()?gt().send:gt().sendB}
  else if(n==="accept")gd.accept=e.target.checked;
}
async function giftSubmit(f){
  if(!isOpen()){renderGift();return}
  keepGift();
  const t=s(),g=gt(),el=f.elements;
  const fail=(msg,field)=>{$("#coErr").innerHTML=`<p class="err" role="alert">${esc(msg)}</p>`;if(field)field.focus()};
  const amt=gAmount();
  if(!amt)return fail(g.e.amount,gd.amt==="custom"?el.custom:f.querySelector("[name=amt]"));
  if(!(Number.isInteger(gd.qty)&&gd.qty>=1&&gd.qty<=10))return fail(g.e.qty,el.qty);
  const name=gd.name.trim(),email=gd.email.trim();
  if(!name)return fail(g.e.contact,el.name);
  if(!email)return fail(g.e.contact,el.email);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail(t.e.email,el.email);
  if(gd.to_name.trim().length>80||gd.message.trim().length>200)return fail(g.e.long,gd.to_name.trim().length>80?el.to_name:el.message);
  if(!gd.accept)return fail(t.e.terms,el.accept);
  const wantOnline=gOnline();
  const body={amount_cents:amt,qty:gd.qty,name,email,pay:wantOnline?"stripe":"transfer",accept:true,lang:BB.lang(),website:el.website.value};
  const ph=gd.phone.trim(),to=gd.to_name.trim(),msg=gd.message.trim();
  if(ph)body.phone=ph;if(to)body.to_name=to;if(msg)body.message=msg;
  busy=true;const go=$("#coGo");go.disabled=true;go.textContent=t.sending;
  let r,data={};
  try{r=await fetch(API+"/api/public/giftcards/buy",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});data=await r.json().catch(()=>({}))}
  catch(x){busy=false;if(mode==="gift")renderGift(t.e.net);return}
  busy=false;
  if(mode!=="gift")return;
  if(r.ok&&data&&data.number){
    if(wantOnline&&typeof data.url==="string"&&/^https:\/\//.test(data.url)){
      try{sessionStorage.setItem("bbOrder",JSON.stringify({n:data.number,e:email,g:1}))}catch(x){}
      gd=freshGd();
      $("#coF").innerHTML=`<div class="ok redir" role="status" data-nr="${esc(data.number)}" data-g="1"><p>${esc(xs().redir)}</p></div>`;
      $("#coFoot").hidden=true;
      location.href=data.url;return}
    gd=freshGd();renderGiftOk(data);return}
  if(r.status===502&&data&&data.error==="stripe_failed"&&data.number){gd=freshGd();renderGiftOk(data,xs().failed);return}
  const code=r.status===429?"rate":data&&data.error;
  if(code==="closed"){cfg&&(cfg.open=false);setButton();renderGift();return}
  if(code==="de_closed"){cfg&&cfg.DE&&(cfg.DE.open=false);setButton();renderGift();return}
  if(code==="stripe_off"){cfg&&(cfg.stripe=false);gd.pay="transfer";renderGift(xs().off);return}
  const k={rate:t.e.rate,email:t.e.email,terms:t.e.terms,accept:t.e.terms,amount:g.e.amount,amount_cents:g.e.amount,qty:g.e.qty,name:g.e.contact,contact:g.e.contact,to_name:g.e.long,message:g.e.long}[code];
  renderGift(k||(BB.lang()==="lt"&&typeof data.message==="string"&&data.message)||t.e.any);
}
function renderGiftOk(r,warn){
  const t=s(),g=gt();
  $("#coT").textContent=g.t;$("#coBack").hidden=true;
  const cards=cleanCards(r.gift_cards);
  $("#coF").innerHTML=`<div class="ok" role="status">
    <h3>${esc(t.okT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(r.number)}</p>
    ${warn?`<p class="err" role="alert">${esc(warn)}</p>`:""}
    ${cards.length?cardsHTML(cards):`<p>${esc(g.okP)}</p>${bankHTML(r.pay||{},r.total_cents)}`}
  </div>`;
  $("#coFoot").hidden=false;
  const go=$("#coGo");go.textContent=t.okBtn;go.disabled=false;
}
/* gift_cards from the order app: [{code, amount_cents, expires_on, url}] – the printable voucher page is only linked when it is an https (or this API's) address */
function cleanCards(a){
  return Array.isArray(a)?a.filter(c=>c&&typeof c.code==="string"&&c.code).slice(0,20).map(c=>({code:c.code.slice(0,40),amount:Number.isInteger(c.amount_cents)?c.amount_cents:null,
    exp:typeof c.expires_on==="string"?c.expires_on:"",url:typeof c.url==="string"&&(/^https:\/\//.test(c.url)||c.url.indexOf(API+"/")===0)?c.url:""})):[];
}
function cardsHTML(cards){
  const g=gt();
  return `<h3>${esc(g.cardsT)}</h3>`+cards.map(c=>`<div class="gcard"><p class="gc-code">${esc(c.code)}</p>
    <p class="gc-meta">${c.amount!=null?`<b>${eur(c.amount)}</b>`:""}${c.amount!=null&&c.exp?" · ":""}${c.exp?esc(g.valid.replace("{d}",gDate(c.exp))):""}</p>
    <p class="gc-act"><button type="button" class="btn btn-q" data-gccopy="${esc(c.code)}">${esc(g.copy)}</button>${c.url?`<a class="btn btn-g" href="${esc(c.url)}" target="_blank" rel="noopener">${esc(g.print)}</a>`:""}</p></div>`).join("")+
    `<p class="note">${esc(g.cardsMail)}</p>`;
}
function gcCopy(b){
  const code=b.getAttribute("data-gccopy")||"",g=gt();
  const done=()=>{b.textContent=g.copied;setTimeout(()=>{if(b.isConnected)b.textContent=gt().copy},2000)};
  const pick=()=>{const p=b.closest(".gcard"),c=p&&p.querySelector(".gc-code");if(c){const r=document.createRange();r.selectNodeContents(c);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(code).then(done,pick);return}}catch(x){}
  pick();
}
BB.giftcard=function(opener){
  if(!cfg)cfgLoad();
  if(dl.open&&mode==="order"&&!$("#coF .ok"))keep();
  /* the buyer's contact from the order form, if any was typed */
  ["name","email","phone"].forEach(k=>{if(!gd[k]&&draft[k])gd[k]=draft[k]});
  mode="gift";ret=null;
  renderGift();
  const cd=document.getElementById("cd");if(cd&&cd.open)BB.closeDlg(cd,true);
  BB.openDlg(dl,opener);
};

/* ---------- cart button ---------- */
function setButton(){
  const b=document.getElementById("checkout"),n=document.getElementById("cNote");if(!b)return;
  if(isOpen()||cfgWait()){b.removeAttribute("aria-disabled");if(n){n.hidden=true;const sp=n.querySelector("span");if(sp&&!sp.hasAttribute("data-t")){sp.setAttribute("data-t","checkoutNote");sp.textContent=BB.D().checkoutNote}}}
  else if(!cfg&&cfgErr){b.removeAttribute("aria-disabled");if(n){n.hidden=false;const sp=n.querySelector("span");if(sp){sp.removeAttribute("data-t");sp.textContent=netT()}}}
  else{b.setAttribute("aria-disabled","true");if(n){n.hidden=false;const sp=n.querySelector("span");
    if(sp){if(deOff()){sp.removeAttribute("data-t");sp.textContent=xs().deClosed}else{sp.setAttribute("data-t","checkoutNote");sp.textContent=BB.D().checkoutNote}}}}
}
let offerOff=false;/* the buyer removed the offered code – not put back until the page is loaded again */
let coWant=null;/* laukiantis „Pereiti prie apmokėjimo“ paspaudimas, kol kraunami nustatymai (tik vienas) */
BB.checkout=function(opener,again){
  const t=BB.D();
  /* nustatymų dar nėra (kraunama arba nepavyko): bandoma dar kartą; laukia tik vienas paspaudimas (coWant), o tęsiama tik jei
     krepšelis dar atidarytas ir paspausta neseniai (≤ 15 s) – kitaip lieka tik atnaujintas mygtukas (setButton per cfgLoad) */
  if(!cfg&&!again){const b=document.getElementById("checkout");if(b)b.setAttribute("aria-busy","true");
    const w=coWant;coWant={opener,at:Date.now()};const pr=cfgLoad(true);if(w)return;
    pr.then(()=>{const q=coWant;coWant=null;if(b)b.removeAttribute("aria-busy");
      const cd=document.getElementById("cd");if(q&&cd&&cd.open&&Date.now()-q.at<=15000)BB.checkout(q.opener,true)});return}
  if(!cfg&&cfgErr){BB.toast(t.checkout,netT(),null,"info");return}
  if(!isOpen()){BB.toast(t.checkout,deOff()?xs().deClosed:t.checkoutNote,null,"info");return}
  if(!BB.cart().size)return;
  mode="order";ret=null;
  /* pasiulymas.js / k/ziemos-kostiumai: the visitor chose the offered code – it is checked and applied at once (quietly, see promoApply);
     also again when the cart changed since the last check */
  if(draft.promo&&draft.promo.sig!==cartSig(lines()))draft.promo=null;
  const oc=offerOff||draft.promo||draft.gift||deOff()?"":offerCode();if(oc&&(!draft.gcode||normCode(draft.gcode)===oc)){draft.gcode=oc;draft.gcErr="";draft.gcOpen=true}
  draft.lfail=false;loadShip();/* refresh the methods and prices; the form below is drawn at once from what is known */
  renderForm();
  const cd=document.getElementById("cd");if(cd&&cd.open)BB.closeDlg(cd,true);
  BB.openDlg(dl,opener);
  if(window.BBstats)BBstats.hit("checkout");
  if(oc&&draft.gcode===oc)promoApply(oc,true);
};
/* ---------- delivery price line under the product and in the cart (LT market; prices and the big-item list from the order app) ---------- */
function priceLine(bulky,kind){
  if(!shipNew())return"";
  /* cart: the prices for this cart (+ the small-cart fee while it applies); product: the base prices and the fee as a note */
  const add=kind==="cart"?smallFee(lines().reduce((a,l)=>a+l.cents*l.qty,0)):0;
  const b=bx(),lk=ship.methods.filter(m=>isLocker(m.id)),co=ship.methods.find(m=>!isLocker(m.id));
  const c=co?(bulky&&ship.bulkyC!=null?Math.max(ship.bulkyC,co.price_cents):co.price_cents)+add:null;
  let t="";
  if(bulky){if(c==null)return"";t=b[kind+"Big"].replace("{c}",eur(c))}
  else{const l=lk.length?Math.min(...lk.map(m=>m.price_cents))+add:null;if(l==null||c==null)return"";t=b[kind].replace("{l}",eur(l)).replace("{c}",eur(c))}
  const fr=ship.freeSet?ship.free:0,sc=smallCfg();
  if(kind==="pd"&&sc)t+=" · "+(BS[BB.lang()]||BS.en).replace("{m}",eur0(sc.lim)).replace("{f}",eur0(sc.fee));
  if(kind==="pd"&&fr)t+=" · "+b.free.replace("{f}",fr%100?eur(fr):eur(fr).replace(/[.,]00(?!\d)/,""));/* "79 €" like the rest of the site */
  return t;
}
/* product: next to the price (above the legal line); cart: the cart's add-on slot */
function infoEl(id,slot){let e=document.getElementById(id);if(e)return e;
  const lg=slot==="pd"?document.getElementById("pdLegal"):null,sl=lg?lg.parentNode:BB.slot(slot);if(!sl)return null;
  e=document.createElement("p");e.id=id;e.className="co-shipinfo";lg?sl.insertBefore(e,lg):sl.appendChild(e);return e}
function setInfo(e,t){if(!e)return;e.hidden=!t;e.innerHTML=t?`<svg class="ui" viewBox="0 0 24 24" aria-hidden="true"><use href="#u-truck"/></svg><span>${esc(t)}</span>`:""}
/* ---------- Christmas: order-by date under the delivery line (LT market, until 12-24 Vilnius time) ----------
   Delivery takes 2–5 working days from payment; paid by Sun 12-20 -> working days 12-21…12-23 only (12-24…26 are holidays), so
   the line says "should arrive", not a promise. After XD.by: the gift voucher (sent by e-mail at once).
   Data tekstuose – {d}, imama tik iš XD.by (keisti vienoje vietoje). */
const XD={by:"2026-12-20",end:"2026-12-24",
  t:{lt:["Kalėdoms: užsakyk ir apmokėk iki {d} – siuntinys turėtų spėti iki Kalėdų.","Siuntinys iki Kalėdų jau gali nespėti – dovanok dovanų kuponą, jis atkeliauja el. paštu iš karto.","Dovanų kuponas"],
     en:["For Christmas: order and pay by {d} – your parcel should arrive before Christmas.","A parcel may no longer arrive before Christmas – give a gift voucher instead, it arrives by e-mail right away.","Gift voucher"],
     ru:["К Рождеству: закажите и оплатите до {d} – посылка должна успеть к Рождеству.","Посылка может уже не успеть к Рождеству – подарите подарочный сертификат, он приходит по e-mail сразу.","Подарочный сертификат"],
     pl:["Na Święta: zamów i zapłać do {d} – paczka powinna dotrzeć przed Świętami.","Paczka może już nie zdążyć przed Świętami – podaruj bon podarunkowy, przychodzi e-mailem od razu.","Bon podarunkowy"],
     de:["Zu Weihnachten: bis {d} bestellen und bezahlen – das Paket sollte vor Weihnachten ankommen.","Ein Paket kommt evtl. nicht mehr vor Weihnachten an – verschenke einen Gutschein, er kommt sofort per E-Mail.","Geschenkgutschein"]}};
const XDL={lt:"lt-LT",en:"en-GB",de:"de-DE",ru:"ru-RU",pl:"pl-PL"};
/* XD.by kalbos forma: „gruodžio 20 d.“, „20 December“, „20. Dezember“, „20 декабря“, „20 grudnia“ */
function xdDate(){try{return new Date(XD.by+"T12:00:00Z").toLocaleDateString(XDL[BB.lang()]||"en-GB",{month:"long",day:"numeric",timeZone:"UTC"})}catch(e){return XD.by}}
const vDay=()=>{try{return new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Vilnius"})}catch(e){return new Date().toISOString().slice(0,10)}};
function xmasLine(e){
  if(!e)return;
  const d=vDay();
  if(MK()!=="LT"||d>XD.end){e.hidden=true;e.innerHTML="";return}
  const t=XD.t[BB.lang()]||XD.t.en,late=d>XD.by;
  e.hidden=false;
  e.innerHTML=`<svg class="ui" viewBox="0 0 24 24" aria-hidden="true"><use href="#u-clock"/></svg><span>${esc(late?t[1]:t[0].replace("{d}",xdDate()))}${late?` <button type="button" class="lnk" data-xgift>${esc(t[2])}</button>`:""}</span>`;
  const b=e.querySelector("[data-xgift]");if(b)b.onclick=()=>BB.giftcard(b);
}
function xmasEl(id,after){let e=document.getElementById(id);if(e)return e;
  const a=document.getElementById(after);if(!a||!a.parentNode)return null;
  e=document.createElement("p");e.id=id;e.className="co-shipinfo co-xmas";a.parentNode.insertBefore(e,a.nextSibling);return e}
/* ---------- cart: what is still missing (LT market only), under the free-delivery meter ----------
   a) items below the order minimum (/api/public/config LT.min_cents; no config -> no line): how much is left;
   b) code NAUJI2027 until 2027-01-10 (Vilnius time): items below 60 € (all items, as the order app counts) -> how much is left to −10 %;
      from 60 € -> "enter NAUJI2027 – save up to Z", Z = 10 % of the items NOT on promotion (the order app may give less: margin rule).
   Only texts: the discount itself is checked by the order app. Hidden once the code is applied in the order form or an order with it
   was sent from this browser (localStorage bb_promo_used). Keep KAL equal to the code's settings in admin ("Kodai") and pasiulymas.js. */
const KAL={code:"NAUJI2027",pct:10,min:6000,end:"2027-01-10"};
const GT={lt:{small:"Pridėk dar {x} – pristatymas atpigs {f}",min:"Iki minimalios užsakymo sumos ({m}) liko {x}",left:"Iki −10 % su kodu {c} liko {x}",ok:"Atsiskaitydamas įvesk {c} – sutaupysi iki {x}",au:"Kodas {c} prisitaikys pats – sutaupysi iki {x}",no:"akcijinėms prekėms netaikoma"},
  en:{small:"Add {x} more – delivery gets {f} cheaper",min:"{x} left to the minimum order value ({m})",left:"{x} more for −10% with code {c}",ok:"Enter {c} at checkout – save up to {x}",au:"Code {c} is applied automatically at checkout – save up to {x}",no:"not valid on sale items"},
  ru:{small:"Добавьте ещё {x} – доставка подешевеет на {f}",min:"До минимальной суммы заказа ({m}) осталось {x}",left:"До −10 % по коду {c} осталось {x}",ok:"При оформлении введите {c} – сэкономите до {x}",au:"Код {c} применится сам при оформлении – сэкономите до {x}",no:"на товары по акции не распространяется"},
  pl:{small:"Dodaj jeszcze {x} – dostawa stanieje o {f}",min:"Do minimalnej wartości zamówienia ({m}) brakuje {x}",left:"Do −10% z kodem {c} brakuje {x}",ok:"Przy zamówieniu wpisz {c} – zaoszczędzisz do {x}",au:"Kod {c} zostanie zastosowany automatycznie – zaoszczędzisz do {x}",no:"nie dotyczy produktów w promocji"},
  de:{small:"Noch {x} – der Versand wird {f} günstiger",min:"Bis zum Mindestbestellwert ({m}) fehlen noch {x}",left:"Noch {x} bis −10 % mit dem Code {c}",ok:"Gib an der Kasse {c} ein – du sparst bis zu {x}",au:"Der Code {c} wird an der Kasse automatisch eingelöst – du sparst bis zu {x}",no:"nicht für reduzierte Artikel"}};
/* a variant on a price promotion now (catalog-lt.js akc, same dates as index.html akcList and the order app's "sale") */
function akcSku(sku){const a=window.CATALOG_LT&&window.CATALOG_LT.akc,l=Array.isArray(a)?a:a?[a]:[],t=vDay();
  return l.some(x=>x&&x.sku&&Object.prototype.hasOwnProperty.call(x.sku,sku)&&!(x.iki&&t>x.iki)&&!(x.nuo&&t<x.nuo))}
function kalUsed(){if(draft.promo&&draft.promo.code===KAL.code&&draft.promo.sig===cartSig(lines()))return true;try{return localStorage.getItem("bb_promo_used")===KAL.code}catch(e){return false}}
/* this browser's buyer has used the code (order sent with it, or the order app said "already used by you"): no more reminders */
function kalMark(c){try{localStorage.setItem("bb_promo_used",String(c||"").toUpperCase())}catch(e){}}
function goalEl(){let e=document.getElementById("coGoal");if(e)return e;
  const sh=document.querySelector("#cd .c-ship");if(!sh)return null;
  e=document.createElement("div");e.id="coGoal";e.hidden=true;sh.insertBefore(e,sh.querySelector("small"));return e}
function paintGoal(){
  const e=goalEl();if(!e)return;
  const ls=MK()==="LT"?lines():[],g=GT[BB.lang()]||GT.en,row=(ic,t)=>`<p><svg class="ui" viewBox="0 0 24 24" aria-hidden="true"><use href="#${ic}"/></svg><span>${t}</span></p>`;
  const fill=(t,x)=>esc(t).replace("{x}",`<b>${esc(x)}</b>`).replace("{c}",`<b>${esc(KAL.code)}</b>`).replace("{m}",esc(eur0(min)));
  const items=ls.reduce((a,l)=>a+l.cents*l.qty,0),min=cfg&&cfg.LT&&Number.isInteger(cfg.LT.min_cents)?cfg.LT.min_cents:0;
  let h="";
  if(ls.length){
    const sc=smallCfg();
    if(min&&items<min)h=row("u-info",fill(g.min,eur(min-items)));/* below the minimum: only this line (the cart stays short) */
    else if(sc&&items<sc.lim)h=row("u-truck",fill(g.small,eur(sc.lim-items)).replace("{f}",`<b>${esc(eur0(sc.fee))}</b>`));/* small cart: how much is left to the cheaper delivery */
    else if(vDay()<=KAL.end&&!kalUsed()){
      /* only promotion items in the cart: the code gives nothing – no line */
      const z=ls.reduce((a,l)=>a+(akcSku(l.sku)?0:Math.round(l.cents*KAL.pct/100)*l.qty),0);
      if(z>0&&!(z<1000&&dovKind(ls)))/* the gift is worth more than the code: only the gift line */h=items<KAL.min?row("u-tag",fill(g.left,eur(KAL.min-items))):row("u-tag",`${fill(!offerOff&&offerCode()===KAL.code?g.au:g.ok,eur(z))} <span class="co-gn">(${esc(g.no)})</span>`);
    }
  }
  const dv=!(min&&items<min)&&dovC();
  if(dv){const k=dovKind(ls);if(k)h+=row("u-tag",`${esc(dovT(dt().has,k))} <span class="co-gn">(${esc(dt().no)})</span>`);else if(ls.length&&items>=dv.min_cents*.3)h+=row("u-tag",esc(dt().left).replace("{x}",`<b>${esc(eur(dv.min_cents-items))}</b>`))}
  if(e.innerHTML!==h)e.innerHTML=h;e.hidden=!h;
}
let pdI=-1;
function paintInfo(){
  const p=pdI>=0?BB.P[pdI]:null;
  setInfo(infoEl("coShipPd","pd"),p?priceLine(!!(ship&&ship.bulky.has(p.k)),"pd"):"");
  setInfo(infoEl("coShipCart","cart"),BB.cart().size?priceLine(cartBulky(),"cart"):"");
  xmasLine(p?xmasEl("coXmasPd","coShipPd"):null);dovPd(p);
  const xc=xmasEl("coXmasCart","coShipCart");if(xc){if(BB.cart().size)xmasLine(xc);else{xc.hidden=true;xc.innerHTML=""}}
  paintGoal();
}
BB.on("pd",d=>{pdI=Number.isInteger(d.i)?d.i:-1;paintInfo()});
BB.on("cart",paintInfo);BB.on("cartopen",paintInfo);BB.on("lang",paintInfo);BB.on("market",paintInfo);
/* ---------- „Kas 10-as pirkėjas laimi“: GET /api/public/winner -> {on,every,left,max_cents,days} arba {on:false} ----------
   Juostą viršuje ir taisykles piešia index.html (BB.setWin, BB.winMsg); čia – būsenos krovimas ir eilutės krepšelyje bei užsakymo formoje.
   Nepavyko arba on:false -> nieko nerodoma. Atnaujinama grįžus į puslapį (focus / visibilitychange) ir atidarius krepšelį,
   ne dažniau kaip kartą per minutę (serveris atsakymą leidžia laikyti podėlyje 60 s). */
const wnOk=d=>!!d&&d.on===true&&[d.every,d.left,d.max_cents,d.days].every(Number.isInteger)&&d.every>=2&&d.left>=1&&d.left<=d.every&&d.max_cents>0&&d.days>0;
function wnLoad(){
  if(wnBusy||(wnAt&&Date.now()-wnAt<60000))return;wnBusy=true;wnAt=Date.now();
  const ac=typeof AbortController==="function"?new AbortController():null,tm=ac?setTimeout(()=>ac.abort(),10000):0;
  fetch(API+"/api/public/winner",ac?{signal:ac.signal}:undefined).then(r=>r.ok?r.json():null).catch(()=>null).then(d=>{
    clearTimeout(tm);wnBusy=false;
    WN=wnOk(d)?{on:true,every:d.every,left:d.left,max_cents:d.max_cents,days:d.days}:null;
    /* setWin: on:false perduodamas (taisyklėse – „Šiuo metu akcija nevyksta“), nepavykus – null (taisyklės nekeičiamos) */
    if(BB.setWin)BB.setWin(WN||(d&&d.on===false?{on:false}:null));paintWin();paintWinF();
  });
}
const winRow=m=>`${esc(m.t)} <button type="button" class="lnk" data-kas10 aria-haspopup="dialog">${esc(m.r)}</button>`;
/* krepšelis: virš „Pristatymas · …“ eilutės (tik kai krepšelyje yra prekių) */
function paintWin(){
  let e=document.getElementById("coWin");
  if(!e){const sh=document.querySelector("#cd .c-ship");if(!sh)return;e=document.createElement("div");e.id="coWin";e.hidden=true;sh.insertBefore(e,sh.querySelector("small"))}
  const m=WN&&BB.winMsg&&BB.cart().size?BB.winMsg("s"):null,h=m?`<p><span aria-hidden="true">🎉</span><span>${winRow(m)}</span></p>`:"";
  if(e._h!==h){e.innerHTML=h;e._h=h}e.hidden=!h;
}
/* užsakymo forma: po sumų lentele, su pastaba, kad eilė skaičiuojama pagal apmokėjimą */
function paintWinF(){const e=document.getElementById("coWinF");if(!e)return;const m=WN&&BB.winMsg?BB.winMsg("form"):null;e.innerHTML=m?"🎉 "+winRow(m):"";e.hidden=!m}
BB.on("cart",paintWin);BB.on("lang",paintWin);BB.on("market",paintWin);BB.on("cartopen",()=>{paintWin();wnLoad()});
addEventListener("focus",wnLoad);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")wnLoad()});
wnLoad();
/* /api/public/config: iki 3 bandymų (po 1,5 s ir 4 s), kiekvienas ≤ 12 s; nepavyko -> cfgErr ("Nepavyko prisijungti…").
   Bandoma vėl atidarius krepšelį, paspaudus „Pereiti prie apmokėjimo“, atidarius dovanų kuponą ir grįžus ryšiui. cfg.open===false – tikrai uždaryta. */
function cfgFetch(){
  const ac=typeof AbortController==="function"?new AbortController():null,tm=ac?setTimeout(()=>ac.abort(),12000):0;
  return fetch(API+"/api/public/config",ac?{signal:ac.signal}:undefined).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json()})
    .then(c=>{clearTimeout(tm);if(!c||typeof c!=="object")throw new Error("cfg");return c},e=>{clearTimeout(tm);throw e});
}
function cfgLoad(now){
  if(cfg)return Promise.resolve(cfg);
  if(cfgErr){cfgErr=false;setButton();rerender()}/* bandant vėl (paspaudus, atidarius krepšelį, grįžus ryšiui) – „kraunama“, ne „nepavyko“; ir kai bandymas jau vyksta */
  if(cfgP)return cfgP;
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),tries=now?2:3;
  const go=k=>cfgFetch().catch(e=>k+1<tries?wait(k?4000:1500).then(()=>go(k+1)):Promise.reject(e));
  cfgP=go(0).then(c=>{cfg=c;cfgErr=false;cfgDone=true;cfgP=null;if(BB.setDeOpen)BB.setDeOpen(!!(c.DE&&c.DE.open===true));setButton();rerender();paintInfo();dovBan();return c},
    ()=>{cfgErr=true;cfgDone=true;cfgP=null;setButton();rerender();return null});
  return cfgP;
}
function load(){
  /* DE: "add to basket" only once the order app opens DE orders (DE.open===true); no answer -> stays closed */
  setButton();cfgLoad();
  loadShip();
}
load();
BB.on("cartopen",()=>{if(!cfg)cfgLoad()});
addEventListener("online",()=>{if(!cfg)cfgLoad()});

/* ---------- unfinished order: "Remind me once by e-mail if I don't finish my order" ----------
   Nothing is sent without the tick. Only while the box is ticked and the e-mail is valid, the order app (POST /api/public/cart-drafts) gets:
   e-mail, language, market and the basket's item keys and quantities – no name, phone or address. Updated (debounced) when the basket or the
   e-mail changes; an empty basket or unticking deletes the server record (unticking also forgets it here). A random browser ID (localStorage
   bb_rem) is created only when the box is ticked. After an order the state is cleared (the order app stops the reminder itself). The tick is
   remembered here for 7 days at most (then the box is unticked again), so one tick never keeps producing reminders. */
const REM_K="bb_rem",REM_EM=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,REM_TTL=7*864e5;
let rem=(()=>{try{const o=JSON.parse(localStorage.getItem(REM_K)||"null");if(o&&o.on===true&&typeof o.bid==="string"&&/^[\w-]{16,64}$/.test(o.bid)&&typeof o.at==="number"&&Date.now()-o.at<REM_TTL)return{on:true,bid:o.bid,email:typeof o.email==="string"?o.email:"",at:o.at};localStorage.removeItem(REM_K)}catch(x){}return{on:false,bid:"",email:""}})();
let remT=0,remSig="";
function remSave(){try{if(rem.on)localStorage.setItem(REM_K,JSON.stringify({on:true,bid:rem.bid,email:rem.email,at:rem.at}));else localStorage.removeItem(REM_K)}catch(x){}}
function remBid(){const a=new Uint8Array(18);crypto.getRandomValues(a);return Array.from(a,b=>("0"+b.toString(16)).slice(-2)).join("")}
function remPost(path,body){return fetch(API+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),keepalive:true})}
function remSend(){
  clearTimeout(remT);if(!rem.on||!cfg||!cfg.remind_cart)return;
  const f=$("#coF"),inp=dl.open&&mode==="order"&&f&&f.elements&&f.elements.email;
  const email=String(inp?inp.value:(draft.email||rem.email||"")).trim().toLowerCase();
  const items=Array.from(BB.cart()).filter(([k,q])=>q>0&&BB.resolve(k)).slice(0,100).map(([k,q])=>({k,q:Math.min(99,q)}));
  if(!items.length){if(remSig!=="-"){remSig="-";remPost("/api/public/cart-drafts/delete",{bid:rem.bid}).catch(()=>{remSig=""})}return}
  if(!REM_EM.test(email)||email.length>160)return;
  if(rem.email!==email){rem.email=email;remSave()}
  const lang=BB.lang(),market=BB.market()==="de"?"de":"lt",sig=JSON.stringify([email,lang,market,items]);if(sig===remSig)return;remSig=sig;
  remPost("/api/public/cart-drafts",{bid:rem.bid,email,lang,market,consent:true,items}).then(r=>{if(!r.ok)remSig=""}).catch(()=>{remSig=""});
}
function remLater(){clearTimeout(remT);if(rem.on)remT=setTimeout(remSend,1500)}
function remToggle(on){
  clearTimeout(remT);remSig="";
  if(on){rem={on:true,bid:rem.bid||remBid(),email:"",at:Date.now()};remSave();remSend();return}
  const bid=rem.bid;rem={on:false,bid:"",email:""};remSave();
  if(bid)remPost("/api/public/cart-drafts/delete",{bid}).catch(()=>{});
}
function remDone(){clearTimeout(remT);remSig="";rem={on:false,bid:"",email:""};remSave()}
BB.on("cart",remLater);BB.on("market",remLater);BB.on("lang",remLater);
/* the reminder e-mail's link ?krepselis=<token>: the basket is restored from the order app and opened; the token leaves the address bar at once */
function cartRestore(tok){
  fetch(API+"/api/public/cart-drafts/restore?t="+encodeURIComponent(tok),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{
    if(!d||!Array.isArray(d.items))return;
    d.items.forEach(x=>{if(!x||typeof x.k!=="string"||!BB.resolve(x.k))return;const q=Math.max(1,Math.min(99,x.q|0)),cur=BB.cart().get(x.k)||0;if(q>cur)BB.setQty(x.k,q)});
    const go=()=>setTimeout(()=>{if(!document.querySelector("dialog[open]"))BB.openCart()},300);
    if(document.readyState==="complete")go();else addEventListener("load",go);
  }).catch(()=>{});
}
const rerender=()=>{if(dl.open&&!$("#coF .ok")){if(mode==="gift"){keepGift();renderGift()}else{keep();renderForm()}}else if(dl.open&&ret&&$("#coF .ok[data-ret]"))renderRet()};
BB.on("lang",()=>{rerender();setButton()});BB.on("market",()=>{rerender();setButton()});BB.on("lang",dovBan);BB.on("market",dovBan);BB.on("cart",rerender);

/* ---------- return from Stripe Checkout (?order=BB-…&paid=1|0) ----------
   The page never claims "paid" on its own: the shop's order app is asked (POST /api/public/orders/status, order no. + e-mail) and answers paid=true
   only after Stripe's signed webhook confirmed the payment. paid=1 but not yet confirmed -> neutral text, polled a few times.
   paid=0 (cancelled) -> the order and the bank-transfer details as a fallback. The e-mail comes from this tab's sessionStorage (set when the order was placed). */
let ret=null;
function renderRet(){
  if(!ret)return;
  const t=s(),xt=xs(),g=gt(),st=ret.st,confirmed=!!(st&&st.found&&st.paid);
  /* a gift voucher purchase: its codes (gift_cards) once the payment is confirmed; a normal order paid partly by a voucher: gift_cents */
  const cards=st?cleanCards(st.gift_cards):[],isG=!!ret.g||cards.length>0,part=st?promoPartHTML(st.promo_cents)+giftPartHTML(st.gift_cents):"";
  let h;
  if(confirmed||ret.flag==="1"){
    h=`<h3>${esc(confirmed?xt.paidT:xt.pendT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(ret.nr)}</p><p>${esc(confirmed?xt.paidP:xt.pendP)}</p>${part}`+
      (cards.length?cardsHTML(cards):isG?`<p class="note">${esc(g.cardsWait)}</p>`:"");
  }else{
    const bank=st&&st.found&&st.pay&&st.pay.iban?bankHTML(st.pay,st.total_cents):"";
    const msg=bank?xt.cancP:st&&st.found&&st.cancelled?xt.cancDone:st&&st.found&&st.pending?xt.cancPend:xt.cancNo.replace("{h}",String((cfg&&cfg.unpaid_cancel_h)||72));
    h=`<h3>${esc(xt.cancT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(ret.nr)}</p><p>${esc(msg)}</p>${part}${bank&&isG?`<p class="note">${esc(g.cardsWait)}</p>`:""}${bank}`;
  }
  $("#coT").textContent=isG?g.t:t.t;$("#coBack").hidden=isG;
  $("#coF").innerHTML=`<div class="ok" role="status" data-ret="${esc(ret.nr)}">${h}</div>`;
  if(!isG&&(confirmed||ret.flag==="1"))svMount(ret.nr);
  if(confirmed||ret.flag==="1")fbMount();
  $("#coFoot").hidden=false;
  const go=$("#coGo");go.textContent=t.okBtn;go.disabled=false;
}
/* paid=0 (cancel_url): the order app first closes the still open Stripe session (no double payment) and only then returns the bank details */
async function payCancel(nr,email){
  const r=await fetch(API+"/api/public/orders/pay-cancel",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({number:nr,email})});
  return r.ok?r.json():null;
}
async function orderStatus(nr,email){
  const r=await fetch(API+"/api/public/orders/status",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({number:nr,email})});
  return r.ok?r.json():null;
}
async function showReturn(nr,flag){
  let email="",gift=false;
  try{const o=JSON.parse(sessionStorage.getItem("bbOrder")||"null");if(o&&o.n===nr&&typeof o.e==="string"){email=o.e;gift=!!o.g;if(!gift)svOrder(nr,email)}}catch(x){}
  const ask=async()=>{if(!email)return null;try{return await (flag==="0"?payCancel:orderStatus)(nr,email)}catch(x){return null}};
  ret={nr,flag,st:await ask(),g:gift};
  renderRet();
  if(!dl.open)BB.openDlg(dl);
  if(flag==="1"&&email&&!(ret.st&&ret.st.paid)){
    for(let i=0;i<8;i++){
      await new Promise(r=>setTimeout(r,4000));
      if(!dl.open||!ret||ret.nr!==nr)return;
      const st=await ask();
      if(st&&st.paid){ret.st=st;if($("#coF .ok[data-ret]"))renderRet();return}
    }
  }
}
/* back button from Stripe (bfcache): the page is restored with the "redirecting" notice – show the "payment not completed" view instead */
addEventListener("pageshow",e=>{
  const r=e.persisted&&$("#coF .ok.redir");
  if(r){const nr=r.dataset.nr;ret={nr,flag:"0",st:null,g:r.dataset.g==="1"};try{const o=JSON.parse(sessionStorage.getItem("bbOrder")||"null");if(o&&o.n===nr)payCancel(nr,o.e).then(st=>{ret.st=st;renderRet()}).catch(()=>{})}catch(x){}renderRet()}
});
(function(){
  try{
    const u=new URLSearchParams(location.search),nr=(u.get("order")||"").toUpperCase(),flag=u.get("paid");
    if(u.has("krepselis")){/* runs before the deferred scripts (stats.js): the token never reaches statistics or a bookmark */
      const tok=u.get("krepselis")||"";u.delete("krepselis");const q=u.toString();
      history.replaceState(history.state,"",location.pathname+(q?"?"+q:"")+location.hash);
      if(/^[\w-]{20,64}$/.test(tok))cartRestore(tok);
    }
    /* order numbers BB-2026-001; a voucher purchase may use its own prefix (e.g. DK-2026-001) – a voucher CODE (BB-7K3P-Q9XM) never matches */
    if(/^[A-Z]{2,4}-\d{4}-\d{3,}$/.test(nr)&&(flag==="0"||flag==="1")){
      u.delete("order");u.delete("paid");const q=u.toString();
      history.replaceState(history.state,"",location.pathname+(q?"?"+q:"")+location.hash);
      setTimeout(()=>showReturn(nr,flag),400);
    }
    else if(u.has("kuponas")){/* ?kuponas=1 opens the gift voucher dialog (after the page's first render) */
      u.delete("kuponas");const q=u.toString();
      history.replaceState(history.state,"",location.pathname+(q?"?"+q:"")+location.hash);
      const run=()=>setTimeout(()=>{if(!dl.open)BB.giftcard()},400);
      if(document.readyState==="complete")run();else addEventListener("load",run);
    }
  }catch(x){}
})();

/* ---------- withdrawal form "Atsisakyti sutarties" (EU 2023/2673 art. 11a) ----------
   Mounted by index.html (renderInfo) into #wdHost in the info dialog (topics withdraw and terms); the footer link opens it.
   Texts: T[lang].wd. POST {API}/api/public/withdrawals. The notice is only "received": no mail is promised as already sent. */
const wcss=document.createElement("style");
wcss.textContent=`
#wdHost [hidden]{display:none!important}
#wdHost{scroll-margin-top:12px}
#wdHost fieldset{border:0;margin:0 0 4px;padding:0;min-width:0}
#wdHost legend{font-size:14px;color:var(--ink-2);margin:0 0 6px;padding:0}
#wdHost .f{display:block;margin:0 0 12px}
#wdHost .f>span{display:block;font-size:14px;color:var(--ink-2);margin-bottom:5px}
#wdHost input[type=text],#wdHost input[type=email],#wdHost textarea{display:block;width:100%;min-height:46px;padding:10px 12px;border:1px solid var(--field);border-radius:3px;background:var(--surface);color:var(--ink);font:400 16px/1.3 var(--fb)}
#wdHost textarea{min-height:84px;resize:vertical}
#wdHost input:focus,#wdHost textarea:focus{outline:0;border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#wdHost .opt{display:flex;align-items:center;gap:12px;min-height:46px;padding:8px 14px;border:1px solid var(--line-2);border-radius:3px;margin-bottom:8px;cursor:pointer;font-size:15.5px;color:var(--ink)}
#wdHost .opt:has(input:checked){border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
#wdHost .opt input,#wdHost .acc input{width:20px;height:20px;accent-color:var(--accent);flex:none;margin:0}
#wdHost .hint{display:block;font-size:13.5px;color:var(--ink-3);margin-top:5px}
#wdHost .acc{display:flex;gap:12px;align-items:flex-start;margin:16px 0 6px;font-size:15.5px;line-height:1.45;color:var(--ink);cursor:pointer}
#wdHost .note{font-size:13.5px;line-height:1.45;color:var(--ink-3);margin:8px 0 12px}
#wdHost .err{margin:12px 0;padding:10px 12px;border-left:3px solid var(--accent);background:var(--bg-2);font-size:14.5px;color:var(--ink)}
#wdHost .btn{width:100%;min-height:50px}
#wdHost .wd-ok{padding:14px 16px;border-left:3px solid var(--accent);background:var(--bg-2)}
#wdHost .wd-ok h3{margin:0 0 10px}
#wdHost .wd-ok dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0 0 10px;font-size:15px}
#wdHost .wd-ok dt{color:var(--ink-2)}#wdHost .wd-ok dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums;word-break:break-word}
#wdHost .wd-ok p{margin:0}
.foot .fl.fl-wd{font-weight:600}
`;
document.head.appendChild(wcss);

const WLOC={lt:"lt-LT",de:"de-DE",en:"en-GB",ru:"ru-RU",pl:"pl-PL"};
let WD={order:"",email:"",mode:"all",list:"",note:"",accept:false},wdDone=null,wdBusy=false,wdHost=null;
const wt=()=>BB.D().wd||BB.T.en.wd;
function wdWhen(iso){
  const d=new Date(iso);if(isNaN(d))return "";
  try{return d.toLocaleString(WLOC[BB.lang()]||"en-GB",{dateStyle:"medium",timeStyle:"short"})}catch(e){return d.toLocaleString()}
}
/* one item per line: "code × qty" (separator × * ; or " x "); no separator = quantity 1 (a code may itself contain spaces) */
function wdParse(txt){
  const lines=txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!lines.length)return{empty:true};
  if(lines.length>100)return{max:true};
  const items=[];
  for(const l of lines){
    const m=/^(.+?)\s*(?:×|\*|;|\sx\s)\s*(\d{1,4})$/i.exec(l);
    const sku=(m?m[1]:l).trim(),qty=m?+m[2]:1;
    if(!sku||sku.length>64||qty<1||qty>999)return{bad:l};
    items.push({sku,qty});
  }
  return{items};
}
function wdRender(err){
  if(!wdHost||!wdHost.isConnected)return;
  const t=wt(),w=WD,v=k=>esc(w[k]);
  if(wdDone){
    const when=wdWhen(wdDone.at);
    wdHost.innerHTML=`<h3>${esc(t.t)}</h3><div class="wd-ok" role="status" tabindex="-1"><h3>${esc(t.okT)}</h3><dl><dt>${esc(t.okNr)}</dt><dd>${esc(wdDone.receipt)}</dd>${when?`<dt>${esc(t.okAt)}</dt><dd>${esc(when)}</dd>`:""}</dl><p>${esc(t.okP)}</p></div>`;
    return;
  }
  wdHost.innerHTML=`<h3>${esc(t.t)}</h3><p>${esc(t.intro)}</p>
  <form class="wd-f" novalidate>
    <label class="f"><span>${esc(t.ordL)}</span><input type="text" name="order" required maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${v("order")}"></label>
    <label class="f"><span>${esc(t.emL)}</span><input type="email" name="email" required maxlength="160" autocomplete="email" value="${v("email")}"></label>
    <fieldset><legend>${esc(t.itL)}</legend>
      <label class="opt"><input type="radio" name="mode" value="all"${w.mode==="all"?" checked":""}><span>${esc(t.all)}</span></label>
      <label class="opt"><input type="radio" name="mode" value="some"${w.mode==="some"?" checked":""}><span>${esc(t.some)}</span></label>
      <label class="f" data-list${w.mode==="some"?"":" hidden"}><span>${esc(t.listL)}</span><textarea name="list" maxlength="6000" spellcheck="false" placeholder="${esc(t.listP)}">${v("list")}</textarea><small class="hint">${esc(t.listP)}</small></label>
    </fieldset>
    <label class="f"><span>${esc(t.noteL)}</span><textarea name="note" maxlength="1000">${v("note")}</textarea></label>
    <label class="acc"><input type="checkbox" name="accept"${w.accept?" checked":""}><span>${esc(t.acc)}</span></label>
    <p class="note">${esc(t.notice)}</p>
    <div id="wdErr" aria-live="polite">${err?`<p class="err" role="alert">${esc(err)}</p>`:""}</div>
    <button type="submit" class="btn btn-p"${wdBusy?" disabled":""}>${esc(wdBusy?t.sending:t.btn)}</button>
  </form>`;
}
async function wdSubmit(f){
  if(wdBusy)return;
  const t=wt(),el=f.elements,fail=(k,field,extra)=>{
    const box=f.querySelector("#wdErr");box.innerHTML='<p class="err" role="alert"></p>';
    box.firstChild.textContent=(t.e[k]||t.e.any).replace("{l}",extra||"");
    if(field)field.focus()};
  const order=el.order.value.trim(),email=el.email.value.trim();
  if(!order)return fail("order",el.order);
  if(!/^[A-Za-z0-9][A-Za-z0-9-]{2,39}$/.test(order))return fail("orderF",el.order);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>160)return fail("email",el.email);
  let items="all";
  if(WD.mode==="some"){
    const p=wdParse(el.list.value);
    if(p.empty)return fail("items",el.list);
    if(p.max)return fail("itemsMax",el.list);
    if(p.bad)return fail("itemsF",el.list,p.bad);
    items=p.items;
  }
  if(!el.accept.checked)return fail("accept",el.accept);
  const body={order_number:order,email,items,market:MK()};
  const note=el.note.value.trim();if(note)body.note=note;
  wdBusy=true;wdRender();
  let r,data={};
  try{r=await fetch(API+"/api/public/withdrawals",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});data=await r.json().catch(()=>({}))}
  catch(x){wdBusy=false;wdRender(wt().e.net);return}
  wdBusy=false;
  if(r.status===201&&data&&data.ok&&data.receipt){
    wdDone={receipt:String(data.receipt),at:data.received_at};
    WD={order:"",email:"",mode:"all",list:"",note:"",accept:false};
    wdRender();
    const ok=wdHost&&wdHost.querySelector(".wd-ok");if(ok)ok.focus({preventScroll:true});
    return;
  }
  const e=wt().e,code=r.status===429?"rate":data&&data.error;
  const k=code==="rate"?"rate":code==="order_number"?"orderF":code==="email"?"email":code==="items"?"itemsS":"any";
  wdRender(e[k]||e.any);
}
BB.mountWithdraw=function(host){
  if(!host)return;
  wdHost=host;wdRender();
  host.addEventListener("input",e=>{const n=e.target.name;if(n==="order"||n==="email"||n==="list"||n==="note")WD[n]=e.target.value});
  host.addEventListener("change",e=>{
    const n=e.target.name;
    if(n==="mode"){WD.mode=e.target.value;const l=host.querySelector("[data-list]");if(l)l.hidden=WD.mode!=="some"}
    else if(n==="accept")WD.accept=e.target.checked;
  });
  host.addEventListener("submit",e=>{e.preventDefault();return wdSubmit(e.target)});
};
})();
