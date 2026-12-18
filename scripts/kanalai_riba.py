"""Kainu palyginimo srautai tik su prekemis nuo RIBA eur (moketi uz paspaudima ant pigiu prekiu neapsimoka).

  google-merchant.xml - PILNAS (Google nemokami skelbimai), sis scenarijus jo nekeicia; is jo daromi:
  kaina24.xml         - Kaina24.lt: Google formatas, tik prekes, kuriu dabartine kaina >= RIBA;
                        g:price = dabartine kaina (be sale_price - palyginimo svetaine turi rodyti tikra kaina).
  kainos.xml          - Kainos.lt formatas, tos pacios prekes.

Balsavimo prekes (catalog-paladin.js, likucio zyme „vote“ - dar neparduodamos) i kaina24.xml / kainos.xml niekada nededamos,
net jei per klaida patektu i google-merchant.xml (tada ispejama: ju ten irgi neturi buti).

Paleisti po kiekvieno google-merchant.xml pakeitimo (akcijos.py taikyti tai daro pats):
  python -I -X utf8 scripts/kanalai_riba.py [--riba 25]
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIBA = 25.0
MERCHANT = os.path.join(ROOT, 'google-merchant.xml')
KAINA24 = os.path.join(ROOT, 'kaina24.xml')
KAINOS = os.path.join(ROOT, 'kainos.xml')
PALADIN = os.path.join(ROOT, 'catalog-paladin.js')


def balsavimo_sku():
    """SKU su likucio zyme „vote“ (catalog-paladin.js) - neparduodami, i kainu palyginimo srautus nededami."""
    if not os.path.exists(PALADIN):
        return set()
    s = open(PALADIN, encoding='utf-8').read()
    j = json.loads(s[s.index('=') + 1:].strip().rstrip(';'))
    return {str(v[0]) for p in j.get('p', []) for v in p.get('v', []) if len(v) > 5 and str(v[5] or '') == 'vote'}


def _g(tag, s):
    x = re.search(r'<g:%s>(.*?)</g:%s>' % (tag, tag), s, re.S)
    return x.group(1) if x else ''


def dabartine(it):
    return float((_g('sale_price', it) or _g('price', it)).replace(' EUR', ''))


def generuoti(riba=RIBA):
    m = open(MERCHANT, encoding='utf-8').read()
    start = m.index('<item>')
    head, tail = m[:start], '</channel></rss>\n'
    items = re.findall(r'<item>.*?</item>', m, re.S)
    k24, kn = [], []
    vote = balsavimo_sku()
    blogi = [_g('id', it) for it in items if _g('id', it) in vote]
    if blogi:
        print('ĮSPĖJIMAS: google-merchant.xml yra %d balsavimo („vote“) prekių – jų ten neturi būti: %s' % (len(blogi), blogi[:5]), file=sys.stderr)
    for it in items:
        if _g('id', it) in vote:
            continue
        if _g('availability', it) == 'out_of_stock':  # pasibaigusios (scripts/likuciai.py) - i palyginimo svetaines nededamos
            continue
        cena = dabartine(it)
        if cena < riba:
            continue
        # Kaina24: g:price = dabartine kaina, be sale_price
        x = re.sub(r'<g:price>[^<]*</g:price>(?:<g:sale_price>[^<]*</g:sale_price>)?(?:<g:sale_price_effective_date>[^<]*</g:sale_price_effective_date>)?',
                   '<g:price>%.2f EUR</g:price>' % cena, it)
        k24.append(x + '\n')
        gtin = _g('gtin', it)
        kn.append('  <product id="%s">\n    <title>%s</title>\n    <item_price>%.2f</item_price>\n    <manufacturer>%s</manufacturer>\n'
                  '    <manufacturer_code>%s</manufacturer_code>\n%s    <image_url>%s</image_url>\n    <product_url>%s</product_url>\n'
                  '    <category>%s</category>\n  </product>\n'
                  % (_g('id', it), _g('title', it), cena, _g('brand', it), _g('mpn', it),
                     '    <ean_code>%s</ean_code>\n' % gtin if gtin else '', _g('image_link', it), _g('link', it),
                     _g('product_type', it).replace(' &gt; ', '/')))
    open(KAINA24, 'w', encoding='utf-8', newline='').write(head + ''.join(k24) + tail)
    open(KAINOS, 'w', encoding='utf-8', newline='').write('<?xml version="1.0" encoding="UTF-8"?>\n<products>\n' + ''.join(kn) + '</products>\n')
    return len(items), len(k24)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--riba', type=float, default=RIBA)
    a = ap.parse_args()
    viso, liko = generuoti(a.riba)
    print('google-merchant.xml: %d prekių (nekeista); kaina24.xml ir kainos.xml: %d prekių nuo %.2f €' % (viso, liko, a.riba))


if __name__ == '__main__':
    main()
