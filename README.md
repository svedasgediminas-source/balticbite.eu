# balticbite.eu
BalticBite - zvejybos reikmenys (balticbite.eu)

## Akcijos

Kainų akcijos aprašytos `scripts/akcijos.json`. Jas tvarko `scripts/akcijos.py` (aprašymas – failo pradžioje). Vienu metu gali veikti kelios akcijos, kiekviena su savo procentu ir datomis.

- Nauja akcija: `python -I -X utf8 scripts/akcijos.py naujas ...`. Įtraukiamos tik prekės, kurioms po nuolaidos lieka bent 20 % maržos ir kurių kaina per 30 d. nesikeitė.
- `python -I -X utf8 scripts/akcijos.py taikyti` paleisk akcijos pradžios dieną ir kitą dieną po jos pabaigos. Pasibaigus akcijai, ji grąžina ankstesnes kainas. Ji taip pat atnaujina `kainos.xml` ir `google-merchant.xml`.
- Perkūrus katalogą (`build_catalog_lt.py`), vėl paleisk `taikyti`, kitaip akcijų kainos dings.
- Akcijų juostą virš antraštės ir jos pavadinimus 5 kalbomis rasi `index.html`: `AKCN`, `XMAS`.
