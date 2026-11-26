"""Dvieju Lucky Tackle XML sraute palyginimas (pagal ID, SKU rodomas greta).

Paleidimas (Python 3, be papildomu bibliotekų; scenarijus laikomas ATSKIRAI nuo duomenu aplanko):
  python -I scripts/palyginti_srautus.py --old <senas.xml> --new <naujas.xml> --out <aplankas> [--repo <svetaines aplankas>]

Nieko nekeicia svetaineje: skaito XML ir (tik skaitymui) catalog-lt.js bei index.html, raso tik i --out.

Raktas: XML <ID> (WordPress irasas, stabilus tarp srautu; patikrinta: visi 23 143 senieji ID yra naujame).
SKU keiciasi retai (6 atvejai) - tokie atvejai pazymimi atskirai.
"""
import argparse
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lt_feed import read_feed  # noqa: E402
from lt_taisykles import (  # noqa: E402
    check_rules, effective_cats, effective_images, item_type, margin_pct, parent_map, winter_reason,
)

EPS = 0.005


def fmt(x, nd=2):
    return '' if x is None else ('%.*f' % (nd, x)).replace(',', '.')


def changed(a, b):
    if a is None and b is None:
        return False
    if a is None or b is None:
        return True
    return abs(a - b) > EPS


def load_catalog(repo):
    """SKU -> (raktas, pavadinimas, LT kaina, bazinis?) is catalog-lt.js ir index.html (tik skaitymas)."""
    out = {}
    p = os.path.join(repo, 'catalog-lt.js')
    if os.path.exists(p):
        s = open(p, encoding='utf-8').read()
        j = json.loads(s[s.index('=') + 1:].strip().rstrip(';'))
        for pr in j['p']:
            for v in pr['v']:
                out.setdefault(str(v[0]), (pr['k'], pr['lt']['n'], v[3], 'catalog-lt.js', v[1]))
    p = os.path.join(repo, 'index.html')
    if os.path.exists(p):
        h = open(p, encoding='utf-8').read()
        a, b = h.find('/*CATALOG_START*/'), h.find('/*CATALOG_END*/')
        if a >= 0 and b > a:
            j = json.loads(h[a + 17:b])
            for pr in j['p']:
                for v in pr['v']:
                    out.setdefault(str(v[0]), (pr['k'], pr['lt']['n'], v[3], 'index.html', v[1]))
    return out


def write_csv(path, header, rows):
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--old', required=True)
    ap.add_argument('--new', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--repo', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    ap.add_argument('--old-date', default='senas')
    ap.add_argument('--new-date', default='naujas')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    old = read_feed(a.old, keep_text=False)
    new = read_feed(a.new, keep_text=False)
    oi = {r['id']: r for r in old}
    ni = {r['id']: r for r in new}
    cat = load_catalog(a.repo)
    pm_new = parent_map(new)
    pm_old = parent_map(old)
    sku_count = Counter(r['sku'] for r in new if r['sku'])

    def ctx(r, pm):
        cats = effective_cats(r, pm)
        imgs = effective_images(r, pm)
        return cats, imgs

    # ------------ naujos prekes (ID, kurio nebuvo sename sraute)
    head_new = ['id', 'sku', 'tipas', 'pavadinimas', 'gamintojas', 'kategorija', 'didmena_xml_su_pvm_kaip_pateikta',
                'rekomenduojama_mazmenine_su_pvm', 'xml_price', 'xml_sale_price', 'marza_xml_proc_orientacine',
                'likutis', 'prieinamumas', 'nuotrauka', 'nuotrauku_sk', 'ziemine', 'ziemos_pozymis',
                'atitinka_taisykles', 'taisykliu_pastaba', 'rinka', 'kataloge', 'sku_dublikatas']

    def row_new(r, pm):
        cats, imgs = ctx(r, pm)
        wr = winter_reason(r, cats)
        res, why, rinka = check_rules(r, cats, imgs)
        m = margin_pct(r)
        return [r['id'], r['sku'], 'prekė' if item_type(r) == 'preke' else 'tėvinis (grupė)', r['title'], r['brand'],
                cats, fmt(r['wholesale']), fmt(r['regular']), fmt(r['price']), fmt(r['sale']),
                fmt(m, 1), '' if r['stock'] is None else int(r['stock']), r['status'], imgs[0] if imgs else '',
                len(imgs), 'taip' if wr else '', wr, res, why, rinka,
                'taip' if r['sku'] in cat else 'ne', 'taip' if r['sku'] and sku_count[r['sku']] > 1 else '']

    new_ids = [i for i in ni if i not in oi]
    rows_new = [row_new(ni[i], pm_new) for i in new_ids]
    write_csv(os.path.join(a.out, 'naujos_prekes.csv'), head_new, rows_new)
    write_csv(os.path.join(a.out, 'ziemines_naujos.csv'), head_new, [x for x in rows_new if x[15] == 'taip'])

    # ------------ dingusios
    gone_ids = [i for i in oi if i not in ni]
    sku_renamed = [(oi[i], ni[i]) for i in oi if i in ni and oi[i]['sku'] != ni[i]['sku']]
    rows_gone = []
    for i in gone_ids:
        r = oi[i]
        rows_gone.append([r['id'], r['sku'], r['title'], r['brand'], fmt(r['regular']), r['status'], 'ID išnyko iš srauto',
                          'taip' if r['sku'] in cat else 'ne'])
    for o, n in sku_renamed:
        rows_gone.append([o['id'], o['sku'], o['title'], o['brand'], fmt(o['regular']), n['status'],
                          'SKU pakeistas į „%s“ (ID tas pats, prekė nedingo)' % n['sku'], 'taip' if o['sku'] in cat else 'ne'])
    write_csv(os.path.join(a.out, 'dingusios.csv'),
              ['id', 'sku_senas', 'pavadinimas', 'gamintojas', 'rekomenduojama_senas', 'busena_naujame', 'pastaba',
               'sena_sku_kataloge'], rows_gone)

    # ------------ kainu pokyciai (tik ID abiejuose sraute)
    rows_price = []
    rows_sale = []
    pc = Counter()
    for i, n in ni.items():
        o = oi.get(i)
        if not o:
            continue
        flags = []
        if changed(o['regular'], n['regular']):
            flags.append('rekomenduojama')
        if changed(o['wholesale'], n['wholesale']):
            flags.append('didmena')
        if changed(o['price'], n['price']):
            flags.append('xml_price')
        if changed(o['sale'], n['sale']):
            flags.append('akcija')
        if ('akcija' in flags or 'xml_price' in flags) and item_type(n) == 'preke':
            pc['akcija_prekems'] += 1
            nd = (1 - n['sale'] / n['regular']) * 100 if n['sale'] and n['regular'] else None
            rows_sale.append([n['id'], n['sku'], n['title'], n['brand'], fmt(n['regular']), fmt(o['sale']), fmt(n['sale']),
                              fmt(nd, 0), fmt(o['price']), fmt(n['price']), n['status']])
        flags = [f for f in flags if f in ('rekomenduojama', 'didmena')]
        for f in ('akcija', 'xml_price'):
            if changed(o['sale' if f == 'akcija' else 'price'], n['sale' if f == 'akcija' else 'price']):
                pc[f] += 1
        if not flags:
            continue
        for f in flags:
            pc[f] += 1
        tp = item_type(n)
        pc['tipas_' + tp] += 1
        d = None
        if o['regular'] and n['regular']:
            d = n['regular'] - o['regular']
        dp = (d / o['regular'] * 100) if d is not None and o['regular'] else None
        kat = cat.get(n['sku'])
        rows_price.append([
            n['id'], n['sku'], 'prekė' if tp == 'preke' else 'tėvinis (grupė)', n['title'], n['brand'], ','.join(flags),
            fmt(o['regular']), fmt(n['regular']), fmt(d), fmt(dp, 1),
            fmt(o['wholesale']), fmt(n['wholesale']), fmt(o['price']), fmt(n['price']), fmt(o['sale']), fmt(n['sale']),
            n['status'], '' if n['stock'] is None else int(n['stock']),
            ('%.2f' % kat[2]) if kat else '', 'taip' if kat else 'ne'])
    rows_price.sort(key=lambda x: (0 if 'rekomenduojama' in x[5] else 1, -abs(float(x[9] or 0))))
    write_csv(os.path.join(a.out, 'kainu_pokyciai.csv'),
              ['id', 'sku', 'tipas', 'pavadinimas', 'gamintojas', 'kas_pasikeite', 'rekomenduojama_sena',
               'rekomenduojama_nauja', 'skirtumas_eur', 'skirtumas_proc', 'didmena_xml_sena', 'didmena_xml_nauja',
               'xml_price_sena', 'xml_price_nauja', 'xml_sale_sena', 'xml_sale_nauja', 'prieinamumas_naujas',
               'likutis_naujas', 'kataloge_LT_kaina', 'kataloge'], rows_price)

    write_csv(os.path.join(a.out, 'akcijos_pokyciai.csv'),
              ['id', 'sku', 'pavadinimas', 'gamintojas', 'rekomenduojama', 'akcijos_kaina_sena', 'akcijos_kaina_nauja',
               'nuolaida_proc_nuo_rekomenduojamos', 'xml_price_senas', 'xml_price_naujas', 'prieinamumas_naujas'], rows_sale)

    # ------------ likuciu / prieinamumo pokyciai (tik prekes)
    rows_stock = []
    sc = Counter()
    for i, n in ni.items():
        o = oi.get(i)
        if not o or item_type(n) != 'preke':
            continue
        os_, ns_ = o['stock'], n['stock']
        st_changed = o['status'] != n['status']
        q_changed = changed(os_, ns_)
        if not (st_changed or q_changed):
            continue
        if o['status'] != 'instock' and n['status'] == 'instock':
            kind = 'atsirado (nebuvo → yra)'
        elif o['status'] == 'instock' and n['status'] != 'instock':
            kind = 'išparduota (buvo → nėra)'
        elif (ns_ or 0) > (os_ or 0):
            kind = 'likutis padidėjo'
        else:
            kind = 'likutis sumažėjo'
        sc[kind] += 1
        cats, imgs = ctx(n, pm_new)
        wr = winter_reason(n, cats)
        res, why, rinka = check_rules(n, cats, imgs)
        rows_stock.append([n['id'], n['sku'], n['title'], n['brand'], cats, o['status'], n['status'],
                           '' if os_ is None else int(os_), '' if ns_ is None else int(ns_), kind,
                           fmt(n['regular']), 'taip' if wr else '', res, 'taip' if n['sku'] in cat else 'ne'])
    rows_stock.sort(key=lambda x: (x[9], x[2]))
    write_csv(os.path.join(a.out, 'likuciu_pokyciai.csv'),
              ['id', 'sku', 'pavadinimas', 'gamintojas', 'kategorija', 'busena_sena', 'busena_nauja', 'likutis_senas',
               'likutis_naujas', 'pokytis', 'rekomenduojama_nauja', 'ziemine', 'atitinka_taisykles', 'kataloge'],
              rows_stock)

    # ------------ visu naujo srauto prekiu taisykliu patikra + trukstamos kataloge
    elig = Counter()
    wt = defaultdict(Counter)
    missing_rows = []
    winter_missing = []
    for n in new:
        if item_type(n) != 'preke':
            continue
        cats, imgs = ctx(n, pm_new)
        res, why, rinka = check_rules(n, cats, imgs)
        elig[res] += 1
        wr = winter_reason(n, cats)
        if wr:
            elig['ziemine_' + res] += 1
            bk = n['brand'] or '(be gamintojo)'
            wt[bk]['viso'] += 1
            wt[bk]['sandėlyje'] += 1 if n['status'] == 'instock' and (n['stock'] or 0) > 0 else 0
            wt[bk]['kataloge'] += 1 if n['sku'] in cat else 0
            wt[bk]['atitinka/neaišku'] += 1 if res != 'ne' else 0
            wt[bk]['trūksta kataloge'] += 1 if res != 'ne' and n['sku'] not in cat else 0
        if res in ('taip', 'neaisku') and n['sku'] not in cat:
            r_ = [n['id'], n['sku'], n['title'], n['brand'], cats, fmt(n['wholesale']), fmt(n['regular']),
                  fmt(margin_pct(n), 1), int(n['stock']), imgs[0] if imgs else '', 'taip' if wr else '', wr, res, why,
                  rinka, 'naujas ID' if n['id'] not in oi else 'buvo ir sename sraute',
                  ('taip' if (oi.get(n['id']) and oi[n['id']]['status'] == 'instock') else 'ne')]
            missing_rows.append(r_)
            if wr:
                winter_missing.append(r_)
    head_m = ['id', 'sku', 'pavadinimas', 'gamintojas', 'kategorija', 'didmena_xml_su_pvm_kaip_pateikta',
              'rekomenduojama_mazmenine_su_pvm', 'marza_xml_proc_orientacine', 'likutis', 'nuotrauka', 'ziemine',
              'ziemos_pozymis', 'atitinka_taisykles', 'taisykliu_pastaba', 'rinka', 'kilme', 'buvo_sename_sraute_yra_sandelyje']
    write_csv(os.path.join(a.out, 'trukstamos_kataloge.csv'), head_m, missing_rows)
    write_csv(os.path.join(a.out, 'ziemines_trukstamos_kataloge.csv'), head_m, winter_missing)

    # ------------ katalogo atitikimas naujam sraut ui (kas kataloge jau yra)
    nby = {}
    for r in new:
        if r['sku'] and item_type(r) == 'preke':
            nby.setdefault(r['sku'], r)
    rows_cat = []
    cc = Counter()
    for sku, (k, name, price_lt, src, _lbl) in cat.items():
        if src != 'catalog-lt.js':
            continue
        n = nby.get(sku)
        if n is None:
            act, st, reg, stock = 'šalinti/tikrinti: SKU nėra naujame sraute', 'nėra sraute', None, None
        else:
            st, reg, stock = n['status'], n['regular'], n['stock']
            if n['status'] != 'instock' or (n['stock'] or 0) <= 0:
                act = 'šalinti/slėpti: nėra sandėlyje'
            elif (reg or 0) <= 0:
                act = 'tikrinti: srautas be kainos'
            elif abs(reg - price_lt) > EPS:
                act = 'atnaujinti kainą'
            else:
                act = 'palikti'
        cc[act] += 1
        if act != 'palikti':
            rows_cat.append([sku, k, name, '%.2f' % price_lt, fmt(reg), st, '' if stock is None else int(stock), act])
    write_csv(os.path.join(a.out, 'katalogo_atitikimas.csv'),
              ['sku', 'katalogo_raktas', 'pavadinimas', 'kataloge_LT_kaina', 'srauto_rekomenduojama', 'srauto_busena',
               'srauto_likutis', 'veiksmas'], rows_cat)

    # ------------ suvestine
    new_items = [ni[i] for i in new_ids if item_type(ni[i]) == 'preke']
    new_res = Counter()
    new_why = Counter()
    for r in new_items:
        cats, imgs = ctx(r, pm_new)
        res, why, _ = check_rules(r, cats, imgs)
        new_res[res] += 1
        if res == 'ne':
            new_why[why] += 1
    new_winter = [x for x in rows_new if x[15] == 'taip']
    dup_new = sum(1 for k, v in sku_count.items() if v > 1)
    brizzo_new = [x for x in rows_new if x[16] == 'BRIZZO']
    brizzo_all = [r for r in new if 'brizzo' in (r['title'] + r['brand']).lower() and item_type(r) == 'preke']
    out = []
    A = out.append
    A('# Lucky Tackle srautų palyginimas: %s → %s' % (a.old_date, a.new_date))
    A('')
    A('Sugeneruota scenarijumi `scripts/palyginti_srautus.py`. Raktas – XML `<ID>`. Duomenų šaltinis: tik XML srautai ir (skaitymui) `catalog-lt.js`, `index.html`.')
    A('')
    A('## 1. Srautų dydis')
    A('| | Senas | Naujas |')
    A('|---|---|---|')
    A('| Įrašų (post) | %d | %d |' % (len(old), len(new)))
    A('| Prekių (turi likutį arba kainą) | %d | %d |' % (sum(1 for r in old if item_type(r) == 'preke'), sum(1 for r in new if item_type(r) == 'preke')))
    A('| Tėvinių grupių (be likučio ir kainos) | %d | %d |' % (sum(1 for r in old if item_type(r) == 'tevinis'), sum(1 for r in new if item_type(r) == 'tevinis')))
    A('| Be SKU | %d | %d |' % (sum(1 for r in old if not r['sku']), sum(1 for r in new if not r['sku'])))
    A('| SKU, kartojasi srauto viduje | %d | %d |' % (sum(1 for v in Counter(r['sku'] for r in old if r['sku']).values() if v > 1), dup_new))
    A('')
    A('## 2. Pokyčiai pagal ID')
    A('| Rodiklis | Skaičius | Failas |')
    A('|---|---|---|')
    A('| Naujų ID | %d (prekių %d, tėvinių %d) | naujos_prekes.csv |' % (len(new_ids), len(new_items), len(new_ids) - len(new_items)))
    A('| Dingusių ID | %d | dingusios.csv |' % len(gone_ids))
    A('| Pakeistas SKU (ID tas pats) | %d | dingusios.csv |' % len(sku_renamed))
    A('| Įrašų su pakeista rekomenduojama kaina ar didmena | %d | kainu_pokyciai.csv |' % len(rows_price))
    A('| – rekomenduojama mažmeninė pasikeitė | %d | |' % pc['rekomenduojama'])
    A('| – didmena (XML) pasikeitė | %d | |' % pc['didmena'])
    A('| Prekių su pasikeitusia tiekėjo akcijos (sale) kaina | %d | akcijos_pokyciai.csv |' % pc['akcija_prekems'])
    A('| – turi akcijos kainą naujame sraute / sename | %d / %d | |' % (sum(1 for r in new if r['sale']), sum(1 for r in old if r['sale'])))
    A('| Prekių su pakeistu likučiu ar prieinamumu | %d | likuciu_pokyciai.csv |' % len(rows_stock))
    for k, v in sorted(sc.items()):
        A('| – %s | %d | |' % (k, v))
    A('')
    A('Pastaba apie laukus: **rekomenduojama mažmeninė su PVM** = XML `RegularPrice`; **didmena** = XML `wholesale_customer_wholesale_price`. '
      'XML `Price` visada lygi akcijos kainai, kai ji yra (patikrinta), todėl ji nelaikoma didmena ir kainoms nenaudojama. Tiekėjo akcijos kaina (SalePrice) kataloge nenaudojama.')
    A('')
    A('## 3. Naujos prekės (%d ID)' % len(new_ids))
    A('- Prekių (ne tėvinių): %d. Taisyklių rezultatas: taip %d, neaišku (nėra didmenos XML) %d, ne %d.' % (
        len(new_items), new_res['taip'], new_res['neaisku'], new_res['ne']))
    for k, v in new_why.most_common():
        A('  - atmesta: %s – %d' % (k, v))
    A('- Žieminių tarp naujų ID: %d (`ziemines_naujos.csv`); iš jų BRIZZO: %d.' % (len(new_winter), len(brizzo_new)))
    A('')
    A('## 4. Atranka pagal dabartines taisykles – VISOS naujo srauto prekės (ne tik naujos)')
    A('Taisyklės: yra sandėlyje (statusas `instock` ir likutis > 0), yra rekomenduojama kaina, yra nuotrauka (arba tėvinio), ne dovanų kuponas, marža ≥ 15 %.')
    A('| Rezultatas | Prekių |')
    A('|---|---|')
    for k in ('taip', 'neaisku', 'ne'):
        A('| %s | %d |' % (k, elig[k]))
    A('| Žieminės, kurios atitinka (taip / neaišku) | %d / %d |' % (elig['ziemine_taip'], elig['ziemine_neaisku']))
    A('')
    A('')
    A('Žieminės prekės pagal gamintoją (naujas srautas; tik prekės, ne tėviniai):')
    A('| Gamintojas | Viso | Sandėlyje | Jau kataloge | Atitinka taisykles (taip/neaišku) | Trūksta kataloge |')
    A('|---|---|---|---|---|---|')
    for bk, c in sorted(wt.items(), key=lambda kv: -kv[1]['viso'])[:12]:
        A('| %s | %d | %d | %d | %d | %d |' % (bk, c['viso'], c['sandėlyje'], c['kataloge'], c['atitinka/neaišku'], c['trūksta kataloge']))
    A('')
    A('- Atitinka ir NĖRA kataloge (`trukstamos_kataloge.csv`): **%d** (iš jų žieminių %d: `ziemines_trukstamos_kataloge.csv`).' % (len(missing_rows), len(winter_missing)))
    A('- BRIZZO prekių naujame sraute: %d (iš jų yra sandėlyje: %d).' % (len(brizzo_all), sum(1 for r in brizzo_all if r['status'] == 'instock')))
    A('- Dabartinio `catalog-lt.js` SKU (%d) palyginti su nauju srautu (`katalogo_atitikimas.csv`, rodomi tik ne „palikti“):' % sum(cc.values()))
    for k, v in sorted(cc.items(), key=lambda kv: -kv[1]):
        A('  - %s: %d' % (k, v))
    A('')
    A('## 5. Apribojimai (svarbu)')
    A('- Tiekėjo akcija: naujame sraute %d prekių turi akcijos kainą (sename %d), tipinė nuolaida nuo rekomenduojamos %s. Rekomenduojama kaina (mūsų LT kainos pagrindas) dėl to nesikeičia. Ar akcija mažina ir B2B didmeną – nežinau, reikia patikrinti B2B paskyroje.' % (sum(1 for r in new if r['sale']), sum(1 for r in old if r['sale']), ', '.join('%s %%' % k for k, _ in Counter(round((1 - r['sale'] / r['regular']) * 100) for r in new if r['sale'] and r['regular']).most_common(3))))
    A('- Ankstesnį kartą didmena buvo imta iš B2B paskyros (`luckytackle_didmena.csv`), o ne iš XML. XML didmena su B2B sutapo ~58 % atvejų, todėl **marža čia orientacinė**; '
      '„neaišku“ = XML neturi didmenos. Prieš dedant būtina patikrinti B2B kainą.')
    A('- XML didmena traktuojama kaip su PVM (kaip ir rekomenduojama kaina). ~6 % atvejų ji gali būti be PVM – tada tikroji marža didesnė.')
    A('- Variantai dažnai neturi savo kategorijų ir nuotraukų: jos imamos iš tėvinio įrašo (pagal pavadinimo pradžią). Tai euristika.')
    A('- Žieminis žymėjimas – pagal žodžius ir kategoriją (`lt_taisykles.py`: BRIZZO visada; Alaskan, Maximus, NARVAL tik su žiemos požymiu). Reikia peržiūros akimis.')
    with open(os.path.join(a.out, 'suvestine.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    print('\n'.join(out))


if __name__ == '__main__':
    main()
