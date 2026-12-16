"""Kainu palyginimo srautu (google-merchant.xml, kainos.xml) taisykle ir patikra.

TAISYKLE GENERATORIUI (srautu generatoriaus sioje kopijoje NERA - perrasomi kartu su katalogu; kas juos generuoja,
privalo taikyti):  i srautus NEDETI varianto, kurio LT arba DE kaina <= 0 (tai „Kaina netrukus“ prekes; ju likucio
zyme „out“, kaina 0), ir varianto su likucio zyme „vote“ (catalog-paladin.js: prekes dar neturime, pirkejai tik balsuoja
„Noriu šios prekės“ - jos neparduodamos, todel i Google Merchant / Kainos.lt / Kaina24.lt NEDEDAMOS).
Funkcija `kanalui_tinka(v)` - ta pati taisykle kodu.

Si scenarijus (tik skaito) patikrina, kad srautuose nera:
  1) jokio varianto be kainos (SKU is catalog-lt.js su kaina 0) ir jokio balsavimo varianto (zyme „vote“),
  2) neprasidubliuoja <g:id> / product id.
ir praneša, kiek naujai ikeltu SKU (raktai nuo --nuo-rakto) jau yra srautuose (nauju srautai perkuriami pries skelbima).

  python -I -X utf8 scripts/patikra_kanalu.py --katalogas catalog-lt.js [--katalogas catalog-paladin.js] --merchant google-merchant.xml --kainos kainos.xml [--nuo-rakto lt-05872]
--katalogas galima kartoti; catalog-paladin.js (jei yra) tikrinamas visada.
"""
import argparse
import json
import os
import re
import sys
from collections import Counter


def kanalui_tinka(v):
    """v = katalogo variantas [SKU, LT pav., DE pav., LT kaina, DE kaina, zyme, nuotr.]. False -> i srautus nedeti."""
    if len(v) > 5 and str(v[5] or '') == 'vote':  # balsavimo preke - neparduodama
        return False
    try:
        return float(v[3]) > 0 and float(v[4]) > 0
    except (TypeError, ValueError):
        return False


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--katalogas', action='append', required=True)
    ap.add_argument('--merchant', required=True)
    ap.add_argument('--kainos', required=True)
    ap.add_argument('--nuo-rakto', default='lt-05872')
    a = ap.parse_args()
    kat = list(a.katalogas)
    pal = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'catalog-paladin.js')
    if os.path.exists(pal) and not any(os.path.abspath(x) == pal for x in kat):
        kat.append(pal)
    prods = []
    for fn in kat:
        s = open(fn, encoding='utf-8').read()
        prods += json.loads(s[s.index('=') + 1:].strip().rstrip(';'))['p']
    be_kainos = {str(v[0]) for p in prods for v in p['v'] if not kanalui_tinka(v)}
    nauji = {str(v[0]) for p in prods if p['k'].startswith('lt-') and p['k'] >= a.nuo_rakto for v in p['v']}
    m = open(a.merchant, encoding='utf-8').read()
    k = open(a.kainos, encoding='utf-8').read()
    ids_m = re.findall(r'<g:id>([^<]*)</g:id>', m)
    ids_k = re.findall(r'<product id="([^"]*)"', k)
    fails = 0
    for name, ids in (('google-merchant.xml', ids_m), ('kainos.xml', ids_k)):
        bad = sorted(set(ids) & be_kainos)
        dup = [x for x, n in Counter(ids).items() if n > 1]
        print(('PASS' if not bad else 'FAIL') + ' %s: prekių be kainos (kaina 0) ar balsavimo (vote) sraute: %d %s' % (name, len(bad), bad[:5]))
        print(('PASS' if not dup else 'FAIL') + ' %s: ID dublikatų: %d %s' % (name, len(dup), dup[:5]))
        fails += bool(bad) + bool(dup)
        print('INFO %s: įrašų %d; naujai įkeltų SKU (nuo %s) sraute: %d iš %d' % (name, len(ids), a.nuo_rakto, len(set(ids) & nauji), len(nauji)))
    print('INFO katalogo variantų be kainos ar balsavimo (neturi patekti į srautus): %d' % len(be_kainos))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
