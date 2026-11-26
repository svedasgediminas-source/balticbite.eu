"""Is dabartinio catalog-lt.js IŠMOKSTA dvi lenteles, kurių originalus generatorius nerastas:
  1) kategoriju zemelapis `c` (XML kategorijos + pavadinimo pirmas zodis -> bazinio katalogo kategoriju numeriai);
  2) DE pavadinimo priesagu zodynas (LT pavadinimo pradzia -> vokiska pradzia, pvz. „Silikoninis masalas“ -> „Gummiköder“).
Rezultatas: scripts/lt_zemelapiai.json. Tai NE originalios taisykles, o is dabartines katalogo rekonstrukcija:
nauju prekiu, kuriu pozymiai matomi pirma karta, ji nepazista (jos papildomai pazymimos perziurai).

Paleidimas:
  python -I scripts/ismokti_zemelapius.py --feed <senas.xml> --catalog catalog-lt.js --out scripts/lt_zemelapiai.json
"""
import argparse
import json
import os
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lt_feed import read_feed  # noqa: E402
from lt_taisykles import effective_cats, parent_map  # noqa: E402


def cat_keys(cats, title, brand=''):
    """Kategoriju raktai nuo tiksliausio iki bendriausio (naudojama pirma rasta lenteleje).
    allc = visa XML kategoriju eilute; l1/l2/l3 = 1/2/3 pirmosios pirmos kategorijos lygiai; w1/w2 = pirmi 1/2 pavadinimo zodziai.
    Rinkinys parinktas patikrinus ant atidetos pusės produktu (zr. suvestine: ~91 % tikslumas)."""
    first = (cats.split('|')[0] if cats else '')
    parts = [x.strip() for x in first.split('>')]
    l1, l2, l3 = parts[0], '>'.join(parts[:2]), '>'.join(parts[:3])
    w = (title or '').lower().split(' ')
    w1, w2 = w[0], ' '.join(w[:2])
    br = (brand or '').lower()
    return ['a2|%s|%s' % (cats, w2), 'a1|%s|%s' % (cats, w1), 'ab|%s|%s' % (cats, br), 'a|%s' % cats,
            'l3w2|%s|%s' % (l3, w2), 'l3w1|%s|%s' % (l3, w1), 'l3|%s' % l3, 'l2|%s' % l2, 'l1|%s' % l1]


def lt_catalog(path):
    s = open(path, encoding='utf-8').read()
    return json.loads(s[s.index('=') + 1:].strip().rstrip(';'))


def split_name(t):
    """Pavadinimas -> (kamienas, etikete) pagal pirmaji '#'."""
    i = t.find('#')
    if i <= 0:
        return t, t
    return t[:i].rstrip(' ,'), t[i:]


def common_suffix_boundary(a, b):
    k = 0
    while k < min(len(a), len(b)) and a[-1 - k] == b[-1 - k]:
        k += 1
    # susiaurinti iki zodzio ribos (kad neatsirastu pusiau nukirsti zodziai)
    while k > 0:
        ia, ib = len(a) - k, len(b) - k
        if (ia == 0 or a[ia - 1] == ' ') and (ib == 0 or b[ib - 1] == ' '):
            break
        k -= 1
    return k


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--feed', required=True)
    ap.add_argument('--catalog', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    feed = read_feed(a.feed, keep_text=False)
    pm = parent_map(feed)
    by_sku = {}
    for r in feed:
        if r['sku']:
            by_sku.setdefault(r['sku'], r)
    cat = lt_catalog(a.catalog)

    cmap = defaultdict(Counter)
    dmap = defaultdict(Counter)
    miss = 0
    for p in cat['p']:
        r = by_sku.get(str(p['v'][0][0]))
        if r is not None:
            for k in cat_keys(effective_cats(r, pm), r['title'], r['brand']):
                cmap[k][json.dumps(p['c'])] += 1
        else:
            miss += 1
        # DE priesagos
        lt_n, de_n = p['lt']['n'], p['de']['n']
        if lt_n != de_n:
            k = common_suffix_boundary(lt_n, de_n)
            pa, pb = lt_n[:len(lt_n) - k], de_n[:len(de_n) - k]
            if pa and pb:
                dmap[pa.rstrip()][pb.rstrip()] += 1
    out = {
        'apie': 'Išmokta iš catalog-lt.js (rekonstrukcija, ne originalios taisyklės). Generuoja ismokti_zemelapius.py.',
        'c': {k: json.loads(v.most_common(1)[0][0]) for k, v in cmap.items()},
                'de': {k: v.most_common(1)[0][0] for k, v in dmap.items()},
        'neradau_sraute_sku': miss,
    }
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=0, sort_keys=True)
    print('kategoriju raktu', len(out['c']), 'DE priesagu', len(out['de']), 'katalogo prekiu be srauto SKU', miss)


if __name__ == '__main__':
    main()
