"""Prideda vandens atsparumą (mm H2O) ir kvėpavimą (g/m²/24 h) aprangos prekėms catalog-lt.js.

Naudojimas (svetainės repo šaknyje):
    python -I -X utf8 scripts/pralaidumas.py <papildymai.csv> [--tik-patikra]

CSV stulpeliai: sku_pradzia (vienas ar keli per '|'), vanduo_mm, kvepavimas_g, saltinis.
Eilutė be skaičių (nerasta) praleidžiama. Kartojant nieko nedubliuoja: jei LT aprašymas
jau prasideda „Gamintojo duomenimis:“, prekė praleidžiama.
Taip pat atnaujina tų SKU google-merchant.xml <g:description>.
Po to paleisk scripts/kanalai_riba.py ir scripts/seo_puslapiai.py.
"""
import csv
import html
import json
import re
import sys

MARK_LT = 'Gamintojo duomenimis:'
MARK_DE = 'Herstellerangaben:'


def num(x):
    return f'{int(x):,}'.replace(',', ' ')  # 10 000 su nelaužiamu tarpu


def texts(w, b):
    lt_a, lt_s, de_a, de_s = [], [], [], []
    if w:
        lt_a.append(f'atsparumas vandeniui – {num(w)} mm H₂O')
        lt_s.append(f'Atsparumas vandeniui {num(w)} mm')
        de_a.append(f'Wassersäule {num(w)} mm')
        de_s.append(f'Wassersäule {num(w)} mm')
    if b:
        lt_a.append(f'kvėpavimas (garų pralaidumas) – {num(b)} g/m²/24 h')
        lt_s.append(f'Kvėpavimas {num(b)} g/m²/24 h')
        de_a.append(f'Atmungsaktivität {num(b)} g/m²/24 h')
        de_s.append(f'Atmungsaktivität {num(b)} g/m²/24 h')
    return f"{MARK_LT} {', '.join(lt_a)}.", lt_s, f"{MARK_DE} {', '.join(de_a)}.", de_s


def main():
    rows = [r for r in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig', newline=''))
            if (r.get('vanduo_mm') or '').strip() or (r.get('kvepavimas_g') or '').strip()]
    check = '--tik-patikra' in sys.argv
    t = open('catalog-lt.js', encoding='utf-8', newline='').read()
    pre = 'window.CATALOG_LT='
    i = t.index(pre) + len(pre)
    obj, end = json.JSONDecoder().raw_decode(t, i)
    changed = {}  # SKU -> naujas LT aprašymas
    total = 0
    for r in rows:
        prefs = [x.strip().upper() for x in r['sku_pradzia'].split('|') if x.strip()]
        lt, lt_s, de, de_s = texts((r.get('vanduo_mm') or '').strip(), (r.get('kvepavimas_g') or '').strip())
        hit = done = 0
        for p in obj['p']:
            if not any(v[0].upper().startswith(pf) for v in p['v'] for pf in prefs):
                continue
            hit += 1
            if p['lt']['a'].startswith(MARK_LT):
                continue
            p['lt']['a'] = f"{lt} {p['lt']['a']}"
            p['lt']['s'] = lt_s + [x for x in p['lt'].get('s', []) if x not in lt_s]
            p['de']['a'] = f"{de} {p['de']['a']}"
            p['de']['s'] = de_s + [x for x in p['de'].get('s', []) if x not in de_s]
            for v in p['v']:
                changed[v[0]] = p['lt']['a']
            done += 1
        total += done
        print(f"{r['sku_pradzia']}: rasta prekių {hit}, papildyta {done}")
    print('Iš viso papildyta prekių:', total, '| SKU:', len(changed))
    if check:
        return
    open('catalog-lt.js', 'w', encoding='utf-8', newline='').write(
        t[:i] + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + t[end:])

    gm = open('google-merchant.xml', encoding='utf-8', newline='').read()
    cnt = 0

    def rep(m):
        nonlocal cnt
        sku = html.unescape(m.group(2))
        if sku not in changed:
            return m.group(0)
        cnt += 1
        return f"{m.group(1)}{m.group(2)}{m.group(3)}{html.escape(changed[sku], quote=False)}{m.group(5)}"

    gm = re.sub(r'(<item><g:id>)([^<]+)(</g:id><g:title>[^<]*</g:title><g:description>)([^<]*)(</g:description>)', rep, gm)
    open('google-merchant.xml', 'w', encoding='utf-8', newline='').write(gm)
    print('google-merchant.xml aprašymų pakeista:', cnt)


if __name__ == '__main__':
    main()
