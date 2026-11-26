"""Lucky Tackle XML srauto skaitymas (srautinis, be viso failo nuskaitymo i atminti).

Naudojimas kitiems scenarijams:  from lt_feed import read_feed
Paleisti:  python -I scripts/<scenarijus>.py ...   (duomenu aplankas atskirai nuo scenariju aplanko).
"""
import re
import xml.etree.ElementTree as ET

TAG_RE = re.compile(r'<[^>]+>')
WS_RE = re.compile(r'\s+')


def num(s):
    """Skaicius is teksto; tuscias / netinkamas -> None."""
    s = (s or '').strip().replace(',', '.')
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def plain(html):
    """HTML -> paprastas tekstas (zymes isimtos, tarpai sutvarkyti)."""
    t = TAG_RE.sub(' ', html or '')
    t = (t.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&lt;', '<')
          .replace('&gt;', '>').replace('&quot;', '"').replace('&#8211;', '–')
          .replace('&#8217;', '’'))
    return WS_RE.sub(' ', t).strip()


def read_feed(path, keep_text=True):
    """Grazina sarasa dict, po viena kiekvienam <post>. Aprasymai paliekami tik jei keep_text."""
    out = []
    for _ev, el in ET.iterparse(path, events=('end',)):
        if el.tag != 'post':
            continue
        d = {}
        attrs = {}
        for c in el:
            t = c.tag
            tx = (c.text or '').strip()
            if t.startswith('AttributeValue'):
                if tx:
                    attrs[t[len('AttributeValue'):]] = tx
            elif t.startswith('Attribute'):
                continue
            else:
                d[t] = tx
        rec = {
            'id': d.get('ID', ''),
            'sku': d.get('Sku', ''),
            'title': d.get('Title', ''),
            'brand': attrs.get('pa_gamintojas', ''),
            'price': num(d.get('Price')),
            'regular': num(d.get('RegularPrice')),
            'sale': num(d.get('SalePrice')),
            'wholesale': num(d.get('wholesale_customer_wholesale_price')),
            'status': d.get('StockStatus', ''),
            'stock': num(d.get('Stock')),
            'images': [u for u in d.get('ImageURL', '').split('|') if u],
            'cats': d.get('Produktokategorijos', ''),
            'attrs': attrs,
        }
        if keep_text:
            rec['excerpt'] = d.get('Excerpt', '')
            rec['content'] = d.get('Content', '')
        out.append(rec)
        el.clear()
    return out
