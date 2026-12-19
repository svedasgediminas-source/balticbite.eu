"""Kainu akcijos (CATALOG_LT.akc) – kelios vienu metu, kiekviena su savo procentu ir datomis.

Akcijos aprasytos scripts/akcijos.json. Kiekvienai prekei saugoma ankstesne kaina [LT, DE] (maziausia per 30 d. iki
akcijos – naujai akcijai prekes, kuriu kaina per 30 d. keitesi, nededamos). Akcijos kaina = ankstesne × (1 − pct/100).

Katalogo v[3]/v[4] laiko TIKRA tos dienos kaina (ja tikrina uzsakymu programa), todel:
  * akcijai prasidejus (data >= nuo) – v[3]/v[4] = akcijos kaina;
  * akcijai pasibaigus (data > iki) – v[3]/v[4] grazinamos i ankstesne kaina, akcija perkeliama i "baigtos".
Tai daro `taikyti`: ji paleisti akcijos pradzios diena ir kita diena po pabaigos (arba bet kada – rezultatas tas pats).
Kartu atnaujinami kanalai: kainos.xml (item_price = dabartine kaina), google-merchant.xml (g:price = ankstesne,
g:sale_price + g:sale_price_effective_date akcijos metu).

  python -I -X utf8 scripts/akcijos.py taikyti [--data 2026-12-21]
  python -I -X utf8 scripts/akcijos.py naujas --id poledine --pavadinimas "Poledinė žūklė" --kategorijos 8 \
      --be-kategoriju 13 --pct 10 --nuo 2026-12-10 --iki 2027-01-31 --savikainos <balticbite_luckytackle_ikelimui.csv> [--min-marza 20]
  python -I -X utf8 scripts/akcijos.py sarasas

Kategoriju indeksai: pagrindinio katalogo (index.html CATALOG.cats) + catalog-lt.js cats gale (Apranga = 13).
Savikaina – didmena be PVM; marza skaiciuojama nuo kainos be 21 % PVM.
"""
import argparse
import csv
import datetime
import html
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, 'scripts', 'akcijos.json')
CAT = os.path.join(ROOT, 'catalog-lt.js')
MERCHANT = os.path.join(ROOT, 'google-merchant.xml')
KAINOS = os.path.join(ROOT, 'kainos.xml')
PVM = 1.21


def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2))).date().isoformat()


def r2(x):
    return float('%.2f' % (round(x * 100 + 1e-7) / 100))


def load_cat(text=None):
    s = text if text is not None else open(CAT, encoding='utf-8').read()
    i = s.index('=') + 1
    body = s[i:].rstrip()
    return s, i, body, json.loads(body[:-1])


def save_cat(c):
    s, i, body, _ = load_cat()
    out = s[:i] + json.dumps(c, ensure_ascii=False, separators=(',', ':')) + ';' + s[i + len(body):]
    open(CAT, 'w', encoding='utf-8', newline='').write(out)


def load_cfg():
    if not os.path.exists(CFG):
        return {'akcijos': [], 'baigtos': []}
    return json.load(open(CFG, encoding='utf-8'))


def save_cfg(cfg):
    open(CFG, 'w', encoding='utf-8', newline='\n').write(json.dumps(cfg, ensure_ascii=False, indent=1) + '\n')


def variants(c):
    for p in c['p']:
        for v in p['v']:
            yield p, v


def taikyti(data):
    cfg = load_cfg()
    _, _, _, c = load_cat()
    vm = {str(v[0]): v for _, v in variants(c)}
    aktyvios, likusios, kainos_pakito = [], [], {}
    for a in cfg['akcijos']:
        baigta = data > a['iki']
        prasid = data >= a['nuo']
        k = 1 - a['pct'] / 100
        for sku, (lt, de) in a['sku'].items():
            v = vm.get(sku)
            if not v:
                continue
            nl, nd = (lt, de) if (baigta or not prasid) else (r2(lt * k), r2(de * k))
            if v[3] != nl or v[4] != nd:
                v[3], v[4] = nl, nd
            kainos_pakito[sku] = (a, baigta, prasid)
        if baigta:
            cfg.setdefault('baigtos', []).append({x: a[x] for x in ('id', 'pavadinimas', 'nuo', 'iki', 'pct')} | {'prekiu': len(a['sku'])})
        else:
            likusios.append(a)
            aktyvios.append({'id': a['id'], 'nuo': a['nuo'], 'iki': a['iki'], 'pct': a['pct'], 'sku': a['sku']}
                            | ({'max': int(a['max'])} if a.get('max') else {}))  # max – vnt. vienam užsakymui (svetainė + admin serveris)
    cfg['akcijos'] = likusios
    if aktyvios:
        c['akc'] = aktyvios
    else:
        c.pop('akc', None)
    save_cat(c)
    save_cfg(cfg)
    kanalai(vm, kainos_pakito)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import kanalai_riba  # kaina24.xml ir kainos.xml - tik prekes nuo 25 EUR, is google-merchant.xml
    print('kanalai: %d -> %d prekių nuo riba' % kanalai_riba.generuoti())
    for a in likusios:
        print('%s: −%d %%, %s–%s, %d prekių%s' % (a['id'], a['pct'], a['nuo'], a['iki'], len(a['sku']), '' if data >= a['nuo'] else ' (dar neprasidėjo)'))
    for b in cfg.get('baigtos', []):
        print('baigta: %s (%s–%s)' % (b['id'], b['nuo'], b['iki']))


def kanalai(vm, info):
    # kainos.xml: item_price = dabartine LT kaina
    s = open(KAINOS, encoding='utf-8').read()
    pat = re.compile(r'(<product id="([^"]+)">\s*<title>[^<]*</title>\s*<item_price>)([^<]*)(</item_price>)')

    def fk(m):
        sku = html.unescape(m.group(2))
        if sku in info and sku in vm:
            return m.group(1) + '%.2f' % vm[sku][3] + m.group(4)
        return m.group(0)
    open(KAINOS, 'w', encoding='utf-8', newline='').write(pat.sub(fk, s))

    # google-merchant.xml: g:price = ankstesne, sale_price akcijos metu
    s = open(MERCHANT, encoding='utf-8').read()
    pat = re.compile(r'(<item><g:id>([^<]+)</g:id>.*?)<g:price>[^<]*</g:price>(?:<g:sale_price>[^<]*</g:sale_price>)?(?:<g:sale_price_effective_date>[^<]*</g:sale_price_effective_date>)?')

    def fm(m):
        sku = html.unescape(m.group(2))
        if sku not in info or sku not in vm:
            return m.group(0)
        a, baigta, prasid = info[sku]
        v = vm[sku]
        if baigta or not prasid:
            return m.group(1) + '<g:price>%.2f EUR</g:price>' % v[3]
        old = a['sku'][sku][0]
        return m.group(1) + ('<g:price>%.2f EUR</g:price><g:sale_price>%.2f EUR</g:sale_price>'
                             '<g:sale_price_effective_date>%sT00:00+02:00/%sT23:59+02:00</g:sale_price_effective_date>'
                             % (old, v[3], a['nuo'], a['iki']))
    open(MERCHANT, 'w', encoding='utf-8', newline='').write(pat.sub(fm, s))


def istorija(nuo):
    """sku -> maziausia LT ir DE kaina per 30 d. iki `nuo` (is git istorijos)."""
    since = (datetime.date.fromisoformat(nuo) - datetime.timedelta(days=30)).isoformat()
    hs = subprocess.run(['git', '-C', ROOT, 'log', '--since=' + since, '--format=%H', 'HEAD', '--', 'catalog-lt.js'],
                        capture_output=True, text=True, check=True).stdout.split()
    mins = {}
    for h in hs:
        t = subprocess.run(['git', '-C', ROOT, 'show', h + ':catalog-lt.js'], capture_output=True, check=True).stdout.decode('utf-8')
        for _, v in variants(load_cat(t)[3]):
            k = str(v[0])
            lo = mins.get(k)
            mins[k] = (min(lo[0], v[3]), min(lo[1], v[4])) if lo else (v[3], v[4])
    return mins


def naujas(a):
    cfg = load_cfg()
    if any(x['id'] == a.id for x in cfg['akcijos']):
        sys.exit('akcija %s jau yra' % a.id)
    _, _, _, c = load_cat()
    jau = {s for x in cfg['akcijos'] for s in x['sku']}
    cost = {}
    for r in csv.DictReader(open(a.savikainos, encoding='utf-8-sig')):
        try:
            cost[r['sku']] = float(r['didmena_be_pvm'])
        except ValueError:
            pass
    hist = istorija(a.nuo)
    k = 1 - a.pct / 100
    sku, atmesta = {}, {'kita akcija': 0, 'be savikainos': 0, 'maža marža': 0, 'kaina keitėsi per 30 d.': 0, 'be kainos': 0}
    for p, v in variants(c):
        if not set(p['c']) & set(a.kategorijos) or set(p['c']) & set(a.be_kategoriju):
            continue
        s = str(v[0])
        if s in jau:
            atmesta['kita akcija'] += 1; continue
        if not (v[3] > 0 and v[4] > 0):
            atmesta['be kainos'] += 1; continue
        if s not in cost:
            atmesta['be savikainos'] += 1; continue
        h = hist.get(s)
        if h and (h[0] < v[3] or h[1] < v[4]):
            atmesta['kaina keitėsi per 30 d.'] += 1; continue
        net = r2(v[3] * k) / PVM
        if (net - cost[s]) / net * 100 < a.min_marza:
            atmesta['maža marža'] += 1; continue
        sku[s] = [v[3], v[4]]
    if not sku:
        sys.exit('nėra tinkamų prekių')
    cfg['akcijos'].append({'id': a.id, 'pavadinimas': a.pavadinimas, 'nuo': a.nuo, 'iki': a.iki, 'pct': a.pct, 'sku': sku}
                          | ({'max': a.max} if a.max else {}))
    save_cfg(cfg)
    print('%s: %d prekių; atmesta %s' % (a.id, len(sku), atmesta))


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    t = sp.add_parser('taikyti')
    t.add_argument('--data', default=today())
    n = sp.add_parser('naujas')
    n.add_argument('--id', required=True)
    n.add_argument('--pavadinimas', required=True)
    n.add_argument('--kategorijos', type=int, nargs='+', required=True)
    n.add_argument('--be-kategoriju', type=int, nargs='*', default=[])
    n.add_argument('--pct', type=int, required=True)
    n.add_argument('--max', type=int, default=0, help='vnt. vienam užsakymui (0 – neribojama)')
    n.add_argument('--nuo', required=True)
    n.add_argument('--iki', required=True)
    n.add_argument('--savikainos', required=True)
    n.add_argument('--min-marza', type=float, default=20)
    sp.add_parser('sarasas')
    a = ap.parse_args()
    if a.cmd == 'taikyti':
        taikyti(a.data)
    elif a.cmd == 'naujas':
        naujas(a)
    else:
        for x in load_cfg()['akcijos']:
            print('%s „%s“: −%d %%, %s–%s, %d prekių' % (x['id'], x['pavadinimas'], x['pct'], x['nuo'], x['iki'], len(x['sku'])))


if __name__ == '__main__':
    main()
