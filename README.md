# balticbite.eu
BalticBite - zvejybos reikmenys (balticbite.eu)

## Akcijos

Kainų akcijos aprašytos `scripts/akcijos.json`. Jas tvarko `scripts/akcijos.py` (aprašymas – failo pradžioje). Vienu metu gali veikti kelios akcijos, kiekviena su savo procentu ir datomis.

- Nauja akcija: `python -I -X utf8 scripts/akcijos.py naujas ...`. Įtraukiamos tik prekės, kurioms po nuolaidos lieka bent 20 % maržos ir kurių kaina per 30 d. nesikeitė.
- Kainų palyginimo srautai: `google-merchant.xml` – pilnas (Google). `kaina24.xml` (Kaina24.lt) ir `kainos.xml` (Kainos.lt) – tik prekės nuo 25 € (už paspaudimą mokama, pigios neapsimoka); juos perkuria `python -I -X utf8 scripts/kanalai_riba.py [--riba 25]` iš `google-merchant.xml`. Paleisk po kiekvieno `google-merchant.xml` pakeitimo (`akcijos.py taikyti` tai daro pats).
- `python -I -X utf8 scripts/akcijos.py taikyti` paleisk akcijos pradžios dieną ir kitą dieną po jos pabaigos. Pasibaigus akcijai, ji grąžina ankstesnes kainas. Ji taip pat atnaujina `kainos.xml` ir `google-merchant.xml`.
- Perkūrus katalogą (`build_catalog_lt.py`), vėl paleisk `taikyti`, kitaip akcijų kainos dings.
- Akcijų juostą virš antraštės ir jos pavadinimus 5 kalbomis rasi `index.html`: `AKCN`, `XMAS`.

## Paieškos sistemos (Google)

`p/<raktas>/` (prekės) ir `k/<kategorija>/` (kategorijos) – statiniai puslapiai Google'ui su savu pavadinimu, kaina,
likučiu, Product JSON-LD ir canonical; `sitemap.xml` – visi jų adresai. Generuojami iš katalogo:

    python -I -X utf8 scripts/seo_puslapiai.py

Paleisti **po kiekvieno katalogo ar akcijų pakeitimo** (taip pat po `scripts/akcijos.py taikyti`), kitaip puslapiuose
liks senos kainos. Rankomis šių aplankų neredaguoti.

Prekių puslapiuose rodomi ir paskelbti pirkėjų atsiliepimai (iš admin.balticbite.eu) su `aggregateRating` / `review`
JSON-LD – Google žvaigždutėms. Todėl scenarijų verta paleisti ir paskelbus naujus atsiliepimus admin'e.
Atsiliepimai tik tikrų pirkėjų (nuoroda laiške), visi su žyme „Patvirtintas pirkimas“; išgalvotų atsiliepimų nedėti.

## Likučiai (nuo 2026-12-18)

- `catalog-lt.js` turi `q` = {SKU: likutis vnt.} parduodamiems Lucky Tackle variantams ir `qt` = srauto laikas (ms).
  Svetainė rodo „Liko N vnt.“, kai likutis ≤ 5, ir krepšelis daugiau nepriima; admin serveris tikrina tą patį
  (likutis − užsakymai nuo `qt`).
- `scripts/likuciai.py` – tik likučiai (kainų, tekstų, naujų prekių nekeičia), `google-merchant.xml` prieinamumas,
  `kaina24.xml` / `kainos.xml` (be pasibaigusių).
- `scripts/rytinis_atnaujinimas.py` – Windows užduočių planuoklė kasdien 06:00 (Vilniaus laiku): srautas → likučiai →
  patikra → push į main. Saugiklis: srautas nepasiekiamas / per mažas, parduodamų variantų sumažėja > 20 % ar patikra
  nepraeina – nieko neskelbiama. Srauto adresas su raktu – tik `%USERPROFILE%\.balticbite\luckytackle_srautas.txt`.
