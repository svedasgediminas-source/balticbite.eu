"""Katalogo atnaujinimo patikra: sena catalog-lt.js versija prieš nauja (tik skaito).

  python -I -X utf8 scripts/patikra_atnaujinimo.py --sena <senas catalog-lt.js> --nauja <naujas catalog-lt.js>
        [--index index.html] [--nuotraukos tinklu]   # HEAD uzklausos: naujoms ir isliekanciom be srauto nuotraukos prekems

Tikrina: tik leidziami pokyciai (nauji produktai pabaigoje, likucio zyme out), kainu pokyciu 0, SKU / raktu dublikatai
(kartu su index.html baziniu katalogu), kainos > 0 ir DE = LT x 1,17, kategoriju indeksai, tuscios kategorijos / tekstai,
nuotrauku nuorodu forma (ir pasirinktinai ar failas egzistuoja). Isvestis: PASS/FAIL eilutes; klaidos kodas 1, jei yra FAIL.
"""
import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from collections import Counter

LANGS = ('lt', 'de', 'en', 'ru', 'pl')
fails = []


def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (' – ' + str(detail) if detail != '' else ''))
    if not ok:
        fails.append(name)


def load(path):
    s = open(path, encoding='utf-8', newline='').read()
    return json.loads(s[s.index('=') + 1:].strip().rstrip(';'))


def base_catalog(path):
    h = open(path, encoding='utf-8').read()
    return json.loads(h[h.index('/*CATALOG_START*/') + 17:h.index('/*CATALOG_END*/')])


def head_ok(url):
    try:
        rq = urllib.request.Request(urllib.parse.quote(url, safe=':/%?&=#+~@,;()[]'), method='HEAD', headers={'User-Agent': 'katalogo-patikra/1.0'})
        with urllib.request.urlopen(rq, timeout=20) as r:
            return r.status == 200 and r.headers.get('Content-Type', '').startswith('image/'), r.status
    except Exception as e:  # noqa: BLE001
        return False, str(e)[:60]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sena', required=True)
    ap.add_argument('--nauja', required=True)
    ap.add_argument('--index')
    ap.add_argument('--nuotraukos', action='store_true')
    a = ap.parse_args()
    old, new = load(a.sena), load(a.nauja)
    po, pn = old['p'], new['p']
    n_old = len(po)
    check('produktų skaičius: %d -> %d' % (n_old, len(pn)), len(pn) >= n_old)
    check('cats nepakeistas', old['cats'] == new['cats'])
    # 1) esami produktai: skiriasi tik v[*][5]
    diff_other, diff_price, out_new, out_back = 0, 0, 0, 0
    for a_, b_ in zip(po, pn[:n_old]):
        if a_['k'] != b_['k']:
            diff_other += 1
            continue
        for key in a_:
            if key == 'v':
                for va, vb in zip(a_['v'], b_['v']):
                    if len(a_['v']) != len(b_['v']) or va[:5] != vb[:5] or va[6:] != vb[6:]:
                        if va[3:5] != vb[3:5]:
                            diff_price += 1
                        else:
                            diff_other += 1
                    if va[5] != vb[5]:
                        if vb[5] == 'out':
                            out_new += 1
                        elif va[5] == 'out':
                            out_back += 1
                        else:
                            diff_other += 1
            elif a_[key] != b_.get(key):
                diff_other += 1
    check('kainų pakeista (turi būti 0)', diff_price == 0, diff_price)
    check('kitų esamų laukų pakeista (tekstai, nuotraukos, raktai; turi būti 0)', diff_other == 0, diff_other)
    print('INFO naujų „out“ žymių: %d; grąžinta iš „out“: %d' % (out_new, out_back))
    # 2) nauji produktai
    newp = pn[n_old:]
    print('INFO naujų produktų: %d' % len(newp))
    keys_old = [p['k'] for p in po]
    last = max(int(k.split('-')[1]) for k in keys_old)
    check('nauji raktai tęsia numeraciją (lt-%05d ...) be spragų' % (last + 1),
          [p['k'] for p in newp] == ['lt-%05d' % (last + 1 + i) for i in range(len(newp))])
    # 3) dublikatai (kartu su baziniu katalogu)
    skus, keys = Counter(), Counter()
    for p in pn:
        keys[p['k']] += 1
        for v in p['v']:
            skus[str(v[0])] += 1
    if a.index:
        for p in base_catalog(a.index)['p']:
            keys[p['k']] += 1
            for v in p['v']:
                skus[str(v[0])] += 1
    dup_k = [k for k, n in keys.items() if n > 1]
    dup_s = [k for k, n in skus.items() if n > 1]
    dup_s_old = Counter()
    for p in po:
        for v in p['v']:
            dup_s_old[str(v[0])] += 1
    dup_s_old = {k for k, n in dup_s_old.items() if n > 1}
    new_dup = [s for s in dup_s if s not in dup_s_old]
    check('raktų dublikatų 0', not dup_k, dup_k[:5])
    check('naujų SKU dublikatų 0 (senų katalogo dublikatų: %d, nekeisti)' % len(dup_s_old), not [s for s in new_dup], new_dup[:5])
    # 4) kainos / struktura
    newids = {id(x) for x in pn[n_old:]}
    bad = []
    n_np = 0
    for p in pn:
        for v in p['v']:
            # „Kaina netrukus“: kainos laukai 0 ir 0, o likučio žymė BŪTINAI „out“ (kad balticbite-admin tokio SKU nepriimtų)
            np_ = v[3] == 0 and v[4] == 0 and v[5] == 'out'
            if np_:
                n_np += 1
            elif not (isinstance(v[3], (int, float)) and v[3] > 0 and isinstance(v[4], (int, float)) and v[4] > 0):
                bad.append(('kaina', v[0]))
            if id(p) in newids and abs(round(v[3] * 1.17, 2) - v[4]) > 0.005:
                bad.append(('DE != LT*1,17', v[0]))
            if v[5] not in ('', 'out', 'lt', 'new') and not str(v[5]).startswith('soon:'):
                bad.append(('likučio žymė', v[0]))
            if str(v[0]) not in p['vi'] or not p['vi'][str(v[0])]:
                bad.append(('nėra nuotraukos', v[0]))
    print('INFO „Kaina netrukus“ variantų (kaina 0, žymė out): %d' % n_np)
    check('kainos > 0 (LT ir DE; išimtis: „Kaina netrukus“ = 0/0 + out), žymės leistinos, kiekvienas variantas turi nuotrauką (visas katalogas)', not bad, bad[:5])
    ncat = len(base_catalog(a.index)['cats']) + len(new['cats']) if a.index else 14
    bad = []
    for p in pn:
        if not p['c'] or any((not isinstance(i, int)) or i < 0 or i >= ncat for i in p['c']):
            bad.append((p['k'], 'c'))
        for L in ('lt', 'de'):
            if not str(p[L]['n']).strip() or not str(p[L]['a']).strip():
                bad.append((p['k'], L))
        if not p['v'] or not p.get('img'):
            bad.append((p['k'], 'v/img'))
    check('kategorijos (0..%d) ir LT/DE tekstai neprazūs (visas katalogas)' % (ncat - 1), not bad, bad[:5])
    bad = []
    sablonas = 0
    for p in newp:
        if not any(L in p for L in ('en', 'ru', 'pl')):
            # tik LT + DE šablonas (EN/RU/PL nėra – svetainė grįžta prie LT teksto: index.html P.forEach(... p.lt ...))
            sablonas += 1
            for L in ('lt', 'de'):
                if not p[L]['n'].strip() or not p[L]['a'].strip():
                    bad.append((p['k'], L))
        else:
            for L in LANGS:
                t = p.get(L)
                if not t or not t['n'].strip() or not t['a'].strip() or not t['s']:
                    bad.append((p['k'], L))
        if p['t'] not in ('', 'season', 'sea'):
            bad.append((p['k'], 't'))
        if len(p['v']) == 1:
            for v in p['v']:
                if v[1] != p['lt']['n'] or v[2] != p['de']['n']:
                    bad.append((p['k'], 'varianto pavadinimas'))
    print('INFO naujų produktų tik su LT+DE šablonu (be EN/RU/PL): %d; su 5 kalbų tekstais: %d' % (sablonas, len(newp) - sablonas))
    check('naujų produktų tekstai: 5 kalbų blokai pilni, šabloniniai – LT ir DE neprazūs', not bad, bad[:5])
    # kalbos: DE neturi buti LT/RU simboliu
    bad = []
    for p in newp:
        if 'en' not in p:
            continue  # be EN/RU/PL: tikrinama tik LT/DE aukščiau
        if re.search(r'[ąčęėįšųūž]', p['de']['n'] + p['de']['a'], re.I) or re.search(r'[а-яё]', p['de']['n'] + p['en']['n'] + p['pl']['n'], re.I):
            bad.append(p['k'])
        if not re.search(r'[а-яё]', p['ru']['n'], re.I):
            bad.append(p['k'] + ' ru')
    check('DE/EN/PL pavadinimuose nėra LT diakritikų ar kirilicos; RU turi kirilicą', not bad, bad[:5])
    # 5) nuotraukos
    bad = []
    for p in pn:
        for u in list(p['vi'].values()) + [p['img']]:
            if not re.match(r'^https://[\w.-]+/[^\s"\'<>]+\.(jpe?g|png|webp|gif)$', u, re.I) and not re.match(r'^img/', u):
                bad.append((p['k'], u[:60]))
    check('nuotraukų nuorodų forma (https://…/failas.jpg|png|webp) – visas katalogas', not bad, (len(bad), bad[:3]))
    if a.nuotraukos:
        imgs = sorted({p['img'] for p in newp})
        res = [(u, head_ok(u)) for u in imgs]
        badn = [(u, r) for u, r in res if not r[0]]
        check('naujų produktų nuotraukos pasiekiamos (HEAD, image/*): %d' % len(imgs), not badn, badn[:3])
    print('PAVYZDINIAI NAUJI RAKTAI:', ', '.join(p['k'] + '=' + p['v'][0][0] for p in newp))
    print('REZULTATAS:', 'FAIL (%d)' % len(fails) if fails else 'visi PASS')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
