"""Lucky Tackle XML srautas -> catalog-lt.js (formatas kaip dabartinio failo).

Originalaus generatoriaus rasti nepavyko, todel tai REKONSTRUKCIJA (zr. suvestine: kiek sutampa su dabartiniu failu).
Struktura (laukai, raktai lt-NNNNN, rusiavimas, grupavimas pagal '#', kainos, DE = LT x 1,17, 'lt' zyme, aprasymo
sutrumpinimas iki 160 simb.) atkurta tiksliai; kategorijos `c` ir vokiski pavadinimai paimti is lenteliu, ismoktu is
dabartinio katalogo (scripts/ismokti_zemelapius.py -> lt_zemelapiai.json).

Paleidimas (pagal nutylejima raso TIK i --out, svetaines failu nekeicia):
  python -I scripts/build_catalog_lt.py --feed <srautas.xml> --out <catalog-lt.js kelias>
        [--tik-sku <csv su stulpeliu sku>]   # atrinkti tik siuos SKU (patikrai su sena atranka)
        [--marza-nezinoma imti|praleisti]    # XML be didmenos: ar imti preke (nutylejimas: praleisti)
        [--atrinkta-csv <failas>]            # iseities atrankos sarasas perziurai
        [--base <esamas catalog-lt.js>]      # SULIEJIMO rezimas (rekomenduojamas atnaujinimui, zr. zemiau)
        [--atnaujinti-kainas]                # suliejimo rezime keisti ir LT/DE kainas (nutylejimas: kainu NEKEICIA)
        [--tik-nauji <csv su stulpeliu sku>] # suliejimo rezime NAUJAS prekes imti TIK siuos SKU (kitos naujos neimamos)
        [--tekstai <csv>]                    # ziemines_aprasymai.csv formato lentele: c ir LT/DE/EN/RU/PL tekstai naujiems SKU

Du rezimai:
  1) pilnas generavimas (be --base): visas failas perrasomas; produktai rusiuojami pagal pavadinima, raktai lt-NNNNN
     isdelioti is naujo -> pasikeicia beveik VISU produktu raktai (nuorodos ?p=<raktas>, google-merchant.xml, sitemap).
  2) suliejimas (--base): esami produktai, raktai ir tekstai islieka; pasikeicia tik: likucio zyme (`out` kai prekes nebera
     sandelyje, grazinama kai vel atsiranda), nauji SKU (prie esamo produkto arba nauju produktu su sekanciais raktais pabaigoje),
     o su --atnaujinti-kainas - ir kainos. Kainu keitimui reikia savininko TAIP, todel nutylejimas - kainu nekeisti.
"""
import argparse
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ismokti_zemelapius import cat_keys, split_name  # noqa: E402
from lt_feed import plain, read_feed  # noqa: E402
from lt_taisykles import KABLIUKU_RIBA, check_rules, effective_cats, effective_images, parent_map  # noqa: E402

HEADER = '/* Lucky Tackle products for BalticBite – generated, do not edit by hand */\n'
CATS_LT = [{"i": "i-box", "lt": ["Apranga", "kostiumai, striukės, pirštinės"],
            "de": ["Bekleidung", "Anzüge, Jacken, Handschuhe"]}]
BASE_ICONS = {0: 'i-rod', 1: 'i-feeder', 2: 'i-float', 3: 'i-spool', 4: 'i-hook', 5: 'i-swivel', 6: 'i-wobbler',
              7: 'i-pilker', 8: 'i-tent', 9: 'i-bait', 10: 'i-net', 11: 'i-box', 12: 'i-wobbler', 13: 'i-box'}
DE_FACTOR = 1.17
DEFAULT_C = [11]  # „Dėžės ir aksesuarai“ - tik kai neatpazinta; tokios prekes zymimos perziurai


def clean(x):
    """JS neraso '8.0': sveikus skaicius paverciame int."""
    if isinstance(x, float) and x == int(x):
        return int(x)
    return x


def short_desc(text, brand):
    t = plain(text)
    if not t:
        return '%s – žvejybos reikmenys.' % (brand or 'Lucky Tackle')
    if len(t) <= 160:
        return t
    c = t[:160]
    i = c.rfind(' ')
    return (c[:i] if i > 0 else c).rstrip() + '…'


def de_name(name, de_map, keys_sorted):
    for k in keys_sorted:
        if name == k or name.startswith(k + ' '):
            return de_map[k] + name[len(k):]
    return name


def de_label(label):
    return label.replace('vnt.', 'Stk.')


def load_maps(path):
    m = json.load(open(path, encoding='utf-8'))
    m['_de_keys'] = sorted(m['de'], key=lambda k: -len(k))
    return m


def classify(r, cats, maps):
    """(c, tikslumo lygis): 'tiksli' (kategorija+pavadinimas), 'bendra' (tik kategorija) arba 'nezinoma' (numatytoji)."""
    ks = cat_keys(cats, r['title'], r['brand'])
    for i, k in enumerate(ks):
        if k in maps['c']:
            return maps['c'][k], ('tiksli' if i < 3 else 'bendra')
    return DEFAULT_C, 'nezinoma'


def select(feed, a):
    pm = parent_map(feed)
    only = None
    if a.tik_sku:
        only = {r['sku'] for r in csv.DictReader(open(a.tik_sku, encoding='utf-8-sig', newline=''))}
    rows, seen = [], set()
    saugoti = set()  # SKU, kurie sraute YRA sandelyje, bet srautas neturi nuotraukos / kainos (esamos prekes nededame i „out“)
    stat = Counter()
    for r in feed:
        if not r['sku'] or r['sku'] in seen:
            if r['sku']:
                stat['SKU dublikatas (praleistas)'] += 1
            continue
        cats = effective_cats(r, pm)
        imgs = effective_images(r, pm)
        res, why, rinka = check_rules(r, cats, imgs)
        hard = check_rules(r, cats, imgs, tikrinti_marza=False)[0]
        if only is not None:
            if r['sku'] not in only:
                continue
        elif a.base:
            # suliejimo rezime esami SKU vertinami tik pagal sandeli/kaina/nuotrauka (marzos pagal XML nenaudojame jau
            # patvirtintoms prekems); marzos taisykle taikoma tik NAUJIEMS SKU (merge()).
            if hard != 'taip':
                stat['atmesta: ' + (why or res)] += 1
                if r['sku'] and why in ('nėra nuotraukos', 'nėra rekomenduojamos kainos'):
                    saugoti.add(r['sku'])
                continue
        else:
            if res == 'ne' or (res == 'neaisku' and a.marza_nezinoma != 'imti'):
                stat['atmesta: ' + (why or res)] += 1
                continue
        if not imgs or (r['regular'] or 0) <= 0:
            stat['praleista: nėra nuotraukos ar kainos sraute'] += 1
            continue
        seen.add(r['sku'])
        rows.append({'r': r, 'cats': cats, 'imgs': imgs, 'rinka': rinka if res != 'ne' else 'LT+DE', 'res': res})
        stat['atrinkta (' + res + ')'] += 1
    select.saugoti = saugoti
    return rows, stat


def build(rows, maps):
    groups = defaultdict(list)
    flags = Counter()
    for x in rows:
        r = x['r']
        c, conf = classify(r, x['cats'], maps)
        flags['c: ' + conf] += 1
        stem, label = split_name(r['title'])
        x.update(stem=stem, label=label, c=c, conf=conf)
        # Kabliuku kategorija (4) ir kaina < 10 EUR -> tik LT rinkai (taisykle is balticbite_kategorijos.md)
        x['rinka'] = 'LT' if (4 in c and (r['regular'] or 0) < KABLIUKU_RIBA) else 'LT+DE'
        groups[(stem, tuple(c), x['rinka'])].append(x)
    prods = []
    for (stem, c, rinka), xs in groups.items():
        xs.sort(key=lambda x: x['label'])
        first = xs[0]
        brand = first['r']['brand'] or 'Lucky Tackle'
        v, vi = [], {}
        for x in xs:
            r = x['r']
            lt_price = clean(round(r['regular'] + 1e-9, 2))
            de_price = clean(round(lt_price * DE_FACTOR, 2))
            lab = x['label'] if len(xs) > 1 else r['title']
            v.append([r['sku'], lab, de_label(lab) if len(xs) > 1 else de_name(r['title'], maps['de'], maps['_de_keys']),
                      lt_price, de_price, 'lt' if rinka == 'LT' else '', 0])
            vi[r['sku']] = x['imgs'][0]
        c = list(c)
        prods.append({
            'k': '', 'c': c, 'i': BASE_ICONS[c[0]], 'r': 2, 't': '',
            'lt': {'n': stem if len(xs) > 1 else first['r']['title'],
                   'a': short_desc(first['r'].get('excerpt') or first['r'].get('content') or '', first['r']['brand']),
                   's': [], 'vl': 'Variantas', 'u': '1 vnt.'},
            'de': {'n': de_name(stem if len(xs) > 1 else first['r']['title'], maps['de'], maps['_de_keys']),
                   'a': '%s – Angelzubehör.' % brand, 's': [], 'vl': 'Variante', 'u': '1 Stk.'},
            'v': v, 'vi': vi, 'img': vi[xs[0]['r']['sku']],
        })
    prods.sort(key=lambda p: (p['lt']['n'], p['c'], p['v'][0][0]))
    for i, p in enumerate(prods):
        p['k'] = 'lt-%05d' % i
    return prods, flags


def text_product(t, c, sku, lt_price, de_price, img, flag):
    """Naujas produktas (1 variantas) su tekstais 5 kalbomis is lenteles; raktas priskiriamas merge()."""
    def blk(l, vl, u):
        return {'n': t['n_' + l].strip(), 'a': t['a_' + l].strip(),
                's': [x.strip() for x in t['s_' + l].split(';') if x.strip()], 'vl': vl, 'u': u}
    lt = blk('lt', 'Variantas', '1 vnt.')
    de = blk('de', 'Variante', '1 Stk.')
    return {
        'k': '', 'c': c, 'i': BASE_ICONS[c[0]] if c[0] in BASE_ICONS else 'i-box', 'r': 2, 't': '',
        'lt': lt, 'de': de, 'en': blk('en', 'Variant', '1 pc.'), 'ru': blk('ru', 'Вариант', '1 шт.'),
        'pl': blk('pl', 'Wariant', '1 szt.'),
        'v': [[sku, lt['n'], de['n'], lt_price, de_price, flag, 0]], 'vi': {sku: img}, 'img': img,
    }


def merge(base, rows, maps, atnaujinti_kainas, imti_neaisku=False, tik_nauji=None, tekstai=None, saugoti=()):
    """Suliejimas su esamu katalogu. Grazina (naujas_objektas, statistika, nauju_SKU_sarasas)."""
    st = Counter()
    prods = base['p']
    sku_pos = {}
    for pi, p in enumerate(prods):
        for vi, v in enumerate(p['v']):
            sku_pos.setdefault(str(v[0]), (pi, vi))
    present = {x['r']['sku']: x for x in rows}
    # 1) esami variantai: likutis ir (neprivaloma) kainos
    for sku, (pi, vi) in sku_pos.items():
        p = prods[pi]
        v = p['v'][vi]
        x = present.get(sku)
        if x is None:
            if sku in saugoti:
                st['esama prekė PALIKTA (sraute yra sandėlyje, bet srautas be nuotraukos/kainos; „out“ nededama)'] += 1
            elif v[5] != 'out':
                v[5] = 'out'
                st['esama prekė pažymėta „out“ (nebeatitinka atrankos / nėra sraute)'] += 1
            continue
        if v[5] == 'out' and v[3] > 0:  # kaina 0 = „Kaina netrukus“ (scripts/ikelti_visas.py): „out“ nenuimama
            v[5] = 'lt' if (4 in p['c'] and v[3] < KABLIUKU_RIBA) else ''
            st['esama prekė vėl parduodama (grąžinta iš „out“)'] += 1
        if atnaujinti_kainas:
            lt_price = clean(round(x['r']['regular'] + 1e-9, 2))
            if abs(lt_price - v[3]) > 0.005:
                v[3], v[4] = lt_price, clean(round(lt_price * DE_FACTOR, 2))
                st['pakeista kaina'] += 1
    # 2) nauji SKU
    new_rows = []
    for x in rows:
        if x['r']['sku'] in sku_pos:
            continue
        if tik_nauji is not None:
            # savininko sprendimas: imami TIK sarase nurodyti SKU (kitu atrankos taisykliu cia netaikome)
            if x['r']['sku'] in tik_nauji:
                new_rows.append(x)
            else:
                st['nauja prekė NEIMAMA: nėra patvirtintame sąraše (--tik-nauji)'] += 1
        elif x['res'] == 'taip' or (x['res'] == 'neaisku' and imti_neaisku):
            new_rows.append(x)
        else:
            st['nauja prekė NEIMAMA: ' + ('marža < 15 % pagal XML' if x['res'] == 'ne' else 'XML be didmenos (marža nežinoma)')] += 1
    stems = {}
    for p in prods:
        if len(p['v']) > 1:
            stems.setdefault((p['lt']['n'], tuple(p['c'])), p)
    last = max(int(p['k'].split('-')[1]) for p in prods) if prods else -1
    fresh = defaultdict(list)
    added = []
    text_new = []
    for x in new_rows:
        r = x['r']
        lt_price = clean(round(r['regular'] + 1e-9, 2))
        de_price = clean(round(lt_price * DE_FACTOR, 2))
        if tekstai is not None and r['sku'] in tekstai:
            t = tekstai[r['sku']]
            c = json.loads(t['c'])
            p = text_product(t, c, r['sku'], lt_price, de_price, x['imgs'][0], 'lt' if (4 in c and lt_price < KABLIUKU_RIBA) else '')
            text_new.append(p)
            st['naujas produktas su tekstais 5 kalbomis (iš lentelės)'] += 1
            added.append((r['sku'], r['title'], 'tekstai'))
            continue
        c, conf = classify(r, x['cats'], maps)
        stem, label = split_name(r['title'])
        rinka = 'LT' if (4 in c and (r['regular'] or 0) < KABLIUKU_RIBA) else 'LT+DE'
        x.update(stem=stem, label=label, c=c, conf=conf, rinka=rinka)
        st['nauja prekė, c: ' + conf] += 1
        p = stems.get((stem, tuple(c))) if '#' in r['title'] else None
        if p is not None:
            p['v'].append([r['sku'], label, de_label(label), lt_price, de_price, 'lt' if rinka == 'LT' else '', 0])
            p['vi'][r['sku']] = x['imgs'][0]
            p['v'].sort(key=lambda v: v[1])
            st['nauja prekė pridėta prie esamo produkto'] += 1
        else:
            fresh[(stem, tuple(c), rinka)].append(x)
        added.append((r['sku'], r['title'], conf))
    newp, _ = build([y for xs in fresh.values() for y in xs], maps)
    newp = sorted(newp, key=lambda p: p['lt']['n']) + sorted(text_new, key=lambda p: p['lt']['n'])
    for p in newp:
        last += 1
        p['k'] = 'lt-%05d' % last
        prods.append(p)
        st['naujas produktas (raktas lt-NNNNN, pridėtas pabaigoje)'] += 1
    return base, st, added


LIKUCIAI_KEYS = ('q', 'qt')  # likuciai (scripts/likuciai.py) – suliejimo rezime islaikomi


def render(prods, nl='\n', tail='', base=None):
    obj = {'cats': CATS_LT, 'p': prods}
    for k in LIKUCIAI_KEYS:
        if base and k in base:
            obj[k] = base[k]
    return HEADER.replace('\n', nl) +'window.CATALOG_LT=' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';' + tail


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--feed', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--maps', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lt_zemelapiai.json'))
    ap.add_argument('--tik-sku')
    ap.add_argument('--marza-nezinoma', choices=('imti', 'praleisti'), default='praleisti')
    ap.add_argument('--atrinkta-csv')
    ap.add_argument('--base')
    ap.add_argument('--atnaujinti-kainas', action='store_true')
    ap.add_argument('--tik-nauji')
    ap.add_argument('--tekstai')
    a = ap.parse_args()
    feed = read_feed(a.feed, keep_text=True)
    maps = load_maps(a.maps)
    rows, stat = select(feed, a)
    if a.base:
        bs = open(a.base, encoding='utf-8', newline='').read()
        nl = '\r\n' if '\r\n' in bs[:200] else '\n'  # suliejimo rezime islaikome baziniu failo eilučių pabaigas
        tail = bs[len(bs.rstrip()):]
        base = json.loads(bs[bs.index('=') + 1:].strip().rstrip(';'))
        tik_nauji = None
        if a.tik_nauji:
            tik_nauji = {r['sku'] for r in csv.DictReader(open(a.tik_nauji, encoding='utf-8-sig', newline=''))}
        tekstai = None
        if a.tekstai:
            tekstai = {r['sku']: r for r in csv.DictReader(open(a.tekstai, encoding='utf-8-sig', newline=''))}
        obj, flags, added = merge(base, rows, maps, a.atnaujinti_kainas, a.marza_nezinoma == 'imti', tik_nauji, tekstai, select.saugoti)
        if tik_nauji is not None:
            miss = sorted(tik_nauji - {x[0] for x in added})
            print('SĄRAŠE, BET NEPRIDĖTA (nėra sraute / nepraėjo sandėlio-kainos-nuotraukos patikros / jau kataloge):', miss)
        prods = obj['p']
        with open(a.out, 'w', encoding='utf-8', newline='') as f:
            f.write(render(prods, nl, tail, base))
    else:
        prods, flags = build(rows, maps)
        with open(a.out, 'w', encoding='utf-8', newline='') as f:
            f.write(render(prods))
    if a.atrinkta_csv:
        with open(a.atrinkta_csv, 'w', encoding='utf-8-sig', newline='') as f:
            w = csv.writer(f)
            w.writerow(['sku', 'pavadinimas', 'rinka', 'rezultatas', 'c', 'c_patikimumas'])
            for x in rows:
                w.writerow([x['r']['sku'], x['r']['title'], x['rinka'], x['res'], x.get('c', ''), x.get('conf', '')])
    print('atrinkta SKU:', len(rows), '| produktu:', len(prods))
    for k, v in sorted(stat.items()):
        print('  ', k, v)
    for k, v in sorted(flags.items()):
        print('  ', k, v)


if __name__ == '__main__':
    main()
