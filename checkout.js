/* BalticBite checkout: the cart's "Pereiti prie apmokėjimo" opens this form; the order goes to the shop's order app
   (admin.balticbite.eu), which checks every price and stock flag against this catalog and answers with the order number.
   The button stays disabled ("Užsakymų kol kas nepriimame") until the order app says orders are open. */
(function(){
"use strict";
const BB=window.BB;
if(!BB||document.getElementById("co"))return;
const API=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?"http://localhost:3100":"https://admin.balticbite.eu";
const $=(s,r)=>(r||document).querySelector(s);
const esc=BB.esc;
const eur=c=>BB.money(c/100);

const S={
lt:{t:"Užsakymas",back:"Atgal į krepšelį",contact:"Kontaktai",name:"Vardas ir pavardė",email:"El. paštas",phone:"Telefonas",
  dlv:"Pristatymas",pastomatas:"Į paštomatą",kurjeris:"Kurjeriu į namus",lockerL:"Paštomatas (tinklas, miestas, adresas)",lockerP:"pvz. LP Express, Vilnius, Ozo g. 25",
  addr:"Adresas",city:"Miestas",zip:"Pašto kodas",comment:"Pastaba (nebūtina)",items:"Prekės",ship:"Pristatymas",free:"nemokamai",total:"Iš viso",
  acc:["Sutinku su ","pirkimo sąlygomis",", ","privatumo politika"," ir ","atsisakymo informacija","."],payNote:"Apmokėjimas bankiniu pavedimu. Užsakymą patvirtinsime el. paštu – tada sudaroma sutartis – ir atsiųsime mokėjimo duomenis.",
  send:"Užsakyti ir sumokėti",sending:"Siunčiama…",min:"Mažiausia užsakymo suma – {s}. Trūksta {d}.",
  okT:"Ačiū! Užsakymas gautas",okNr:"Užsakymo numeris",okP:"Užsakymą gavome. Sutartis sudaroma, kai el. paštu jį patvirtinsime. Mokėjimo duomenys pateikti žemiau ir bus patvirtinimo laiške. Prekes išsiųsime gavę apmokėjimą.",
  payT:"Mokėjimo duomenys",recv:"Gavėjas",bankL:"Bankas",purpose:"Mokėjimo paskirtis",amount:"Suma",okBtn:"Grįžti į parduotuvę",
  e:{closed:"Šiuo metu užsakymų nepriimame.",unavailable:"Kai kurių prekių nebėra arba pasikeitė kaina. Atnaujink puslapį ir patikrink krepšelį.",
    contact:"Nurodyk el. paštą ir telefoną.",address:"Nurodyk pristatymo adresą arba paštomatą.",terms:"Pažymėk, kad sutinki su pirkimo sąlygomis.",
    rate:"Per daug bandymų. Pabandyk po valandos.",net:"Nepavyko susisiekti su parduotuve. Patikrink ryšį ir bandyk dar kartą.",min:"Nepasiekta mažiausia užsakymo suma. Atnaujink puslapį ir patikrink krepšelį.",email:"Neteisingas el. pašto adresas. Patikrink jį ir bandyk dar kartą.",delivery:"Neteisingas pristatymo būdas. Pasirink pristatymą dar kartą.",any:"Užsakymo pateikti nepavyko."}},
de:{t:"Bestellung",back:"Zurück zum Warenkorb",contact:"Kontakt",name:"Vor- und Nachname",email:"E-Mail",phone:"Telefon",
  dlv:"Versand",pastomatas:"An Packstation",kurjeris:"Paketdienst nach Hause",lockerL:"Packstation (Anbieter, Ort, Adresse)",lockerP:"z. B. DHL Packstation 123, Berlin",
  addr:"Straße und Hausnummer",city:"Ort",zip:"PLZ",comment:"Anmerkung (optional)",items:"Artikel",ship:"Versand",free:"kostenlos",total:"Gesamt",
  acc:["Ich akzeptiere die ","Kaufbedingungen",", die ","Datenschutzerklärung"," und die ","Informationen zum Widerruf","."],payNote:"Zahlung per Banküberweisung. Wir bestätigen die Bestellung per E-Mail – damit kommt der Vertrag zustande – und senden die Zahlungsdaten.",
  send:"Zahlungspflichtig bestellen",sending:"Wird gesendet…",min:"Mindestbestellwert {s}. Es fehlen {d}.",
  okT:"Danke! Bestellung erhalten",okNr:"Bestellnummer",okP:"Wir haben deine Bestellung erhalten. Der Vertrag kommt zustande, wenn wir sie per E-Mail bestätigen. Die Zahlungsdaten stehen unten und folgen auch in der Bestätigungs-E-Mail. Wir versenden nach Zahlungseingang.",
  payT:"Zahlungsdaten",recv:"Empfänger",bankL:"Bank",purpose:"Verwendungszweck",amount:"Betrag",okBtn:"Zurück zum Shop",
  e:{closed:"Derzeit nehmen wir keine Bestellungen an.",unavailable:"Einige Artikel sind nicht mehr verfügbar oder der Preis hat sich geändert. Bitte Seite neu laden und Warenkorb prüfen.",
    contact:"Bitte E-Mail und Telefon angeben.",address:"Bitte Lieferadresse oder Packstation angeben.",terms:"Bitte die Kaufbedingungen akzeptieren.",
    rate:"Zu viele Versuche. Bitte in einer Stunde erneut versuchen.",net:"Keine Verbindung zum Shop. Bitte Verbindung prüfen und erneut versuchen.",min:"Der Mindestbestellwert ist nicht erreicht. Bitte Seite neu laden und Warenkorb prüfen.",email:"Ungültige E-Mail-Adresse. Bitte prüfen und erneut versuchen.",delivery:"Ungültige Versandart. Bitte Versand erneut wählen.",any:"Bestellung konnte nicht gesendet werden."}},
en:{t:"Order",back:"Back to cart",contact:"Contact",name:"Full name",email:"Email",phone:"Phone",
  dlv:"Delivery",pastomatas:"To a parcel locker",kurjeris:"Courier to your door",lockerL:"Parcel locker (network, city, address)",lockerP:"e.g. LP Express, Vilnius, Ozo g. 25",
  addr:"Address",city:"City",zip:"Postcode",comment:"Note (optional)",items:"Items",ship:"Delivery",free:"free",total:"Total",
  acc:["I agree to the ","terms of purchase",", the ","privacy policy"," and the ","withdrawal information","."],payNote:"Payment by bank transfer. We will confirm the order by email – the contract is concluded then – and send the payment details.",
  send:"Order and pay",sending:"Sending…",min:"Minimum order {s}. {d} to go.",
  okT:"Thank you! Order received",okNr:"Order number",okP:"We have received your order. The contract is concluded when we confirm it by email. The payment details are shown below and will also be in the confirmation email. Items ship once payment is received.",
  payT:"Payment details",recv:"Recipient",bankL:"Bank",purpose:"Payment reference",amount:"Amount",okBtn:"Back to the shop",
  e:{closed:"We are not taking orders right now.",unavailable:"Some items are no longer available or their price changed. Reload the page and check your cart.",
    contact:"Enter your email and phone.",address:"Enter a delivery address or parcel locker.",terms:"Please accept the terms of purchase.",
    rate:"Too many attempts. Try again in an hour.",net:"Couldn't reach the shop. Check your connection and try again.",min:"The minimum order value has not been reached. Reload the page and check your cart.",email:"Invalid email address. Check it and try again.",delivery:"Invalid delivery method. Choose a delivery option again.",any:"The order couldn't be placed."}},
ru:{t:"Заказ",back:"Назад в корзину",contact:"Контакты",name:"Имя и фамилия",email:"Эл. почта",phone:"Телефон",
  dlv:"Доставка",pastomatas:"В почтомат",kurjeris:"Курьером на дом",lockerL:"Почтомат (сеть, город, адрес)",lockerP:"напр. LP Express, Vilnius, Ozo g. 25",
  addr:"Адрес",city:"Город",zip:"Почтовый индекс",comment:"Примечание (необязательно)",items:"Товары",ship:"Доставка",free:"бесплатно",total:"Итого",
  acc:["Я согласен с ","условиями покупки",", ","политикой конфиденциальности"," и ","информацией об отказе от договора","."],payNote:"Оплата банковским переводом. Мы подтвердим заказ по эл. почте – в этот момент заключается договор – и пришлём платёжные данные.",
  send:"Заказать и оплатить",sending:"Отправка…",min:"Минимальная сумма заказа – {s}. Не хватает {d}.",
  okT:"Спасибо! Заказ получен",okNr:"Номер заказа",okP:"Мы получили ваш заказ. Договор заключается, когда мы подтвердим его по эл. почте. Платёжные данные указаны ниже и будут в письме с подтверждением. Товары отправим после оплаты.",
  payT:"Платёжные данные",recv:"Получатель",bankL:"Банк",purpose:"Назначение платежа",amount:"Сумма",okBtn:"Вернуться в магазин",
  e:{closed:"Сейчас заказы не принимаются.",unavailable:"Некоторых товаров уже нет или изменилась цена. Обновите страницу и проверьте корзину.",
    contact:"Укажите эл. почту и телефон.",address:"Укажите адрес доставки или почтомат.",terms:"Отметьте согласие с условиями покупки.",
    rate:"Слишком много попыток. Попробуйте через час.",net:"Не удалось связаться с магазином. Проверьте соединение и попробуйте ещё раз.",min:"Минимальная сумма заказа не достигнута. Обновите страницу и проверьте корзину.",email:"Неверный адрес эл. почты. Проверьте его и попробуйте ещё раз.",delivery:"Неверный способ доставки. Выберите доставку ещё раз.",any:"Не удалось оформить заказ."}},
pl:{t:"Zamówienie",back:"Wróć do koszyka",contact:"Kontakt",name:"Imię i nazwisko",email:"E-mail",phone:"Telefon",
  dlv:"Dostawa",pastomatas:"Do paczkomatu",kurjeris:"Kurierem do domu",lockerL:"Paczkomat (sieć, miasto, adres)",lockerP:"np. LP Express, Vilnius, Ozo g. 25",
  addr:"Adres",city:"Miasto",zip:"Kod pocztowy",comment:"Uwagi (opcjonalnie)",items:"Produkty",ship:"Dostawa",free:"gratis",total:"Razem",
  acc:["Akceptuję ","warunki zakupu",", ","politykę prywatności"," i ","informację o odstąpieniu od umowy","."],payNote:"Płatność przelewem bankowym. Potwierdzimy zamówienie e-mailem – wtedy zostaje zawarta umowa – i prześlemy dane do płatności.",
  send:"Zamawiam i płacę",sending:"Wysyłanie…",min:"Minimalna wartość zamówienia {s}. Brakuje {d}.",
  okT:"Dziękujemy! Zamówienie przyjęte",okNr:"Numer zamówienia",okP:"Otrzymaliśmy zamówienie. Umowa zostaje zawarta, gdy potwierdzimy je e-mailem. Dane do płatności są poniżej i znajdą się też w e-mailu z potwierdzeniem. Wysyłka po zaksięgowaniu wpłaty.",
  payT:"Dane do płatności",recv:"Odbiorca",bankL:"Bank",purpose:"Tytuł przelewu",amount:"Kwota",okBtn:"Wróć do sklepu",
  e:{closed:"Obecnie nie przyjmujemy zamówień.",unavailable:"Niektóre produkty są niedostępne lub zmieniła się cena. Odśwież stronę i sprawdź koszyk.",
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
  cancNo:"Jei norite sumokėti bankiniu pavedimu, parašykite info@balticbite.eu nurodydami užsakymo numerį. Neapmokėtas užsakymas po maždaug valandos atšaukiamas automatiškai.",
  cancPend:"Dar nepavyko patvirtinti, ar mokėjimas nutrauktas – galbūt jis vis dar vyksta. Kol nežinome, kuo tai baigėsi, bankiniu pavedimu nemokėkite. Jei mokėjimas pavyko, atsiųsime patvirtinimą el. paštu; jei abejojate, rašykite info@balticbite.eu nurodydami užsakymo numerį.",cancDone:"Šis užsakymas atšauktas. Jei mokėjimas vis dėlto buvo atliktas, rašykite info@balticbite.eu nurodydami užsakymo numerį. Jei vis dar norite pirkti, pateikite naują užsakymą.",deClosed:"Užsakymai į Vokietiją laikinai nepriimami. Prekes ir kainas galima peržiūrėti."},
de:{sendB:"Zahlungspflichtig bestellen",pendT:"Bestellung erhalten",legend:"Zahlungsart",online:"Online bezahlen (Karte, Apple Pay, Google Pay, PayPal)",bank:"Banküberweisung",
  noteOnline:"Sie werden zur sicheren Zahlungsseite von Stripe weitergeleitet. Der Vertrag kommt nach erfolgreicher Zahlung zustande; die Zahlung bestätigen wir per E-Mail.",redir:"Weiterleitung zur Zahlungsseite…",
  failed:"Die Weiterleitung zur Online-Zahlung ist fehlgeschlagen. Ihre Bestellung ist gespeichert – Sie können per Banküberweisung mit den unten stehenden Daten zahlen.",
  off:"Die Online-Zahlung ist derzeit nicht verfügbar. Bitte Banküberweisung wählen.",
  paidT:"Danke!",paidP:"Wir haben Ihre Zahlung erhalten – der Vertrag ist zustande gekommen. Die Bestätigung senden wir per E-Mail.",
  pendP:"Die Zahlungsbestätigung steht noch aus (dauert meist wenige Minuten). Wenn die Zahlung erfolgreich war, senden wir die Bestätigung per E-Mail.",
  cancT:"Zahlung nicht abgeschlossen",cancP:"Ihre Bestellung ist gespeichert, aber die Online-Zahlung wurde nicht abgeschlossen. Sie können per Banküberweisung mit den unten stehenden Daten zahlen; der Vertrag kommt zustande, wenn wir die Bestellung per E-Mail bestätigen.",
  cancNo:"Wenn Sie per Banküberweisung zahlen möchten, schreiben Sie uns an info@balticbite.eu mit der Bestellnummer. Eine unbezahlte Bestellung wird nach etwa einer Stunde automatisch storniert.",
  cancPend:"Die Zahlungsseite konnte noch nicht geschlossen werden – möglicherweise läuft die Zahlung noch. Bitte zahlen Sie in der Zwischenzeit nicht per Banküberweisung. Wenn die Zahlung erfolgreich war, senden wir die Bestätigung per E-Mail; bei Zweifeln schreiben Sie an info@balticbite.eu mit der Bestellnummer.",cancDone:"Diese Bestellung wurde storniert. Falls die Zahlung dennoch erfolgt ist, schreiben Sie an info@balticbite.eu mit der Bestellnummer. Wenn Sie weiterhin kaufen möchten, geben Sie bitte eine neue Bestellung auf.",deClosed:"Bestellungen nach Deutschland nehmen wir vorübergehend nicht an. Artikel und Preise können Sie weiterhin ansehen."},
en:{sendB:"Place order",pendT:"Order received",legend:"Payment method",online:"Pay online (card, Apple Pay, Google Pay, PayPal)",bank:"Bank transfer",
  noteOnline:"You will be redirected to Stripe's secure payment page. The contract is concluded after the payment succeeds; we will confirm the payment by email.",redir:"Redirecting to the payment page…",
  failed:"We couldn't open the online payment. Your order is saved – you can pay by bank transfer using the details below.",
  off:"Online payment is not available right now. Please choose bank transfer.",
  paidT:"Thank you!",paidP:"We have received your payment – the contract is concluded. We will send a confirmation by email.",
  pendP:"We are still waiting for the payment confirmation (usually a few minutes). If the payment went through, we will send a confirmation by email.",
  cancT:"Payment not completed",cancP:"Your order is saved, but the online payment was not completed. You can pay by bank transfer using the details below; the contract is concluded when we confirm the order by email.",
  cancNo:"To pay by bank transfer, email info@balticbite.eu with your order number. An unpaid order is cancelled automatically after about an hour.",
  cancPend:"We couldn't close the payment page yet – the payment may still be in progress. Please don't pay by bank transfer for now. If the payment went through, we will send a confirmation by email; if in doubt, write to info@balticbite.eu with your order number.",cancDone:"This order was cancelled. If a payment was made after all, write to info@balticbite.eu with your order number. If you still want to buy, please place a new order.",deClosed:"Orders to Germany are temporarily not accepted. You can still browse products and prices."},
ru:{sendB:"Оформить заказ",pendT:"Заказ получен",legend:"Способ оплаты",online:"Оплатить онлайн (карта, Apple Pay, Google Pay, PayPal)",bank:"Банковский перевод",
  noteOnline:"Вы будете перенаправлены на защищённую страницу оплаты Stripe. Договор заключается после успешной оплаты; оплату подтвердим по эл. почте.",redir:"Переходим на страницу оплаты…",
  failed:"Не удалось перейти к онлайн-оплате. Заказ сохранён – вы можете оплатить банковским переводом по указанным ниже данным.",
  off:"Онлайн-оплата сейчас недоступна. Выберите банковский перевод.",
  paidT:"Спасибо!",paidP:"Мы получили вашу оплату – договор заключён. Подтверждение пришлём по эл. почте.",
  pendP:"Подтверждения оплаты пока нет (обычно это занимает несколько минут). Если оплата прошла, мы пришлём подтверждение по эл. почте.",
  cancT:"Оплата не завершена",cancP:"Заказ сохранён, но онлайн-оплата не завершена. Вы можете оплатить банковским переводом по данным ниже; договор заключается, когда мы подтвердим заказ по эл. почте.",
  cancNo:"Чтобы оплатить банковским переводом, напишите на info@balticbite.eu, указав номер заказа. Неоплаченный заказ автоматически отменяется примерно через час.",
  cancPend:"Не удалось закрыть страницу оплаты – возможно, платёж ещё обрабатывается. Пока не оплачивайте банковским переводом. Если оплата прошла, мы пришлём подтверждение по эл. почте; при сомнениях напишите на info@balticbite.eu, указав номер заказа.",cancDone:"Этот заказ отменён. Если оплата всё же была произведена, напишите на info@balticbite.eu, указав номер заказа. Если вы всё ещё хотите купить, оформите новый заказ.",deClosed:"Заказы в Германию временно не принимаются. Товары и цены можно смотреть."},
pl:{sendB:"Zamów",pendT:"Zamówienie przyjęte",legend:"Sposób płatności",online:"Zapłać online (karta, Apple Pay, Google Pay, PayPal)",bank:"Przelew bankowy",
  noteOnline:"Zostaniesz przekierowany na bezpieczną stronę płatności Stripe. Umowa zostaje zawarta po udanej płatności; płatność potwierdzimy e-mailem.",redir:"Przekierowanie do strony płatności…",
  failed:"Nie udało się przejść do płatności online. Zamówienie zostało zapisane – możesz zapłacić przelewem bankowym według danych poniżej.",
  off:"Płatność online jest obecnie niedostępna. Wybierz przelew bankowy.",
  paidT:"Dziękujemy!",paidP:"Otrzymaliśmy płatność – umowa została zawarta. Potwierdzenie wyślemy e-mailem.",
  pendP:"Wciąż czekamy na potwierdzenie płatności (zwykle kilka minut). Jeśli płatność się powiodła, wyślemy potwierdzenie e-mailem.",
  cancT:"Płatność niezakończona",cancP:"Zamówienie zostało zapisane, ale płatność online nie została zakończona. Możesz zapłacić przelewem bankowym według danych poniżej; umowa zostaje zawarta, gdy potwierdzimy zamówienie e-mailem.",
  cancNo:"Aby zapłacić przelewem, napisz na info@balticbite.eu, podając numer zamówienia. Nieopłacone zamówienie jest automatycznie anulowane po około godzinie.",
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
const bx=()=>B[BB.lang()]||B.en;
const hs=()=>H[BB.lang()]||H.en;
const s=()=>S[BB.lang()]||S.en;
const xs=()=>X[BB.lang()]||X.en;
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
#co .note{font-size:13.5px;color:var(--ink-3);margin:8px 0 0}
#co .note.only{margin:4px 0 14px}
#co .err{margin:14px 0 0;padding:10px 12px;border-left:3px solid var(--accent);background:var(--bg-2);font-size:14.5px}
#co .co-foot{padding:14px 24px calc(18px + env(safe-area-inset-bottom));border-top:1px solid var(--ink);background:var(--surface)}
#co .co-foot .btn{width:100%;min-height:50px}
#co .hp{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}
#co .ok{padding-top:18px}
#co .ok .nr{font:600 34px/1.1 var(--fh);margin:6px 0 14px;font-variant-numeric:tabular-nums}
#co dl.pay{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;font-size:14.5px}
#co dl.pay dt{color:var(--ink-2)}#co dl.pay dd{margin:0;font-weight:600;word-break:break-word}
@media (max-width:480px){#co .co-body{padding:8px 16px 20px}#co .co-foot{padding:12px 16px calc(16px + env(safe-area-inset-bottom))}}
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

let cfg=null,busy=false,draft={};
function lines(){
  return Array.from(BB.cart()).map(([key,q])=>{const r=BB.resolve(key);if(!r)return null;const p=BB.P[r.i],v=p.v[r.j],L=p[BB.lang()]||p.lt;
    const lab=BB.vlabel(v);return{sku:String(v[0]),qty:q,name:L.n+(lab&&lab!==L.n?", "+lab:""),cents:Math.round(BB.vprice(v)*100)}}).filter(x=>x&&x.cents>0)/* a variant without a price ("Kaina netrukus") is never ordered */;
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
    bulky:new Set(Array.isArray(d.bulky)?d.bulky.filter(k=>typeof k==="string"):[]),bulkyC:Number.isInteger(d.bulky_cents)&&d.bulky_cents>=0?d.bulky_cents:null};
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
    if(fr&&items>=fr)return 0;return bulky&&ship.bulkyC!=null?Math.max(ship.bulkyC,m.price_cents):m.price_cents}
  const m=cfg&&cfg[MK()];if(!m)return 0;return m.free_cents&&items>=m.free_cents?0:m.ship_cents}
function keep(){const f=$("#coF");if(!f||!f.elements.name)return;["name","email","phone","address","city","postcode","comment"].forEach(k=>{if(f.elements[k])draft[k]=f.elements[k].value});const d=f.querySelector("[name=delivery]:checked");if(d)draft.delivery=d.value;const pm=f.querySelector("[name=pay]:checked");if(pm)draft.pay=pm.value}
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
  const v=k=>esc(draft[k]||"");
  $("#coT").textContent=t.t;$("#coBack").setAttribute("aria-label",t.back);
  dl.querySelector(".x").setAttribute("aria-label",(BB.D().close)||"×");
  $("#coF").innerHTML=`
  <fieldset><legend>${esc(t.contact)}</legend>
    <label class="f"><span>${esc(t.name)}</span><input type="text" name="name" autocomplete="name" required maxlength="120" value="${v("name")}"></label>
    <label class="f"><span>${esc(t.email)}</span><input type="email" name="email" autocomplete="email" required maxlength="160" value="${v("email")}"></label>
    <label class="f"><span>${esc(t.phone)}</span><input type="tel" name="phone" autocomplete="tel" required maxlength="40" value="${v("phone")}"></label>
  </fieldset>
  <fieldset><legend>${esc(t.dlv)}</legend>
    ${opts.map(o=>{const p=shipCents(items,o,bulky),off=p===null;return `<label class="opt${off?" off":""}"><input type="radio" name="delivery" value="${o}"${o===dlv?" checked":""}${off?" disabled":""}><span>${esc(nw?h.m[o]:t[o])}</span><b>${off?esc(bx().noFit):p?eur(p):esc(t.free)}</b></label>`}).join("")}
    ${bulky?`<p class="note">${esc(bx().note)}</p>`:""}
    ${nw?`<p class="note only">${esc(h.onlyLt)}</p>`:""}
    <div id="coAddr"></div>
  </fieldset>
  <label class="f"><span>${esc(t.comment)}</span><textarea name="comment" maxlength="1000">${v("comment")}</textarea></label>
  ${cfg&&cfg.stripe?`<fieldset><legend>${esc(xs().legend)}</legend>
    <label class="opt"><input type="radio" name="pay" value="stripe"${online()?" checked":""}><span>${esc(xs().online)}</span></label>
    <label class="opt"><input type="radio" name="pay" value="transfer"${online()?"":" checked"}><span>${esc(xs().bank)}</span></label>
  </fieldset>`:""}
  <h3>${esc(t.items)}</h3>
  <ul class="sum">${ls.map(l=>`<li><span>${esc(l.name)} × ${l.qty}</span><b>${eur(l.cents*l.qty)}</b></li>`).join("")}
    <li><span>${esc(t.ship)}</span><b>${sh?eur(sh):esc(t.free)}</b></li>
    <li class="tot"><span>${esc(t.total)}</span><b>${eur(items+sh)}</b></li></ul>
  ${short?`<p class="err" role="alert">${esc(t.min.replace("{s}",eur(min)).replace("{d}",eur(short)))}</p>`:""}
  <label class="acc"><input type="checkbox" name="accept" required><span>${accHTML(t.acc)}</span></label>
  <p class="note" id="coPayNote">${esc(online()?xs().noteOnline:t.payNote)}</p>
  <div class="hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
  <div id="coErr">${err?`<p class="err" role="alert">${esc(err)}</p>`:""}</div>`;
  renderAddr(dlv);
  const go=$("#coGo");go.textContent=sendTxt();go.disabled=!ls.length||!!short||deOff();
  $("#coFoot").hidden=false;
}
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
function renderOk(r,warn){
  const t=s();
  $("#coT").textContent=t.t;
  const pay=r.pay||{};
  $("#coF").innerHTML=`<div class="ok" role="status">
    <h3>${esc(t.okT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(r.number)}</p>
    ${warn?`<p class="err" role="alert">${esc(warn)}</p>`:""}
    <p>${esc(t.okP)}</p>
    ${bankHTML(pay,r.total_cents)}
  </div>`;
  const go=$("#coGo");go.textContent=t.okBtn;go.disabled=false;
}

let lkTimer=0,lkSeq=0;
function lockerSearch(car,q){
  const seq=++lkSeq;draft.lbusy=true;const box=$("#coLk");if(box)box.innerHTML=lockerListHTML();
  fetch(API+"/api/public/lockers?carrier="+encodeURIComponent(car)+"&q="+encodeURIComponent(q)).then(r=>r.ok?r.json():Promise.reject()).then(a=>{
    if(seq!==lkSeq||!Array.isArray(a))return Promise.reject(seq!==lkSeq?"stale":undefined);
    draft.lres=a.slice(0,50).filter(x=>x&&(typeof x.id==="string"||typeof x.id==="number")&&typeof x.name==="string").map(x=>({id:String(x.id).slice(0,60),name:x.name.slice(0,120),address:typeof x.address==="string"?x.address.slice(0,160):"",city:typeof x.city==="string"?x.city.slice(0,80):""}));
    draft.lbusy=false;const b=$("#coLk");if(b)b.innerHTML=lockerListHTML();
  }).catch(x=>{if(x==="stale")return;draft.lbusy=false;draft.lfail=true;draft.lres=null;if(dl.open&&!$("#coF .ok")){keep();renderAddr(draft.delivery)}});
}
$("#coF").addEventListener("input",e=>{
  if(e.target.name!=="lq")return;
  const car=draft.delivery,q=e.target.value.trim();draft.lq=e.target.value;clearTimeout(lkTimer);
  if(q.length<2){lkSeq++;draft.lbusy=false;draft.lres=null;const b=$("#coLk");if(b)b.innerHTML=lockerListHTML();return}
  lkTimer=setTimeout(()=>lockerSearch(car,q),300);
});
$("#coF").addEventListener("change",e=>{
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
  if(deOff()){renderForm();return}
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
  const wantOnline=online();/* the bank-transfer request is exactly the old one (no extra fields) unless the order app offers online payment */
  if(cfg&&cfg.stripe){body.pay=wantOnline?"stripe":"transfer";body.lang=BB.lang()}
  busy=true;const go=$("#coGo");go.disabled=true;go.textContent=t.sending;
  let r,data={};
  try{r=await fetch(API+"/api/public/orders",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});data=await r.json().catch(()=>({}))}
  catch(x){busy=false;renderForm(t.e.net);return}
  busy=false;
  if(r.ok&&data.number){
    Array.from(BB.cart().keys()).forEach(k=>BB.setQty(k,0));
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
    Array.from(BB.cart().keys()).forEach(k=>BB.setQty(k,0));
    draft={};renderOk(data,xs().failed);return}
  const code=r.status===429?"rate":data.error;
  if(code==="closed"){cfg&&(cfg.open=false);setButton()}
  if(code==="de_closed"){cfg&&cfg.DE&&(cfg.DE.open=false);setButton();renderForm();return}
  /* error codes of POST /api/public/orders for the shipping choice (admin server: carrier, carrier_off, carrier_country, locker_required, locker_unknown, postcode) */
  if(code==="carrier"||code==="carrier_off"||code==="carrier_country"){loadShip();renderForm(t.e.delivery);return}
  if(code==="locker_required"||code==="locker_unknown"){if(code==="locker_unknown"){draft.locker=null;draft.lres=null}renderForm(hs().e.locker);return}
  if(code==="postcode"){renderForm(hs().e.postcode);return}
  if(code==="bulky_locker"){loadShip();renderForm(bx().note);return}/* a big item and a parcel locker (the list changed since the page loaded) */
  if(code==="stripe_off"){cfg&&(cfg.stripe=false);renderForm(xs().off);return}
  renderForm(t.e[code]||(BB.lang()==="lt"&&data.message)||t.e.any);
});
$("#coBack").addEventListener("click",()=>{keep();BB.closeDlg(dl,true);BB.openCart()});

/* ---------- cart button ---------- */
function setButton(){
  const b=document.getElementById("checkout"),n=document.getElementById("cNote");if(!b)return;
  if(isOpen()){b.removeAttribute("aria-disabled");if(n){n.hidden=true;const sp=n.querySelector("span");if(sp&&!sp.hasAttribute("data-t")){sp.setAttribute("data-t","checkoutNote");sp.textContent=BB.D().checkoutNote}}}
  else{b.setAttribute("aria-disabled","true");if(n){n.hidden=false;const sp=n.querySelector("span");
    if(sp){if(deOff()){sp.removeAttribute("data-t");sp.textContent=xs().deClosed}else{sp.setAttribute("data-t","checkoutNote");sp.textContent=BB.D().checkoutNote}}}}
}
BB.checkout=function(opener){
  const t=BB.D();
  if(!isOpen()){BB.toast(t.checkout,deOff()?xs().deClosed:t.checkoutNote,null,"info");return}
  if(!BB.cart().size)return;
  draft.lfail=false;loadShip();/* refresh the methods and prices; the form below is drawn at once from what is known */
  renderForm();
  const cd=document.getElementById("cd");if(cd&&cd.open)BB.closeDlg(cd,true);
  BB.openDlg(dl,opener);
};
/* ---------- delivery price line under the product and in the cart (LT market; prices and the big-item list from the order app) ---------- */
function priceLine(bulky,kind){
  if(!shipNew())return"";
  const b=bx(),lk=ship.methods.filter(m=>isLocker(m.id)),co=ship.methods.find(m=>!isLocker(m.id));
  const c=co?(bulky&&ship.bulkyC!=null?Math.max(ship.bulkyC,co.price_cents):co.price_cents):null;
  let t="";
  if(bulky){if(c==null)return"";t=b[kind+"Big"].replace("{c}",eur(c))}
  else{const l=lk.length?Math.min(...lk.map(m=>m.price_cents)):null;if(l==null||c==null)return"";t=b[kind].replace("{l}",eur(l)).replace("{c}",eur(c))}
  const fr=ship.freeSet?ship.free:0;
  if(kind==="pd"&&fr)t+=" · "+b.free.replace("{f}",fr%100?eur(fr):eur(fr).replace(/[.,]00(?!\d)/,""));/* "79 €" like the rest of the site */
  return t;
}
/* product: next to the price (above the legal line); cart: the cart's add-on slot */
function infoEl(id,slot){let e=document.getElementById(id);if(e)return e;
  const lg=slot==="pd"?document.getElementById("pdLegal"):null,sl=lg?lg.parentNode:BB.slot(slot);if(!sl)return null;
  e=document.createElement("p");e.id=id;e.className="co-shipinfo";lg?sl.insertBefore(e,lg):sl.appendChild(e);return e}
function setInfo(e,t){if(!e)return;e.hidden=!t;e.innerHTML=t?`<svg class="ui" viewBox="0 0 24 24" aria-hidden="true"><use href="#u-truck"/></svg><span>${esc(t)}</span>`:""}
let pdI=-1;
function paintInfo(){
  const p=pdI>=0?BB.P[pdI]:null;
  setInfo(infoEl("coShipPd","pd"),p?priceLine(!!(ship&&ship.bulky.has(p.k)),"pd"):"");
  setInfo(infoEl("coShipCart","cart"),BB.cart().size?priceLine(cartBulky(),"cart"):"");
}
BB.on("pd",d=>{pdI=Number.isInteger(d.i)?d.i:-1;paintInfo()});
BB.on("cart",paintInfo);BB.on("cartopen",paintInfo);BB.on("lang",paintInfo);BB.on("market",paintInfo);
function load(){
  fetch(API+"/api/public/config").then(r=>r.ok?r.json():null).then(c=>{cfg=c;setButton()}).catch(()=>{});
  loadShip();
}
load();
const rerender=()=>{if(dl.open&&!$("#coF .ok")){keep();renderForm()}else if(dl.open&&ret&&$("#coF .ok[data-ret]"))renderRet()};
BB.on("lang",()=>{rerender();setButton()});BB.on("market",()=>{rerender();setButton()});BB.on("cart",rerender);

/* ---------- return from Stripe Checkout (?order=BB-…&paid=1|0) ----------
   The page never claims "paid" on its own: the shop's order app is asked (POST /api/public/orders/status, order no. + e-mail) and answers paid=true
   only after Stripe's signed webhook confirmed the payment. paid=1 but not yet confirmed -> neutral text, polled a few times.
   paid=0 (cancelled) -> the order and the bank-transfer details as a fallback. The e-mail comes from this tab's sessionStorage (set when the order was placed). */
let ret=null;
function renderRet(){
  if(!ret)return;
  const t=s(),xt=xs(),st=ret.st,confirmed=!!(st&&st.found&&st.paid);
  let h;
  if(confirmed||ret.flag==="1"){
    h=`<h3>${esc(confirmed?xt.paidT:xt.pendT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(ret.nr)}</p><p>${esc(confirmed?xt.paidP:xt.pendP)}</p>`;
  }else{
    const bank=st&&st.found&&st.pay&&st.pay.iban?bankHTML(st.pay,st.total_cents):"";
    const msg=bank?xt.cancP:st&&st.found&&st.cancelled?xt.cancDone:st&&st.found&&st.pending?xt.cancPend:xt.cancNo;
    h=`<h3>${esc(xt.cancT)}</h3><p class="muted">${esc(t.okNr)}</p><p class="nr">${esc(ret.nr)}</p><p>${esc(msg)}</p>${bank}`;
  }
  $("#coT").textContent=t.t;
  $("#coF").innerHTML=`<div class="ok" role="status" data-ret="${esc(ret.nr)}">${h}</div>`;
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
  let email="";
  try{const o=JSON.parse(sessionStorage.getItem("bbOrder")||"null");if(o&&o.n===nr&&typeof o.e==="string")email=o.e}catch(x){}
  const ask=async()=>{if(!email)return null;try{return await (flag==="0"?payCancel:orderStatus)(nr,email)}catch(x){return null}};
  ret={nr,flag,st:await ask()};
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
  if(r){const nr=r.dataset.nr;ret={nr,flag:"0",st:null};try{const o=JSON.parse(sessionStorage.getItem("bbOrder")||"null");if(o&&o.n===nr)payCancel(nr,o.e).then(st=>{ret.st=st;renderRet()}).catch(()=>{})}catch(x){}renderRet()}
});
(function(){
  try{
    const u=new URLSearchParams(location.search),nr=(u.get("order")||"").toUpperCase(),flag=u.get("paid");
    if(/^BB-\d{4}-\d{3,}$/.test(nr)&&(flag==="0"||flag==="1")){
      u.delete("order");u.delete("paid");const q=u.toString();
      history.replaceState(history.state,"",location.pathname+(q?"?"+q:"")+location.hash);
      setTimeout(()=>showReturn(nr,flag),400);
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
