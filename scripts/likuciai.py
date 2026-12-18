"""Rytinis likuciu atnaujinimas: Lucky Tackle XML srautas -> catalog-lt.js likuciai (be kainu, be nauju prekiu).

  python -I -X utf8 scripts/likuciai.py --feed <srautas.xml> [--repo <svetaines aplankas>] [--riba 0.2]
         [--ataskaita <ataskaita.json>] [--rasyti]

Be --rasyti nieko nekeicia (tik ataskaita). Su --rasyti keicia tik:
  * catalog-lt.js: likucio zyme v[5] („out“ kai prekes nebera sandelyje / sraute, grazinama kai vel yra – ta pati taisykle
    kaip build_catalog_lt.merge 1 dalis), "q" = {SKU: likutis vnt.} parduodamiems variantams ir "qt" = srauto laikas (ms).
    Kainos, tekstai, raktai, nuotraukos, akcijos (akc) – NEKEICIAMI; naujos prekes – NEDEDAMOS.
  * google-merchant.xml: g:availability in_stock / out_of_stock katalogo LT prekems (kitos eilutes nekeiciamos);
    po to kaina24.xml ir kainos.xml perdaromi (scripts/kanalai_riba.py; out_of_stock prekiu ten nera).

Saugiklis (nieko nerasoma, klaidos kodas 2): srautas tuscias / per mazas, sraute rasta < (1 - riba) katalogo SKU,
parduodamu variantu sumazeja daugiau nei riba (nutylejimas 20 %).
Svetaine likuti rodo („Liko N vnt.“, kai mazai) ir krepselis daugiau nepriima; tas pats patikrinama admin serveryje.
"""
import argparse
import json
import os
import re
import sys
from collections import Counter
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_catalog_lt as B  # noqa: E402
from lt_feed import read_feed  # noqa: E402
from lt_taisykles import KABLIUKU_RIBA  # noqa: E402

MIN_FEED_ROWS = 5000   # 2026-12 sraute ~23 600 irasu; maziau nei 5000 = sugadintas / nepilnas srautas
Q_MAX = 999            # admin serveris priima iki 999 vnt. vienoje eiluteje


class Stop(Exception):
    """Saugiklis: atnaujinimas nepaskelbiamas."""


def load_catalog(path):
    s = open(path, encoding='utf-8', newline='').read()
    eq = s.index('=')
    head = s[:eq + 1]
    body = s[eq + 1:]
    tail = body[len(body.rstrip()):]
    obj = json.loads(body.strip().rstrip(';'))
    return head, obj, tail


def render_catalog(head, obj, tail):
    return head + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';' + tail


def sellable(v):
    return str(v[5] or '') != 'out' and (float(v[3] or 0) > 0 or float(v[4] or 0) > 0)


def update(feed, obj, riba=0.2, laikas_ms=None):
    """Pakeicia obj vietoje. Grazina ataskaita (dict). Saugiklis – Stop."""
    if len(feed) < MIN_FEED_ROWS:
        raise Stop('srautas per mažas: %d įrašų (turi būti ≥ %d)' % (len(feed), MIN_FEED_ROWS))
    by_sku = {}
    for r in feed:
        if r['sku'] and r['sku'] not in by_sku:
            by_sku[r['sku']] = r
    rows, _stat = B.select(feed, SimpleNamespace(tik_sku=None, base='likuciai', marza_nezinoma='praleisti'))
    present = {x['r']['sku'] for x in rows}
    saugoti = getattr(B.select, 'saugoti', set())
    prods = obj['p']
    variants = [(p, v) for p in prods for v in p['v']]
    if not variants:
        raise Stop('katalogas tuščias')
    rasta = sum(1 for _p, v in variants if str(v[0]) in by_sku)
    if rasta < (1 - riba) * len(variants):
        raise Stop('sraute rasta tik %d iš %d katalogo SKU' % (rasta, len(variants)))
    pries = sum(1 for _p, v in variants if sellable(v))
    st = Counter()
    baigesi, grizo = [], []
    q = {}
    for p, v in variants:
        sku = str(v[0])
        r = by_sku.get(sku)
        # ta pati taisykle kaip build_catalog_lt.merge (1 dalis)
        if sku not in present:
            if sku in saugoti:
                st['palikta (sandėlyje, bet srautas be nuotraukos/kainos)'] += 1
            elif v[5] != 'out':
                v[5] = 'out'
                baigesi.append(sku)
        elif v[5] == 'out' and v[3] > 0:  # kaina 0 = „Kaina netrukus“: „out“ nenuimama
            v[5] = 'lt' if (4 in p['c'] and v[3] < KABLIUKU_RIBA) else ''
            grizo.append(sku)
        if v[5] != 'out' and r is not None and r['stock'] is not None:
            q[sku] = max(0, min(Q_MAX, int(r['stock'])))
    po = sum(1 for _p, v in variants if sellable(v))
    if po < (1 - riba) * pries:
        raise Stop('parduodamų variantų sumažėtų %d → %d (daugiau nei %d %%)' % (pries, po, round(riba * 100)))
    obj['q'] = q
    if laikas_ms:
        obj['qt'] = int(laikas_ms)
    return {
        'sraute_irasu': len(feed), 'katalogo_variantu': len(variants), 'sraute_rasta': rasta,
        'parduodama_pries': pries, 'parduodama_po': po, 'baigesi': len(baigesi), 'grizo': len(grizo),
        'baigesi_sku': baigesi[:200], 'grizo_sku': grizo[:200],
        'mazai_1_5': sum(1 for n in q.values() if 1 <= n <= 5), 'kiti': dict(st),
    }


ITEM_RE = re.compile(r'<item>.*?</item>', re.S)


def update_merchant(xml, obj):
    """g:availability pagal katalogo likucio zyme (tik katalogo LT SKU). Grazina (naujas_xml, pakeista)."""
    state = {str(v[0]): sellable(v) for p in obj['p'] for v in p['v']}
    n = 0

    def fix(m):
        nonlocal n
        it = m.group(0)
        g = re.search(r'<g:id>(.*?)</g:id>', it)
        if not g or g.group(1) not in state:
            return it
        want = 'in_stock' if state[g.group(1)] else 'out_of_stock'
        new = re.sub(r'<g:availability>[^<]*</g:availability>', '<g:availability>%s</g:availability>' % want, it)
        if new != it:
            n += 1
        return new
    return ITEM_RE.sub(fix, xml), n


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--feed', required=True)
    ap.add_argument('--repo', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument('--riba', type=float, default=0.2)
    ap.add_argument('--ataskaita')
    ap.add_argument('--rasyti', action='store_true')
    a = ap.parse_args()
    cat_path = os.path.join(a.repo, 'catalog-lt.js')
    head, obj, tail = load_catalog(cat_path)
    rep = {'ok': False}
    try:
        feed = read_feed(a.feed, keep_text=False)
        rep.update(update(feed, obj, a.riba, os.path.getmtime(a.feed) * 1000))
        rep['ok'] = True
    except Stop as e:
        rep['sustabdyta'] = str(e)
    except Exception as e:  # noqa: BLE001 – sugadintas XML ir pan. = saugiklis
        rep['sustabdyta'] = 'srauto klaida: %s' % (str(e)[:200])
    if rep['ok'] and a.rasyti:
        with open(cat_path, 'w', encoding='utf-8', newline='') as f:
            f.write(render_catalog(head, obj, tail))
        mpath = os.path.join(a.repo, 'google-merchant.xml')
        if os.path.exists(mpath):
            xml = open(mpath, encoding='utf-8', newline='').read()
            new, n = update_merchant(xml, obj)
            rep['merchant_pakeista'] = n
            if n:
                with open(mpath, 'w', encoding='utf-8', newline='') as f:
                    f.write(new)
            import kanalai_riba
            if os.path.abspath(kanalai_riba.ROOT) == os.path.abspath(a.repo):
                rep['kanalai'] = kanalai_riba.generuoti()
    if a.ataskaita:
        with open(a.ataskaita, 'w', encoding='utf-8') as f:
            json.dump(rep, f, ensure_ascii=False, indent=1)
    short = {k: v for k, v in rep.items() if not k.endswith('_sku')}
    print(json.dumps(short, ensure_ascii=False))
    sys.exit(0 if rep['ok'] else 2)


if __name__ == '__main__':
    main()
