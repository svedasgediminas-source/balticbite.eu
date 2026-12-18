"""Visu Tomos (Lucky Tackle) prekiu, kuriu dar nera kataloge, ikelimas i catalog-lt.js (SULIEJIMAS su --base).

Atkartojamas scenarijus (nieko nekeicia, tik raso i --out ir CSV i --darbo-aplankas):
  python -I -X utf8 scripts/ikelti_visas.py --feed <srautas.xml> --base catalog-lt.js --out <naujas catalog-lt.js>
         --tomos <tomos_kainos.csv> --naujos <naujos_prekes.csv> --zemines <ziemines_naujos.csv>
         --darbo-aplankas <aplankas ikelta.csv / neikelta.csv / neatpazintos_kategorijos.csv>
         [--tekstai <ziemines_aprasymai.csv>]     # SKU su tekstais 5 kalbomis (jei tokiu dar nera kataloge)

Savininko sprendimai (2026-11-27), kuriuos scenarijus taiko:
  * Imami VISI SKU is (a) tomos_kainos.csv, (b) naujos_prekes.csv (tik tipas „prekė“), (c) ziemines_naujos.csv, kuriu dar
    nera kataloge IR kurie yra XML sraute. Marza, didmenos nebuvimas, siuntimas, ilgis nevertinami.
  * Jau esamu prekiu (kainos, raktai, tekstai, „out“ zymes) NEKEICIA. Prie esamo daugiavarianciu produkto pridedami tik
    nauji variantai (kaip build_catalog_lt.merge).
  * LT kaina = rekomenduojama mazmena su PVM: pirma Tomos RMK (tomos_kainos.csv), kitaip XML `regular` (> 0).
    DE = LT x 1,17. Didmena NIEKADA nenaudojama kaina.
  * Jei RMK nera niekur: kainos laukai v[3] = v[4] = 0 ir likucio zyme v[5] = "out". Svetaine tokia varianta (kaina 0)
    rodo „Kaina netrukus“ ir neleidzia deti i krepseli (index.html: stockOf -> k:"np"); „out“ zyme dar ir uztikrina, kad
    balticbite-admin (linesFromSkus: stock === 'out') tokio SKU nepriimtu. BUSENA „kaina netrukus“ = kaina 0.
  * XML sandelio busena `instock` ir stock > 0 -> parduodama; kitaip su kaina -> „out“.
  * SKU nera XML sraute arba nera nuotraukos (nei varianto, nei tevinio) -> NEIKELIAMA, irasoma i neikelta.csv.
  * Tekstai: LT is XML santraukos (short_desc), DE sablonas „<gamintojas> – Angelzubehör.“ (kaip iki siol); EN/RU/PL
    bloku nera -> svetaine grazina LT teksta (index.html: P.forEach(... if(!p[l]) p[l]=Object.assign({},p.lt,…)).

Kanalai google-merchant.xml / kainos.xml: zr. scripts/patikra_kanalu.py (preke be kainos i juos NEDEDAMA).
"""
import argparse
import csv
import json
import os
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_catalog_lt as B  # noqa: E402
from ismokti_zemelapius import split_name  # noqa: E402
from lt_feed import read_feed  # noqa: E402
from lt_taisykles import KABLIUKU_RIBA, effective_cats, effective_images, is_voucher, item_type, parent_map  # noqa: E402

KAINA_NETRUKUS = 'kaina netrukus'



def de_kaina(lt):
    """DE = LT x 1,17, apvalinimas pusė aukštyn (be float klaidų)."""
    from decimal import Decimal, ROUND_HALF_UP
    return float((Decimal(str(lt)) * Decimal(str(B.DE_FACTOR))).quantize(Decimal("0.01"), ROUND_HALF_UP))

def rd(path):
    return list(csv.DictReader(open(path, encoding='utf-8-sig', newline='')))


def skaicius(s):
    s = (s or '').strip().replace(',', '.')
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def kaina_ir_saltinis(rmk_tomos, regular):
    """(kaina, saltinis): Tomos RMK -> XML RMK -> (0, 'nėra'). Didmena niekada."""
    if rmk_tomos is not None and rmk_tomos > 0:
        return B.clean(round(rmk_tomos + 1e-9, 2)), 'Tomos RMK'
    if regular is not None and regular > 0:
        return B.clean(round(regular + 1e-9, 2)), 'XML RMK'
    return 0, 'nėra'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--feed', required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--tomos', required=True)
    ap.add_argument('--naujos', required=True)
    ap.add_argument('--zemines', required=True)
    ap.add_argument('--tekstai')
    ap.add_argument('--darbo-aplankas', required=True)
    ap.add_argument('--maps', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lt_zemelapiai.json'))
    a = ap.parse_args()

    feed = read_feed(a.feed, keep_text=True)
    maps = B.load_maps(a.maps)
    pm = parent_map(feed)
    bysku = {}
    for r in feed:
        if r['sku']:
            bysku.setdefault(r['sku'], r)

    bs = open(a.base, encoding='utf-8', newline='').read()
    nl = '\r\n' if '\r\n' in bs[:200] else '\n'
    tail = bs[len(bs.rstrip()):]
    base = json.loads(bs[bs.index('=') + 1:].strip().rstrip(';'))
    prods = base['p']
    sku_pos = {}
    for pi, p in enumerate(prods):
        for vi, v in enumerate(p['v']):
            sku_pos.setdefault(str(v[0]), (pi, vi))

    # ---- 1) tikslo SKU sarasas ----
    tomos = rd(a.tomos)
    tomos_rmk = {}
    saltiniai = defaultdict(set)
    pavad_csv = {}
    for t in tomos:
        s = t['sku'].strip()
        if s:
            tomos_rmk.setdefault(s, skaicius(t['rmk_su_pvm']))
            saltiniai[s].add('Tomos kainoraštis')
            pavad_csv.setdefault(s, t['pavadinimas'])
    for t in rd(a.naujos):
        s = t['sku'].strip()
        if t['tipas'].strip() == 'prekė' and s:
            saltiniai[s].add('naujos_prekes')
            pavad_csv.setdefault(s, t['pavadinimas'])
    for t in rd(a.zemines):
        s = t['sku'].strip()
        if s:
            saltiniai[s].add('ziemines_naujos')
            pavad_csv.setdefault(s, t['pavadinimas'])
    tekstai = {r['sku']: r for r in rd(a.tekstai)} if a.tekstai else {}

    stat = Counter()
    neikelta = []
    rows = []
    for sku in saltiniai:
        if sku in sku_pos:
            stat['jau kataloge (nekeičiama)'] += 1
            continue
        r = bysku.get(sku)
        if r is None:
            neikelta.append((sku, 'nėra XML sraute (nėra nuotraukos ir aprašymo)'))
            continue
        if is_voucher(r):
            neikelta.append((sku, 'dovanų kuponas'))
            continue
        if item_type(r) == 'tevinis':
            neikelta.append((sku, 'XML tėvinis įrašas (ne prekė)'))
            continue
        cats = effective_cats(r, pm)
        imgs = effective_images(r, pm)
        if not imgs:
            neikelta.append((sku, 'nėra nuotraukos XML sraute (nei varianto, nei tėvinio)'))
            continue
        kaina, sal = kaina_ir_saltinis(tomos_rmk.get(sku), r['regular'])
        if sal == 'Tomos RMK' and (r['regular'] or 0) > 0 and abs(r['regular'] - kaina) > 0.005:
            stat['Tomos RMK skiriasi nuo XML regular (imta Tomos)'] += 1
        sandelyje = r['status'] == 'instock' and (r['stock'] or 0) > 0
        r2 = dict(r)
        r2['regular'] = float(kaina)  # TIK is Tomos / XML RMK; 0, jei kainos nera
        rows.append({'r': r2, 'cats': cats, 'imgs': imgs, 'sal': sal, 'sandelyje': sandelyje})
    rows.sort(key=lambda x: x['r']['sku'])

    # ---- 2) prie esamu daugiavarianciu produktu arba nauji produktai ----
    stems = {}
    for p in prods:
        if len(p['v']) > 1:
            stems.setdefault((p['lt']['n'], tuple(p['c'])), p)
    last = max(int(p['k'].split('-')[1]) for p in prods)
    fresh = defaultdict(list)
    text_new = []
    pridetos_prie_esamu = []
    info = {}  # sku -> (c patikimumas, x)
    for x in rows:
        r = x['r']
        sku = r['sku']
        if sku in tekstai:
            t = tekstai[sku]
            c = json.loads(t['c'])
            lt_p = B.clean(round(r['regular'], 2))
            p = B.text_product(t, c, sku, lt_p, B.clean(de_kaina(lt_p)), x['imgs'][0], '')
            text_new.append(p)
            info[sku] = ('tekstai', x)
            continue
        c, conf = B.classify(r, x['cats'], maps)
        stem, label = split_name(r['title'])
        rinka = 'LT' if (4 in c and 0 < r['regular'] < KABLIUKU_RIBA) else 'LT+DE'
        x.update(stem=stem, label=label, c=c, conf=conf, rinka=rinka)
        info[sku] = (conf, x)
        p = stems.get((stem, tuple(c))) if '#' in r['title'] else None
        if p is not None:
            lt_p = B.clean(round(r['regular'], 2))
            p['v'].append([sku, label, B.de_label(label), lt_p, B.clean(de_kaina(lt_p)),
                           '', 0])
            p['vi'][sku] = x['imgs'][0]
            p['v'].sort(key=lambda v: v[1])
            pridetos_prie_esamu.append(sku)
        else:
            fresh[(stem, tuple(c), rinka)].append(x)
    newp, _ = B.build([y for xs in fresh.values() for y in xs], maps)
    newp = sorted(newp, key=lambda p: p['lt']['n']) + sorted(text_new, key=lambda p: p['lt']['n'])
    for p in newp:
        last += 1
        p['k'] = 'lt-%05d' % last
        prods.append(p)

    # ---- 3) kainos ir likucio zyme pagal savininko taisykle (perraso tai, ka suskaiciavo build) ----
    key_of = {}
    for p in prods:
        for v in p['v']:
            key_of.setdefault(str(v[0]), (p, v))
    ikelta = []
    for sku, (conf, x) in info.items():
        p, v = key_of[sku]
        kaina = x['r']['regular']
        kaina = B.clean(kaina)
        if kaina > 0:
            v[3] = kaina
            v[4] = B.clean(de_kaina(kaina))
            if not x['sandelyje']:
                v[5] = 'out'
                busena = 'out'
            else:
                v[5] = 'lt' if (4 in p['c'] and kaina < KABLIUKU_RIBA) else ''
                busena = 'parduodama'
        else:
            v[3], v[4], v[5] = 0, 0, 'out'
            busena = KAINA_NETRUKUS
            if not x['sandelyje']:
                stat['kaina netrukus IR XML nėra sandėlyje'] += 1
        stat['busena: ' + busena] += 1
        stat['kainos šaltinis: ' + x['sal']] += 1
        ikelta.append((sku, p['k'], x['r']['title'], '' if kaina == 0 else ('%.2f' % kaina), x['sal'], busena, conf))

    # ---- 4) isvestis ----
    with open(a.out, 'w', encoding='utf-8', newline='') as f:
        f.write(B.render(prods, nl, tail, base))
    os.makedirs(a.darbo_aplankas, exist_ok=True)
    w = lambda name: open(os.path.join(a.darbo_aplankas, name), 'w', encoding='utf-8-sig', newline='')
    with w('ikelta.csv') as f:
        c = csv.writer(f)
        c.writerow(['sku', 'raktas', 'pavadinimas', 'kaina_lt', 'kaina_saltinis', 'busena'])
        for row in sorted(ikelta):
            c.writerow(row[:6])
    with w('neikelta.csv') as f:
        c = csv.writer(f)
        c.writerow(['sku', 'priezastis'])
        c.writerows(sorted(neikelta))
    with w('neatpazintos_kategorijos.csv') as f:
        c = csv.writer(f)
        c.writerow(['sku', 'raktas', 'pavadinimas', 'xml_kategorijos', 'priskirta_c', 'patikimumas'])
        for sku, (conf, x) in sorted(info.items()):
            if conf in ('nezinoma', 'bendra'):
                c.writerow([sku, key_of[sku][0]['k'], x['r']['title'], x['cats'], json.dumps(key_of[sku][0]['c']), conf])

    conf_n = Counter(conf for conf, _ in info.values())
    print('tikslo SKU:', len(saltiniai), '| įkelta:', len(ikelta), '| neįkelta:', len(neikelta))
    print('naujų produktų:', len(newp), '(raktai %s … %s)' % (newp[0]['k'], newp[-1]['k']) if newp else '',
          '| pridėta prie esamų produktų variantų:', len(pridetos_prie_esamu))
    for k, v in sorted(stat.items()):
        print('  ', k, v)
    print('   kategorijos patikimumas:', dict(conf_n))
    print('   neįkelta priežastys:', dict(Counter(r for _, r in neikelta)))


if __name__ == '__main__':
    main()
